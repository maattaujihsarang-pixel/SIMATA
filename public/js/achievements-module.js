/**
 * SIMATA — Menu Prestasi Siswa (SMT-PRESTASI-001)
 * - Tanpa Poin & Tanpa Alur Menunggu/Verifikasi (Admin/Guru input langsung sah)
 * - Terintegrasi ke Rapor Siswa (KHS), Data Siswa, Data Guru, Dashboard, & Cetak/Excel Resmi
 * - Mobile (<= 768px): Tampilan ringkas standar SIMATA, tanpa tombol cetak
 */
(function initAchievementsModuleController(window, document) {
  'use strict';

  const state = {
    initialized: false,
    loading: false,
    activeTab: 'list', // 'list' | 'leaderboard' | 'coaches'
    academicYearId: '',
    page: 1,
    pageSize: 10,
    filters: {
      class_id: '',
      student_id: '',
      coach_teacher_id: '',
      category: '',
      level: '',
      search: ''
    },
    overview: null,
    editingId: null,
    removeCertFlag: false,
    certPreviewUrl: null,
    pendingOpenOpts: null
  };

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'S';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatShortNis(nis) {
    const raw = String(nis || '').trim();
    if (!raw) return '';
    return raw.length > 8 ? `NIS ...${raw.slice(-5)}` : `NIS ${raw}`;
  }

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, isError = false) {
    if (typeof window.showToast === 'function') {
      window.showToast(isError ? 'error' : 'success', isError ? 'Gagal' : 'Berhasil', message);
      return;
    }
    if (typeof window.showNotificationToast === 'function') {
      window.showNotificationToast(message, isError ? 'error' : 'success');
      return;
    }
    if (isError) window.alert(message);
  }

  function getWibToday() {
    if (typeof window.getWibTodayISODate === 'function') return window.getWibTodayISODate();
    const now = new Date();
    const wib = new Date(now.getTime() + 7 * 3600 * 1000);
    return wib.toISOString().slice(0, 10);
  }

  function formatDateId(iso) {
    if (!iso) return '-';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parseInt(parts[2], 10)} ${months[mIdx] || parts[1]} ${parts[0]}`;
  }

  function syncMobileBodyFlag(active) {
    const isMob = typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 768px)').matches
      : (window.innerWidth <= 768);
    if (active && isMob) {
      document.body.classList.add('ach-mob-hide-fab');
    } else {
      document.body.classList.remove('ach-mob-hide-fab');
    }
  }

  function levelBadgeHtml(item) {
    const tone = item.level_tone || 'emerald';
    return `<span class="ach-badge ach-badge--${esc(tone)}">${esc(item.level_label || item.level)}</span>`;
  }

  function categoryBadgeHtml(item) {
    const tone = item.category_tone || 'slate';
    return `<span class="ach-badge ach-badge--${esc(tone)}">${esc(item.category_label || item.category)}</span>`;
  }

  async function loadOverview() {
    if (!window.simataClient || typeof window.simataClient.getAchievementsOverview !== 'function') return;
    state.loading = true;
    try {
      const res = await window.simataClient.getAchievementsOverview({
        academic_year_id: state.academicYearId || '',
        class_id: state.filters.class_id || '',
        student_id: state.filters.student_id || '',
        coach_teacher_id: state.filters.coach_teacher_id || '',
        category: state.filters.category || '',
        level: state.filters.level || '',
        search: state.filters.search || ''
      });
      state.overview = res.data || {};
      if (!state.academicYearId && state.overview.selected_academic_year_id) {
        state.academicYearId = state.overview.selected_academic_year_id;
      }
      renderAll();
      if (state.pendingOpenOpts) {
        const opts = state.pendingOpenOpts;
        state.pendingOpenOpts = null;
        applyOpenOpts(opts);
      }
    } catch (err) {
      showToast(err.message || 'Gagal memuat data prestasi siswa.', true);
    } finally {
      state.loading = false;
    }
  }

  function applyOpenOpts(opts) {
    if (!opts || typeof opts !== 'object') return;
    if (opts.tab === 'leaderboard' || opts.tab === 'coaches' || opts.tab === 'list') {
      state.activeTab = opts.tab;
      renderAll();
    }
    if (opts.openCreateModal) {
      openFormModal(null, opts.studentId || '');
      return;
    }
    if (opts.studentId && state.filters.student_id !== opts.studentId) {
      state.filters.student_id = opts.studentId;
      state.page = 1;
      loadOverview();
    }
  }

  function renderYearOptions(selectEl) {
    const ov = state.overview;
    if (!selectEl || !ov) return;
    const years = ov.academic_years || [];
    const cur = state.academicYearId || ov.selected_academic_year_id || '2026/2027';
    let html = years.map((y) => {
      const sel = y.academic_year_id === cur ? ' selected' : '';
      return `<option value="${esc(y.academic_year_id)}"${sel}>${esc(y.academic_year_id)}</option>`;
    }).join('');
    html += `<option value="ALL"${cur === 'ALL' ? ' selected' : ''}>Semua Tahun</option>`;
    selectEl.innerHTML = html;
  }

  function populateFilters() {
    const ov = state.overview;
    if (!ov) return;

    renderYearOptions(document.getElementById('achYearSelect'));
    renderYearOptions(document.getElementById('achMobYearSelect'));

    const catSel = document.getElementById('achFilterCategory');
    if (catSel) {
      const curCat = state.filters.category || '';
      catSel.innerHTML = '<option value="">Semua Kategori</option>' +
        (ov.categories || []).map((c) =>
          `<option value="${esc(c.code)}"${c.code === curCat ? ' selected' : ''}>${esc(c.label)}</option>`
        ).join('');
    }

    const lvlSel = document.getElementById('achFilterLevel');
    if (lvlSel) {
      const curLvl = state.filters.level || '';
      lvlSel.innerHTML = '<option value="">Semua Tingkat</option>' +
        (ov.levels || []).map((l) =>
          `<option value="${esc(l.code)}"${l.code === curLvl ? ' selected' : ''}>${esc(l.label)}</option>`
        ).join('');
    }

    const clsSel = document.getElementById('achFilterClass');
    if (clsSel) {
      const curCls = state.filters.class_id || '';
      clsSel.innerHTML = '<option value="">Semua Kelas</option>' +
        (ov.classes || []).map((c) =>
          `<option value="${esc(c.class_id)}"${c.class_id === curCls ? ' selected' : ''}>${esc(c.class_name)}</option>`
        ).join('');
    }

    const mobChips = document.getElementById('achMobCatChips');
    if (mobChips) {
      const curCat = state.filters.category || '';
      const chips = [{ code: '', label: 'Semua' }].concat(ov.categories || []);
      mobChips.innerHTML = chips.map((c) =>
        `<button type="button" class="ach-mob-chip${c.code === curCat ? ' is-active' : ''}" data-ach-mob-cat="${esc(c.code)}">${esc(c.label)}</button>`
      ).join('');
    }
  }

  function renderAll() {
    const ov = state.overview;
    if (!ov) return;

    const canManage = Boolean(ov.viewer && ov.viewer.can_manage);
    const isParent = Boolean(ov.viewer && ov.viewer.is_parent);

    // Role controls
    const addBtn = document.getElementById('achAddBtn');
    if (addBtn) addBtn.style.display = canManage ? 'inline-flex' : 'none';
    const mobAddBtn = document.getElementById('achMobAddBtn');
    if (mobAddBtn) mobAddBtn.style.display = canManage ? 'inline-flex' : 'none';
    const exportBtn = document.getElementById('achExportExcelBtn');
    if (exportBtn) exportBtn.style.display = isParent ? 'none' : 'inline-flex';
    const printBtn = document.getElementById('achPrintRekapBtn');
    if (printBtn) printBtn.style.display = isParent ? 'none' : 'inline-flex';
    const roPill = document.getElementById('achParentReadonlyPill');
    if (roPill) roPill.style.display = isParent ? 'inline-flex' : 'none';

    populateFilters();

    // Active tab sync ('list' | 'leaderboard' | 'coaches')
    const curTab = (state.activeTab === 'leaderboard' || state.activeTab === 'coaches') ? state.activeTab : 'list';
    document.querySelectorAll('#achievementsContent [data-ach-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-ach-tab') === curTab);
    });

    const dtListPanel = document.getElementById('achDesktopListPanel');
    const dtLbPanel = document.getElementById('achDesktopLeaderboardPanel');
    const dtCoachPanel = document.getElementById('achDesktopCoachPanel');
    if (dtListPanel) dtListPanel.style.display = curTab === 'list' ? 'block' : 'none';
    if (dtLbPanel) dtLbPanel.style.display = curTab === 'leaderboard' ? 'block' : 'none';
    if (dtCoachPanel) dtCoachPanel.style.display = curTab === 'coaches' ? 'block' : 'none';

    const mobListPanel = document.getElementById('achMobListPanel');
    const mobLbPanel = document.getElementById('achMobLeaderboardPanel');
    const mobCoachPanel = document.getElementById('achMobCoachPanel');
    if (mobListPanel) mobListPanel.style.display = curTab === 'list' ? 'block' : 'none';
    if (mobLbPanel) mobLbPanel.style.display = curTab === 'leaderboard' ? 'block' : 'none';
    if (mobCoachPanel) mobCoachPanel.style.display = curTab === 'coaches' ? 'block' : 'none';

    const clearBanner = document.getElementById('achStudentFilterBanner');
    if (clearBanner) {
      if (state.filters.student_id || state.filters.coach_teacher_id) {
        const parts = [];
        if (state.filters.student_id) {
          const stObj = (ov.students || []).find((s) => s.student_id === state.filters.student_id);
          parts.push(`Siswa: <strong>${esc(stObj ? stObj.name : state.filters.student_id)}</strong>`);
        }
        if (state.filters.coach_teacher_id) {
          const tObj = (ov.teachers || []).find((t) => t.teacher_id === state.filters.coach_teacher_id);
          parts.push(`Pembimbing: <strong>${esc(tObj ? tObj.name : state.filters.coach_teacher_id)}</strong>`);
        }
        clearBanner.style.display = 'flex';
        clearBanner.innerHTML =
          `<span>Filter aktif (${parts.join(' &bull; ')})</span>` +
          `<button type="button" class="ach-btn ach-btn--compact" data-ach-clear-student="1">Tampilkan Semua</button>`;
      } else {
        clearBanner.style.display = 'none';
      }
    }

    renderKpis();
    renderDesktopList();
    renderDesktopLeaderboard();
    renderCoachTab();
    renderMobileViews();
  }

  function renderKpis() {
    const ov = state.overview || {};
    const s = ov.summary || {};

    const elTotal = document.getElementById('achKpiTotal');
    const elTotalSub = document.getElementById('achKpiTotalSub');
    const elStu = document.getElementById('achKpiStudents');
    const elHigh = document.getElementById('achKpiHighLevel');
    const elTopCat = document.getElementById('achKpiTopCat');
    const elTopCatSub = document.getElementById('achKpiTopCatSub');

    if (elTotal) elTotal.textContent = String(s.total_achievements || 0);
    if (elTotalSub) elTotalSub.textContent = `+${s.this_month_count || 0} bulan ini`;
    if (elStu) elStu.textContent = `${s.distinct_students || 0} Siswa`;
    if (elHigh) elHigh.textContent = `${s.high_level_count || 0} Capaian`;
    if (elTopCat) elTopCat.textContent = s.top_category ? s.top_category.label : '-';
    if (elTopCatSub) elTopCatSub.textContent = s.top_category ? `${s.top_category.count} prestasi tercatat` : 'Belum ada data';

    const mTotal = document.getElementById('achMobKpiTotal');
    const mStu = document.getElementById('achMobKpiStudents');
    const mHigh = document.getElementById('achMobKpiHigh');
    if (mTotal) mTotal.textContent = String(s.total_achievements || 0);
    if (mStu) mStu.textContent = String(s.distinct_students || 0);
    if (mHigh) mHigh.textContent = String(s.high_level_count || 0);
  }

  function renderDesktopList() {
    const ov = state.overview || {};
    const items = ov.items || [];
    const canManage = Boolean(ov.viewer && ov.viewer.can_manage);
    const tbody = document.getElementById('achTableBody');
    const countLbl = document.getElementById('achListCountLabel');
    const counterEl = document.getElementById('achListCounter');
    const pagEl = document.getElementById('achListPagination');

    const total = items.length;
    const pageSize = state.pageSize || 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;
    const startIdx = (state.page - 1) * pageSize;
    const pageItems = items.slice(startIdx, startIdx + pageSize);

    if (countLbl) countLbl.textContent = `${total} catatan`;
    if (counterEl) {
      counterEl.textContent = total === 0
        ? 'Menampilkan 0\u20130 dari 0 catatan'
        : `Menampilkan ${startIdx + 1}\u2013${Math.min(startIdx + pageItems.length, total)} dari ${total} catatan`;
    }

    if (pagEl) {
      if (totalPages <= 1) {
        pagEl.innerHTML = '';
      } else {
        let pHtml = `<button type="button" class="ach-page-btn" data-ach-page="${state.page - 1}"${state.page <= 1 ? ' disabled' : ''}>&lsaquo; Sebelumnya</button>`;
        for (let p = 1; p <= totalPages; p++) {
          pHtml += `<button type="button" class="ach-page-btn${p === state.page ? ' is-active' : ''}" data-ach-page="${p}">${p}</button>`;
        }
        pHtml += `<button type="button" class="ach-page-btn" data-ach-page="${state.page + 1}"${state.page >= totalPages ? ' disabled' : ''}>Berikutnya &rsaquo;</button>`;
        pagEl.innerHTML = pHtml;
      }
    }

    if (tbody) {
      if (pageItems.length === 0) {
        tbody.innerHTML =
          `<tr><td colspan="7"><div class="ach-empty-box">` +
            `<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4a2 2 0 0 0-2 2v1a3 3 0 0 0 3 3h2M17 6h3a2 2 0 0 1 2 2v1a3 3 0 0 1-3 3h-2"/></svg>` +
            `<div><strong>Belum ada catatan prestasi</strong></div>` +
            `<div style="font-size:12px;">${canManage ? 'Klik tombol "+ Catat Prestasi" untuk menambahkan capaian siswa.' : 'Belum ada catatan prestasi pada filter ini.'}</div>` +
          `</div></td></tr>`;
      } else {
        tbody.innerHTML = pageItems.map((it, i) => {
          const rowNo = startIdx + i + 1;
          const shortNis = formatShortNis(it.student_nis);
          const certBtn = it.has_certificate
            ? `<button type="button" class="ach-action-ico is-cert" title="Lihat Sertifikat / Piagam" aria-label="Lihat Sertifikat / Piagam" data-ach-preview-cert="${esc(it.achievement_id)}">` +
                `<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15l2 2 4-4"/></svg>` +
              `</button>`
            : '';
          const printCertBtn = `<button type="button" class="ach-action-ico is-print ach-btn-print-cert" title="Cetak Surat Keterangan Prestasi" aria-label="Cetak Surat Keterangan Prestasi" data-ach-print-single="${esc(it.achievement_id)}">` +
            `<svg viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>` +
          `</button>`;
          const editBtns = canManage
            ? `<button type="button" class="ach-action-ico is-edit" title="Edit Prestasi" aria-label="Edit Prestasi" data-ach-edit="${esc(it.achievement_id)}">` +
                `<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>` +
              `</button>` +
              `<button type="button" class="ach-action-ico is-delete" title="Hapus Prestasi" aria-label="Hapus Prestasi" data-ach-delete="${esc(it.achievement_id)}">` +
                `<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>` +
              `</button>`
            : '';

          return `<tr>` +
            `<td style="text-align:center;font-weight:700;color:#64748b;">${rowNo}</td>` +
            `<td>` +
              `<div class="ach-stu-flex">` +
                `<div class="ach-stu-avatar" aria-hidden="true">${esc(getInitials(it.student_name))}</div>` +
                `<div class="ach-stu-cell">` +
                  `<button type="button" class="ach-stu-name-btn" data-ach-filter-student="${esc(it.student_id)}">${esc(it.student_name)}</button>` +
                  `<span class="ach-stu-meta">${esc(it.class_name)}${shortNis ? ' &bull; ' + esc(shortNis) : ''}</span>` +
                `</div>` +
              `</div>` +
            `</td>` +
            `<td>` +
              `<div class="ach-title-cell">` +
                `<span class="ach-item-title">${esc(it.title)}</span>` +
                `<span class="ach-item-sub">${esc(it.organizer || 'Madrasah Aliyah At-Taujih')} &bull; ${esc(formatDateId(it.achievement_date))}${it.coach_teacher_name ? ' &bull; Pembimbing: ' + esc(it.coach_teacher_name) : ''}</span>` +
              `</div>` +
            `</td>` +
            `<td>${categoryBadgeHtml(it)}</td>` +
            `<td>${levelBadgeHtml(it)}</td>` +
            `<td><span class="ach-rank-pill">${esc(it.rank_label)}</span></td>` +
            `<td><div class="ach-row-actions">${certBtn}${printCertBtn}${editBtns}</div></td>` +
          `</tr>`;
        }).join('');
      }
    }
  }

  function renderCoachTab() {
    const ov = state.overview || {};
    const coaches = ov.coach_leaderboard || [];
    const tbody = document.getElementById('achCoachTableBody');
    const mobHost = document.getElementById('achMobCoachHost');

    if (tbody) {
      if (coaches.length === 0) {
        tbody.innerHTML =
          `<tr><td colspan="5"><div class="ach-empty-box">` +
            `<div><strong>Belum ada guru pembimbing tercatat</strong></div>` +
            `<div style="font-size:12px;">Isi kolom Guru Pembimbing saat mencatat prestasi untuk melihat rekap pembimbing di sini.</div>` +
          `</div></td></tr>`;
      } else {
        tbody.innerHTML = coaches.map((c, idx) =>
          `<tr>` +
            `<td style="text-align:center;font-weight:800;color:#64748b;">#${idx + 1}</td>` +
            `<td>` +
              `<div class="ach-stu-flex">` +
                `<div class="ach-stu-avatar" aria-hidden="true">${esc(getInitials(c.coach_teacher_name))}</div>` +
                `<div style="font-weight:700;color:#0f172a;">${esc(c.coach_teacher_name)}</div>` +
              `</div>` +
            `</td>` +
            `<td><span class="ach-count-pill">${c.total_guided} Binaan</span></td>` +
            `<td><span class="ach-badge ach-badge--gold">${esc(c.highest_level_label)}</span></td>` +
            `<td style="text-align:right;">` +
              `<button type="button" class="ach-pill-btn is-edit" data-ach-filter-coach="${esc(c.coach_teacher_id)}">Lihat Prestasi &rarr;</button>` +
            `</td>` +
          `</tr>`
        ).join('');
      }
    }

    if (mobHost) {
      if (coaches.length === 0) {
        mobHost.innerHTML = `<div class="ach-card"><div class="ach-empty-box"><div><strong>Belum ada guru pembimbing</strong></div></div></div>`;
      } else {
        mobHost.innerHTML =
          `<div class="ach-card"><div class="ach-top-list">` +
            coaches.map((c, idx) =>
              `<div class="ach-top-item" data-ach-filter-coach="${esc(c.coach_teacher_id)}">` +
                `<div class="ach-top-medal ${idx < 3 ? 'rank-' + (idx + 1) : 'rank-other'}">#${idx + 1}</div>` +
                `<div class="ach-top-info">` +
                  `<div class="ach-top-name">${esc(c.coach_teacher_name)}</div>` +
                  `<div class="ach-top-sub">Tertinggi: ${esc(c.highest_level_label)}</div>` +
                `</div>` +
                `<div class="ach-top-count">${c.total_guided} Binaan</div>` +
              `</div>`
            ).join('') +
          `</div></div>`;
      }
    }
  }

  function renderPodiumHtml(top3) {
    if (!top3 || top3.length === 0) return '';
    // Order: #2, #1, #3 (or available slots)
    const first = top3[0];
    const second = top3[1];
    const third = top3[2];
    const slots = [];
    if (second) slots.push(second);
    if (first) slots.push(first);
    if (third) slots.push(third);

    return `<div class="ach-podium">` + slots.map((r) => {
      const isFirst = r.rank === 1;
      const medalCls = `rank-${r.rank}`;
      return `<div class="ach-podium-slot${isFirst ? ' is-first' : ''}" data-ach-filter-student="${esc(r.student_id)}">` +
        `<div class="ach-top-medal ${medalCls}">#${r.rank}</div>` +
        `<div class="ach-podium-name">${esc(r.student_name)}</div>` +
        `<div class="ach-podium-class">${esc(r.class_name)}</div>` +
        `<div class="ach-podium-stat">${r.total_achievements} Prestasi</div>` +
        `<div class="ach-podium-lvl">${esc(r.highest_level_label)}</div>` +
      `</div>`;
    }).join('') + `</div>`;
  }

  function renderDesktopLeaderboard() {
    const ov = state.overview || {};
    const lb = ov.leaderboard || [];
    const podiumHost = document.getElementById('achLbPodiumHost');
    const tbody = document.getElementById('achLbTableBody');
    const classHost = document.getElementById('achClassLbHost');

    if (podiumHost) {
      podiumHost.innerHTML = renderPodiumHtml(lb.slice(0, 3));
    }

    if (tbody) {
      if (lb.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:28px;color:#64748b;">Belum ada data prestasi untuk disusun peringkatnya.</td></tr>`;
      } else {
        tbody.innerHTML = lb.map((r) =>
          `<tr>` +
            `<td style="text-align:center;font-weight:800;">#${r.rank}</td>` +
            `<td>` +
              `<button type="button" class="ach-stu-name-btn" data-ach-filter-student="${esc(r.student_id)}">${esc(r.student_name)}</button>` +
              `<div class="ach-stu-meta">${esc(r.class_name)}</div>` +
            `</td>` +
            `<td style="font-weight:700;color:#135d3b;">${r.total_achievements} Prestasi</td>` +
            `<td>${esc(r.highest_level_label)}</td>` +
            `<td style="font-size:12px;color:#475569;">${esc(r.level_summary || '-')}</td>` +
          `</tr>`
        ).join('');
      }
    }

    if (classHost) {
      const clsList = ov.class_leaderboard || [];
      if (clsList.length === 0) {
        classHost.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:14px;">Belum ada data prestasi per kelas.</div>`;
      } else {
        classHost.innerHTML = `<div class="ach-top-list">` + clsList.map((c, idx) =>
          `<div class="ach-top-item" data-ach-filter-class="${esc(c.class_id)}">` +
            `<div class="ach-top-medal rank-${idx < 3 ? idx + 1 : 'other'}">#${idx + 1}</div>` +
            `<div class="ach-top-info">` +
              `<div class="ach-top-name">${esc(c.class_name)}</div>` +
              `<div class="ach-top-sub">${c.distinct_students} siswa berprestasi</div>` +
            `</div>` +
            `<div class="ach-top-count">${c.total_achievements} Prestasi</div>` +
          `</div>`
        ).join('') + `</div>`;
      }
    }
  }

  function renderMobileViews() {
    const ov = state.overview || {};
    const items = ov.items || [];
    const lb = ov.leaderboard || [];
    const canManage = Boolean(ov.viewer && ov.viewer.can_manage);

    const listHost = document.getElementById('achMobListHost');
    if (listHost) {
      if (items.length === 0) {
        listHost.innerHTML =
          `<div class="ach-card"><div class="ach-empty-box">` +
            `<div><strong>Belum ada catatan prestasi</strong></div>` +
            `<div style="font-size:12px;">${canManage ? 'Ketuk tombol "+ Tambah" di kanan atas untuk mencatat prestasi siswa.' : 'Belum ada data prestasi.'}</div>` +
          `</div></div>`;
      } else {
        listHost.innerHTML = items.map((it) => {
          const certChip = it.has_certificate
            ? `<button type="button" class="ach-badge ach-badge--emerald" style="border:none;cursor:pointer;" data-ach-preview-cert="${esc(it.achievement_id)}">Sertifikat &check;</button>`
            : '';
          const actionBtns = canManage
            ? `<div style="display:flex;gap:6px;">` +
                `<button type="button" class="ach-btn ach-btn--compact" data-ach-edit="${esc(it.achievement_id)}">Edit</button>` +
                `<button type="button" class="ach-btn ach-btn--compact ach-btn--danger" data-ach-delete="${esc(it.achievement_id)}">Hapus</button>` +
              `</div>`
            : '';

          return `<article class="ach-mob-card">` +
            `<div class="ach-mob-card-top">` +
              `<div class="ach-mob-medal-ico" aria-hidden="true">` +
                `<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/></svg>` +
              `</div>` +
              `<div style="min-width:0;flex:1;">` +
                `<div class="ach-mob-card-meta">${esc(it.student_name)} &bull; ${esc(it.class_name)}</div>` +
                `<div class="ach-mob-card-title">${esc(it.title)}</div>` +
              `</div>` +
            `</div>` +
            `<div class="ach-mob-card-badges">` +
              categoryBadgeHtml(it) +
              levelBadgeHtml(it) +
              `<span class="ach-rank-pill">${esc(it.rank_label)}</span>` +
              certChip +
            `</div>` +
            `<div class="ach-mob-card-foot">` +
              `<span>${esc(formatDateId(it.achievement_date))}${it.coach_teacher_name ? ' &bull; ' + esc(it.coach_teacher_name) : ''}</span>` +
              actionBtns +
            `</div>` +
          `</article>`;
        }).join('');
      }
    }

    const mobLbHost = document.getElementById('achMobLeaderboardHost');
    if (mobLbHost) {
      if (lb.length === 0) {
        mobLbHost.innerHTML = `<div class="ach-card"><div class="ach-empty-box"><div><strong>Belum ada peringkat</strong></div></div></div>`;
      } else {
        mobLbHost.innerHTML =
          `<div class="ach-card">` +
            renderPodiumHtml(lb.slice(0, 3)) +
            `<div class="ach-top-list">` +
              lb.map((r) =>
                `<div class="ach-top-item" data-ach-filter-student="${esc(r.student_id)}">` +
                  `<div class="ach-top-medal ${r.rank <= 3 ? 'rank-' + r.rank : 'rank-other'}">#${r.rank}</div>` +
                  `<div class="ach-top-info">` +
                    `<div class="ach-top-name">${esc(r.student_name)}</div>` +
                    `<div class="ach-top-sub">${esc(r.class_name)} &bull; ${esc(r.level_summary || r.highest_level_label)}</div>` +
                  `</div>` +
                  `<div class="ach-top-count">${r.total_achievements} Prestasi</div>` +
                `</div>`
              ).join('') +
            `</div>` +
          `</div>`;
      }
    }
  }

  function populateFormDropdowns(preselectStudentId) {
    const ov = state.overview || {};
    const clsSel = document.getElementById('achFormClassFilter');
    const stuSel = document.getElementById('achFormStudent');
    const catSel = document.getElementById('achFormCategory');
    const lvlSel = document.getElementById('achFormLevel');
    const coachSel = document.getElementById('achFormCoach');
    const yrSel = document.getElementById('achFormYear');

    const students = ov.students || [];
    const targetStu = students.find((s) => s.student_id === preselectStudentId);
    const defaultClassId = targetStu ? (targetStu.class_id || '') : '';

    if (clsSel) {
      clsSel.innerHTML = '<option value="">Semua Kelas</option>' +
        (ov.classes || []).map((c) =>
          `<option value="${esc(c.class_id)}"${c.class_id === defaultClassId ? ' selected' : ''}>${esc(c.class_name)}</option>`
        ).join('');
    }

    renderFormStudentOptions(defaultClassId, preselectStudentId);

    if (catSel) {
      catSel.innerHTML = (ov.categories || []).map((c) =>
        `<option value="${esc(c.code)}">${esc(c.label)}</option>`
      ).join('');
    }

    if (lvlSel) {
      lvlSel.innerHTML = (ov.levels || []).map((l) =>
        `<option value="${esc(l.code)}">${esc(l.label)}</option>`
      ).join('');
    }

    if (coachSel) {
      coachSel.innerHTML = '<option value="">-- Tanpa Pembimbing Khusus --</option>' +
        (ov.teachers || []).map((t) =>
          `<option value="${esc(t.teacher_id)}">${esc(t.name)}</option>`
        ).join('');
    }

    if (yrSel) {
      const years = ov.academic_years || [];
      const curYr = state.academicYearId && state.academicYearId !== 'ALL'
        ? state.academicYearId
        : (ov.active_academic_year?.academic_year_id || '2026/2027');
      yrSel.innerHTML = years.map((y) =>
        `<option value="${esc(y.academic_year_id)}"${y.academic_year_id === curYr ? ' selected' : ''}>${esc(y.academic_year_id)}</option>`
      ).join('');
    }
  }

  function renderFormStudentOptions(classFilterId, selectedStudentId) {
    const stuSel = document.getElementById('achFormStudent');
    if (!stuSel || !state.overview) return;
    const list = (state.overview.students || []).filter((s) => !classFilterId || s.class_id === classFilterId);
    stuSel.innerHTML = '<option value="">-- Pilih Siswa --</option>' +
      list.map((s) =>
        `<option value="${esc(s.student_id)}"${s.student_id === selectedStudentId ? ' selected' : ''}>${esc(s.name)} (${esc(s.class_name || '-')})</option>`
      ).join('');
  }

  function openFormModal(editItem, preselectStudentId) {
    const modal = document.getElementById('achFormModal');
    if (!modal) return;
    if (state.overview?.viewer && !state.overview.viewer.can_manage) return;

    state.editingId = editItem ? editItem.achievement_id : null;
    state.removeCertFlag = false;

    const modalTitle = document.getElementById('achFormModalTitle');
    if (modalTitle) {
      modalTitle.textContent = editItem ? 'Edit Catatan Prestasi Siswa' : 'Catat Prestasi Siswa Baru';
    }

    populateFormDropdowns(editItem ? editItem.student_id : (preselectStudentId || ''));

    const fTitle = document.getElementById('achFormTitle');
    const fCat = document.getElementById('achFormCategory');
    const fLvl = document.getElementById('achFormLevel');
    const fRank = document.getElementById('achFormRank');
    const fOrg = document.getElementById('achFormOrganizer');
    const fDate = document.getElementById('achFormDate');
    const fCoach = document.getElementById('achFormCoach');
    const fDesc = document.getElementById('achFormDescription');
    const fYr = document.getElementById('achFormYear');
    const fFile = document.getElementById('achFormCertFile');

    if (fFile) fFile.value = '';
    if (editItem) {
      if (fTitle) fTitle.value = editItem.title || '';
      if (fCat) fCat.value = editItem.category || 'AKADEMIK';
      if (fLvl) fLvl.value = editItem.level || 'KABUPATEN';
      if (fRank) fRank.value = editItem.rank_label || 'Juara 1';
      if (fOrg) fOrg.value = editItem.organizer || '';
      if (fDate) fDate.value = editItem.achievement_date || getWibToday();
      if (fCoach) fCoach.value = editItem.coach_teacher_id || '';
      if (fDesc) fDesc.value = editItem.description || '';
      if (fYr) fYr.value = editItem.academic_year_id || '2026/2027';
      syncCertUploadUi({
        fileName: editItem.has_certificate ? (editItem.certificate_original_name || 'Sertifikat tersimpan') : 'Belum ada berkas dipilih',
        hintText: editItem.has_certificate
          ? 'Berkas tersimpan. Klik "Ganti Berkas" untuk memperbarui.'
          : 'Opsional: JPG, PNG, atau PDF (maks. 5 MB)',
        hasFile: Boolean(editItem.has_certificate)
      });
    } else {
      if (fTitle) fTitle.value = '';
      if (fCat) fCat.value = 'AKADEMIK';
      if (fLvl) fLvl.value = 'KABUPATEN';
      if (fRank) fRank.value = 'Juara 1';
      if (fOrg) fOrg.value = '';
      if (fDate) fDate.value = getWibToday();
      if (fCoach) fCoach.value = '';
      if (fDesc) fDesc.value = '';
      syncCertUploadUi({
        fileName: 'Belum ada berkas dipilih',
        hintText: 'Opsional: JPG, PNG, atau PDF (maks. 5 MB)',
        hasFile: false
      });
    }

    modal.style.display = 'flex';
  }

  function formatCertFileSize(bytes) {
    const num = Number(bytes || 0);
    if (!Number.isFinite(num) || num <= 0) return '';
    if (num >= 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(num / 1024))} KB`;
  }

  function syncCertUploadUi({ fileName, hintText, hasFile }) {
    const box = document.getElementById('achFormFileBox');
    const nameEl = document.getElementById('achFormCertFileName');
    const infoEl = document.getElementById('achFormCertInfo');
    const pickBtn = document.getElementById('achFormPickCertBtn');
    const rmBtn = document.getElementById('achFormRemoveCertBtn');

    if (box) box.classList.toggle('is-has-file', Boolean(hasFile));
    if (nameEl) nameEl.textContent = fileName || 'Belum ada berkas dipilih';
    if (infoEl) infoEl.textContent = hintText || 'Opsional: JPG, PNG, atau PDF (maks. 5 MB)';
    if (pickBtn) pickBtn.textContent = hasFile ? 'Ganti Berkas' : 'Pilih Berkas';
    if (rmBtn) rmBtn.style.display = hasFile ? 'inline-flex' : 'none';
  }

  function closeFormModal() {
    const modal = document.getElementById('achFormModal');
    if (modal && modal.querySelector('.modal-processing-overlay.active')) return;
    if (modal) modal.style.display = 'none';
    state.editingId = null;
    state.removeCertFlag = false;
  }

  async function submitForm(e) {
    if (e) e.preventDefault();
    const saveBtn = document.getElementById('achFormSubmitBtn');
    const studentId = document.getElementById('achFormStudent')?.value || '';
    const title = (document.getElementById('achFormTitle')?.value || '').trim();
    const category = document.getElementById('achFormCategory')?.value || 'AKADEMIK';
    const level = document.getElementById('achFormLevel')?.value || 'KABUPATEN';
    const rankLabel = (document.getElementById('achFormRank')?.value || 'Juara 1').trim();
    const organizer = (document.getElementById('achFormOrganizer')?.value || '').trim();
    const achievementDate = document.getElementById('achFormDate')?.value || getWibToday();
    const coachId = document.getElementById('achFormCoach')?.value || '';
    const desc = (document.getElementById('achFormDescription')?.value || '').trim();
    const yr = document.getElementById('achFormYear')?.value || '';
    const fileInput = document.getElementById('achFormCertFile');
    const file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

    if (!studentId) { showToast('Silakan pilih siswa terlebih dahulu.', true); return; }
    if (!title) { showToast('Nama lomba / judul prestasi wajib diisi.', true); return; }

    const fd = new FormData();
    fd.append('student_id', studentId);
    fd.append('title', title);
    fd.append('category', category);
    fd.append('level', level);
    fd.append('rank_label', rankLabel || 'Juara 1');
    fd.append('organizer', organizer);
    fd.append('achievement_date', achievementDate);
    fd.append('coach_teacher_id', coachId);
    fd.append('description', desc);
    if (yr) fd.append('academic_year_id', yr);
    if (state.removeCertFlag) fd.append('remove_certificate', 'true');
    if (file) fd.append('certificate', file);

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan...';
    }
    if (typeof window.showModalProcessing === 'function') {
      window.showModalProcessing(
        'achFormModal',
        state.editingId ? 'Menyimpan Perubahan Prestasi...' : 'Menyimpan Prestasi Siswa...',
        'Mohon tunggu sebentar...'
      );
    }
    try {
      if (state.editingId) {
        await window.simataClient.updateAchievement(state.editingId, fd);
        showToast('Catatan prestasi berhasil diperbarui.');
      } else {
        await window.simataClient.createAchievement(fd);
        showToast('Prestasi siswa berhasil disimpan & langsung aktif.');
      }
      if (typeof window.hideModalProcessing === 'function') {
        window.hideModalProcessing('achFormModal');
      }
      closeFormModal();
      await loadOverview();
      refreshDashboardHighlights();
    } catch (err) {
      if (typeof window.hideModalProcessing === 'function') {
        window.hideModalProcessing('achFormModal');
      }
      showToast(err.message || 'Gagal menyimpan prestasi siswa.', true);
    } finally {
      if (typeof window.hideModalProcessing === 'function') {
        window.hideModalProcessing('achFormModal');
      }
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Simpan';
      }
    }
  }

  async function handleDelete(achievementId) {
    const it = (state.overview?.items || []).find((x) => x.achievement_id === achievementId);
    const label = it ? `"${it.title}" (${it.student_name})` : 'catatan prestasi ini';
    if (!window.confirm(`Hapus ${label}? Tindakan ini tidak dapat dibatalkan.`)) return;
    try {
      await window.simataClient.deleteAchievement(achievementId);
      showToast('Catatan prestasi dihapus.');
      await loadOverview();
      refreshDashboardHighlights();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus prestasi.', true);
    }
  }

  async function openCertificatePreview(achievementId) {
    const modal = document.getElementById('achCertPreviewModal');
    const host = document.getElementById('achCertViewerHost');
    const dlLink = document.getElementById('achCertDownloadLink');
    const titleEl = document.getElementById('achCertModalTitle');
    if (!modal || !host) return;

    const it = (state.overview?.items || []).find((x) => x.achievement_id === achievementId);
    if (titleEl) titleEl.textContent = it ? `Sertifikat: ${it.title}` : 'Pratinjau Sertifikat Prestasi';

    host.innerHTML = '<div style="padding:24px;color:#64748b;">Memuat berkas sertifikat...</div>';
    modal.style.display = 'flex';

    try {
      const res = await window.simataClient.fetchAchievementCertificateBlob(achievementId);
      if (state.certPreviewUrl) {
        window.URL.revokeObjectURL(state.certPreviewUrl);
      }
      const objUrl = window.URL.createObjectURL(res.blob);
      state.certPreviewUrl = objUrl;
      if (dlLink) {
        dlLink.href = objUrl;
        dlLink.download = res.filename || 'sertifikat_prestasi';
      }
      if ((res.contentType || '').includes('pdf')) {
        host.innerHTML = `<iframe src="${objUrl}" title="Pratinjau Sertifikat PDF"></iframe>`;
      } else {
        host.innerHTML = `<img src="${objUrl}" alt="Sertifikat Prestasi" />`;
      }
    } catch (err) {
      host.innerHTML = `<div style="padding:24px;color:#dc2626;">${esc(err.message || 'Gagal memuat sertifikat.')}</div>`;
    }
  }

  function closeCertificatePreview() {
    const modal = document.getElementById('achCertPreviewModal');
    if (modal) modal.style.display = 'none';
    if (state.certPreviewUrl) {
      window.URL.revokeObjectURL(state.certPreviewUrl);
      state.certPreviewUrl = null;
    }
  }

  async function handleExportExcel() {
    const ov = state.overview;
    if (!ov || !window.simataClient?.exportFormattedExcel) return;
    const items = ov.items || [];
    if (items.length === 0) {
      showToast('Tidak ada data prestasi untuk diekspor.', true);
      return;
    }
    const yrLabel = state.academicYearId === 'ALL' ? 'Semua Tahun Ajaran' : `Tahun Ajaran ${state.academicYearId || '2026/2027'}`;
    try {
      await window.simataClient.exportFormattedExcel({
        filename: `Rekap_Prestasi_SIMATA_${(state.academicYearId || '2026_2027').replace(/\//g, '_')}.xlsx`,
        sheetName: 'Rekap Prestasi',
        title: 'REKAPITULASI PRESTASI SISWA',
        subtitle: `MA At-Taujih Sarang • ${yrLabel}`,
        columns: [
          { header: 'No', width: 6, align: 'center' },
          { header: 'Nama Siswa', width: 26 },
          { header: 'Kelas', width: 12, align: 'center' },
          { header: 'Prestasi / Nama Lomba', width: 34 },
          { header: 'Kategori', width: 18 },
          { header: 'Tingkat', width: 14, align: 'center' },
          { header: 'Peringkat / Juara', width: 16, align: 'center' },
          { header: 'Penyelenggara', width: 22 },
          { header: 'Tanggal', width: 14, align: 'center' },
          { header: 'Guru Pembimbing', width: 22 }
        ],
        rows: items.map((it, idx) => [
          idx + 1,
          it.student_name,
          it.class_name,
          it.title,
          it.category_label,
          it.level_label,
          it.rank_label,
          it.organizer || '-',
          formatDateId(it.achievement_date),
          it.coach_teacher_name || '-'
        ])
      });
      showToast('File Excel (.xlsx) rekap prestasi berhasil diunduh.');
    } catch (err) {
      showToast(err.message || 'Gagal mengekspor Excel.', true);
    }
  }

  function printHtmlDocument(innerHtml, title) {
    if (!window.SimataPrint) {
      showToast('Modul cetak SIMATA belum siap.', true);
      return;
    }
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      showToast('Izinkan pop-up browser untuk mencetak dokumen.', true);
      return;
    }
    const cfg = window.SimataPrint.getSettings();
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title>` +
      `<style>${window.SimataPrint.getPageCss('portrait', cfg)}body{font-family:"Plus Jakarta Sans",Arial,sans-serif;margin:20px;color:#0f172a;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}${window.SimataPrint.getSharedPrintCss()}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:9.5pt;}th,td{border:1px solid #334155;padding:6px 8px;text-align:left;}th{background:#f1f5f9;font-weight:700;}.sig-wrap{display:flex;justify-content:flex-end;margin-top:22px;}</style>` +
      `</head><body>${innerHtml}<script>window.onload=function(){setTimeout(function(){window.print();},320);};<` + `/script></body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  function handlePrintRekap() {
    const ov = state.overview;
    if (!ov || !window.SimataPrint) return;
    const items = ov.items || [];
    const yrLabel = state.academicYearId === 'ALL' ? 'Semua Tahun Ajaran' : `Tahun Ajaran ${state.academicYearId || '2026/2027'}`;
    const rowsHtml = items.length === 0
      ? `<tr><td colspan="7" style="text-align:center;">Belum ada data prestasi tercatat.</td></tr>`
      : items.map((it, idx) =>
        `<tr>` +
          `<td style="text-align:center;">${idx + 1}</td>` +
          `<td><strong>${esc(it.student_name)}</strong><br><small>${esc(it.class_name)}</small></td>` +
          `<td>${esc(it.title)}<br><small>${esc(it.organizer || '-')}</small></td>` +
          `<td>${esc(it.category_label)}</td>` +
          `<td style="text-align:center;">${esc(it.level_label)}</td>` +
          `<td style="text-align:center;"><strong>${esc(it.rank_label)}</strong></td>` +
          `<td style="text-align:center;">${esc(formatDateId(it.achievement_date))}</td>` +
        `</tr>`
      ).join('');

    const html =
      window.SimataPrint.renderKopHtml({
        title: 'REKAPITULASI PRESTASI SISWA',
        subtitle: `Madrasah Aliyah At-Taujih Sarang &bull; ${yrLabel}`
      }) +
      `<table><thead><tr><th style="width:34px;text-align:center;">No</th><th>Nama Siswa</th><th>Nama Lomba / Prestasi</th><th>Kategori</th><th style="text-align:center;">Tingkat</th><th style="text-align:center;">Peringkat</th><th style="text-align:center;">Tanggal</th></tr></thead><tbody>${rowsHtml}</tbody></table>` +
      `<div class="sig-wrap">${window.SimataPrint.renderPrincipalSigHtml({ docTitle: 'Rekapitulasi Prestasi Siswa', showCityDate: true })}</div>` +
      window.SimataPrint.renderPrintFooterHtml();

    printHtmlDocument(html, 'Rekap Prestasi Siswa — SIMATA');
  }

  function handlePrintSingleLetter(achievementId) {
    const it = (state.overview?.items || []).find((x) => x.achievement_id === achievementId);
    if (!it || !window.SimataPrint) return;

    const html =
      window.SimataPrint.renderKopHtml({
        title: 'SURAT KETERANGAN PRESTASI SISWA',
        subtitle: `Tahun Ajaran ${esc(it.academic_year_id)}`
      }) +
      `<div style="font-size:10.5pt;line-height:1.65;margin:16px 8px;">` +
        `<p>Yang bertanda tangan di bawah ini Kepala Madrasah Aliyah At-Taujih Sarang menerangkan dengan sesungguhnya bahwa peserta didik:</p>` +
        `<table style="border:none;margin:10px 0;">` +
          `<tr><td style="border:none;width:165px;padding:4px 8px;">Nama Lengkap</td><td style="border:none;padding:4px 8px;">: <strong>${esc(it.student_name)}</strong></td></tr>` +
          `<tr><td style="border:none;padding:4px 8px;">NIS</td><td style="border:none;padding:4px 8px;">: ${esc(it.student_nis || '-')}</td></tr>` +
          `<tr><td style="border:none;padding:4px 8px;">Kelas</td><td style="border:none;padding:4px 8px;">: ${esc(it.class_name)}</td></tr>` +
        `</table>` +
        `<p>Telah berhasil meraih prestasi resmi pada:</p>` +
        `<table style="border:none;margin:10px 0;">` +
          `<tr><td style="border:none;width:165px;padding:4px 8px;">Capaian / Peringkat</td><td style="border:none;padding:4px 8px;">: <strong>${esc(it.rank_label)}</strong></td></tr>` +
          `<tr><td style="border:none;padding:4px 8px;">Nama Ajang / Lomba</td><td style="border:none;padding:4px 8px;">: <strong>${esc(it.title)}</strong></td></tr>` +
          `<tr><td style="border:none;padding:4px 8px;">Bidang &amp; Tingkat</td><td style="border:none;padding:4px 8px;">: ${esc(it.category_label)} &bull; Tingkat ${esc(it.level_label)}</td></tr>` +
          `<tr><td style="border:none;padding:4px 8px;">Penyelenggara</td><td style="border:none;padding:4px 8px;">: ${esc(it.organizer || '-')}</td></tr>` +
          `<tr><td style="border:none;padding:4px 8px;">Tanggal Pelaksanaan</td><td style="border:none;padding:4px 8px;">: ${esc(formatDateId(it.achievement_date))}</td></tr>` +
          (it.coach_teacher_name ? `<tr><td style="border:none;padding:4px 8px;">Guru Pembimbing</td><td style="border:none;padding:4px 8px;">: ${esc(it.coach_teacher_name)}</td></tr>` : '') +
        `</table>` +
        `<p>Demikian surat keterangan ini dibuat berdasarkan catatan resmi SIMATA Madrasah Aliyah At-Taujih Sarang agar dapat dipergunakan sebagaimana mestinya.</p>` +
      `</div>` +
      `<div class="sig-wrap">${window.SimataPrint.renderPrincipalSigHtml({ docTitle: 'Surat Keterangan Prestasi: ' + it.student_name, showCityDate: true })}</div>` +
      window.SimataPrint.renderPrintFooterHtml();

    printHtmlDocument(html, `Surat Prestasi — ${it.student_name}`);
  }

  async function refreshDashboardHighlights() {
    const host = document.getElementById('dashAchievementsListHost');
    const countBadge = document.getElementById('dashAchievementsTotalBadge');
    if (!host || !window.simataClient?.getAchievementsOverview) return;
    try {
      const res = await window.simataClient.getAchievementsOverview({});
      const data = res.data || {};
      const items = (data.items || []).slice(0, 3);
      const total = data.summary?.total_achievements || 0;
      if (countBadge) countBadge.textContent = `${total} Prestasi`;
      if (items.length === 0) {
        host.innerHTML = `<div style="grid-column:1/-1;font-size:12.5px;color:#64748b;padding:8px 0;">Belum ada prestasi siswa tercatat di tahun ajaran aktif.</div>`;
        return;
      }
      host.innerHTML = items.map((it) =>
        `<div class="dash-ach-item">` +
          `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">` +
            `<span class="ach-rank-pill">${esc(it.rank_label)}</span>` +
            levelBadgeHtml(it) +
          `</div>` +
          `<div style="font-size:13px;font-weight:700;color:#0f172a;line-height:1.3;">${esc(it.title)}</div>` +
          `<div style="font-size:11.5px;color:#64748b;">${esc(it.student_name)} (${esc(it.class_name)})</div>` +
        `</div>`
      ).join('');
    } catch (_) {
      // Non-fatal on home dashboard
    }
  }

  async function loadStudentModalAchievements(studentId) {
    const section = document.getElementById('studentModalAchievementsSection');
    const host = document.getElementById('studentModalAchievementsList');
    const countEl = document.getElementById('studentModalAchievementsCount');
    if (!section || !host) return;
    if (!studentId || !window.simataClient?.getStudentAchievements) {
      section.style.display = 'none';
      return;
    }
    section.style.display = 'block';
    host.innerHTML = '<div style="font-size:12px;color:#64748b;">Memuat riwayat prestasi...</div>';
    try {
      const res = await window.simataClient.getStudentAchievements(studentId, { academic_year_id: 'ALL' });
      const data = res.data || {};
      const items = data.items || [];
      if (countEl) countEl.textContent = `${items.length} Prestasi`;
      if (items.length === 0) {
        host.innerHTML = '<div style="font-size:12px;color:#64748b;">Belum ada catatan prestasi untuk siswa ini.</div>';
        return;
      }
      host.innerHTML = items.map((it) =>
        `<div class="stu-ach-item">` +
          `<div style="min-width:0;">` +
            `<div style="font-size:12.5px;font-weight:700;color:#0f172a;">${esc(it.rank_label)} &bull; ${esc(it.title)}</div>` +
            `<div style="font-size:11.5px;color:#64748b;">${esc(it.category_label)} &bull; Tingkat ${esc(it.level_label)} &bull; ${esc(it.academic_year_id)}</div>` +
          `</div>` +
          `<span class="ach-badge ach-badge--${esc(it.level_tone || 'emerald')}">${esc(it.level_label)}</span>` +
        `</div>`
      ).join('');
    } catch (_) {
      host.innerHTML = '<div style="font-size:12px;color:#dc2626;">Gagal memuat riwayat prestasi siswa.</div>';
    }
  }

  function bindEventsOnce() {
    if (state.initialized) return;
    state.initialized = true;

    const root = document.getElementById('achievementsContent');
    if (!root) return;

    root.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-ach-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.getAttribute('data-ach-tab');
        state.activeTab = (nextTab === 'leaderboard' || nextTab === 'coaches') ? nextTab : 'list';
        renderAll();
        return;
      }

      const pageBtn = e.target.closest('[data-ach-page]');
      if (pageBtn && !pageBtn.disabled) {
        const nextP = parseInt(pageBtn.getAttribute('data-ach-page'), 10);
        if (Number.isFinite(nextP) && nextP >= 1) {
          state.page = nextP;
          renderDesktopList();
        }
        return;
      }

      const mobCatBtn = e.target.closest('[data-ach-mob-cat]');
      if (mobCatBtn) {
        state.filters.category = mobCatBtn.getAttribute('data-ach-mob-cat') || '';
        state.page = 1;
        loadOverview();
        return;
      }

      const clearStu = e.target.closest('[data-ach-clear-student]');
      if (clearStu) {
        state.filters.student_id = '';
        state.filters.coach_teacher_id = '';
        state.page = 1;
        loadOverview();
        return;
      }

      const stuBtn = e.target.closest('[data-ach-filter-student]');
      if (stuBtn) {
        state.filters.student_id = stuBtn.getAttribute('data-ach-filter-student') || '';
        state.activeTab = 'list';
        state.page = 1;
        loadOverview();
        return;
      }

      const coachFilterBtn = e.target.closest('[data-ach-filter-coach]');
      if (coachFilterBtn) {
        state.filters.coach_teacher_id = coachFilterBtn.getAttribute('data-ach-filter-coach') || '';
        state.activeTab = 'list';
        state.page = 1;
        loadOverview();
        return;
      }

      const clsBtn = e.target.closest('[data-ach-filter-class]');
      if (clsBtn) {
        state.filters.class_id = clsBtn.getAttribute('data-ach-filter-class') || '';
        state.activeTab = 'list';
        state.page = 1;
        loadOverview();
        return;
      }

      const previewBtn = e.target.closest('[data-ach-preview-cert]');
      if (previewBtn) {
        openCertificatePreview(previewBtn.getAttribute('data-ach-preview-cert'));
        return;
      }

      const printSingleBtn = e.target.closest('[data-ach-print-single]');
      if (printSingleBtn) {
        handlePrintSingleLetter(printSingleBtn.getAttribute('data-ach-print-single'));
        return;
      }

      const editBtn = e.target.closest('[data-ach-edit]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-ach-edit');
        const item = (state.overview?.items || []).find((x) => x.achievement_id === id);
        if (item) openFormModal(item, '');
        return;
      }

      const delBtn = e.target.closest('[data-ach-delete]');
      if (delBtn) {
        handleDelete(delBtn.getAttribute('data-ach-delete'));
        return;
      }
    });

    const bindFilter = (id, key, immediate) => {
      const el = document.getElementById(id);
      if (!el) return;
      let timer = null;
      el.addEventListener(immediate ? 'change' : 'input', () => {
        if (key === 'academic_year_id') {
          state.academicYearId = el.value;
        } else {
          state.filters[key] = el.value;
        }
        state.page = 1;
        if (immediate) {
          loadOverview();
        } else {
          clearTimeout(timer);
          timer = setTimeout(() => { loadOverview(); }, 250);
        }
      });
    };

    bindFilter('achYearSelect', 'academic_year_id', true);
    bindFilter('achMobYearSelect', 'academic_year_id', true);
    bindFilter('achFilterCategory', 'category', true);
    bindFilter('achFilterLevel', 'level', true);
    bindFilter('achFilterClass', 'class_id', true);
    bindFilter('achSearchInput', 'search', false);
    bindFilter('achMobSearchInput', 'search', false);

    const addBtn = document.getElementById('achAddBtn');
    if (addBtn) addBtn.addEventListener('click', () => openFormModal(null, ''));
    const mobAddBtn = document.getElementById('achMobAddBtn');
    if (mobAddBtn) mobAddBtn.addEventListener('click', () => openFormModal(null, ''));

    const mobBackBtn = document.getElementById('achMobBackBtn');
    if (mobBackBtn) {
      mobBackBtn.addEventListener('click', () => {
        if (typeof window.showDashboardView === 'function') window.showDashboardView();
        else if (typeof window.openDashboardHome === 'function') window.openDashboardHome();
        else {
          const homeMenu = document.getElementById('menu-dashboard');
          if (homeMenu) homeMenu.click();
        }
      });
    }

    const expBtn = document.getElementById('achExportExcelBtn');
    if (expBtn) expBtn.addEventListener('click', handleExportExcel);
    const prtBtn = document.getElementById('achPrintRekapBtn');
    if (prtBtn) prtBtn.addEventListener('click', handlePrintRekap);

    const form = document.getElementById('achFormElement');
    if (form) form.addEventListener('submit', submitForm);
    const cancelBtn = document.getElementById('achFormCancelBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeFormModal);
    const closeBtn = document.getElementById('achFormCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeFormModal);

    const formCls = document.getElementById('achFormClassFilter');
    if (formCls) {
      formCls.addEventListener('change', () => renderFormStudentOptions(formCls.value, ''));
    }

    const fFileInput = document.getElementById('achFormCertFile');
    if (fFileInput) {
      fFileInput.addEventListener('change', () => {
        const picked = fFileInput.files && fFileInput.files[0];
        if (picked) {
          state.removeCertFlag = false;
          const sizeTxt = formatCertFileSize(picked.size);
          syncCertUploadUi({
            fileName: picked.name,
            hintText: `${sizeTxt ? `${sizeTxt} • ` : ''}Siap diunggah saat disimpan`,
            hasFile: true
          });
        }
      });
    }

    const rmCertBtn = document.getElementById('achFormRemoveCertBtn');
    if (rmCertBtn) {
      rmCertBtn.addEventListener('click', () => {
        if (fFileInput) fFileInput.value = '';
        state.removeCertFlag = Boolean(state.editingId);
        syncCertUploadUi({
          fileName: 'Belum ada berkas dipilih',
          hintText: state.editingId
            ? 'Sertifikat lama akan dihapus saat disimpan.'
            : 'Opsional: JPG, PNG, atau PDF (maks. 5 MB)',
          hasFile: false
        });
      });
    }

    const certCloseBtn = document.getElementById('achCertCloseBtn');
    if (certCloseBtn) certCloseBtn.addEventListener('click', closeCertificatePreview);

    const modal = document.getElementById('achFormModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeFormModal();
      });
    }
    const certModal = document.getElementById('achCertPreviewModal');
    if (certModal) {
      certModal.addEventListener('click', (e) => {
        if (e.target === certModal) closeCertificatePreview();
      });
    }
  }

  window.__simataOpenAchievementsModule = function (opts = null) {
    bindEventsOnce();
    syncMobileBodyFlag(true);
    if (opts && typeof opts === 'object') {
      state.pendingOpenOpts = opts;
    }
    loadOverview();
  };

  window.__simataSyncAchievementsLeave = function () {
    syncMobileBodyFlag(false);
  };

  window.__simataRefreshDashboardAchievements = refreshDashboardHighlights;
  window.__simataLoadStudentModalAchievements = loadStudentModalAchievements;
})(window, document);
