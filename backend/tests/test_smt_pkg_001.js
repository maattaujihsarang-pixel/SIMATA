'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');
const assert = require('assert');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-simata-pkg-001';

const ROOT_DIR = path.resolve(__dirname, '../..');
const MIGRATION_PATH = path.join(ROOT_DIR, 'backend/migrations/021_pkg_module.sql');
const DASHBOARD_PATH = path.join(ROOT_DIR, 'public/dashboard.html');
const PKG_CSS_PATH = path.join(ROOT_DIR, 'public/css/pkg.css');
const STYLE_CSS_PATH = path.join(ROOT_DIR, 'public/css/style.css');
const PKG_JS_PATH = path.join(ROOT_DIR, 'public/js/pkg-module.js');
const CLIENT_JS_PATH = path.join(ROOT_DIR, 'public/js/simata-client.js');

const app = require('../src/app');
const authService = require('../src/services/auth.service');
const pkgService = require('../src/services/pkg.service');
const { computePkgCalculation } = pkgService;
const catalog = require('../src/data/pkg-instruments.data');
const testDbEngine = require('./test_db_engine');
const { setMockQueryHandler } = require('../src/config/database');

function reqJson(server, method, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const raw = body ? JSON.stringify(body) : null;
    const h = { ...headers };
    if (raw) {
      h['Content-Type'] = 'application/json';
      h['Content-Length'] = Buffer.byteLength(raw);
    }
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: server.address().port,
        path: urlPath,
        method,
        headers: h
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch (_) {}
          resolve({ status: res.statusCode, body: json, text });
        });
      }
    );
    req.on('error', reject);
    if (raw) req.write(raw);
    req.end();
  });
}

(async () => {
  console.log('\n=====================================================================');
  console.log('SMT-PKG-001: MENU PKG (PENILAIAN KINERJA GURU JUKNIS 1843/2021)');
  console.log('=====================================================================');

  // 1. Migration & Catalog Verification
  const migSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS pkg_settings'), 'Missing pkg_settings DDL');
  assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS pkg_assessments'), 'Missing pkg_assessments DDL');
  assert.ok(migSql.includes('uq_pkg_teacher_year_kind'), 'Missing unique constraint uq_pkg_teacher_year_kind');

  const expectedCounts = {
    primary: {
      GURU_MAPEL: [14, 66, 56],
      GURU_BK: [17, 68, 68],
      GURU_TIK: [12, 65, 48]
    },
    additional: {
      WAKA_AKADEMIK: [5, 32, 20],
      WAKA_KESISWAAN: [5, 32, 20],
      WAKA_SARPRAS: [5, 32, 20],
      WAKA_HUMAS: [5, 32, 20],
      WAKA_ASRAMA: [5, 32, 20],
      KEPALA_PERPUSTAKAAN: [4, 11, 16],
      KEPALA_LABORATORIUM: [6, 33, 24]
    }
  };
  for (const [key, [cLen, iLen, maxSc]] of Object.entries(expectedCounts.primary)) {
    const inst = catalog.PRIMARY_INSTRUMENTS[key];
    assert.ok(inst, `Missing primary instrument ${key}`);
    assert.strictEqual(inst.competencies.length, cLen, `${key} comp count`);
    assert.strictEqual(inst.max_score, maxSc, `${key} max score`);
    assert.strictEqual(inst.competencies.reduce((s, c) => s + c.indicators.length, 0), iLen, `${key} indicator count`);
  }
  for (const [key, [cLen, iLen, maxSc]] of Object.entries(expectedCounts.additional)) {
    const inst = catalog.ADDITIONAL_INSTRUMENTS[key];
    assert.ok(inst, `Missing additional instrument ${key}`);
    assert.strictEqual(inst.competencies.length, cLen, `${key} comp count`);
    assert.strictEqual(inst.max_score, maxSc, `${key} max score`);
    assert.strictEqual(inst.competencies.reduce((s, c) => s + c.indicators.length, 0), iLen, `${key} indicator count`);
  }
  console.log('[PASS] Migration 021 & all 10 Excel PKG instruments verified (3 Guru + 7 Tugas Tambahan)');

  // 2. Static UI, Sidebar Placement (Option 1), Admin-Only Visibility, Mobile Print Hiding & Zero Ksg
  const html = fs.readFileSync(DASHBOARD_PATH, 'utf8');
  const pkgCss = fs.readFileSync(PKG_CSS_PATH, 'utf8');
  const styleCss = fs.readFileSync(STYLE_CSS_PATH, 'utf8');
  const pkgJs = fs.readFileSync(PKG_JS_PATH, 'utf8');
  const clientJs = fs.readFileSync(CLIENT_JS_PATH, 'utf8');

  let m;
  let inlineCount = 0;
  const re = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = re.exec(html)) !== null) {
    inlineCount++;
    new vm.Script(m[1], { filename: `dashboard-inline-${inlineCount}.js` });
  }
  assert.ok(inlineCount >= 1, 'dashboard.html inline scripts must parse cleanly');

  const idxReports = html.indexOf('id="menu-reports"');
  const idxPkg = html.indexOf('id="menu-pkg"');
  const idxSettings = html.indexOf('id="menu-settings"');
  assert.ok(idxReports > 0 && idxPkg > idxReports && idxSettings > idxPkg, 'menu-pkg must be placed in LAPORAN & SISTEM between Laporan and Pengaturan (Option 1)');
  assert.ok(html.includes('id="sheetMenuPkg"'), 'Missing mobile sheetMenuPkg');
  assert.ok(html.includes('menuPkgSidebar.style.display = isAdmin ? \'\' : \'none\''), 'menu-pkg must be Admin-only');
  assert.ok(html.includes('/css/pkg.css?v=smt034') && html.includes('/js/pkg-module.js?v=smt034'), 'Missing v=smt034 PKG asset links');
  assert.ok(html.includes('/css/style.css?v=smt034') && html.includes('/js/simata-client.js?v=smt035'), 'Missing v=smt034/v=smt035 core asset links');
  assert.ok(styleCss.includes('#pkgPrintAllBtn') && pkgCss.includes('#pkgPrintAllBtn'), 'Mobile <= 768px must hide PKG print buttons');
  assert.ok(!/\bKsg\b/.test(pkgJs) && !/\bKsg\b/.test(pkgCss) && !/\bKsg\b/.test(html), 'Forbidden Ksg abbreviation detected');
  assert.ok(!pkgJs.includes('window.alert(') && !pkgJs.includes('window.confirm('), 'pkg-module must not use browser alert/confirm');
  assert.ok(clientJs.includes('getPkgOverview') && clientJs.includes('finalizePkgAssessment'), 'Missing simata-client PKG methods');
  console.log('[PASS] Static UI, Sidebar Option 1, Mobile print hiding, & JS checks verified');

  // 3. Unit Test: Exact Juknis 1843/2021 Scoring & Angka Kredit Formulas
  {
    const fullPrimary = {};
    for (const c of catalog.PRIMARY_INSTRUMENTS.GURU_MAPEL.competencies) {
      for (const ind of c.indicators) {
        fullPrimary[ind.id] = { score: 2, evidences: {} };
      }
    }
    const maxCalc = computePkgCalculation({
      primaryType: 'GURU_MAPEL',
      additionalRole: 'NONE',
      primaryScores: fullPrimary,
      isAsn: true,
      golongan: 'III.a',
      teachingHoursJm: 24,
      mandatoryHoursJwm: 24
    });
    assert.strictEqual(maxCalc.primary.total_score, 56);
    assert.strictEqual(maxCalc.final_score, 100);
    assert.strictEqual(maxCalc.final_predicate, 'Amat Baik');
    assert.strictEqual(maxCalc.primary.npk_percent, 125);
    // III.a: ((50 - 3 - 5) * 1 * 1.25) / 4 = 42 * 1.25 / 4 = 13.125
    assert.strictEqual(maxCalc.ak_final, 13.125);

    const fullWaka = {};
    for (const c of catalog.ADDITIONAL_INSTRUMENTS.WAKA_AKADEMIK.competencies) {
      for (const ind of c.indicators) {
        fullWaka[ind.id] = { score: 1, evidences: {} }; // 50% -> competency score 2 -> 10/20 = 50 (Kurang 25%)
      }
    }
    const combinedCalc = computePkgCalculation({
      primaryType: 'GURU_MAPEL',
      additionalRole: 'WAKA_AKADEMIK',
      primaryScores: fullPrimary,
      additionalScores: fullWaka,
      isAsn: true,
      golongan: 'III.a',
      teachingHoursJm: 24,
      mandatoryHoursJwm: 24
    });
    assert.strictEqual(combinedCalc.additional.total_score, 10);
    assert.strictEqual(combinedCalc.additional.converted_score, 50);
    assert.strictEqual(combinedCalc.additional.predicate, 'Kurang');
    assert.strictEqual(combinedCalc.final_score, 75); // 0.5*100 + 0.5*50
    assert.strictEqual(combinedCalc.ak_additional, 2.625); // (42 * 0.25)/4
    assert.strictEqual(combinedCalc.ak_final, 7.875); // 0.5*13.125 + 0.5*2.625

    const gtyCalc = computePkgCalculation({
      primaryType: 'GURU_BK',
      additionalRole: 'NONE',
      primaryScores: {},
      isAsn: false,
      golongan: 'NON_ASN'
    });
    assert.strictEqual(gtyCalc.ak_final, null);
    assert.strictEqual(gtyCalc.final_predicate, 'Belum Dinilai');
  }
  console.log('[PASS] Unit test rumus Juknis 1843/2021 (Skor, Konversi, Predikat, AK 50%/50%, Non-ASN) verified');

  // 4. Live HTTP API & Admin-Only RBAC Integration Test
  await testDbEngine.reset();
  const pkgSettingsStore = new Map();
  const pkgAssessmentsStore = new Map();

  setMockQueryHandler(async (text, params = []) => {
    const sql = String(text).replace(/\s+/g, ' ').trim();

    if (/SELECT \* FROM pkg_settings WHERE academic_year_id = \$1/i.test(sql)) {
      const row = pkgSettingsStore.get(params[0]);
      return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
    }

    if (/INSERT INTO pkg_settings/i.test(sql)) {
      const row = {
        academic_year_id: params[0],
        madrasah_name: params[1],
        madrasah_phone: params[2],
        madrasah_kelurahan: params[3],
        madrasah_kecamatan: params[4],
        madrasah_kabupaten: params[5],
        madrasah_provinsi: params[6],
        kamad_name: params[7],
        kamad_nip: params[8],
        kamad_nuptk_nrg: params[9],
        kamad_ttl: params[10],
        kamad_golongan: params[11],
        kamad_pangkat_custom: params[12],
        kamad_tmt: params[13],
        kamad_masa_kerja: params[14],
        kamad_gender: params[15],
        kamad_education: params[16],
        kamad_specialization: params[17],
        kamad_prodi: params[18],
        assessor_name: params[19],
        assessor_nip: params[20],
        assessor_golongan: params[21],
        assessor_pangkat_custom: params[22],
        assessor_sk_title: params[23],
        assessor_sk_number: params[24],
        assessor_sk_date: params[25],
        assessor_sk_valid_until: params[26],
        default_period_label: params[27],
        default_assessment_kind: params[28],
        updated_by_user_id: params[29]
      };
      pkgSettingsStore.set(row.academic_year_id, row);
      return { rows: [row], rowCount: 1 };
    }

    if (/SELECT pkg_id FROM pkg_assessments WHERE academic_year_id = \$1 AND teacher_id = \$2 AND assessment_kind = \$3/i.test(sql)) {
      for (const a of pkgAssessmentsStore.values()) {
        if (a.academic_year_id === params[0] && a.teacher_id === params[1] && a.assessment_kind === params[2]) {
          return { rows: [{ pkg_id: a.pkg_id }], rowCount: 1 };
        }
      }
      return { rows: [], rowCount: 0 };
    }

    if (/INSERT INTO pkg_assessments/i.test(sql)) {
      const row = {
        pkg_id: params[0],
        academic_year_id: params[1],
        teacher_id: params[2],
        assessment_kind: params[3],
        primary_type: params[4],
        additional_role: params[5],
        status: 'DRAFT',
        period_label: params[6],
        assessment_date: params[7],
        is_asn: params[8],
        golongan: params[9],
        pangkat_custom: params[10],
        tmt_guru: params[11],
        tmt_additional: params[12],
        masa_kerja: params[13],
        nuptk_nrg: params[14],
        specialization: params[15],
        program_keahlian: params[16],
        teaching_hours_jm: params[17],
        mandatory_hours_jwm: params[18],
        assessor_override_json: JSON.parse(params[19] || '{}'),
        primary_scores_json: {},
        additional_scores_json: {},
        computed_summary_json: JSON.parse(params[20] || '{}'),
        primary_raw_score: params[21],
        primary_max_score: params[22],
        primary_converted_score: params[23],
        primary_predicate: params[24],
        additional_raw_score: params[25],
        additional_max_score: params[26],
        additional_converted_score: params[27],
        additional_predicate: params[28],
        final_score: params[29],
        final_predicate: params[30],
        ak_primary: params[31],
        ak_additional: params[32],
        ak_final: params[33],
        evaluator_notes: params[34],
        finalized_at: null,
        created_at: new Date(),
        updated_at: new Date()
      };
      pkgAssessmentsStore.set(row.pkg_id, row);
      return { rows: [row], rowCount: 1 };
    }

    if (/FROM pkg_assessments p INNER JOIN teachers t ON t\.teacher_id = p\.teacher_id WHERE p\.pkg_id = \$1/i.test(sql)) {
      const a = pkgAssessmentsStore.get(params[0]);
      if (!a) return { rows: [], rowCount: 0 };
      const tRes = await testDbEngine.handleQuery('SELECT * FROM teachers WHERE teacher_id = $1', [a.teacher_id]);
      const t = tRes.rows[0] || {};
      return {
        rows: [{
          ...a,
          teacher_name: t.name || 'Guru Test',
          teacher_nip: t.nip || '',
          teacher_nuptk: t.nuptk || '',
          teacher_position: t.position || 'Guru Mapel',
          teacher_subject: t.subject || '',
          teacher_gender: t.gender || 'L',
          teacher_birth_place: t.birth_place || '',
          teacher_birth_date: t.birth_date || null,
          teacher_education: t.education || '',
          teacher_major: t.major || ''
        }],
        rowCount: 1
      };
    }

    if (/FROM pkg_assessments p INNER JOIN teachers t/i.test(sql)) {
      const ayId = params[0];
      const list = [];
      for (const a of pkgAssessmentsStore.values()) {
        if (a.academic_year_id !== ayId) continue;
        const tRes = await testDbEngine.handleQuery('SELECT * FROM teachers WHERE teacher_id = $1', [a.teacher_id]);
        const t = tRes.rows[0] || {};
        list.push({
          ...a,
          teacher_name: t.name || 'Guru Test',
          teacher_nip: t.nip || '',
          teacher_nuptk: t.nuptk || '',
          teacher_position: t.position || 'Guru Mapel',
          teacher_subject: t.subject || '',
          teacher_gender: t.gender || 'L',
          teacher_birth_place: t.birth_place || '',
          teacher_birth_date: t.birth_date || null,
          teacher_education: t.education || '',
          teacher_major: t.major || ''
        });
      }
      return { rows: list, rowCount: list.length };
    }

    if (/FROM pkg_assessments p WHERE p\.academic_year_id = \$1/i.test(sql)) {
      const rows = Array.from(pkgAssessmentsStore.values()).filter((a) => a.academic_year_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (/WITH daily AS \(\s*SELECT attendance_date/i.test(sql)) {
      return {
        rows: [{ total_days: '20', hadir_days: '19', izin_days: '1', sakit_days: '0', alpa_days: '0', total_jp: '40' }],
        rowCount: 1
      };
    }

    if (/UPDATE pkg_assessments SET primary_type = \$2/i.test(sql)) {
      const a = pkgAssessmentsStore.get(params[0]);
      if (!a) return { rows: [], rowCount: 0 };
      a.primary_type = params[1];
      a.additional_role = params[2];
      a.period_label = params[3];
      a.assessment_date = params[4];
      a.is_asn = params[5];
      a.golongan = params[6];
      a.pangkat_custom = params[7];
      a.tmt_guru = params[8];
      a.tmt_additional = params[9];
      a.masa_kerja = params[10];
      a.nuptk_nrg = params[11];
      a.specialization = params[12];
      a.program_keahlian = params[13];
      a.teaching_hours_jm = params[14];
      a.mandatory_hours_jwm = params[15];
      a.assessor_override_json = JSON.parse(params[16] || '{}');
      a.primary_scores_json = JSON.parse(params[17] || '{}');
      a.additional_scores_json = JSON.parse(params[18] || '{}');
      a.computed_summary_json = JSON.parse(params[19] || '{}');
      a.primary_raw_score = params[20];
      a.primary_max_score = params[21];
      a.primary_converted_score = params[22];
      a.primary_predicate = params[23];
      a.additional_raw_score = params[24];
      a.additional_max_score = params[25];
      a.additional_converted_score = params[26];
      a.additional_predicate = params[27];
      a.final_score = params[28];
      a.final_predicate = params[29];
      a.ak_primary = params[30];
      a.ak_additional = params[31];
      a.ak_final = params[32];
      a.evaluator_notes = params[33];
      a.updated_at = new Date();
      return { rows: [a], rowCount: 1 };
    }

    if (/UPDATE pkg_assessments SET status = 'FINAL'/i.test(sql)) {
      const a = pkgAssessmentsStore.get(params[0]);
      if (!a) return { rows: [], rowCount: 0 };
      a.status = 'FINAL';
      a.finalized_at = new Date();
      return { rows: [a], rowCount: 1 };
    }

    if (/UPDATE pkg_assessments SET status = 'DRAFT'/i.test(sql)) {
      const a = pkgAssessmentsStore.get(params[0]);
      if (!a) return { rows: [], rowCount: 0 };
      a.status = 'DRAFT';
      a.finalized_at = null;
      return { rows: [a], rowCount: 1 };
    }

    if (/DELETE FROM pkg_assessments WHERE pkg_id = \$1/i.test(sql)) {
      const existed = pkgAssessmentsStore.delete(params[0]);
      return { rows: existed ? [{ pkg_id: params[0] }] : [], rowCount: existed ? 1 : 0 };
    }

    return testDbEngine.handleQuery(text, params);
  });

  const origValidateSession = authService.validateSession;
  authService.validateSession = async (token) => {
    if (token === 'pkg-admin-token') {
      return { user_id: 1, username: 'admin', role: 'ADMIN', full_name: 'Admin PKG', teacher_id: null, must_change_password: false };
    }
    if (token === 'pkg-guru-token') {
      return { user_id: 2, username: 'guru', role: 'GURU', full_name: 'Guru Biasa', teacher_id: 'TCH-0001', must_change_password: false };
    }
    throw new Error('Invalid test token');
  };

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    const adminHeaders = { Authorization: 'Bearer pkg-admin-token' };
    const guruHeaders = { Authorization: 'Bearer pkg-guru-token' };

    // Unauthenticated & Non-Admin RBAC checks
    const r401 = await reqJson(server, 'GET', '/api/v1/pkg/catalog');
    assert.strictEqual(r401.status, 401, 'Unauthenticated GET /pkg/catalog must be 401');

    const r403a = await reqJson(server, 'GET', '/api/v1/pkg/overview', null, guruHeaders);
    assert.strictEqual(r403a.status, 403, 'GURU GET /pkg/overview must be 403');
    const r403b = await reqJson(server, 'GET', '/api/v1/pkg/catalog', null, guruHeaders);
    assert.strictEqual(r403b.status, 403, 'GURU GET /pkg/catalog must be 403');
    const r403c = await reqJson(server, 'POST', '/api/v1/pkg/assessments', { teacher_id: 'TCH-0001' }, guruHeaders);
    assert.strictEqual(r403c.status, 403, 'GURU POST /pkg/assessments must be 403');

    // Admin Save Settings
    const saveSet = await reqJson(server, 'PUT', '/api/v1/pkg/settings', {
      academic_year_id: '2026/2027',
      madrasah_name: 'MA At-Taujih Sarang',
      kamad_name: 'Moch. Iqnaul Badril Falah, S.Ag',
      assessor_name: 'Tim Penilai Internal',
      assessor_sk_number: '123/MA-AT/2026'
    }, adminHeaders);
    assert.strictEqual(saveSet.status, 200);
    assert.strictEqual(saveSet.body.data.assessor_sk_number, '123/MA-AT/2026');

    // Admin Create Assessment
    const createRes = await reqJson(server, 'POST', '/api/v1/pkg/assessments', {
      academic_year_id: '2026/2027',
      teacher_id: 'TCH-0001',
      assessment_kind: 'SUMATIF',
      primary_type: 'GURU_MAPEL',
      additional_role: 'KEPALA_PERPUSTAKAAN',
      is_asn: true,
      golongan: 'III.b',
      teaching_hours_jm: 24
    }, adminHeaders);
    assert.strictEqual(createRes.status, 201);
    const pkgId = createRes.body.data.assessment.pkg_id;
    assert.ok(pkgId.startsWith('PKG-'));
    assert.strictEqual(createRes.body.data.attendance_reference.hadir_days, 19);

    // Duplicate check -> 409
    const dupRes = await reqJson(server, 'POST', '/api/v1/pkg/assessments', {
      academic_year_id: '2026/2027',
      teacher_id: 'TCH-0001',
      assessment_kind: 'SUMATIF',
      primary_type: 'GURU_MAPEL'
    }, adminHeaders);
    assert.strictEqual(dupRes.status, 409);

    // Finalize incomplete -> 400
    const incFin = await reqJson(server, 'POST', `/api/v1/pkg/assessments/${pkgId}/finalize`, {}, adminHeaders);
    assert.strictEqual(incFin.status, 400);

    // Fill 100% scores for GURU_MAPEL + KEPALA_PERPUSTAKAAN
    const pScores = {};
    for (const c of catalog.PRIMARY_INSTRUMENTS.GURU_MAPEL.competencies) {
      for (const ind of c.indicators) pScores[ind.id] = { score: 2, evidences: { 0: true }, note: '' };
    }
    const aScores = {};
    for (const c of catalog.ADDITIONAL_INSTRUMENTS.KEPALA_PERPUSTAKAAN.competencies) {
      for (const ind of c.indicators) aScores[ind.id] = { score: 2, evidences: { 0: true }, note: '' };
    }

    const updRes = await reqJson(server, 'PUT', `/api/v1/pkg/assessments/${pkgId}`, {
      primary_scores: pScores,
      additional_scores: aScores,
      evaluator_notes: 'Kinerja guru dan kepala perpustakaan sangat baik.'
    }, adminHeaders);
    assert.strictEqual(updRes.status, 200);
    assert.strictEqual(updRes.body.data.assessment.computed.final_score, 100);
    assert.strictEqual(updRes.body.data.assessment.computed.final_predicate, 'Amat Baik');

    // Finalize complete -> 200
    const finRes = await reqJson(server, 'POST', `/api/v1/pkg/assessments/${pkgId}/finalize`, {}, adminHeaders);
    assert.strictEqual(finRes.status, 200);
    assert.strictEqual(finRes.body.data.assessment.status, 'FINAL');

    // Edit while FINAL -> 409
    const lockedRes = await reqJson(server, 'PUT', `/api/v1/pkg/assessments/${pkgId}`, { evaluator_notes: 'ubah' }, adminHeaders);
    assert.strictEqual(lockedRes.status, 409);

    // Reopen -> 200
    const reopenRes = await reqJson(server, 'POST', `/api/v1/pkg/assessments/${pkgId}/reopen`, {}, adminHeaders);
    assert.strictEqual(reopenRes.status, 200);
    assert.strictEqual(reopenRes.body.data.assessment.status, 'DRAFT');

    // Overview KPI check
    const ovRes = await reqJson(server, 'GET', '/api/v1/pkg/overview?academic_year_id=2026/2027', null, adminHeaders);
    assert.strictEqual(ovRes.status, 200);
    assert.strictEqual(ovRes.body.data.kpis.assessed_teachers_count, 1);

    // Delete -> 200
    const delRes = await reqJson(server, 'DELETE', `/api/v1/pkg/assessments/${pkgId}`, null, adminHeaders);
    assert.strictEqual(delRes.status, 200);

    console.log('[PASS] Live HTTP API, Admin-Only RBAC (401/403), CRUD, Finalize Guard & Reopen verified');
    console.log('OVERALL SMT-PKG-001 SUITE: ALL TESTS PASSED (GREEN)');
  } finally {
    authService.validateSession = origValidateSession;
    await new Promise((resolve) => server.close(resolve));
  }
})();
