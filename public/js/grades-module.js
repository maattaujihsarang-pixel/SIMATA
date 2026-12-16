/**
 * SIMATA — Menu Nilai Dua Jalur Controller (BUG 74)
 * - 2-Card Gateway: Nilai Akademik SIMATA (ASTS/ASAS) vs Portal RDM Kemenag
 * - 4 Official Periods: ASTS Ganjil, ASAS Ganjil, ASTS Genap, ASAS Genap
 * - Soft-Filter Teacher Assignments (connected to users.teacher_id & schedules)
 * - Flexible KKM per Mapel (default 75), Toggleable Class Ranking
 * - Live SVG Mastery Donut, Segmented Predicate Bar, Subject Horizontal Bars, & 4-Period Trend Chart
 * - Official Madrasah Excel Landscape Matrix Print & Portrait KHS Print
 */
(function initSimataGradesController(window) {
  'use strict';

  const state = {
    initialized: false,
    screen: 'gateway', // 'gateway' | 'workspace'
    activeTab: 'input', // 'input' | 'leger' | 'khs'
    academicYearId: '',
    periodCode: 'ASTS_GANJIL',
    classId: '',
    subjectCode: '',
    kkmDraft: 75,
    studentSearch: '',
    inputSortName: 'none', // 'none' | 'asc' | 'desc'
    inputPage: 1,
    inputPageSize: 10,
    legerViewMode: 'summary', // 'summary' | 'full'
    legerChartFilter: 'top', // 'top' | 'low' | 'all'
    legerSearch: '',
    legerPage: 1,
    legerPageSize: 10,
    khsFilter: 'all', // 'all' | 'tuntas' | 'belum'
    khsSearch: '',
    khsPage: 1,
    khsPageSize: 10,
    showRanking: true,
    rankingPrefLoaded: false,
    parentPreviewMode: false,
    selectedStudentId: '',
    draftScores: {}, // student_id -> { scoreStr, remarks }
    dirty: false,
    lastChangeSource: 'MANUAL',
    pendingAuditBatch: null,
    pendingOpenOpts: null,
    auditLogs: [],
    auditSummary: { total_changes: 0, post_publish_count: 0, unique_students: 0, unique_actors: 0 },
    auditFilters: { class_id: 'ALL', subject_code: 'ALL', assessment_type: 'ALL', actor_role: 'ALL', search: '' },
    auditReqSeq: 0,
    overview: null,
    khsData: null,
    reqSeq: 0
  };

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtScore(val, digits) {
    if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) return '-';
    const num = Number(val);
    if (digits !== undefined) {
      return num.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: digits });
    }
    return Number.isInteger(num)
      ? String(num)
      : num.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function parseInputScore(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim().replace(',', '.');
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0 || n > 100) return NaN;
    return Math.round(n * 100) / 100;
  }

  function calcPredicate(score, kkm) {
    if (score === null || score === undefined || Number.isNaN(score)) {
      return { p: '-', label: 'Belum Diisi', tuntas: null };
    }
    const k = Number(kkm || 75);
    const step = Math.max(1, (100 - k) / 3);
    if (score >= k + step * 2) return { p: 'A', label: 'Sangat Baik', tuntas: true };
    if (score >= k + step) return { p: 'B', label: 'Baik', tuntas: true };
    if (score >= k) return { p: 'C', label: 'Cukup', tuntas: true };
    return { p: 'D', label: 'Perlu Remedial', tuntas: false };
  }

  function romanClassLevel(cls) {
    if (!cls) return '-';
    const lvl = Number(cls.level);
    if (lvl === 10) return 'X';
    if (lvl === 11) return 'XI';
    if (lvl === 12) return 'XII';
    return cls.class_name || '-';
  }

  function setScreen(mode) {
    const isParent = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_parent);
    state.screen = isParent ? 'workspace' : (mode === 'workspace' ? 'workspace' : 'gateway');
    const gw = document.getElementById('gradesGatewayView');
    const ws = document.getElementById('gradesWorkspaceView');
    if (gw) gw.style.display = state.screen === 'gateway' ? '' : 'none';
    if (ws) ws.style.display = state.screen === 'workspace' ? '' : 'none';

    if (state.screen === 'workspace') {
      if (isParent) setActiveTab('khs');
      renderWorkspace();
    } else {
      renderGateway();
    }
  }

  function setActiveTab(tabKey, opts) {
    const isParent = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_parent);
    const valid = isParent ? ['khs'] : ['input', 'leger', 'khs'];
    const next = valid.includes(tabKey) ? tabKey : valid[0];
    state.activeTab = next;

    const map = {
      input: 'grdPanelInput',
      leger: 'grdPanelLeger',
      khs: 'grdPanelKhs'
    };

    document.querySelectorAll('#grdSubTablist [role="tab"], #grdSubTablist button[data-grd-tab]').forEach(function (btn) {
      const key = btn.getAttribute('data-grd-tab');
      const selected = key === next;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.toggleAttribute('focusgroupstart', selected);
      if (isParent && key !== 'khs') {
        btn.style.display = 'none';
        btn.setAttribute('focusgroup', 'none');
      } else {
        btn.style.display = '';
        btn.removeAttribute('focusgroup');
      }
      if (selected) {
        if (opts && opts.focus) btn.focus();
        try {
          btn.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
        } catch (_) {
          try { btn.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (__) {}
        }
      }
    });

    Object.keys(map).forEach(function (k) {
      const panel = document.getElementById(map[k]);
      if (!panel) return;
      if (k === next) {
        panel.hidden = false;
      } else {
        panel.hidden = 'until-found';
      }
    });

    if (next === 'khs') {
      loadKhsForSelectedStudent();
    } else if (next === 'leger') {
      renderLegerPanel();
    } else {
      renderInputPanel();
    }
  }

  function syncDraftFromOverview() {
    state.draftScores = {};
    state.dirty = false;
    const ov = state.overview;
    if (!ov || !Array.isArray(ov.subjects) || ov.subjects.length === 0) return;

    // Soft-filter default subject: pick teacher's own scheduled subject first if current subject not valid
    const hasCurrent = ov.subjects.some(function (s) { return s.subject_code === state.subjectCode; });
    if (!hasCurrent) {
      const mySubj = ov.subjects.find(function (s) { return s.is_my_subject; });
      state.subjectCode = mySubj ? mySubj.subject_code : ov.subjects[0].subject_code;
    }

    const activeSubj = ov.subjects.find(function (s) { return s.subject_code === state.subjectCode; }) || ov.subjects[0];
    state.kkmDraft = activeSubj ? Number(activeSubj.kkm || 75) : 75;

    (ov.matrix || []).forEach(function (row) {
      const cell = row.scores && row.scores[state.subjectCode];
      const strVal = cell && cell.score !== null && cell.score !== undefined ? fmtScore(cell.score, 2) : '';
      const remVal = (cell && cell.remarks) || '';
      state.draftScores[row.student_id] = {
        scoreStr: strVal,
        remarks: remVal
      };
      mobState.savedSnapshot[row.student_id] = {
        scoreStr: strVal,
        remarks: remVal
      };
    });
    mobState.savedKkm = Number(state.kkmDraft || 75);

    if (!state.selectedStudentId || !(ov.matrix || []).some(function (r) { return r.student_id === state.selectedStudentId; })) {
      state.selectedStudentId = ov.matrix && ov.matrix[0] ? ov.matrix[0].student_id : '';
    }
  }

  function loadGradesOverview(options) {
    const opts = options || {};
    const seq = ++state.reqSeq;
    const statusEl = document.getElementById('grdGwSimataStatus');
    if (statusEl && !state.overview) {
      statusEl.innerHTML = 'Memuat ringkasan penilaian tahun ajaran aktif...';
    }

    simataClient
      .withSuccessHandler(function (res) {
        if (seq !== state.reqSeq) return;
        if (!res || !res.success || !res.data) return;
        state.overview = res.data;
        const ov = res.data;

        if (!state.rankingPrefLoaded && ov.portal_settings) {
          state.showRanking = ov.portal_settings.show_ranking_default !== false;
          state.rankingPrefLoaded = true;
        }
        state.academicYearId = ov.active_academic_year ? ov.active_academic_year.academic_year_id : '';
        state.periodCode = ov.selected_period ? ov.selected_period.code : 'ASTS_GANJIL';
        state.classId = ov.selected_class ? ov.selected_class.class_id : '';

        syncDraftFromOverview();

        if (ov.viewer && ov.viewer.is_parent) {
          setScreen('workspace');
          return;
        }
        if (state.pendingOpenOpts && state.pendingOpenOpts.tab === 'audit') {
          const pOpts = state.pendingOpenOpts;
          state.pendingOpenOpts = null;
          setScreen('workspace');
          syncMobileShellState();
          openGradesAuditModal(pOpts);
          return;
        }
        if (opts.stayOnScreen) {
          if (state.screen === 'workspace') renderWorkspace();
          else renderGateway();
        } else {
          mobState.subjectOpen = false;
          renderGateway();
          if (state.screen === 'workspace') renderWorkspace();
        }
      })
      .withFailureHandler(function (err) {
        console.error('[SIMATA GRADES] Failed loading overview:', err);
        if (statusEl) {
          statusEl.textContent = 'Gagal memuat data nilai: ' + (err && err.message ? err.message : err);
        }
      })
      .getGradesOverview({
        academic_year_id: state.academicYearId || undefined,
        assessment_type: state.periodCode || undefined,
        class_id: state.classId || undefined
      });
  }

  function renderGateway() {
    const ov = state.overview;
    if (!ov) return;

    const rdmCard = document.getElementById('grdGatewayRdmCard');
    const rdmSettingsBtn = document.getElementById('grdOpenRdmSettingsBtn');
    const rdmStatusText = document.getElementById('grdGwRdmStatusText');
    const simataStatusEl = document.getElementById('grdGwSimataStatus');
    const yearPillEl = document.getElementById('grdGwYearPill');

    const isAdmin = Boolean(ov.viewer && ov.viewer.is_admin);
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);

    if (rdmCard) rdmCard.style.display = isParent ? 'none' : '';
    if (rdmSettingsBtn) rdmSettingsBtn.style.display = isAdmin ? 'inline-flex' : 'none';

    const yr = ov.active_academic_year ? ov.active_academic_year.academic_year_id : '2026/2027';
    const p = ov.selected_period || { short_label: 'ASTS Ganjil' };
    if (yearPillEl) {
      const archTag = ov.is_year_archived ? ' (Arsip)' : '';
      yearPillEl.innerHTML =
        '<span class="grd-gw-dot" style="' + (ov.is_year_archived ? 'background:#f59e0b;' : '') + '"></span>' +
        '<span>' + esc(yr) + ' &bull; ' + esc(p.short_label) + archTag + '</span>';
    }

    const ps = ov.portal_settings || {};
    if (rdmStatusText) {
      if (ps.rdm_url) {
        let hostText = ps.rdm_url;
        try { hostText = new URL(ps.rdm_url).host || ps.rdm_url; } catch (_) {}
        rdmStatusText.innerHTML =
          '<span class="grd-gw-dot" style="background:#0f766e;"></span>' +
          '<span>Terhubung: <strong>' + esc(hostText) + '</strong></span>';
      } else {
        rdmStatusText.innerHTML =
          '<span class="grd-gw-dot" style="background:#f59e0b;"></span>' +
          '<span>' + (isAdmin ? 'Link RDM belum diatur' : 'Link RDM belum diatur Admin') + '</span>';
      }
    }

    if (simataStatusEl) {
      const ySum = ov.year_grade_summary || { total_grades: 0, total_classes: 0 };
      const detailText = ySum.total_grades > 0
        ? (esc(p.short_label) + ' ' + esc(yr) + ' &bull; ' + (ySum.total_classes || 3) + ' kelas terisi')
        : (esc(p.short_label) + ' ' + esc(yr) + ' &bull; Siap diisi');
      simataStatusEl.innerHTML =
        '<span class="grd-gw-dot"></span>' +
        '<span>' + detailText + '</span>';
    }
  }

  const mobState = {
    subjectOpen: false,
    subjSearch: '',
    subjFilter: 'all',
    studentSearch: '',
    emptyOnly: false,
    activeStudentId: '',
    sheetStudentOrder: [],
    sheetRawScore: '',
    replaceNext: false,
    savedSnapshot: {},
    savedKkm: 75,
    rekapSubTab: 'ranking',
    rekapSearch: '',
    rekapChartFilter: 'all',
    raporOpen: false,
    raporSearch: '',
    raporHubFilter: 'all',
    raporSubTab: 'grades',
    raporGradeFilter: 'all',
    eventsBound: false
  };

  function getStudentInitials(name) {
    return String(name || 'S').trim().split(/\s+/).slice(0, 2).map(function (w) {
      return w[0] || '';
    }).join('').toUpperCase() || 'S';
  }

  function isMobileViewport() {
    return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
  }

  function formatShortNis(nis) {
    const s = String(nis || '').trim();
    if (!s) return 'NIS -';
    return s.length > 8 ? ('NIS ...' + s.slice(-5)) : ('NIS ' + s);
  }

  function countMobileDirtyStudents() {
    const ov = state.overview;
    if (!ov || !Array.isArray(ov.matrix)) return 0;
    let changed = 0;
    ov.matrix.forEach(function (row) {
      const sid = row.student_id;
      const snap = mobState.savedSnapshot[sid] || { scoreStr: '', remarks: '' };
      const cur = state.draftScores[sid] || { scoreStr: '', remarks: '' };
      if (String(cur.scoreStr || '') !== String(snap.scoreStr || '') ||
          String(cur.remarks || '') !== String(snap.remarks || '')) {
        changed++;
      }
    });
    return changed;
  }

  function syncMobileShellState() {
    const ws = document.getElementById('gradesWorkspaceView');
    if (!ws) return;
    const isParent = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_parent);
    const isInput = state.activeTab === 'input';
    const isLeger = state.activeTab === 'leger';
    const isKhs = state.activeTab === 'khs';
    const isSubjOpen = Boolean(isInput && mobState.subjectOpen);
    ws.classList.toggle('is-tab-input', isInput);
    ws.classList.toggle('is-tab-leger', isLeger);
    ws.classList.toggle('is-tab-khs', isKhs);
    ws.classList.toggle('is-mob-subject-open', isSubjOpen);

    const mobTabBtns = document.querySelectorAll('#grdMobTabs [data-mob-tab]');
    mobTabBtns.forEach(function (btn) {
      const k = btn.getAttribute('data-mob-tab');
      if (isParent && k !== 'khs') {
        btn.style.display = 'none';
      } else {
        btn.style.display = '';
      }
      const act = k === state.activeTab;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', act ? 'true' : 'false');
    });

    const sheet = document.getElementById('grdMobFocusSheet');
    const wsVisible = ws.style.display !== 'none';
    const shouldHideFab = isMobileViewport() && (wsVisible || Boolean(sheet && sheet.open));
    document.body.classList.toggle('grd-mob-hide-fab', shouldHideFab);
  }

  function renderMobileHeaderAndTabs() {
    const ov = state.overview;
    if (!ov) return;
    const isAdmin = Boolean(ov.viewer && ov.viewer.is_admin);
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);
    const isArchived = Boolean(ov.is_year_archived);

    const backBtn = document.getElementById('grdMobBackGatewayBtn');
    if (backBtn) backBtn.style.display = isParent ? 'none' : 'inline-flex';

    const yearBtn = document.getElementById('grdMobYearPillBtn');
    if (yearBtn) {
      const yrTxt = state.academicYearId || (ov.active_academic_year && ov.active_academic_year.academic_year_id) || '2026/2027';
      yearBtn.textContent = isArchived ? (yrTxt + ' (Arsip)') : yrTxt;
    }

    const yearMgrItem = document.getElementById('grdMobOpenYearMgrItem');
    const auditItem = document.getElementById('grdMobOpenAuditItem');
    const pubItem = document.getElementById('grdMobTogglePublishItem');
    const expItem = document.getElementById('grdMobExportExcelItem');
    const prtCfgItem = document.getElementById('grdMobOpenPrintCfgItem');
    if (yearMgrItem) yearMgrItem.style.display = isAdmin ? 'block' : 'none';
    if (auditItem) auditItem.style.display = isParent ? 'none' : 'block';
    if (pubItem) {
      pubItem.style.display = isAdmin ? 'block' : 'none';
      const isPub = Boolean(ov.selected_period && ov.selected_period.is_published);
      pubItem.textContent = isPub ? 'Bagikan ke Wali: Aktif \u2713' : 'Bagikan ke Wali: Nonaktif';
      pubItem.disabled = isArchived;
    }
    if (expItem) expItem.style.display = isParent ? 'none' : 'block';
    if (prtCfgItem) prtCfgItem.style.display = isAdmin ? 'block' : 'none';

    syncMobileShellState();
  }

  function computeSubjectStatsForMobile(subjObj) {
    const ov = state.overview;
    const rows = (ov && ov.matrix) || [];
    const code = subjObj.subject_code;
    const isActiveSubj = code === state.subjectCode;
    let filled = 0;
    let sum = 0;
    const total = rows.length || Number(subjObj.student_count || 0);

    rows.forEach(function (r) {
      let score = null;
      if (isActiveSubj) {
        const d = state.draftScores[r.student_id];
        const parsed = d ? parseInputScore(d.scoreStr) : null;
        if (parsed !== null && !Number.isNaN(parsed)) score = parsed;
      } else {
        const cell = r.scores && r.scores[code];
        if (cell && cell.score !== null && cell.score !== undefined && !Number.isNaN(Number(cell.score))) {
          score = Number(cell.score);
        }
      }
      if (score !== null) {
        filled++;
        sum += score;
      }
    });

    if (rows.length === 0) {
      filled = Number(subjObj.filled_count || 0);
    }

    const avg = filled > 0 ? (sum / filled) : null;
    const kkm = isActiveSubj ? Number(state.kkmDraft || subjObj.kkm || 75) : Number(subjObj.kkm || 75);
    const isComplete = total > 0 && filled >= total;
    return {
      filled: filled,
      total: total,
      avg: avg,
      kkm: kkm,
      isComplete: isComplete
    };
  }

  function renderMobileHubView() {
    const ov = state.overview;
    if (!ov) return;

    const isArchived = Boolean(ov.is_year_archived);
    const archBanner = document.getElementById('grdMobArchiveBanner');
    if (archBanner) {
      archBanner.style.display = isArchived ? 'block' : 'none';
      if (isArchived) {
        archBanner.textContent = 'Mode Arsip ' + (state.academicYearId || '') + ' (Hanya Baca). Data nilai historis terkunci.';
      }
    }

    const mobClassSel = document.getElementById('grdMobClassSelect');
    const activeStudentCount = (ov.matrix || []).length;
    if (mobClassSel) {
      const assignedClassIds = new Set(
        ((ov.viewer && ov.viewer.teacher_assignments) || []).map(function (a) { return a.class_id; }).filter(Boolean)
      );
      mobClassSel.innerHTML = (ov.classes || []).map(function (c) {
        const star = assignedClassIds.has(c.class_id) ? ' \u2605' : '';
        const sel = c.class_id === state.classId ? ' selected' : '';
        const cnt = c.class_id === state.classId ? activeStudentCount : (c.student_count || activeStudentCount || 0);
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name + ' (' + cnt + ' Siswa)' + star) + '</option>';
      }).join('');
    }

    const mobPeriodSel = document.getElementById('grdMobPeriodSelect');
    if (mobPeriodSel) {
      mobPeriodSel.innerHTML = (ov.periods || []).map(function (p) {
        const sel = p.code === state.periodCode ? ' selected' : '';
        return '<option value="' + esc(p.code) + '"' + sel + '>' + esc(p.short_label) + '</option>';
      }).join('');
    }

    const allSubjects = ov.subjects || [];
    const orderedSubjects = allSubjects.filter(function (s) { return s.is_my_subject; })
      .concat(allSubjects.filter(function (s) { return !s.is_my_subject; }));

    let completedMapelCount = 0;
    let classAvgSum = 0;
    let classAvgCount = 0;
    const enriched = orderedSubjects.map(function (s) {
      const st = computeSubjectStatsForMobile(s);
      if (st.isComplete) completedMapelCount++;
      if (st.avg !== null) {
        classAvgSum += st.avg;
        classAvgCount++;
      }
      return { subj: s, stats: st };
    });

    const totalMapel = enriched.length;
    const incompleteCount = Math.max(0, totalMapel - completedMapelCount);
    const classAvg = classAvgCount > 0 ? fmtScore(classAvgSum / classAvgCount, 1) : '-';
    const clsName = ov.selected_class ? ov.selected_class.class_name : 'Kelas';
    const progPct = totalMapel > 0 ? Math.round((completedMapelCount / totalMapel) * 100) : 0;

    const progTextEl = document.getElementById('grdMobClassProgText');
    const progFillEl = document.getElementById('grdMobClassProgFill');
    if (progTextEl) {
      progTextEl.innerHTML = 'Progres ' + esc(clsName) + ': <strong>' + completedMapelCount + '/' + totalMapel + ' Mapel</strong>';
    }
    if (progFillEl) {
      progFillEl.style.width = progPct + '%';
    }

    const filterAllBtn = document.getElementById('grdMobSubjFilterAll');
    const filterIncBtn = document.getElementById('grdMobSubjFilterIncomplete');
    if (filterAllBtn) {
      filterAllBtn.textContent = 'Semua (' + totalMapel + ')';
      filterAllBtn.classList.toggle('is-active', mobState.subjFilter !== 'incomplete');
    }
    if (filterIncBtn) {
      filterIncBtn.textContent = 'Belum Lengkap (' + incompleteCount + ')';
      filterIncBtn.classList.toggle('is-active', mobState.subjFilter === 'incomplete');
    }

    const q = String(mobState.subjSearch || '').trim().toLowerCase();
    const visibleCards = enriched.filter(function (item) {
      if (mobState.subjFilter === 'incomplete' && item.stats.isComplete) return false;
      if (q && String(item.subj.subject_name || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    const listHost = document.getElementById('grdMobSubjCardList');
    if (!listHost) return;
    if (visibleCards.length === 0) {
      listHost.innerHTML = '<div class="grd-mob-empty-state">Tidak ada mata pelajaran yang cocok.</div>';
      return;
    }

    const isAdmin = Boolean(ov.viewer && ov.viewer.is_admin);
    listHost.innerHTML = visibleCards.map(function (item) {
      const s = item.subj;
      const st = item.stats;
      const pct = st.total > 0 ? Math.min(100, Math.round((st.filled / st.total) * 100)) : 0;
      const pillCls = st.isComplete ? 'is-complete' : (st.filled > 0 ? 'is-partial' : 'is-empty');
      const pillLabel = st.isComplete
        ? (st.filled + '/' + st.total + ' Lengkap \u2713')
        : (st.filled > 0 ? (st.filled + '/' + st.total + ' Sebagian') : ('0/' + st.total + ' Belum Diisi'));
      const avgLabel = st.avg !== null ? ('Rata-rata ' + fmtScore(st.avg, 1)) : 'Belum ada nilai';
      const canEdit = isAdmin || Boolean(s.can_edit);
      const roleNote = !canEdit ? ' &bull; Hanya Baca' : '';
      return '<button type="button" class="grd-mob-subj-card" data-mob-open-subject="' + esc(s.subject_code) + '">' +
        '<div class="grd-mob-subj-card-main">' +
          '<div class="grd-mob-subj-card-title">' + esc(s.subject_name) + '</div>' +
          '<div class="grd-mob-subj-card-sub">KKM ' + esc(st.kkm) + ' &bull; ' + esc(avgLabel) + roleNote + '</div>' +
        '</div>' +
        '<div class="grd-mob-subj-card-status">' +
          '<span class="grd-mob-subj-status-pill ' + pillCls + '">' + esc(pillLabel) + '</span>' +
          '<div class="grd-mob-mini-track" aria-hidden="true">' +
            '<div class="grd-mob-mini-fill ' + pillCls + '" style="width:' + pct + '%;"></div>' +
          '</div>' +
        '</div>' +
        '<svg class="grd-mob-subj-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' +
      '</button>';
    }).join('');
  }

  function getMobileOrderedStudents() {
    const ov = state.overview;
    const base = (ov && ov.matrix) ? ov.matrix.slice() : [];
    if (state.inputSortName === 'asc') {
      base.sort(function (a, b) {
        return String(a.name || a.full_name || '').localeCompare(String(b.name || b.full_name || ''), 'id');
      });
    }
    return base;
  }

  function getMobileFilteredStudents() {
    const base = getMobileOrderedStudents();
    const q = String(mobState.studentSearch || '').trim().toLowerCase();
    return base.filter(function (row) {
      if (q) {
        const matchName = String(row.name || row.full_name || '').toLowerCase().indexOf(q) !== -1;
        const matchNis = String(row.nis || '').toLowerCase().indexOf(q) !== -1;
        if (!matchName && !matchNis) return false;
      }
      if (mobState.emptyOnly) {
        const d = state.draftScores[row.student_id];
        const parsed = d ? parseInputScore(d.scoreStr) : null;
        if (parsed !== null && !Number.isNaN(parsed)) return false;
      }
      return true;
    });
  }

  function isCurrentSubjectLockedForMobile() {
    const ov = state.overview;
    if (!ov) return true;
    const isAdmin = Boolean(ov.viewer && ov.viewer.is_admin);
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);
    const isArchived = Boolean(ov.is_year_archived);
    const activeSubjObj = (ov.subjects || []).find(function (s) { return s.subject_code === state.subjectCode; });
    const canEdit = !isParent && (isAdmin || Boolean(activeSubjObj && activeSubjObj.can_edit));
    return isArchived || !canEdit;
  }

  function renderMobileSubjectView() {
    const ov = state.overview;
    if (!ov) return;

    const allSubjects = ov.subjects || [];
    const activeSubj = allSubjects.find(function (s) { return s.subject_code === state.subjectCode; }) || allSubjects[0];
    const clsName = ov.selected_class ? ov.selected_class.class_name : '-';
    const periodLabel = ov.selected_period ? ov.selected_period.short_label : '-';
    const kkm = Number(state.kkmDraft || (activeSubj && activeSubj.kkm) || 75);
    const isLocked = isCurrentSubjectLockedForMobile();

    const titleEl = document.getElementById('grdMobSubjHeaderTitle');
    const metaEl = document.getElementById('grdMobSubjHeaderMeta');
    if (titleEl) titleEl.textContent = activeSubj ? activeSubj.subject_name : 'Input Nilai';
    if (metaEl) metaEl.textContent = clsName + ' \u2022 ' + periodLabel + ' \u2022 KKM ' + kkm;

    const mobKkmIn = document.getElementById('grdMobKkmInput');
    const mobKkmBtn = document.getElementById('grdMobApplyKkmBtn');
    const mobPasteItem = document.getElementById('grdMobOpenPasteItem');
    const mobSortItem = document.getElementById('grdMobToggleSortItem');
    if (mobKkmIn) {
      mobKkmIn.value = kkm;
      mobKkmIn.disabled = isLocked;
    }
    if (mobKkmBtn) mobKkmBtn.disabled = isLocked;
    if (mobPasteItem) mobPasteItem.style.display = isLocked ? 'none' : 'block';
    if (mobSortItem) {
      mobSortItem.textContent = state.inputSortName === 'asc' ? 'Urutkan Absen (NIS)' : 'Urutkan Nama (A-Z)';
    }

    const noticeEl = document.getElementById('grdMobSubjNotice');
    if (noticeEl) {
      if (isLocked) {
        noticeEl.style.display = 'block';
        noticeEl.textContent = ov.is_year_archived
          ? 'Tahun ajaran ini diarsipkan (Hanya Baca).'
          : 'Mata pelajaran ini bukan jadwal mengajar Anda (Hanya Baca).';
      } else {
        noticeEl.style.display = 'none';
      }
    }

    const ordered = getMobileOrderedStudents();
    let filled = 0;
    let sum = 0;
    let tuntas = 0;
    let emptyCount = 0;

    ordered.forEach(function (r) {
      const d = state.draftScores[r.student_id];
      const num = d ? parseInputScore(d.scoreStr) : null;
      if (num !== null && !Number.isNaN(num)) {
        filled++;
        sum += num;
        if (calcPredicate(num, kkm).tuntas) tuntas++;
      } else {
        emptyCount++;
      }
    });

    const total = ordered.length;
    const avgStr = filled > 0 ? fmtScore(sum / filled, 1) : '-';
    const pct = total > 0 ? Math.min(100, Math.round((filled / total) * 100)) : 0;

    const progFill = document.getElementById('grdMobSubjProgFill');
    const stripLeft = document.getElementById('grdMobSubjStripLeft');
    const stripRight = document.getElementById('grdMobSubjStripRight');
    if (progFill) progFill.style.width = pct + '%';
    if (stripLeft) stripLeft.textContent = filled + '/' + total + ' Terisi \u2022 Rata-rata ' + avgStr;
    if (stripRight) stripRight.textContent = tuntas + ' Tuntas';

    const emptyBtn = document.getElementById('grdMobEmptyOnlyBtn');
    if (emptyBtn) {
      emptyBtn.textContent = 'Belum Diisi (' + emptyCount + ')';
      emptyBtn.classList.toggle('is-active', Boolean(mobState.emptyOnly));
    }

    const rows = getMobileFilteredStudents();
    const listHost = document.getElementById('grdMobStudentList');
    if (listHost) {
      if (rows.length === 0) {
        listHost.innerHTML = '<div class="grd-mob-empty-state">Tidak ada siswa yang sesuai filter.</div>';
      } else {
        const noteSvg = '<svg class="grd-mob-note-ico' + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="12" y2="17"/></svg>';
        listHost.innerHTML = rows.map(function (row, idx) {
          const d = state.draftScores[row.student_id] || { scoreStr: '', remarks: '' };
          const num = parseInputScore(d.scoreStr);
          const hasNum = num !== null && !Number.isNaN(num);
          const pred = hasNum ? calcPredicate(num, kkm) : { p: '-', tuntas: null };
          const toneCls = hasNum ? (pred.tuntas ? 'is-pass' : 'is-fail') : 'is-empty';
          const scoreLabel = hasNum ? fmtScore(num, 2) : '\u2014';
          const hasNote = Boolean(String(d.remarks || '').trim());
          const noteIconHtml = hasNote
            ? noteSvg.replace('class="grd-mob-note-ico"', 'class="grd-mob-note-ico has-note"')
            : noteSvg;
          const statusHtml = hasNum
            ? ('<span class="grd-mob-row-status-pill ' + toneCls + '"><span class="grd-mob-status-dot" aria-hidden="true"></span><span>' + esc(pred.p) + '</span></span>')
            : '<span class="grd-mob-row-status-pill is-empty">Belum</span>';
          const isSel = row.student_id === mobState.activeStudentId;
          const absNo = ordered.findIndex(function (o) { return o.student_id === row.student_id; }) + 1;
          return '<button type="button" class="grd-mob-row' + (isSel ? ' is-selected' : '') + '" data-mob-student-row="' + esc(row.student_id) + '">' +
            '<div class="grd-mob-row-student">' +
              '<span class="grd-mob-row-no">' + (absNo > 0 ? absNo : (idx + 1)) + '.</span>' +
              '<div class="grd-mob-row-text">' +
                '<div class="grd-mob-row-name">' + esc(row.name || row.full_name || '-') + '</div>' +
                '<div class="grd-mob-row-nis">' + esc(formatShortNis(row.nis)) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="grd-mob-row-score-cell">' +
              '<span class="grd-mob-row-score-pill ' + toneCls + '">' +
                '<span>' + esc(scoreLabel) + '</span>' +
                noteIconHtml +
              '</span>' +
            '</div>' +
            '<div class="grd-mob-row-status-cell">' + statusHtml + '</div>' +
          '</button>';
        }).join('');
      }
    }

    const hintEl = document.getElementById('grdMobSaveHint');
    const saveBtn = document.getElementById('grdMobSaveBtn');
    const changed = countMobileDirtyStudents();
    if (hintEl) {
      if (isLocked) {
        hintEl.textContent = 'Mode lihat saja (hanya baca)';
      } else if (changed > 0) {
        hintEl.innerHTML = 'Ketuk baris untuk isi nilai &bull; <strong>' + changed + ' perubahan</strong>';
      } else if (state.dirty) {
        hintEl.innerHTML = 'Ketuk baris untuk isi nilai &bull; <strong>Siap disimpan</strong>';
      } else {
        hintEl.textContent = 'Ketuk baris untuk isi nilai';
      }
    }
    if (saveBtn) {
      saveBtn.disabled = isLocked;
      saveBtn.textContent = 'Simpan Nilai';
    }
  }

  function renderMobileRekapPodium(rankedAll) {
    const host = document.getElementById('grdMobRkPodiumHost');
    if (!host) return;
    if (!state.showRanking) {
      host.innerHTML = '<div class="grd-mob-rk-podium-empty">Peringkat sedang disembunyikan. Ketuk ikon mata di atas untuk menampilkan 3 nilai tertinggi.</div>';
      return;
    }
    const top3 = rankedAll.slice(0, 3);
    if (top3.length === 0) {
      host.innerHTML = '<div class="grd-mob-rk-podium-empty">Belum ada nilai yang masuk pada periode ini.</div>';
      return;
    }

    const crownSvg = '<svg class="grd-mob-rk-crown" viewBox="0 0 24 18" fill="currentColor" aria-hidden="true"><path d="M2 15h20l-2-10-4.5 4L12 2 8.5 9 4 5 2 15zm0 2h20v1H2v-1z"/></svg>';
    const slots = [
      { item: top3[1] || null, rank: 2 },
      { item: top3[0] || null, rank: 1 },
      { item: top3[2] || null, rank: 3 }
    ];

    host.innerHTML = slots.map(function (slot) {
      if (!slot.item) {
        return '<div class="grd-mob-rk-podium-tile" style="opacity:.4;cursor:default;"><span class="grd-mob-rk-medal is-' + slot.rank + '">' + slot.rank + '</span><span class="grd-mob-rk-podium-name">-</span><span class="grd-mob-rk-podium-avg">-</span></div>';
      }
      const st = slot.item;
      const nm = st.name || st.full_name || '-';
      return '<button type="button" class="grd-mob-rk-podium-tile' + (slot.rank === 1 ? ' is-first' : '') + '" data-open-khs="' + esc(st.student_id) + '">' +
        (slot.rank === 1 ? crownSvg : '') +
        '<span class="grd-mob-rk-medal is-' + slot.rank + '">' + slot.rank + '</span>' +
        '<span class="grd-mob-rk-podium-name">' + esc(nm) + '</span>' +
        '<span class="grd-mob-rk-podium-avg">' + fmtScore(st.average_score, 1) + '</span>' +
      '</button>';
    }).join('');
  }

  function renderMobileRekapList(matrix, defaultKkm) {
    const titleEl = document.getElementById('grdMobRkListTitle');
    const colHeadEl = document.getElementById('grdMobRkRankColHead');
    const bodyEl = document.getElementById('grdMobRkListBody');
    if (titleEl) titleEl.textContent = state.showRanking ? 'Peringkat Siswa' : 'Daftar Nilai Siswa';
    if (colHeadEl) colHeadEl.textContent = state.showRanking ? 'RANK' : 'NO';
    if (!bodyEl) return;

    const q = String(mobState.rekapSearch || '').trim().toLowerCase();
    let rows = matrix.slice();
    if (q) {
      rows = rows.filter(function (r) {
        return (String(r.name || r.full_name || '') + ' ' + String(r.nis || '')).toLowerCase().indexOf(q) !== -1;
      });
    }
    if (state.showRanking) {
      rows.sort(function (a, b) {
        const ra = a.rank || 9999;
        const rb = b.rank || 9999;
        if (ra !== rb) return ra - rb;
        return (a.row_no || 0) - (b.row_no || 0);
      });
    }

    if (rows.length === 0) {
      bodyEl.innerHTML = '<div class="grd-mob-empty-state">Tidak ada siswa yang cocok dengan pencarian.</div>';
      return;
    }

    const chevSvg = '<svg class="grd-mob-rk-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    bodyEl.innerHTML = rows.map(function (r, idx) {
      const nm = r.name || r.full_name || '-';
      const hasScore = Number(r.total_score || 0) > 0;
      const avgNum = Number(r.average_score || 0);
      const avgCls = !hasScore ? 'is-empty' : (avgNum >= defaultKkm ? 'is-pass' : 'is-fail');
      let badgeHtml;
      if (state.showRanking) {
        const rk = r.rank || (idx + 1);
        const rkCls = rk === 1 ? ' is-1' : (rk === 2 ? ' is-2' : (rk === 3 ? ' is-3' : ''));
        badgeHtml = '<span class="grd-mob-rk-rank-pill' + rkCls + '">#' + esc(rk) + '</span>';
      } else {
        badgeHtml = '<span class="grd-mob-rk-rank-pill is-plain">' + esc(r.row_no || (idx + 1)) + '</span>';
      }
      return '<button type="button" class="grd-mob-rk-row" data-open-khs="' + esc(r.student_id) + '">' +
        '<div>' + badgeHtml + '</div>' +
        '<div class="grd-mob-rk-stu-cell">' +
          '<div class="grd-mob-rk-stu-name">' + esc(nm) + '</div>' +
          '<div class="grd-mob-rk-stu-nis">' + esc(formatShortNis(r.nis)) + '</div>' +
        '</div>' +
        '<div class="grd-mob-rk-total">' + (hasScore ? fmtScore(r.total_score, 1) : '-') + '</div>' +
        '<span class="grd-mob-rk-avg-pill ' + avgCls + '">' + (hasScore ? fmtScore(avgNum, 1) : '-') + '</span>' +
        chevSvg +
      '</button>';
    }).join('');
  }

  function renderMobileRekapChart(subjects) {
    const host = document.getElementById('grdMobRkChartHost');
    if (!host) return;

    document.querySelectorAll('[data-mob-rk-chart-filter]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-mob-rk-chart-filter') === mobState.rekapChartFilter);
    });

    let items = (subjects || []).map(function (s) {
      const hasScore = s.avg_score !== null && s.avg_score !== undefined;
      return {
        name: s.subject_name || s.subject_code || '-',
        kkm: Number(s.kkm || 75),
        avg: hasScore ? Number(s.avg_score) : 0,
        hasScore: hasScore
      };
    });

    if (mobState.rekapChartFilter === 'top') {
      items.sort(function (a, b) { return b.avg - a.avg; });
      items = items.slice(0, 10);
    } else if (mobState.rekapChartFilter === 'low') {
      items.sort(function (a, b) { return a.avg - b.avg; });
      items = items.slice(0, 10);
    }

    if (items.length === 0) {
      host.innerHTML = '<div class="grd-mob-empty-state">Belum ada data mata pelajaran.</div>';
      return;
    }

    host.innerHTML = items.map(function (it) {
      const pct = it.hasScore ? Math.min(100, Math.max(0, it.avg)) : 0;
      const kkmPct = Math.min(98, Math.max(5, it.kkm));
      const tone = !it.hasScore ? 'is-empty' : (it.avg >= it.kkm ? 'is-pass' : 'is-fail');
      return '<div class="grd-mob-rk-bar-item">' +
        '<div class="grd-mob-rk-bar-top">' +
          '<div class="grd-mob-rk-bar-name">' + esc(it.name) + ' <span class="grd-mob-rk-bar-kkm">(KKM ' + esc(it.kkm) + ')</span></div>' +
          '<span class="grd-mob-rk-bar-val ' + tone + '">' + (it.hasScore ? fmtScore(it.avg, 1) : '-') + '</span>' +
        '</div>' +
        '<div class="grd-mob-rk-bar-track" aria-hidden="true">' +
          '<div class="grd-mob-rk-bar-fill ' + tone + '" style="width:' + pct + '%;"></div>' +
          '<span class="grd-mob-rk-kkm-tick" style="left:' + kkmPct + '%;"></span>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderMobileRekapMatrix(ov) {
    const tbl = document.getElementById('grdMobRkMatrixTable');
    const titleEl = document.getElementById('grdMobRkMatrixTitle');
    if (!tbl || !ov) return;

    const subjects = ov.subjects || [];
    const sum = ov.class_summary || {};
    if (titleEl) titleEl.textContent = 'Leger Semua Mapel (' + subjects.length + ')';

    const q = String(mobState.rekapSearch || '').trim().toLowerCase();
    const rows = (ov.matrix || []).filter(function (r) {
      if (!q) return true;
      return (String(r.name || r.full_name || '') + ' ' + String(r.nis || '')).toLowerCase().indexOf(q) !== -1;
    });

    const headCols =
      '<thead><tr>' +
        '<th scope="col" class="is-sticky-col">Nama Siswa</th>' +
        subjects.map(function (s) {
          return '<th scope="col" title="' + esc(s.subject_name) + '">' + esc(s.subject_code) + '</th>';
        }).join('') +
        '<th scope="col">Jml</th>' +
        '<th scope="col">Rata</th>' +
        (state.showRanking ? '<th scope="col">Rank</th>' : '') +
      '</tr></thead>';

    const colSpan = subjects.length + (state.showRanking ? 4 : 3);
    const bodyHtml = rows.length === 0
      ? '<tbody><tr><td colspan="' + colSpan + '" style="padding:20px;color:#64748b;">Tidak ada siswa yang cocok.</td></tr></tbody>'
      : '<tbody>' + rows.map(function (r) {
          const nm = r.name || r.full_name || '-';
          const cells = subjects.map(function (s) {
            const c = r.scores && r.scores[s.subject_code];
            if (!c || c.score === null || c.score === undefined) return '<td class="is-empty">-</td>';
            const cls = c.is_tuntas === false ? 'is-remedial' : '';
            return '<td class="' + cls + '">' + fmtScore(c.score, 2) + '</td>';
          }).join('');
          const rkCell = state.showRanking ? ('<td>#' + esc(r.rank || '-') + '</td>') : '';
          return '<tr>' +
            '<th scope="row" class="is-sticky-col"><button type="button" class="grd-mob-rk-matrix-name-btn" data-open-khs="' + esc(r.student_id) + '">' + esc(nm) + '</button></th>' +
            cells +
            '<td style="font-weight:700;">' + fmtScore(r.total_score, 1) + '</td>' +
            '<td class="is-avg-col">' + fmtScore(r.average_score, 1) + '</td>' +
            rkCell +
          '</tr>';
        }).join('') + '</tbody>';

    const footHtml =
      '<tfoot><tr>' +
        '<th scope="row" class="is-sticky-col">Rata-rata Kelas</th>' +
        subjects.map(function (s) {
          const v = ov.subject_averages ? ov.subject_averages[s.subject_code] : null;
          return '<td>' + (v !== null && v !== undefined ? fmtScore(v, 1) : '-') + '</td>';
        }).join('') +
        '<td>' + fmtScore(sum.class_total_average, 1) + '</td>' +
        '<td class="is-avg-col">' + fmtScore(sum.class_average, 1) + '</td>' +
        (state.showRanking ? '<td></td>' : '') +
      '</tr></tfoot>';

    tbl.innerHTML = headCols + bodyHtml + footHtml;
  }

  function renderMobileRekapView() {
    const ov = state.overview;
    if (!ov) return;

    const sum = ov.class_summary || {};
    const subjects = ov.subjects || [];
    const matrix = ov.matrix || [];
    const defaultKkm = Number((ov.portal_settings && ov.portal_settings.default_kkm) || 75);

    const rkClassSel = document.getElementById('grdMobRekapClassSelect');
    if (rkClassSel) {
      rkClassSel.innerHTML = (ov.classes || []).map(function (c) {
        const sel = c.class_id === state.classId ? ' selected' : '';
        const cnt = c.class_id === state.classId ? matrix.length : (c.student_count || matrix.length || 0);
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name + ' (' + cnt + ' Siswa)') + '</option>';
      }).join('');
    }

    const rkPeriodSel = document.getElementById('grdMobRekapPeriodSelect');
    if (rkPeriodSel) {
      rkPeriodSel.innerHTML = (ov.periods || []).map(function (p) {
        const sel = p.code === state.periodCode ? ' selected' : '';
        return '<option value="' + esc(p.code) + '"' + sel + '>' + esc(p.short_label) + '</option>';
      }).join('');
    }

    let tuntasStudents = 0;
    matrix.forEach(function (r) {
      if (Number(r.total_score || 0) > 0 && Number(r.average_score || 0) >= defaultKkm) {
        tuntasStudents++;
      }
    });

    const avgEl = document.getElementById('grdMobRkAvgVal');
    const compEl = document.getElementById('grdMobRkCompVal');
    const tunEl = document.getElementById('grdMobRkTuntasVal');
    if (avgEl) avgEl.textContent = sum.any_scores ? fmtScore(sum.class_average, 1) : '-';
    if (compEl) compEl.textContent = (sum.completed_subjects || 0) + '/' + (sum.total_subjects || subjects.length || 0) + ' Mapel';
    if (tunEl) tunEl.textContent = tuntasStudents + '/' + matrix.length + ' Siswa';

    document.querySelectorAll('#grdMobRekapSubTabs [data-rk-sub]').forEach(function (btn) {
      const act = btn.getAttribute('data-rk-sub') === mobState.rekapSubTab;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', act ? 'true' : 'false');
    });

    const pRank = document.getElementById('grdMobRkPanelRanking');
    const pChart = document.getElementById('grdMobRkPanelChart');
    const pMatrix = document.getElementById('grdMobRkPanelMatrix');
    if (pRank) pRank.style.display = mobState.rekapSubTab === 'ranking' ? 'block' : 'none';
    if (pChart) pChart.style.display = mobState.rekapSubTab === 'chart' ? 'block' : 'none';
    if (pMatrix) pMatrix.style.display = mobState.rekapSubTab === 'matrix' ? 'block' : 'none';

    const rankedAll = matrix.slice()
      .filter(function (r) { return Number(r.total_score || 0) > 0; })
      .sort(function (a, b) { return Number(b.total_score || 0) - Number(a.total_score || 0); });

    if (mobState.rekapSubTab === 'chart') {
      renderMobileRekapChart(subjects);
    } else if (mobState.rekapSubTab === 'matrix') {
      renderMobileRekapMatrix(ov);
    } else {
      renderMobileRekapPodium(rankedAll);
      renderMobileRekapList(matrix, defaultKkm);
    }
  }

  function renderMobileRaporHubView() {
    const ov = state.overview;
    if (!ov) return;

    const matrix = ov.matrix || [];
    const subjects = ov.subjects || [];
    const totalSubj = subjects.length;
    const isPub = Boolean(ov.selected_period && ov.selected_period.is_published);

    const rpClassSel = document.getElementById('grdMobRaporClassSelect');
    if (rpClassSel) {
      rpClassSel.innerHTML = (ov.classes || []).map(function (c) {
        const sel = c.class_id === state.classId ? ' selected' : '';
        const cnt = c.class_id === state.classId ? matrix.length : (c.student_count || matrix.length || 0);
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name + ' (' + cnt + ' Siswa)') + '</option>';
      }).join('');
    }

    const rpPeriodSel = document.getElementById('grdMobRaporPeriodSelect');
    if (rpPeriodSel) {
      rpPeriodSel.innerHTML = (ov.periods || []).map(function (p) {
        const sel = p.code === state.periodCode ? ' selected' : '';
        return '<option value="' + esc(p.code) + '"' + sel + '>' + esc(p.short_label) + '</option>';
      }).join('');
    }

    const notedCount = matrix.filter(function (r) {
      return Boolean(String(r.homeroom_note || '').trim());
    }).length;
    const noNoteCount = Math.max(0, matrix.length - notedCount);

    const pubBadge = document.getElementById('grdMobRpPubBadge');
    const progBadge = document.getElementById('grdMobRpNoteProgress');
    if (pubBadge) {
      pubBadge.className = 'grd-mob-rp-pill ' + (isPub ? 'is-emerald' : 'is-amber');
      pubBadge.textContent = isPub ? 'Dibagikan ke Wali \u2713' : 'Belum Dibagikan ke Wali';
    }
    if (progBadge) {
      progBadge.textContent = notedCount + '/' + matrix.length + ' Catatan Wali';
    }

    const allBtn = document.getElementById('grdMobRpFilterAll');
    const noNoteBtn = document.getElementById('grdMobRpFilterNoNote');
    if (allBtn) {
      allBtn.textContent = 'Semua (' + matrix.length + ')';
      allBtn.classList.toggle('is-active', mobState.raporHubFilter !== 'no_note');
    }
    if (noNoteBtn) {
      noNoteBtn.textContent = 'Belum Catatan (' + noNoteCount + ')';
      noNoteBtn.classList.toggle('is-active', mobState.raporHubFilter === 'no_note');
    }

    const q = String(mobState.raporSearch || '').trim().toLowerCase();
    const filtered = matrix.filter(function (r) {
      const hasNote = Boolean(String(r.homeroom_note || '').trim());
      if (mobState.raporHubFilter === 'no_note' && hasNote) return false;
      if (q) {
        const nm = String(r.name || r.full_name || '').toLowerCase();
        const nis = String(r.nis || '').toLowerCase();
        if (nm.indexOf(q) === -1 && nis.indexOf(q) === -1) return false;
      }
      return true;
    });

    const listHost = document.getElementById('grdMobRpHubList');
    if (!listHost) return;
    if (filtered.length === 0) {
      listHost.innerHTML = '<div class="grd-mob-empty-state">Tidak ada siswa yang sesuai pencarian atau filter.</div>';
      return;
    }

    const chevSvg = '<svg class="grd-mob-rk-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    listHost.innerHTML = filtered.map(function (r) {
      const nm = r.name || r.full_name || '-';
      const initials = getStudentInitials(nm);
      const hasScore = Number(r.total_score || 0) > 0;
      const avgStr = hasScore ? fmtScore(r.average_score, 1) : '-';
      const tuntas = Number(r.tuntas_subjects || 0);
      const hasNote = Boolean(String(r.homeroom_note || '').trim());
      const tagHtml = hasNote
        ? '<span class="grd-mob-rp-note-tag is-filled">Catatan \u2713</span>'
        : '<span class="grd-mob-rp-note-tag is-empty">Isi Catatan</span>';
      return '<button type="button" class="grd-mob-rp-hub-row" data-mob-rapor-open="' + esc(r.student_id) + '" data-mob-rapor-note="' + (hasNote ? '0' : '1') + '">' +
        '<div class="grd-mob-rp-avatar">' + esc(initials) + '</div>' +
        '<div class="grd-mob-rp-hub-main">' +
          '<div class="grd-mob-rp-hub-name">' + esc(nm) + '</div>' +
          '<div class="grd-mob-rp-hub-sub">Rata-rata ' + esc(avgStr) + ' &bull; ' + tuntas + '/' + totalSubj + ' Tuntas</div>' +
        '</div>' +
        tagHtml +
        chevSvg +
      '</button>';
    }).join('');
  }

  function formatAchievementHeadline(a) {
    const title = String((a && a.title) || '').trim();
    const rank = String((a && a.rank_label) || '').trim();
    if (!rank) return title || '-';
    if (title.toLowerCase().indexOf(rank.toLowerCase()) === 0) {
      return title;
    }
    return rank + ' \u2022 ' + title;
  }

  function buildKhsAchievementsCardHtml(achievements, canManage, studentId) {
    const list = Array.isArray(achievements) ? achievements : [];
    const addBtn = canManage
      ? '<button type="button" class="grd-khs-ach-add-btn" onclick="if(typeof window.showAchievementsView===\'function\')window.showAchievementsView({studentId:\'' + esc(studentId) + '\',openCreateModal:true});">+ Catat</button>'
      : '';
    const body = list.length === 0
      ? '<div class="grd-khs-ach-empty">Belum ada prestasi tercatat di tahun ajaran ini.</div>'
      : '<div class="grd-khs-ach-list">' + list.map(function (a) {
          return '<div class="grd-khs-ach-item">' +
            '<div class="grd-khs-ach-item-title">' + esc(formatAchievementHeadline(a)) + '</div>' +
            '<div class="grd-khs-ach-item-meta">' +
              '<span class="grd-khs-ach-lvl">' + esc(a.level_label) + '</span>' +
              '<span>' + esc(a.category_label) + '</span>' +
              (a.organizer ? '<span>&bull; ' + esc(a.organizer) + '</span>' : '') +
            '</div>' +
          '</div>';
        }).join('') + '</div>';
    return '<div class="grd-card grd-khs-ach-card">' +
      '<div class="grd-khs-ach-head">' +
        '<div class="grd-khs-ach-title-wrap">' +
          '<h4 class="grd-card-heading" style="margin:0;">Prestasi Siswa</h4>' +
          '<span class="grd-khs-ach-count">' + list.length + '</span>' +
        '</div>' +
        addBtn +
      '</div>' +
      body +
    '</div>';
  }

  function buildMobileKhsAchievementsHtml(achievements, canManage, studentId) {
    const list = Array.isArray(achievements) ? achievements : [];
    const addBtn = canManage
      ? '<button type="button" class="grd-khs-ach-add-btn" onclick="if(typeof window.showAchievementsView===\'function\')window.showAchievementsView({studentId:\'' + esc(studentId) + '\',openCreateModal:true});">+ Catat</button>'
      : '';
    const itemsHtml = list.length === 0
      ? '<div class="grd-khs-ach-empty">Belum ada prestasi tercatat di tahun ajaran ini.</div>'
      : '<div class="grd-khs-ach-list" style="margin-top:6px;">' + list.map(function (a) {
          return '<div class="grd-khs-ach-item">' +
            '<div class="grd-khs-ach-item-title">' + esc(formatAchievementHeadline(a)) + '</div>' +
            '<div class="grd-khs-ach-item-meta">' +
              '<span class="grd-khs-ach-lvl">' + esc(a.level_label) + '</span>' +
              '<span>' + esc(a.category_label) + '</span>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>';
    return '<div style="margin-top:14px;padding-top:12px;border-top:1px solid #e2e8f0;">' +
      '<div class="grd-khs-ach-head" style="margin-bottom:6px;">' +
        '<div class="grd-khs-ach-title-wrap">' +
          '<h4 class="grd-mob-rk-card-title" style="padding:0;margin:0;">Prestasi Siswa</h4>' +
          '<span class="grd-khs-ach-count">' + list.length + '</span>' +
        '</div>' +
        addBtn +
      '</div>' +
      itemsHtml +
    '</div>';
  }

  function renderMobileRaporDetailView() {
    const ov = state.overview;
    if (!ov) return;

    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);
    const isArchived = Boolean(ov.is_year_archived);
    const readOnlyParentView = isParent || state.parentPreviewMode || isArchived;
    const matrix = ov.matrix || [];

    const backRow = document.getElementById('grdMobRpBackRow');
    const clsRow = document.getElementById('grdMobRpDetailClassRow');
    const stuRow = document.getElementById('grdMobRpDetailStudentRow');
    if (backRow) backRow.style.display = isParent ? 'none' : 'block';
    if (clsRow) clsRow.style.display = isParent ? 'none' : 'grid';
    if (stuRow) stuRow.style.display = (isParent && matrix.length <= 1) ? 'none' : 'grid';

    const detClsSel = document.getElementById('grdMobRpDetClassSelect');
    if (detClsSel) {
      detClsSel.innerHTML = (ov.classes || []).map(function (c) {
        const sel = c.class_id === state.classId ? ' selected' : '';
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name) + '</option>';
      }).join('');
    }

    const detPerSel = document.getElementById('grdMobRpDetPeriodSelect');
    if (detPerSel) {
      detPerSel.innerHTML = (ov.periods || []).map(function (p) {
        const sel = p.code === state.periodCode ? ' selected' : '';
        return '<option value="' + esc(p.code) + '"' + sel + '>' + esc(p.short_label) + '</option>';
      }).join('');
    }

    const curIdx = matrix.findIndex(function (r) { return r.student_id === state.selectedStudentId; });
    const detStuSel = document.getElementById('grdMobRpDetStudentSelect');
    if (detStuSel) {
      detStuSel.innerHTML = matrix.map(function (r) {
        const sel = r.student_id === state.selectedStudentId ? ' selected' : '';
        return '<option value="' + esc(r.student_id) + '"' + sel + '>' + esc(r.name || r.full_name || '-') + '</option>';
      }).join('');
    }
    const prevBtn = document.getElementById('grdMobRpPrevBtn');
    const nextBtn = document.getElementById('grdMobRpNextBtn');
    if (prevBtn) prevBtn.disabled = curIdx <= 0;
    if (nextBtn) nextBtn.disabled = curIdx === -1 || curIdx >= matrix.length - 1;

    const unpubBox = document.getElementById('grdMobRpUnpublishedBox');
    const detBody = document.getElementById('grdMobRpDetailBody');

    const khs = state.khsData;
    if (!state.selectedStudentId) {
      if (unpubBox) {
        unpubBox.style.display = 'block';
        unpubBox.innerHTML =
          '<span class="grd-mob-rp-pill is-amber" style="margin-bottom:8px;">Belum Dibagikan</span>' +
          '<div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px;">Data Rapor Belum Tersedia</div>' +
          '<div style="font-size:12.5px;color:#64748b;">' +
            (ov.parent_unpublished_notice
              ? 'Nilai periode <strong>' + esc(ov.selected_period ? ov.selected_period.short_label : '') + '</strong> belum dibagikan oleh pihak madrasah.'
              : 'Belum ada data siswa pada kelas ini.') +
          '</div>';
      }
      if (detBody) detBody.style.display = 'none';
      return;
    }

    if (!khs || !khs.student || khs.student.student_id !== state.selectedStudentId) {
      if (unpubBox) {
        unpubBox.style.display = 'block';
        unpubBox.innerHTML = '<div style="font-size:13px;color:#64748b;">Memuat rincian rapor siswa...</div>';
      }
      if (detBody) detBody.style.display = 'none';
      return;
    }

    if ((isParent || state.parentPreviewMode) && !khs.selected_period.is_published) {
      if (unpubBox) {
        unpubBox.style.display = 'block';
        unpubBox.innerHTML =
          '<span class="grd-mob-rp-pill is-amber" style="margin-bottom:8px;">Belum Dibagikan</span>' +
          '<div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px;">Rapor ' + esc(khs.selected_period.short_label) + ' Masih Dalam Proses Rekap</div>' +
          '<div style="font-size:12.5px;color:#64748b;">Nilai hanya tampil setelah periode ini diaktifkan melalui menu <strong>Bagikan ke Wali</strong>.</div>';
      }
      if (detBody) detBody.style.display = 'none';
      return;
    }

    if (unpubBox) unpubBox.style.display = 'none';
    if (detBody) detBody.style.display = 'block';

    const st = khs.student;
    const row = khs.student_row || { scores: {}, total_score: 0, average_score: 0, rank: '-', attendance: {} };
    const subjects = khs.subjects || [];
    let tuntasCount = 0;
    let belumCount = 0;
    subjects.forEach(function (s) {
      const c = row.scores && row.scores[s.subject_code];
      if (c && c.is_tuntas === true) tuntasCount++;
      else if (c && c.is_tuntas === false) belumCount++;
    });

    const avEl = document.getElementById('grdMobRpAvatar');
    const nmEl = document.getElementById('grdMobRpName');
    const pubPill = document.getElementById('grdMobRpDetPubPill');
    const metaEl = document.getElementById('grdMobRpMeta');
    const avgEl = document.getElementById('grdMobRpAvg');
    const tunEl = document.getElementById('grdMobRpTuntas');
    const rankTile = document.getElementById('grdMobRpRankTile');
    const rankEl = document.getElementById('grdMobRpRank');

    if (avEl) avEl.textContent = getStudentInitials(st.name);
    if (nmEl) nmEl.textContent = st.name || '-';
    if (pubPill) {
      pubPill.className = 'grd-mob-rp-pill ' + (khs.selected_period.is_published ? 'is-emerald' : 'is-amber');
      pubPill.textContent = khs.selected_period.is_published ? 'Dibagikan \u2713' : 'Belum Dibagikan';
    }
    if (metaEl) {
      metaEl.textContent = formatShortNis(st.nis) + ' \u2022 Wali: ' + (st.homeroom_teacher_name || '-');
    }
    if (avgEl) avgEl.textContent = Number(row.total_score || 0) > 0 ? fmtScore(row.average_score, 1) : '-';
    if (tunEl) tunEl.textContent = tuntasCount + '/' + subjects.length;

    const showRank = Boolean(state.showRanking && row.rank && row.rank !== '-');
    if (rankTile) rankTile.style.display = showRank ? 'block' : 'none';
    if (rankEl && showRank) {
      const goldCls = Number(row.rank) <= 3 ? ' is-gold' : '';
      rankEl.innerHTML = '<span class="grd-mob-rp-rank-pill' + goldCls + '">#' + esc(row.rank) + ' / ' + esc(khs.class_student_count || matrix.length) + '</span>';
    }

    document.querySelectorAll('#grdMobRaporSubTabs [data-rp-sub]').forEach(function (btn) {
      const act = btn.getAttribute('data-rp-sub') === mobState.raporSubTab;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', act ? 'true' : 'false');
    });

    const pGrades = document.getElementById('grdMobRpPanelGrades');
    const pAtt = document.getElementById('grdMobRpPanelAtt');
    const pNote = document.getElementById('grdMobRpPanelNote');
    if (pGrades) pGrades.style.display = mobState.raporSubTab === 'grades' ? 'block' : 'none';
    if (pAtt) pAtt.style.display = mobState.raporSubTab === 'attendance' ? 'block' : 'none';
    if (pNote) pNote.style.display = mobState.raporSubTab === 'note' ? 'block' : 'none';

    if (mobState.raporSubTab === 'grades') {
      document.querySelectorAll('[data-mob-rp-gfilter]').forEach(function (btn) {
        const gf = btn.getAttribute('data-mob-rp-gfilter');
        btn.classList.toggle('is-active', gf === mobState.raporGradeFilter);
        if (gf === 'all') btn.textContent = 'Semua (' + subjects.length + ')';
        else if (gf === 'tuntas') btn.textContent = 'Tuntas (' + tuntasCount + ')';
        else if (gf === 'belum') btn.textContent = 'Remedial (' + belumCount + ')';
      });

      const items = subjects.map(function (s) {
        const c = (row.scores && row.scores[s.subject_code]) || { score: null, kkm: s.kkm, predicate: '-', is_tuntas: null };
        return { subject: s, cell: c };
      }).filter(function (it) {
        if (mobState.raporGradeFilter === 'tuntas') return it.cell.is_tuntas === true;
        if (mobState.raporGradeFilter === 'belum') return it.cell.is_tuntas === false;
        return true;
      });

      const gBody = document.getElementById('grdMobRpGradesBody');
      if (gBody) {
        if (items.length === 0) {
          gBody.innerHTML = '<div class="grd-mob-empty-state">Tidak ada mata pelajaran pada filter ini.</div>';
        } else {
          gBody.innerHTML = items.map(function (it) {
            const c = it.cell;
            const hasNum = c.score !== null && c.score !== undefined;
            const tone = !hasNum ? 'is-empty' : (c.is_tuntas ? 'is-pass' : 'is-fail');
            const stHtml = hasNum
              ? ('<span class="grd-mob-row-status-pill ' + tone + '"><span class="grd-mob-status-dot" aria-hidden="true"></span><span>' + esc(c.predicate || '-') + '</span></span>')
              : '<span class="grd-mob-row-status-pill is-empty">Belum</span>';
            return '<div class="grd-mob-rp-grade-row">' +
              '<div>' +
                '<div class="grd-mob-rp-grade-subj">' + esc(it.subject.subject_name) + '</div>' +
                '<div class="grd-mob-rp-grade-meta">KKM ' + fmtScore(c.kkm || it.subject.kkm || 75, 0) + '</div>' +
              '</div>' +
              '<div class="grd-mob-rp-grade-val ' + tone + '">' + (hasNum ? fmtScore(c.score, 2) : '-') + '</div>' +
              '<div style="display:flex;justify-content:center;">' + stHtml + '</div>' +
            '</div>';
          }).join('');
        }
      }

      const gSum = document.getElementById('grdMobRpGradesSummary');
      if (gSum) {
        gSum.innerHTML =
          '<span>Jumlah Nilai: <strong>' + fmtScore(row.total_score, 1) + '</strong></span>' +
          '<span>Rata-rata: <strong>' + (Number(row.total_score || 0) > 0 ? fmtScore(row.average_score, 1) : '-') + '</strong></span>';
      }
    }

    if (mobState.raporSubTab === 'attendance') {
      const attHost = document.getElementById('grdMobRpAttHost');
      const trendHost = document.getElementById('grdMobRpTrendHost');
      const att = row.attendance || {};
      const hadirPct = att.total_days > 0 ? Math.round(Number(att.hadir_pct || 0)) : 100;
      const rRing = 25;
      const circRing = 2 * Math.PI * rRing;
      const dashRing = (Math.min(100, Math.max(0, hadirPct)) / 100) * circRing;

      if (attHost) {
        attHost.innerHTML =
          '<h4 class="grd-mob-rk-card-title" style="padding:0 0 12px;">Kehadiran Siswa</h4>' +
          '<div class="grd-att-body">' +
            '<div class="grd-att-ring-wrap">' +
              '<svg viewBox="0 0 64 64">' +
                '<circle cx="32" cy="32" r="' + rRing + '" stroke="#e2e8f0" stroke-width="6.5" fill="none"></circle>' +
                '<circle cx="32" cy="32" r="' + rRing + '" stroke="#166534" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-dasharray="' + dashRing.toFixed(1) + ' ' + circRing.toFixed(1) + '"></circle>' +
              '</svg>' +
              '<span class="grd-att-ring-label">' + hadirPct + '%</span>' +
            '</div>' +
            '<div class="grd-att-tiles">' +
              '<div class="grd-att-tile"><div class="grd-att-tile-label">Sakit</div><div class="grd-att-tile-val">' + (att.sakit || 0) + '</div></div>' +
              '<div class="grd-att-tile"><div class="grd-att-tile-label">Izin</div><div class="grd-att-tile-val">' + (att.izin || 0) + '</div></div>' +
              '<div class="grd-att-tile"><div class="grd-att-tile-label">Alpa</div><div class="grd-att-tile-val">' + (att.alpa || 0) + '</div></div>' +
            '</div>' +
          '</div>';
      }

      if (trendHost) {
        const trend = khs.trend || [];
        const trendRowsHtml = trend.length === 0
          ? '<div class="grd-mob-empty-state">Belum ada riwayat nilai lintas periode.</div>'
          : trend.map(function (t) {
              const val = t.average_score;
              const hasVal = val !== null && val !== undefined && t.filled_subjects > 0;
              const pct = hasVal ? Math.min(100, Math.max(0, Number(val))) : 0;
              const tone = !hasVal ? 'is-empty' : (Number(val) >= 75 ? 'is-pass' : 'is-fail');
              return '<div class="grd-mob-rk-bar-item">' +
                '<div class="grd-mob-rk-bar-top">' +
                  '<div class="grd-mob-rk-bar-name">' + esc(t.short_label) + ' <span class="grd-mob-rk-bar-kkm">(KKM 75)</span></div>' +
                  '<span class="grd-mob-rk-bar-val ' + tone + '">' + (hasVal ? fmtScore(val, 1) : '-') + '</span>' +
                '</div>' +
                '<div class="grd-mob-rk-bar-track" aria-hidden="true">' +
                  '<div class="grd-mob-rk-bar-fill ' + tone + '" style="width:' + pct + '%;"></div>' +
                  '<span class="grd-mob-rk-kkm-tick" style="left:75%;"></span>' +
                '</div>' +
              '</div>';
            }).join('');
        trendHost.innerHTML =
          '<h4 class="grd-mob-rk-card-title" style="padding:0 0 12px;">Perkembangan Nilai</h4>' +
          '<div class="grd-mob-rk-chart-list">' + trendRowsHtml + '</div>';
      }
    }

    if (mobState.raporSubTab === 'note') {
      const noteHost = document.getElementById('grdMobRpNoteHost');
      if (noteHost) {
        if (readOnlyParentView) {
          noteHost.innerHTML =
            '<h4 class="grd-mob-rk-card-title" style="padding:0;">Catatan Wali Kelas</h4>' +
            '<div class="grd-mob-rp-note-ro">' +
              esc(row.homeroom_note || 'Terus tingkatkan semangat belajar, ibadah, dan kedisiplinan di madrasah.') +
            '</div>' +
            buildMobileKhsAchievementsHtml(khs.achievements || [], false, st.student_id);
        } else {
          noteHost.innerHTML =
            '<h4 class="grd-mob-rk-card-title" style="padding:0 0 4px;">Catatan Wali Kelas</h4>' +
            '<p style="font-size:12px;color:#64748b;margin:0;">Catatan pembinaan atau apresiasi untuk siswa dan orang tua.</p>' +
            '<textarea id="grdMobHomeroomNoteInput" class="grd-mob-rp-note-textarea" rows="4" placeholder="Tulis catatan wali kelas...">' + esc(row.homeroom_note || '') + '</textarea>' +
            '<button type="button" id="grdMobSaveNoteBtn" class="grd-mob-rp-note-save-btn">Simpan Catatan</button>' +
            buildMobileKhsAchievementsHtml(khs.achievements || [], true, st.student_id);
        }
      }
    }
  }

  function renderMobileRaporView() {
    const ov = state.overview;
    if (!ov) return;
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);
    const showDetail = isParent || mobState.raporOpen;

    const hubEl = document.getElementById('grdMobRaporHubView');
    const detEl = document.getElementById('grdMobRaporDetailView');
    if (hubEl) hubEl.style.display = showDetail ? 'none' : 'block';
    if (detEl) detEl.style.display = showDetail ? 'block' : 'none';

    if (showDetail) {
      renderMobileRaporDetailView();
    } else {
      renderMobileRaporHubView();
    }
  }

  function renderMobileGradesViews() {
    renderMobileHeaderAndTabs();
    if (state.activeTab === 'input') {
      if (mobState.subjectOpen) renderMobileSubjectView();
      else renderMobileHubView();
    } else if (state.activeTab === 'leger') {
      renderMobileRekapView();
    } else if (state.activeTab === 'khs') {
      renderMobileRaporView();
    }
  }

  function openMobileFocusSheet(studentId) {
    const ov = state.overview;
    if (!ov) return;
    const filtered = getMobileFilteredStudents();
    mobState.sheetStudentOrder = filtered.map(function (r) { return r.student_id; });
    if (mobState.sheetStudentOrder.indexOf(studentId) === -1) {
      mobState.sheetStudentOrder = getMobileOrderedStudents().map(function (r) { return r.student_id; });
    }
    mobState.activeStudentId = studentId;
    state.selectedStudentId = studentId;
    const d = state.draftScores[studentId] || { scoreStr: '', remarks: '' };
    mobState.sheetRawScore = String(d.scoreStr || '').trim().replace(/\./g, ',');
    mobState.replaceNext = mobState.sheetRawScore !== '';

    const sheet = document.getElementById('grdMobFocusSheet');
    if (!sheet) return;
    if (typeof sheet.showModal === 'function' && !sheet.open) {
      sheet.showModal();
    } else {
      sheet.setAttribute('open', 'open');
    }
    syncMobileShellState();
    renderMobileSubjectView();
    renderMobileFocusSheet();
  }

  function closeMobileFocusSheet() {
    const sheet = document.getElementById('grdMobFocusSheet');
    if (sheet) {
      if (typeof sheet.close === 'function' && sheet.open) sheet.close();
      else sheet.removeAttribute('open');
    }
    syncMobileShellState();
  }

  function renderMobileFocusSheet() {
    const ov = state.overview;
    if (!ov || !mobState.activeStudentId) return;
    const matrix = ov.matrix || [];
    const stu = matrix.find(function (r) { return r.student_id === mobState.activeStudentId; });
    if (!stu) return;

    const order = mobState.sheetStudentOrder.length > 0
      ? mobState.sheetStudentOrder
      : getMobileOrderedStudents().map(function (r) { return r.student_id; });
    const posIdx = Math.max(0, order.indexOf(mobState.activeStudentId));
    const totalCount = order.length;
    const activeSubj = (ov.subjects || []).find(function (s) { return s.subject_code === state.subjectCode; });
    const subjName = activeSubj ? activeSubj.subject_name : '-';
    const kkm = Number(state.kkmDraft || (activeSubj && activeSubj.kkm) || 75);
    const isLocked = isCurrentSubjectLockedForMobile();

    const posPill = document.getElementById('grdSheetPosPill');
    if (posPill) posPill.textContent = 'Siswa #' + (posIdx + 1) + ' dari ' + totalCount;

    const nameEl = document.getElementById('grdSheetStudentName');
    const subEl = document.getElementById('grdSheetStudentSub');
    if (nameEl) nameEl.textContent = stu.name || stu.full_name || '-';
    if (subEl) subEl.textContent = 'NIS ' + (stu.nis || '-') + ' \u2022 ' + subjName + ' (KKM ' + kkm + ')';

    const rawStr = String(mobState.sheetRawScore || '');
    const parsed = parseInputScore(rawStr);
    const hasNum = parsed !== null && !Number.isNaN(parsed);
    const pred = hasNum ? calcPredicate(parsed, kkm) : { p: '-', tuntas: null };
    const toneCls = hasNum ? (pred.tuntas ? 'is-pass' : 'is-fail') : 'is-empty';

    const statusPill = document.getElementById('grdSheetStatusPill');
    const scoreBox = document.getElementById('grdSheetScoreBox');
    const scoreValEl = document.getElementById('grdSheetScoreVal');
    const predBadge = document.getElementById('grdSheetPredBadge');

    if (statusPill) {
      statusPill.className = 'grd-mob-sheet-status ' + toneCls;
      statusPill.textContent = hasNum
        ? (pred.p + ' \u2022 ' + (pred.tuntas ? 'Tuntas' : 'Belum Tuntas'))
        : 'Belum Diisi';
    }
    if (scoreBox) {
      scoreBox.classList.toggle('is-fail', Boolean(hasNum && !pred.tuntas));
    }
    if (scoreValEl) {
      scoreValEl.textContent = rawStr !== '' ? rawStr : '\u2014';
    }
    if (predBadge) {
      predBadge.className = 'grd-mob-pred-pill ' + toneCls;
      predBadge.textContent = hasNum
        ? (pred.p + ' \u2022 ' + (pred.tuntas ? 'Tuntas' : 'Belum Tuntas'))
        : 'Belum Diisi';
    }

    const d = state.draftScores[stu.student_id] || { scoreStr: '', remarks: '' };
    const noteEl = document.getElementById('grdSheetNoteInput');
    if (noteEl) {
      if (noteEl.value !== String(d.remarks || '')) {
        noteEl.value = String(d.remarks || '');
      }
      noteEl.readOnly = isLocked;
    }

    document.querySelectorAll('#grdSheetPresets [data-preset]').forEach(function (btn) {
      const pNum = Number(btn.getAttribute('data-preset'));
      btn.classList.toggle('is-active', Boolean(hasNum && Math.abs(parsed - pNum) < 0.001));
      btn.disabled = isLocked;
    });

    const minusBtn = document.getElementById('grdSheetMinusBtn');
    const plusBtn = document.getElementById('grdSheetPlusBtn');
    if (minusBtn) minusBtn.disabled = isLocked;
    if (plusBtn) plusBtn.disabled = isLocked;

    document.querySelectorAll('#grdSheetKeypad [data-key]').forEach(function (btn) {
      btn.disabled = isLocked;
    });

    const prevBtn = document.getElementById('grdSheetPrevBtn');
    const nextBtn = document.getElementById('grdSheetNextBtn');
    if (prevBtn) prevBtn.disabled = posIdx <= 0;
    if (nextBtn) {
      if (posIdx < totalCount - 1) {
        nextBtn.textContent = 'Simpan & Lanjut #' + (posIdx + 2) + ' \u2192';
      } else {
        nextBtn.textContent = 'Simpan & Selesai \u2713';
      }
    }
  }

  function applyMobileRawScoreToDraft(rawCandidate) {
    const sid = mobState.activeStudentId;
    if (!sid || isCurrentSubjectLockedForMobile()) return;
    if (!state.draftScores[sid]) state.draftScores[sid] = { scoreStr: '', remarks: '' };

    mobState.sheetRawScore = rawCandidate;
    if (rawCandidate === '') {
      state.draftScores[sid].scoreStr = '';
    } else {
      const parsed = parseInputScore(rawCandidate);
      if (parsed !== null && !Number.isNaN(parsed)) {
        state.draftScores[sid].scoreStr = fmtScore(parsed, 2);
      }
    }
    state.dirty = true;
    updateSingleRowVisuals(sid);
    renderInputMasteryStrip();
    renderMobileSubjectView();
    renderMobileFocusSheet();
  }

  function handleMobileKeypadPress(key) {
    if (isCurrentSubjectLockedForMobile() || !mobState.activeStudentId) return;
    let raw = String(mobState.sheetRawScore || '');

    if (key === 'backspace') {
      mobState.replaceNext = false;
      raw = raw.slice(0, -1);
      applyMobileRawScoreToDraft(raw);
      return;
    }

    if (key === ',') {
      if (mobState.replaceNext) {
        raw = '0,';
        mobState.replaceNext = false;
        applyMobileRawScoreToDraft(raw);
        return;
      }
      if (raw.indexOf(',') !== -1) return;
      raw = (raw === '' ? '0,' : (raw + ','));
      applyMobileRawScoreToDraft(raw);
      return;
    }

    if (/^[0-9]$/.test(key)) {
      if (mobState.replaceNext) {
        raw = key;
        mobState.replaceNext = false;
        applyMobileRawScoreToDraft(raw);
        return;
      }
      if (raw === '0' && key !== ',') {
        raw = key;
      } else {
        const parts = raw.split(',');
        if (parts[1] !== undefined && parts[1].length >= 2) return;
        const nextRaw = raw + key;
        const parsed = parseInputScore(nextRaw);
        if (parsed === null || Number.isNaN(parsed) || parsed > 100) return;
        raw = nextRaw;
      }
      applyMobileRawScoreToDraft(raw);
    }
  }

  function stepMobileFocusScore(delta) {
    if (isCurrentSubjectLockedForMobile() || !mobState.activeStudentId) return;
    mobState.replaceNext = false;
    const kkm = Number(state.kkmDraft || 75);
    const parsed = parseInputScore(mobState.sheetRawScore);
    let nextVal;
    if (parsed === null || Number.isNaN(parsed)) {
      nextVal = delta > 0 ? kkm : 0;
    } else {
      nextVal = Math.max(0, Math.min(100, Math.round(parsed) + delta));
    }
    applyMobileRawScoreToDraft(String(nextVal));
  }

  function stepMobileFocusStudent(offset) {
    const order = mobState.sheetStudentOrder.length > 0
      ? mobState.sheetStudentOrder
      : getMobileOrderedStudents().map(function (r) { return r.student_id; });
    const idx = order.indexOf(mobState.activeStudentId);
    if (idx === -1) return;
    const nextIdx = idx + offset;
    if (nextIdx >= order.length) {
      closeMobileFocusSheet();
      return;
    }
    if (nextIdx < 0) return;
    openMobileFocusSheet(order[nextIdx]);
  }

  function closeAllMobilePopovers() {
    ['grdMobHubPopover', 'grdMobSubjPopover'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    ['grdMobHubMenuBtn', 'grdMobSubjMenuBtn'].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }

  function bindMobileEventsOnce() {
    if (mobState.eventsBound) return;
    mobState.eventsBound = true;

    const backGwBtn = document.getElementById('grdMobBackGatewayBtn');
    if (backGwBtn) {
      backGwBtn.addEventListener('click', function () {
        mobState.subjectOpen = false;
        const dtBack = document.getElementById('grdBackToGatewayBtn');
        if (dtBack) dtBack.click();
      });
    }

    const yearPillBtn = document.getElementById('grdMobYearPillBtn');
    if (yearPillBtn) {
      yearPillBtn.addEventListener('click', function () {
        const ov = state.overview;
        if (ov && ov.viewer && ov.viewer.is_admin) openGradesYearManagerModal();
      });
    }

    const hubMenuBtn = document.getElementById('grdMobHubMenuBtn');
    const hubPop = document.getElementById('grdMobHubPopover');
    if (hubMenuBtn && hubPop) {
      hubMenuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const willOpen = hubPop.style.display === 'none';
        closeAllMobilePopovers();
        hubPop.style.display = willOpen ? 'flex' : 'none';
        hubMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
    }

    const subjMenuBtn = document.getElementById('grdMobSubjMenuBtn');
    const subjPop = document.getElementById('grdMobSubjPopover');
    if (subjMenuBtn && subjPop) {
      subjMenuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const willOpen = subjPop.style.display === 'none';
        closeAllMobilePopovers();
        subjPop.style.display = willOpen ? 'flex' : 'none';
        subjMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
    }

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.grd-mob-menu-anchor')) {
        closeAllMobilePopovers();
      }
    });

    const yearMgrItem = document.getElementById('grdMobOpenYearMgrItem');
    if (yearMgrItem) {
      yearMgrItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        openGradesYearManagerModal();
      });
    }
    const auditMobItem = document.getElementById('grdMobOpenAuditItem');
    if (auditMobItem) {
      auditMobItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        openGradesAuditModal();
      });
    }
    const pubItem = document.getElementById('grdMobTogglePublishItem');
    if (pubItem) {
      pubItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        const dtPub = document.getElementById('grdTogglePublishBtn');
        if (dtPub) dtPub.click();
      });
    }
    const expItem = document.getElementById('grdMobExportExcelItem');
    if (expItem) {
      expItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        const dtExp = document.getElementById('grdExportRdmCsvBtn');
        if (dtExp) dtExp.click();
      });
    }
    const prtCfgItem = document.getElementById('grdMobOpenPrintCfgItem');
    if (prtCfgItem) {
      prtCfgItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        const dtPrtCfg = document.getElementById('grdOpenPrintSettingsBtn');
        if (dtPrtCfg) dtPrtCfg.click();
      });
    }

    document.querySelectorAll('#grdMobTabs [data-mob-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const t = btn.getAttribute('data-mob-tab');
        if (t !== 'input') {
          mobState.subjectOpen = false;
        }
        if (t === 'khs') {
          mobState.raporOpen = false;
        }
        const dtTab = document.querySelector('#grdSubTablist [data-grd-tab="' + t + '"]');
        if (dtTab) dtTab.click();
        syncMobileShellState();
        if (t === 'input') renderMobileGradesViews();
      });
    });

    document.querySelectorAll('#grdSubTablist [data-grd-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTimeout(function () {
          syncMobileShellState();
          renderMobileGradesViews();
        }, 0);
      });
    });

    const mobClassSel = document.getElementById('grdMobClassSelect');
    if (mobClassSel) {
      mobClassSel.addEventListener('change', function () {
        mobState.subjectOpen = false;
        const dtSel = document.getElementById('grdInputClassSelect');
        if (dtSel) {
          dtSel.value = mobClassSel.value;
          dtSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }

    const mobPeriodSel = document.getElementById('grdMobPeriodSelect');
    if (mobPeriodSel) {
      mobPeriodSel.addEventListener('change', function () {
        mobState.subjectOpen = false;
        const targetCode = mobPeriodSel.value;
        const pill = document.querySelector('#grdPeriodStrip [data-period="' + targetCode + '"]');
        if (pill) {
          pill.click();
        } else {
          state.periodCode = targetCode;
          loadGradesOverview({ stayOnScreen: true });
        }
      });
    }

    const mobSubjSearch = document.getElementById('grdMobSubjSearchInput');
    if (mobSubjSearch) {
      mobSubjSearch.addEventListener('input', function () {
        mobState.subjSearch = mobSubjSearch.value;
        renderMobileHubView();
      });
    }

    document.querySelectorAll('[data-subj-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobState.subjFilter = btn.getAttribute('data-subj-filter') || 'all';
        renderMobileHubView();
      });
    });

    const subjCardList = document.getElementById('grdMobSubjCardList');
    if (subjCardList) {
      subjCardList.addEventListener('click', function (e) {
        const card = e.target.closest('[data-mob-open-subject]');
        if (!card) return;
        const code = card.getAttribute('data-mob-open-subject');
        mobState.subjectOpen = true;
        mobState.studentSearch = '';
        mobState.emptyOnly = false;
        mobState.activeStudentId = '';
        const stuSearchEl = document.getElementById('grdMobStudentSearch');
        if (stuSearchEl) stuSearchEl.value = '';

        if (code && code !== state.subjectCode) {
          state.subjectCode = code;
          state.inputPage = 1;
          syncDraftFromOverview();
        } else if (!state.draftScores || Object.keys(state.draftScores).length === 0) {
          syncDraftFromOverview();
        }
        renderInputPanel();
        syncMobileShellState();
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo(0, 0);
        }
      });
    }

    function returnToMobileHub() {
      closeAllMobilePopovers();
      const changed = countMobileDirtyStudents();
      if (changed > 0 || state.dirty) {
        const msg = 'Ada ' + Math.max(changed, 1) + ' perubahan nilai yang belum disimpan. Yakin kembali ke daftar mapel?';
        if (!confirm(msg)) return;
        syncDraftFromOverview();
        state.dirty = false;
      }
      mobState.subjectOpen = false;
      mobState.activeStudentId = '';
      syncMobileShellState();
      renderInputPanel();
    }

    const backHubBtn = document.getElementById('grdMobBackToHubBtn');
    if (backHubBtn) backHubBtn.addEventListener('click', returnToMobileHub);
    const popBackItem = document.getElementById('grdMobPopoverBackItem');
    if (popBackItem) popBackItem.addEventListener('click', returnToMobileHub);

    const kkmApplyBtn = document.getElementById('grdMobApplyKkmBtn');
    const mobKkmInput = document.getElementById('grdMobKkmInput');
    if (kkmApplyBtn && mobKkmInput) {
      kkmApplyBtn.addEventListener('click', function () {
        const dtKkm = document.getElementById('grdInputKkm');
        if (dtKkm) {
          dtKkm.value = mobKkmInput.value;
          dtKkm.dispatchEvent(new Event('change', { bubbles: true }));
        }
        closeAllMobilePopovers();
      });
    }

    const mobPasteItem = document.getElementById('grdMobOpenPasteItem');
    if (mobPasteItem) {
      mobPasteItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        const dtPaste = document.getElementById('grdOpenPasteModalBtn');
        if (dtPaste) dtPaste.click();
      });
    }

    const mobSortItem = document.getElementById('grdMobToggleSortItem');
    if (mobSortItem) {
      mobSortItem.addEventListener('click', function () {
        closeAllMobilePopovers();
        const dtSort = document.getElementById('grdInputSortNameBtn');
        if (dtSort) dtSort.click();
        else {
          state.inputSortName = state.inputSortName === 'asc' ? 'default' : 'asc';
          renderMobileSubjectView();
        }
      });
    }

    const mobStuSearch = document.getElementById('grdMobStudentSearch');
    if (mobStuSearch) {
      mobStuSearch.addEventListener('input', function () {
        mobState.studentSearch = mobStuSearch.value;
        renderMobileSubjectView();
      });
    }

    const mobEmptyBtn = document.getElementById('grdMobEmptyOnlyBtn');
    if (mobEmptyBtn) {
      mobEmptyBtn.addEventListener('click', function () {
        mobState.emptyOnly = !mobState.emptyOnly;
        renderMobileSubjectView();
      });
    }

    const mobStudentList = document.getElementById('grdMobStudentList');
    if (mobStudentList) {
      mobStudentList.addEventListener('click', function (e) {
        const row = e.target.closest('[data-mob-student-row]');
        if (!row) return;
        const sid = row.getAttribute('data-mob-student-row');
        openMobileFocusSheet(sid);
      });
    }

    const mobSaveBtn = document.getElementById('grdMobSaveBtn');
    if (mobSaveBtn) {
      mobSaveBtn.addEventListener('click', function () {
        saveCurrentSubjectBatch();
      });
    }

    const sheet = document.getElementById('grdMobFocusSheet');
    if (sheet) {
      sheet.addEventListener('click', function (e) {
        if (e.target === sheet) closeMobileFocusSheet();
      });
      sheet.addEventListener('close', function () {
        syncMobileShellState();
      });
    }

    const sheetCloseBtn = document.getElementById('grdSheetCloseBtn');
    if (sheetCloseBtn) sheetCloseBtn.addEventListener('click', closeMobileFocusSheet);

    const minusBtn = document.getElementById('grdSheetMinusBtn');
    const plusBtn = document.getElementById('grdSheetPlusBtn');
    if (minusBtn) minusBtn.addEventListener('click', function () { stepMobileFocusScore(-1); });
    if (plusBtn) plusBtn.addEventListener('click', function () { stepMobileFocusScore(1); });

    const presetsWrap = document.getElementById('grdSheetPresets');
    if (presetsWrap) {
      presetsWrap.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-preset]');
        if (!btn || isCurrentSubjectLockedForMobile()) return;
        mobState.replaceNext = false;
        applyMobileRawScoreToDraft(String(btn.getAttribute('data-preset') || ''));
      });
    }

    const noteInput = document.getElementById('grdSheetNoteInput');
    if (noteInput) {
      noteInput.addEventListener('input', function () {
        const sid = mobState.activeStudentId;
        if (!sid || isCurrentSubjectLockedForMobile()) return;
        if (!state.draftScores[sid]) state.draftScores[sid] = { scoreStr: '', remarks: '' };
        state.draftScores[sid].remarks = noteInput.value;
        state.dirty = true;
        updateSingleRowVisuals(sid);
        renderMobileSubjectView();
      });
    }

    const prevBtn = document.getElementById('grdSheetPrevBtn');
    const nextBtn = document.getElementById('grdSheetNextBtn');
    if (prevBtn) prevBtn.addEventListener('click', function () { stepMobileFocusStudent(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { stepMobileFocusStudent(1); });

    const keypad = document.getElementById('grdSheetKeypad');
    if (keypad) {
      keypad.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-key]');
        if (!btn) return;
        handleMobileKeypadPress(btn.getAttribute('data-key'));
      });
    }

    document.addEventListener('keydown', function (e) {
      const dialog = document.getElementById('grdMobFocusSheet');
      if (!dialog || !dialog.open) return;
      if (document.activeElement && document.activeElement.id === 'grdSheetNoteInput') {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeMobileFocusSheet();
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleMobileKeypadPress(e.key);
      } else if (e.key === ',' || e.key === '.') {
        e.preventDefault();
        handleMobileKeypadPress(',');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleMobileKeypadPress('backspace');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepMobileFocusStudent(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        stepMobileFocusStudent(1);
      }
    });

    const rkClassSel = document.getElementById('grdMobRekapClassSelect');
    if (rkClassSel) {
      rkClassSel.addEventListener('change', function () {
        const dtSel = document.getElementById('grdLegerClassSelect');
        if (dtSel) {
          dtSel.value = rkClassSel.value;
          dtSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }

    const rkPeriodSel = document.getElementById('grdMobRekapPeriodSelect');
    if (rkPeriodSel) {
      rkPeriodSel.addEventListener('change', function () {
        const targetCode = rkPeriodSel.value;
        const pill = document.querySelector('#grdPeriodStrip [data-period="' + targetCode + '"]');
        if (pill) {
          pill.click();
        } else {
          state.periodCode = targetCode;
          loadGradesOverview({ stayOnScreen: true });
        }
      });
    }

    document.querySelectorAll('#grdMobRekapSubTabs [data-rk-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobState.rekapSubTab = btn.getAttribute('data-rk-sub') || 'ranking';
        renderMobileRekapView();
      });
    });

    const syncRekapSearch = function (val, sourceId) {
      mobState.rekapSearch = val;
      const s1 = document.getElementById('grdMobRekapSearch');
      const s2 = document.getElementById('grdMobRekapMatrixSearch');
      if (s1 && sourceId !== 'grdMobRekapSearch') s1.value = val;
      if (s2 && sourceId !== 'grdMobRekapMatrixSearch') s2.value = val;
      renderMobileRekapView();
    };

    const rkSearch1 = document.getElementById('grdMobRekapSearch');
    if (rkSearch1) {
      rkSearch1.addEventListener('input', function () {
        syncRekapSearch(rkSearch1.value, 'grdMobRekapSearch');
      });
    }

    const rkSearch2 = document.getElementById('grdMobRekapMatrixSearch');
    if (rkSearch2) {
      rkSearch2.addEventListener('input', function () {
        syncRekapSearch(rkSearch2.value, 'grdMobRekapMatrixSearch');
      });
    }

    document.querySelectorAll('[data-mob-rk-chart-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobState.rekapChartFilter = btn.getAttribute('data-mob-rk-chart-filter') || 'all';
        renderMobileRekapView();
      });
    });

    const rpHubClassSel = document.getElementById('grdMobRaporClassSelect');
    const rpDetClassSel = document.getElementById('grdMobRpDetClassSelect');
    const triggerKhsClassChange = function (val) {
      const dtSel = document.getElementById('grdKhsClassSelect');
      if (dtSel) {
        dtSel.value = val;
        dtSel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    if (rpHubClassSel) {
      rpHubClassSel.addEventListener('change', function () {
        triggerKhsClassChange(rpHubClassSel.value);
      });
    }
    if (rpDetClassSel) {
      rpDetClassSel.addEventListener('change', function () {
        triggerKhsClassChange(rpDetClassSel.value);
      });
    }

    const triggerPeriodSelect = function (targetCode) {
      const pill = document.querySelector('#grdPeriodStrip [data-period="' + targetCode + '"]');
      if (pill) {
        pill.click();
      } else {
        state.periodCode = targetCode;
        loadGradesOverview({ stayOnScreen: true });
      }
    };
    const rpHubPerSel = document.getElementById('grdMobRaporPeriodSelect');
    const rpDetPerSel = document.getElementById('grdMobRpDetPeriodSelect');
    if (rpHubPerSel) rpHubPerSel.addEventListener('change', function () { triggerPeriodSelect(rpHubPerSel.value); });
    if (rpDetPerSel) rpDetPerSel.addEventListener('change', function () { triggerPeriodSelect(rpDetPerSel.value); });

    const rpSearchEl = document.getElementById('grdMobRaporSearch');
    if (rpSearchEl) {
      rpSearchEl.addEventListener('input', function () {
        mobState.raporSearch = rpSearchEl.value;
        renderMobileRaporHubView();
      });
    }

    document.querySelectorAll('[data-rp-hub-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobState.raporHubFilter = btn.getAttribute('data-rp-hub-filter') || 'all';
        renderMobileRaporHubView();
      });
    });

    const rpHubList = document.getElementById('grdMobRpHubList');
    if (rpHubList) {
      rpHubList.addEventListener('click', function (e) {
        const rowBtn = e.target.closest('[data-mob-rapor-open]');
        if (!rowBtn) return;
        const sid = rowBtn.getAttribute('data-mob-rapor-open');
        const goNote = rowBtn.getAttribute('data-mob-rapor-note') === '1' && Boolean(e.target.closest('.grd-mob-rp-note-tag'));
        state.selectedStudentId = sid;
        mobState.raporOpen = true;
        mobState.raporSubTab = goNote ? 'note' : 'grades';
        mobState.raporGradeFilter = 'all';
        loadKhsForSelectedStudent();
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo(0, 0);
        }
      });
    }

    const rpBackBtn = document.getElementById('grdMobRpBackToHubBtn');
    if (rpBackBtn) {
      rpBackBtn.addEventListener('click', function () {
        mobState.raporOpen = false;
        renderMobileRaporView();
      });
    }

    const rpDetStuSel = document.getElementById('grdMobRpDetStudentSelect');
    if (rpDetStuSel) {
      rpDetStuSel.addEventListener('change', function () {
        state.selectedStudentId = rpDetStuSel.value;
        loadKhsForSelectedStudent();
      });
    }

    const rpPrevBtn = document.getElementById('grdMobRpPrevBtn');
    const rpNextBtn = document.getElementById('grdMobRpNextBtn');
    if (rpPrevBtn) {
      rpPrevBtn.addEventListener('click', function () {
        const dtPrev = document.getElementById('grdKhsPrevStudentBtn');
        if (dtPrev) dtPrev.click();
      });
    }
    if (rpNextBtn) {
      rpNextBtn.addEventListener('click', function () {
        const dtNext = document.getElementById('grdKhsNextStudentBtn');
        if (dtNext) dtNext.click();
      });
    }

    document.querySelectorAll('#grdMobRaporSubTabs [data-rp-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobState.raporSubTab = btn.getAttribute('data-rp-sub') || 'grades';
        renderMobileRaporDetailView();
      });
    });

    const rpGradesPanel = document.getElementById('grdMobRpPanelGrades');
    if (rpGradesPanel) {
      rpGradesPanel.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-mob-rp-gfilter]');
        if (!btn) return;
        mobState.raporGradeFilter = btn.getAttribute('data-mob-rp-gfilter') || 'all';
        renderMobileRaporDetailView();
      });
    }

    const rpNotePanel = document.getElementById('grdMobRpPanelNote');
    if (rpNotePanel) {
      rpNotePanel.addEventListener('click', function (e) {
        const saveBtn = e.target.closest('#grdMobSaveNoteBtn');
        if (!saveBtn || !state.selectedStudentId) return;
        const noteEl = document.getElementById('grdMobHomeroomNoteInput');
        const val = noteEl ? noteEl.value : '';
        saveBtn.disabled = true;
        saveBtn.textContent = 'Menyimpan...';
        simataClient
          .withSuccessHandler(function (res) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Simpan Catatan';
            const ovRow = state.overview && (state.overview.matrix || []).find(function (r) {
              return r.student_id === state.selectedStudentId;
            });
            if (ovRow) ovRow.homeroom_note = val.trim();
            if (state.khsData && state.khsData.student_row) {
              state.khsData.student_row.homeroom_note = val.trim();
            }
            alert((res && res.message) || 'Catatan Wali Kelas disimpan.');
            loadKhsForSelectedStudent();
          })
          .withFailureHandler(function (err) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Simpan Catatan';
            alert('Gagal menyimpan catatan: ' + (err && err.message ? err.message : err));
          })
          .updateStudentGradeNote({
            academic_year_id: state.academicYearId,
            assessment_type: state.periodCode,
            student_id: state.selectedStudentId,
            homeroom_note: val
          });
      });
    }

    const wsEl = document.getElementById('gradesWorkspaceView');
    if (wsEl && typeof MutationObserver === 'function') {
      const obs = new MutationObserver(function () {
        syncMobileShellState();
      });
      obs.observe(wsEl, { attributes: true, attributeFilter: ['style'] });
    }
    window.addEventListener('resize', syncMobileShellState);
  }

  function renderWorkspace() {
    const ov = state.overview;
    if (!ov) return;

    const isAdmin = Boolean(ov.viewer && ov.viewer.is_admin);
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);
    const isArchived = Boolean(ov.is_year_archived);
    const backBtn = document.getElementById('grdBackToGatewayBtn');
    if (backBtn) backBtn.style.display = isParent ? 'none' : 'inline-flex';

    // Populate Academic Year Selector (Multi-Year & Archive Switcher)
    const yearSel = document.getElementById('grdAcademicYearSelect');
    const yearMgrBtn = document.getElementById('grdOpenYearManagerBtn');
    const auditLogBtn = document.getElementById('grdOpenAuditLogBtn');
    const printCfgBtn = document.getElementById('grdOpenPrintSettingsBtn');
    if (yearSel) {
      yearSel.innerHTML = (ov.academic_years || []).map(function (y) {
        const sel = y.academic_year_id === state.academicYearId ? ' selected' : '';
        const statusTxt = y.is_archived ? ' (Arsip Terkunci)' : (y.is_active ? ' (Aktif)' : '');
        return '<option value="' + esc(y.academic_year_id) + '"' + sel + '>' + esc(y.academic_year_id + statusTxt) + '</option>';
      }).join('');
    }
    if (yearMgrBtn) yearMgrBtn.style.display = isAdmin ? 'inline-flex' : 'none';
    if (auditLogBtn) auditLogBtn.style.display = isParent ? 'none' : 'inline-flex';
    if (printCfgBtn) printCfgBtn.style.display = isAdmin ? 'inline-flex' : 'none';

    // Archive Lock Banner
    const archBanner = document.getElementById('grdArchiveLockBanner');
    const archText = document.getElementById('grdArchiveLockBannerText');
    const quickUnlockBtn = document.getElementById('grdQuickUnlockYearBtn');
    if (archBanner) {
      archBanner.style.display = isArchived ? 'flex' : 'none';
      if (isArchived && archText) {
        archText.innerHTML = '<strong>Mode Arsip &mdash; Tahun Ajaran ' + esc(state.academicYearId) + ' (Terkunci / Hanya Baca):</strong> Seluruh data nilai historis aman tersimpan; Anda tetap dapat melihat Leger, KHS, Grafik, Export CSV, dan Cetak.';
      }
      if (quickUnlockBtn) quickUnlockBtn.style.display = (isArchived && isAdmin) ? 'inline-flex' : 'none';
    }

    // Publish toggle switch ("Bagikan ke Wali") — Admin-only control
    const pubBtn = document.getElementById('grdTogglePublishBtn');
    const expBtn = document.getElementById('grdExportRdmCsvBtn');
    const prtLegerTopBtn = document.getElementById('grdTopPrintLegerBtn');
    if (pubBtn) {
      if (!isAdmin) {
        pubBtn.style.display = 'none';
      } else {
        pubBtn.style.display = 'inline-flex';
        pubBtn.disabled = isArchived;
        const isPub = Boolean(ov.selected_period && ov.selected_period.is_published);
        pubBtn.className = 'grd-pub-toggle';
        pubBtn.setAttribute('aria-pressed', isPub ? 'true' : 'false');
        pubBtn.title = isPub
          ? 'Nilai periode ini sedang dibagikan ke Wali Murid. Klik untuk menyembunyikan.'
          : 'Aktifkan untuk membagikan nilai periode ini ke akun Orang Tua / Wali Murid.';
        pubBtn.innerHTML =
          '<span class="grd-pub-toggle-label">Bagikan ke Wali</span>' +
          '<span class="grd-switch-track" aria-hidden="true"><span class="grd-switch-thumb"></span></span>';
      }
    }
    if (expBtn) expBtn.style.display = isParent ? 'none' : 'inline-flex';
    if (prtLegerTopBtn) prtLegerTopBtn.style.display = isParent ? 'none' : 'inline-flex';

    // Render 4 pure Period Pills inside unified navigation bar
    const periodStrip = document.getElementById('grdPeriodStrip');
    if (periodStrip) {
      periodStrip.innerHTML = (ov.periods || []).map(function (p) {
        const active = p.code === state.periodCode;
        const dotHtml = active
          ? '<span class="grd-period-active-dot" aria-hidden="true"></span>'
          : (p.is_published ? '<span class="grd-period-pub-dot" title="Sudah dibagikan ke Wali Murid"></span>' : '');
        const titleTxt = p.short_label + (p.is_published ? ' (Dibagikan ke Wali)' : '') +
          (!isParent ? (' \u2022 ' + p.completed_subjects + '/' + p.total_subjects + ' mapel terisi') : '');
        return '<button type="button" class="grd-period-pill' + (active ? ' is-active' : '') + '" data-period="' + esc(p.code) + '" title="' + esc(titleTxt) + '">' +
          dotHtml +
          '<span>' + esc(p.short_label) + '</span>' +
        '</button>';
      }).join('');
    }

    if (state.activeTab === 'leger') renderLegerPanel();
    else if (state.activeTab === 'khs') loadKhsForSelectedStudent();
    else renderInputPanel();
  }

  function renderInputPanel() {
    const ov = state.overview;
    if (!ov) return;

    const classSel = document.getElementById('grdInputClassSelect');
    const subjSel = document.getElementById('grdInputSubjectSelect');
    const subjListEl = document.getElementById('grdSubjectList');
    const activeTitleEl = document.getElementById('grdActiveSubjectTitle');
    const kkmInput = document.getElementById('grdInputKkm');
    const activeStudentCount = (ov.matrix || []).length;

    if (classSel) {
      const assignedClassIds = new Set(
        ((ov.viewer && ov.viewer.teacher_assignments) || []).map(function (a) { return a.class_id; }).filter(Boolean)
      );
      classSel.innerHTML = (ov.classes || []).map(function (c) {
        const star = assignedClassIds.has(c.class_id) ? ' \u2605' : '';
        const sel = c.class_id === state.classId ? ' selected' : '';
        const countSuffix = c.class_id === state.classId
          ? (' (' + activeStudentCount + ' Siswa)')
          : (c.student_count ? (' (' + c.student_count + ' Siswa)') : '');
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name + countSuffix + star) + '</option>';
      }).join('');
    }

    const allSubjects = ov.subjects || [];
    const mySubjects = allSubjects.filter(function (s) { return s.is_my_subject; });
    const otherSubjects = allSubjects.filter(function (s) { return !s.is_my_subject; });
    const orderedSubjects = mySubjects.concat(otherSubjects);

    const isAdmin = Boolean(ov.viewer && ov.viewer.is_admin);
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);
    const lockSvg = '<span class="grd-subject-lock" title="Hanya baca (bukan jadwal mengajar Anda)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>';

    if (subjSel) {
      const renderOpt = function (s) {
        const sel = s.subject_code === state.subjectCode ? ' selected' : '';
        const statusMark = s.is_complete ? ' \u2713' : ' (' + s.filled_count + '/' + s.student_count + ')';
        const canEditSubj = isAdmin || Boolean(s.can_edit);
        const prefix = s.is_my_subject ? '\u2605 ' : (!canEditSubj ? '\uD83D\uDD12 ' : '');
        return '<option value="' + esc(s.subject_code) + '"' + sel + '>' +
          esc(prefix + s.subject_name + statusMark) +
        '</option>';
      };

      if (mySubjects.length > 0 && otherSubjects.length > 0) {
        subjSel.innerHTML =
          '<optgroup label="Mapel Jadwal Saya">' + mySubjects.map(renderOpt).join('') + '</optgroup>' +
          '<optgroup label="Mapel Lain (Hanya Baca)">' + otherSubjects.map(renderOpt).join('') + '</optgroup>';
      } else {
        subjSel.innerHTML = orderedSubjects.map(renderOpt).join('');
      }
    }

    if (subjListEl) {
      subjListEl.innerHTML = orderedSubjects.map(function (s) {
        const isActive = s.subject_code === state.subjectCode;
        const canEditSubj = isAdmin || Boolean(s.can_edit);
        const filled = Number(s.filled_count || 0);
        const total = Number(s.student_count || activeStudentCount || 0);
        const isComplete = Boolean(s.is_complete && total > 0);
        const pillCls = isComplete ? 'is-complete' : (filled > 0 ? 'is-partial' : 'is-empty');
        const pillTxt = filled + '/' + total + (isComplete ? ' \u2713' : '');
        const prefixHtml = s.is_my_subject
          ? '<span class="grd-subject-star" title="Jadwal mengajar Anda">\u2605</span>'
          : (!canEditSubj ? lockSvg : '');
        const roCls = !canEditSubj ? ' is-readonly' : '';
        const tipTxt = s.subject_name + (!canEditSubj ? ' (Hanya Baca)' : '');
        return '<button type="button" role="option" aria-selected="' + (isActive ? 'true' : 'false') + '" class="grd-subject-item' + (isActive ? ' is-active' : '') + roCls + '" data-select-subject="' + esc(s.subject_code) + '" title="' + esc(tipTxt) + '">' +
          '<span class="grd-subject-name">' + prefixHtml + esc(s.subject_name) + '</span>' +
          '<span class="grd-subject-pill ' + pillCls + '">' + esc(pillTxt) + '</span>' +
        '</button>';
      }).join('');
    }

    const activeSubjObj = allSubjects.find(function (s) { return s.subject_code === state.subjectCode; }) || allSubjects[0];
    if (activeTitleEl) {
      const titleName = activeSubjObj ? activeSubjObj.subject_name : 'Pilih Mata Pelajaran';
      activeTitleEl.textContent = titleName;
      activeTitleEl.title = titleName;
    }

    const isArchived = Boolean(ov.is_year_archived);
    const canEditActiveSubj = !isParent && (isAdmin || Boolean(activeSubjObj && activeSubjObj.can_edit));
    const isLocked = isArchived || !canEditActiveSubj;

    const roBanner = document.getElementById('grdReadonlySubjectBanner');
    if (roBanner) {
      roBanner.style.display = (!isArchived && !isParent && !canEditActiveSubj) ? 'flex' : 'none';
    }
    if (typeof window.__simataSyncGradesCalendarBanner === 'function') {
      window.__simataSyncGradesCalendarBanner();
    }

    if (kkmInput) {
      kkmInput.value = state.kkmDraft;
      kkmInput.disabled = isLocked;
    }
    const pasteBtn = document.getElementById('grdOpenPasteModalBtn');
    const saveBtn = document.getElementById('grdSaveBatchBtn');
    const mobSaveBtn = document.querySelector('[data-trigger-save-grades]');
    if (pasteBtn) pasteBtn.disabled = isLocked;
    if (saveBtn) saveBtn.disabled = isLocked;
    if (mobSaveBtn) mobSaveBtn.disabled = isLocked;

    renderInputMasteryStrip();
    renderInputGridRows();
    renderMobileGradesViews();
  }

  function renderInputMasteryStrip() {
    const host = document.getElementById('grdInputMasteryStrip');
    if (!host || !state.overview) return;

    const ov = state.overview;
    const rows = ov.matrix || [];
    const kkm = Number(state.kkmDraft || 75);
    let filled = 0;
    let sum = 0;
    let tuntas = 0;
    let remedial = 0;

    rows.forEach(function (r) {
      const d = state.draftScores[r.student_id];
      const num = d ? parseInputScore(d.scoreStr) : null;
      if (num !== null && !Number.isNaN(num)) {
        filled++;
        sum += num;
        const pr = calcPredicate(num, kkm);
        if (pr.tuntas) tuntas++;
        else remedial++;
      }
    });

    const totalStudents = rows.length;
    const avg = filled > 0 ? (sum / filled) : 0;
    const activeSubj = (ov.subjects || []).find(function (s) { return s.subject_code === state.subjectCode; });
    const subjName = activeSubj ? activeSubj.subject_name : '-';
    const clsName = ov.selected_class ? ov.selected_class.class_name : '';
    const periodObj = ov.selected_period || {};
    const completedSubjects = (ov.subjects || []).filter(function (s) { return s.is_complete; }).length;
    const totalSubjects = (ov.subjects || []).length;
    const classDoneSub = totalSubjects > 0 && completedSubjects >= totalSubjects
      ? esc(periodObj.short_label || 'Periode') + ' lengkap \u2713'
      : (completedSubjects > 0 ? (completedSubjects + ' mapel selesai diisi') : 'Belum ada mapel selesai');
    const belumSub = filled === 0
      ? 'Belum ada nilai terisi'
      : (remedial === 0 ? 'Semua siswa tuntas \u2713' : 'Perlu pendampingan');

    host.innerHTML =
      '<div class="grd-kpi-grid">' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--emerald" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="8" y1="16" x2="8" y2="11"/><line x1="12" y1="16" x2="12" y2="8"/><line x1="16" y1="16" x2="16" y2="13"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Rata-rata Mapel</div>' +
            '<div class="grd-kpi-value">' + (filled > 0 ? fmtScore(avg, 1) : '-') + '</div>' +
            '<div class="grd-kpi-sub" title="' + esc(subjName + ' • ' + clsName) + '">' + esc(subjName) + (clsName ? ' &bull; ' + esc(clsName) : '') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--teal" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="9 12 11 14 15 10"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Tuntas (&ge; ' + fmtScore(kkm, 1) + ')</div>' +
            '<div class="grd-kpi-value">' + tuntas + ' Siswa</div>' +
            '<div class="grd-kpi-sub">Dari ' + totalStudents + ' siswa</div>' +
          '</div>' +
        '</div>' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--amber" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><polyline points="9 14 12 17 15 14"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Belum Tuntas</div>' +
            '<div class="grd-kpi-value">' + remedial + ' Siswa</div>' +
            '<div class="grd-kpi-sub">' + belumSub + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--sky" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Kelengkapan Kelas</div>' +
            '<div class="grd-kpi-value">' + completedSubjects + ' / ' + totalSubjects + ' Mapel</div>' +
            '<div class="grd-kpi-sub">' + classDoneSub + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function updateSaveButtonLabels() {
    const labelText = state.dirty ? 'Simpan Nilai *' : 'Simpan Nilai';
    const saveCountEl = document.getElementById('grdSaveBtnLabel');
    if (saveCountEl) saveCountEl.textContent = labelText;
    const mobLbl = document.querySelector('.grd-mobile-save-label');
    if (mobLbl) mobLbl.textContent = labelText;
  }

  function renderInputGridRows() {
    const tbody = document.getElementById('grdInputTbody');
    if (!tbody || !state.overview) return;

    const kkm = Number(state.kkmDraft || 75);
    const q = String(state.studentSearch || '').trim().toLowerCase();
    const allRows = state.overview.matrix || [];
    let filtered = q
      ? allRows.filter(function (r) {
          return (String(r.name) + ' ' + String(r.nis) + ' ' + String(r.nisn)).toLowerCase().indexOf(q) !== -1;
        })
      : allRows.slice();

    if (state.inputSortName === 'asc') {
      filtered.sort(function (a, b) {
        return String(a.name || '').localeCompare(String(b.name || ''), 'id', { sensitivity: 'base' });
      });
    } else if (state.inputSortName === 'desc') {
      filtered.sort(function (a, b) {
        return String(b.name || '').localeCompare(String(a.name || ''), 'id', { sensitivity: 'base' });
      });
    }

    const sortBtn = document.getElementById('grdSortNameBtn');
    const sortIcon = document.getElementById('grdSortNameIcon');
    if (sortBtn) {
      sortBtn.classList.toggle('is-sorted', state.inputSortName !== 'none');
      sortBtn.title = state.inputSortName === 'asc'
        ? 'Urutan: Nama A–Z (klik untuk Z–A)'
        : (state.inputSortName === 'desc' ? 'Urutan: Nama Z–A (klik untuk urutan awal)' : 'Klik untuk mengurutkan Nama Siswa A–Z / Z–A');
    }
    if (sortIcon) {
      sortIcon.textContent = '';
    }

    const total = filtered.length;
    const pageSize = state.inputPageSize || 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (state.inputPage > totalPages) state.inputPage = totalPages;
    if (state.inputPage < 1) state.inputPage = 1;
    const curPage = state.inputPage;

    const counterEl = document.getElementById('grdInputCounter');
    if (counterEl) {
      if (total === 0) {
        counterEl.textContent = 'Menampilkan 0\u20130 dari 0 data';
      } else {
        const start = (curPage - 1) * pageSize + 1;
        const end = Math.min(curPage * pageSize, total);
        counterEl.textContent = 'Menampilkan ' + start + '\u2013' + end + ' dari ' + total + ' data';
      }
    }
    if (typeof window.renderPaginationControl === 'function') {
      window.renderPaginationControl('grdInputPagination', curPage, totalPages, pageSize, 'goToGradesInputPage');
    }

    updateSaveButtonLabels();

    if (total === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:28px;color:#64748b;">Tidak ada siswa yang cocok dengan pencarian.</td></tr>';
      return;
    }

    const pageRows = filtered.slice((curPage - 1) * pageSize, curPage * pageSize);
    const isArchived = Boolean(state.overview && state.overview.is_year_archived);
    const isAdmin = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_admin);
    const isParent = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_parent);
    const activeSubjObj = (state.overview.subjects || []).find(function (s) { return s.subject_code === state.subjectCode; });
    const isLocked = isArchived || isParent || (!isAdmin && !(activeSubjObj && activeSubjObj.can_edit));
    const disAttr = isLocked ? ' disabled' : '';

    tbody.innerHTML = pageRows.map(function (r) {
      const d = state.draftScores[r.student_id] || { scoreStr: '', remarks: '' };
      const num = parseInputScore(d.scoreStr);
      const pr = (num !== null && !Number.isNaN(num)) ? calcPredicate(num, kkm) : { p: '-', label: 'Belum Diisi', tuntas: null };
      const inpCls = pr.tuntas === true ? ' is-tuntas' : (pr.tuntas === false ? ' is-remedial' : '');
      const statusBadge = pr.tuntas === true
        ? '<span class="grd-chip grd-chip--emerald">' + pr.p + ' &bull; Tuntas</span>'
        : (pr.tuntas === false
            ? '<span class="grd-chip grd-chip--amber">' + pr.p + ' &bull; Belum Tuntas</span>'
            : '<span class="grd-chip grd-chip--slate">Kosong</span>');

      return '<tr class="grd-input-row" data-student-id="' + esc(r.student_id) + '">' +
        '<td class="grd-td-no" style="width:48px;text-align:center;color:#475569;font-variant-numeric:tabular-nums;">' + r.row_no + '</td>' +
        '<td class="grd-td-nis" style="font-family:\'Roboto Mono\',monospace;font-size:12.5px;color:#334155;">' + esc(r.nis) + '</td>' +
        '<td class="grd-td-student"><div class="grd-student-name-main">' + esc(r.name) + '</div><div class="grd-mobile-nis-sub">#' + r.row_no + ' &bull; NIS: ' + esc(r.nis) + '</div></td>' +
        '<td class="grd-td-score"><input type="text" inputmode="decimal" class="grd-score-input' + inpCls + '" data-score-for="' + esc(r.student_id) + '" value="' + esc(d.scoreStr) + '" placeholder="0-100" aria-label="Nilai ' + esc(r.name) + '"' + disAttr + ' /></td>' +
        '<td class="grd-td-status" data-status-cell="' + esc(r.student_id) + '">' + statusBadge + '</td>' +
        '<td class="grd-td-remark"><input type="text" class="grd-remark-input" data-remark-for="' + esc(r.student_id) + '" value="' + esc(d.remarks) + '" placeholder="Opsional..." aria-label="Catatan untuk ' + esc(r.name) + '"' + disAttr + ' /></td>' +
      '</tr>';
    }).join('');
  }

  function updateSingleRowVisuals(studentId) {
    const kkm = Number(state.kkmDraft || 75);
    const d = state.draftScores[studentId] || { scoreStr: '' };
    const num = parseInputScore(d.scoreStr);
    const pr = (num !== null && !Number.isNaN(num)) ? calcPredicate(num, kkm) : { p: '-', label: 'Belum Diisi', tuntas: null };

    const inp = document.querySelector('#grdInputTbody input[data-score-for="' + studentId + '"]');
    if (inp) {
      inp.classList.toggle('is-tuntas', pr.tuntas === true);
      inp.classList.toggle('is-remedial', pr.tuntas === false);
    }
    const stCell = document.querySelector('#grdInputTbody [data-status-cell="' + studentId + '"]');
    if (stCell) {
      stCell.innerHTML = pr.tuntas === true
        ? '<span class="grd-chip grd-chip--emerald">' + pr.p + ' &bull; Tuntas</span>'
        : (pr.tuntas === false
            ? '<span class="grd-chip grd-chip--amber">' + pr.p + ' &bull; Belum Tuntas</span>'
            : '<span class="grd-chip grd-chip--slate">Kosong</span>');
    }
    renderInputMasteryStrip();
    updateSaveButtonLabels();
  }

  function notifyGradeFeedback(type, title, message) {
    if (typeof window.showToast === 'function') {
      window.showToast(type, title, message);
    } else {
      alert(message || title);
    }
  }

  function executeSaveBatchGrades(payload, opts) {
    const o = opts || {};
    const btn = document.getElementById('grdSaveBatchBtn');
    const mobBtn = document.getElementById('grdMobSaveBtn');
    if (btn) btn.disabled = true;
    if (mobBtn) mobBtn.disabled = true;
    if (o.fromReasonModal && typeof window.showModalProcessing === 'function') {
      window.showModalProcessing('grdEditReasonModal', 'Menyimpan Perubahan Nilai...', 'Mencatat ke Riwayat Audit Permanen');
    }

    simataClient
      .withSuccessHandler(function (res) {
        if (btn) btn.disabled = false;
        if (mobBtn) mobBtn.disabled = false;
        if (o.fromReasonModal) {
          if (typeof window.hideModalProcessing === 'function') window.hideModalProcessing('grdEditReasonModal');
          window.closeGradeEditReasonModal();
        }
        state.dirty = false;
        state.lastChangeSource = 'MANUAL';
        const auditCnt = res && res.data ? Number(res.data.audit_logged_count || 0) : 0;
        const toastTitle = auditCnt > 0 ? 'Nilai & Audit Tersimpan' : 'Nilai Berhasil Disimpan';
        notifyGradeFeedback('success', toastTitle, (res && res.message) || 'Nilai kelas berhasil disimpan.');
        loadGradesOverview({ stayOnScreen: true });
        if (typeof window.refreshSimataNotifications === 'function') {
          window.refreshSimataNotifications({ silent: true });
        }
      })
      .withFailureHandler(function (err) {
        if (btn) btn.disabled = false;
        if (mobBtn) mobBtn.disabled = false;
        if (o.fromReasonModal && typeof window.hideModalProcessing === 'function') {
          window.hideModalProcessing('grdEditReasonModal');
        }
        notifyGradeFeedback('error', 'Gagal Menyimpan Nilai', (err && err.message) ? err.message : String(err));
      })
      .saveBatchGrades(payload);
  }

  function openGradeEditReasonModal(batchCtx) {
    state.pendingAuditBatch = batchCtx;
    const modal = document.getElementById('grdEditReasonModal');
    const alertBox = document.getElementById('grdEditReasonAlertBox');
    const alertTxt = document.getElementById('grdEditReasonAlertText');
    const diffHead = document.getElementById('grdEditReasonDiffHeading');
    const diffList = document.getElementById('grdEditReasonDiffList');
    const reasonTa = document.getElementById('grdEditReasonText');
    const errEl = document.getElementById('grdEditReasonError');

    const count = batchCtx.diffs.length;
    if (alertBox) {
      alertBox.classList.toggle('is-post-publish', Boolean(batchCtx.isPostPublish));
    }
    if (alertTxt) {
      if (batchCtx.isPostPublish) {
        alertTxt.innerHTML = '<strong>Perhatian — Nilai Sudah Dibagikan ke Wali Murid!</strong> Anda akan mengubah <strong>' + count + '</strong> nilai yang sudah dipublikasikan pada mapel <strong>' + esc(batchCtx.subjectName) + '</strong> (' + esc(batchCtx.className) + '). Perubahan ini akan mengirim notifikasi prioritas dan dicatat permanen.';
      } else {
        alertTxt.innerHTML = 'Anda akan mengubah <strong>' + count + '</strong> nilai yang sudah tersimpan sebelumnya pada mapel <strong>' + esc(batchCtx.subjectName) + '</strong> (' + esc(batchCtx.className) + '). Perubahan ini akan dicatat permanen di Riwayat Audit.';
      }
    }
    if (diffHead) {
      diffHead.textContent = 'Rincian Nilai yang Diubah (' + count + ' Siswa)';
    }
    if (diffList) {
      diffList.innerHTML = batchCtx.diffs.map(function (d) {
        const isClear = d.newScore === null;
        const delta = !isClear ? Math.round((d.newScore - d.oldScore) * 100) / 100 : null;
        const cls = isClear ? 'is-clear' : (delta > 0 ? 'is-up' : 'is-down');
        const newLabel = isClear ? 'Dihapus' : fmtScore(d.newScore, 2);
        const deltaStr = isClear ? '' : (' (' + (delta > 0 ? '+' : '') + fmtScore(delta, 2) + ')');
        return '<div class="grd-audit-diff-row">' +
          '<span class="grd-audit-diff-student" title="' + esc(d.studentName) + '">' + esc(d.studentName) + '</span>' +
          '<span class="grd-audit-diff-pill">' +
            '<span class="grd-audit-diff-old">' + esc(fmtScore(d.oldScore, 2)) + '</span>' +
            '<span class="grd-audit-diff-arrow">&rarr;</span>' +
            '<span class="grd-audit-diff-new ' + cls + '">' + esc(newLabel + deltaStr) + '</span>' +
          '</span>' +
        '</div>';
      }).join('');
    }

    // Reset chips to default first option (Remedial)
    const chips = document.querySelectorAll('#grdEditReasonChips .grd-audit-reason-chip');
    chips.forEach(function (c, idx) {
      c.classList.toggle('is-active', idx === 0);
    });
    if (reasonTa) {
      reasonTa.value = 'Perbaikan nilai setelah remedial siswa';
    }
    if (errEl) errEl.style.display = 'none';
    if (modal) modal.style.display = 'flex';
    if (reasonTa) {
      setTimeout(function () { reasonTa.focus(); reasonTa.select(); }, 60);
    }
  }

  window.closeGradeEditReasonModal = function () {
    const modal = document.getElementById('grdEditReasonModal');
    if (modal) modal.style.display = 'none';
    state.pendingAuditBatch = null;
  };

  window.confirmGradeEditWithReason = function () {
    if (!state.pendingAuditBatch) return;
    const reasonTa = document.getElementById('grdEditReasonText');
    const errEl = document.getElementById('grdEditReasonError');
    const reasonVal = String(reasonTa ? reasonTa.value : '').trim();
    if (reasonVal.length < 3) {
      if (errEl) errEl.style.display = 'block';
      if (reasonTa) reasonTa.focus();
      return;
    }
    if (errEl) errEl.style.display = 'none';
    const activeChip = document.querySelector('#grdEditReasonChips .grd-audit-reason-chip.is-active');
    const category = activeChip ? (activeChip.getAttribute('data-reason-cat') || 'LAINNYA') : 'LAINNYA';

    const payload = Object.assign({}, state.pendingAuditBatch.payload, {
      change_category: category,
      change_reason: reasonVal,
      source: state.lastChangeSource || (isMobileViewport() ? 'MOBILE_SHEET' : 'MANUAL')
    });
    executeSaveBatchGrades(payload, { fromReasonModal: true });
  };

  function saveCurrentSubjectBatch() {
    if (!state.overview || !state.classId || !state.subjectCode) return;
    const isAdmin = Boolean(state.overview.viewer && state.overview.viewer.is_admin);
    const subjCheck = (state.overview.subjects || []).find(function (s) { return s.subject_code === state.subjectCode; });
    if (state.overview.is_year_archived) {
      notifyGradeFeedback('warning', 'Mode Arsip Terkunci', 'Tahun ajaran ini dalam mode Arsip Terkunci.');
      return;
    }
    if (!isAdmin && !(subjCheck && subjCheck.can_edit)) {
      notifyGradeFeedback('warning', 'Mode Hanya Baca', 'Anda hanya dapat menyimpan nilai pada mata pelajaran sesuai jadwal mengajar Anda.');
      return;
    }
    const rows = state.overview.matrix || [];
    const kkmVal = parseInputScore(document.getElementById('grdInputKkm') ? document.getElementById('grdInputKkm').value : state.kkmDraft);
    if (kkmVal === null || Number.isNaN(kkmVal)) {
      notifyGradeFeedback('warning', 'KKM Tidak Valid', 'Angka KKM harus bernilai antara 0 sampai 100.');
      return;
    }

    const entries = [];
    const modifiedDiffs = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const d = state.draftScores[r.student_id] || { scoreStr: '', remarks: '' };
      const trimmed = String(d.scoreStr || '').trim();
      const prevCell = r.scores && r.scores[state.subjectCode];
      const prevScore = prevCell && prevCell.score !== null && prevCell.score !== undefined ? Number(prevCell.score) : null;

      if (trimmed !== '') {
        const parsed = parseInputScore(trimmed);
        if (Number.isNaN(parsed)) {
          notifyGradeFeedback('error', 'Format Nilai Tidak Valid', 'Nilai untuk ' + r.name + ' ("' + trimmed + '") tidak valid. Masukkan angka 0 s.d. 100.');
          const badInput = document.querySelector('#grdInputTbody input[data-score-for="' + r.student_id + '"]');
          if (badInput) badInput.focus();
          return;
        }
        entries.push({ student_id: r.student_id, score: parsed, remarks: d.remarks || '' });
        if (prevScore !== null && Math.abs(prevScore - parsed) > 0.0001) {
          modifiedDiffs.push({
            studentId: r.student_id,
            studentName: r.name || r.student_id,
            oldScore: prevScore,
            newScore: parsed
          });
        }
      } else {
        entries.push({ student_id: r.student_id, score: null, remarks: '' });
        if (prevScore !== null) {
          modifiedDiffs.push({
            studentId: r.student_id,
            studentName: r.name || r.student_id,
            oldScore: prevScore,
            newScore: null
          });
        }
      }
    }

    const subjObj = (state.overview.subjects || []).find(function (s) { return s.subject_code === state.subjectCode; });
    const subjName = subjObj ? subjObj.subject_name : state.subjectCode;
    const clsName = state.overview.selected_class ? state.overview.selected_class.class_name : state.classId;
    const periodLabel = state.overview.selected_period ? state.overview.selected_period.short_label : state.periodCode;
    const isPostPublish = Boolean(state.overview.selected_period && state.overview.selected_period.is_published);

    const payload = {
      academic_year_id: state.academicYearId,
      class_id: state.classId,
      assessment_type: state.periodCode,
      subject_code: state.subjectCode,
      subject_name: subjName,
      kkm: kkmVal,
      source: state.lastChangeSource || (isMobileViewport() ? 'MOBILE_SHEET' : 'MANUAL'),
      entries: entries
    };

    // Skema A: First-time input (empty -> number) saves immediately without popup;
    // modifying or clearing existing saved scores requires confirmation + mandatory reason!
    if (modifiedDiffs.length > 0) {
      openGradeEditReasonModal({
        payload: payload,
        diffs: modifiedDiffs,
        subjectName: subjName,
        className: clsName,
        periodLabel: periodLabel,
        isPostPublish: isPostPublish
      });
      return;
    }

    executeSaveBatchGrades(payload, { fromReasonModal: false });
  }

  function formatAuditWibDateTime(iso) {
    if (!iso) return { date: '-', time: '' };
    try {
      const dt = new Date(iso);
      if (Number.isNaN(dt.getTime())) return { date: String(iso).slice(0, 10), time: '' };
      const dateStr = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(dt);
      const timeStr = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(dt) + ' WIB';
      return { date: dateStr, time: timeStr };
    } catch (_) {
      return { date: String(iso).slice(0, 10), time: '' };
    }
  }

  function formatAuditCategoryLabel(cat) {
    const map = {
      REMEDIAL: 'Remedial',
      SALAH_KETIK: 'Salah Ketik',
      UJIAN_SUSULAN: 'Ujian Susulan',
      RAPAT_GURU: 'Rapat Dewan Guru',
      LAINNYA: 'Lainnya'
    };
    return map[String(cat || '').toUpperCase()] || cat || 'Lainnya';
  }

  function syncAuditFilterDropdowns() {
    const ov = state.overview;
    if (!ov) return;
    const clsSel = document.getElementById('grdAuditClassFilter');
    if (clsSel) {
      const prev = state.auditFilters.class_id || 'ALL';
      clsSel.innerHTML = '<option value="ALL">Semua Kelas</option>' + (ov.classes || []).map(function (c) {
        return '<option value="' + esc(c.class_id) + '"' + (c.class_id === prev ? ' selected' : '') + '>' + esc(c.class_name) + '</option>';
      }).join('');
    }
    const subjSel = document.getElementById('grdAuditSubjectFilter');
    if (subjSel) {
      const prev = state.auditFilters.subject_code || 'ALL';
      subjSel.innerHTML = '<option value="ALL">Semua Mapel</option>' + (ov.subjects || []).map(function (s) {
        return '<option value="' + esc(s.subject_code) + '"' + (s.subject_code === prev ? ' selected' : '') + '>' + esc(s.subject_name) + '</option>';
      }).join('');
    }
    const perSel = document.getElementById('grdAuditPeriodFilter');
    if (perSel) perSel.value = state.auditFilters.assessment_type || 'ALL';
    const roleSel = document.getElementById('grdAuditRoleFilter');
    if (roleSel) roleSel.value = state.auditFilters.actor_role || 'ALL';
    const searchEl = document.getElementById('grdAuditSearchInput');
    if (searchEl && searchEl.value !== (state.auditFilters.search || '')) {
      searchEl.value = state.auditFilters.search || '';
    }
  }

  function renderAuditPanel() {
    const logs = Array.isArray(state.auditLogs) ? state.auditLogs : [];
    const sum = state.auditSummary || {};

    const kpiHost = document.getElementById('grdAuditKpiHost');
    if (kpiHost) {
      kpiHost.innerHTML =
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--emerald" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Total Perubahan</div>' +
            '<div class="grd-kpi-value">' + Number(sum.total_changes || 0) + '</div>' +
            '<div class="grd-kpi-sub">Tercatat permanen</div>' +
          '</div>' +
        '</div>' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--amber" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Pasca-Publikasi</div>' +
            '<div class="grd-kpi-value">' + Number(sum.post_publish_count || 0) + '</div>' +
            '<div class="grd-kpi-sub">Setelah dibagikan wali</div>' +
          '</div>' +
        '</div>' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--sky" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Siswa Terdampak</div>' +
            '<div class="grd-kpi-value">' + Number(sum.unique_students || 0) + ' Siswa</div>' +
            '<div class="grd-kpi-sub">Sesuai filter aktif</div>' +
          '</div>' +
        '</div>' +
        '<div class="grd-kpi-card">' +
          '<div class="grd-kpi-icon grd-kpi-icon--teal" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>' +
          '</div>' +
          '<div class="grd-kpi-body">' +
            '<div class="grd-kpi-label">Akun Pengubah</div>' +
            '<div class="grd-kpi-value">' + Number(sum.unique_actors || 0) + ' Akun</div>' +
            '<div class="grd-kpi-sub">Guru &amp; Admin</div>' +
          '</div>' +
        '</div>';
    }

    const tbody = document.getElementById('grdAuditTbody');
    const mobList = document.getElementById('grdAuditMobileList');
    const countNote = document.getElementById('grdAuditCountNote');
    if (countNote) {
      countNote.textContent = 'Menampilkan ' + logs.length + ' dari ' + Number(sum.total_changes || logs.length) + ' catatan perubahan';
    }

    if (logs.length === 0) {
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:34px 16px;color:#64748b;">Belum ada riwayat perubahan nilai yang sesuai filter.</td></tr>';
      }
      if (mobList) {
        mobList.innerHTML = '<div style="text-align:center;padding:28px 14px;color:#64748b;font-size:13px;">Belum ada riwayat perubahan nilai yang sesuai filter.</div>';
      }
      return;
    }

    if (tbody) {
      tbody.innerHTML = logs.map(function (log) {
        const dt = formatAuditWibDateTime(log.created_at);
        const isAdminActor = String(log.actor_role || '').toUpperCase() === 'ADMIN';
        const isClear = log.action_type === 'CLEAR' || log.new_score === null;
        const delta = !isClear && log.old_score !== null ? Math.round((Number(log.new_score) - Number(log.old_score)) * 100) / 100 : null;
        const diffCls = isClear ? 'is-clear' : (delta > 0 ? 'is-up' : 'is-down');
        const newStr = isClear ? 'Dihapus' : fmtScore(log.new_score, 2);
        const deltaHtml = isClear
          ? '<div class="grd-audit-delta-tag is-clear">Nilai dihapus</div>'
          : (delta !== null ? '<div class="grd-audit-delta-tag ' + diffCls + '">' + (delta > 0 ? '+' : '') + fmtScore(delta, 2) + ' poin</div>' : '');
        const postPubHtml = log.is_post_publish
          ? '<div><span class="grd-audit-postpub-badge">Pasca-Publikasi</span></div>'
          : '';

        return '<tr>' +
          '<td><div class="grd-audit-time-main">' + esc(dt.date) + '</div><div class="grd-audit-time-sub">' + esc(dt.time) + '</div></td>' +
          '<td><div class="grd-audit-actor-name">' + esc(log.actor_name || '-') + '</div><span class="grd-audit-role-pill ' + (isAdminActor ? 'is-admin' : 'is-guru') + '">' + (isAdminActor ? 'Admin' : 'Guru') + '</span></td>' +
          '<td><div style="font-weight:700;color:#0f172a;">' + esc(log.student_name || log.student_id) + '</div><div style="font-size:11.5px;color:#64748b;">' + esc(log.class_name || log.class_id) + (log.student_nis ? ' &bull; NIS ' + esc(log.student_nis) : '') + '</div></td>' +
          '<td><div style="font-weight:600;color:#0f172a;">' + esc(log.subject_name) + '</div><div style="font-size:11.5px;color:#64748b;">' + esc(log.period_label || log.assessment_type) + '</div>' + postPubHtml + '</td>' +
          '<td><span class="grd-audit-diff-pill"><span class="grd-audit-diff-old">' + esc(fmtScore(log.old_score, 2)) + '</span><span class="grd-audit-diff-arrow">&rarr;</span><span class="grd-audit-diff-new ' + diffCls + '">' + esc(newStr) + '</span></span>' + deltaHtml + '</td>' +
          '<td><span class="grd-audit-cat-chip">' + esc(formatAuditCategoryLabel(log.change_category)) + '</span><div class="grd-audit-reason-body">' + esc(log.change_reason || '-') + '</div></td>' +
        '</tr>';
      }).join('');
    }

    if (mobList) {
      mobList.innerHTML = logs.map(function (log) {
        const dt = formatAuditWibDateTime(log.created_at);
        const isAdminActor = String(log.actor_role || '').toUpperCase() === 'ADMIN';
        const isClear = log.action_type === 'CLEAR' || log.new_score === null;
        const delta = !isClear && log.old_score !== null ? Math.round((Number(log.new_score) - Number(log.old_score)) * 100) / 100 : null;
        const diffCls = isClear ? 'is-clear' : (delta > 0 ? 'is-up' : 'is-down');
        const newStr = isClear ? 'Dihapus' : fmtScore(log.new_score, 2);
        return '<div class="grd-audit-mob-card' + (log.is_post_publish ? ' is-post-publish' : '') + '">' +
          '<div class="grd-audit-mob-top">' +
            '<div style="min-width:0;">' +
              '<div style="font-weight:700;color:#0f172a;font-size:13.5px;">' + esc(log.student_name || log.student_id) + '</div>' +
              '<div style="font-size:11.5px;color:#64748b;margin-top:2px;">' + esc(log.subject_name) + ' &bull; ' + esc(log.class_name || log.class_id) + ' &bull; ' + esc(log.period_label || log.assessment_type) + '</div>' +
            '</div>' +
            '<span class="grd-audit-diff-pill"><span class="grd-audit-diff-old">' + esc(fmtScore(log.old_score, 2)) + '</span><span class="grd-audit-diff-arrow">&rarr;</span><span class="grd-audit-diff-new ' + diffCls + '">' + esc(newStr) + '</span></span>' +
          '</div>' +
          '<div class="grd-audit-mob-reason">' +
            '<span class="grd-audit-cat-chip" style="margin-right:6px;">' + esc(formatAuditCategoryLabel(log.change_category)) + '</span>' +
            (log.is_post_publish ? '<span class="grd-audit-postpub-badge" style="margin-top:0;margin-right:6px;">Pasca-Publikasi</span>' : '') +
            '<span>' + esc(log.change_reason || '-') + '</span>' +
          '</div>' +
          '<div class="grd-audit-mob-meta">' +
            '<span>Oleh: <strong>' + esc(log.actor_name || '-') + '</strong> (' + (isAdminActor ? 'Admin' : 'Guru') + ')</span>' +
            '<span>' + esc(dt.date + ', ' + dt.time) + '</span>' +
          '</div>' +
        '</div>';
      }).join('');
    }
  }

  function openGradesAuditModal(prefilters) {
    if (prefilters && typeof prefilters === 'object') {
      if (prefilters.class_id) state.auditFilters.class_id = prefilters.class_id;
      if (prefilters.subject_code) state.auditFilters.subject_code = prefilters.subject_code;
      if (prefilters.assessment_type) state.auditFilters.assessment_type = prefilters.assessment_type;
    }
    const modal = document.getElementById('gradesAuditLogModal');
    if (modal) modal.style.display = 'flex';
    loadGradeAuditLogs();
  }

  window.closeGradesAuditModal = function () {
    const modal = document.getElementById('gradesAuditLogModal');
    if (modal) modal.style.display = 'none';
  };

  function loadGradeAuditLogs() {
    const seq = ++state.auditReqSeq;
    syncAuditFilterDropdowns();
    const tbody = document.getElementById('grdAuditTbody');
    if (tbody && state.auditLogs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:28px;color:#64748b;">Memuat riwayat perubahan nilai...</td></tr>';
    }
    simataClient
      .withSuccessHandler(function (res) {
        if (seq !== state.auditReqSeq) return;
        const d = (res && res.data) || {};
        state.auditLogs = Array.isArray(d.logs) ? d.logs : [];
        state.auditSummary = d.summary || { total_changes: 0, post_publish_count: 0, unique_students: 0, unique_actors: 0 };
        renderAuditPanel();
      })
      .withFailureHandler(function (err) {
        if (seq !== state.auditReqSeq) return;
        notifyGradeFeedback('error', 'Gagal Memuat Riwayat', (err && err.message) ? err.message : String(err));
      })
      .getGradeAuditLogs({
        academic_year_id: state.academicYearId || undefined,
        assessment_type: state.auditFilters.assessment_type,
        class_id: state.auditFilters.class_id,
        subject_code: state.auditFilters.subject_code,
        actor_role: state.auditFilters.actor_role,
        search: state.auditFilters.search,
        limit: 200
      });
  }

  function exportGradeAuditExcel() {
    const logs = Array.isArray(state.auditLogs) ? state.auditLogs : [];
    if (logs.length === 0) {
      notifyGradeFeedback('info', 'Data Kosong', 'Belum ada catatan riwayat perubahan nilai untuk diekspor.');
      return;
    }
    const headers = ['No', 'Waktu (WIB)', 'Pengubah', 'Peran', 'Kelas', 'NIS', 'Nama Siswa', 'Mata Pelajaran', 'Periode', 'Nilai Lama', 'Nilai Baru', 'Kategori', 'Alasan Perubahan', 'Status Publikasi'];
    const rows = logs.map(function (l, idx) {
      const dt = formatAuditWibDateTime(l.created_at);
      return [
        idx + 1,
        dt.date + ' ' + dt.time,
        l.actor_name || '-',
        String(l.actor_role || '').toUpperCase() === 'ADMIN' ? 'Admin' : 'Guru',
        l.class_name || l.class_id || '-',
        l.student_nis || '-',
        l.student_name || l.student_id,
        l.subject_name || l.subject_code,
        l.period_label || l.assessment_type,
        l.old_score !== null ? Number(l.old_score) : '-',
        l.new_score !== null ? Number(l.new_score) : 'Dihapus',
        formatAuditCategoryLabel(l.change_category),
        l.change_reason || '-',
        l.is_post_publish ? 'Pasca-Publikasi' : 'Draft Internal'
      ];
    });
    const yr = state.academicYearId || '2026/2027';
    simataClient.exportFormattedExcel({
      filename: 'Riwayat_Audit_Nilai_' + yr.replace('/', '-') + '.xlsx',
      sheet_name: 'Riwayat Audit Nilai',
      title: 'LAPORAN RIWAYAT AUDIT PERUBAHAN NILAI SISWA',
      subtitle: 'Tahun Ajaran ' + yr + ' \u2022 Arsip Permanen SIMATA',
      orientation: 'landscape',
      headers: headers,
      rows: rows
    }).then(function () {
      notifyGradeFeedback('success', 'Ekspor Berhasil', 'File Excel Riwayat Perubahan Nilai berhasil diunduh.');
    }).catch(function (err) {
      notifyGradeFeedback('error', 'Gagal Ekspor Excel', (err && err.message) ? err.message : String(err));
    });
  }

  function printGradeAuditReport() {
    const logs = Array.isArray(state.auditLogs) ? state.auditLogs : [];
    if (logs.length === 0) {
      notifyGradeFeedback('info', 'Data Kosong', 'Belum ada catatan riwayat perubahan nilai untuk dicetak.');
      return;
    }
    const yr = state.academicYearId || '2026/2027';
    const principalName = (state.overview && state.overview.portal_settings && state.overview.portal_settings.principal_name) || 'Moch. Iqnaul Badril Falah, S.Ag';
    const rowsHtml = logs.map(function (l, idx) {
      const dt = formatAuditWibDateTime(l.created_at);
      const newStr = (l.action_type === 'CLEAR' || l.new_score === null) ? 'Dihapus' : fmtScore(l.new_score, 2);
      return '<tr>' +
        '<td style="text-align:center;">' + (idx + 1) + '</td>' +
        '<td>' + esc(dt.date) + '<br><small>' + esc(dt.time) + '</small></td>' +
        '<td><strong>' + esc(l.actor_name || '-') + '</strong><br><small>' + (String(l.actor_role || '').toUpperCase() === 'ADMIN' ? 'Admin' : 'Guru') + '</small></td>' +
        '<td><strong>' + esc(l.student_name || l.student_id) + '</strong><br><small>' + esc(l.class_name || l.class_id) + '</small></td>' +
        '<td>' + esc(l.subject_name) + '<br><small>' + esc(l.period_label || l.assessment_type) + (l.is_post_publish ? ' \u2022 Pasca-Publikasi' : '') + '</small></td>' +
        '<td style="text-align:center;font-weight:700;">' + esc(fmtScore(l.old_score, 2)) + ' &rarr; ' + esc(newStr) + '</td>' +
        '<td><strong>' + esc(formatAuditCategoryLabel(l.change_category)) + '</strong>: ' + esc(l.change_reason || '-') + '</td>' +
      '</tr>';
    }).join('');

    const bodyHtml =
      '<div style="text-align:center;margin:10px 0 14px;">' +
        '<div style="font-size:14px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">LAPORAN RIWAYAT AUDIT PERUBAHAN NILAI SISWA</div>' +
        '<div style="font-size:11.5px;color:#334155;margin-top:3px;">Tahun Ajaran ' + esc(yr) + ' &bull; Total ' + logs.length + ' Catatan Perubahan Permanen</div>' +
      '</div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:10.5px;">' +
        '<thead><tr style="background:#f1f5f9;">' +
          '<th style="border:1px solid #334155;padding:6px;width:28px;">No</th>' +
          '<th style="border:1px solid #334155;padding:6px;width:95px;">Waktu (WIB)</th>' +
          '<th style="border:1px solid #334155;padding:6px;width:115px;">Pengubah</th>' +
          '<th style="border:1px solid #334155;padding:6px;width:130px;">Siswa &amp; Kelas</th>' +
          '<th style="border:1px solid #334155;padding:6px;width:125px;">Mapel &amp; Periode</th>' +
          '<th style="border:1px solid #334155;padding:6px;width:90px;">Perubahan</th>' +
          '<th style="border:1px solid #334155;padding:6px;">Alasan Perubahan</th>' +
        '</tr></thead>' +
        '<tbody>' + rowsHtml.replace(/<td/g, '<td style="border:1px solid #64748b;padding:5px 6px;vertical-align:top;"') + '</tbody>' +
      '</table>';

    if (window.SimataPrint && typeof window.SimataPrint.openPrintWindow === 'function') {
      window.SimataPrint.openPrintWindow({
        title: 'Riwayat Audit Perubahan Nilai - ' + yr,
        orientation: 'landscape',
        bodyHtml: bodyHtml,
        signature: {
          rightRole: 'Kepala Madrasah',
          rightName: principalName,
          useQrTte: true
        }
      });
    } else {
      window.print();
    }
  }

  function shortChartSubjectLabel(s) {
    const code = String(s.subject_code || '').toUpperCase();
    const map = {
      QH: 'QH', AA: 'AA', FQ: 'Fiqih', SKI: 'SKI', PPKN: 'PPKn',
      'B.INDO': 'B.Indo', 'B.ARAB': 'B.Arab', MTK: 'MTK', 'B.JAWA': 'B.Jawa',
      'B.ING': 'B.Ing', SBK: 'SBK', PJOK: 'PJOK', PKWU: 'PKWU',
      GEO: 'Geo', EKO: 'Eko', SOSI: 'Sosi', SEJ: 'Sej', SEJARAH: 'Sej', IPA: 'IPA',
      BIO: 'Bio', INF: 'Info', TFS: 'Tafsir', TAFSIR: 'Tafsir',
      NHW: 'Nahwu', NAHWU: 'Nahwu', SHF: 'Shorof', SHOROF: 'Shorof'
    };
    return map[code] || code || String(s.subject_name || '').slice(0, 7);
  }

  function renderLegerPanel() {
    const ov = state.overview;
    if (!ov) return;

    const classSel = document.getElementById('grdLegerClassSelect');
    if (classSel) {
      classSel.innerHTML = (ov.classes || []).map(function (c) {
        const sel = c.class_id === state.classId ? ' selected' : '';
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name + ' \u2014 Wali: ' + (c.homeroom_teacher_name || '-')) + '</option>';
      }).join('');
    }

    const rankBtn = document.getElementById('grdToggleRankingBtn');
    if (rankBtn) {
      rankBtn.className = 'grd-pub-toggle';
      rankBtn.setAttribute('aria-pressed', state.showRanking ? 'true' : 'false');
      rankBtn.innerHTML =
        '<span class="grd-pub-toggle-label">Tampilkan Peringkat</span>' +
        '<span class="grd-switch-track" aria-hidden="true"><span class="grd-switch-thumb"></span></span>';
    }

    const sum = ov.class_summary || {};
    const subjects = ov.subjects || [];
    const matrix = ov.matrix || [];
    const clsName = ov.selected_class ? ov.selected_class.class_name : 'Kelas';
    const periodObj = ov.selected_period || {};

    const tblTitleEl = document.getElementById('grdLegerTableTitle');
    if (tblTitleEl) tblTitleEl.textContent = 'Rekap Nilai ' + clsName;
    const fullModeBtn = document.getElementById('grdLegerFullModeBtn');
    if (fullModeBtn) fullModeBtn.textContent = 'Semua Mapel (' + subjects.length + ')';
    document.querySelectorAll('[data-leger-view]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-leger-view') === state.legerViewMode);
    });

    const rankedAll = matrix.slice()
      .filter(function (r) { return r.total_score > 0; })
      .sort(function (a, b) { return b.total_score - a.total_score; });
    const top1 = rankedAll[0] || null;

    // ROW 2: 4 SLEEK KPI SUMMARY CARDS
    const kpiHost = document.getElementById('grdLegerKpiHost');
    if (kpiHost) {
      const doneAll = sum.total_subjects > 0 && sum.completed_subjects >= sum.total_subjects;
      const doneSub = doneAll
        ? esc(periodObj.short_label || 'Periode') + ' lengkap \u2713'
        : (sum.completed_subjects > 0 ? (sum.completed_subjects + ' mapel selesai') : 'Belum ada mapel selesai');
      kpiHost.innerHTML =
        '<div class="grd-kpi-grid">' +
          '<div class="grd-kpi-card">' +
            '<div class="grd-kpi-icon grd-kpi-icon--sky" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' +
            '</div>' +
            '<div class="grd-kpi-body">' +
              '<div class="grd-kpi-label">Jumlah Siswa</div>' +
              '<div class="grd-kpi-value">' + (sum.student_count || 0) + ' Siswa</div>' +
              '<div class="grd-kpi-sub">' + esc(clsName) + ' aktif</div>' +
            '</div>' +
          '</div>' +
          '<div class="grd-kpi-card">' +
            '<div class="grd-kpi-icon grd-kpi-icon--emerald" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="8" y1="16" x2="8" y2="11"/><line x1="12" y1="16" x2="12" y2="8"/><line x1="16" y1="16" x2="16" y2="13"/></svg>' +
            '</div>' +
            '<div class="grd-kpi-body">' +
              '<div class="grd-kpi-label">Rata-rata Kelas</div>' +
              '<div class="grd-kpi-value">' + (sum.any_scores ? fmtScore(sum.class_average, 1) : '-') + '</div>' +
              '<div class="grd-kpi-sub">Seluruh ' + (sum.total_subjects || 0) + ' mapel</div>' +
            '</div>' +
          '</div>' +
          '<div class="grd-kpi-card">' +
            '<div class="grd-kpi-icon grd-kpi-icon--amber" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>' +
            '</div>' +
            '<div class="grd-kpi-body">' +
              '<div class="grd-kpi-label">Nilai Tertinggi</div>' +
              '<div class="grd-kpi-value">' + (sum.any_scores ? fmtScore(sum.highest_average, 1) : '-') + '</div>' +
              '<div class="grd-kpi-sub" title="' + esc(top1 ? top1.name : '-') + '">' + esc(top1 && state.showRanking ? top1.name : (sum.any_scores ? 'Rata-rata tertinggi' : 'Belum ada nilai')) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="grd-kpi-card">' +
            '<div class="grd-kpi-icon grd-kpi-icon--teal" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="9 12 11 14 15 10"/></svg>' +
            '</div>' +
            '<div class="grd-kpi-body">' +
              '<div class="grd-kpi-label">Kelengkapan Nilai</div>' +
              '<div class="grd-kpi-value">' + (sum.completed_subjects || 0) + ' / ' + (sum.total_subjects || 0) + ' Mapel</div>' +
              '<div class="grd-kpi-sub">' + doneSub + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    // ROW 3: 2-COLUMN ANALYTICS (3 NILAI TERTINGGI + VERTICAL BAR CHART WITH KKM LINE)
    const analyticsHost = document.getElementById('grdLegerAnalyticsHost');
    if (analyticsHost) {
      const top3 = rankedAll.slice(0, 3);
      let podiumBodyHtml = '';
      if (!state.showRanking) {
        podiumBodyHtml = '<div style="padding:26px 12px;text-align:center;color:#64748b;font-size:12.5px;">Peringkat sedang disembunyikan. Aktifkan saklar <strong>Tampilkan Peringkat</strong> di atas untuk melihat 3 nilai tertinggi.</div>';
      } else if (top3.length === 0) {
        podiumBodyHtml = '<div style="padding:26px 12px;text-align:center;color:#64748b;font-size:12.5px;">Belum ada nilai yang masuk pada periode ini.</div>';
      } else {
        podiumBodyHtml = '<div class="grd-podium-list">' + top3.map(function (t, i) {
          const rankNo = i + 1;
          return '<button type="button" class="grd-podium-item" data-open-khs="' + esc(t.student_id) + '" title="Klik untuk melihat Rapor ' + esc(t.name) + '">' +
            '<div class="grd-podium-left">' +
              '<span class="grd-podium-medal grd-podium-medal--' + rankNo + '">#' + rankNo + '</span>' +
              '<span class="grd-podium-name">' + esc(t.name) + '</span>' +
            '</div>' +
            '<div class="grd-podium-score">' +
              '<div class="grd-podium-avg">' + fmtScore(t.average_score, 1) + '</div>' +
              '<div class="grd-podium-total">Total ' + fmtScore(t.total_score, 1) + '</div>' +
            '</div>' +
          '</button>';
        }).join('') + '</div>';
      }

      const scoredSubjects = subjects.map(function (s) {
        return {
          code: s.subject_code,
          name: s.subject_name,
          shortLabel: shortChartSubjectLabel(s),
          avg: (s.avg_score !== null && s.avg_score !== undefined) ? Number(s.avg_score) : 0,
          hasScore: s.avg_score !== null && s.avg_score !== undefined,
          kkm: Number(s.kkm || 75)
        };
      });

      let chartSubjects = scoredSubjects.slice();
      if (state.legerChartFilter === 'top') {
        chartSubjects.sort(function (a, b) { return b.avg - a.avg; });
        chartSubjects = chartSubjects.slice(0, 10);
      } else if (state.legerChartFilter === 'low') {
        chartSubjects.sort(function (a, b) { return a.avg - b.avg; });
        chartSubjects = chartSubjects.slice(0, 10);
      }

      const defaultKkmRef = 75;
      // .grd-vchart-plot has height 176px with 26px top & 26px bottom padding => 124px usable bar height
      const kkmBottomPx = Math.round(26 + (defaultKkmRef / 100) * 124);
      const barsHtml = chartSubjects.length > 0
        ? chartSubjects.map(function (item) {
            const pct = Math.min(100, Math.max(0, item.avg));
            const below = item.avg < item.kkm;
            const barPx = item.hasScore ? Math.max(4, Math.round((pct / 100) * 124)) : 3;
            const tip = item.name + ' \u2022 Rata-rata: ' + (item.hasScore ? fmtScore(item.avg, 1) : '-') + ' (KKM ' + fmtScore(item.kkm, 0) + ')';
            return '<div class="grd-vchart-col" title="' + esc(tip) + '">' +
              '<span class="grd-vchart-val">' + (item.hasScore ? fmtScore(Math.round(item.avg), 0) : '-') + '</span>' +
              '<div class="grd-vchart-bar' + (below ? ' is-below' : '') + '" style="height:' + barPx + 'px;"></div>' +
              '<span class="grd-vchart-label">' + esc(item.shortLabel) + '</span>' +
            '</div>';
          }).join('')
        : '<div style="width:100%;text-align:center;color:#64748b;font-size:12.5px;padding-bottom:46px;">Belum ada data mata pelajaran.</div>';

      const f = state.legerChartFilter;
      analyticsHost.innerHTML =
        '<div class="grd-card grd-podium-card">' +
          '<div class="grd-card-head-row">' +
            '<h4 class="grd-card-heading">3 Nilai Tertinggi</h4>' +
          '</div>' +
          podiumBodyHtml +
        '</div>' +
        '<div class="grd-card grd-vchart-card">' +
          '<div class="grd-card-head-row">' +
            '<h4 class="grd-card-heading">Grafik Rata-rata per Mata Pelajaran</h4>' +
            '<div class="grd-chart-controls">' +
              '<div class="grd-chart-pills" role="group" aria-label="Filter grafik mata pelajaran">' +
                '<button type="button" class="grd-chart-pill' + (f === 'top' ? ' is-active' : '') + '" data-leger-chart-filter="top">Tertinggi</button>' +
                '<button type="button" class="grd-chart-pill' + (f === 'low' ? ' is-active' : '') + '" data-leger-chart-filter="low">Perlu Perhatian</button>' +
                '<button type="button" class="grd-chart-pill' + (f === 'all' ? ' is-active' : '') + '" data-leger-chart-filter="all">Semua</button>' +
              '</div>' +
              '<div class="grd-vchart-legend">' +
                '<span><i class="grd-vchart-legend-dot" style="background:#16a34a;"></i>&ge; 75</span>' +
                '<span><i class="grd-vchart-legend-dot" style="background:#f59e0b;"></i>&lt; 75</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="grd-vchart-scroll">' +
            '<div class="grd-vchart-plot">' +
              '<div class="grd-vchart-kkm-line" style="bottom:' + kkmBottomPx + 'px;"><span class="grd-vchart-kkm-tag">KKM 75</span></div>' +
              barsHtml +
            '</div>' +
          '</div>' +
        '</div>';
    }

    renderLegerTable();
    renderMobileRekapView();
  }

  function renderLegerTable() {
    const ov = state.overview;
    const tableEl = document.getElementById('grdLegerTable');
    if (!ov || !tableEl) return;

    const sum = ov.class_summary || {};
    const subjects = ov.subjects || [];
    const matrix = ov.matrix || [];
    const q = String(state.legerSearch || '').trim().toLowerCase();

    let rows = q
      ? matrix.filter(function (r) {
          return (String(r.name) + ' ' + String(r.nis) + ' ' + String(r.nisn)).toLowerCase().indexOf(q) !== -1;
        })
      : matrix.slice();

    if (state.legerViewMode === 'summary' && state.showRanking) {
      rows.sort(function (a, b) {
        const ra = a.rank || 9999;
        const rb = b.rank || 9999;
        if (ra !== rb) return ra - rb;
        return (a.row_no || 0) - (b.row_no || 0);
      });
    }

    const total = rows.length;
    const pageSize = state.legerPageSize || 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (state.legerPage > totalPages) state.legerPage = totalPages;
    if (state.legerPage < 1) state.legerPage = 1;
    const curPage = state.legerPage;

    const counterEl = document.getElementById('grdLegerCounter');
    if (counterEl) {
      if (total === 0) {
        counterEl.textContent = 'Menampilkan 0\u20130 dari 0 data';
      } else {
        const start = (curPage - 1) * pageSize + 1;
        const end = Math.min(curPage * pageSize, total);
        counterEl.textContent = 'Menampilkan ' + start + '\u2013' + end + ' dari ' + total + ' data';
      }
    }
    if (typeof window.renderPaginationControl === 'function') {
      window.renderPaginationControl('grdLegerPagination', curPage, totalPages, pageSize, 'goToGradesLegerPage');
    }

    const pageRows = rows.slice((curPage - 1) * pageSize, curPage * pageSize);

    if (state.legerViewMode === 'summary') {
      const rankTh = state.showRanking ? '<th scope="col" style="width:92px;">Peringkat</th>' : '<th scope="col" style="width:52px;">No</th>';
      const theadHtml =
        '<thead><tr>' +
          rankTh +
          '<th scope="col" style="text-align:left;">NIS</th>' +
          '<th scope="col" style="text-align:left;">Nama Siswa</th>' +
          '<th scope="col" style="width:160px;">Mapel Tuntas</th>' +
          '<th scope="col" style="width:120px;">Jumlah Nilai</th>' +
          '<th scope="col" class="grd-col-avg-mint" style="width:110px;">Rata-rata</th>' +
          '<th scope="col" style="width:130px;">Aksi</th>' +
        '</tr></thead>';

      const tbodyHtml = total === 0
        ? '<tbody><tr><td colspan="7" style="text-align:center;padding:28px;color:#64748b;">Tidak ada siswa yang cocok dengan pencarian.</td></tr></tbody>'
        : '<tbody>' + pageRows.map(function (r) {
            const totalSubj = subjects.length || 1;
            let tuntasCount = 0;
            subjects.forEach(function (s) {
              const c = r.scores && r.scores[s.subject_code];
              if (c && c.is_tuntas === true) tuntasCount++;
            });
            const pctTuntas = Math.round((tuntasCount / totalSubj) * 100);
            const warnBar = pctTuntas < 50 ? ' is-warn' : '';

            let firstColHtml = '<td style="color:#64748b;">' + r.row_no + '</td>';
            if (state.showRanking) {
              const rk = r.rank || '-';
              const rkCls = rk === 1 ? ' grd-rank-badge--top1' : (rk === 2 ? ' grd-rank-badge--top2' : (rk === 3 ? ' grd-rank-badge--top3' : ''));
              firstColHtml = '<td><span class="grd-rank-badge' + rkCls + '">' + (rk !== '-' ? '#' + rk : '-') + '</span></td>';
            }

            return '<tr>' +
              firstColHtml +
              '<td style="text-align:left;font-family:\'Roboto Mono\',monospace;font-size:12px;color:#475569;">' + esc(r.nis) + '</td>' +
              '<td style="text-align:left;font-weight:600;color:#0f172a;">' + esc(r.name) + '</td>' +
              '<td><div class="grd-tuntas-cell"><span class="grd-tuntas-txt">' + tuntasCount + '/' + subjects.length + '</span><div class="grd-mini-bar-track"><div class="grd-mini-bar-fill' + warnBar + '" style="width:' + pctTuntas + '%"></div></div></div></td>' +
              '<td style="font-weight:700;color:#0f172a;">' + fmtScore(r.total_score, 1) + '</td>' +
              '<td class="grd-col-avg-mint">' + fmtScore(r.average_score, 1) + '</td>' +
              '<td><button type="button" class="grd-btn grd-btn--secondary grd-rapor-link-btn" data-open-khs="' + esc(r.student_id) + '">Lihat Rapor &rarr;</button></td>' +
            '</tr>';
          }).join('') + '</tbody>';

      tableEl.innerHTML = theadHtml + tbodyHtml;
      return;
    }

    // FULL MATRIX MODE (All 21-23 Subjects + Sticky Left Name & Sticky Right Average)
    const rankHeadHtml = state.showRanking ? '<th scope="col">Peringkat</th>' : '';
    const theadHtml =
      '<thead><tr>' +
        '<th scope="col" class="grd-sticky-no">No</th>' +
        '<th scope="col" class="grd-sticky-name">Nama Siswa</th>' +
        subjects.map(function (s) {
          return '<th scope="col" title="' + esc(s.subject_name + ' (KKM ' + s.kkm + ')') + '">' + esc(s.subject_code) + '</th>';
        }).join('') +
        '<th scope="col">Jumlah</th>' +
        '<th scope="col" class="grd-col-avg-mint grd-sticky-right-avg">Rata-rata</th>' +
        rankHeadHtml +
        '<th scope="col">Rapor</th>' +
      '</tr></thead>';

    const colCount = subjects.length + (state.showRanking ? 6 : 5);
    const tbodyHtml = total === 0
      ? '<tbody><tr><td colspan="' + colCount + '" style="text-align:center;padding:28px;color:#64748b;">Tidak ada siswa yang cocok dengan pencarian.</td></tr></tbody>'
      : '<tbody>' + pageRows.map(function (r) {
          const subjCells = subjects.map(function (s) {
            const c = r.scores && r.scores[s.subject_code];
            if (!c || c.score === null || c.score === undefined) return '<td class="grd-cell-zero">-</td>';
            const cls = c.score === 0 ? 'grd-cell-zero' : (c.is_tuntas === false ? 'grd-cell-remedial' : '');
            return '<td class="' + cls + '">' + fmtScore(c.score, 2) + '</td>';
          }).join('');

          let rankCellHtml = '';
          if (state.showRanking) {
            const rk = r.rank || '-';
            const rkCls = rk === 1 ? ' grd-rank-badge--top1' : (rk === 2 ? ' grd-rank-badge--top2' : (rk === 3 ? ' grd-rank-badge--top3' : ''));
            rankCellHtml = '<td><span class="grd-rank-badge' + rkCls + '">' + (rk !== '-' ? '#' + rk : '-') + '</span></td>';
          }

          return '<tr>' +
            '<td class="grd-sticky-no">' + r.row_no + '</td>' +
            '<th scope="row" class="grd-sticky-name">' + esc(r.name) + '</th>' +
            subjCells +
            '<td style="font-weight:700;color:#0f172a;">' + fmtScore(r.total_score, 1) + '</td>' +
            '<td class="grd-col-avg-mint grd-sticky-right-avg">' + fmtScore(r.average_score, 1) + '</td>' +
            rankCellHtml +
            '<td><button type="button" class="grd-btn grd-btn--secondary grd-rapor-link-btn" data-open-khs="' + esc(r.student_id) + '">Rapor</button></td>' +
          '</tr>';
        }).join('') + '</tbody>';

    const tfootHtml =
      '<tfoot><tr>' +
        '<th scope="row" colspan="2" class="grd-sticky-avg-label">Rata-rata Kelas</th>' +
        subjects.map(function (s) {
          const v = ov.subject_averages ? ov.subject_averages[s.subject_code] : null;
          return '<td>' + (v !== null && v !== undefined ? fmtScore(v, 1) : '-') + '</td>';
        }).join('') +
        '<td>' + fmtScore(sum.class_total_average, 1) + '</td>' +
        '<td class="grd-col-avg-mint grd-sticky-right-avg">' + fmtScore(sum.class_average, 1) + '</td>' +
        (state.showRanking ? '<td></td>' : '') +
        '<td></td>' +
      '</tr></tfoot>';

    tableEl.innerHTML = theadHtml + tbodyHtml + tfootHtml;
  }

  function loadKhsForSelectedStudent() {
    const ov = state.overview;
    if (!ov) return;

    const classWrap = document.getElementById('grdKhsClassWrap');
    const classSel = document.getElementById('grdKhsClassSelect');
    const stSel = document.getElementById('grdKhsStudentSelect');
    const navBtns = document.getElementById('grdKhsNavBtns');
    const prevBtn = document.getElementById('grdKhsPrevStudentBtn');
    const nextBtn = document.getElementById('grdKhsNextStudentBtn');
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);

    if (classWrap) classWrap.style.display = isParent ? 'none' : '';
    if (classSel) {
      classSel.innerHTML = (ov.classes || []).map(function (c) {
        const sel = c.class_id === state.classId ? ' selected' : '';
        return '<option value="' + esc(c.class_id) + '"' + sel + '>' + esc(c.class_name) + '</option>';
      }).join('');
    }

    const matrix = ov.matrix || [];
    if (!state.selectedStudentId || !matrix.some(function (r) { return r.student_id === state.selectedStudentId; })) {
      state.selectedStudentId = matrix[0] ? matrix[0].student_id : '';
    }

    const curIdx = matrix.findIndex(function (r) { return r.student_id === state.selectedStudentId; });

    if (stSel) {
      stSel.innerHTML = matrix.map(function (r) {
        const sel = r.student_id === state.selectedStudentId ? ' selected' : '';
        return '<option value="' + esc(r.student_id) + '"' + sel + '>' + esc(r.name) + '</option>';
      }).join('');
    }

    if (navBtns) navBtns.style.display = matrix.length > 1 ? 'inline-flex' : 'none';
    if (prevBtn) prevBtn.disabled = curIdx <= 0;
    if (nextBtn) nextBtn.disabled = curIdx === -1 || curIdx >= matrix.length - 1;

    const previewBtn = document.getElementById('grdToggleParentPreviewBtn');
    if (previewBtn) {
      previewBtn.style.display = isParent ? 'none' : 'inline-flex';
      previewBtn.className = 'grd-btn grd-btn--compact ' + (state.parentPreviewMode ? 'grd-btn--soft' : 'grd-btn--secondary');
      previewBtn.innerHTML = '<span>' + (state.parentPreviewMode ? '\u2713 Tampilan Wali Aktif' : 'Lihat Tampilan Wali') + '</span>';
    }

    const rankKhsBtn = document.getElementById('grdKhsToggleRankingBtn');
    if (rankKhsBtn) {
      rankKhsBtn.style.display = isParent ? 'none' : 'inline-flex';
      rankKhsBtn.className = 'grd-pub-toggle';
      rankKhsBtn.setAttribute('aria-pressed', state.showRanking ? 'true' : 'false');
      rankKhsBtn.innerHTML =
        '<span class="grd-pub-toggle-label">Tampilkan Peringkat</span>' +
        '<span class="grd-switch-track" aria-hidden="true"><span class="grd-switch-thumb"></span></span>';
    }

    state.khsPage = 1;
    renderMobileRaporView();

    const bodyHost = document.getElementById('grdKhsBodyHost');
    if (!state.selectedStudentId) {
      if (bodyHost) {
        bodyHost.innerHTML = '<div class="grd-card" style="text-align:center;color:#64748b;padding:30px;">' +
          (ov.parent_unpublished_notice
            ? 'Nilai periode <strong>' + esc(ov.selected_period ? ov.selected_period.short_label : '') + '</strong> belum dibagikan oleh pihak madrasah.'
            : 'Belum ada data siswa pada kelas ini.') +
        '</div>';
      }
      return;
    }

    simataClient
      .withSuccessHandler(function (res) {
        if (!res || !res.success || !res.data) return;
        state.khsData = res.data;
        renderKhsContent();
      })
      .withFailureHandler(function (err) {
        if (bodyHost) {
          bodyHost.innerHTML = '<div class="grd-card" style="color:#dc2626;">Gagal memuat rapor siswa: ' + esc(err && err.message ? err.message : err) + '</div>';
        }
      })
      .getStudentKhs(state.selectedStudentId, {
        academic_year_id: state.academicYearId,
        assessment_type: state.periodCode
      });
  }

  function renderKhsContent() {
    const host = document.getElementById('grdKhsBodyHost');
    const khs = state.khsData;
    if (!host || !khs) return;

    const isParent = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_parent);
    const isArchived = Boolean(state.overview && state.overview.is_year_archived);
    const readOnlyParentView = isParent || state.parentPreviewMode || isArchived;

    const rankKhsBtn = document.getElementById('grdKhsToggleRankingBtn');
    if (rankKhsBtn && !isParent) {
      rankKhsBtn.setAttribute('aria-pressed', state.showRanking ? 'true' : 'false');
    }

    if ((isParent || state.parentPreviewMode) && !khs.selected_period.is_published) {
      host.innerHTML =
        '<div class="grd-card" style="text-align:center;padding:36px 20px;">' +
          '<span class="grd-chip grd-chip--amber" style="margin-bottom:10px;">Belum Dibagikan</span>' +
          '<h3 style="margin:6px 0;color:#0f172a;">Rapor ' + esc(khs.selected_period.short_label) + ' Masih Dalam Proses Rekap Guru</h3>' +
          '<p style="color:#64748b;font-size:13.5px;max-width:520px;margin:0 auto;">Pada tampilan Wali Murid, nilai hanya muncul setelah periode ini diaktifkan melalui tombol <strong>Bagikan ke Wali</strong>.</p>' +
        '</div>';
      return;
    }

    const st = khs.student;
    const row = khs.student_row || { scores: {}, total_score: 0, average_score: 0, rank: '-', attendance: {} };
    const initials = String(st.name || 'S').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0] || ''; }).join('').toUpperCase();
    const subjects = khs.subjects || [];

    let tuntasCount = 0;
    let belumCount = 0;
    subjects.forEach(function (s) {
      const c = row.scores && row.scores[s.subject_code];
      if (c && c.is_tuntas === true) tuntasCount++;
      else if (c && c.is_tuntas === false) belumCount++;
    });

    const pubPillHtml = khs.selected_period.is_published
      ? '<span class="grd-chip grd-chip--emerald">Dibagikan \u2713</span>'
      : '<span class="grd-chip grd-chip--amber">Belum Dibagikan</span>';

    const rankMetricHtml = (state.showRanking && row.rank)
      ? '<div class="grd-khs-metric">' +
          '<div class="grd-khs-metric-label">Peringkat</div>' +
          '<div class="grd-khs-metric-val"><span class="grd-rank-badge' +
            (row.rank === 1 ? ' grd-rank-badge--top1' : (row.rank === 2 ? ' grd-rank-badge--top2' : (row.rank === 3 ? ' grd-rank-badge--top3' : ''))) +
            '">#' + row.rank + ' / ' + khs.class_student_count + '</span></div>' +
        '</div>'
      : '';

    // Attendance donut ring + 3 clean tiles
    const att = row.attendance || {};
    const hadirPct = att.total_days > 0 ? Math.round(Number(att.hadir_pct || 0)) : 100;
    const rRing = 25;
    const circRing = 2 * Math.PI * rRing;
    const dashRing = (Math.min(100, Math.max(0, hadirPct)) / 100) * circRing;

    // 4-Period Trend Bar Chart (dedicated left KKM 75 gutter + uniform tracks)
    const trend = khs.trend || [];
    const trackH = 116;
    const kkmBottomPx = Math.round(26 + (75 / 100) * trackH);
    const trendBarsHtml = trend.map(function (t) {
      const val = t.average_score;
      const hasVal = val !== null && val !== undefined && t.filled_subjects > 0;
      const pct = hasVal ? Math.min(100, Math.max(0, Number(val))) : 0;
      const fillPx = hasVal ? Math.max(5, Math.round((pct / 100) * trackH)) : 0;
      const below = hasVal && Number(val) < 75;
      const valBottomPx = hasVal ? (fillPx + 4) : 6;
      const tip = t.short_label + (hasVal ? (' \u2022 Rata-rata: ' + fmtScore(val, 1)) : ' \u2022 Belum ada nilai');
      return '<div class="grd-khs-trend-col" title="' + esc(tip) + '">' +
        '<div class="grd-khs-trend-track">' +
          (hasVal ? '<span class="grd-khs-trend-val" style="bottom:' + valBottomPx + 'px;">' + fmtScore(val, 1) + '</span>' : '') +
          (hasVal ? '<div class="grd-khs-trend-fill' + (below ? ' is-below' : '') + '" style="height:' + fillPx + 'px;"></div>' : '') +
        '</div>' +
        '<span class="grd-khs-trend-lbl">' + esc(t.short_label) + '</span>' +
      '</div>';
    }).join('');

    const noteCardHtml = readOnlyParentView
      ? '<div class="grd-khs-note-readonly">' +
          esc(row.homeroom_note || 'Terus tingkatkan semangat belajar, ibadah, dan kedisiplinan di madrasah.') +
        '</div>'
      : '<p class="grd-khs-note-subtext">Catatan pembinaan atau apresiasi untuk siswa dan orang tua.</p>' +
        '<textarea id="grdHomeroomNoteInput" class="grd-khs-note-textarea" rows="4" placeholder="Tulis catatan wali kelas...">' + esc(row.homeroom_note || '') + '</textarea>' +
        '<div class="grd-khs-note-actions">' +
          '<button type="button" class="grd-btn grd-btn--primary grd-btn--compact" id="grdSaveHomeroomNoteBtn">Simpan Catatan</button>' +
        '</div>';

    const f = state.khsFilter || 'all';

    host.innerHTML =
      '<div class="grd-khs-grid">' +
        // LEFT 66%: DIGITAL REPORT CARD
        '<div class="grd-card grd-khs-report-card">' +
          '<div class="grd-khs-hero-band">' +
            '<div class="grd-khs-identity">' +
              '<div class="grd-khs-avatar">' + esc(initials) + '</div>' +
              '<div style="min-width:0;">' +
                '<div class="grd-khs-name-row">' +
                  '<h3 class="grd-khs-name">' + esc(st.name) + '</h3>' +
                  pubPillHtml +
                '</div>' +
                '<div class="grd-khs-meta">NIS: ' + esc(st.nis || '-') + ' &bull; ' + esc(st.class_name) + ' &bull; Wali: ' + esc(st.homeroom_teacher_name) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="grd-khs-hero-metrics">' +
              '<div class="grd-khs-metric">' +
                '<div class="grd-khs-metric-label">Rata-rata</div>' +
                '<div class="grd-khs-metric-val grd-khs-metric-val--emerald">' + fmtScore(row.average_score, 1) + '</div>' +
              '</div>' +
              '<div class="grd-khs-metric">' +
                '<div class="grd-khs-metric-label">Tuntas</div>' +
                '<div class="grd-khs-metric-val">' + tuntasCount + '/' + subjects.length + '</div>' +
              '</div>' +
              rankMetricHtml +
            '</div>' +
          '</div>' +
          '<div class="grd-khs-toolbar">' +
            '<div class="grd-mode-switch" role="group" aria-label="Filter mata pelajaran rapor">' +
              '<button type="button" class="grd-mode-btn' + (f === 'all' ? ' is-active' : '') + '" data-khs-filter="all">Semua (' + subjects.length + ')</button>' +
              '<button type="button" class="grd-mode-btn' + (f === 'tuntas' ? ' is-active' : '') + '" data-khs-filter="tuntas">Tuntas (' + tuntasCount + ')</button>' +
              '<button type="button" class="grd-mode-btn' + (f === 'belum' ? ' is-active' : '') + '" data-khs-filter="belum">Belum Tuntas (' + belumCount + ')</button>' +
            '</div>' +
            '<div class="grd-search-wrap">' +
              '<input id="grdKhsSearchInput" type="search" class="grd-input grd-search-input" value="' + esc(state.khsSearch || '') + '" placeholder="Cari mapel..." aria-label="Cari mata pelajaran pada rapor" />' +
              '<svg class="grd-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '</div>' +
          '</div>' +
          '<div class="grd-table-wrap grd-khs-table-wrap">' +
            '<table class="grd-table grd-table--khs">' +
              '<thead><tr>' +
                '<th scope="col" style="width:46px;text-align:center;">No</th>' +
                '<th scope="col">Mata Pelajaran</th>' +
                '<th scope="col" style="width:66px;text-align:center;">KKM</th>' +
                '<th scope="col" style="width:74px;text-align:center;">Nilai</th>' +
                '<th scope="col" style="width:94px;text-align:center;">Rata Kelas</th>' +
                '<th scope="col" style="width:154px;text-align:center;">Status</th>' +
              '</tr></thead>' +
              '<tbody id="grdKhsTbody"></tbody>' +
            '</table>' +
          '</div>' +
          '<div class="grd-khs-summary-bar">' +
            '<span>Jumlah Nilai: <strong>' + fmtScore(row.total_score, 1) + '</strong></span>' +
            '<span>Rata-rata: <strong>' + fmtScore(row.average_score, 1) + '</strong></span>' +
          '</div>' +
          '<div class="attendance-table-footer grd-input-pagination-bar">' +
            '<div class="table-footer-counter" id="grdKhsCounter">Menampilkan 0\u20130 dari 0 mapel</div>' +
            '<div class="table-footer-pagination" id="grdKhsPagination"></div>' +
          '</div>' +
        '</div>' +
        // RIGHT 34%: 3 STACKED EVALUATION CARDS
        '<div class="grd-khs-side-stack">' +
          '<div class="grd-card grd-att-card">' +
            '<h4 class="grd-card-heading" style="margin-bottom:12px;">Kehadiran Siswa</h4>' +
            '<div class="grd-att-body">' +
              '<div class="grd-att-ring-wrap" aria-label="Persentase kehadiran ' + hadirPct + '%">' +
                '<svg viewBox="0 0 64 64">' +
                  '<circle cx="32" cy="32" r="' + rRing + '" stroke="#e2e8f0" stroke-width="6.5" fill="none"></circle>' +
                  '<circle cx="32" cy="32" r="' + rRing + '" stroke="#166534" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-dasharray="' + dashRing.toFixed(1) + ' ' + circRing.toFixed(1) + '"></circle>' +
                '</svg>' +
                '<span class="grd-att-ring-label">' + hadirPct + '%</span>' +
              '</div>' +
              '<div class="grd-att-tiles">' +
                '<div class="grd-att-tile"><div class="grd-att-tile-label">Sakit</div><div class="grd-att-tile-val">' + (att.sakit || 0) + '</div></div>' +
                '<div class="grd-att-tile"><div class="grd-att-tile-label">Izin</div><div class="grd-att-tile-val">' + (att.izin || 0) + '</div></div>' +
                '<div class="grd-att-tile"><div class="grd-att-tile-label">Alpa</div><div class="grd-att-tile-val">' + (att.alpa || 0) + '</div></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="grd-card grd-khs-trend-card">' +
            '<h4 class="grd-card-heading" style="margin-bottom:8px;">Perkembangan Nilai</h4>' +
            '<div class="grd-khs-trend-plot">' +
              '<div class="grd-vchart-kkm-line" style="bottom:' + kkmBottomPx + 'px;"><span class="grd-vchart-kkm-tag">KKM 75</span></div>' +
              trendBarsHtml +
            '</div>' +
          '</div>' +
          '<div class="grd-card grd-khs-note-card">' +
            '<h4 class="grd-card-heading" style="margin-bottom:2px;">Catatan Wali Kelas</h4>' +
            noteCardHtml +
          '</div>' +
        '</div>' +
        buildKhsAchievementsCardHtml(khs.achievements || [], !readOnlyParentView, st.student_id) +
      '</div>';

    renderKhsTableRows();
    renderMobileRaporView();
  }

  function renderKhsTableRows() {
    const khs = state.khsData;
    const tbody = document.getElementById('grdKhsTbody');
    if (!khs || !tbody) return;

    const row = khs.student_row || { scores: {} };
    const allSubjects = (khs.subjects || []).map(function (s, idx) {
      const c = (row.scores && row.scores[s.subject_code]) || { score: null, kkm: s.kkm, predicate: '-', is_tuntas: null, remarks: '' };
      return { idx: idx + 1, subject: s, cell: c };
    });

    const f = state.khsFilter || 'all';
    const q = String(state.khsSearch || '').trim().toLowerCase();
    const filtered = allSubjects.filter(function (item) {
      if (f === 'tuntas' && item.cell.is_tuntas !== true) return false;
      if (f === 'belum' && item.cell.is_tuntas !== false) return false;
      if (q) {
        const hay = (String(item.subject.subject_name) + ' ' + String(item.subject.subject_code)).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    const total = filtered.length;
    const pageSize = state.khsPageSize || 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (state.khsPage > totalPages) state.khsPage = totalPages;
    if (state.khsPage < 1) state.khsPage = 1;
    const curPage = state.khsPage;

    const counterEl = document.getElementById('grdKhsCounter');
    if (counterEl) {
      if (total === 0) {
        counterEl.textContent = 'Menampilkan 0\u20130 dari 0 mapel';
      } else {
        const start = (curPage - 1) * pageSize + 1;
        const end = Math.min(curPage * pageSize, total);
        counterEl.textContent = 'Menampilkan ' + start + '\u2013' + end + ' dari ' + total + ' mapel';
      }
    }
    if (typeof window.renderPaginationControl === 'function') {
      window.renderPaginationControl('grdKhsPagination', curPage, totalPages, pageSize, 'goToGradesKhsPage');
    }

    if (total === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:28px;color:#64748b;">Tidak ada mata pelajaran yang cocok dengan filter.</td></tr>';
      return;
    }

    const pageItems = filtered.slice((curPage - 1) * pageSize, curPage * pageSize);
    tbody.innerHTML = pageItems.map(function (item) {
      const s = item.subject;
      const c = item.cell;
      const clsAvg = khs.subject_averages ? khs.subject_averages[s.subject_code] : null;
      const predLetter = c.predicate && c.predicate !== '-' ? c.predicate : '';
      const statusBadge = c.is_tuntas === true
        ? '<span class="grd-chip grd-chip--emerald">' + (predLetter ? predLetter + ' &bull; ' : '') + 'Tuntas</span>'
        : (c.is_tuntas === false
            ? '<span class="grd-chip grd-chip--amber">' + (predLetter ? predLetter + ' &bull; ' : '') + 'Belum Tuntas</span>'
            : '<span class="grd-chip grd-chip--slate">Kosong</span>');
      const remarkSub = c.remarks
        ? '<div class="grd-khs-note-sub">Catatan: ' + esc(c.remarks) + '</div>'
        : '';

      return '<tr>' +
        '<td style="text-align:center;color:#64748b;font-variant-numeric:tabular-nums;">' + item.idx + '</td>' +
        '<td><div style="font-weight:600;color:#0f172a;">' + esc(s.subject_name) + '</div>' + remarkSub + '</td>' +
        '<td style="text-align:center;color:#475569;font-variant-numeric:tabular-nums;">' + fmtScore(c.kkm || s.kkm, 1) + '</td>' +
        '<td style="text-align:center;font-weight:800;font-size:13.5px;color:#0f172a;font-variant-numeric:tabular-nums;">' + (c.score !== null ? fmtScore(c.score, 2) : '-') + '</td>' +
        '<td style="text-align:center;color:#64748b;font-variant-numeric:tabular-nums;">' + (clsAvg !== null && clsAvg !== undefined ? fmtScore(clsAvg, 1) : '-') + '</td>' +
        '<td style="text-align:center;">' + statusBadge + '</td>' +
      '</tr>';
    }).join('');
  }

  function triggerPrintSheet(htmlContent, pageOrientation, paperSize) {
    let sheet = document.getElementById('gradesPrintSheet');
    if (!sheet) {
      sheet = document.createElement('div');
      sheet.id = 'gradesPrintSheet';
      document.body.appendChild(sheet);
    }
    let pageStyle = document.getElementById('gradesDynamicPrintPageStyle');
    if (!pageStyle) {
      pageStyle = document.createElement('style');
      pageStyle.id = 'gradesDynamicPrintPageStyle';
      document.head.appendChild(pageStyle);
    }
    const prt = window.SimataPrint;
    let pageRule = '';
    if (paperSize === 'F4') {
      pageRule = (prt && typeof prt.getPageCss === 'function')
        ? prt.getPageCss(pageOrientation, { margin_mm: 6 }, pageOrientation, 'F4')
        : '@page { size: 330mm 215mm; margin: 6mm; }';
    } else if (paperSize === 'A4') {
      pageRule = (prt && typeof prt.getPageCss === 'function')
        ? prt.getPageCss(pageOrientation, { margin_mm: 7 }, pageOrientation, 'A4')
        : '@page { size: A4 landscape; margin: 7mm; }';
    } else {
      pageRule = (prt && typeof prt.getPageCss === 'function')
        ? prt.getPageCss(pageOrientation)
        : (pageOrientation === 'landscape'
          ? '@page { size: landscape; margin: 8mm; }'
          : '@page { size: portrait; margin: 10mm; }');
    }
    const sharedPrintCss = (prt && typeof prt.getSharedPrintCss === 'function')
      ? prt.getSharedPrintCss()
      : '';
    pageStyle.textContent = sharedPrintCss + '\n@media print { ' + pageRule + ' }';

    sheet.innerHTML = htmlContent;
    document.body.classList.add('printing-grades-sheet');

    const cleanup = function () {
      document.body.classList.remove('printing-grades-sheet');
      pageStyle.textContent = '';
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(function () {
      window.print();
      setTimeout(cleanup, 800);
    }, 80);
  }

  function openLegerPrintPaperModal() {
    const modal = document.getElementById('grdLegerPrintPaperModal');
    if (!modal) {
      printMadrasahLegerMatrix('F4');
      return;
    }
    modal.style.display = 'flex';
  }

  function closeLegerPrintPaperModal() {
    const modal = document.getElementById('grdLegerPrintPaperModal');
    if (modal) modal.style.display = 'none';
  }

  // Official Madrasah Excel Matrix Print (matches attached Excel layout 100%)
  function printMadrasahLegerMatrix(paperSize) {
    const ov = state.overview;
    if (!ov || !ov.selected_class) return;
    const chosenSize = (String(paperSize || 'F4').toUpperCase() === 'A4') ? 'A4' : 'F4';

    const prt = window.SimataPrint;
    const cls = ov.selected_class;
    const p = ov.selected_period || { print_heading: 'HASIL NILAI ASTS GANJIL' };
    const yr = (ov.active_academic_year ? ov.active_academic_year.academic_year_id : '2026/2027').replace('/', ' - ');
    const subjects = ov.subjects || [];
    const matrix = ov.matrix || [];
    const sum = ov.class_summary || {};
    const principalFallback = (ov.portal_settings && ov.portal_settings.principal_name) || 'Moch. Iqnaul Badril Falah, S.Ag';
    const wali = cls.homeroom_teacher_name || '-';
    const legerTitle = p.print_heading || ('HASIL NILAI ' + (p.short_label || '').toUpperCase());

    const kopHtml = (prt && typeof prt.renderKopHtml === 'function')
      ? prt.renderKopHtml({
          title: legerTitle,
          subtitle: 'MADRASAH ALIYAH AT-TAUJIH \u2022 Tahun Ajaran ' + yr,
          compact: true
        })
      : '<div class="grd-print-leger-head">' +
          '<h1>' + esc(legerTitle) + '</h1>' +
          '<h2>MADRASAH ALIYAH AT-TAUJIH</h2>' +
          '<p>Ds. Bajingjowo Kec. Sarang Kab. Rembang</p>' +
          '<p>Tahun Ajaran ' + esc(yr) + '</p>' +
        '</div>';

    const prtCfgPrincipal = (prt && prt.getSettings && prt.getSettings().principal_name)
      ? {}
      : { principal_name: principalFallback };
    const principalSigCol = (prt && typeof prt.renderPrincipalSigHtml === 'function')
      ? prt.renderPrincipalSigHtml({
          docTitle: 'Leger ' + legerTitle + ' - Kelas ' + romanClassLevel(cls),
          showMengetahui: false,
          roleLabel: 'Kepala Madrasah MA. At-Taujih',
          compact: true,
          cfg: prtCfgPrincipal
        })
      : '<div class="grd-print-sig-col">' +
          '<div>Kepala Madrasah</div>' +
          '<div>MA. At-Taujih</div>' +
          '<div class="grd-print-sig-space"></div>' +
          '<div><strong>' + esc(principalFallback) + '</strong></div>' +
        '</div>';

    const footerHtml = (prt && typeof prt.renderPrintFooterHtml === 'function')
      ? prt.renderPrintFooterHtml()
      : '';

    const html =
      '<div class="grd-print-leger' + (chosenSize === 'F4' ? ' is-f4-paper' : '') + '">' +
        kopHtml +
        '<div class="grd-print-leger-meta">' +
          '<div>Kelas : ' + esc(romanClassLevel(cls)) + '</div>' +
          '<div>Wali Kelas : ' + esc(wali) + '</div>' +
        '</div>' +
        '<table class="grd-print-leger-table">' +
          '<thead><tr>' +
            '<th>No</th>' +
            '<th>Nama</th>' +
            subjects.map(function (s) { return '<th>' + esc(s.subject_code) + '</th>'; }).join('') +
            '<th>Jumlah</th>' +
            '<th>Rata-Rata</th>' +
            (state.showRanking ? '<th>Rangking</th>' : '') +
          '</tr></thead>' +
          '<tbody>' +
            matrix.map(function (r) {
              return '<tr>' +
                '<td>' + r.row_no + '</td>' +
                '<td class="p-name">' + esc(r.name) + '</td>' +
                subjects.map(function (s) {
                  const c = r.scores && r.scores[s.subject_code];
                  return '<td>' + (c && c.score !== null && c.score !== undefined ? fmtScore(c.score, 2) : '') + '</td>';
                }).join('') +
                '<td><strong>' + fmtScore(r.total_score, 2) + '</strong></td>' +
                '<td>' + fmtScore(r.average_score, 2) + '</td>' +
                (state.showRanking ? '<td><strong>' + (r.rank || '') + '</strong></td>' : '') +
              '</tr>';
            }).join('') +
            '<tr class="p-avg-row">' +
              '<td colspan="2" style="text-align:left;padding-left:5px;">NILAI RATA-RATA SATU KELAS / MAPEL</td>' +
              subjects.map(function (s) {
                const v = ov.subject_averages ? ov.subject_averages[s.subject_code] : null;
                return '<td>' + (v !== null && v !== undefined ? fmtScore(v, 2) : '') + '</td>';
              }).join('') +
              '<td>' + fmtScore(sum.class_total_average, 2) + '</td>' +
              '<td>' + fmtScore(sum.class_average, 2) + '</td>' +
              (state.showRanking ? '<td></td>' : '') +
            '</tr>' +
          '</tbody>' +
        '</table>' +
        '<div class="grd-print-signatures" style="align-items:flex-end;">' +
          '<div class="grd-print-sig-col">' +
            '<div>Mengetahui,</div>' +
            '<div>Wali Kelas</div>' +
            '<div class="grd-print-sig-space"></div>' +
            '<div><strong>' + esc(wali) + '</strong></div>' +
          '</div>' +
          principalSigCol +
        '</div>' +
        footerHtml +
      '</div>';

    triggerPrintSheet(html, 'landscape', chosenSize);
  }

  function printStudentKhsSheet() {
    const khs = state.khsData;
    if (!khs || !khs.student_row) return;
    const prt = window.SimataPrint;
    const st = khs.student;
    const row = khs.student_row;
    const principalFallback = (khs.portal_settings && khs.portal_settings.principal_name) || 'Moch. Iqnaul Badril Falah, S.Ag';
    const att = row.attendance || { sakit: 0, izin: 0, alpa: 0 };

    const kopHtml = (prt && typeof prt.renderKopHtml === 'function')
      ? prt.renderKopHtml({
          title: 'LAPORAN HASIL BELAJAR — ' + (khs.selected_period.short_label || ''),
          subtitle: 'Tahun Ajaran ' + (khs.academic_year ? khs.academic_year.academic_year_id : ''),
          compact: true
        })
      : '<div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:12px;">' +
          '<div style="font-size:13pt;font-weight:700;">MADRASAH ALIYAH AT-TAUJIH SARANG</div>' +
          '<div style="font-size:9.5pt;">Ds. Bajingjowo Kec. Sarang Kab. Rembang &bull; NPSN: 70033117</div>' +
          '<div style="font-size:11pt;font-weight:700;margin-top:6px;text-transform:uppercase;">LAPORAN HASIL BELAJAR — ' + esc(khs.selected_period.short_label) + '</div>' +
        '</div>';

    const prtCfgPrincipal = (prt && prt.getSettings && prt.getSettings().principal_name)
      ? {}
      : { principal_name: principalFallback };
    const principalSigCol = (prt && typeof prt.renderPrincipalSigHtml === 'function')
      ? prt.renderPrincipalSigHtml({
          docTitle: 'KHS Rapor ' + (st.name || '') + ' (' + (khs.selected_period.short_label || '') + ')',
          showMengetahui: false,
          showCityDate: true,
          compact: true,
          cfg: prtCfgPrincipal
        })
      : '<div class="grd-print-sig-col"><div>Kepala Madrasah</div><div class="grd-print-sig-space"></div><div><strong>' + esc(principalFallback) + '</strong></div></div>';

    const footerHtml = (prt && typeof prt.renderPrintFooterHtml === 'function')
      ? prt.renderPrintFooterHtml()
      : '';

    const html =
      '<div class="grd-print-khs">' +
        kopHtml +
        '<table style="width:100%;font-size:9.5pt;margin-bottom:8px;">' +
          '<tr>' +
            '<td style="width:16%;">Nama Siswa</td><td style="width:42%;">: <strong>' + esc(st.name) + '</strong></td>' +
            '<td style="width:18%;">Tahun Ajaran</td><td>: ' + esc(khs.academic_year.academic_year_id) + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td>NIS / NISN</td><td>: ' + esc(st.nis || '-') + ' / ' + esc(st.nisn || '-') + '</td>' +
            '<td>Kelas</td><td>: ' + esc(romanClassLevel(st)) + ' (' + esc(st.class_name) + ')</td>' +
          '</tr>' +
        '</table>' +
        '<table class="grd-print-khs-table">' +
          '<thead><tr><th style="width:32px;">No</th><th>Mata Pelajaran</th><th style="width:50px;">KKM</th><th style="width:62px;">Nilai</th><th style="width:62px;">Predikat</th><th style="width:85px;">Ketuntasan</th><th>Keterangan</th></tr></thead>' +
          '<tbody>' +
            (khs.subjects || []).map(function (s, idx) {
              const c = (row.scores && row.scores[s.subject_code]) || {};
              return '<tr>' +
                '<td style="text-align:center;">' + (idx + 1) + '</td>' +
                '<td>' + esc(s.subject_name) + '</td>' +
                '<td style="text-align:center;">' + fmtScore(c.kkm || s.kkm, 1) + '</td>' +
                '<td style="text-align:center;font-weight:700;">' + (c.score !== null && c.score !== undefined ? fmtScore(c.score, 2) : '-') + '</td>' +
                '<td style="text-align:center;">' + esc(c.predicate || '-') + '</td>' +
                '<td style="text-align:center;">' + (c.is_tuntas === true ? 'Tuntas' : (c.is_tuntas === false ? 'Belum Tuntas' : '-')) + '</td>' +
                '<td>' + esc(c.remarks || '') + '</td>' +
              '</tr>';
            }).join('') +
            '<tr style="font-weight:700;background:#f8fafc;">' +
              '<td colspan="3" style="text-align:right;">Jumlah Nilai / Rata-Rata' + (state.showRanking && row.rank ? ' / Peringkat Kelas' : '') + '</td>' +
              '<td colspan="4">' + fmtScore(row.total_score, 2) + ' &bull; Rata-rata: ' + fmtScore(row.average_score, 2) + (state.showRanking && row.rank ? (' &bull; Peringkat #' + row.rank + ' dari ' + khs.class_student_count) : '') + '</td>' +
            '</tr>' +
          '</tbody>' +
        '</table>' +
        '<div style="display:flex;gap:16px;margin-top:10px;font-size:9.5pt;">' +
          '<div style="flex:1;border:1px solid #000;padding:6px 8px;"><strong>Ketidakhadiran (SIMATA):</strong> Sakit: ' + (att.sakit || 0) + ' hari &bull; Izin: ' + (att.izin || 0) + ' hari &bull; Tanpa Keterangan: ' + (att.alpa || 0) + ' hari</div>' +
          '<div style="flex:1.4;border:1px solid #000;padding:6px 8px;"><strong>Catatan Wali Kelas:</strong> ' + esc(row.homeroom_note || '-') + '</div>' +
        '</div>' +
        ((khs.achievements && khs.achievements.length > 0)
          ? '<div style="border:1px solid #000;padding:6px 8px;margin-top:8px;font-size:9pt;"><strong>Catatan Prestasi Siswa:</strong><ul style="margin:4px 0 0 18px;padding:0;">' +
              khs.achievements.map(function (a) {
                return '<li>' + esc(formatAchievementHeadline(a)) + ' (' + esc(a.category_label) + ', Tingkat ' + esc(a.level_label) + (a.organizer ? ', ' + esc(a.organizer) : '') + ')</li>';
              }).join('') +
            '</ul></div>'
          : '') +
        '<div class="grd-print-signatures" style="padding:0 12px;margin-top:16px;align-items:flex-end;">' +
          '<div class="grd-print-sig-col"><div>Orang Tua / Wali</div><div class="grd-print-sig-space"></div><div>( ............................ )</div></div>' +
          '<div class="grd-print-sig-col"><div>Wali Kelas</div><div class="grd-print-sig-space"></div><div><strong>' + esc(st.homeroom_teacher_name) + '</strong></div></div>' +
          principalSigCol +
        '</div>' +
        footerHtml +
      '</div>';

    triggerPrintSheet(html, 'portrait');
  }

  function exportLegerCsv() {
    const ov = state.overview;
    if (!ov || !ov.selected_class) return;
    const cls = ov.selected_class;
    const p = ov.selected_period || { print_heading: 'HASIL NILAI ASTS GANJIL' };
    const yr = (ov.active_academic_year ? ov.active_academic_year.academic_year_id : '2026/2027').replace('/', ' - ');
    const wali = cls.homeroom_teacher_name || '-';
    const legerTitle = p.print_heading || ('HASIL NILAI ' + (p.short_label || '').toUpperCase());
    const subjects = ov.subjects || [];
    const matrix = ov.matrix || [];
    const sum = ov.class_summary || {};
    const headers = ['No', 'NIS', 'Nama Siswa'].concat(subjects.map(function (s) { return s.subject_code; }), ['Jumlah', 'Rata-Rata']);
    if (state.showRanking) headers.push('Rangking');

    const columns = [
      { align: 'center', type: 'int', width: 5.5 },
      { align: 'center', type: 'text', width: 20 },
      { align: 'left', type: 'text', width: 28 }
    ];
    subjects.forEach(function () {
      columns.push({ align: 'center', type: 'decimal', width: 7.5 });
    });
    columns.push({ align: 'center', type: 'decimal', width: 10.5, bold: true });
    columns.push({ align: 'center', type: 'decimal2', width: 10.5 });
    if (state.showRanking) columns.push({ align: 'center', type: 'int', width: 10.5, bold: true });

    const rows = matrix.map(function (r) {
      const rowArr = [r.row_no, r.nis || '', r.name || ''];
      subjects.forEach(function (s) {
        const c = r.scores && r.scores[s.subject_code];
        rowArr.push(c && c.score !== null && c.score !== undefined ? c.score : '');
      });
      rowArr.push(r.total_score !== null && r.total_score !== undefined ? r.total_score : '');
      rowArr.push(r.average_score !== null && r.average_score !== undefined ? Number(Number(r.average_score).toFixed(2)) : '');
      if (state.showRanking) rowArr.push(r.rank || '');
      return rowArr;
    });

    const summaryValues = subjects.map(function (s) {
      const v = ov.subject_averages ? ov.subject_averages[s.subject_code] : null;
      return v !== null && v !== undefined ? Number(Number(v).toFixed(2)) : '';
    });
    summaryValues.push(sum.class_total_average !== null && sum.class_total_average !== undefined ? Number(Number(sum.class_total_average).toFixed(2)) : '');
    summaryValues.push(sum.class_average !== null && sum.class_average !== undefined ? Number(Number(sum.class_average).toFixed(2)) : '');
    if (state.showRanking) summaryValues.push('');

    const fileBase = 'Leger_' + (cls.class_name || 'Kelas').replace(/\s+/g, '_') + '_' + state.periodCode;
    const prt = window.SimataPrint;
    if (prt && typeof prt.exportFormattedExcel === 'function') {
      prt.exportFormattedExcel({
        filename: fileBase + '.xlsx',
        sheet_name: 'Leger ' + romanClassLevel(cls),
        title: legerTitle,
        subtitle: 'MADRASAH ALIYAH AT-TAUJIH \u2022 Tahun Ajaran ' + yr,
        orientation: 'landscape',
        meta_rows: [['Kelas : ' + romanClassLevel(cls), 'Wali Kelas : ' + wali]],
        headers: headers,
        columns: columns,
        rows: rows,
        summary_row: {
          label: 'NILAI RATA-RATA SATU KELAS / MAPEL',
          colspan: 3,
          values: summaryValues
        },
        left_signer: {
          top: 'Mengetahui,',
          role: 'Wali Kelas',
          name: wali
        },
        include_principal_sig: true
      }).catch(function () {});
      return;
    }

    const csvEscape = function (v) {
      const s = String(v === null || v === undefined ? '' : v);
      if (/[",\n;]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    };
    const lines = [headers.map(csvEscape).join(',')];
    rows.forEach(function (rowArr) {
      lines.push(rowArr.map(csvEscape).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileBase + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function bindEventsOnce() {
    if (state.initialized) return;
    state.initialized = true;

    const root = document.getElementById('gradesContent');
    if (!root) return;

    root.addEventListener('click', function (e) {
      const openWsBtn = e.target.closest('#grdOpenSimataWorkspaceBtn');
      if (openWsBtn) {
        setScreen('workspace');
        return;
      }

      const backGwBtn = e.target.closest('#grdBackToGatewayBtn');
      if (backGwBtn) {
        setScreen('gateway');
        return;
      }

      const openRdmBtn = e.target.closest('#grdOpenRdmPortalBtn');
      if (openRdmBtn) {
        const url = state.overview && state.overview.portal_settings && state.overview.portal_settings.rdm_url;
        if (url) {
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          const isAdmin = Boolean(state.overview && state.overview.viewer && state.overview.viewer.is_admin);
          if (isAdmin) openRdmSettingsModal();
          else alert('Link Portal RDM belum dikonfigurasi oleh Admin SIMATA.');
        }
        return;
      }

      const rdmCfgBtn = e.target.closest('#grdOpenRdmSettingsBtn');
      if (rdmCfgBtn) {
        openRdmSettingsModal();
        return;
      }

      const periodBtn = e.target.closest('.grd-period-pill[data-period]');
      if (periodBtn) {
        const nextPeriod = periodBtn.getAttribute('data-period');
        if (nextPeriod && nextPeriod !== state.periodCode) {
          state.periodCode = nextPeriod;
          state.inputPage = 1;
          state.legerPage = 1;
          loadGradesOverview({ stayOnScreen: true });
        }
        return;
      }

      const legerFilterBtn = e.target.closest('[data-leger-chart-filter]');
      if (legerFilterBtn) {
        const nextFilter = legerFilterBtn.getAttribute('data-leger-chart-filter');
        if (nextFilter && nextFilter !== state.legerChartFilter) {
          state.legerChartFilter = nextFilter;
          renderLegerPanel();
        }
        return;
      }

      const legerViewBtn = e.target.closest('[data-leger-view]');
      if (legerViewBtn) {
        const nextView = legerViewBtn.getAttribute('data-leger-view');
        if (nextView && nextView !== state.legerViewMode) {
          state.legerViewMode = nextView;
          state.legerPage = 1;
          document.querySelectorAll('[data-leger-view]').forEach(function (b) {
            b.classList.toggle('is-active', b.getAttribute('data-leger-view') === nextView);
          });
          renderLegerTable();
        }
        return;
      }

      const khsFilterBtn = e.target.closest('[data-khs-filter]');
      if (khsFilterBtn) {
        const nextF = khsFilterBtn.getAttribute('data-khs-filter');
        if (nextF && nextF !== state.khsFilter) {
          state.khsFilter = nextF;
          state.khsPage = 1;
          document.querySelectorAll('[data-khs-filter]').forEach(function (b) {
            b.classList.toggle('is-active', b.getAttribute('data-khs-filter') === nextF);
          });
          renderKhsTableRows();
        }
        return;
      }

      const prevStBtn = e.target.closest('#grdKhsPrevStudentBtn');
      const nextStBtn = e.target.closest('#grdKhsNextStudentBtn');
      if ((prevStBtn || nextStBtn) && state.overview && Array.isArray(state.overview.matrix)) {
        const list = state.overview.matrix;
        const idx = list.findIndex(function (r) { return r.student_id === state.selectedStudentId; });
        const targetIdx = prevStBtn ? idx - 1 : idx + 1;
        if (targetIdx >= 0 && targetIdx < list.length) {
          state.selectedStudentId = list[targetIdx].student_id;
          loadKhsForSelectedStudent();
        }
        return;
      }

      const tabBtn = e.target.closest('#grdSubTablist button[data-grd-tab]');
      if (tabBtn) {
        setActiveTab(tabBtn.getAttribute('data-grd-tab'));
        return;
      }

      const sortNameBtn = e.target.closest('#grdSortNameBtn');
      if (sortNameBtn) {
        state.inputSortName = state.inputSortName === 'none'
          ? 'asc'
          : (state.inputSortName === 'asc' ? 'desc' : 'none');
        state.inputPage = 1;
        renderInputGridRows();
        return;
      }

      const subjItemBtn = e.target.closest('.grd-subject-item[data-select-subject]');
      if (subjItemBtn) {
        const nextSubj = subjItemBtn.getAttribute('data-select-subject');
        if (nextSubj && nextSubj !== state.subjectCode) {
          state.subjectCode = nextSubj;
          state.inputPage = 1;
          syncDraftFromOverview();
          renderInputPanel();
        }
        return;
      }

      const saveBtn = e.target.closest('#grdSaveBatchBtn, [data-trigger-save-grades]');
      if (saveBtn) {
        saveCurrentSubjectBatch();
        return;
      }

      const pasteBtn = e.target.closest('#grdOpenPasteModalBtn');
      if (pasteBtn) {
        const modal = document.getElementById('gradesPasteModal');
        const ta = document.getElementById('grdPasteTextarea');
        if (ta) ta.value = '';
        if (modal) modal.style.display = 'flex';
        if (ta) ta.focus();
        return;
      }

      const pubBtn = e.target.closest('#grdTogglePublishBtn');
      if (pubBtn && state.overview && state.overview.selected_period) {
        const currentlyPub = Boolean(state.overview.selected_period.is_published);
        const nextPub = !currentlyPub;
        const msg = nextPub
          ? 'Bagikan nilai ' + state.overview.selected_period.short_label + ' agar dapat dilihat oleh Orang Tua / Wali Murid?'
          : 'Sembunyikan kembali nilai ' + state.overview.selected_period.short_label + ' dari tampilan Orang Tua / Wali Murid?';
        if (!confirm(msg)) return;
        simataClient
          .withSuccessHandler(function (res) {
            alert((res && res.message) || 'Status publikasi diperbarui.');
            loadGradesOverview({ stayOnScreen: true });
          })
          .withFailureHandler(function (err) {
            alert('Gagal memperbarui status publikasi: ' + (err && err.message ? err.message : err));
          })
          .updateGradesPublication({
            academic_year_id: state.academicYearId,
            assessment_type: state.periodCode,
            is_published: nextPub
          });
        return;
      }

      const rankToggleBtn = e.target.closest('#grdToggleRankingBtn, #grdKhsToggleRankingBtn');
      if (rankToggleBtn) {
        state.showRanking = !state.showRanking;
        if (state.activeTab === 'khs') renderKhsContent();
        else renderLegerPanel();
        return;
      }

      const prtLegerBtn = e.target.closest('#grdPrintLegerMatrixBtn, #grdTopPrintLegerBtn');
      if (prtLegerBtn) {
        openLegerPrintPaperModal();
        return;
      }

      if (e.target.closest('#grdLegerPrintCloseBtn') || e.target.closest('#grdLegerPrintCancelBtn') || e.target.id === 'grdLegerPrintPaperModal') {
        closeLegerPrintPaperModal();
        return;
      }

      if (e.target.closest('#grdLegerPrintConfirmBtn')) {
        const checked = document.querySelector('input[name="grdLegerPaperSize"]:checked');
        const sizeVal = checked ? checked.value : 'F4';
        closeLegerPrintPaperModal();
        printMadrasahLegerMatrix(sizeVal);
        return;
      }

      const expCsvBtn = e.target.closest('#grdExportRdmCsvBtn, #grdExportLegerCsvBtn');
      if (expCsvBtn) {
        exportLegerCsv();
        return;
      }

      const openKhsRowBtn = e.target.closest('[data-open-khs]');
      if (openKhsRowBtn) {
        state.selectedStudentId = openKhsRowBtn.getAttribute('data-open-khs');
        mobState.raporOpen = true;
        mobState.raporSubTab = 'grades';
        mobState.raporGradeFilter = 'all';
        setActiveTab('khs');
        syncMobileShellState();
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo(0, 0);
        }
        return;
      }

      const parentPrevBtn = e.target.closest('#grdToggleParentPreviewBtn');
      if (parentPrevBtn) {
        state.parentPreviewMode = !state.parentPreviewMode;
        loadKhsForSelectedStudent();
        return;
      }

      const printKhsBtn = e.target.closest('#grdPrintKhsBtn');
      if (printKhsBtn) {
        printStudentKhsSheet();
        return;
      }

      const yearMgrBtn = e.target.closest('#grdOpenYearManagerBtn');
      if (yearMgrBtn) {
        openGradesYearManagerModal();
        return;
      }

      const auditLogBtn = e.target.closest('#grdOpenAuditLogBtn');
      if (auditLogBtn) {
        openGradesAuditModal();
        return;
      }

      if (e.target.id === 'gradesAuditLogModal') {
        window.closeGradesAuditModal();
        return;
      }

      const printCfgBtn = e.target.closest('#grdOpenPrintSettingsBtn');
      if (printCfgBtn) {
        openGradesPrintSettingsModal();
        return;
      }

      const quickUnlockBtn = e.target.closest('#grdQuickUnlockYearBtn');
      if (quickUnlockBtn && state.academicYearId) {
        toggleGradesYearArchive(state.academicYearId, false);
        return;
      }

      const reasonChip = e.target.closest('#grdEditReasonChips .grd-audit-reason-chip');
      if (reasonChip) {
        document.querySelectorAll('#grdEditReasonChips .grd-audit-reason-chip').forEach(function (c) {
          c.classList.toggle('is-active', c === reasonChip);
        });
        const preset = reasonChip.getAttribute('data-reason-preset') || '';
        const ta = document.getElementById('grdEditReasonText');
        const errEl = document.getElementById('grdEditReasonError');
        if (ta) {
          ta.value = preset;
          ta.focus();
        }
        if (errEl) errEl.style.display = 'none';
        return;
      }

      if (e.target.closest('#grdAuditRefreshBtn')) {
        loadGradeAuditLogs();
        return;
      }
      if (e.target.closest('#grdAuditExportXlsxBtn')) {
        exportGradeAuditExcel();
        return;
      }
      if (e.target.closest('#grdAuditPrintBtn')) {
        printGradeAuditReport();
        return;
      }

      const saveNoteBtn = e.target.closest('#grdSaveHomeroomNoteBtn');
      if (saveNoteBtn && state.selectedStudentId) {
        const noteEl = document.getElementById('grdHomeroomNoteInput');
        const val = noteEl ? noteEl.value : '';
        simataClient
          .withSuccessHandler(function (res) {
            alert((res && res.message) || 'Catatan Wali Kelas disimpan.');
            loadKhsForSelectedStudent();
          })
          .withFailureHandler(function (err) {
            alert('Gagal menyimpan catatan: ' + (err && err.message ? err.message : err));
          })
          .updateStudentGradeNote({
            academic_year_id: state.academicYearId,
            assessment_type: state.periodCode,
            student_id: state.selectedStudentId,
            homeroom_note: val
          });
      }
    });

    // Sync selection follow focus / beforematch for hidden=until-found panels
    ['grdPanelInput', 'grdPanelLeger', 'grdPanelKhs'].forEach(function (panelId) {
      const panel = document.getElementById(panelId);
      if (panel) {
        panel.addEventListener('beforematch', function () {
          const key = panelId === 'grdPanelLeger' ? 'leger' : (panelId === 'grdPanelKhs' ? 'khs' : 'input');
          setActiveTab(key);
        });
      }
    });

    root.addEventListener('change', function (e) {
      if (e.target.id === 'grdAuditClassFilter') {
        state.auditFilters.class_id = e.target.value || 'ALL';
        loadGradeAuditLogs();
        return;
      }
      if (e.target.id === 'grdAuditSubjectFilter') {
        state.auditFilters.subject_code = e.target.value || 'ALL';
        loadGradeAuditLogs();
        return;
      }
      if (e.target.id === 'grdAuditPeriodFilter') {
        state.auditFilters.assessment_type = e.target.value || 'ALL';
        loadGradeAuditLogs();
        return;
      }
      if (e.target.id === 'grdAuditRoleFilter') {
        state.auditFilters.actor_role = e.target.value || 'ALL';
        loadGradeAuditLogs();
        return;
      }
      if (e.target.id === 'grdAcademicYearSelect') {
        state.academicYearId = e.target.value;
        state.selectedStudentId = '';
        state.inputPage = 1;
        state.legerPage = 1;
        loadGradesOverview({ stayOnScreen: true });
      } else if (e.target.id === 'grdInputClassSelect' || e.target.id === 'grdLegerClassSelect' || e.target.id === 'grdKhsClassSelect') {
        state.classId = e.target.value;
        state.selectedStudentId = '';
        state.inputPage = 1;
        state.legerPage = 1;
        loadGradesOverview({ stayOnScreen: true });
      } else if (e.target.id === 'grdInputSubjectSelect') {
        state.subjectCode = e.target.value;
        state.inputPage = 1;
        syncDraftFromOverview();
        renderInputPanel();
      } else if (e.target.id === 'grdInputKkm') {
        const v = parseInputScore(e.target.value);
        if (v !== null && !Number.isNaN(v)) {
          state.kkmDraft = v;
          state.dirty = true;
          renderInputMasteryStrip();
          renderInputGridRows();
        }
      } else if (e.target.id === 'grdKhsStudentSelect') {
        state.selectedStudentId = e.target.value;
        loadKhsForSelectedStudent();
      }
    });

    root.addEventListener('input', function (e) {
      if (e.target.matches('input[data-score-for]')) {
        const sid = e.target.getAttribute('data-score-for');
        if (!state.draftScores[sid]) state.draftScores[sid] = { scoreStr: '', remarks: '' };
        state.draftScores[sid].scoreStr = e.target.value;
        state.dirty = true;
        updateSingleRowVisuals(sid);
      } else if (e.target.matches('input[data-remark-for]')) {
        const sid2 = e.target.getAttribute('data-remark-for');
        if (!state.draftScores[sid2]) state.draftScores[sid2] = { scoreStr: '', remarks: '' };
        state.draftScores[sid2].remarks = e.target.value;
        state.dirty = true;
        updateSaveButtonLabels();
      } else if (e.target.id === 'grdStudentSearchInput') {
        state.studentSearch = e.target.value;
        state.inputPage = 1;
        renderInputGridRows();
      } else if (e.target.id === 'grdLegerSearchInput') {
        state.legerSearch = e.target.value;
        state.legerPage = 1;
        renderLegerTable();
      } else if (e.target.id === 'grdKhsSearchInput') {
        state.khsSearch = e.target.value;
        state.khsPage = 1;
        renderKhsTableRows();
      } else if (e.target.id === 'grdAuditSearchInput') {
        state.auditFilters.search = e.target.value;
        clearTimeout(state._auditSearchTimer);
        state._auditSearchTimer = setTimeout(function () {
          loadGradeAuditLogs();
        }, 260);
      } else if (e.target.id === 'grdEditReasonText') {
        const errEl = document.getElementById('grdEditReasonError');
        if (errEl && String(e.target.value || '').trim().length >= 3) {
          errEl.style.display = 'none';
        }
      }
    });

    window.goToGradesInputPage = function (page) {
      const next = Number(page) || 1;
      if (next < 1) return;
      state.inputPage = next;
      renderInputGridRows();
    };

    window.goToGradesLegerPage = function (page) {
      const next = Number(page) || 1;
      if (next < 1) return;
      state.legerPage = next;
      renderLegerTable();
    };

    window.goToGradesKhsPage = function (page) {
      const next = Number(page) || 1;
      if (next < 1) return;
      state.khsPage = next;
      renderKhsTableRows();
    };

    // Spreadsheet Enter / ArrowDown / ArrowUp navigation across score inputs (auto-advances page at boundary)
    root.addEventListener('keydown', function (e) {
      if (!e.target.matches('input[data-score-for]')) return;
      if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const inputs = Array.from(document.querySelectorAll('#grdInputTbody input[data-score-for]'));
      const idx = inputs.indexOf(e.target);
      if (idx === -1) return;
      const nextIdx = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
      if (inputs[nextIdx]) {
        inputs[nextIdx].focus();
        inputs[nextIdx].select();
      } else if (e.key !== 'ArrowUp' && nextIdx >= inputs.length) {
        const allRows = (state.overview && state.overview.matrix) || [];
        const q = String(state.studentSearch || '').trim().toLowerCase();
        const total = q
          ? allRows.filter(function (r) { return (String(r.name) + ' ' + String(r.nis) + ' ' + String(r.nisn)).toLowerCase().indexOf(q) !== -1; }).length
          : allRows.length;
        const totalPages = Math.max(1, Math.ceil(total / (state.inputPageSize || 10)));
        if (state.inputPage < totalPages) {
          state.inputPage += 1;
          renderInputGridRows();
          const firstNext = document.querySelector('#grdInputTbody input[data-score-for]');
          if (firstNext) { firstNext.focus(); firstNext.select(); }
        }
      }
    });
  }

  function openRdmSettingsModal() {
    const ov = state.overview;
    if (!ov || !ov.viewer || !ov.viewer.is_admin) return;
    const modal = document.getElementById('gradesRdmSettingsModal');
    const ps = ov.portal_settings || {};
    const urlEl = document.getElementById('grdCfgRdmUrl');
    if (urlEl) urlEl.value = ps.rdm_url || '';
    if (modal) modal.style.display = 'flex';
  }

  window.closeGradesRdmSettingsModal = function () {
    const modal = document.getElementById('gradesRdmSettingsModal');
    if (modal) modal.style.display = 'none';
  };

  window.testGradesRdmUrl = function () {
    const urlEl = document.getElementById('grdCfgRdmUrl');
    let raw = urlEl ? urlEl.value.trim() : '';
    if (!raw) {
      alert('Masukkan alamat URL / Domain Portal RDM terlebih dahulu untuk diuji.');
      if (urlEl) urlEl.focus();
      return;
    }
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    window.open(raw, '_blank', 'noopener,noreferrer');
  };

  window.saveGradesRdmSettings = function () {
    const urlEl = document.getElementById('grdCfgRdmUrl');

    simataClient
      .withSuccessHandler(function (res) {
        window.closeGradesRdmSettingsModal();
        alert((res && res.message) || 'Tautan Portal RDM berhasil disimpan.');
        loadGradesOverview({ stayOnScreen: true });
      })
      .withFailureHandler(function (err) {
        alert('Gagal menyimpan tautan RDM: ' + (err && err.message ? err.message : err));
      })
      .updateGradesPortalSettings({
        rdm_url: urlEl ? urlEl.value.trim() : ''
      });
  };

  function openGradesPrintSettingsModal() {
    const ov = state.overview;
    if (!ov || !ov.viewer || !ov.viewer.is_admin) return;
    const modal = document.getElementById('gradesPrintSettingsModal');
    const ps = ov.portal_settings || {};
    const prinEl = document.getElementById('grdCfgPrincipalName');
    if (prinEl) prinEl.value = ps.principal_name || 'Moch. Iqnaul Badril Falah, S.Ag';
    if (modal) modal.style.display = 'flex';
  }

  window.closeGradesPrintSettingsModal = function () {
    const modal = document.getElementById('gradesPrintSettingsModal');
    if (modal) modal.style.display = 'none';
  };

  window.saveGradesPrintSettings = function () {
    const prinEl = document.getElementById('grdCfgPrincipalName');
    simataClient
      .withSuccessHandler(function (res) {
        window.closeGradesPrintSettingsModal();
        alert((res && res.message) || 'Pengaturan kop cetak berhasil disimpan.');
        loadGradesOverview({ stayOnScreen: true });
      })
      .withFailureHandler(function (err) {
        alert('Gagal menyimpan pengaturan cetak: ' + (err && err.message ? err.message : err));
      })
      .updateGradesPortalSettings({
        principal_name: prinEl ? prinEl.value.trim() : 'Moch. Iqnaul Badril Falah, S.Ag'
      });
  };

  function renderYearArchiveList(years) {
    const host = document.getElementById('grdYearArchiveListHost');
    if (!host) return;
    if (!Array.isArray(years) || years.length === 0) {
      host.innerHTML = '<div style="color:#64748b;font-size:13px;">Belum ada data tahun ajaran.</div>';
      return;
    }
    host.innerHTML = years.map(function (y) {
      const itemCls = y.is_archived ? ' grd-year-item--archived' : (y.is_active ? ' grd-year-item--active' : '');
      const statusChip = y.is_archived
        ? '<span class="grd-chip grd-chip--amber">Arsip Terkunci</span>'
        : (y.is_active
            ? '<span class="grd-chip grd-chip--emerald">Tahun Aktif</span>'
            : '<span class="grd-chip grd-chip--slate">Non-Aktif</span>');
      const openBtn = '<button type="button" class="grd-btn grd-btn--secondary" style="min-height:32px;padding:0 10px;font-size:12px;" onclick="selectGradesAcademicYear(\'' + esc(y.academic_year_id) + '\')">Buka</button>';
      const archBtn = y.is_archived
        ? '<button type="button" class="grd-btn grd-btn--secondary" style="min-height:32px;padding:0 10px;font-size:12px;" onclick="toggleGradesYearArchive(\'' + esc(y.academic_year_id) + '\', false)">Buka Kunci</button>'
        : '<button type="button" class="grd-btn grd-btn--amber" style="min-height:32px;padding:0 10px;font-size:12px;" onclick="toggleGradesYearArchive(\'' + esc(y.academic_year_id) + '\', true)">Arsipkan &amp; Kunci</button>';
      const actBtn = !y.is_active
        ? '<button type="button" class="grd-btn grd-btn--soft" style="min-height:32px;padding:0 10px;font-size:12px;" onclick="activateGradesAcademicYear(\'' + esc(y.academic_year_id) + '\')">Jadikan Aktif</button>'
        : '';
      return '<div class="grd-year-item' + itemCls + '">' +
        '<div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<strong style="font-size:14px;color:#0f172a;">' + esc(y.academic_year_id) + '</strong>' +
            statusChip +
          '</div>' +
          '<div style="font-size:12px;color:#475569;margin-top:3px;">' +
            esc(y.name || ('Tahun Ajaran ' + y.academic_year_id)) + ' &bull; ' +
            Number(y.total_students || 0) + ' siswa &bull; ' +
            Number(y.total_grades || 0).toLocaleString('id-ID') + ' nilai tersimpan' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + openBtn + actBtn + archBtn + '</div>' +
      '</div>';
    }).join('');
  }

  function openGradesYearManagerModal() {
    const ov = state.overview;
    if (!ov || !ov.viewer || !ov.viewer.is_admin) return;
    const modal = document.getElementById('gradesYearArchiveModal');
    const idEl = document.getElementById('grdNewYearId');
    const nameEl = document.getElementById('grdNewYearName');

    // Suggest next sequential academic year (e.g., 2026/2027 -> 2027/2028)
    const years = ov.academic_years || [];
    if (idEl && years.length > 0) {
      const maxStart = Math.max.apply(null, years.map(function (y) { return parseInt(String(y.academic_year_id).split('/')[0], 10) || 2026; }));
      const nextId = (maxStart + 1) + '/' + (maxStart + 2);
      idEl.value = nextId;
      if (nameEl) nameEl.value = 'Tahun Ajaran ' + nextId;
    }

    renderYearArchiveList(years);
    if (modal) modal.style.display = 'flex';
  }

  window.closeGradesYearManagerModal = function () {
    const modal = document.getElementById('gradesYearArchiveModal');
    if (modal) modal.style.display = 'none';
  };

  window.selectGradesAcademicYear = function (yearId) {
    window.closeGradesYearManagerModal();
    state.academicYearId = yearId;
    state.selectedStudentId = '';
    loadGradesOverview({ stayOnScreen: true });
  };

  window.createNewGradesAcademicYear = function () {
    const idEl = document.getElementById('grdNewYearId');
    const nameEl = document.getElementById('grdNewYearName');
    const setActiveEl = document.getElementById('grdNewYearSetActive');
    const archPrevEl = document.getElementById('grdNewYearArchivePrev');
    const copySubjEl = document.getElementById('grdNewYearCopySubjects');
    const btn = document.getElementById('grdCreateYearBtn');

    const newYearId = idEl ? idEl.value.trim() : '';
    if (!/^\d{4}\/\d{4}$/.test(newYearId)) {
      alert('Format Tahun Ajaran harus YYYY/YYYY, contoh: 2027/2028.');
      if (idEl) idEl.focus();
      return;
    }

    if (btn) btn.disabled = true;
    const activeYr = state.overview && state.overview.active_academic_year ? state.overview.active_academic_year.academic_year_id : '';
    simataClient
      .withSuccessHandler(function (res) {
        if (btn) btn.disabled = false;
        alert((res && res.message) || ('Tahun Ajaran ' + newYearId + ' berhasil ditambahkan.'));
        if (res && res.data && Array.isArray(res.data.academic_years)) {
          renderYearArchiveList(res.data.academic_years);
        }
        state.academicYearId = newYearId;
        loadGradesOverview({ stayOnScreen: true });
      })
      .withFailureHandler(function (err) {
        if (btn) btn.disabled = false;
        alert('Gagal menambah tahun ajaran: ' + (err && err.message ? err.message : err));
      })
      .createGradesAcademicYear({
        academic_year_id: newYearId,
        name: nameEl ? nameEl.value.trim() : ('Tahun Ajaran ' + newYearId),
        set_active: setActiveEl ? setActiveEl.checked : true,
        archive_previous: archPrevEl ? archPrevEl.checked : false,
        copy_subjects_from_year: (copySubjEl && copySubjEl.checked) ? activeYr : ''
      });
  };

  window.toggleGradesYearArchive = function (yearId, shouldArchive) {
    const msg = shouldArchive
      ? 'Arsipkan dan kunci Tahun Ajaran ' + yearId + '? Nilai lama tetap bisa dilihat, diekspor, dan dicetak tetapi tidak dapat diubah sembarangan.'
      : 'Buka kunci arsip Tahun Ajaran ' + yearId + ' sementara agar nilai dapat direvisi?';
    if (!confirm(msg)) return;
    simataClient
      .withSuccessHandler(function (res) {
        alert((res && res.message) || 'Status arsip diperbarui.');
        if (res && res.data && Array.isArray(res.data.academic_years)) {
          renderYearArchiveList(res.data.academic_years);
        }
        loadGradesOverview({ stayOnScreen: true });
      })
      .withFailureHandler(function (err) {
        alert('Gagal memperbarui status arsip: ' + (err && err.message ? err.message : err));
      })
      .setGradesYearArchive({
        academic_year_id: yearId,
        is_archived: Boolean(shouldArchive)
      });
  };

  window.activateGradesAcademicYear = function (yearId) {
    if (!confirm('Jadikan Tahun Ajaran ' + yearId + ' sebagai Tahun Ajaran Aktif di SIMATA?')) return;
    simataClient
      .withSuccessHandler(function (res) {
        alert((res && res.message) || ('Tahun Ajaran ' + yearId + ' diaktifkan.'));
        if (res && res.data && Array.isArray(res.data.academic_years)) {
          renderYearArchiveList(res.data.academic_years);
        }
        state.academicYearId = yearId;
        loadGradesOverview({ stayOnScreen: true });
      })
      .withFailureHandler(function (err) {
        alert('Gagal mengaktifkan tahun ajaran: ' + (err && err.message ? err.message : err));
      })
      .activateGradesAcademicYear({ academic_year_id: yearId });
  };

  window.closeGradesPasteModal = function () {
    const modal = document.getElementById('gradesPasteModal');
    if (modal) modal.style.display = 'none';
  };

  window.applyGradesExcelPaste = function () {
    const ta = document.getElementById('grdPasteTextarea');
    if (!ta || !state.overview) return;
    const lines = String(ta.value || '').replace(/\r\n/g, '\n').split('\n').map(function (l) { return l.trim(); });
    while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    if (lines.length === 0) {
      window.closeGradesPasteModal();
      return;
    }

    const matrix = state.overview.matrix || [];
    let applied = 0;
    for (let i = 0; i < Math.min(lines.length, matrix.length); i++) {
      const cellVal = lines[i].split('\t')[0].trim();
      const sid = matrix[i].student_id;
      if (!state.draftScores[sid]) state.draftScores[sid] = { scoreStr: '', remarks: '' };
      if (cellVal !== '') {
        const parsed = parseInputScore(cellVal);
        if (!Number.isNaN(parsed) && parsed !== null) {
          state.draftScores[sid].scoreStr = fmtScore(parsed, 2);
          applied++;
        }
      }
    }
    state.dirty = true;
    state.lastChangeSource = 'PASTE_EXCEL';
    window.closeGradesPasteModal();
    renderInputMasteryStrip();
    renderInputGridRows();
    renderMobileGradesViews();
    notifyGradeFeedback('info', 'Nilai Excel Diterapkan', 'Berhasil menempelkan ' + applied + ' baris nilai dari Excel. Klik "Simpan Nilai" untuk menyimpan ke database.');
  };

  window.__simataSyncGradesCalendarBanner = function (banners) {
    const el = document.getElementById('grdCalendarExamBanner');
    if (!el) return;
    const list = Array.isArray(banners) ? banners : (Array.isArray(window.__simataCalendarExamBanners) ? window.__simataCalendarExamBanners : []);
    const active = list.find(function (b) { return b.assessment_type === state.periodCode; }) || list[0] || null;
    if (!active) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    const dUntil = Number(active.days_until || 0);
    const cd = dUntil <= 0 ? 'Sedang / Hari Ini' : ('H-' + dUntil);
    const rangeTxt = active.start_date === active.end_date ? active.start_date : (active.start_date + ' s.d. ' + active.end_date);
    el.style.display = 'flex';
    el.innerHTML =
      '<div><strong>Kalender Akademik (' + esc(cd) + '):</strong> ' + esc(active.title) + ' &bull; ' + esc(rangeTxt) + '</div>' +
      '<button type="button" class="grd-btn grd-btn--secondary grd-btn--compact" onclick="if(typeof showCalendarView===\'function\')showCalendarView({date:\'' + esc(active.start_date) + '\'});">Lihat di Kalender &rarr;</button>';
  };

  window.__simataOpenGradesModule = function (opts) {
    bindEventsOnce();
    bindMobileEventsOnce();
    if (opts && typeof opts === 'object' && opts.tab) {
      state.pendingOpenOpts = opts;
    }
    loadGradesOverview();
  };
})(window);
