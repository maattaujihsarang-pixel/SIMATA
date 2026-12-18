/**
 * SIMATA — Menu PKG (Penilaian Kinerja Guru Madrasah - SMT-PKG-001)
 * Standar Kepdirjen Pendis No. 1843 Tahun 2021
 * Khusus Administrator (Admin-Only)
 * - Portal Utama ala HOME Excel (Identitas/SK Penilai, 3 Jalur Guru Utama, 7 Tugas Tambahan)
 * - Workspace 5 Tahap (1. Identitas, 2. Instrumen Guru, 3. Tugas Tambahan, 4. Rekap & AK, 5. Laporan & Cetak)
 * - Kalkulator Skor, Konversi 0-100, Predikat, & Angka Kredit (ASN Gol. III.a-IV.d & Mode Non-ASN/GTY)
 * - Paket Cetak 6 Dokumen Resmi + QR TTE Kepala Madrasah & Export Excel (.xlsx) [Desktop Only]
 * - Tampilan Mobile (<= 768px) untuk Supervisi Kelas Cepat 0/1/2 tanpa tombol cetak
 */
(function initPkgModuleController(window, document) {
  'use strict';

  const state = {
    initialized: false,
    loading: false,
    mode: 'hub', // 'hub' | 'workspace'
    activeStep: 'instrument', // 'identity' | 'instrument' | 'additional' | 'rekap' | 'print'
    activeCompNumber: 1,
    activeAddCompNumber: 1,
    academicYearId: '',
    filters: {
      primary_type: '',
      additional_role: '',
      assessment_kind: '',
      status: '',
      search: ''
    },
    catalog: null,
    overview: null,
    detail: null, // { assessment, settings, attendance_reference }
    dirty: false,
    confirmCallback: null
  };

  let searchTimer = null;

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(type, title, message) {
    if (typeof window.showToast === 'function') {
      window.showToast(type, title, message);
      return;
    }
    if (type === 'error') console.error('[PKG]', title, message);
  }

  function formatNumberId(num, decimals = 2) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return '-';
    return Number(num).toLocaleString('id-ID', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatDateId(iso) {
    if (!iso) return '-';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return String(iso);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1] || parts[1]} ${parts[0]}`;
  }

  function formatLongDateId(iso) {
    if (!iso) return '-';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return String(iso);
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1] || parts[1]} ${parts[0]}`;
  }

  function roundTo(val, dec = 2) {
    const f = Math.pow(10, dec);
    return Math.round((Number(val) + Number.EPSILON) * f) / f;
  }

  function resolvePredicate(score) {
    const bands = (state.catalog && state.catalog.predicate_bands) || [
      { max: 50, predicate: 'Kurang', npk: 25 },
      { max: 60, predicate: 'Sedang', npk: 50 },
      { max: 75, predicate: 'Cukup', npk: 75 },
      { max: 90, predicate: 'Baik', npk: 100 },
      { max: 100, predicate: 'Amat Baik', npk: 125 }
    ];
    const v = Number(score) || 0;
    for (const b of bands) {
      if (v <= b.max) return b;
    }
    return bands[bands.length - 1];
  }

  function getPredicateTone(predicate) {
    if (predicate === 'Amat Baik') return 'emerald';
    if (predicate === 'Baik') return 'green';
    if (predicate === 'Cukup') return 'blue';
    if (predicate === 'Sedang') return 'amber';
    if (predicate === 'Kurang') return 'red';
    return 'slate';
  }

  function computeTrackLocal(instrument, scoresMap) {
    const safe = scoresMap && typeof scoresMap === 'object' ? scoresMap : {};
    const competencies = [];
    let totalScore = 0;
    let totalRaw = 0;
    let totalInds = 0;
    let answeredInds = 0;
    let completedComps = 0;
    const domainMap = new Map();

    for (const comp of instrument.competencies) {
      const indCount = comp.indicators.length;
      const indMax = indCount * 2;
      let rawSum = 0;
      let compAns = 0;
      for (const ind of comp.indicators) {
        totalInds++;
        const entry = safe[ind.id];
        const sc = entry && (entry.score === 0 || entry.score === 1 || entry.score === 2) ? Number(entry.score) : null;
        if (sc !== null) {
          compAns++;
          answeredInds++;
          rawSum += sc;
        }
      }
      totalRaw += rawSum;
      const pct = indMax > 0 ? roundTo((rawSum / indMax) * 100, 2) : 0;
      let cScore = null;
      if (compAns > 0) {
        if (pct <= 25) cScore = 1;
        else if (pct <= 50) cScore = 2;
        else if (pct <= 75) cScore = 3;
        else cScore = 4;
        totalScore += cScore;
      }
      if (indCount > 0 && compAns === indCount) completedComps++;
      const row = {
        number: comp.number,
        code: comp.code,
        domain: comp.domain,
        title: comp.title,
        indicator_count: indCount,
        answered_count: compAns,
        raw_indicator_sum: rawSum,
        indicator_max: indMax,
        percent: pct,
        competency_score: cScore,
        is_complete: indCount > 0 && compAns === indCount
      };
      competencies.push(row);
      if (!domainMap.has(comp.domain)) {
        domainMap.set(comp.domain, { domain: comp.domain, competency_count: 0, completed_competencies: 0, score_sum: 0, max_possible: 0 });
      }
      const dm = domainMap.get(comp.domain);
      dm.competency_count += 1;
      dm.max_possible += 4;
      if (cScore !== null) dm.score_sum += cScore;
      if (row.is_complete) dm.completed_competencies += 1;
    }

    const maxScore = instrument.max_score;
    const conv = maxScore > 0 ? roundTo((totalScore / maxScore) * 100, 2) : 0;
    const band = answeredInds > 0 ? resolvePredicate(conv) : null;
    return {
      code: instrument.code,
      label: instrument.label,
      short_label: instrument.short_label,
      total_competencies: competencies.length,
      completed_competencies: completedComps,
      total_indicators: totalInds,
      answered_indicators: answeredInds,
      raw_indicator_sum: totalRaw,
      total_score: totalScore,
      max_score: maxScore,
      converted_score: conv,
      predicate: band ? band.predicate : 'Belum Dinilai',
      npk_percent: band ? band.npk : 0,
      is_complete: totalInds > 0 && answeredInds === totalInds,
      competencies,
      domains: Array.from(domainMap.values())
    };
  }

  function recomputeAssessmentLocal() {
    if (!state.detail || !state.catalog) return;
    const a = state.detail.assessment;
    const pInst = state.catalog.primary_instruments[a.primary_type];
    const primary = computeTrackLocal(pInst, a.primary_scores);
    let additional = null;
    if (a.additional_role && a.additional_role !== 'NONE' && state.catalog.additional_instruments[a.additional_role]) {
      additional = computeTrackLocal(state.catalog.additional_instruments[a.additional_role], a.additional_scores);
    }

    const golTable = state.catalog.golongan_table || [];
    const golInfo = golTable.find((g) => g.code === (a.is_asn ? a.golongan : 'NON_ASN')) || golTable[0];
    const hasAk = Boolean(a.is_asn) && golInfo && golInfo.akk !== null;
    const baseDiff = hasAk ? (golInfo.akk - golInfo.akpkb - golInfo.akp) : null;
    const jm = Number(a.teaching_hours_jm) || 0;
    const jwm = Number(a.mandatory_hours_jwm) || 24;
    const jmRatio = jm > 0 && jwm > 0 ? Math.min(1, jm / jwm) : 1;

    let akPrimary = null;
    let akAdditional = null;
    let akFinal = null;
    if (hasAk && primary.answered_indicators > 0) {
      akPrimary = roundTo((baseDiff * jmRatio * (primary.npk_percent / 100)) / 4, 3);
    }

    let finalScore = primary.converted_score;
    let finalPred = primary.predicate;
    if (additional) {
      if (primary.answered_indicators > 0 && additional.answered_indicators > 0) {
        finalScore = roundTo(0.5 * primary.converted_score + 0.5 * additional.converted_score, 2);
        finalPred = resolvePredicate(finalScore).predicate;
      } else if (additional.answered_indicators > 0) {
        finalScore = additional.converted_score;
        finalPred = additional.predicate;
      }
      if (hasAk && additional.answered_indicators > 0) {
        akAdditional = roundTo((baseDiff * 1 * (additional.npk_percent / 100)) / 4, 3);
      }
      if (akPrimary !== null && akAdditional !== null) {
        akFinal = roundTo(0.5 * akPrimary + 0.5 * akAdditional, 3);
      } else if (akPrimary !== null) {
        akFinal = roundTo(0.5 * akPrimary, 3);
      }
    } else {
      akFinal = akPrimary;
    }

    const totInd = primary.total_indicators + (additional ? additional.total_indicators : 0);
    const ansInd = primary.answered_indicators + (additional ? additional.answered_indicators : 0);
    a.computed = {
      primary,
      additional,
      has_additional_role: Boolean(additional),
      final_score: finalScore,
      final_predicate: ansInd > 0 ? finalPred : 'Belum Dinilai',
      is_asn: Boolean(a.is_asn),
      golongan: a.is_asn ? a.golongan : 'NON_ASN',
      golongan_info: golInfo,
      jm_ratio: roundTo(jmRatio, 4),
      base_ak_pool: baseDiff,
      ak_primary: akPrimary,
      ak_additional: akAdditional,
      ak_final: akFinal,
      total_indicators: totInd,
      answered_indicators: ansInd,
      progress_percent: totInd > 0 ? Math.round((ansInd / totInd) * 100) : 0,
      is_complete: primary.is_complete && (!additional || additional.is_complete)
    };
  }

  function isMobileViewport() {
    return typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 768px)').matches
      : window.innerWidth <= 768;
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  async function ensureCatalog() {
    if (state.catalog) return state.catalog;
    const res = await window.simataClient.getPkgCatalog();
    state.catalog = res.data;
    return state.catalog;
  }

  async function loadOverview() {
    const hubRoot = getEl('pkgHubView');
    if (hubRoot && !state.overview) {
      hubRoot.innerHTML = '<div class="pkg-card" style="text-align:center;padding:36px;color:#64748b;">Memuat Portal Penilaian Kinerja Guru (PKG)...</div>';
    }
    try {
      await ensureCatalog();
      const res = await window.simataClient.getPkgOverview({
        academic_year_id: state.academicYearId,
        primary_type: state.filters.primary_type,
        additional_role: state.filters.additional_role,
        assessment_kind: state.filters.assessment_kind,
        status: state.filters.status,
        search: state.filters.search
      });
      state.overview = res.data;
      state.academicYearId = res.data.academic_year_id;
      renderAll();
    } catch (err) {
      toast('error', 'Gagal Memuat PKG', err?.message || 'Terjadi kesalahan saat memuat data PKG.');
      if (hubRoot) {
        hubRoot.innerHTML = `<div class="pkg-card" style="color:#b91c1c;">Gagal memuat data PKG: ${esc(err?.message || err)}</div>`;
      }
    }
  }

  async function openWorkspace(pkgId, initialStep = 'instrument') {
    toast('loading', 'Memuat Lembar PKG', 'Mengambil data instrumen & referensi presensi guru...');
    try {
      await ensureCatalog();
      const res = await window.simataClient.getPkgAssessmentDetail(pkgId);
      state.detail = res.data;
      state.dirty = false;
      state.mode = 'workspace';
      state.activeCompNumber = 1;
      state.activeAddCompNumber = 1;
      if (initialStep === 'print' && isMobileViewport()) {
        state.activeStep = 'rekap';
      } else if (initialStep === 'additional' && !res.data.assessment.computed.has_additional_role) {
        state.activeStep = 'instrument';
      } else {
        state.activeStep = initialStep || 'instrument';
      }
      toast('success', 'Lembar PKG Siap', `${res.data.assessment.teacher_name}`);
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast('error', 'Gagal Membuka PKG', err?.message || 'Tidak dapat memuat detail penilaian.');
    }
  }

  function renderAll() {
    const hubEl = getEl('pkgHubView');
    const wsEl = getEl('pkgWorkspaceView');
    if (!hubEl || !wsEl) return;

    if (state.mode === 'workspace' && state.detail) {
      hubEl.style.display = 'none';
      wsEl.style.display = 'flex';
      renderWorkspace();
    } else {
      wsEl.style.display = 'none';
      hubEl.style.display = 'flex';
      renderHub();
    }
  }

  function renderHub() {
    const hubEl = getEl('pkgHubView');
    const ov = state.overview;
    const cat = state.catalog;
    if (!hubEl || !ov || !cat) return;

    const kpis = ov.kpis || {};
    const years = ov.academic_years || [];
    const primaryList = Object.values(cat.primary_instruments || {});
    const addList = Object.values(cat.additional_instruments || {});
    const items = ov.assessments || [];

    const activeTrackLabel = state.filters.primary_type
      ? ((cat.primary_instruments[state.filters.primary_type] || {}).short_label || state.filters.primary_type)
      : (state.filters.additional_role
        ? ((cat.additional_instruments[state.filters.additional_role] || {}).short_label || state.filters.additional_role)
        : '');

    hubEl.innerHTML = `
      <div class="pkg-header-row">
        <div class="pkg-title-block">
          <h2>Penilaian Kinerja Guru (PKG)</h2>
          <p class="pkg-subtitle">Standar Kepdirjen Pendis No. 1843 Tahun 2021 &bull; Periode ${esc(state.academicYearId)}</p>
        </div>
        <div class="pkg-header-actions">
          <select id="pkgHubYearSelect" class="pkg-select" aria-label="Pilih Tahun Ajaran PKG">
            ${years.map((y) => `<option value="${esc(y.academic_year_id)}" ${y.academic_year_id === state.academicYearId ? 'selected' : ''}>TA ${esc(y.name || y.academic_year_id)}${y.is_active ? ' (Aktif)' : ''}</option>`).join('')}
          </select>
          <button type="button" id="pkgOpenSettingsBtn" class="pkg-btn pkg-btn--outline">
            <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            <span>Identitas &amp; SK Penilai</span>
          </button>
          <button type="button" id="pkgExportExcelBtn" class="pkg-btn pkg-btn--emerald-outline pkg-export-btn">
            <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Export Excel</span>
          </button>
          <button type="button" id="pkgOpenCreateBtn" class="pkg-btn pkg-btn--primary">
            <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Buat Penilaian PKG</span>
          </button>
        </div>
      </div>

      <div class="pkg-kpi-grid">
        <div class="pkg-kpi-card">
          <div>
            <div class="pkg-kpi-label">Guru Dinilai</div>
            <div class="pkg-kpi-value-row">
              <span class="pkg-kpi-value">${esc(kpis.assessed_teachers_count || 0)} / ${esc(kpis.total_teachers || 0)}</span>
              <span style="font-size:12px;color:#64748b;font-weight:600;">Guru</span>
            </div>
          </div>
          <span class="pkg-kpi-icon pkg-kpi-icon--emerald">
            <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
        </div>

        <div class="pkg-kpi-card">
          <div>
            <div class="pkg-kpi-label">Rata-Rata Nilai</div>
            <div class="pkg-kpi-value-row">
              <span class="pkg-kpi-value">${kpis.avg_score ? formatNumberId(kpis.avg_score, 1) : '0,0'}</span>
              <span class="pkg-pill pkg-pill--${getPredicateTone(kpis.avg_predicate)}">${esc(kpis.avg_predicate || 'Belum Ada Data')}</span>
            </div>
          </div>
          <span class="pkg-kpi-icon pkg-kpi-icon--emerald">
            <svg viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          </span>
        </div>

        <div class="pkg-kpi-card">
          <div>
            <div class="pkg-kpi-label">Predikat Amat Baik</div>
            <div class="pkg-kpi-value-row">
              <span class="pkg-kpi-value">${esc(kpis.amat_baik_count || 0)}</span>
              <span class="pkg-pill pkg-pill--amber">Sangat Baik</span>
            </div>
          </div>
          <span class="pkg-kpi-icon pkg-kpi-icon--amber">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>
          </span>
        </div>

        <div class="pkg-kpi-card">
          <div>
            <div class="pkg-kpi-label">Perlu Finalisasi</div>
            <div class="pkg-kpi-value-row">
              <span class="pkg-kpi-value">${esc(kpis.draft_count || 0)}</span>
              <span class="pkg-pill pkg-pill--blue">Draft (${esc(kpis.final_count || 0)} Final)</span>
            </div>
          </div>
          <span class="pkg-kpi-icon pkg-kpi-icon--blue">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </span>
        </div>
      </div>

      <div class="pkg-card pkg-portal-card">
        <div class="pkg-card-head" style="margin-bottom:10px;">
          <h3 class="pkg-card-title">
            <span>Portal Cepat Instrumen PKG</span>
            <span style="font-size:12px;font-weight:500;color:#64748b;">(Klik untuk filter atau buat penilaian langsung sesuai jalur Excel)</span>
          </h3>
          ${activeTrackLabel ? `
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="pkg-pill pkg-pill--green">Filter: ${esc(activeTrackLabel)}</span>
              <button type="button" class="pkg-btn pkg-btn--sm pkg-btn--primary js-pkg-create-with-active">+ Buat ${esc(activeTrackLabel)}</button>
              <button type="button" class="pkg-btn pkg-btn--sm pkg-btn--outline js-pkg-clear-track">Tampilkan Semua</button>
            </div>
          ` : ''}
        </div>
        <div class="pkg-portal-section">
          <div>
            <div class="pkg-portal-group-label">Jalur Guru Utama</div>
            <div class="pkg-chip-row">
              ${primaryList.map((inst) => {
                const isAct = state.filters.primary_type === inst.code;
                const cnt = (kpis.by_primary_type && kpis.by_primary_type[inst.code]) || 0;
                return `<button type="button" class="pkg-quick-chip ${isAct ? 'is-active' : ''}" data-quick-primary="${esc(inst.code)}">
                  <span>${esc(inst.short_label)} &bull; ${inst.competencies.length} Komp.</span>
                  <span class="pkg-chip-count">${cnt}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
          <div>
            <div class="pkg-portal-group-label">Tugas Tambahan (Bobot Gabungan 50%)</div>
            <div class="pkg-chip-row">
              ${addList.map((inst) => {
                const isAct = state.filters.additional_role === inst.code;
                const cnt = (kpis.by_additional_role && kpis.by_additional_role[inst.code]) || 0;
                return `<button type="button" class="pkg-quick-chip ${isAct ? 'is-active' : ''}" data-quick-additional="${esc(inst.code)}">
                  <span>${esc(inst.short_label)}</span>
                  <span class="pkg-chip-count">${cnt}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="pkg-card">
        <div class="pkg-table-toolbar">
          <h3 class="pkg-card-title">Daftar Penilaian Guru &mdash; Tahun ${esc(state.academicYearId)}</h3>
          <div class="pkg-filter-controls">
            <input type="search" id="pkgSearchInput" class="pkg-input" style="min-width:210px;" placeholder="Cari nama guru atau NIP..." value="${esc(state.filters.search)}">
            <select id="pkgKindFilter" class="pkg-select" aria-label="Filter Jenis Penilaian">
              <option value="">Jenis: Semua</option>
              ${(cat.assessment_kinds || []).map((k) => `<option value="${esc(k.code)}" ${state.filters.assessment_kind === k.code ? 'selected' : ''}>${esc(k.code)}</option>`).join('')}
            </select>
            <select id="pkgStatusFilter" class="pkg-select" aria-label="Filter Status PKG">
              <option value="">Status: Semua</option>
              <option value="DRAFT" ${state.filters.status === 'DRAFT' ? 'selected' : ''}>Draft</option>
              <option value="FINAL" ${state.filters.status === 'FINAL' ? 'selected' : ''}>Final</option>
            </select>
          </div>
        </div>

        <div class="pkg-mobile-filter-chips">
          <button type="button" class="pkg-mob-filter-chip ${!state.filters.status ? 'is-active' : ''}" data-mob-status="">Semua</button>
          <button type="button" class="pkg-mob-filter-chip ${state.filters.status === 'DRAFT' ? 'is-active' : ''}" data-mob-status="DRAFT">Draft</button>
          <button type="button" class="pkg-mob-filter-chip ${state.filters.status === 'FINAL' ? 'is-active' : ''}" data-mob-status="FINAL">Final</button>
        </div>

        ${items.length === 0 ? `
          <div style="text-align:center;padding:34px 16px;color:#64748b;">
            <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:4px;">Belum ada data penilaian PKG pada filter ini</div>
            <div style="font-size:13px;margin-bottom:14px;">Klik tombol <strong>Buat Penilaian PKG</strong> untuk mulai menilai guru sesuai Juknis 1843/2021.</div>
            <button type="button" class="pkg-btn pkg-btn--primary js-pkg-empty-create">+ Buat Penilaian PKG</button>
          </div>
        ` : `
          <div class="pkg-table-wrap">
            <table class="pkg-table">
              <thead>
                <tr>
                  <th style="width:44px;">No</th>
                  <th>Nama Guru</th>
                  <th>Jenis PKG &amp; Tugas Tambahan</th>
                  <th>Nilai (0&ndash;100)</th>
                  <th>Predikat &amp; AK</th>
                  <th>Status</th>
                  <th style="text-align:right;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${items.map((item, idx) => renderDesktopRow(item, idx)).join('')}
              </tbody>
            </table>
          </div>

          <div class="pkg-mobile-list">
            ${items.map((item) => renderMobileCard(item)).join('')}
          </div>
        `}
      </div>
    `;

    bindHubEvents();
  }

  function renderDesktopRow(item, idx) {
    const comp = item.computed;
    const pShort = comp.primary.short_label;
    const aShort = comp.additional ? ` + ${comp.additional.short_label}` : '';
    const hasScore = comp.answered_indicators > 0;
    const akText = comp.is_asn && comp.ak_final !== null ? `${formatNumberId(comp.ak_final, 2)} AK` : 'Non-ASN';
    const predTone = getPredicateTone(comp.final_predicate);
    const statusBadge = item.status === 'FINAL'
      ? '<span class="pkg-pill pkg-pill--emerald">&#9679; Final</span>'
      : `<span class="pkg-pill pkg-pill--amber">&#9679; Draft (${comp.answered_indicators}/${comp.total_indicators})</span>`;

    return `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <div class="pkg-teacher-name">${esc(item.teacher_name)}</div>
          <div class="pkg-teacher-sub">${item.teacher_nip ? 'NIP: ' + esc(item.teacher_nip) : 'Non-NIP'} &bull; ${esc(item.assessment_kind)}</div>
        </td>
        <td>
          <div style="font-weight:600;">${esc(pShort)}${esc(aShort)}</div>
          <div class="pkg-teacher-sub">${comp.is_asn ? 'ASN Gol. ' + esc(comp.golongan) : 'Mode Non-ASN / GTY'}</div>
        </td>
        <td>
          <strong style="font-size:14.5px;">${hasScore ? formatNumberId(comp.final_score, 2) : '-'}</strong>
        </td>
        <td>
          <span class="pkg-pill pkg-pill--${predTone}">${esc(comp.final_predicate)} &bull; ${esc(akText)}</span>
        </td>
        <td>${statusBadge}</td>
        <td style="text-align:right;">
          <div class="pkg-row-actions">
            <button type="button" class="pkg-btn pkg-btn--sm pkg-btn--outline js-pkg-open-ws" data-pkg-id="${esc(item.pkg_id)}" data-step="instrument">${item.status === 'FINAL' ? 'Lihat' : (comp.answered_indicators > 0 ? 'Lanjut' : 'Nilai')}</button>
            <button type="button" class="pkg-btn pkg-btn--sm pkg-btn--outline js-pkg-open-ws" data-pkg-id="${esc(item.pkg_id)}" data-step="rekap">Rekap</button>
            ${item.status === 'FINAL' || comp.answered_indicators > 0
              ? `<button type="button" class="pkg-btn pkg-btn--sm pkg-btn--emerald-outline pkg-btn-print js-pkg-open-ws" data-pkg-id="${esc(item.pkg_id)}" data-step="print">Cetak</button>`
              : ''}
            <button type="button" class="pkg-btn pkg-btn--sm pkg-btn--danger-outline js-pkg-delete" data-pkg-id="${esc(item.pkg_id)}" data-teacher-name="${esc(item.teacher_name)}" title="Hapus Penilaian">Hapus</button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderMobileCard(item) {
    const comp = item.computed;
    const pShort = comp.primary.short_label;
    const aShort = comp.additional ? ` + ${comp.additional.short_label}` : '';
    const hasScore = comp.answered_indicators > 0;
    const predTone = getPredicateTone(comp.final_predicate);
    const statusLabel = item.status === 'FINAL'
      ? `${comp.final_predicate}`
      : `Draft ${comp.answered_indicators}/${comp.total_indicators}`;

    return `
      <div class="pkg-mob-card">
        <div class="pkg-mob-card-top">
          <div>
            <div class="pkg-teacher-name">${esc(item.teacher_name)}</div>
            <div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;">
              <span class="pkg-pill pkg-pill--slate">${esc(pShort)}${esc(aShort)}</span>
              <span class="pkg-pill pkg-pill--slate">${comp.is_asn ? esc(comp.golongan) : 'GTY'}</span>
            </div>
          </div>
          <div class="pkg-mob-score-col">
            <div class="pkg-mob-score-num">${hasScore ? formatNumberId(comp.final_score, 1) : '-'}</div>
            <span class="pkg-pill pkg-pill--${item.status === 'FINAL' ? predTone : 'amber'}" style="margin-top:4px;">${esc(statusLabel)}</span>
          </div>
        </div>
        <div class="pkg-mob-actions">
          <button type="button" class="pkg-btn pkg-btn--outline pkg-btn--sm js-pkg-open-ws" data-pkg-id="${esc(item.pkg_id)}" data-step="instrument">${item.status === 'FINAL' ? 'Lihat Nilai' : (comp.answered_indicators > 0 ? 'Lanjutkan Nilai' : 'Mulai Nilai')}</button>
          <button type="button" class="pkg-btn pkg-btn--emerald-outline pkg-btn--sm js-pkg-open-ws" data-pkg-id="${esc(item.pkg_id)}" data-step="rekap">Rekap</button>
        </div>
      </div>
    `;
  }

  function bindHubEvents() {
    const yearSel = getEl('pkgHubYearSelect');
    if (yearSel) {
      yearSel.addEventListener('change', function () {
        state.academicYearId = this.value;
        loadOverview();
      });
    }

    const searchInput = getEl('pkgSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.filters.search = this.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadOverview, 320);
      });
    }

    const kindSel = getEl('pkgKindFilter');
    if (kindSel) {
      kindSel.addEventListener('change', function () {
        state.filters.assessment_kind = this.value;
        loadOverview();
      });
    }

    const statusSel = getEl('pkgStatusFilter');
    if (statusSel) {
      statusSel.addEventListener('change', function () {
        state.filters.status = this.value;
        loadOverview();
      });
    }

    document.querySelectorAll('[data-mob-status]').forEach((btn) => {
      btn.addEventListener('click', function () {
        state.filters.status = this.dataset.mobStatus || '';
        loadOverview();
      });
    });

    document.querySelectorAll('[data-quick-primary]').forEach((btn) => {
      btn.addEventListener('click', function () {
        const code = this.dataset.quickPrimary;
        state.filters.primary_type = state.filters.primary_type === code ? '' : code;
        state.filters.additional_role = '';
        loadOverview();
      });
    });

    document.querySelectorAll('[data-quick-additional]').forEach((btn) => {
      btn.addEventListener('click', function () {
        const code = this.dataset.quickAdditional;
        state.filters.additional_role = state.filters.additional_role === code ? '' : code;
        state.filters.primary_type = '';
        loadOverview();
      });
    });

    document.querySelectorAll('.js-pkg-clear-track').forEach((btn) => {
      btn.addEventListener('click', function () {
        state.filters.primary_type = '';
        state.filters.additional_role = '';
        loadOverview();
      });
    });

    document.querySelectorAll('.js-pkg-create-with-active, .js-pkg-empty-create, #pkgOpenCreateBtn').forEach((btn) => {
      btn.addEventListener('click', function () {
        openCreateModal({
          primary_type: state.filters.primary_type || 'GURU_MAPEL',
          additional_role: state.filters.additional_role || 'NONE'
        });
      });
    });

    const settingsBtn = getEl('pkgOpenSettingsBtn');
    if (settingsBtn) settingsBtn.addEventListener('click', openSettingsModal);

    const exportBtn = getEl('pkgExportExcelBtn');
    if (exportBtn) exportBtn.addEventListener('click', handleExportHubExcel);

    document.querySelectorAll('.js-pkg-open-ws').forEach((btn) => {
      btn.addEventListener('click', function () {
        openWorkspace(this.dataset.pkgId, this.dataset.step || 'instrument');
      });
    });

    document.querySelectorAll('.js-pkg-delete').forEach((btn) => {
      btn.addEventListener('click', function () {
        const pkgId = this.dataset.pkgId;
        const name = this.dataset.teacherName || 'guru ini';
        openConfirmModal({
          title: 'Hapus Penilaian PKG?',
          message: `Data penilaian PKG untuk ${name} beserta seluruh skor indikatornya akan dihapus permanen.`,
          confirmLabel: 'Ya, Hapus Data',
          danger: true,
          onConfirm: async function () {
            toast('loading', 'Menghapus PKG', `Menghapus penilaian ${name}...`);
            try {
              await window.simataClient.deletePkgAssessment(pkgId);
              toast('success', 'Berhasil Dihapus', `Penilaian PKG ${name} telah dihapus.`);
              await loadOverview();
            } catch (err) {
              toast('error', 'Gagal Menghapus', err?.message || 'Tidak dapat menghapus penilaian.');
            }
          }
        });
      });
    });
  }

  // ==========================================================================
  // WORKSPACE (5 TAHAP ALA EXCEL + KALKULATOR LIVE)
  // ==========================================================================

  function renderWorkspace() {
    const wsEl = getEl('pkgWorkspaceView');
    const detail = state.detail;
    if (!wsEl || !detail || !state.catalog) return;

    const a = detail.assessment;
    const comp = a.computed;
    const hasAdd = comp.has_additional_role;
    const isFinal = a.status === 'FINAL';

    const steps = [
      { id: 'identity', label: '1. Identitas', disabled: false },
      { id: 'instrument', label: `2. Instrumen Guru (${comp.primary.total_competencies})`, disabled: false },
      { id: 'additional', label: hasAdd ? `3. ${comp.additional.short_label}` : '3. Tugas Tambahan', disabled: false },
      { id: 'rekap', label: '4. Rekap & AK', disabled: false },
      { id: 'print', label: '5. Laporan & Cetak', disabled: false }
    ];

    wsEl.innerHTML = `
      <div class="pkg-subnav-bar">
        <div class="pkg-subnav-top">
          <div class="pkg-subnav-identity">
            <button type="button" id="pkgBackHomeBtn" class="pkg-btn pkg-btn--outline pkg-btn--sm">&larr; Home PKG</button>
            <div class="pkg-teacher-chip">
              <strong>${esc(a.teacher_name)}</strong>
              <span>&bull; ${esc(comp.primary.short_label)}${hasAdd ? ' + ' + esc(comp.additional.short_label) : ''}</span>
              <span>&bull; ${comp.is_asn ? 'ASN Gol. ' + esc(comp.golongan) : 'Non-ASN / GTY'}</span>
              <span>&bull; ${esc(a.assessment_kind)}</span>
            </div>
            ${isFinal
              ? '<span class="pkg-pill pkg-pill--emerald">&#10003; FINAL</span>'
              : '<span class="pkg-pill pkg-pill--amber">&#9679; DRAFT</span>'}
            ${state.dirty ? '<span class="pkg-pill pkg-pill--blue">Ada perubahan belum disimpan</span>' : ''}
          </div>
          <div class="pkg-header-actions">
            ${isFinal
              ? `<button type="button" id="pkgReopenDraftBtn" class="pkg-btn pkg-btn--outline pkg-btn--sm">Buka Draft</button>`
              : `<button type="button" id="pkgSaveDraftBtn" class="pkg-btn pkg-btn--outline pkg-btn--sm">Simpan Draft</button>
                 <button type="button" id="pkgFinalizeBtn" class="pkg-btn pkg-btn--primary pkg-btn--sm">Finalisasi PKG</button>`}
          </div>
        </div>

        <div class="pkg-stepper-tabs">
          ${steps.map((s) => `
            <button type="button" class="pkg-step-tab ${state.activeStep === s.id ? 'is-active' : ''}" data-step="${s.id}">
              ${esc(s.label)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="pkg-workspace-grid">
        <div id="pkgStepBody">
          ${renderActiveStepBody()}
        </div>

        <aside class="pkg-sticky-summary">
          ${renderSummaryPanel()}
        </aside>
      </div>

      <div class="pkg-mobile-sticky-bar">
        <div>
          <div style="font-size:11px;color:#64748b;font-weight:700;">Progres ${comp.answered_indicators}/${comp.total_indicators} (${comp.progress_percent}%)</div>
          <div style="font-size:14px;font-weight:800;color:#0f172a;">Nilai: ${comp.answered_indicators > 0 ? formatNumberId(comp.final_score, 1) : '-'} &bull; ${esc(comp.final_predicate)}</div>
        </div>
        <button type="button" id="pkgMobSaveBtn" class="pkg-btn pkg-btn--primary pkg-btn--sm">${isFinal ? 'Rekap &rarr;' : 'Simpan &amp; Lanjut &rarr;'}</button>
      </div>
    `;

    bindWorkspaceEvents();
  }

  function renderSummaryPanel() {
    const a = state.detail.assessment;
    const comp = a.computed;
    const activeTrack = (state.activeStep === 'additional' && comp.additional) ? comp.additional : comp.primary;
    const predTone = getPredicateTone(comp.final_predicate);
    const akText = comp.is_asn && comp.golongan_info && comp.golongan_info.akk !== null
      ? `ASN Gol. ${comp.golongan} &rarr; ${comp.golongan_info.next_golongan || ''}`
      : 'Mode Non-ASN / GTY';

    return `
      <div class="pkg-card">
        <h3 class="pkg-card-title" style="margin-bottom:10px;">Ringkasan Skor &amp; Angka Kredit</h3>

        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:700;">
          <span>Skor ${esc(activeTrack.short_label)}: ${activeTrack.total_score} / ${activeTrack.max_score}</span>
          <span style="color:#15803d;">${comp.progress_percent}%</span>
        </div>
        <div class="pkg-score-progress-bar">
          <div class="pkg-score-progress-fill" style="width:${comp.progress_percent}%;"></div>
        </div>
        <div style="font-size:11.5px;color:#64748b;margin-top:6px;">
          Indikator terjawab: <strong>${comp.answered_indicators} / ${comp.total_indicators}</strong>
        </div>

        <div class="pkg-conversion-box" style="margin-top:12px;">
          <div style="font-size:11.5px;color:#64748b;font-weight:700;">${comp.has_additional_role ? 'Nilai Gabungan Akhir (0–100)' : 'Nilai Konversi (0–100)'}</div>
          <div class="pkg-conversion-num">${comp.answered_indicators > 0 ? formatNumberId(comp.final_score, 2) : '-'}</div>
          <div style="margin-top:6px;">
            <span class="pkg-pill pkg-pill--${predTone}">Predikat: ${esc(comp.final_predicate)}${comp.answered_indicators > 0 ? ` (${activeTrack.npk_percent}%)` : ''}</span>
          </div>
        </div>

        <div class="pkg-ak-box" style="margin-top:12px;">
          <div style="font-weight:800;color:#0f172a;margin-bottom:6px;">Perhitungan Angka Kredit (AK)</div>
          <div class="pkg-ak-row">
            <span>Konversi ${esc(comp.primary.short_label)}</span>
            <strong>${comp.primary.answered_indicators > 0 ? formatNumberId(comp.primary.converted_score, 2) : '-'}</strong>
          </div>
          ${comp.additional ? `
            <div class="pkg-ak-row">
              <span>Konversi ${esc(comp.additional.short_label)}</span>
              <strong>${comp.additional.answered_indicators > 0 ? formatNumberId(comp.additional.converted_score, 2) : '-'}</strong>
            </div>
          ` : ''}
          ${comp.is_asn && comp.golongan_info && comp.golongan_info.akk !== null ? `
            <div class="pkg-ak-row">
              <span>AK Guru Utama ${comp.has_additional_role ? '(50%)' : ''}</span>
              <strong>${comp.ak_primary !== null ? formatNumberId(comp.has_additional_role ? comp.ak_primary * 0.5 : comp.ak_primary, 3) : '-'}</strong>
            </div>
            ${comp.additional ? `
              <div class="pkg-ak-row">
                <span>AK Tugas Tambahan (50%)</span>
                <strong>${comp.ak_additional !== null ? formatNumberId(comp.ak_additional * 0.5, 3) : '-'}</strong>
              </div>
            ` : ''}
            <div class="pkg-ak-total">
              <span>Total AK / Tahun</span>
              <span>${comp.ak_final !== null ? formatNumberId(comp.ak_final, 3) : '-'}</span>
            </div>
          ` : `
            <div style="margin-top:6px;padding:7px 9px;border-radius:8px;background:#f1f5f9;color:#475569;font-size:11.5px;line-height:1.4;">
              Mode <strong>Non-ASN / GTY</strong> aktif. Nilai &amp; Predikat dihitung penuh sesuai Juknis 1843/2021 tanpa kredit golongan PNS.
            </div>
          `}
          <div style="margin-top:8px;font-size:11px;color:#64748b;">Status: ${akText}</div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
          <button type="button" class="pkg-btn pkg-btn--outline js-pkg-jump-step" data-step="rekap">Lihat Rekap Lengkap</button>
          <button type="button" id="pkgPrintAllBtn" class="pkg-btn pkg-btn--emerald-outline pkg-print-btn">
            <svg viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            <span>Cetak Paket 6 Dokumen PDF</span>
          </button>
          <div style="font-size:11px;color:#64748b;text-align:center;" class="pkg-print-btn">
            Sampul &bull; Identitas &bull; Instrumen &bull; Rekap &bull; AK &bull; Laporan TTE
          </div>
        </div>
      </div>
    `;
  }

  function renderActiveStepBody() {
    if (state.activeStep === 'identity') return renderStepIdentity();
    if (state.activeStep === 'instrument') return renderStepInstrument('primary');
    if (state.activeStep === 'additional') return renderStepInstrument('additional');
    if (state.activeStep === 'rekap') return renderStepRekap();
    if (state.activeStep === 'print') return renderStepPrint();
    return renderStepInstrument('primary');
  }

  function renderStepIdentity() {
    const a = state.detail.assessment;
    const att = state.detail.attendance_reference || {};
    const cat = state.catalog;
    const isFinal = a.status === 'FINAL';
    const disabledAttr = isFinal ? 'disabled' : '';
    const golList = (cat.golongan_table || []).filter((g) => g.code !== 'NON_ASN');

    return `
      <div class="pkg-card">
        <div class="pkg-card-head">
          <h3 class="pkg-card-title">1. Identitas Guru Dinilai &amp; Pengaturan Golongan</h3>
          <span class="pkg-pill pkg-pill--slate">${esc(a.assessment_kind)} &bull; TA ${esc(a.academic_year_id)}</span>
        </div>

        <div class="pkg-form-grid">
          <div class="pkg-form-group">
            <label>Jalur Instrumen Guru Utama</label>
            <select id="pkgIdPrimaryType" class="pkg-select" ${disabledAttr}>
              ${Object.values(cat.primary_instruments).map((inst) => `<option value="${esc(inst.code)}" ${a.primary_type === inst.code ? 'selected' : ''}>${esc(inst.label)} (${inst.competencies.length} Komp.)</option>`).join('')}
            </select>
          </div>

          <div class="pkg-form-group">
            <label>Tugas Tambahan (Bobot 50%)</label>
            <select id="pkgIdAdditionalRole" class="pkg-select" ${disabledAttr}>
              <option value="NONE" ${a.additional_role === 'NONE' ? 'selected' : ''}>Tidak Ada Tugas Tambahan</option>
              ${Object.values(cat.additional_instruments).map((inst) => `<option value="${esc(inst.code)}" ${a.additional_role === inst.code ? 'selected' : ''}>${esc(inst.label)}</option>`).join('')}
            </select>
          </div>

          <div class="pkg-form-group">
            <label>Status Kepegawaian (Mode Angka Kredit)</label>
            <select id="pkgIdIsAsn" class="pkg-select" ${disabledAttr}>
              <option value="0" ${!a.is_asn ? 'selected' : ''}>Non-ASN / GTY (Tanpa Golongan PNS)</option>
              <option value="1" ${a.is_asn ? 'selected' : ''}>ASN / PNS (Hitung AK Otomatis)</option>
            </select>
          </div>

          <div class="pkg-form-group">
            <label>Golongan Ruang (Jika ASN)</label>
            <select id="pkgIdGolongan" class="pkg-select" ${disabledAttr} ${!a.is_asn ? 'disabled' : ''}>
              <option value="NON_ASN">Belum Ada Golongan</option>
              ${golList.map((g) => `<option value="${esc(g.code)}" ${a.golongan === g.code ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
            </select>
          </div>

          <div class="pkg-form-group">
            <label>Pangkat / Jabatan Fungsional</label>
            <input type="text" id="pkgIdPangkat" class="pkg-input" value="${esc(a.pangkat_custom || a.pangkat_label || '')}" placeholder="Contoh: Guru Tetap Yayasan / Guru Pertama" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>NUPTK / NRG</label>
            <input type="text" id="pkgIdNuptk" class="pkg-input" value="${esc(a.nuptk_nrg || '')}" placeholder="Masukkan NUPTK / NRG" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>TMT Guru</label>
            <input type="text" id="pkgIdTmtGuru" class="pkg-input" value="${esc(a.tmt_guru || '')}" placeholder="Contoh: 01 Juli 2021" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>TMT Tugas Tambahan (Opsional)</label>
            <input type="text" id="pkgIdTmtAdd" class="pkg-input" value="${esc(a.tmt_additional || '')}" placeholder="Contoh: 01 Juli 2024" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>Masa Kerja</label>
            <input type="text" id="pkgIdMasaKerja" class="pkg-input" value="${esc(a.masa_kerja || '')}" placeholder="Contoh: 5 Tahun 4 Bulan" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>Tanggal Penilaian</label>
            <input type="date" id="pkgIdDate" class="pkg-input" value="${esc(a.assessment_date || '')}" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>Mata Pelajaran / Program Keahlian</label>
            <input type="text" id="pkgIdProdi" class="pkg-input" value="${esc(a.program_keahlian || '')}" placeholder="Contoh: Matematika / Al-Qur'an Hadits" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>Periode Penilaian (Label Cetak)</label>
            <input type="text" id="pkgIdPeriodLabel" class="pkg-input" value="${esc(a.period_label || '')}" placeholder="Contoh: 02 Januari s.d. 31 Desember 2026" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>Jam Mengajar / Minggu (JM)</label>
            <input type="number" min="0" max="120" step="1" id="pkgIdJm" class="pkg-input" value="${a.teaching_hours_jm !== null ? esc(a.teaching_hours_jm) : ''}" placeholder="Contoh: 24" ${disabledAttr}>
          </div>

          <div class="pkg-form-group">
            <label>Beban Wajib (JWM)</label>
            <input type="number" min="1" max="60" step="1" id="pkgIdJwm" class="pkg-input" value="${esc(a.mandatory_hours_jwm || 24)}" ${disabledAttr}>
          </div>
        </div>

        <div class="pkg-att-ref-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong style="font-size:13px;color:#0f172a;">Referensi Presensi Guru SIMATA (TA ${esc(a.academic_year_id)})</strong>
            <span class="pkg-pill pkg-pill--${att.attendance_pct !== null && att.attendance_pct >= 90 ? 'emerald' : 'slate'}">
              Kehadiran: ${att.attendance_pct !== null ? formatNumberId(att.attendance_pct, 1) + '%' : 'Belum Ada Data'}
            </span>
          </div>
          <div class="pkg-att-ref-grid">
            <div class="pkg-att-stat"><strong>${att.total_days || 0}</strong><span>Hari Tercatat</span></div>
            <div class="pkg-att-stat"><strong style="color:#15803d;">${att.hadir_days || 0}</strong><span>Hadir</span></div>
            <div class="pkg-att-stat"><strong style="color:#1d4ed8;">${att.izin_days || 0}</strong><span>Izin/Tugas</span></div>
            <div class="pkg-att-stat"><strong style="color:#b45309;">${att.sakit_days || 0}</strong><span>Sakit</span></div>
            <div class="pkg-att-stat"><strong style="color:#b91c1c;">${att.alpa_days || 0}</strong><span>Alpa</span></div>
          </div>
        </div>

        <div class="pkg-comp-footer">
          <span style="font-size:12px;color:#64748b;">Perubahan tipe guru/tugas tambahan otomatis memperbarui lembar instrumen terkait.</span>
          <button type="button" id="pkgIdentitySaveNextBtn" class="pkg-btn pkg-btn--primary">${isFinal ? 'Lanjut ke Instrumen &rarr;' : 'Simpan &amp; Lanjut Instrumen &rarr;'}</button>
        </div>
      </div>
    `;
  }

  function renderStepInstrument(trackKind) {
    const a = state.detail.assessment;
    const cat = state.catalog;
    const isFinal = a.status === 'FINAL';

    if (trackKind === 'additional' && (!a.additional_role || a.additional_role === 'NONE')) {
      return `
        <div class="pkg-card">
          <h3 class="pkg-card-title">3. Instrumen Tugas Tambahan (Opsional)</h3>
          <p style="font-size:13.5px;color:#475569;margin:10px 0 14px;line-height:1.5;">
            Guru ini belum dipilih memiliki Tugas Tambahan (Wakabid / Kepala Perpustakaan / Kepala Laboratorium). Jika guru mendapat tugas tambahan sesuai SK, pilih langsung di bawah ini (bobot gabungan otomatis <strong>50% Guru Utama + 50% Tugas Tambahan</strong>):
          </p>
          <div class="pkg-chip-row">
            ${Object.values(cat.additional_instruments).map((inst) => `
              <button type="button" class="pkg-quick-chip js-pkg-assign-add-role" data-add-role="${esc(inst.code)}" ${isFinal ? 'disabled' : ''}>
                + Pilih ${esc(inst.short_label)} (${inst.competencies.length} Komp.)
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    const inst = trackKind === 'additional'
      ? cat.additional_instruments[a.additional_role]
      : cat.primary_instruments[a.primary_type];
    const scoresMap = trackKind === 'additional' ? a.additional_scores : a.primary_scores;
    const trackSummary = trackKind === 'additional' ? a.computed.additional : a.computed.primary;
    const currentNum = trackKind === 'additional' ? state.activeAddCompNumber : state.activeCompNumber;
    const totalComps = inst.competencies.length;
    const safeNum = Math.min(Math.max(1, currentNum), totalComps);
    const activeComp = inst.competencies[safeNum - 1];
    const activeCompSummary = trackSummary.competencies[safeNum - 1];

    return `
      <div class="pkg-card">
        <div class="pkg-comp-nav">
          ${trackSummary.competencies.map((c) => `
            <button type="button" class="pkg-comp-pill ${c.number === safeNum ? 'is-active' : (c.is_complete ? 'is-done' : '')}" data-comp-track="${trackKind}" data-comp-num="${c.number}">
              <span>K${c.number}</span>
              ${c.is_complete ? '<span>&#10003;</span>' : ''}
            </button>
          `).join('')}
        </div>

        <div class="pkg-card-head" style="padding-bottom:12px;border-bottom:1px solid #e2e8f0;">
          <div>
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:4px;">
              <span class="pkg-pill pkg-pill--green">Aspek ${esc(activeComp.domain)}</span>
              <span style="font-size:12px;color:#64748b;font-weight:700;">Kompetensi ${activeComp.number} dari ${totalComps}</span>
            </div>
            <h3 class="pkg-card-title">${esc(activeComp.code)}. ${esc(activeComp.title)}</h3>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="pkg-pill pkg-pill--${activeCompSummary.competency_score ? 'emerald' : 'slate'}">
              Skor Komp. ${activeComp.number}: ${activeCompSummary.competency_score !== null ? activeCompSummary.competency_score : '-'} / 4 (${formatNumberId(activeCompSummary.percent, 0)}%)
            </span>
          </div>
        </div>

        ${!isFinal ? `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <span style="font-size:12px;color:#64748b;">Klik skor <strong>0</strong> (Tidak Ada), <strong>1</strong> (Sebagian), atau <strong>2</strong> (Terpenuhi Seluruhnya) per indikator.</span>
            <button type="button" class="pkg-btn pkg-btn--sm pkg-btn--outline js-pkg-mark-all-ev" data-track="${trackKind}" data-comp-num="${safeNum}">Tandai Semua Bukti Ada &#10003;</button>
          </div>
        ` : ''}

        <div class="pkg-ind-list">
          ${activeComp.indicators.map((ind) => {
            const entry = scoresMap[ind.id] || {};
            const selScore = (entry.score === 0 || entry.score === 1 || entry.score === 2) ? entry.score : null;
            const evObj = entry.evidences || {};
            return `
              <div class="pkg-ind-card">
                <div class="pkg-ind-top">
                  <div class="pkg-ind-title">${ind.no}. ${esc(ind.text)}</div>
                  <div class="pkg-score-seg">
                    ${[
                      { v: 0, lbl: 'Tidak Ada' },
                      { v: 1, lbl: 'Sebagian' },
                      { v: 2, lbl: 'Terpenuhi' }
                    ].map((opt) => `
                      <button type="button"
                        class="pkg-score-opt ${selScore === opt.v ? 'is-selected-' + opt.v : ''}"
                        data-score-track="${trackKind}"
                        data-ind-id="${esc(ind.id)}"
                        data-score-val="${opt.v}"
                        ${isFinal ? 'disabled' : ''}>
                        <span class="pkg-score-num">${opt.v}</span>
                        <span>${opt.lbl}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
                ${ind.evidences.length > 0 ? `
                  <div class="pkg-ev-box">
                    <div class="pkg-ev-header">
                      <span>Bukti / Fakta Pendukung (${ind.evidences.length} item)</span>
                      ${!isFinal ? `<button type="button" class="pkg-ev-toggle-all js-pkg-ind-ev-all" data-track="${trackKind}" data-ind-id="${esc(ind.id)}">Centang Semua</button>` : ''}
                    </div>
                    <div class="pkg-ev-items">
                      ${ind.evidences.map((evText, evIdx) => `
                        <label class="pkg-ev-item">
                          <input type="checkbox"
                            class="js-pkg-ev-check"
                            data-track="${trackKind}"
                            data-ind-id="${esc(ind.id)}"
                            data-ev-idx="${evIdx}"
                            ${evObj[evIdx] ? 'checked' : ''}
                            ${isFinal ? 'disabled' : ''}>
                          <span>${esc(evText)}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>

        <div class="pkg-comp-footer">
          <button type="button" class="pkg-btn pkg-btn--outline js-pkg-prev-comp" data-track="${trackKind}" ${safeNum <= 1 ? 'disabled' : ''}>
            &larr; Kompetensi ${safeNum > 1 ? safeNum - 1 : 1}
          </button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${!isFinal ? `<button type="button" class="pkg-btn pkg-btn--outline js-pkg-save-inline">Simpan Draft</button>` : ''}
            <button type="button" class="pkg-btn pkg-btn--primary js-pkg-next-comp" data-track="${trackKind}">
              ${safeNum < totalComps
                ? (isFinal ? `Lanjut K${safeNum + 1} &rarr;` : `Simpan &amp; Lanjut K${safeNum + 1} &rarr;`)
                : (isFinal ? 'Lihat Rekap &amp; AK &rarr;' : 'Simpan &amp; Lihat Rekap &rarr;')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderStepRekap() {
    const a = state.detail.assessment;
    const comp = a.computed;
    const isFinal = a.status === 'FINAL';

    const renderTrackTable = (trackTitle, track) => `
      <div style="margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <h4 style="margin:0;font-size:14.5px;font-weight:800;">${esc(trackTitle)}</h4>
          <span class="pkg-pill pkg-pill--${getPredicateTone(track.predicate)}">
            Total Skor: ${track.total_score}/${track.max_score} &bull; Konversi: ${formatNumberId(track.converted_score, 2)} (${esc(track.predicate)})
          </span>
        </div>
        <div class="pkg-table-wrap" style="display:block;">
          <table class="pkg-table">
            <thead>
              <tr>
                <th style="width:45px;">No</th>
                <th>Domain &amp; Kompetensi</th>
                <th style="text-align:center;">Skor Indikator</th>
                <th style="text-align:center;">%</th>
                <th style="text-align:center;">Nilai (1&ndash;4)</th>
              </tr>
            </thead>
            <tbody>
              ${track.competencies.map((c) => `
                <tr>
                  <td>${c.number}</td>
                  <td>
                    <div style="font-weight:600;">${esc(c.title)}</div>
                    <div class="pkg-teacher-sub">${esc(c.domain)} &bull; Terjawab ${c.answered_count}/${c.indicator_count}</div>
                  </td>
                  <td style="text-align:center;">${c.raw_indicator_sum} / ${c.indicator_max}</td>
                  <td style="text-align:center;">${formatNumberId(c.percent, 0)}%</td>
                  <td style="text-align:center;">
                    <span class="pkg-pill pkg-pill--${c.competency_score ? 'emerald' : 'slate'}">
                      ${c.competency_score !== null ? c.competency_score : 'Belum'}
                    </span>
                  </td>
                </tr>
              `).join('')}
              <tr style="background:#f8fafc;font-weight:800;">
                <td colspan="2">Total Nilai PKG (${esc(track.short_label)})</td>
                <td style="text-align:center;">${track.raw_indicator_sum}</td>
                <td style="text-align:center;">Konversi: ${formatNumberId(track.converted_score, 2)}</td>
                <td style="text-align:center;">${track.total_score} / ${track.max_score}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    return `
      <div class="pkg-card">
        <div class="pkg-card-head">
          <h3 class="pkg-card-title">4. Rekapitulasi Hasil &amp; Perhitungan Angka Kredit</h3>
          ${!isFinal
            ? `<button type="button" id="pkgFinalizeFromRekapBtn" class="pkg-btn pkg-btn--primary pkg-btn--sm">Finalisasi PKG Sekarang</button>`
            : `<button type="button" id="pkgJumpToPrintBtn" class="pkg-btn pkg-btn--emerald-outline pkg-btn--sm pkg-print-btn">Buka Menu Cetak PDF &rarr;</button>`}
        </div>

        ${renderTrackTable(`Jalur Utama: ${comp.primary.label}`, comp.primary)}
        ${comp.additional ? renderTrackTable(`Tugas Tambahan (Bobot 50%): ${comp.additional.label}`, comp.additional) : ''}

        <div class="pkg-form-group" style="margin-top:12px;">
          <label for="pkgEvaluatorNotesInput">Catatan &amp; Rekomendasi Tim Penilai (Tercetak di Laporan Persetujuan)</label>
          <textarea id="pkgEvaluatorNotesInput" class="pkg-textarea" rows="3" placeholder="Contoh: Perlu penguatan analisis butir soal AKM dan pemanfaatan media ajar digital..." ${isFinal ? 'disabled' : ''}>${esc(a.evaluator_notes || '')}</textarea>
        </div>

        ${!isFinal ? `
          <div class="pkg-comp-footer">
            <span style="font-size:12px;color:#64748b;">Simpan catatan terlebih dahulu sebelum memfinalisasi dokumen PKG.</span>
            <button type="button" id="pkgSaveNotesBtn" class="pkg-btn pkg-btn--outline">Simpan Catatan Penilai</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderStepPrint() {
    const a = state.detail.assessment;
    const docs = [
      { id: 'COVER', title: '1. Sampul / Jilid PKG', desc: 'Halaman sampul resmi Kemendikbud/Kemenag lengkap identitas guru, NUPTK, mapel, periode, & logo madrasah.' },
      { id: 'IDENTITY', title: '2. Format Identitas Diri', desc: 'Biodata guru yang dinilai, instansi madrasah, identitas penilai, nomor & tanggal SK penugasan.' },
      { id: 'INSTRUMENT', title: '3. Instrumen Penilaian Lengkap', desc: 'Seluruh kompetensi & indikator beserta bukti/fakta Ya/Tidak, skor 0/1/2, persentase, dan nilai 1–4.' },
      { id: 'REKAP', title: '4. Rekapitulasi Hasil PKG', desc: 'Tabel ringkasan nilai per kompetensi per domain (Pedagogik, Kepribadian, Sosial, Profesional & Tugas Tambahan).' },
      { id: 'AK', title: '5. Perolehan Angka Kredit (AK)', desc: 'Konversi skala 0–100, predikat, perhitungan AKK/AKPKB/AKP (atau keterangan Non-ASN/GTY) & gabungan 50%/50%.' },
      { id: 'LAPORAN', title: '6. Laporan & Persetujuan TTE', desc: 'Lembar laporan evaluasi akhir dengan tanda tangan Guru Dinilai, Penilai, & QR TTE Kepala Madrasah.' }
    ];

    return `
      <div class="pkg-card">
        <div class="pkg-card-head">
          <div>
            <h3 class="pkg-card-title">5. Laporan Resmi &amp; Cetak Paket Dokumen PKG</h3>
            <p class="pkg-subtitle">Otomatis menggunakan Kop Madrasah &amp; QR TTE Kepala Madrasah dari Pengaturan Cetak SIMATA.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="pkgExportSingleExcelBtn" class="pkg-btn pkg-btn--outline pkg-export-btn">Export Excel (.xlsx)</button>
            <button type="button" id="pkgPrintAllPackageBtn" class="pkg-btn pkg-btn--primary pkg-print-btn">Cetak Paket 6 Dokumen sekaligus</button>
          </div>
        </div>

        ${a.status !== 'FINAL' ? `
          <div style="margin-bottom:14px;padding:10px 14px;border-radius:10px;background:#fef3c7;border:1px solid #fde68a;color:#92400e;font-size:12.5px;">
            <strong>Catatan:</strong> Penilaian ini masih berstatus <strong>DRAFT</strong> (${a.computed.answered_indicators}/${a.computed.total_indicators} indikator terisi). Anda tetap bisa pratinjau cetak, atau finalisasi terlebih dahulu agar dokumen sah.
          </div>
        ` : ''}

        <div class="pkg-doc-grid">
          ${docs.map((d) => `
            <div class="pkg-doc-card">
              <div>
                <h4>${esc(d.title)}</h4>
                <p>${esc(d.desc)}</p>
              </div>
              <button type="button" class="pkg-btn pkg-btn--emerald-outline pkg-btn--sm pkg-print-btn js-pkg-print-doc" data-doc-type="${d.id}">
                Cetak ${esc(d.title.split('. ')[1])}
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function collectIdentityFormIntoState() {
    const a = state.detail && state.detail.assessment;
    if (!a || a.status === 'FINAL') return;
    const val = (id) => {
      const el = getEl(id);
      return el ? el.value : undefined;
    };
    const pType = val('pkgIdPrimaryType');
    if (pType) a.primary_type = pType;
    const addRole = val('pkgIdAdditionalRole');
    if (addRole) a.additional_role = addRole;
    const isAsnVal = val('pkgIdIsAsn');
    if (isAsnVal !== undefined) a.is_asn = isAsnVal === '1';
    const gol = val('pkgIdGolongan');
    if (gol !== undefined) a.golongan = a.is_asn ? gol : 'NON_ASN';
    const pangkat = val('pkgIdPangkat');
    if (pangkat !== undefined) a.pangkat_custom = pangkat;
    const nuptk = val('pkgIdNuptk');
    if (nuptk !== undefined) a.nuptk_nrg = nuptk;
    const tmtG = val('pkgIdTmtGuru');
    if (tmtG !== undefined) a.tmt_guru = tmtG;
    const tmtA = val('pkgIdTmtAdd');
    if (tmtA !== undefined) a.tmt_additional = tmtA;
    const mk = val('pkgIdMasaKerja');
    if (mk !== undefined) a.masa_kerja = mk;
    const dt = val('pkgIdDate');
    if (dt !== undefined) a.assessment_date = dt;
    const prodi = val('pkgIdProdi');
    if (prodi !== undefined) a.program_keahlian = prodi;
    const perLbl = val('pkgIdPeriodLabel');
    if (perLbl !== undefined) a.period_label = perLbl;
    const jm = val('pkgIdJm');
    if (jm !== undefined) a.teaching_hours_jm = jm === '' ? null : Number(jm);
    const jwm = val('pkgIdJwm');
    if (jwm !== undefined) a.mandatory_hours_jwm = Number(jwm) || 24;
    recomputeAssessmentLocal();
  }

  async function persistCurrentAssessment(silent = false) {
    if (!state.detail) return true;
    const a = state.detail.assessment;
    if (a.status === 'FINAL') return true;
    if (state.activeStep === 'identity') {
      collectIdentityFormIntoState();
    }
    const notesEl = getEl('pkgEvaluatorNotesInput');
    if (notesEl) a.evaluator_notes = notesEl.value;

    if (!silent) toast('loading', 'Menyimpan PKG', 'Menyimpan progres penilaian ke database...');
    try {
      const res = await window.simataClient.updatePkgAssessment(a.pkg_id, {
        primary_type: a.primary_type,
        additional_role: a.additional_role,
        period_label: a.period_label,
        assessment_date: a.assessment_date,
        is_asn: a.is_asn,
        golongan: a.golongan,
        pangkat_custom: a.pangkat_custom,
        tmt_guru: a.tmt_guru,
        tmt_additional: a.tmt_additional,
        masa_kerja: a.masa_kerja,
        nuptk_nrg: a.nuptk_nrg,
        specialization: a.specialization,
        program_keahlian: a.program_keahlian,
        teaching_hours_jm: a.teaching_hours_jm,
        mandatory_hours_jwm: a.mandatory_hours_jwm,
        primary_scores: a.primary_scores,
        additional_scores: a.additional_scores,
        evaluator_notes: a.evaluator_notes
      });
      state.detail = res.data;
      state.dirty = false;
      if (!silent) toast('success', 'Tersimpan', 'Progres penilaian PKG berhasil disimpan.');
      renderWorkspace();
      return true;
    } catch (err) {
      toast('error', 'Gagal Menyimpan', err?.message || 'Tidak dapat menyimpan perubahan.');
      return false;
    }
  }

  function bindWorkspaceEvents() {
    const a = state.detail.assessment;
    const isFinal = a.status === 'FINAL';

    const backBtn = getEl('pkgBackHomeBtn');
    if (backBtn) {
      backBtn.addEventListener('click', async function () {
        if (state.dirty && !isFinal) {
          await persistCurrentAssessment(true);
        }
        state.mode = 'hub';
        state.detail = null;
        await loadOverview();
      });
    }

    document.querySelectorAll('.pkg-step-tab[data-step], .js-pkg-jump-step[data-step]').forEach((btn) => {
      btn.addEventListener('click', async function () {
        if (state.activeStep === 'identity' && !isFinal) collectIdentityFormIntoState();
        if (state.dirty && !isFinal) {
          await persistCurrentAssessment(true);
        }
        state.activeStep = this.dataset.step;
        renderWorkspace();
      });
    });

    const saveDraftBtn = getEl('pkgSaveDraftBtn');
    if (saveDraftBtn) saveDraftBtn.addEventListener('click', () => persistCurrentAssessment(false));

    const saveInlineBtn = document.querySelector('.js-pkg-save-inline');
    if (saveInlineBtn) saveInlineBtn.addEventListener('click', () => persistCurrentAssessment(false));

    const saveNotesBtn = getEl('pkgSaveNotesBtn');
    if (saveNotesBtn) saveNotesBtn.addEventListener('click', () => persistCurrentAssessment(false));

    const doFinalize = () => {
      openConfirmModal({
        title: 'Finalisasi Penilaian PKG?',
        message: `Setelah berstatus FINAL, nilai ${a.teacher_name} siap dicetak sebagai dokumen resmi. Anda tetap dapat membuka Draft kembali bila diperlukan.`,
        confirmLabel: 'Ya, Finalisasi PKG',
        danger: false,
        onConfirm: async function () {
          if (state.dirty) {
            const ok = await persistCurrentAssessment(true);
            if (!ok) return;
          }
          toast('loading', 'Memfinalisasi PKG', 'Memvalidasi kelengkapan seluruh indikator...');
          try {
            const res = await window.simataClient.finalizePkgAssessment(a.pkg_id);
            state.detail = res.data;
            state.dirty = false;
            toast('success', 'PKG Selesai & Final', `Penilaian ${a.teacher_name} resmi berstatus FINAL.`);
            renderWorkspace();
          } catch (err) {
            toast('error', 'Belum Dapat Difinalisasi', err?.message || 'Pastikan seluruh indikator sudah dinilai.');
          }
        }
      });
    };

    const finBtn = getEl('pkgFinalizeBtn');
    if (finBtn) finBtn.addEventListener('click', doFinalize);
    const finRekapBtn = getEl('pkgFinalizeFromRekapBtn');
    if (finRekapBtn) finRekapBtn.addEventListener('click', doFinalize);

    const reopenBtn = getEl('pkgReopenDraftBtn');
    if (reopenBtn) {
      reopenBtn.addEventListener('click', async function () {
        toast('loading', 'Membuka Draft', 'Mengubah status kembali ke Draft...');
        try {
          const res = await window.simataClient.reopenPkgAssessment(a.pkg_id);
          state.detail = res.data;
          state.dirty = false;
          toast('success', 'Mode Draft Aktif', 'Silakan lakukan penyuntingan penilaian.');
          renderWorkspace();
        } catch (err) {
          toast('error', 'Gagal Membuka Draft', err?.message || 'Terjadi kesalahan.');
        }
      });
    }

    // Identity live toggle ASN vs Non-ASN
    const asnSel = getEl('pkgIdIsAsn');
    const golSel = getEl('pkgIdGolongan');
    const pangkatIn = getEl('pkgIdPangkat');
    if (asnSel && golSel) {
      asnSel.addEventListener('change', function () {
        const isAsn = this.value === '1';
        golSel.disabled = !isAsn || isFinal;
        if (!isAsn) {
          golSel.value = 'NON_ASN';
          if (pangkatIn && !pangkatIn.value) pangkatIn.value = 'Guru Tetap Yayasan / Non-ASN';
        } else if (golSel.value === 'NON_ASN') {
          golSel.value = 'III.a';
        }
        state.dirty = true;
      });
      golSel.addEventListener('change', function () {
        const info = (state.catalog.golongan_table || []).find((g) => g.code === this.value);
        if (info && pangkatIn) pangkatIn.value = info.pangkat;
        state.dirty = true;
      });
    }

    const idSaveNext = getEl('pkgIdentitySaveNextBtn');
    if (idSaveNext) {
      idSaveNext.addEventListener('click', async function () {
        if (!isFinal) {
          collectIdentityFormIntoState();
          const ok = await persistCurrentAssessment(false);
          if (!ok) return;
        }
        state.activeStep = 'instrument';
        state.activeCompNumber = 1;
        renderWorkspace();
      });
    }

    // Assign Additional Role directly from Step 3 prompt
    document.querySelectorAll('.js-pkg-assign-add-role').forEach((btn) => {
      btn.addEventListener('click', async function () {
        a.additional_role = this.dataset.addRole;
        recomputeAssessmentLocal();
        state.activeAddCompNumber = 1;
        await persistCurrentAssessment(false);
      });
    });

    // Competency pill navigation
    document.querySelectorAll('[data-comp-num]').forEach((btn) => {
      btn.addEventListener('click', function () {
        const tr = this.dataset.compTrack;
        const num = parseInt(this.dataset.compNum, 10) || 1;
        if (tr === 'additional') state.activeAddCompNumber = num;
        else state.activeCompNumber = num;
        renderWorkspace();
      });
    });

    // 0 / 1 / 2 Scoring buttons
    document.querySelectorAll('[data-score-val]').forEach((btn) => {
      btn.addEventListener('click', function () {
        if (isFinal) return;
        const tr = this.dataset.scoreTrack;
        const indId = this.dataset.indId;
        const val = parseInt(this.dataset.scoreVal, 10);
        const map = tr === 'additional' ? a.additional_scores : a.primary_scores;
        if (!map[indId]) map[indId] = { score: null, evidences: {}, note: '' };
        map[indId].score = val;
        // Auto-check all evidences when selecting 2 (Terpenuhi Seluruhnya) if none checked yet
        if (val === 2 && Object.keys(map[indId].evidences || {}).length === 0) {
          const inst = tr === 'additional' ? state.catalog.additional_instruments[a.additional_role] : state.catalog.primary_instruments[a.primary_type];
          for (const c of inst.competencies) {
            const found = c.indicators.find((x) => x.id === indId);
            if (found) {
              found.evidences.forEach((_, i) => { map[indId].evidences[i] = true; });
              break;
            }
          }
        }
        state.dirty = true;
        recomputeAssessmentLocal();
        renderWorkspace();
      });
    });

    // Evidence individual checkbox
    document.querySelectorAll('.js-pkg-ev-check').forEach((chk) => {
      chk.addEventListener('change', function () {
        if (isFinal) return;
        const tr = this.dataset.track;
        const indId = this.dataset.indId;
        const evIdx = this.dataset.evIdx;
        const map = tr === 'additional' ? a.additional_scores : a.primary_scores;
        if (!map[indId]) map[indId] = { score: null, evidences: {}, note: '' };
        if (!map[indId].evidences) map[indId].evidences = {};
        map[indId].evidences[evIdx] = this.checked;
        state.dirty = true;
      });
    });

    // Mark all evidence per indicator
    document.querySelectorAll('.js-pkg-ind-ev-all').forEach((btn) => {
      btn.addEventListener('click', function () {
        if (isFinal) return;
        const tr = this.dataset.track;
        const indId = this.dataset.indId;
        const map = tr === 'additional' ? a.additional_scores : a.primary_scores;
        const inst = tr === 'additional' ? state.catalog.additional_instruments[a.additional_role] : state.catalog.primary_instruments[a.primary_type];
        if (!map[indId]) map[indId] = { score: null, evidences: {}, note: '' };
        for (const c of inst.competencies) {
          const found = c.indicators.find((x) => x.id === indId);
          if (found) {
            found.evidences.forEach((_, i) => { map[indId].evidences[i] = true; });
            break;
          }
        }
        state.dirty = true;
        renderWorkspace();
      });
    });

    // Mark all evidence in competency
    document.querySelectorAll('.js-pkg-mark-all-ev').forEach((btn) => {
      btn.addEventListener('click', function () {
        if (isFinal) return;
        const tr = this.dataset.track;
        const num = parseInt(this.dataset.compNum, 10) || 1;
        const map = tr === 'additional' ? a.additional_scores : a.primary_scores;
        const inst = tr === 'additional' ? state.catalog.additional_instruments[a.additional_role] : state.catalog.primary_instruments[a.primary_type];
        const comp = inst.competencies[num - 1];
        if (comp) {
          for (const ind of comp.indicators) {
            if (!map[ind.id]) map[ind.id] = { score: null, evidences: {}, note: '' };
            ind.evidences.forEach((_, i) => { map[ind.id].evidences[i] = true; });
          }
          state.dirty = true;
          renderWorkspace();
        }
      });
    });

    // Prev / Next competency + Mobile bottom save CTA
    const goPrev = (tr) => {
      if (tr === 'additional') {
        if (state.activeAddCompNumber > 1) state.activeAddCompNumber--;
      } else {
        if (state.activeCompNumber > 1) state.activeCompNumber--;
      }
      renderWorkspace();
    };
    const goNext = async (tr) => {
      if (!isFinal && state.dirty) {
        const ok = await persistCurrentAssessment(true);
        if (!ok) return;
      }
      const inst = tr === 'additional' ? state.catalog.additional_instruments[a.additional_role] : state.catalog.primary_instruments[a.primary_type];
      const cur = tr === 'additional' ? state.activeAddCompNumber : state.activeCompNumber;
      if (inst && cur < inst.competencies.length) {
        if (tr === 'additional') state.activeAddCompNumber = cur + 1;
        else state.activeCompNumber = cur + 1;
      } else if (tr === 'primary' && a.computed.has_additional_role) {
        state.activeStep = 'additional';
        state.activeAddCompNumber = 1;
      } else {
        state.activeStep = 'rekap';
      }
      renderWorkspace();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.querySelectorAll('.js-pkg-prev-comp').forEach((btn) => {
      btn.addEventListener('click', () => goPrev(btn.dataset.track));
    });
    document.querySelectorAll('.js-pkg-next-comp').forEach((btn) => {
      btn.addEventListener('click', () => goNext(btn.dataset.track));
    });

    const mobSaveBtn = getEl('pkgMobSaveBtn');
    if (mobSaveBtn) {
      mobSaveBtn.addEventListener('click', async function () {
        if (state.activeStep === 'instrument' || state.activeStep === 'additional') {
          await goNext(state.activeStep === 'additional' ? 'additional' : 'primary');
        } else {
          if (!isFinal && state.dirty) await persistCurrentAssessment(false);
          state.activeStep = 'rekap';
          renderWorkspace();
        }
      });
    }

    const jumpPrintBtn = getEl('pkgJumpToPrintBtn');
    if (jumpPrintBtn) {
      jumpPrintBtn.addEventListener('click', function () {
        state.activeStep = 'print';
        renderWorkspace();
      });
    }

    const printAllBtn = getEl('pkgPrintAllBtn');
    if (printAllBtn) printAllBtn.addEventListener('click', () => printPkgDocuments('ALL'));
    const printAllPkgBtn = getEl('pkgPrintAllPackageBtn');
    if (printAllPkgBtn) printAllPkgBtn.addEventListener('click', () => printPkgDocuments('ALL'));

    document.querySelectorAll('.js-pkg-print-doc').forEach((btn) => {
      btn.addEventListener('click', () => printPkgDocuments(btn.dataset.docType));
    });

    const expSingleBtn = getEl('pkgExportSingleExcelBtn');
    if (expSingleBtn) expSingleBtn.addEventListener('click', handleExportSingleExcel);
  }

  // ==========================================================================
  // MODALS: IDENTITAS & SK PENILAI, BUAT PKG BARU, & KONFIRMASI SIMATA
  // ==========================================================================

  async function openSettingsModal() {
    const modal = getEl('pkgSettingsModal');
    const body = getEl('pkgSettingsModalBody');
    if (!modal || !body) return;
    modal.classList.add('is-open');
    body.innerHTML = '<div style="padding:24px;text-align:center;color:#64748b;">Memuat Identitas Madrasah, Kamad, &amp; SK Penilai...</div>';

    try {
      const res = await window.simataClient.getPkgSettings(state.academicYearId);
      const s = res.data || {};
      const golList = (state.catalog && state.catalog.golongan_table) || [];

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;border-radius:10px;background:#ecfdf5;border:1px solid #bbf7d0;">
          <span style="font-size:12.5px;color:#14532d;">Data ini berlaku untuk seluruh penilaian PKG pada <strong>Tahun Ajaran ${esc(s.academic_year_id)}</strong>.</span>
          <button type="button" id="pkgSyncFromPrintSettingsBtn" class="pkg-btn pkg-btn--sm pkg-btn--emerald-outline">Sinkron dari Pengaturan Cetak</button>
        </div>

        <div class="pkg-form-grid">
          <div class="pkg-form-group is-full"><strong style="font-size:13px;color:#15803d;">A. Data Madrasah</strong></div>
          <div class="pkg-form-group">
            <label>Nama Madrasah</label>
            <input type="text" id="pkgSetMadrasahName" class="pkg-input" value="${esc(s.madrasah_name || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Telepon / Fax</label>
            <input type="text" id="pkgSetMadrasahPhone" class="pkg-input" value="${esc(s.madrasah_phone || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Desa / Kelurahan</label>
            <input type="text" id="pkgSetKel" class="pkg-input" value="${esc(s.madrasah_kelurahan || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Kecamatan</label>
            <input type="text" id="pkgSetKec" class="pkg-input" value="${esc(s.madrasah_kecamatan || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Kabupaten / Kota</label>
            <input type="text" id="pkgSetKab" class="pkg-input" value="${esc(s.madrasah_kabupaten || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Provinsi</label>
            <input type="text" id="pkgSetProv" class="pkg-input" value="${esc(s.madrasah_provinsi || '')}">
          </div>

          <div class="pkg-form-group is-full" style="margin-top:6px;"><strong style="font-size:13px;color:#15803d;">B. Data Kepala Madrasah</strong></div>
          <div class="pkg-form-group">
            <label>Nama Kepala Madrasah</label>
            <input type="text" id="pkgSetKamadName" class="pkg-input" value="${esc(s.kamad_name || '')}">
          </div>
          <div class="pkg-form-group">
            <label>NIP Kepala Madrasah</label>
            <input type="text" id="pkgSetKamadNip" class="pkg-input" value="${esc(s.kamad_nip || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Golongan Kepala Madrasah</label>
            <select id="pkgSetKamadGol" class="pkg-select">
              ${golList.map((g) => `<option value="${esc(g.code)}" ${s.kamad_golongan === g.code ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
            </select>
          </div>
          <div class="pkg-form-group">
            <label>Pangkat / Jabatan Kamad</label>
            <input type="text" id="pkgSetKamadPangkat" class="pkg-input" value="${esc(s.kamad_pangkat_custom || '')}">
          </div>

          <div class="pkg-form-group is-full" style="margin-top:6px;"><strong style="font-size:13px;color:#15803d;">C. Data Penilai &amp; SK Penugasan PKG</strong></div>
          <div class="pkg-form-group">
            <label>Nama Penilai PKG</label>
            <input type="text" id="pkgSetAssessorName" class="pkg-input" value="${esc(s.assessor_name || '')}">
          </div>
          <div class="pkg-form-group">
            <label>NIP Penilai</label>
            <input type="text" id="pkgSetAssessorNip" class="pkg-input" value="${esc(s.assessor_nip || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Golongan Penilai</label>
            <select id="pkgSetAssessorGol" class="pkg-select">
              ${golList.map((g) => `<option value="${esc(g.code)}" ${s.assessor_golongan === g.code ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
            </select>
          </div>
          <div class="pkg-form-group">
            <label>SK Penugasan</label>
            <input type="text" id="pkgSetSkTitle" class="pkg-input" value="${esc(s.assessor_sk_title || 'Tim Penilai PKG')}">
          </div>
          <div class="pkg-form-group">
            <label>Nomor SK</label>
            <input type="text" id="pkgSetSkNum" class="pkg-input" value="${esc(s.assessor_sk_number || '')}" placeholder="Contoh: 460/MA-AT/2026">
          </div>
          <div class="pkg-form-group">
            <label>Tanggal SK</label>
            <input type="text" id="pkgSetSkDate" class="pkg-input" value="${esc(s.assessor_sk_date || '')}" placeholder="Contoh: 05 September 2026">
          </div>
          <div class="pkg-form-group">
            <label>Berlaku s.d.</label>
            <input type="text" id="pkgSetSkValid" class="pkg-input" value="${esc(s.assessor_sk_valid_until || '')}">
          </div>
          <div class="pkg-form-group">
            <label>Periode Penilaian Default</label>
            <input type="text" id="pkgSetDefPeriod" class="pkg-input" value="${esc(s.default_period_label || '')}">
          </div>
        </div>
      `;

      const syncBtn = getEl('pkgSyncFromPrintSettingsBtn');
      if (syncBtn && window.SimataPrint) {
        syncBtn.addEventListener('click', function () {
          const ps = window.SimataPrint.getSettings();
          if (ps.school_name) getEl('pkgSetMadrasahName').value = ps.school_name;
          if (ps.principal_name) getEl('pkgSetKamadName').value = ps.principal_name;
          if (ps.principal_nip !== undefined) getEl('pkgSetKamadNip').value = ps.principal_nip || '';
          toast('success', 'Disinkronkan', 'Nama madrasah & Kepala Madrasah diambil dari Pengaturan Cetak SIMATA.');
        });
      }

      const saveBtn = getEl('pkgSettingsSaveBtn');
      if (saveBtn) {
        saveBtn.onclick = async function () {
          toast('loading', 'Menyimpan Pengaturan', 'Menyimpan Identitas & SK Penilai PKG...');
          try {
            await window.simataClient.savePkgSettings({
              academic_year_id: state.academicYearId,
              madrasah_name: getEl('pkgSetMadrasahName').value,
              madrasah_phone: getEl('pkgSetMadrasahPhone').value,
              madrasah_kelurahan: getEl('pkgSetKel').value,
              madrasah_kecamatan: getEl('pkgSetKec').value,
              madrasah_kabupaten: getEl('pkgSetKab').value,
              madrasah_provinsi: getEl('pkgSetProv').value,
              kamad_name: getEl('pkgSetKamadName').value,
              kamad_nip: getEl('pkgSetKamadNip').value,
              kamad_golongan: getEl('pkgSetKamadGol').value,
              kamad_pangkat_custom: getEl('pkgSetKamadPangkat').value,
              assessor_name: getEl('pkgSetAssessorName').value,
              assessor_nip: getEl('pkgSetAssessorNip').value,
              assessor_golongan: getEl('pkgSetAssessorGol').value,
              assessor_sk_title: getEl('pkgSetSkTitle').value,
              assessor_sk_number: getEl('pkgSetSkNum').value,
              assessor_sk_date: getEl('pkgSetSkDate').value,
              assessor_sk_valid_until: getEl('pkgSetSkValid').value,
              default_period_label: getEl('pkgSetDefPeriod').value
            });
            modal.classList.remove('is-open');
            toast('success', 'Pengaturan Tersimpan', 'Identitas & SK Penilai PKG berhasil disimpan.');
            await loadOverview();
          } catch (err) {
            toast('error', 'Gagal Menyimpan', err?.message || 'Tidak dapat menyimpan pengaturan PKG.');
          }
        };
      }
    } catch (err) {
      body.innerHTML = `<div style="color:#b91c1c;">Gagal memuat pengaturan: ${esc(err?.message || err)}</div>`;
    }
  }

  function openCreateModal(preset = {}) {
    const modal = getEl('pkgCreateModal');
    const body = getEl('pkgCreateModalBody');
    const ov = state.overview;
    const cat = state.catalog;
    if (!modal || !body || !ov || !cat) return;

    const teachers = ov.teachers || [];
    const prePrimary = preset.primary_type || 'GURU_MAPEL';
    const preAdd = preset.additional_role || 'NONE';
    const golList = (cat.golongan_table || []).filter((g) => g.code !== 'NON_ASN');

    body.innerHTML = `
      <div class="pkg-form-grid">
        <div class="pkg-form-group is-full">
          <label>Pilih Guru yang Dinilai (Dari Master Data Guru SIMATA)</label>
          <select id="pkgCrTeacher" class="pkg-select">
            <option value="">-- Pilih Guru --</option>
            ${teachers.map((t) => `<option value="${esc(t.teacher_id)}">${esc(t.name)}${t.subject ? ' — ' + esc(t.subject) : ''}</option>`).join('')}
          </select>
        </div>

        <div class="pkg-form-group">
          <label>Jenis Penilaian</label>
          <select id="pkgCrKind" class="pkg-select">
            ${(cat.assessment_kinds || []).map((k) => `<option value="${esc(k.code)}" ${k.code === 'SUMATIF' ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}
          </select>
        </div>

        <div class="pkg-form-group">
          <label>Tanggal Penilaian</label>
          <input type="date" id="pkgCrDate" class="pkg-input" value="${esc((typeof window.getWibTodayISODate === 'function' ? window.getWibTodayISODate() : new Date().toISOString().slice(0, 10)))}">
        </div>

        <div class="pkg-form-group">
          <label>Jalur Instrumen Guru Utama</label>
          <select id="pkgCrPrimary" class="pkg-select">
            ${Object.values(cat.primary_instruments).map((inst) => `<option value="${esc(inst.code)}" ${inst.code === prePrimary ? 'selected' : ''}>${esc(inst.label)} (${inst.competencies.length} Komp.)</option>`).join('')}
          </select>
        </div>

        <div class="pkg-form-group">
          <label>Tugas Tambahan (Bobot 50%)</label>
          <select id="pkgCrAdditional" class="pkg-select">
            <option value="NONE" ${preAdd === 'NONE' ? 'selected' : ''}>Tidak Ada Tugas Tambahan</option>
            ${Object.values(cat.additional_instruments).map((inst) => `<option value="${esc(inst.code)}" ${inst.code === preAdd ? 'selected' : ''}>${esc(inst.label)}</option>`).join('')}
          </select>
        </div>

        <div class="pkg-form-group">
          <label>Status Kepegawaian (Mode Angka Kredit)</label>
          <select id="pkgCrIsAsn" class="pkg-select">
            <option value="0" selected>Non-ASN / GTY (Tanpa Golongan PNS)</option>
            <option value="1">ASN / PNS (Hitung AK Otomatis)</option>
          </select>
        </div>

        <div class="pkg-form-group">
          <label>Golongan Ruang (Khusus ASN)</label>
          <select id="pkgCrGolongan" class="pkg-select" disabled>
            <option value="NON_ASN">Non-ASN / GTY</option>
            ${golList.map((g) => `<option value="${esc(g.code)}">${esc(g.label)}</option>`).join('')}
          </select>
        </div>

        <div class="pkg-form-group">
          <label>Mata Pelajaran / Program Keahlian</label>
          <input type="text" id="pkgCrProdi" class="pkg-input" placeholder="Otomatis terisi saat memilih guru">
        </div>

        <div class="pkg-form-group">
          <label>Jam Mengajar / Minggu (JM)</label>
          <input type="number" min="0" max="120" id="pkgCrJm" class="pkg-input" placeholder="Contoh: 24">
        </div>
      </div>
    `;

    const tSel = getEl('pkgCrTeacher');
    const prodiIn = getEl('pkgCrProdi');
    const jmIn = getEl('pkgCrJm');
    const pSel = getEl('pkgCrPrimary');
    if (tSel) {
      tSel.addEventListener('change', function () {
        const found = teachers.find((t) => t.teacher_id === this.value);
        if (found) {
          if (prodiIn) prodiIn.value = found.subject || '';
          if (jmIn && found.teaching_hours) jmIn.value = found.teaching_hours;
          if (pSel && /bk|konseling/i.test(String(found.subject || '') + ' ' + String(found.position || ''))) {
            pSel.value = 'GURU_BK';
          } else if (pSel && /\btik\b|informatika|komputer/i.test(String(found.subject || ''))) {
            pSel.value = 'GURU_TIK';
          }
        }
      });
    }

    const crAsn = getEl('pkgCrIsAsn');
    const crGol = getEl('pkgCrGolongan');
    if (crAsn && crGol) {
      crAsn.addEventListener('change', function () {
        const isAsn = this.value === '1';
        crGol.disabled = !isAsn;
        if (!isAsn) crGol.value = 'NON_ASN';
        else if (crGol.value === 'NON_ASN') crGol.value = 'III.a';
      });
    }

    modal.classList.add('is-open');

    const submitBtn = getEl('pkgCreateSubmitBtn');
    if (submitBtn) {
      submitBtn.onclick = async function () {
        const teacherId = getEl('pkgCrTeacher').value;
        if (!teacherId) {
          toast('error', 'Pilih Guru', 'Silakan pilih guru yang akan dinilai terlebih dahulu.');
          return;
        }
        toast('loading', 'Membuat Penilaian PKG', 'Menyiapkan instrumen kompetensi...');
        try {
          const isAsn = getEl('pkgCrIsAsn').value === '1';
          const res = await window.simataClient.createPkgAssessment({
            academic_year_id: state.academicYearId,
            teacher_id: teacherId,
            assessment_kind: getEl('pkgCrKind').value,
            assessment_date: getEl('pkgCrDate').value,
            primary_type: getEl('pkgCrPrimary').value,
            additional_role: getEl('pkgCrAdditional').value,
            is_asn: isAsn,
            golongan: isAsn ? getEl('pkgCrGolongan').value : 'NON_ASN',
            program_keahlian: getEl('pkgCrProdi').value,
            teaching_hours_jm: getEl('pkgCrJm').value || null
          });
          modal.classList.remove('is-open');
          state.detail = res.data;
          state.dirty = false;
          state.mode = 'workspace';
          state.activeStep = 'instrument';
          state.activeCompNumber = 1;
          toast('success', 'Penilaian Dibuat', 'Silakan isi indikator kompetensi PKG.');
          renderAll();
        } catch (err) {
          toast('error', 'Gagal Membuat PKG', err?.message || 'Tidak dapat membuat penilaian baru.');
        }
      };
    }
  }

  function openConfirmModal({ title, message, confirmLabel, danger, onConfirm }) {
    const modal = getEl('pkgConfirmModal');
    if (!modal) return;
    getEl('pkgConfirmTitle').textContent = title || 'Konfirmasi';
    getEl('pkgConfirmMessage').textContent = message || '';
    const okBtn = getEl('pkgConfirmOkBtn');
    okBtn.textContent = confirmLabel || 'Lanjutkan';
    okBtn.className = `pkg-btn ${danger ? 'pkg-btn--danger-outline' : 'pkg-btn--primary'}`;
    state.confirmCallback = onConfirm;
    modal.classList.add('is-open');
  }

  // ==========================================================================
  // EKSPOR EXCEL (.XLSX) & CETAK PAKET 6 DOKUMEN RESMI (SIMATA PRINT ENGINE)
  // ==========================================================================

  async function handleExportHubExcel() {
    if (!state.overview || typeof window.simataClient.exportFormattedExcel !== 'function') return;
    const items = state.overview.assessments || [];
    if (items.length === 0) {
      toast('error', 'Data Kosong', 'Belum ada data penilaian PKG untuk diekspor.');
      return;
    }
    toast('loading', 'Menyiapkan Excel', 'Menghasilkan rekap PKG seluruh guru (.xlsx)...');
    try {
      const sp = window.SimataPrint;
      const cfg = sp ? sp.getSettings() : {};
      const qrDataUrl = sp && typeof sp.buildQrSignatureDataUrl === 'function'
        ? sp.buildQrSignatureDataUrl(`REKAP PKG TAHUN AJARAN ${state.academicYearId}`, cfg)
        : '';

      const rows = items.map((it, idx) => [
        idx + 1,
        it.teacher_name,
        it.teacher_nip || '-',
        it.computed.primary.short_label,
        it.computed.additional ? it.computed.additional.short_label : 'Tidak Ada',
        it.assessment_kind,
        `${it.computed.primary.total_score}/${it.computed.primary.max_score}`,
        it.computed.answered_indicators > 0 ? Number(it.computed.final_score.toFixed(2)) : 0,
        it.computed.final_predicate,
        it.computed.is_asn && it.computed.ak_final !== null ? Number(it.computed.ak_final.toFixed(3)) : 'Non-ASN',
        it.status
      ]);

      await window.simataClient.exportFormattedExcel({
        filename: `Rekap_PKG_${state.academicYearId.replace('/', '-')}.xlsx`,
        sheet_name: 'Rekap PKG Guru',
        title: `REKAPITULASI PENILAIAN KINERJA GURU (PKG) — TA ${state.academicYearId}`,
        subtitle: 'Standar Kepdirjen Pendis Nomor 1843 Tahun 2021',
        orientation: 'landscape',
        headers: ['No', 'Nama Guru', 'NIP', 'Jalur Utama', 'Tugas Tambahan', 'Jenis', 'Skor', 'Nilai Konversi', 'Predikat', 'Angka Kredit', 'Status'],
        rows,
        qr_png_data_url: qrDataUrl
      });
      toast('success', 'Excel Siap', 'File Rekap PKG berhasil diunduh (.xlsx).');
    } catch (err) {
      toast('error', 'Gagal Ekspor Excel', err?.message || 'Tidak dapat membuat file Excel.');
    }
  }

  async function handleExportSingleExcel() {
    if (!state.detail || typeof window.simataClient.exportFormattedExcel !== 'function') return;
    const a = state.detail.assessment;
    toast('loading', 'Menyiapkan Excel', `Mengekspor rekap PKG ${a.teacher_name}...`);
    try {
      const sp = window.SimataPrint;
      const cfg = sp ? sp.getSettings() : {};
      const qrDataUrl = sp && typeof sp.buildQrSignatureDataUrl === 'function'
        ? sp.buildQrSignatureDataUrl(`PKG ${a.teacher_name} (${a.academic_year_id})`, cfg)
        : '';

      const rows = [];
      a.computed.primary.competencies.forEach((c) => {
        rows.push([
          `Utama K${c.number}`,
          c.domain,
          c.title,
          `${c.raw_indicator_sum}/${c.indicator_max}`,
          `${roundTo(c.percent, 0)}%`,
          c.competency_score !== null ? c.competency_score : 'Belum'
        ]);
      });
      if (a.computed.additional) {
        a.computed.additional.competencies.forEach((c) => {
          rows.push([
            `Tambahan K${c.number}`,
            a.computed.additional.short_label,
            c.title,
            `${c.raw_indicator_sum}/${c.indicator_max}`,
            `${roundTo(c.percent, 0)}%`,
            c.competency_score !== null ? c.competency_score : 'Belum'
          ]);
        });
      }

      await window.simataClient.exportFormattedExcel({
        filename: `PKG_${a.teacher_name.replace(/[^A-Za-z0-9]+/g, '_')}_${a.academic_year_id.replace('/', '-')}.xlsx`,
        sheet_name: 'Hasil PKG',
        title: `HASIL PENILAIAN KINERJA GURU — ${a.teacher_name.toUpperCase()}`,
        subtitle: `${a.computed.primary.label}${a.computed.additional ? ' + ' + a.computed.additional.label : ''} • TA ${a.academic_year_id}`,
        orientation: 'portrait',
        meta_rows: [
          { label: 'Nama Guru', value: a.teacher_name },
          { label: 'Nilai Akhir / Predikat', value: `${formatNumberId(a.computed.final_score, 2)} (${a.computed.final_predicate})` },
          { label: 'Angka Kredit (AK)', value: a.computed.is_asn && a.computed.ak_final !== null ? formatNumberId(a.computed.ak_final, 3) : 'Mode Non-ASN / GTY' }
        ],
        headers: ['Kode', 'Aspek / Domain', 'Kompetensi', 'Skor Indikator', 'Persentase', 'Nilai (1-4)'],
        rows,
        qr_png_data_url: qrDataUrl
      });
      toast('success', 'Excel Siap', `Rekap PKG ${a.teacher_name} berhasil diunduh (.xlsx).`);
    } catch (err) {
      toast('error', 'Gagal Ekspor Excel', err?.message || 'Tidak dapat membuat file Excel.');
    }
  }

  function printPkgDocuments(docType) {
    if (!state.detail || !state.catalog) return;
    const sp = window.SimataPrint;
    if (!sp) {
      toast('error', 'Print Helper Belum Siap', 'Muat ulang halaman lalu coba cetak kembali.');
      return;
    }

    const win = window.open('', '_blank', 'width=980,height=760');
    if (!win) {
      toast('error', 'Pop-up Diblokir', 'Izinkan pop-up browser agar jendela cetak dokumen PKG dapat dibuka.');
      return;
    }

    const cfg = sp.getSettings();
    const { assessment: a, settings: s } = state.detail;
    const comp = a.computed;
    const cat = state.catalog;
    const dateCity = `${cfg.sign_city || s.madrasah_kabupaten || 'Sarang'}, ${formatLongDateId(a.assessment_date)}`;
    const kamadName = s.kamad_name || cfg.principal_name;
    const kamadNip = s.kamad_nip || cfg.principal_nip || '-';
    const assessorName = s.assessor_name || kamadName;
    const assessorNip = s.assessor_nip || '-';
    const logoSrc = sp.getLogoSrc(cfg);

    const buildDocCover = () => `
      <div class="pkg-print-page pkg-cover-page">
        <div class="pkg-cover-border">
          <div style="margin-bottom:18px;">
            ${logoSrc ? `<img src="${esc(logoSrc)}" alt="Logo" style="height:94px;width:auto;">` : ''}
          </div>
          <div style="font-size:15pt;font-weight:800;letter-spacing:0.6px;margin-bottom:6px;">INSTRUMEN PENILAIAN KINERJA GURU</div>
          <div style="font-size:13pt;font-weight:700;color:#15803d;margin-bottom:6px;">${esc(comp.primary.label.toUpperCase())}</div>
          ${comp.additional ? `<div style="font-size:11.5pt;font-weight:700;color:#0f172a;margin-bottom:18px;">DENGAN TUGAS TAMBAHAN SEBAGAI ${esc(comp.additional.label.toUpperCase())}</div>` : '<div style="margin-bottom:24px;"></div>'}
          <table class="pkg-meta-table" style="width:84%;margin:0 auto 28px;">
            <tr><td style="width:38%;">Nama Guru</td><td style="width:3%;">:</td><td><strong>${esc(a.teacher_name)}</strong></td></tr>
            <tr><td>NIP</td><td>:</td><td>${esc(a.teacher_nip || '-')}</td></tr>
            <tr><td>NUPTK / NRG</td><td>:</td><td>${esc(a.nuptk_nrg || '-')}</td></tr>
            <tr><td>Pangkat / Golongan</td><td>:</td><td>${comp.is_asn ? esc(`${a.pangkat_label} / ${a.golongan}`) : esc(a.pangkat_label || 'Non-ASN / GTY')}</td></tr>
            <tr><td>TMT Guru</td><td>:</td><td>${esc(a.tmt_guru || '-')}</td></tr>
            <tr><td>Mata Pelajaran</td><td>:</td><td>${esc(a.program_keahlian || a.teacher_subject || '-')}</td></tr>
            <tr><td>Periode Penilaian</td><td>:</td><td>${esc(a.period_label || `Tahun Ajaran ${a.academic_year_id}`)}</td></tr>
          </table>
          <div style="margin-top:36px;font-size:11pt;font-weight:800;">${esc((s.madrasah_name || cfg.school_name || '').toUpperCase())}</div>
          <div style="font-size:9.5pt;color:#334155;">${esc(s.madrasah_kecamatan || '')} ${esc(s.madrasah_kabupaten || '')} &bull; ${esc(s.madrasah_provinsi || '')}</div>
        </div>
      </div>
    `;

    const buildDocIdentity = () => `
      <div class="pkg-print-page">
        ${sp.renderKopHtml({ title: 'FORMAT IDENTITAS DIRI PENILAIAN KINERJA GURU', subtitle: `Tahun Ajaran ${a.academic_year_id} (${a.assessment_kind})`, cfg })}
        <h4 class="pkg-psec">A. IDENTITAS GURU YANG DINILAI</h4>
        <table class="pkg-meta-table">
          <tr><td style="width:34%;">Nama Lengkap</td><td style="width:3%;">:</td><td><strong>${esc(a.teacher_name)}</strong></td></tr>
          <tr><td>NIP</td><td>:</td><td>${esc(a.teacher_nip || '-')}</td></tr>
          <tr><td>NUPTK / NRG</td><td>:</td><td>${esc(a.nuptk_nrg || '-')}</td></tr>
          <tr><td>Pangkat / Jabatan / Golongan</td><td>:</td><td>${comp.is_asn ? esc(`${a.pangkat_label} / ${a.golongan}`) : esc(a.pangkat_label || 'Guru Tetap Yayasan / Non-ASN')}</td></tr>
          <tr><td>TMT Guru / Tugas Tambahan</td><td>:</td><td>${esc(a.tmt_guru || '-')} / ${esc(a.tmt_additional || '-')}</td></tr>
          <tr><td>Masa Kerja</td><td>:</td><td>${esc(a.masa_kerja || '-')}</td></tr>
          <tr><td>Pendidikan / Prodi</td><td>:</td><td>${esc(a.teacher_education || '-')} / ${esc(a.program_keahlian || a.teacher_major || '-')}</td></tr>
          <tr><td>Tugas Utama / Tambahan</td><td>:</td><td>${esc(comp.primary.label)}${comp.additional ? ' + ' + esc(comp.additional.label) : ''}</td></tr>
        </table>
        <h4 class="pkg-psec">B. INSTANSI / MADRASAH</h4>
        <table class="pkg-meta-table">
          <tr><td style="width:34%;">Nama Madrasah</td><td style="width:3%;">:</td><td>${esc(s.madrasah_name || cfg.school_name)}</td></tr>
          <tr><td>Telepon / Fax</td><td>:</td><td>${esc(s.madrasah_phone || '-')}</td></tr>
          <tr><td>Alamat</td><td>:</td><td>${esc([s.madrasah_kelurahan, s.madrasah_kecamatan, s.madrasah_kabupaten, s.madrasah_provinsi].filter(Boolean).join(', ') || '-')}</td></tr>
        </table>
        <h4 class="pkg-psec">C. IDENTITAS TIM PENILAI</h4>
        <table class="pkg-meta-table">
          <tr><td style="width:34%;">Nama Penilai</td><td style="width:3%;">:</td><td><strong>${esc(assessorName)}</strong></td></tr>
          <tr><td>NIP Penilai</td><td>:</td><td>${esc(assessorNip)}</td></tr>
          <tr><td>SK Penugasan</td><td>:</td><td>${esc(s.assessor_sk_title || 'Tim Penilai PKG')} (No: ${esc(s.assessor_sk_number || '-')}, Tgl: ${esc(s.assessor_sk_date || '-')})</td></tr>
          <tr><td>Masa Berlaku SK</td><td>:</td><td>${esc(s.assessor_sk_valid_until || '-')}</td></tr>
        </table>
        <div class="pkg-sign-row pkg-sign-2">
          <div class="pkg-sign-col">
            <div>Penilai,</div>
            <div class="simata-sig-blank"></div>
            <div class="simata-sig-name">${esc(assessorName)}</div>
            <div class="simata-sig-nip">NIP. ${esc(assessorNip)}</div>
          </div>
          <div class="pkg-sign-col">
            <div>${esc(dateCity)}</div>
            <div>Guru yang Dinilai,</div>
            <div class="simata-sig-blank"></div>
            <div class="simata-sig-name">${esc(a.teacher_name)}</div>
            <div class="simata-sig-nip">NIP. ${esc(a.teacher_nip || '-')}</div>
          </div>
        </div>
        ${sp.renderPrintFooterHtml(cfg)}
      </div>
    `;

    const renderInstrumentTrackHtml = (inst, scoresMap, trackSummary, heading) => `
      <h4 class="pkg-psec">${esc(heading)}</h4>
      ${inst.competencies.map((c, idx) => {
        const cs = trackSummary.competencies[idx];
        return `
          <div style="margin-bottom:10px;page-break-inside:avoid;">
            <div style="background:#f1f5f9;border:1px solid #334155;border-bottom:none;padding:5px 8px;font-weight:700;font-size:9pt;">
              ${esc(c.code)}. ${esc(c.title)} <span style="float:right;">Aspek: ${esc(c.domain)}</span>
            </div>
            <table class="pkg-ptbl">
              <thead>
                <tr>
                  <th style="width:28px;text-align:center;">No</th>
                  <th>Indikator dan Bukti / Fakta</th>
                  <th style="width:72px;text-align:center;">Bukti</th>
                  <th style="width:52px;text-align:center;">Skor (0–2)</th>
                </tr>
              </thead>
              <tbody>
                ${c.indicators.map((ind) => {
                  const ent = scoresMap[ind.id] || {};
                  const sc = (ent.score === 0 || ent.score === 1 || ent.score === 2) ? ent.score : '-';
                  const evObj = ent.evidences || {};
                  const checkedCount = ind.evidences.filter((_, i) => Boolean(evObj[i])).length;
                  return `
                    <tr>
                      <td style="text-align:center;">${ind.no}</td>
                      <td>
                        <div style="font-weight:600;">${esc(ind.text)}</div>
                        ${ind.evidences.length ? `<div style="font-size:8pt;color:#334155;margin-top:2px;">${ind.evidences.map((ev, i) => `${evObj[i] ? '[&#10003;]' : '[ ]'} ${esc(ev)}`).join(' &bull; ')}</div>` : ''}
                      </td>
                      <td style="text-align:center;">${ind.evidences.length ? `${checkedCount}/${ind.evidences.length}` : 'Ya'}</td>
                      <td style="text-align:center;font-weight:700;">${sc}</td>
                    </tr>
                  `;
                }).join('')}
                <tr style="background:#f8fafc;font-weight:700;">
                  <td colspan="2">Total Skor / Persentase / Nilai Kompetensi ${c.number}</td>
                  <td style="text-align:center;">${formatNumberId(cs.percent, 0)}%</td>
                  <td style="text-align:center;">${cs.raw_indicator_sum}/${cs.indicator_max} &rarr; <strong>${cs.competency_score !== null ? cs.competency_score : '-'}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        `;
      }).join('')}
    `;

    const buildDocInstrument = () => `
      <div class="pkg-print-page">
        ${sp.renderKopHtml({ title: 'INSTRUMEN PENILAIAN KINERJA GURU LENGKAP', subtitle: `${a.teacher_name} • ${comp.primary.label}`, cfg })}
        ${renderInstrumentTrackHtml(cat.primary_instruments[a.primary_type], a.primary_scores, comp.primary, `A. ${comp.primary.label}`)}
        ${comp.additional ? renderInstrumentTrackHtml(cat.additional_instruments[a.additional_role], a.additional_scores, comp.additional, `B. Tugas Tambahan: ${comp.additional.label}`) : ''}
        ${sp.renderPrintFooterHtml(cfg)}
      </div>
    `;

    const buildDocRekap = () => `
      <div class="pkg-print-page">
        ${sp.renderKopHtml({ title: 'REKAPITULASI HASIL PENILAIAN KINERJA GURU (PKG)', subtitle: `${a.teacher_name} • Periode ${a.period_label || a.academic_year_id}`, cfg })}
        <h4 class="pkg-psec">A. ${esc(comp.primary.label.toUpperCase())}</h4>
        <table class="pkg-ptbl">
          <thead><tr><th style="width:32px;text-align:center;">No</th><th>Domain &amp; Kompetensi</th><th style="width:75px;text-align:center;">Skor Ind.</th><th style="width:75px;text-align:center;">Nilai (1–4)</th></tr></thead>
          <tbody>
            ${comp.primary.competencies.map((c) => `
              <tr>
                <td style="text-align:center;">${c.number}</td>
                <td><strong>[${esc(c.domain)}]</strong> ${esc(c.title)}</td>
                <td style="text-align:center;">${c.raw_indicator_sum}/${c.indicator_max}</td>
                <td style="text-align:center;font-weight:700;">${c.competency_score !== null ? c.competency_score : '-'}</td>
              </tr>
            `).join('')}
            <tr style="background:#f1f5f9;font-weight:700;">
              <td colspan="2">Jumlah Nilai PKG (Skor Maksimal ${comp.primary.max_score})</td>
              <td style="text-align:center;">${comp.primary.raw_indicator_sum}</td>
              <td style="text-align:center;">${comp.primary.total_score}</td>
            </tr>
          </tbody>
        </table>
        ${comp.additional ? `
          <h4 class="pkg-psec">B. TUGAS TAMBAHAN: ${esc(comp.additional.label.toUpperCase())}</h4>
          <table class="pkg-ptbl">
            <thead><tr><th style="width:32px;text-align:center;">No</th><th>Komponen Tugas</th><th style="width:75px;text-align:center;">Skor Ind.</th><th style="width:75px;text-align:center;">Nilai (1–4)</th></tr></thead>
            <tbody>
              ${comp.additional.competencies.map((c) => `
                <tr>
                  <td style="text-align:center;">${c.number}</td>
                  <td>${esc(c.title)}</td>
                  <td style="text-align:center;">${c.raw_indicator_sum}/${c.indicator_max}</td>
                  <td style="text-align:center;font-weight:700;">${c.competency_score !== null ? c.competency_score : '-'}</td>
                </tr>
              `).join('')}
              <tr style="background:#f1f5f9;font-weight:700;">
                <td colspan="2">Jumlah Nilai Tugas Tambahan (Skor Maksimal ${comp.additional.max_score})</td>
                <td style="text-align:center;">${comp.additional.raw_indicator_sum}</td>
                <td style="text-align:center;">${comp.additional.total_score}</td>
              </tr>
            </tbody>
          </table>
        ` : ''}
        <div class="pkg-sign-row pkg-sign-3">
          <div class="pkg-sign-col"><div>Guru yang Dinilai,</div><div class="simata-sig-blank"></div><div class="simata-sig-name">${esc(a.teacher_name)}</div><div class="simata-sig-nip">NIP. ${esc(a.teacher_nip || '-')}</div></div>
          <div class="pkg-sign-col"><div>Penilai,</div><div class="simata-sig-blank"></div><div class="simata-sig-name">${esc(assessorName)}</div><div class="simata-sig-nip">NIP. ${esc(assessorNip)}</div></div>
          <div class="pkg-sign-col">${sp.renderPrincipalSigHtml({ docTitle: `Rekap PKG ${a.teacher_name}`, showCityDate: true, compact: true, cfg: { ...cfg, principal_name: kamadName, principal_nip: kamadNip } })}</div>
        </div>
        ${sp.renderPrintFooterHtml(cfg)}
      </div>
    `;

    const buildDocAk = () => `
      <div class="pkg-print-page">
        ${sp.renderKopHtml({ title: 'PEROLEHAN ANGKA KREDIT & KONVERSI HASIL PKG', subtitle: `Permeneg PAN & RB No. 16 Tahun 2010 • Kepdirjen Pendis No. 1843/2021`, cfg })}
        <table class="pkg-ptbl">
          <thead><tr><th style="width:32px;text-align:center;">No</th><th>Uraian Perhitungan</th><th style="width:170px;text-align:center;">Hasil</th></tr></thead>
          <tbody>
            <tr><td style="text-align:center;">1</td><td>Nilai PK Guru Utama (${esc(comp.primary.short_label)})</td><td style="text-align:center;">${comp.primary.total_score} / ${comp.primary.max_score}</td></tr>
            <tr><td style="text-align:center;">2</td><td>Konversi Nilai Skala 0–100</td><td style="text-align:center;"><strong>${formatNumberId(comp.primary.converted_score, 2)}</strong></td></tr>
            <tr><td style="text-align:center;">3</td><td>Sebutan Predikat &amp; Persentase NPK</td><td style="text-align:center;"><strong>${esc(comp.primary.predicate)} (${comp.primary.npk_percent}%)</strong></td></tr>
            ${comp.additional ? `
              <tr><td style="text-align:center;">4</td><td>Nilai Tugas Tambahan (${esc(comp.additional.short_label)}) &amp; Konversi 0–100</td><td style="text-align:center;">${comp.additional.total_score}/${comp.additional.max_score} &rarr; <strong>${formatNumberId(comp.additional.converted_score, 2)}</strong> (${esc(comp.additional.predicate)})</td></tr>
              <tr><td style="text-align:center;">5</td><td>Nilai Gabungan Akhir (50% Utama + 50% Tugas Tambahan)</td><td style="text-align:center;"><strong>${formatNumberId(comp.final_score, 2)} (${esc(comp.final_predicate)})</strong></td></tr>
            ` : ''}
            ${comp.is_asn && comp.golongan_info && comp.golongan_info.akk !== null ? `
              <tr><td style="text-align:center;">6</td><td>Golongan ${esc(comp.golongan)} &rarr; ${esc(comp.golongan_info.next_golongan)} (AKK ${comp.golongan_info.akk} &minus; AKPKB ${comp.golongan_info.akpkb} &minus; AKP ${comp.golongan_info.akp}, Rasio JM/JWM ${comp.jm_ratio})</td><td style="text-align:center;">AK Utama: ${formatNumberId(comp.ak_primary, 3)}</td></tr>
              ${comp.additional ? `<tr><td style="text-align:center;">7</td><td>Gabungan Angka Kredit (50% AK Guru + 50% AK Tugas Tambahan)</td><td style="text-align:center;"><strong>${formatNumberId(comp.ak_final, 3)} AK / Tahun</strong></td></tr>` : `<tr><td style="text-align:center;">7</td><td>Total Perolehan Angka Kredit Per Tahun</td><td style="text-align:center;"><strong>${formatNumberId(comp.ak_final, 3)} AK / Tahun</strong></td></tr>`}
            ` : `
              <tr><td style="text-align:center;">6</td><td>Status Kepegawaian &amp; Perolehan Angka Kredit</td><td style="text-align:center;">Non-ASN / GTY (Fokus pada Nilai &amp; Predikat Kinerja)</td></tr>
            `}
          </tbody>
        </table>
        <div class="pkg-sign-row pkg-sign-3">
          <div class="pkg-sign-col"><div>Guru yang Dinilai,</div><div class="simata-sig-blank"></div><div class="simata-sig-name">${esc(a.teacher_name)}</div><div class="simata-sig-nip">NIP. ${esc(a.teacher_nip || '-')}</div></div>
          <div class="pkg-sign-col"><div>Penilai,</div><div class="simata-sig-blank"></div><div class="simata-sig-name">${esc(assessorName)}</div><div class="simata-sig-nip">NIP. ${esc(assessorNip)}</div></div>
          <div class="pkg-sign-col">${sp.renderPrincipalSigHtml({ docTitle: `Perolehan AK PKG ${a.teacher_name}`, showCityDate: true, compact: true, cfg: { ...cfg, principal_name: kamadName, principal_nip: kamadNip } })}</div>
        </div>
        ${sp.renderPrintFooterHtml(cfg)}
      </div>
    `;

    const buildDocLaporan = () => `
      <div class="pkg-print-page">
        ${sp.renderKopHtml({ title: 'LAPORAN DAN EVALUASI PENILAIAN KINERJA GURU', subtitle: `${comp.primary.label}${comp.additional ? ' + ' + comp.additional.label : ''}`, cfg })}
        <table class="pkg-meta-table">
          <tr><td style="width:34%;">Nama Guru</td><td style="width:3%;">:</td><td><strong>${esc(a.teacher_name)}</strong></td></tr>
          <tr><td>NIP / NUPTK</td><td>:</td><td>${esc(a.teacher_nip || '-')} / ${esc(a.nuptk_nrg || '-')}</td></tr>
          <tr><td>Pangkat / Golongan</td><td>:</td><td>${esc(a.pangkat_label || 'Non-ASN / GTY')} ${comp.is_asn ? '/ ' + esc(a.golongan) : ''}</td></tr>
          <tr><td>Nama Madrasah</td><td>:</td><td>${esc(s.madrasah_name || cfg.school_name)}</td></tr>
          <tr><td>Periode Penilaian</td><td>:</td><td>${esc(a.period_label || `Tahun Ajaran ${a.academic_year_id}`)}</td></tr>
          <tr><td>Nilai Akhir &amp; Predikat</td><td>:</td><td><strong>${formatNumberId(comp.final_score, 2)} (${esc(comp.final_predicate)})</strong>${comp.is_asn && comp.ak_final !== null ? ' &bull; Perolehan AK: <strong>' + formatNumberId(comp.ak_final, 3) + '</strong>' : ''}</td></tr>
        </table>
        <div style="border:1px solid #334155;padding:10px 12px;margin:12px 0;font-size:9.5pt;">
          <div style="font-weight:700;margin-bottom:4px;">Catatan / Rekomendasi Tim Penilai:</div>
          <div style="min-height:42px;color:#1e293b;">${esc(a.evaluator_notes || 'Kinerja guru terlaksana dengan baik sesuai perangkat pembelajaran dan standar madrasah.')}</div>
        </div>
        <div style="border:1px solid #334155;padding:12px 14px;margin:12px 0;background:#f8fafc;">
          <div style="text-align:center;font-weight:800;font-size:10pt;">PERSETUJUAN</div>
          <div style="text-align:center;font-size:8.5pt;color:#475569;margin-bottom:8px;">(Persetujuan ini ditandatangani oleh penilai, guru yang dinilai, dan diketahui Kepala Madrasah)</div>
          <p style="margin:0;font-size:9.5pt;line-height:1.45;">
            Penilai dan guru yang dinilai menyatakan telah membaca dan memahami semua aspek yang ditulis / dilaporkan dalam format ini dan menyatakan setuju.
          </p>
        </div>
        <div class="pkg-sign-row pkg-sign-3">
          <div class="pkg-sign-col"><div>Guru yang Dinilai,</div><div class="simata-sig-blank"></div><div class="simata-sig-name">${esc(a.teacher_name)}</div><div class="simata-sig-nip">NIP. ${esc(a.teacher_nip || '-')}</div></div>
          <div class="pkg-sign-col"><div>Penilai,</div><div class="simata-sig-blank"></div><div class="simata-sig-name">${esc(assessorName)}</div><div class="simata-sig-nip">NIP. ${esc(assessorNip)}</div></div>
          <div class="pkg-sign-col">${sp.renderPrincipalSigHtml({ docTitle: `Persetujuan PKG ${a.teacher_name}`, showCityDate: true, compact: true, cfg: { ...cfg, principal_name: kamadName, principal_nip: kamadNip } })}</div>
        </div>
        ${sp.renderPrintFooterHtml(cfg)}
      </div>
    `;

    const builders = {
      COVER: buildDocCover,
      IDENTITY: buildDocIdentity,
      INSTRUMENT: buildDocInstrument,
      REKAP: buildDocRekap,
      AK: buildDocAk,
      LAPORAN: buildDocLaporan
    };

    const selectedHtml = docType === 'ALL'
      ? Object.values(builders).map((fn) => fn()).join('\n')
      : (builders[docType] ? builders[docType]() : buildDocLaporan());

    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Cetak PKG — ${esc(a.teacher_name)}</title>
      <style>
        ${sp.getPageCss('portrait', cfg)}
        body{font-family:"Plus Jakarta Sans",Arial,sans-serif;color:#0f172a;background:#fff;margin:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-size:9.5pt;}
        ${sp.getSharedPrintCss()}
        .pkg-print-page{page-break-after:always;}
        .pkg-print-page:last-child{page-break-after:auto;}
        .pkg-cover-border{border:2.5px double #123c2c;padding:34px 28px;text-align:center;min-height:840px;display:flex;flex-direction:column;justify-content:center;align-items:center;}
        .pkg-psec{font-size:10pt;font-weight:800;margin:12px 0 6px;color:#0f172a;border-left:3px solid #15803d;padding-left:8px;}
        .pkg-meta-table{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:9.5pt;}
        .pkg-meta-table td{padding:4px 6px;text-align:left;vertical-align:top;border-bottom:1px dotted #cbd5e1;}
        .pkg-ptbl{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:8.8pt;}
        .pkg-ptbl th,.pkg-ptbl td{border:1px solid #334155;padding:5px 7px;text-align:left;vertical-align:top;}
        .pkg-ptbl th{background:#f1f5f9;font-weight:700;}
        .pkg-sign-row{display:grid;gap:14px;margin-top:20px;page-break-inside:avoid;}
        .pkg-sign-2{grid-template-columns:repeat(2,minmax(0,1fr));}
        .pkg-sign-3{grid-template-columns:repeat(3,minmax(0,1fr));}
        .pkg-sign-col{text-align:center;font-size:9pt;}
      </style></head><body>
      ${selectedHtml}
      <script>window.onload=function(){setTimeout(function(){window.print();},320);};<` + `/script>
      </body></html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  // ==========================================================================
  // MODAL CLOSE HOOKS & MODULE EXPORTS
  // ==========================================================================

  function initStaticModalListeners() {
    if (state.initialized) return;
    state.initialized = true;

    const closeModal = (id) => {
      const m = getEl(id);
      if (m) m.classList.remove('is-open');
    };

    ['pkgSettingsCloseBtn', 'pkgSettingsCancelBtn'].forEach((id) => {
      const el = getEl(id);
      if (el) el.addEventListener('click', () => closeModal('pkgSettingsModal'));
    });
    ['pkgCreateCloseBtn', 'pkgCreateCancelBtn'].forEach((id) => {
      const el = getEl(id);
      if (el) el.addEventListener('click', () => closeModal('pkgCreateModal'));
    });
    ['pkgConfirmCloseBtn', 'pkgConfirmCancelBtn'].forEach((id) => {
      const el = getEl(id);
      if (el) el.addEventListener('click', () => closeModal('pkgConfirmModal'));
    });
    const confirmOk = getEl('pkgConfirmOkBtn');
    if (confirmOk) {
      confirmOk.addEventListener('click', async function () {
        closeModal('pkgConfirmModal');
        if (typeof state.confirmCallback === 'function') {
          const cb = state.confirmCallback;
          state.confirmCallback = null;
          await cb();
        }
      });
    }
  }

  window.__simataOpenPkgModule = function (opts) {
    initStaticModalListeners();
    if (opts && opts.pkgId) {
      openWorkspace(opts.pkgId, opts.step || 'instrument');
      return;
    }
    state.mode = 'hub';
    loadOverview();
  };

  window.__simataSyncPkgLeave = function () {
    ['pkgSettingsModal', 'pkgCreateModal', 'pkgConfirmModal'].forEach((id) => {
      const m = getEl(id);
      if (m) m.classList.remove('is-open');
    });
  };
})(typeof window !== 'undefined' ? window : globalThis, typeof document !== 'undefined' ? document : undefined);
