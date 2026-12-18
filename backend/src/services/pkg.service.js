const db = require('../config/database');
const masterService = require('./master.service');
const teacherRepository = require('../repositories/teacher.repository');
const academicYearRepository = require('../repositories/academic-year.repository');
const printSettingsService = require('./print-settings.service');
const { BadRequestError, NotFoundError, ConflictError } = require('../errors');
const { generateUUID } = require('../utils/id-generator.util');
const { getTodayISODate } = require('../utils/date.util');
const {
  PRIMARY_INSTRUMENTS,
  ADDITIONAL_INSTRUMENTS,
  GOLONGAN_TABLE,
  PREDICATE_BANDS,
  ASSESSMENT_KINDS
} = require('../data/pkg-instruments.data');

const VALID_PRIMARY_TYPES = new Set(Object.keys(PRIMARY_INSTRUMENTS));
const VALID_ADDITIONAL_ROLES = new Set(['NONE', ...Object.keys(ADDITIONAL_INSTRUMENTS)]);
const VALID_ASSESSMENT_KINDS = new Set(ASSESSMENT_KINDS.map((k) => k.code));
const VALID_GOLONGAN = new Set(GOLONGAN_TABLE.map((g) => g.code));
const GOLONGAN_MAP = new Map(GOLONGAN_TABLE.map((g) => [g.code, g]));

function cleanStr(val, maxLen = 250, fallback = null) {
  if (val === undefined || val === null) return fallback;
  const s = String(val).replace(/\s+/g, ' ').trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function cleanText(val, maxLen = 2000, fallback = null) {
  if (val === undefined || val === null) return fallback;
  const s = String(val).trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function cleanNum(val, min = 0, max = 999, fallback = null) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

function roundTo(num, decimals = 2) {
  const factor = Math.pow(10, decimals);
  return Math.round((Number(num) + Number.EPSILON) * factor) / factor;
}

function resolvePredicateBand(score) {
  const val = Number(score) || 0;
  for (const band of PREDICATE_BANDS) {
    if (val <= band.max) return band;
  }
  return PREDICATE_BANDS[PREDICATE_BANDS.length - 1];
}

function normalizeGolongan(raw, isAsn) {
  if (!isAsn) return 'NON_ASN';
  const s = String(raw || '').trim();
  if (VALID_GOLONGAN.has(s) && s !== 'NON_ASN') return s;
  const upper = s.toUpperCase().replace(/^([IV]+)\.(A|B|C|D|E)$/i, (_, r, l) => `${r.toUpperCase()}.${l.toLowerCase()}`);
  if (VALID_GOLONGAN.has(upper) && upper !== 'NON_ASN') return upper;
  return 'NON_ASN';
}

function computeCompetencyScore(percent) {
  if (percent <= 25) return 1;
  if (percent <= 50) return 2;
  if (percent <= 75) return 3;
  return 4;
}

function evaluateInstrumentTrack(instrument, scoresMap) {
  const safeScores = scoresMap && typeof scoresMap === 'object' ? scoresMap : {};
  const competencies = [];
  let totalScore = 0;
  let totalRawIndicatorSum = 0;
  let totalIndicators = 0;
  let answeredIndicators = 0;
  let completedCompetencies = 0;
  const domainMap = new Map();

  for (const comp of instrument.competencies) {
    const indCount = comp.indicators.length;
    const indMax = indCount * 2;
    let rawSum = 0;
    let compAnswered = 0;

    for (const ind of comp.indicators) {
      totalIndicators++;
      const entry = safeScores[ind.id];
      const sc = entry && (entry.score === 0 || entry.score === 1 || entry.score === 2)
        ? Number(entry.score)
        : (entry === 0 || entry === 1 || entry === 2 ? Number(entry) : null);
      if (sc !== null) {
        compAnswered++;
        answeredIndicators++;
        rawSum += sc;
      }
    }

    totalRawIndicatorSum += rawSum;
    const pct = indMax > 0 ? roundTo((rawSum / indMax) * 100, 2) : 0;
    const compScore = compAnswered > 0 ? computeCompetencyScore(pct) : null;
    if (compScore !== null) {
      totalScore += compScore;
    }
    if (indCount > 0 && compAnswered === indCount) {
      completedCompetencies++;
    }

    const compSummary = {
      number: comp.number,
      code: comp.code,
      domain: comp.domain,
      title: comp.title,
      indicator_count: indCount,
      answered_count: compAnswered,
      raw_indicator_sum: rawSum,
      indicator_max: indMax,
      percent: pct,
      competency_score: compScore,
      is_complete: indCount > 0 && compAnswered === indCount
    };
    competencies.push(compSummary);

    if (!domainMap.has(comp.domain)) {
      domainMap.set(comp.domain, {
        domain: comp.domain,
        competency_count: 0,
        completed_competencies: 0,
        score_sum: 0,
        max_possible: 0
      });
    }
    const dm = domainMap.get(comp.domain);
    dm.competency_count += 1;
    dm.max_possible += 4;
    if (compScore !== null) dm.score_sum += compScore;
    if (compSummary.is_complete) dm.completed_competencies += 1;
  }

  const maxScore = instrument.max_score;
  const convertedScore = maxScore > 0 ? roundTo((totalScore / maxScore) * 100, 2) : 0;
  const band = answeredIndicators > 0 ? resolvePredicateBand(convertedScore) : null;
  const isComplete = totalIndicators > 0 && answeredIndicators === totalIndicators;

  return {
    code: instrument.code,
    label: instrument.label,
    short_label: instrument.short_label,
    total_competencies: competencies.length,
    completed_competencies: completedCompetencies,
    total_indicators: totalIndicators,
    answered_indicators: answeredIndicators,
    raw_indicator_sum: totalRawIndicatorSum,
    total_score: totalScore,
    max_score: maxScore,
    converted_score: convertedScore,
    predicate: band ? band.predicate : 'Belum Dinilai',
    npk_percent: band ? band.npk : 0,
    is_complete: isComplete,
    competencies,
    domains: Array.from(domainMap.values())
  };
}

/**
 * Pure Juknis Kepdirjen Pendis No. 1843 Tahun 2021 calculation engine.
 */
function computePkgCalculation({
  primaryType = 'GURU_MAPEL',
  additionalRole = 'NONE',
  primaryScores = {},
  additionalScores = {},
  isAsn = false,
  golongan = 'NON_ASN',
  teachingHoursJm = null,
  mandatoryHoursJwm = 24
}) {
  const pKey = VALID_PRIMARY_TYPES.has(primaryType) ? primaryType : 'GURU_MAPEL';
  const aKey = VALID_ADDITIONAL_ROLES.has(additionalRole) ? additionalRole : 'NONE';
  const pInst = PRIMARY_INSTRUMENTS[pKey];
  const primaryTrack = evaluateInstrumentTrack(pInst, primaryScores);

  let additionalTrack = null;
  if (aKey !== 'NONE' && ADDITIONAL_INSTRUMENTS[aKey]) {
    additionalTrack = evaluateInstrumentTrack(ADDITIONAL_INSTRUMENTS[aKey], additionalScores);
  }

  const normGol = normalizeGolongan(golongan, Boolean(isAsn));
  const golInfo = GOLONGAN_MAP.get(normGol) || GOLONGAN_MAP.get('NON_ASN');
  const jm = cleanNum(teachingHoursJm, 0, 120, null);
  const jwm = cleanNum(mandatoryHoursJwm, 1, 60, 24) || 24;
  const jmRatio = jm !== null && jm > 0 && jwm > 0 ? Math.min(1, jm / jwm) : 1;

  const hasAkFormula = Boolean(isAsn) && golInfo && golInfo.akk !== null && golInfo.akpkb !== null && golInfo.akp !== null;
  const baseCreditDiff = hasAkFormula ? (golInfo.akk - golInfo.akpkb - golInfo.akp) : null;

  let akPrimary = null;
  let akAdditional = null;
  let akFinal = null;

  if (hasAkFormula && primaryTrack.answered_indicators > 0) {
    akPrimary = roundTo(((baseCreditDiff * jmRatio * (primaryTrack.npk_percent / 100)) / 4), 3);
  }

  let finalScore = primaryTrack.converted_score;
  let finalPredicate = primaryTrack.predicate;

  if (additionalTrack) {
    if (primaryTrack.answered_indicators > 0 && additionalTrack.answered_indicators > 0) {
      finalScore = roundTo(0.5 * primaryTrack.converted_score + 0.5 * additionalTrack.converted_score, 2);
      finalPredicate = resolvePredicateBand(finalScore).predicate;
    } else if (primaryTrack.answered_indicators > 0) {
      finalScore = primaryTrack.converted_score;
      finalPredicate = primaryTrack.predicate;
    } else if (additionalTrack.answered_indicators > 0) {
      finalScore = additionalTrack.converted_score;
      finalPredicate = additionalTrack.predicate;
    }

    if (hasAkFormula && additionalTrack.answered_indicators > 0) {
      akAdditional = roundTo(((baseCreditDiff * 1 * (additionalTrack.npk_percent / 100)) / 4), 3);
    }

    if (akPrimary !== null && akAdditional !== null) {
      akFinal = roundTo(0.5 * akPrimary + 0.5 * akAdditional, 3);
    } else if (akPrimary !== null) {
      akFinal = roundTo(0.5 * akPrimary, 3);
    }
  } else {
    akFinal = akPrimary;
  }

  const isAllComplete = primaryTrack.is_complete && (!additionalTrack || additionalTrack.is_complete);
  const totalIndicators = primaryTrack.total_indicators + (additionalTrack ? additionalTrack.total_indicators : 0);
  const answeredIndicators = primaryTrack.answered_indicators + (additionalTrack ? additionalTrack.answered_indicators : 0);

  return {
    primary: primaryTrack,
    additional: additionalTrack,
    has_additional_role: Boolean(additionalTrack),
    final_score: finalScore,
    final_predicate: (answeredIndicators > 0) ? finalPredicate : 'Belum Dinilai',
    is_asn: Boolean(isAsn),
    golongan: normGol,
    golongan_info: golInfo,
    jm_ratio: roundTo(jmRatio, 4),
    base_ak_pool: baseCreditDiff,
    ak_primary: akPrimary,
    ak_additional: akAdditional,
    ak_final: akFinal,
    total_indicators: totalIndicators,
    answered_indicators: answeredIndicators,
    progress_percent: totalIndicators > 0 ? Math.round((answeredIndicators / totalIndicators) * 100) : 0,
    is_complete: isAllComplete
  };
}

function sanitizeScoreMap(rawMap, instrument) {
  const src = rawMap && typeof rawMap === 'object' ? rawMap : {};
  const validIds = new Map();
  for (const c of instrument.competencies) {
    for (const ind of c.indicators) {
      validIds.set(ind.id, ind.evidences.length);
    }
  }
  const cleaned = {};
  for (const [indId, evCount] of validIds.entries()) {
    const item = src[indId];
    if (!item || typeof item !== 'object') continue;
    const sc = item.score === 0 || item.score === 1 || item.score === 2 ? Number(item.score) : null;
    const evObj = {};
    if (item.evidences && typeof item.evidences === 'object') {
      for (let i = 0; i < evCount; i++) {
        if (item.evidences[i] !== undefined) {
          evObj[i] = Boolean(item.evidences[i]);
        }
      }
    }
    const note = cleanText(item.note, 500, '');
    if (sc !== null || Object.keys(evObj).length > 0 || note) {
      cleaned[indId] = {
        score: sc,
        evidences: evObj,
        note
      };
    }
  }
  return cleaned;
}

function safeJson(val, fallback) {
  if (val && typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch (_) {
      return fallback;
    }
  }
  return fallback;
}

function formatAssessmentRow(row) {
  const primaryScores = safeJson(row.primary_scores_json, {});
  const additionalScores = safeJson(row.additional_scores_json, {});
  const assessorOverride = safeJson(row.assessor_override_json, {});
  const computed = computePkgCalculation({
    primaryType: row.primary_type,
    additionalRole: row.additional_role || 'NONE',
    primaryScores,
    additionalScores,
    isAsn: Boolean(row.is_asn),
    golongan: row.golongan || 'NON_ASN',
    teachingHoursJm: row.teaching_hours_jm !== null ? Number(row.teaching_hours_jm) : null,
    mandatoryHoursJwm: row.mandatory_hours_jwm !== null ? Number(row.mandatory_hours_jwm) : 24
  });

  const golInfo = GOLONGAN_MAP.get(computed.golongan) || GOLONGAN_MAP.get('NON_ASN');

  return {
    pkg_id: row.pkg_id,
    academic_year_id: row.academic_year_id,
    teacher_id: row.teacher_id,
    teacher_name: row.teacher_name || '',
    teacher_nip: row.teacher_nip || '',
    teacher_nuptk: row.teacher_nuptk || '',
    teacher_position: row.teacher_position || '',
    teacher_subject: row.teacher_subject || '',
    teacher_gender: row.teacher_gender || '',
    teacher_birth_place: row.teacher_birth_place || '',
    teacher_birth_date: row.teacher_birth_date || null,
    teacher_education: row.teacher_education || '',
    teacher_major: row.teacher_major || '',
    assessment_kind: row.assessment_kind,
    primary_type: row.primary_type,
    additional_role: row.additional_role || 'NONE',
    status: row.status,
    period_label: row.period_label || '',
    assessment_date: row.assessment_date instanceof Date ? row.assessment_date.toISOString().slice(0, 10) : String(row.assessment_date || '').slice(0, 10),
    is_asn: Boolean(row.is_asn),
    golongan: computed.golongan,
    pangkat_label: row.pangkat_custom || (golInfo ? golInfo.pangkat : ''),
    pangkat_custom: row.pangkat_custom || '',
    tmt_guru: row.tmt_guru || '',
    tmt_additional: row.tmt_additional || '',
    masa_kerja: row.masa_kerja || '',
    nuptk_nrg: row.nuptk_nrg || row.teacher_nuptk || '',
    specialization: row.specialization || '',
    program_keahlian: row.program_keahlian || row.teacher_subject || '',
    teaching_hours_jm: row.teaching_hours_jm !== null ? Number(row.teaching_hours_jm) : null,
    mandatory_hours_jwm: row.mandatory_hours_jwm !== null ? Number(row.mandatory_hours_jwm) : 24,
    assessor_override: assessorOverride,
    primary_scores: primaryScores,
    additional_scores: additionalScores,
    computed,
    evaluator_notes: row.evaluator_notes || '',
    finalized_at: row.finalized_at || null,
    created_at: row.created_at || null,
    updated_at: row.updated_at || null
  };
}

class PkgService {
  getCatalog() {
    return {
      primary_instruments: PRIMARY_INSTRUMENTS,
      additional_instruments: ADDITIONAL_INSTRUMENTS,
      golongan_table: GOLONGAN_TABLE,
      predicate_bands: PREDICATE_BANDS,
      assessment_kinds: ASSESSMENT_KINDS
    };
  }

  async resolveAcademicYearId(requestedYearId) {
    if (requestedYearId) {
      const y = await academicYearRepository.findById(requestedYearId);
      if (y) return y.academic_year_id;
    }
    const active = await masterService.getActiveAcademicYear();
    return active.academic_year_id;
  }

  async buildDefaultSettings(academicYearId) {
    let printCfg = {};
    try {
      printCfg = await printSettingsService.getPrintSettings();
    } catch (_) {
      printCfg = {};
    }
    const addr = String(printCfg.school_address || '');
    const parts = addr.split(',').map((s) => s.trim()).filter(Boolean);
    return {
      academic_year_id: academicYearId,
      madrasah_name: printCfg.school_name || 'MA At-Taujih Sarang',
      madrasah_phone: '',
      madrasah_kelurahan: parts.find((p) => /desa|kel/i.test(p)) || 'Bajingjowo',
      madrasah_kecamatan: parts.find((p) => /kec/i.test(p)) || 'Kec. Sarang',
      madrasah_kabupaten: parts.find((p) => /kab|kota/i.test(p)) || 'Kab. Rembang',
      madrasah_provinsi: parts.find((p) => /jawa|prov/i.test(p)) || 'Jawa Tengah',
      kamad_name: printCfg.principal_name || 'Moch. Iqnaul Badril Falah, S.Ag',
      kamad_nip: printCfg.principal_nip || '',
      kamad_nuptk_nrg: '',
      kamad_ttl: '',
      kamad_golongan: 'NON_ASN',
      kamad_pangkat_custom: 'Kepala Madrasah / Non-ASN',
      kamad_tmt: '',
      kamad_masa_kerja: '',
      kamad_gender: 'Laki-laki',
      kamad_education: 'S1',
      kamad_specialization: 'Kepala Madrasah',
      kamad_prodi: '',
      assessor_name: printCfg.principal_name || '',
      assessor_nip: printCfg.principal_nip || '',
      assessor_golongan: 'NON_ASN',
      assessor_pangkat_custom: 'Tim Penilai PKG',
      assessor_sk_title: 'Tim Penilai PKG',
      assessor_sk_number: '',
      assessor_sk_date: '',
      assessor_sk_valid_until: `Tahun Ajaran ${academicYearId}`,
      default_period_label: `Tahun Ajaran ${academicYearId}`,
      default_assessment_kind: 'SUMATIF',
      is_configured: false
    };
  }

  async getSettings(requestedYearId) {
    const academicYearId = await this.resolveAcademicYearId(requestedYearId);
    const res = await db.query(
      `SELECT * FROM pkg_settings WHERE academic_year_id = $1 LIMIT 1`,
      [academicYearId]
    );
    if (res.rows.length > 0) {
      return {
        ...res.rows[0],
        is_configured: true
      };
    }
    return this.buildDefaultSettings(academicYearId);
  }

  async upsertSettings(payload = {}, user = null) {
    const academicYearId = await this.resolveAcademicYearId(payload.academic_year_id);
    const current = await this.getSettings(academicYearId);
    const defKind = String(payload.default_assessment_kind || current.default_assessment_kind || 'SUMATIF').toUpperCase();
    if (!VALID_ASSESSMENT_KINDS.has(defKind)) {
      throw new BadRequestError('Jenis penilaian default tidak valid.');
    }
    const kamadGol = VALID_GOLONGAN.has(String(payload.kamad_golongan || current.kamad_golongan))
      ? String(payload.kamad_golongan || current.kamad_golongan)
      : 'NON_ASN';
    const assessorGol = VALID_GOLONGAN.has(String(payload.assessor_golongan || current.assessor_golongan))
      ? String(payload.assessor_golongan || current.assessor_golongan)
      : 'NON_ASN';

    const params = [
      academicYearId,
      cleanStr(payload.madrasah_name, 150, current.madrasah_name || 'MA At-Taujih Sarang'),
      cleanStr(payload.madrasah_phone, 60, current.madrasah_phone),
      cleanStr(payload.madrasah_kelurahan, 100, current.madrasah_kelurahan),
      cleanStr(payload.madrasah_kecamatan, 100, current.madrasah_kecamatan),
      cleanStr(payload.madrasah_kabupaten, 100, current.madrasah_kabupaten),
      cleanStr(payload.madrasah_provinsi, 100, current.madrasah_provinsi),
      cleanStr(payload.kamad_name, 150, current.kamad_name),
      cleanStr(payload.kamad_nip, 50, current.kamad_nip),
      cleanStr(payload.kamad_nuptk_nrg, 80, current.kamad_nuptk_nrg),
      cleanStr(payload.kamad_ttl, 120, current.kamad_ttl),
      kamadGol,
      cleanStr(payload.kamad_pangkat_custom, 120, current.kamad_pangkat_custom),
      cleanStr(payload.kamad_tmt, 60, current.kamad_tmt),
      cleanStr(payload.kamad_masa_kerja, 60, current.kamad_masa_kerja),
      cleanStr(payload.kamad_gender, 20, current.kamad_gender),
      cleanStr(payload.kamad_education, 50, current.kamad_education),
      cleanStr(payload.kamad_specialization, 120, current.kamad_specialization),
      cleanStr(payload.kamad_prodi, 120, current.kamad_prodi),
      cleanStr(payload.assessor_name, 150, current.assessor_name),
      cleanStr(payload.assessor_nip, 50, current.assessor_nip),
      assessorGol,
      cleanStr(payload.assessor_pangkat_custom, 120, current.assessor_pangkat_custom),
      cleanStr(payload.assessor_sk_title, 120, current.assessor_sk_title || 'Tim Penilai PKG'),
      cleanStr(payload.assessor_sk_number, 100, current.assessor_sk_number),
      cleanStr(payload.assessor_sk_date, 60, current.assessor_sk_date),
      cleanStr(payload.assessor_sk_valid_until, 100, current.assessor_sk_valid_until),
      cleanStr(payload.default_period_label, 120, current.default_period_label || `Tahun Ajaran ${academicYearId}`),
      defKind,
      user?.user_id || null
    ];

    const res = await db.query(
      `INSERT INTO pkg_settings (
        academic_year_id, madrasah_name, madrasah_phone, madrasah_kelurahan, madrasah_kecamatan,
        madrasah_kabupaten, madrasah_provinsi, kamad_name, kamad_nip, kamad_nuptk_nrg, kamad_ttl,
        kamad_golongan, kamad_pangkat_custom, kamad_tmt, kamad_masa_kerja, kamad_gender,
        kamad_education, kamad_specialization, kamad_prodi, assessor_name, assessor_nip,
        assessor_golongan, assessor_pangkat_custom, assessor_sk_title, assessor_sk_number,
        assessor_sk_date, assessor_sk_valid_until, default_period_label, default_assessment_kind,
        updated_by_user_id, created_at, updated_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT (academic_year_id) DO UPDATE SET
        madrasah_name = EXCLUDED.madrasah_name,
        madrasah_phone = EXCLUDED.madrasah_phone,
        madrasah_kelurahan = EXCLUDED.madrasah_kelurahan,
        madrasah_kecamatan = EXCLUDED.madrasah_kecamatan,
        madrasah_kabupaten = EXCLUDED.madrasah_kabupaten,
        madrasah_provinsi = EXCLUDED.madrasah_provinsi,
        kamad_name = EXCLUDED.kamad_name,
        kamad_nip = EXCLUDED.kamad_nip,
        kamad_nuptk_nrg = EXCLUDED.kamad_nuptk_nrg,
        kamad_ttl = EXCLUDED.kamad_ttl,
        kamad_golongan = EXCLUDED.kamad_golongan,
        kamad_pangkat_custom = EXCLUDED.kamad_pangkat_custom,
        kamad_tmt = EXCLUDED.kamad_tmt,
        kamad_masa_kerja = EXCLUDED.kamad_masa_kerja,
        kamad_gender = EXCLUDED.kamad_gender,
        kamad_education = EXCLUDED.kamad_education,
        kamad_specialization = EXCLUDED.kamad_specialization,
        kamad_prodi = EXCLUDED.kamad_prodi,
        assessor_name = EXCLUDED.assessor_name,
        assessor_nip = EXCLUDED.assessor_nip,
        assessor_golongan = EXCLUDED.assessor_golongan,
        assessor_pangkat_custom = EXCLUDED.assessor_pangkat_custom,
        assessor_sk_title = EXCLUDED.assessor_sk_title,
        assessor_sk_number = EXCLUDED.assessor_sk_number,
        assessor_sk_date = EXCLUDED.assessor_sk_date,
        assessor_sk_valid_until = EXCLUDED.assessor_sk_valid_until,
        default_period_label = EXCLUDED.default_period_label,
        default_assessment_kind = EXCLUDED.default_assessment_kind,
        updated_by_user_id = EXCLUDED.updated_by_user_id,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *`,
      params
    );
    return { ...res.rows[0], is_configured: true };
  }

  async getOverview(filters = {}) {
    const academicYears = await academicYearRepository.findAll();
    const academicYearId = await this.resolveAcademicYearId(filters.academic_year_id);
    const settings = await this.getSettings(academicYearId);
    const teachers = await teacherRepository.findAll({ status: 'Active' });

    const whereClauses = ['p.academic_year_id = $1'];
    const params = [academicYearId];
    let idx = 2;

    if (filters.primary_type && VALID_PRIMARY_TYPES.has(String(filters.primary_type).toUpperCase())) {
      whereClauses.push(`p.primary_type = $${idx++}`);
      params.push(String(filters.primary_type).toUpperCase());
    }
    if (filters.additional_role && VALID_ADDITIONAL_ROLES.has(String(filters.additional_role).toUpperCase())) {
      whereClauses.push(`p.additional_role = $${idx++}`);
      params.push(String(filters.additional_role).toUpperCase());
    }
    if (filters.assessment_kind && VALID_ASSESSMENT_KINDS.has(String(filters.assessment_kind).toUpperCase())) {
      whereClauses.push(`p.assessment_kind = $${idx++}`);
      params.push(String(filters.assessment_kind).toUpperCase());
    }
    if (filters.status && ['DRAFT', 'FINAL'].includes(String(filters.status).toUpperCase())) {
      whereClauses.push(`p.status = $${idx++}`);
      params.push(String(filters.status).toUpperCase());
    }
    if (filters.search && String(filters.search).trim()) {
      whereClauses.push(`(LOWER(t.name) LIKE $${idx} OR LOWER(COALESCE(t.nip,'')) LIKE $${idx} OR LOWER(COALESCE(p.program_keahlian,'')) LIKE $${idx})`);
      params.push(`%${String(filters.search).trim().toLowerCase()}%`);
      idx++;
    }

    const res = await db.query(
      `SELECT p.*,
              t.name AS teacher_name,
              t.nip AS teacher_nip,
              t.nuptk AS teacher_nuptk,
              t.position AS teacher_position,
              t.subject AS teacher_subject,
              t.gender AS teacher_gender,
              t.birth_place AS teacher_birth_place,
              t.birth_date AS teacher_birth_date,
              t.education AS teacher_education,
              t.major AS teacher_major
       FROM pkg_assessments p
       INNER JOIN teachers t ON t.teacher_id = p.teacher_id
       WHERE ${whereClauses.join(' AND ')}
       ORDER BY p.updated_at DESC, t.name ASC`,
      params
    );

    const assessments = res.rows.map(formatAssessmentRow);

    // Overall KPI across full academic year (unfiltered so cards stay stable)
    const allRes = await db.query(
      `SELECT p.status, p.primary_type, p.additional_role, p.final_score, p.final_predicate,
              p.computed_summary_json, p.primary_scores_json, p.additional_scores_json,
              p.is_asn, p.golongan, p.teaching_hours_jm, p.mandatory_hours_jwm, p.teacher_id
       FROM pkg_assessments p
       WHERE p.academic_year_id = $1`,
      [academicYearId]
    );
    const allItems = allRes.rows.map(formatAssessmentRow);
    const scoredItems = allItems.filter((item) => item.computed.answered_indicators > 0);
    const finalItems = allItems.filter((item) => item.status === 'FINAL');
    const draftItems = allItems.filter((item) => item.status === 'DRAFT');
    const distinctAssessedTeachers = new Set(allItems.map((i) => i.teacher_id));

    const avgScore = scoredItems.length > 0
      ? roundTo(scoredItems.reduce((sum, i) => sum + Number(i.computed.final_score || 0), 0) / scoredItems.length, 2)
      : 0;

    const amatBaikCount = scoredItems.filter((i) => i.computed.final_predicate === 'Amat Baik').length;
    const baikCount = scoredItems.filter((i) => i.computed.final_predicate === 'Baik').length;

    const byPrimary = {};
    for (const key of Object.keys(PRIMARY_INSTRUMENTS)) byPrimary[key] = 0;
    const byAdditional = {};
    for (const key of Object.keys(ADDITIONAL_INSTRUMENTS)) byAdditional[key] = 0;

    for (const it of allItems) {
      if (byPrimary[it.primary_type] !== undefined) byPrimary[it.primary_type]++;
      if (it.additional_role && it.additional_role !== 'NONE' && byAdditional[it.additional_role] !== undefined) {
        byAdditional[it.additional_role]++;
      }
    }

    return {
      academic_year_id: academicYearId,
      academic_years: academicYears,
      settings,
      kpis: {
        total_teachers: teachers.length,
        assessed_teachers_count: distinctAssessedTeachers.size,
        total_assessments: allItems.length,
        final_count: finalItems.length,
        draft_count: draftItems.length,
        avg_score: avgScore,
        avg_predicate: scoredItems.length > 0 ? resolvePredicateBand(avgScore).predicate : 'Belum Ada Data',
        amat_baik_count: amatBaikCount,
        baik_count: baikCount,
        by_primary_type: byPrimary,
        by_additional_role: byAdditional
      },
      assessments,
      teachers: teachers.map((t) => ({
        teacher_id: t.teacher_id,
        name: t.name,
        position: t.position,
        subject: t.subject,
        nip: t.nip,
        nuptk: t.nuptk,
        gender: t.gender,
        education: t.education,
        major: t.major,
        teaching_hours: t.teaching_hours
      }))
    };
  }

  async createAssessment(payload = {}, user = null) {
    const academicYearId = await this.resolveAcademicYearId(payload.academic_year_id);
    const teacherId = cleanStr(payload.teacher_id, 20, null);
    if (!teacherId) {
      throw new BadRequestError('Guru yang dinilai wajib dipilih.');
    }
    const teacher = await teacherRepository.findById(teacherId);
    if (!teacher) {
      throw new NotFoundError(`Data guru '${teacherId}' tidak ditemukan.`);
    }

    const assessmentKind = String(payload.assessment_kind || 'SUMATIF').toUpperCase();
    if (!VALID_ASSESSMENT_KINDS.has(assessmentKind)) {
      throw new BadRequestError('Jenis penilaian harus FORMATIF, SUMATIF, atau KEMAJUAN.');
    }
    const primaryType = String(payload.primary_type || 'GURU_MAPEL').toUpperCase();
    if (!VALID_PRIMARY_TYPES.has(primaryType)) {
      throw new BadRequestError('Jenis instrumen guru tidak valid.');
    }
    const additionalRole = String(payload.additional_role || 'NONE').toUpperCase();
    if (!VALID_ADDITIONAL_ROLES.has(additionalRole)) {
      throw new BadRequestError('Tugas tambahan yang dipilih tidak valid.');
    }

    const dup = await db.query(
      `SELECT pkg_id FROM pkg_assessments
       WHERE academic_year_id = $1 AND teacher_id = $2 AND assessment_kind = $3
       LIMIT 1`,
      [academicYearId, teacherId, assessmentKind]
    );
    if (dup.rows.length > 0) {
      throw new ConflictError(
        `Penilaian PKG (${assessmentKind}) untuk ${teacher.name} pada Tahun Ajaran ${academicYearId} sudah ada.`
      );
    }

    const settings = await this.getSettings(academicYearId);
    const isAsn = Boolean(payload.is_asn);
    const golongan = normalizeGolongan(payload.golongan, isAsn);
    const jm = cleanNum(payload.teaching_hours_jm, 0, 120, teacher.teaching_hours || null);
    const jwm = cleanNum(payload.mandatory_hours_jwm, 1, 60, 24) || 24;
    const assessmentDate = payload.assessment_date && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.assessment_date))
      ? String(payload.assessment_date)
      : getTodayISODate();

    const computed = computePkgCalculation({
      primaryType,
      additionalRole,
      primaryScores: {},
      additionalScores: {},
      isAsn,
      golongan,
      teachingHoursJm: jm,
      mandatoryHoursJwm: jwm
    });

    const pkgId = `PKG-${generateUUID().slice(0, 12).toUpperCase()}`;
    const golInfo = GOLONGAN_MAP.get(golongan);
    const defaultSpecialization = PRIMARY_INSTRUMENTS[primaryType].label;

    await db.query(
      `INSERT INTO pkg_assessments (
        pkg_id, academic_year_id, teacher_id, assessment_kind, primary_type, additional_role,
        status, period_label, assessment_date, is_asn, golongan, pangkat_custom,
        tmt_guru, tmt_additional, masa_kerja, nuptk_nrg, specialization, program_keahlian,
        teaching_hours_jm, mandatory_hours_jwm, assessor_override_json,
        primary_scores_json, additional_scores_json, computed_summary_json,
        primary_raw_score, primary_max_score, primary_converted_score, primary_predicate,
        additional_raw_score, additional_max_score, additional_converted_score, additional_predicate,
        final_score, final_predicate, ak_primary, ak_additional, ak_final, evaluator_notes,
        created_by_user_id, updated_by_user_id
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        'DRAFT',$7,$8,$9,$10,$11,
        $12,$13,$14,$15,$16,$17,
        $18,$19,$20::jsonb,
        '{}'::jsonb,'{}'::jsonb,$21::jsonb,
        $22,$23,$24,$25,
        $26,$27,$28,$29,
        $30,$31,$32,$33,$34,$35,
        $36,$37
      )`,
      [
        pkgId,
        academicYearId,
        teacherId,
        assessmentKind,
        primaryType,
        additionalRole,
        cleanStr(payload.period_label, 120, settings.default_period_label || `Tahun Ajaran ${academicYearId}`),
        assessmentDate,
        isAsn,
        golongan,
        cleanStr(payload.pangkat_custom, 120, golInfo ? golInfo.pangkat : ''),
        cleanStr(payload.tmt_guru, 60, null),
        cleanStr(payload.tmt_additional, 60, null),
        cleanStr(payload.masa_kerja, 60, null),
        cleanStr(payload.nuptk_nrg, 80, teacher.nuptk || null),
        cleanStr(payload.specialization, 120, defaultSpecialization),
        cleanStr(payload.program_keahlian, 150, teacher.subject || null),
        jm,
        jwm,
        JSON.stringify(payload.assessor_override && typeof payload.assessor_override === 'object' ? payload.assessor_override : {}),
        JSON.stringify(computed),
        computed.primary.total_score,
        computed.primary.max_score,
        computed.primary.converted_score,
        computed.primary.predicate,
        computed.additional ? computed.additional.total_score : null,
        computed.additional ? computed.additional.max_score : null,
        computed.additional ? computed.additional.converted_score : null,
        computed.additional ? computed.additional.predicate : null,
        computed.final_score,
        computed.final_predicate,
        computed.ak_primary,
        computed.ak_additional,
        computed.ak_final,
        cleanText(payload.evaluator_notes, 2000, ''),
        user?.user_id || null,
        user?.user_id || null
      ]
    );

    return this.getAssessmentDetail(pkgId);
  }

  async getTeacherAttendanceReference(teacherId, academicYearId) {
    try {
      const res = await db.query(
        `WITH daily AS (
           SELECT attendance_date,
                  BOOL_OR(status = 'Hadir') AS has_hadir,
                  BOOL_OR(status IN ('Izin', 'Tugas Luar')) AS has_izin,
                  BOOL_OR(status = 'Sakit') AS has_sakit,
                  BOOL_OR(status = 'Alpa') AS has_alpa,
                  COUNT(*) AS jp_count
           FROM teacher_attendance
           WHERE teacher_id = $1 AND academic_year_id = $2
           GROUP BY attendance_date
         )
         SELECT COUNT(*) AS total_days,
                COALESCE(SUM(CASE WHEN has_hadir THEN 1 ELSE 0 END), 0) AS hadir_days,
                COALESCE(SUM(CASE WHEN NOT has_hadir AND has_izin THEN 1 ELSE 0 END), 0) AS izin_days,
                COALESCE(SUM(CASE WHEN NOT has_hadir AND NOT has_izin AND has_sakit THEN 1 ELSE 0 END), 0) AS sakit_days,
                COALESCE(SUM(CASE WHEN NOT has_hadir AND NOT has_izin AND NOT has_sakit AND has_alpa THEN 1 ELSE 0 END), 0) AS alpa_days,
                COALESCE(SUM(jp_count), 0) AS total_jp
         FROM daily`,
        [teacherId, academicYearId]
      );
      const r = res.rows[0] || {};
      const totalDays = parseInt(r.total_days, 10) || 0;
      const hadirDays = parseInt(r.hadir_days, 10) || 0;
      return {
        total_days: totalDays,
        hadir_days: hadirDays,
        izin_days: parseInt(r.izin_days, 10) || 0,
        sakit_days: parseInt(r.sakit_days, 10) || 0,
        alpa_days: parseInt(r.alpa_days, 10) || 0,
        total_jp: parseInt(r.total_jp, 10) || 0,
        attendance_pct: totalDays > 0 ? roundTo((hadirDays / totalDays) * 100, 1) : null
      };
    } catch (_) {
      return {
        total_days: 0,
        hadir_days: 0,
        izin_days: 0,
        sakit_days: 0,
        alpa_days: 0,
        total_jp: 0,
        attendance_pct: null
      };
    }
  }

  async getAssessmentDetail(pkgId) {
    const res = await db.query(
      `SELECT p.*,
              t.name AS teacher_name,
              t.nip AS teacher_nip,
              t.nuptk AS teacher_nuptk,
              t.position AS teacher_position,
              t.subject AS teacher_subject,
              t.gender AS teacher_gender,
              t.birth_place AS teacher_birth_place,
              t.birth_date AS teacher_birth_date,
              t.education AS teacher_education,
              t.major AS teacher_major
       FROM pkg_assessments p
       INNER JOIN teachers t ON t.teacher_id = p.teacher_id
       WHERE p.pkg_id = $1
       LIMIT 1`,
      [pkgId]
    );
    if (res.rows.length === 0) {
      throw new NotFoundError('Data penilaian PKG tidak ditemukan.');
    }
    const row = res.rows[0];
    const assessment = formatAssessmentRow(row);
    const settings = await this.getSettings(row.academic_year_id);
    const attendance_reference = await this.getTeacherAttendanceReference(row.teacher_id, row.academic_year_id);

    return {
      assessment,
      settings,
      attendance_reference
    };
  }

  async updateAssessment(pkgId, payload = {}, user = null) {
    const existingDetail = await this.getAssessmentDetail(pkgId);
    const cur = existingDetail.assessment;
    if (cur.status === 'FINAL') {
      throw new ConflictError('Penilaian PKG berstatus FINAL. Klik "Buka Draft" terlebih dahulu untuk mengubah nilai atau identitas.');
    }

    const primaryType = payload.primary_type !== undefined
      ? String(payload.primary_type).toUpperCase()
      : cur.primary_type;
    if (!VALID_PRIMARY_TYPES.has(primaryType)) {
      throw new BadRequestError('Jenis instrumen guru tidak valid.');
    }

    const additionalRole = payload.additional_role !== undefined
      ? String(payload.additional_role).toUpperCase()
      : cur.additional_role;
    if (!VALID_ADDITIONAL_ROLES.has(additionalRole)) {
      throw new BadRequestError('Tugas tambahan yang dipilih tidak valid.');
    }

    const isAsn = payload.is_asn !== undefined ? Boolean(payload.is_asn) : cur.is_asn;
    const golongan = normalizeGolongan(payload.golongan !== undefined ? payload.golongan : cur.golongan, isAsn);
    const jm = payload.teaching_hours_jm !== undefined
      ? cleanNum(payload.teaching_hours_jm, 0, 120, null)
      : cur.teaching_hours_jm;
    const jwm = payload.mandatory_hours_jwm !== undefined
      ? (cleanNum(payload.mandatory_hours_jwm, 1, 60, 24) || 24)
      : cur.mandatory_hours_jwm;

    const primaryInst = PRIMARY_INSTRUMENTS[primaryType];
    const nextPrimaryScores = payload.primary_scores !== undefined
      ? sanitizeScoreMap(payload.primary_scores, primaryInst)
      : (primaryType === cur.primary_type ? cur.primary_scores : {});

    let nextAdditionalScores = {};
    if (additionalRole !== 'NONE' && ADDITIONAL_INSTRUMENTS[additionalRole]) {
      const addInst = ADDITIONAL_INSTRUMENTS[additionalRole];
      nextAdditionalScores = payload.additional_scores !== undefined
        ? sanitizeScoreMap(payload.additional_scores, addInst)
        : (additionalRole === cur.additional_role ? cur.additional_scores : {});
    }

    const computed = computePkgCalculation({
      primaryType,
      additionalRole,
      primaryScores: nextPrimaryScores,
      additionalScores: nextAdditionalScores,
      isAsn,
      golongan,
      teachingHoursJm: jm,
      mandatoryHoursJwm: jwm
    });

    const assessmentDate = payload.assessment_date && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.assessment_date))
      ? String(payload.assessment_date)
      : cur.assessment_date;

    const golInfo = GOLONGAN_MAP.get(golongan);
    const nextPangkatCustom = payload.pangkat_custom !== undefined
      ? cleanStr(payload.pangkat_custom, 120, '')
      : cur.pangkat_custom;

    const nextAssessorOverride = payload.assessor_override !== undefined && typeof payload.assessor_override === 'object'
      ? payload.assessor_override
      : cur.assessor_override;

    await db.query(
      `UPDATE pkg_assessments SET
        primary_type = $2,
        additional_role = $3,
        period_label = $4,
        assessment_date = $5,
        is_asn = $6,
        golongan = $7,
        pangkat_custom = $8,
        tmt_guru = $9,
        tmt_additional = $10,
        masa_kerja = $11,
        nuptk_nrg = $12,
        specialization = $13,
        program_keahlian = $14,
        teaching_hours_jm = $15,
        mandatory_hours_jwm = $16,
        assessor_override_json = $17::jsonb,
        primary_scores_json = $18::jsonb,
        additional_scores_json = $19::jsonb,
        computed_summary_json = $20::jsonb,
        primary_raw_score = $21,
        primary_max_score = $22,
        primary_converted_score = $23,
        primary_predicate = $24,
        additional_raw_score = $25,
        additional_max_score = $26,
        additional_converted_score = $27,
        additional_predicate = $28,
        final_score = $29,
        final_predicate = $30,
        ak_primary = $31,
        ak_additional = $32,
        ak_final = $33,
        evaluator_notes = $34,
        updated_by_user_id = $35,
        updated_at = CURRENT_TIMESTAMP
       WHERE pkg_id = $1`,
      [
        pkgId,
        primaryType,
        additionalRole,
        payload.period_label !== undefined ? cleanStr(payload.period_label, 120, cur.period_label) : cur.period_label,
        assessmentDate,
        isAsn,
        golongan,
        nextPangkatCustom || (golInfo ? golInfo.pangkat : ''),
        payload.tmt_guru !== undefined ? cleanStr(payload.tmt_guru, 60, null) : cur.tmt_guru,
        payload.tmt_additional !== undefined ? cleanStr(payload.tmt_additional, 60, null) : cur.tmt_additional,
        payload.masa_kerja !== undefined ? cleanStr(payload.masa_kerja, 60, null) : cur.masa_kerja,
        payload.nuptk_nrg !== undefined ? cleanStr(payload.nuptk_nrg, 80, null) : cur.nuptk_nrg,
        payload.specialization !== undefined ? cleanStr(payload.specialization, 120, null) : cur.specialization,
        payload.program_keahlian !== undefined ? cleanStr(payload.program_keahlian, 150, null) : cur.program_keahlian,
        jm,
        jwm,
        JSON.stringify(nextAssessorOverride || {}),
        JSON.stringify(nextPrimaryScores),
        JSON.stringify(nextAdditionalScores),
        JSON.stringify(computed),
        computed.primary.total_score,
        computed.primary.max_score,
        computed.primary.converted_score,
        computed.primary.predicate,
        computed.additional ? computed.additional.total_score : null,
        computed.additional ? computed.additional.max_score : null,
        computed.additional ? computed.additional.converted_score : null,
        computed.additional ? computed.additional.predicate : null,
        computed.final_score,
        computed.final_predicate,
        computed.ak_primary,
        computed.ak_additional,
        computed.ak_final,
        payload.evaluator_notes !== undefined ? cleanText(payload.evaluator_notes, 2000, '') : cur.evaluator_notes,
        user?.user_id || null
      ]
    );

    return this.getAssessmentDetail(pkgId);
  }

  async finalizeAssessment(pkgId, user = null) {
    const detail = await this.getAssessmentDetail(pkgId);
    const a = detail.assessment;
    const missing = [];

    for (const c of a.computed.primary.competencies) {
      if (!c.is_complete) {
        missing.push(`${a.computed.primary.short_label} K${c.number} (${c.answered_count}/${c.indicator_count})`);
      }
    }
    if (a.computed.additional) {
      for (const c of a.computed.additional.competencies) {
        if (!c.is_complete) {
          missing.push(`${a.computed.additional.short_label} K${c.number} (${c.answered_count}/${c.indicator_count})`);
        }
      }
    }

    if (missing.length > 0) {
      const preview = missing.slice(0, 4).join(', ') + (missing.length > 4 ? ` (+${missing.length - 4} lainnya)` : '');
      throw new BadRequestError(
        `Belum semua indikator dinilai (${a.computed.answered_indicators}/${a.computed.total_indicators}). Lengkapi: ${preview}.`
      );
    }

    await db.query(
      `UPDATE pkg_assessments
       SET status = 'FINAL',
           finalized_at = CURRENT_TIMESTAMP,
           updated_by_user_id = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE pkg_id = $1`,
      [pkgId, user?.user_id || null]
    );

    return this.getAssessmentDetail(pkgId);
  }

  async reopenAssessment(pkgId, user = null) {
    await this.getAssessmentDetail(pkgId);
    await db.query(
      `UPDATE pkg_assessments
       SET status = 'DRAFT',
           finalized_at = NULL,
           updated_by_user_id = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE pkg_id = $1`,
      [pkgId, user?.user_id || null]
    );
    return this.getAssessmentDetail(pkgId);
  }

  async deleteAssessment(pkgId) {
    const res = await db.query(
      `DELETE FROM pkg_assessments WHERE pkg_id = $1 RETURNING pkg_id`,
      [pkgId]
    );
    if (res.rows.length === 0) {
      throw new NotFoundError('Data penilaian PKG tidak ditemukan.');
    }
    return { deleted: true, pkg_id: pkgId };
  }
}

module.exports = new PkgService();
module.exports.computePkgCalculation = computePkgCalculation;
module.exports.resolvePredicateBand = resolvePredicateBand;
