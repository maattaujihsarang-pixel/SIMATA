/**
 * SIMATA — Menu Kalender Akademik (SMT-KALENDER-001)
 * - Desktop & Mobile views matching approved SIMATA mockups
 * - Penanggalan Hijriah toggle (Intl islamic-umalqura + arithmetic fallback)
 * - Kalkulator Hari Efektif Belajar (HEB) Bulanan & 1 Tahun Ajaran
 * - Template Libur 1-Klik, Ekspor Excel (.xlsx), Cetak Kalender A4 Landscape (Desktop only)
 * - Integrasi penuh: Dashboard Utama, Auto-Alpa, Pusat Notifikasi, Buku Absensi Siswa,
 *   Menu Nilai (Banner Ujian/Rapor), Jadwal Pelajaran, Responder, & Overlay Prestasi
 */
(function initCalendarModuleController(window, document) {
  'use strict';

  const MONTH_NAMES_ID = [
    '',
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember'
  ];

  const MONTH_SHORT_ID = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  const CATEGORY_META = {
    LIBUR: { code: 'LIBUR', label: 'Libur / Non-KBM', short: 'Libur', color: '#dc2626' },
    UJIAN: { code: 'UJIAN', label: 'Ujian ASTS/ASAS', short: 'Ujian', color: '#7c3aed' },
    KEGIATAN: { code: 'KEGIATAN', label: 'Kegiatan Madrasah', short: 'Kegiatan', color: '#10b981' },
    RAPAT: { code: 'RAPAT', label: 'Rapat Guru', short: 'Rapat', color: '#2563eb' },
    PONDOK: { code: 'PONDOK', label: 'Pondok / Non-KBM', short: 'Pondok', color: '#d97706' },
    LAINNYA: { code: 'LAINNYA', label: 'Lainnya', short: 'Lainnya', color: '#475569' },
    PRESTASI: { code: 'PRESTASI', label: 'Prestasi Siswa', short: 'Prestasi', color: '#0d9488' }
  };

  function getEventCategoryBadgeText(ev) {
    if (!ev) return '-';
    if (ev.category === 'LAINNYA' && ev.custom_category) {
      return String(ev.custom_category).trim();
    }
    return (CATEGORY_META[ev.category] || {}).short || ev.category;
  }

  const monthHolidayCache = new Map(); // 'YYYY-MM' -> { [dateIso]: meta }
  const monthDailyActivityCache = new Map(); // 'YYYY-MM' -> { [dateIso]: meta }

  function isIsoFriday(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDate))) return false;
    const [y, m, d] = String(isoDate).slice(0, 10).split('-').map((n) => parseInt(n, 10));
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5;
  }

  function eventAppliesToDate(ev, isoDate) {
    if (!ev) return false;
    if (isoDate < ev.start_date || isoDate > ev.end_date) return false;
    if (!ev.is_overlay && isIsoFriday(isoDate) && !ev.include_fridays) return false;
    return true;
  }

  function resolveEventModeCode(ev) {
    if (!ev) return 'KBM_NORMAL';
    const raw = String(ev.attendance_mode || '').toUpperCase();
    if (raw === 'HOLIDAY' || raw === 'DAILY_ONCE' || raw === 'KBM_NORMAL') return raw;
    if (ev.is_full_holiday || ev.category === 'LIBUR') return 'HOLIDAY';
    if (ev.disables_kbm) return 'DAILY_ONCE';
    return 'KBM_NORMAL';
  }

  function getEventTargetShortLabel(target) {
    if (target === 'TEACHERS_ONLY') return 'Khusus Guru';
    if (target === 'STUDENTS_ONLY') return 'Khusus Siswa';
    return 'Guru & Siswa';
  }

  function buildEventModeBadgeHtml(ev) {
    const mode = resolveEventModeCode(ev);
    if (mode === 'HOLIDAY') {
      return `<span class="cal-mode-badge cal-mode-badge--holiday" title="Libur Penuh — Presensi &amp; Auto-Alpa nonaktif">Libur Penuh</span>`;
    }
    if (mode === 'DAILY_ONCE') {
      const targetTxt = getEventTargetShortLabel(ev.attendance_target);
      return `<span class="cal-mode-badge cal-mode-badge--daily" title="Masuk Non-KBM (Presensi Harian 1× • ${esc(targetTxt)})">Kegiatan 1×</span>`;
    }
    return `<span class="cal-kbm-badge" title="KBM Normal berjalan per jam 1–10">KBM Aktif</span>`;
  }

  const state = {
    initialized: false,
    loading: false,
    activeMode: 'month', // 'month' | 'list' | 'year'
    mobileTab: 'calendar', // 'calendar' | 'list' | 'heb'
    academicYearId: '',
    viewYear: 2026,
    viewMonth: 12,
    selectedDate: '',
    showHijri: true,
    enabledCategories: {
      LIBUR: true,
      UJIAN: true,
      KEGIATAN: true,
      RAPAT: true,
      PONDOK: true,
      LAINNYA: true,
      PRESTASI: true
    },
    mobCategoryFilter: 'ALL',
    mobShowAllInMonth: true,
    mobListSearch: '',
    listSearch: '',
    listCategoryFilter: 'ALL',
    overview: null,
    editingEventId: null,
    pendingDeleteEventId: null,
    activeSheetEventId: null,
    canManage: false,
    pendingOpenOpts: null
  };

  function getWibToday() {
    if (typeof window.getWibTodayISODate === 'function') {
      return window.getWibTodayISODate();
    }
    const now = new Date();
    const wib = new Date(now.getTime() + 7 * 3600 * 1000);
    return wib.toISOString().slice(0, 10);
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

  function showToast(message, isError = false, customTitle = '') {
    if (typeof window.showToast === 'function') {
      const title = customTitle || (isError ? 'Gagal' : 'Berhasil');
      window.showToast(isError ? 'error' : 'success', title, message);
      return;
    }
    if (typeof window.showNotificationToast === 'function') {
      window.showNotificationToast(message, isError ? 'error' : 'success');
    }
  }

  function showLoadingToast(title, message) {
    if (typeof window.showToast === 'function') {
      window.showToast('loading', title, message);
    }
  }

  function formatDateIdShort(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return '-';
    const parts = String(iso).slice(0, 10).split('-');
    const mIdx = parseInt(parts[1], 10);
    return `${parseInt(parts[2], 10)} ${MONTH_SHORT_ID[mIdx] || parts[1]} ${parts[0]}`;
  }

  function formatDateRangeInline(startIso, endIso) {
    if (!startIso) return '-';
    const s = String(startIso).slice(0, 10);
    const e = String(endIso || s).slice(0, 10);
    const sp = s.split('-');
    const ep = e.split('-');
    const sDay = parseInt(sp[2], 10);
    const eDay = parseInt(ep[2], 10);
    const sMon = MONTH_SHORT_ID[parseInt(sp[1], 10)] || sp[1];
    if (s === e) {
      return `${sDay} ${sMon}`;
    }
    if (sp[0] === ep[0] && sp[1] === ep[1]) {
      return `${sDay} – ${eDay} ${sMon}`;
    }
    const eMon = MONTH_SHORT_ID[parseInt(ep[1], 10)] || ep[1];
    return `${sDay} ${sMon} – ${eDay} ${eMon}`;
  }

  function buildMobileEventMetaText(ev) {
    if (!ev) return '';
    const timePart = ev.start_time
      ? `${ev.start_time}${ev.end_time ? ` – ${ev.end_time}` : ''} WIB`
      : 'Seharian';
    const mode = resolveEventModeCode(ev);
    let modePart = 'KBM Aktif';
    if (mode === 'DAILY_ONCE') {
      modePart = ev.attendance_target && ev.attendance_target !== 'ALL'
        ? `Mode Kegiatan 1× (${getEventTargetShortLabel(ev.attendance_target)})`
        : 'Mode Kegiatan 1×';
    } else if (mode === 'HOLIDAY') {
      modePart = 'Libur Penuh';
    }
    const parts = [timePart, modePart];
    if (ev.location) parts.push(ev.location);
    return parts.join(' • ');
  }

  // Hijri date formatting using Intl.DateTimeFormat with arithmetic fallback
  const HIJRI_SHORT_MAP = {
    Muharram: 'Muh',
    Safar: 'Saf',
    'Rabiul Awal': 'Rab I',
    'Rabiʻ I': 'Rab I',
    'Rabiul Akhir': 'Rab II',
    'Rabiʻ II': 'Rab II',
    'Jumadil Awal': 'Jum I',
    'Jumada I': 'Jum I',
    'Jumadil Akhir': 'Jum II',
    'Jumada II': 'Jum II',
    Rajab: 'Raj',
    Syaban: 'Sya',
    "Sha'ban": 'Sya',
    Ramadhan: 'Ram',
    Ramadan: 'Ram',
    Syawal: 'Syw',
    Shawwal: 'Syw',
    Zulkaidah: 'Zulq',
    'Dhuʻl-Qiʻdah': 'Zulq',
    Zulhijah: 'Zulh',
    'Dhuʻl-Hijjah': 'Zulh'
  };

  function toShortHijriMonth(rawMonth) {
    const clean = String(rawMonth || '').trim();
    if (HIJRI_SHORT_MAP[clean]) return HIJRI_SHORT_MAP[clean];
    const lower = clean.toLowerCase();
    if (lower.includes('muhar')) return 'Muh';
    if (lower.includes('safar')) return 'Saf';
    if (lower.includes('rabi') && (lower.includes('akhir') || lower.includes('ii') || lower.includes('2'))) return 'Rab II';
    if (lower.includes('rabi')) return 'Rab I';
    if (lower.includes('jumad') && (lower.includes('akhir') || lower.includes('ii') || lower.includes('2'))) return 'Jum II';
    if (lower.includes('jumad')) return 'Jum I';
    if (lower.includes('rajab')) return 'Raj';
    if (lower.includes('sya') && lower.includes('ban')) return 'Sya';
    if (lower.includes('sha') && lower.includes('ban')) return 'Sya';
    if (lower.includes('ramad')) return 'Ram';
    if (lower.includes('syaw') || lower.includes('shaw')) return 'Syw';
    if (lower.includes('zulq') || lower.includes('qaid') || lower.includes('qi')) return 'Zulq';
    if (lower.includes('zulh') || lower.includes('hij')) return 'Zulh';
    return clean.slice(0, 6);
  }

  function buildHijriFormatter(options) {
    const locales = ['id-ID-u-ca-islamic-umalqura', 'id-ID-u-ca-islamic-civil', 'en-US-u-ca-islamic-umalqura'];
    for (const loc of locales) {
      try {
        const fmt = new Intl.DateTimeFormat(loc, options);
        const resolved = fmt.resolvedOptions ? fmt.resolvedOptions() : {};
        if (resolved.calendar && resolved.calendar.includes('islamic')) {
          return fmt;
        }
      } catch (_) {}
    }
    return null;
  }

  const hijriDayFmt = buildHijriFormatter({ timeZone: 'UTC', day: 'numeric', month: 'long' });
  const hijriFullFmt = buildHijriFormatter({ timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

  function arithmeticHijriFallback(isoDate) {
    const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
    const jd =
      Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) +
      Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) -
      Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) +
      d -
      32075;
    let l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    const j =
      Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
      Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l =
      l -
      Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
      29;
    const hMonth = Math.floor((24 * l) / 709);
    const hDay = l - Math.floor((709 * hMonth) / 24);
    const hYear = 30 * n + j - 30;
    const names = [
      '',
      'Muharram',
      'Safar',
      'Rabiul Awal',
      'Rabiul Akhir',
      'Jumadil Awal',
      'Jumadil Akhir',
      'Rajab',
      'Syaban',
      'Ramadhan',
      'Syawal',
      'Zulkaidah',
      'Zulhijah'
    ];
    return {
      day: String(hDay),
      monthLong: names[hMonth] || 'Hijri',
      monthShort: toShortHijriMonth(names[hMonth] || ''),
      year: String(hYear)
    };
  }

  function formatHijriShortCell(isoDate) {
    try {
      if (hijriDayFmt && typeof hijriDayFmt.formatToParts === 'function') {
        const dt = new Date(`${isoDate}T00:00:00Z`);
        const parts = hijriDayFmt.formatToParts(dt);
        const day = (parts.find((p) => p.type === 'day') || {}).value || '';
        const monthLong = (parts.find((p) => p.type === 'month') || {}).value || '';
        if (day && monthLong) {
          return `${day} ${toShortHijriMonth(monthLong)}`;
        }
      }
    } catch (_) {}
    const fb = arithmeticHijriFallback(isoDate);
    return `${fb.day} ${fb.monthShort}`;
  }

  function getHijriMonthYearParts(isoDate) {
    try {
      if (hijriFullFmt && typeof hijriFullFmt.formatToParts === 'function') {
        const dt = new Date(`${isoDate}T00:00:00Z`);
        const parts = hijriFullFmt.formatToParts(dt);
        const monthLong = (parts.find((p) => p.type === 'month') || {}).value || '';
        const hy = (parts.find((p) => p.type === 'year') || {}).value || '';
        if (monthLong && hy) {
          return { monthLong, year: String(hy).replace(/[^0-9]/g, '') };
        }
      }
    } catch (_) {}
    const fb = arithmeticHijriFallback(isoDate);
    return { monthLong: fb.monthLong, year: fb.year };
  }

  function formatHijriMonthSubtitle(year, month) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const firstIso = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastIso = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
    const first = getHijriMonthYearParts(firstIso);
    const last = getHijriMonthYearParts(lastIso);
    if (first.monthLong && last.monthLong && first.monthLong !== last.monthLong) {
      return `${first.monthLong} – ${last.monthLong} ${last.year || first.year} H`;
    }
    return `${first.monthLong} ${first.year} H`;
  }

  function buildMonthCalendarMatrix(year, month) {
    const firstDt = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    // Monday-first index (Sen=0, Sel=1, Rab=2, Kam=3, Jum=4, Sab=5, Ahd=6)
    const firstDowMon = (firstDt.getUTCDay() + 6) % 7;

    const cells = [];
    // Leading days from previous month
    const prevLastDt = new Date(Date.UTC(year, month - 1, 0));
    const prevYear = prevLastDt.getUTCFullYear();
    const prevMonth = prevLastDt.getUTCMonth() + 1;
    const prevDaysCount = prevLastDt.getUTCDate();

    for (let i = firstDowMon - 1; i >= 0; i--) {
      const d = prevDaysCount - i;
      const iso = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(Date.UTC(prevYear, prevMonth - 1, d)).getUTCDay();
      cells.push({
        iso,
        day: d,
        inMonth: false,
        isFriday: dow === 5
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
      cells.push({
        iso,
        day: d,
        inMonth: true,
        isFriday: dow === 5
      });
    }

    const nextFirstDt = new Date(Date.UTC(year, month, 1));
    const nextYear = nextFirstDt.getUTCFullYear();
    const nextMonth = nextFirstDt.getUTCMonth() + 1;
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const iso = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
      const dow = new Date(Date.UTC(nextYear, nextMonth - 1, nextDay)).getUTCDay();
      cells.push({
        iso,
        day: nextDay,
        inMonth: false,
        isFriday: dow === 5
      });
      nextDay++;
    }

    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }

  function getFilteredEvents() {
    const all = (state.overview && Array.isArray(state.overview.events)) ? state.overview.events : [];
    return all.filter((ev) => state.enabledCategories[ev.category] !== false);
  }

  function getEventsForDate(isoDate, eventsList) {
    return eventsList.filter((ev) => eventAppliesToDate(ev, isoDate));
  }

  function getEventsForMonth(year, month, eventsList) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const mStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const mEnd = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
    return eventsList.filter((ev) => ev.start_date <= mEnd && ev.end_date >= mStart);
  }

  function cacheHolidayMapFromOverview(ov) {
    if (!ov || !ov.view_year || !ov.view_month) return;
    const key = `${ov.view_year}-${String(ov.view_month).padStart(2, '0')}`;
    const mapObj = ov.holiday_dates_in_month && typeof ov.holiday_dates_in_month === 'object'
      ? ov.holiday_dates_in_month
      : {};
    const dailyObj = ov.daily_activity_dates_in_month && typeof ov.daily_activity_dates_in_month === 'object'
      ? ov.daily_activity_dates_in_month
      : {};
    monthHolidayCache.set(key, mapObj);
    monthDailyActivityCache.set(key, dailyObj);
    window.__simataCalendarHolidayCache = monthHolidayCache;
    window.__simataCalendarDailyActivityCache = monthDailyActivityCache;
  }

  function syncMobileTopbarAcademicYear() {
    const calEl = document.getElementById('calendarContent');
    if (!calEl || calEl.style.display === 'none') return;
    const lbl = document.getElementById('topbarCategoryLabel');
    if (!lbl) return;
    const isMobile = typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 768px)').matches
      : window.innerWidth <= 768;
    if (isMobile) {
      lbl.textContent = `TA ${state.academicYearId || '2026/2027'}`;
    } else {
      lbl.textContent = 'AKADEMIK';
    }
  }

  function renderYearOptions() {
    const years = (state.overview && state.overview.academic_years) || [
      { academic_year_id: state.academicYearId || '2026/2027', is_active: true }
    ];
    const deskSel = document.getElementById('calYearSelect');
    const mobSel = document.getElementById('calMobYearSelect');
    const optsHtml = years
      .map((y) => {
        const id = y.academic_year_id;
        const label = y.is_active ? `${id} (Aktif)` : id;
        return `<option value="${esc(id)}" ${id === state.academicYearId ? 'selected' : ''}>${esc(label)}</option>`;
      })
      .join('');
    if (deskSel) deskSel.innerHTML = optsHtml;

    const mobHtml = years
      .map((y) => {
        const id = y.academic_year_id;
        return `<option value="${esc(id)}" ${id === state.academicYearId ? 'selected' : ''}>${esc(id)}</option>`;
      })
      .join('');
    if (mobSel) mobSel.innerHTML = mobHtml;
    syncMobileTopbarAcademicYear();
  }

  function renderDesktopKpis() {
    const kpi = (state.overview && state.overview.month_kpi) || {};
    const mShort = MONTH_SHORT_ID[state.viewMonth] || String(state.viewMonth);
    const elEff = document.getElementById('calKpiEffectiveVal');
    const elEffLbl = document.getElementById('calKpiEffectiveLabel');
    const elHol = document.getElementById('calKpiHolidayVal');
    const elCnt = document.getElementById('calKpiAgendaVal');
    const elNext = document.getElementById('calKpiCountdownVal');
    const elNextSub = document.getElementById('calKpiCountdownSub');

    if (elEffLbl) elEffLbl.textContent = `Hari Efektif (${mShort})`;
    if (elEff) elEff.textContent = `${Number(kpi.effective_days || 0)} Hari`;
    if (elHol) elHol.textContent = `${Number(kpi.holiday_non_kbm_days || 0)} Hari`;
    if (elCnt) elCnt.textContent = `${Number(kpi.month_event_count || 0)} Kegiatan`;

    if (elNext) {
      if (kpi.next_countdown) {
        const dUntil = Number(kpi.next_countdown.days_until || 0);
        const prefix = dUntil <= 0 ? 'Hari Ini' : `H-${dUntil}`;
        const fullTxt = `${prefix} ${kpi.next_countdown.title}`;
        elNext.textContent = fullTxt;
        elNext.title = fullTxt;
        if (elNextSub) elNextSub.textContent = formatDateIdShort(kpi.next_countdown.start_date);
      } else {
        elNext.textContent = 'Belum Ada';
        elNext.title = 'Tidak ada agenda mendatang';
        if (elNextSub) elNextSub.textContent = 'Tidak ada agenda mendatang';
      }
    }
  }

  function renderDesktopCalendarGrid() {
    const titleEl = document.getElementById('calMonthHeading');
    if (titleEl) {
      titleEl.textContent = `${MONTH_NAMES_ID[state.viewMonth] || ''} ${state.viewYear}`;
    }

    const hijriCheck = document.getElementById('calHijriToggleInput');
    if (hijriCheck) {
      hijriCheck.checked = state.showHijri;
    }

    const weeksHost = document.getElementById('calWeeksHost');
    if (!weeksHost) return;

    const todayIso = getWibToday();
    const events = getFilteredEvents();
    const weeks = buildMonthCalendarMatrix(state.viewYear, state.viewMonth);

    weeksHost.innerHTML = weeks
      .map((week) => {
        const cellsHtml = week
          .map((cell) => {
            const dayEvents = getEventsForDate(cell.iso, events);
            const classes = ['cal-day-cell'];
            if (!cell.inMonth) classes.push('is-outside');
            if (cell.isFriday) classes.push('is-friday');
            if (cell.iso === todayIso) classes.push('is-today');
            if (cell.iso === state.selectedDate) classes.push('is-selected');

            const hijriText = state.showHijri ? formatHijriShortCell(cell.iso) : '';
            const visibleEvents = dayEvents.slice(0, 2);
            const hiddenCount = dayEvents.length - visibleEvents.length;

            const pillsHtml = visibleEvents
              .map((ev) => {
                const isMulti = ev.start_date !== ev.end_date;
                const badgeRange = isMulti ? ` (${ev.start_date.slice(8)}–${ev.end_date.slice(8)} ${MONTH_SHORT_ID[parseInt(ev.end_date.slice(5, 7), 10)] || ''})` : '';
                return `<span class="cal-ev-pill cal-ev-pill--${esc(ev.category)}" title="${esc(ev.title + badgeRange)}">${esc(ev.title)}${isMulti && ev.start_date === cell.iso ? esc(badgeRange) : ''}</span>`;
              })
              .join('');

            const moreHtml = hiddenCount > 0 ? `<span class="cal-more-count">+${hiddenCount} lagi</span>` : '';

            return `
              <div class="${classes.join(' ')}" data-cal-date="${esc(cell.iso)}">
                <div class="cal-day-top">
                  <span class="cal-day-num">${cell.day}</span>
                  ${hijriText ? `<span class="cal-day-hijri">${esc(hijriText)}</span>` : ''}
                </div>
                <div class="cal-cell-events">
                  ${pillsHtml}
                  ${moreHtml}
                </div>
              </div>
            `;
          })
          .join('');
        return `<div class="cal-week-row">${cellsHtml}</div>`;
      })
      .join('');
  }

  function renderDesktopSidePanel() {
    const detailTitle = document.getElementById('calSelectedDateTitle');
    const detailBox = document.getElementById('calSelectedDateDetail');
    const upcomingHost = document.getElementById('calUpcomingListHost');
    const selectedIso = state.selectedDate || getWibToday();

    if (detailTitle) {
      detailTitle.textContent = `Detail Tanggal: ${formatDateIdShort(selectedIso)}`;
    }

    const filteredEvents = getFilteredEvents();
    const dayEvents = getEventsForDate(selectedIso, filteredEvents);
    const [sy, sm, sd] = selectedIso.split('-').map((n) => parseInt(n, 10));
    const isFriday = new Date(Date.UTC(sy, sm - 1, sd)).getUTCDay() === 5;

    if (detailBox) {
      let itemsHtml = '';
      if (isFriday && dayEvents.length === 0) {
        itemsHtml += `
          <div class="cal-detail-item">
            <div class="cal-detail-item-title">Libur Mingguan (Hari Jumat)</div>
            <div class="cal-detail-meta">Hari libur rutin KBM MA At-Taujih Sarang</div>
            <span class="cal-sync-badge">Sinkron Auto-Alpa &amp; Presensi</span>
          </div>
        `;
      }

      if (dayEvents.length === 0 && !isFriday) {
        itemsHtml = `
          <div style="font-size:12.5px;color:#64748b;padding:4px 0;">
            Tidak ada agenda tercatat pada tanggal ini (Hari KBM Aktif).
          </div>
        `;
      } else {
        itemsHtml += dayEvents
          .map((ev) => {
            const mode = resolveEventModeCode(ev);
            const timeLabel = ev.start_time
              ? `${ev.start_time}${ev.end_time ? ` - ${ev.end_time}` : ''} WIB`
              : (mode === 'HOLIDAY' ? 'Seharian • Libur Penuh' : (mode === 'DAILY_ONCE' ? 'Kegiatan Sekolah • Presensi Harian 1×' : 'Agenda Madrasah'));
            const locText = ev.location ? ` • ${ev.location}` : '';
            const syncBadge = mode === 'DAILY_ONCE'
              ? `<span class="cal-mode-badge cal-mode-badge--daily" style="margin-top:4px;align-self:flex-start;">Presensi 1× • ${esc(getEventTargetShortLabel(ev.attendance_target))}</span>`
              : (ev.disables_kbm ? `<span class="cal-sync-badge">Sinkron Auto-Alpa &amp; Presensi</span>` : '');
            const staffBadge = ev.audience === 'STAFF_ONLY'
              ? `<span style="font-size:10.5px;font-weight:700;color:#1d4ed8;">Khusus Admin &amp; Guru</span>`
              : '';
            const adminBtns = state.canManage && !ev.is_overlay
              ? `<div class="cal-detail-actions">
                   <button type="button" class="cal-mini-btn" data-cal-edit="${esc(ev.event_id)}">Edit</button>
                   <button type="button" class="cal-mini-btn cal-mini-btn--danger" data-cal-delete="${esc(ev.event_id)}">Hapus</button>
                 </div>`
              : '';
            return `
              <div class="cal-detail-item">
                <div class="cal-detail-item-top">
                  <div class="cal-detail-item-title">${esc(ev.title)}</div>
                  <span class="cal-cat-badge cal-cat-badge--${esc(ev.category)}" title="${esc(ev.category_label || getEventCategoryBadgeText(ev))}">${esc(getEventCategoryBadgeText(ev))}</span>
                </div>
                <div class="cal-detail-meta">${esc(timeLabel)}${esc(locText)}</div>
                ${ev.description ? `<div class="cal-detail-meta">${esc(ev.description)}</div>` : ''}
                ${syncBadge}
                ${staffBadge}
                ${adminBtns}
              </div>
            `;
          })
          .join('');
      }

      const quickAddHtml = state.canManage
        ? `<button type="button" class="cal-btn cal-btn--compact" id="calQuickAddSelectedBtn" style="align-self:flex-start;">+ Tandai Tanggal Ini</button>`
        : '';

      detailBox.innerHTML = itemsHtml + quickAddHtml;
    }

    if (upcomingHost) {
      const upcoming = (state.overview && Array.isArray(state.overview.upcoming_events))
        ? state.overview.upcoming_events.slice(0, 4)
        : [];
      if (upcoming.length === 0) {
        upcomingHost.innerHTML = `<div style="font-size:12px;color:#64748b;">Belum ada agenda mendatang.</div>`;
      } else {
        upcomingHost.innerHTML = upcoming
          .map((ev) => {
            const p = String(ev.start_date).slice(0, 10).split('-');
            const dateLabel = `${p[2]} ${MONTH_SHORT_ID[parseInt(p[1], 10)] || p[1]}`;
            return `
              <div class="cal-upcoming-row" data-cal-jump="${esc(ev.start_date)}" title="${esc(dateLabel + ' — ' + ev.title)}">
                <span class="cal-dot cal-dot--${esc(ev.category)}"></span>
                <div class="cal-upcoming-text">
                  <span class="cal-upcoming-date">${esc(dateLabel)}</span> &mdash; ${esc(ev.title)}
                </div>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  function renderDesktopListView() {
    const tbody = document.getElementById('calListTableBody');
    if (!tbody) return;
    let events = getFilteredEvents();
    if (state.listCategoryFilter && state.listCategoryFilter !== 'ALL') {
      events = events.filter((ev) => ev.category === state.listCategoryFilter);
    }
    const q = state.listSearch.trim().toLowerCase();
    if (q) {
      events = events.filter(
        (ev) =>
          String(ev.title || '').toLowerCase().includes(q) ||
          String(ev.location || '').toLowerCase().includes(q) ||
          String(ev.description || '').toLowerCase().includes(q)
      );
    }

    if (events.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:#64748b;">Tidak ada agenda yang sesuai filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = events
      .map((ev) => {
        const dateRange = ev.start_date === ev.end_date
          ? formatDateIdShort(ev.start_date)
          : `${formatDateIdShort(ev.start_date)} – ${formatDateIdShort(ev.end_date)}`;
        const shortCat = getEventCategoryBadgeText(ev);
        const kbmText = buildEventModeBadgeHtml(ev);
        const actions = state.canManage && !ev.is_overlay
          ? `<div style="display:flex;gap:6px;">
               <button type="button" class="cal-mini-btn" data-cal-edit="${esc(ev.event_id)}">Edit</button>
               <button type="button" class="cal-mini-btn cal-mini-btn--danger" data-cal-delete="${esc(ev.event_id)}">Hapus</button>
             </div>`
          : `<span style="font-size:11.5px;color:#94a3b8;">${ev.is_overlay ? 'Overlay Prestasi' : 'Baca Saja'}</span>`;

        return `
          <tr>
            <td class="cal-col-nowrap" style="font-weight:600;">${esc(dateRange)}</td>
            <td>
              <div style="font-weight:700;color:#0f172a;">${esc(ev.title)}</div>
              ${ev.description ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${esc(ev.description)}</div>` : ''}
            </td>
            <td class="cal-col-nowrap"><span class="cal-cat-badge cal-cat-badge--${esc(ev.category)}" title="${esc(ev.category_label || ev.category)}">${esc(shortCat)}</span></td>
            <td style="font-size:12px;color:#475569;">
              ${ev.start_time ? `${esc(ev.start_time)}${ev.end_time ? `–${esc(ev.end_time)}` : ''} WIB` : 'Seharian'}
              ${ev.location ? `<br>${esc(ev.location)}` : ''}
            </td>
            <td class="cal-col-nowrap">${kbmText}</td>
            <td class="cal-col-nowrap">${actions}</td>
          </tr>
        `;
      })
      .join('');
  }

  function renderDesktopYearMap() {
    const heb = state.overview && state.overview.yearly_heb;
    const summaryHost = document.getElementById('calYearlySummaryHost');
    const gridHost = document.getElementById('calYearlyGridHost');
    if (!heb || !summaryHost || !gridHost) return;

    const ganjil = heb.semester_ganjil || {};
    const genap = heb.semester_genap || {};
    const total = heb.total_year || {};

    summaryHost.innerHTML = `
      <div class="cal-heb-summary-box">
        <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;">Semester Ganjil (Jul–Des)</div>
        <div style="font-size:20px;font-weight:800;color:#116944;margin-top:3px;">${Number(ganjil.effective_days || 0)} Hari Efektif</div>
        <div style="font-size:12px;color:#475569;margin-top:2px;">Jumat: ${Number(ganjil.friday_days || 0)} • Libur Kalender: ${Number(ganjil.calendar_holiday_days || 0)}</div>
      </div>
      <div class="cal-heb-summary-box">
        <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;">Semester Genap (Jan–Jun)</div>
        <div style="font-size:20px;font-weight:800;color:#116944;margin-top:3px;">${Number(genap.effective_days || 0)} Hari Efektif</div>
        <div style="font-size:12px;color:#475569;margin-top:2px;">Jumat: ${Number(genap.friday_days || 0)} • Libur Kalender: ${Number(genap.calendar_holiday_days || 0)}</div>
      </div>
      <div class="cal-heb-summary-box" style="background:#ecfdf5;border-color:#a7f3d0;">
        <div style="font-size:11.5px;font-weight:700;color:#166534;text-transform:uppercase;">Total 1 Tahun (${esc(heb.academic_year_id)})</div>
        <div style="font-size:20px;font-weight:800;color:#0f172a;margin-top:3px;">${Number(total.effective_days || 0)} Hari Efektif</div>
        <div style="font-size:12px;color:#166534;margin-top:2px;">Dari ${Number(total.total_days || 0)} hari kalender • ${Number(total.event_count || 0)} agenda</div>
      </div>
    `;

    gridHost.innerHTML = (heb.months || [])
      .map((m) => `
        <div class="cal-heb-month-card" data-cal-jump-month="${m.year}-${m.month}">
          <div class="cal-heb-month-head">
            <span class="cal-heb-month-name">${esc(m.month_label)}</span>
            <span class="cal-heb-sem-tag">${esc(m.semester === 'GANJIL' ? 'Ganjil' : 'Genap')}</span>
          </div>
          <div class="cal-heb-stat-row"><span>Hari Efektif Belajar</span><strong style="color:#116944;">${m.effective_days} hari</strong></div>
          <div class="cal-heb-stat-row"><span>Libur / Non-KBM</span><strong style="color:#dc2626;">${m.non_effective_days} hari</strong></div>
          <div class="cal-heb-stat-row"><span>Agenda Tercatat</span><strong>${m.event_count} agenda</strong></div>
        </div>
      `)
      .join('');
  }

  function renderMobileShell() {
    const mobMonthTitle = document.getElementById('calMobMonthMain');
    const mobMonthHijri = document.getElementById('calMobMonthHijri');
    const mobDaysGrid = document.getElementById('calMobDaysGrid');
    const mobAgendaHead = document.getElementById('calMobAgendaTitle');
    const mobAgendaList = document.getElementById('calMobAgendaList');
    const mobCalPane = document.getElementById('calMobCalendarPane');
    const mobChipsWrap = document.getElementById('calMobChipsWrap');
    const mobYearBar = document.getElementById('calMobYearBar');
    const mobYearLabel = document.getElementById('calMobYearLabel');
    const mobListSearch = document.getElementById('calMobListSearchInput');
    const mobHebPane = document.getElementById('calMobHebPane');

    if (mobMonthTitle) {
      mobMonthTitle.textContent = `${MONTH_NAMES_ID[state.viewMonth] || ''} ${state.viewYear}`;
    }
    if (mobMonthHijri) {
      mobMonthHijri.textContent = formatHijriMonthSubtitle(state.viewYear, state.viewMonth);
    }

    document.querySelectorAll('.cal-mob-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.calMobTab === state.mobileTab);
    });

    if (mobCalPane) mobCalPane.style.display = state.mobileTab === 'calendar' ? '' : 'none';
    if (mobChipsWrap) mobChipsWrap.style.display = state.mobileTab === 'heb' ? 'none' : '';
    if (mobAgendaHead) mobAgendaHead.style.display = state.mobileTab === 'heb' ? 'none' : '';
    if (mobHebPane) mobHebPane.style.display = state.mobileTab === 'heb' ? '' : 'none';

    if (mobYearBar) {
      mobYearBar.style.display = state.mobileTab === 'calendar' ? 'none' : 'flex';
    }
    if (mobListSearch) {
      mobListSearch.style.display = state.mobileTab === 'list' ? '' : 'none';
    }
    if (mobYearLabel) {
      mobYearLabel.style.display = state.mobileTab === 'heb' ? '' : 'none';
    }

    const allEvents = (state.overview && Array.isArray(state.overview.events)) ? state.overview.events : [];
    const todayIso = getWibToday();

    if (mobDaysGrid) {
      const weeks = buildMonthCalendarMatrix(state.viewYear, state.viewMonth);
      mobDaysGrid.innerHTML = weeks
        .flat()
        .map((cell) => {
          const dayEvents = getEventsForDate(cell.iso, allEvents);
          const classes = ['cal-mob-day-btn'];
          if (!cell.inMonth) classes.push('is-outside');
          if (cell.isFriday) classes.push('is-friday');
          if (cell.iso === todayIso) classes.push('is-today');
          if (cell.iso === state.selectedDate) classes.push('is-selected');

          const uniqueCats = [];
          dayEvents.forEach((ev) => {
            if (!uniqueCats.includes(ev.category)) uniqueCats.push(ev.category);
          });
          const barsHtml = uniqueCats
            .slice(0, 3)
            .map((cat) => `<span class="cal-mob-bar" style="background:${(CATEGORY_META[cat] || {}).color || '#10b981'};"></span>`)
            .join('');

          return `
            <button type="button" class="${classes.join(' ')}" data-cal-mob-date="${esc(cell.iso)}">
              <span class="cal-mob-day-num">${cell.day}</span>
              <span class="cal-mob-bars">${barsHtml}</span>
            </button>
          `;
        })
        .join('');
    }

    document.querySelectorAll('.cal-mob-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.calMobCat === state.mobCategoryFilter);
    });

    let listEvents = state.mobileTab === 'list'
      ? [...allEvents]
      : getEventsForMonth(state.viewYear, state.viewMonth, allEvents);

    if (!state.mobShowAllInMonth && state.mobileTab === 'calendar' && state.selectedDate) {
      listEvents = getEventsForDate(state.selectedDate, allEvents);
    }

    if (state.mobCategoryFilter && state.mobCategoryFilter !== 'ALL') {
      listEvents = listEvents.filter((ev) => ev.category === state.mobCategoryFilter);
    }

    if (state.mobileTab === 'list' && state.mobListSearch && state.mobListSearch.trim()) {
      const q = state.mobListSearch.trim().toLowerCase();
      listEvents = listEvents.filter(
        (ev) =>
          String(ev.title || '').toLowerCase().includes(q) ||
          String(ev.location || '').toLowerCase().includes(q) ||
          String(ev.description || '').toLowerCase().includes(q)
      );
    }

    if (mobAgendaHead) {
      const mName = MONTH_NAMES_ID[state.viewMonth] || '';
      const headingText = state.mobileTab === 'list'
        ? 'Daftar Agenda'
        : (!state.mobShowAllInMonth && state.selectedDate
            ? `Agenda ${formatDateIdShort(state.selectedDate)}`
            : `Agenda ${mName}`);
      mobAgendaHead.innerHTML = `
        <div class="cal-mob-agenda-heading">${esc(headingText)} <span class="cal-mob-agenda-count">&bull; ${listEvents.length} Kegiatan</span></div>
        ${state.mobileTab === 'calendar'
          ? `<button type="button" id="calMobScopeToggleBtn" class="cal-mob-scope-btn">${state.mobShowAllInMonth ? 'Filter Tgl Terpilih' : 'Lihat Sebulan'}</button>`
          : ''}
      `;
    }

    if (mobAgendaList) {
      if (state.mobileTab === 'heb') {
        mobAgendaList.style.display = 'none';
      } else {
        mobAgendaList.style.display = 'flex';
        if (listEvents.length === 0) {
          mobAgendaList.innerHTML = `<div class="cal-mob-card" style="text-align:center;color:#64748b;font-size:13px;">Tidak ada agenda untuk filter ini.</div>`;
        } else {
          mobAgendaList.innerHTML = listEvents
            .map((ev) => {
              const rangeStr = formatDateRangeInline(ev.start_date, ev.end_date);
              const shortCat = getEventCategoryBadgeText(ev);
              const metaStr = buildMobileEventMetaText(ev);
              const moreBtnHtml = `<button type="button" class="cal-mob-more-btn" data-cal-mob-menu="${esc(ev.event_id)}" aria-label="Opsi Agenda">&ctdot;</button>`;

              return `
                <div class="cal-mob-agenda-card cal-mob-agenda-card--${esc(ev.category)}" data-cal-mob-card="${esc(ev.event_id)}">
                  <div class="cal-mob-card-top">
                    <div class="cal-mob-card-badges">
                      <span class="cal-mob-date-pill cal-mob-date-pill--${esc(ev.category)}">${esc(rangeStr)}</span>
                      <span class="cal-cat-badge cal-cat-badge--${esc(ev.category)}">${esc(shortCat)}</span>
                    </div>
                    ${moreBtnHtml}
                  </div>
                  <div class="cal-mob-card-title">${esc(ev.title)}</div>
                  <div class="cal-mob-card-meta">${esc(metaStr)}</div>
                </div>
              `;
            })
            .join('');
        }
      }
    }

    if (mobHebPane && state.mobileTab === 'heb') {
      const kpi = (state.overview && state.overview.month_kpi) || {};
      const heb = state.overview && state.overview.yearly_heb;
      const ganjil = (heb && heb.semester_ganjil) || {};
      const genap = (heb && heb.semester_genap) || {};
      const total = (heb && heb.total_year) || {};
      const monthRows = ((heb && heb.months) || [])
        .map((m) => `
          <div class="cal-mob-heb-row" data-cal-mob-jump-month="${m.year}-${m.month}">
            <div><strong>${esc(m.month_label)}</strong> <span style="font-size:11px;color:#64748b;">(${m.semester === 'GANJIL' ? 'Ganjil' : 'Genap'})</span></div>
            <div style="text-align:right;"><strong style="color:#116944;">${m.effective_days} HEB</strong> <span style="font-size:11px;color:#dc2626;">/ ${m.non_effective_days} Libur</span></div>
          </div>
        `)
        .join('');

      mobHebPane.innerHTML = `
        <div class="cal-mob-card" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:10px;">
              <div style="font-size:11px;color:#166534;font-weight:700;">HEB Bulan Ini</div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;">${Number(kpi.effective_days || 0)} Hari</div>
            </div>
            <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:10px;">
              <div style="font-size:11px;color:#991b1b;font-weight:700;">Libur &amp; Non-KBM</div>
              <div style="font-size:18px;font-weight:800;color:#dc2626;">${Number(kpi.holiday_non_kbm_days || 0)} Hari</div>
            </div>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px;font-size:12px;color:#334155;">
            <div><strong>Ganjil:</strong> ${Number(ganjil.effective_days || 0)} Hari Efektif &bull; <strong>Genap:</strong> ${Number(genap.effective_days || 0)} Hari Efektif</div>
            <div style="margin-top:3px;"><strong>Total Setahun:</strong> ${Number(total.effective_days || 0)} Hari Efektif Belajar</div>
          </div>
          <div>${monthRows}</div>
        </div>
      `;
    }
  }

  function openMobileActionSheet(eventId) {
    const events = (state.overview && state.overview.events) || [];
    const ev = events.find((x) => x.event_id === eventId);
    const sheet = document.getElementById('calMobActionSheet');
    if (!sheet || !ev) return;

    state.activeSheetEventId = eventId;
    const badgesEl = document.getElementById('calMobSheetBadges');
    const titleEl = document.getElementById('calMobSheetTitle');
    const metaEl = document.getElementById('calMobSheetMeta');
    const descEl = document.getElementById('calMobSheetDesc');
    const adminActionsEl = document.getElementById('calMobSheetAdminActions');

    if (badgesEl) {
      const rangeStr = formatDateRangeInline(ev.start_date, ev.end_date);
      const shortCat = getEventCategoryBadgeText(ev);
      badgesEl.innerHTML = `
        <span class="cal-mob-date-pill cal-mob-date-pill--${esc(ev.category)}">${esc(rangeStr)}</span>
        <span class="cal-cat-badge cal-cat-badge--${esc(ev.category)}">${esc(shortCat)}</span>
        ${buildEventModeBadgeHtml(ev)}
      `;
    }
    if (titleEl) titleEl.textContent = ev.title || '-';
    if (metaEl) metaEl.textContent = buildMobileEventMetaText(ev);
    if (descEl) {
      if (ev.description) {
        descEl.textContent = ev.description;
        descEl.style.display = '';
      } else {
        descEl.textContent = '';
        descEl.style.display = 'none';
      }
    }
    if (adminActionsEl) {
      adminActionsEl.style.display = state.canManage && !ev.is_overlay ? 'flex' : 'none';
    }
    sheet.style.display = 'flex';
  }

  function closeMobileActionSheet() {
    const sheet = document.getElementById('calMobActionSheet');
    if (sheet) sheet.style.display = 'none';
    state.activeSheetEventId = null;
  }

  function renderAllViews() {
    if (!state.overview) return;
    state.canManage = Boolean(state.overview.permissions && state.overview.permissions.can_manage);

    // Admin action visibility
    ['calAddBtn', 'calMobAddBtn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = state.canManage ? '' : 'none';
    });

    renderYearOptions();
    renderDesktopKpis();

    // Switch Desktop Mode Panes
    document.querySelectorAll('.cal-mode-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.calMode === state.activeMode);
    });
    const monthPane = document.getElementById('calMonthModePane');
    const listPane = document.getElementById('calListModePane');
    const yearPane = document.getElementById('calYearModePane');
    if (monthPane) monthPane.style.display = state.activeMode === 'month' ? '' : 'none';
    if (listPane) listPane.style.display = state.activeMode === 'list' ? '' : 'none';
    if (yearPane) yearPane.style.display = state.activeMode === 'year' ? '' : 'none';

    renderDesktopCalendarGrid();
    renderDesktopSidePanel();
    renderDesktopListView();
    renderDesktopYearMap();
    renderMobileShell();
  }

  async function loadOverview() {
    if (typeof window.simataClient === 'undefined' || typeof window.simataClient.getCalendarOverview !== 'function') {
      return;
    }
    state.loading = true;
    try {
      const res = await window.simataClient.getCalendarOverview({
        academic_year_id: state.academicYearId || undefined,
        year: state.viewYear,
        month: state.viewMonth,
        include_achievements: true
      });
      const ov = (res && res.data) || {};
      state.overview = ov;
      state.academicYearId = ov.selected_academic_year_id || state.academicYearId || '2026/2027';
      cacheHolidayMapFromOverview(ov);

      if (state.pendingOpenOpts && state.pendingOpenOpts.date) {
        const target = String(state.pendingOpenOpts.date).slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(target)) {
          state.selectedDate = target;
          const [ty, tm] = target.split('-').map((n) => parseInt(n, 10));
          if (ty !== state.viewYear || tm !== state.viewMonth) {
            state.viewYear = ty;
            state.viewMonth = tm;
            state.pendingOpenOpts = null;
            return await loadOverview();
          }
        }
        state.pendingOpenOpts = null;
      }

      if (!state.selectedDate) {
        state.selectedDate = ov.today || getWibToday();
      }
      renderAllViews();
      syncCrossMenuIntegrations(ov);
    } catch (err) {
      showToast(err?.message || 'Gagal memuat Kalender Akademik.', true);
    } finally {
      state.loading = false;
    }
  }

  function changeMonth(delta) {
    let m = state.viewMonth + delta;
    let y = state.viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    state.viewYear = y;
    state.viewMonth = m;
    state.selectedDate = `${y}-${String(m).padStart(2, '0')}-01`;
    loadOverview();
  }

  function jumpToToday() {
    const todayIso = getWibToday();
    const [y, m] = todayIso.split('-').map((n) => parseInt(n, 10));
    state.viewYear = y;
    state.viewMonth = m;
    state.selectedDate = todayIso;
    state.mobShowAllInMonth = true;
    loadOverview();
  }

  function syncCustomCategoryField(shouldFocus = false) {
    const sel = document.getElementById('calFormCategorySelect');
    const grp = document.getElementById('calFormCustomCategoryGroup');
    const inp = document.getElementById('calFormCustomCategoryInput');
    if (!sel || !grp || !inp) return;
    const isCustom = sel.value === 'LAINNYA';
    grp.style.display = isCustom ? '' : 'none';
    inp.required = isCustom;
    if (isCustom && shouldFocus) {
      setTimeout(() => { try { inp.focus(); } catch (_) {} }, 30);
    }
  }

  function syncAttendanceModeFields() {
    const modeSel = document.getElementById('calFormAttendanceModeSelect');
    const targetGrp = document.getElementById('calFormAttendanceTargetGroup');
    const autoAlpaGrp = document.getElementById('calFormDailyAutoAlpaGroup');
    if (!modeSel) return;
    const isDaily = modeSel.value === 'DAILY_ONCE';
    if (targetGrp) targetGrp.style.display = isDaily ? '' : 'none';
    if (autoAlpaGrp) autoAlpaGrp.style.display = isDaily ? '' : 'none';
  }

  function applyDefaultModeForCategory(cat) {
    const modeSel = document.getElementById('calFormAttendanceModeSelect');
    const targetSel = document.getElementById('calFormAttendanceTargetSelect');
    if (!modeSel) return;
    if (cat === 'LIBUR') {
      modeSel.value = 'HOLIDAY';
      if (targetSel) targetSel.value = 'ALL';
    } else if (cat === 'RAPAT') {
      modeSel.value = 'DAILY_ONCE';
      if (targetSel) targetSel.value = 'TEACHERS_ONLY';
    } else if (cat === 'UJIAN' || cat === 'KEGIATAN' || cat === 'PONDOK') {
      modeSel.value = 'DAILY_ONCE';
      if (targetSel) targetSel.value = 'ALL';
    } else {
      modeSel.value = 'KBM_NORMAL';
      if (targetSel) targetSel.value = 'ALL';
    }
    syncAttendanceModeFields();
  }

  function openEventModal(eventObj = null, defaultDate = '') {
    const modal = document.getElementById('calEventFormModal');
    const titleEl = document.getElementById('calFormModalTitle');
    if (!modal) return;

    state.editingEventId = eventObj ? eventObj.event_id : null;
    if (titleEl) {
      titleEl.textContent = eventObj ? 'Edit Agenda Kalender Akademik' : 'Tambah Agenda Kalender Akademik';
    }

    const baseDate = defaultDate || state.selectedDate || getWibToday();
    document.getElementById('calFormTitleInput').value = eventObj ? eventObj.title : '';
    document.getElementById('calFormCategorySelect').value = eventObj ? eventObj.category : 'KEGIATAN';
    const customCatInp = document.getElementById('calFormCustomCategoryInput');
    if (customCatInp) {
      customCatInp.value = eventObj && eventObj.custom_category ? eventObj.custom_category : '';
    }
    syncCustomCategoryField(false);
    document.getElementById('calFormStartDateInput').value = eventObj ? eventObj.start_date : baseDate;
    document.getElementById('calFormEndDateInput').value = eventObj ? eventObj.end_date : baseDate;
    document.getElementById('calFormStartTimeInput').value = eventObj && eventObj.start_time ? eventObj.start_time : '';
    document.getElementById('calFormEndTimeInput').value = eventObj && eventObj.end_time ? eventObj.end_time : '';
    document.getElementById('calFormLocationInput').value = eventObj ? (eventObj.location || '') : '';
    document.getElementById('calFormAssessmentSelect').value = eventObj && eventObj.linked_assessment_type ? eventObj.linked_assessment_type : '';
    document.getElementById('calFormAudienceSelect').value = eventObj ? (eventObj.audience || 'ALL') : 'ALL';

    const modeSel = document.getElementById('calFormAttendanceModeSelect');
    const targetSel = document.getElementById('calFormAttendanceTargetSelect');
    const fridaysChk = document.getElementById('calFormIncludeFridaysCheck');
    const dailyAlpaChk = document.getElementById('calFormDailyAutoAlpaCheck');
    if (eventObj) {
      if (modeSel) modeSel.value = resolveEventModeCode(eventObj);
      if (targetSel) targetSel.value = eventObj.attendance_target || 'ALL';
      if (fridaysChk) fridaysChk.checked = Boolean(eventObj.include_fridays);
      if (dailyAlpaChk) dailyAlpaChk.checked = Boolean(eventObj.daily_auto_alpa);
      syncAttendanceModeFields();
    } else {
      applyDefaultModeForCategory('KEGIATAN');
      if (fridaysChk) fridaysChk.checked = isIsoFriday(baseDate);
      if (dailyAlpaChk) dailyAlpaChk.checked = false;
    }

    document.getElementById('calFormDescInput').value = eventObj ? (eventObj.description || '') : '';

    modal.style.display = 'flex';
  }

  function closeEventModal() {
    const modal = document.getElementById('calEventFormModal');
    if (modal) modal.style.display = 'none';
    if (typeof window.hideModalProcessing === 'function') {
      window.hideModalProcessing('calEventFormModal');
    }
    state.editingEventId = null;
  }

  async function submitEventForm(e, forceConfirm = false) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const categoryVal = document.getElementById('calFormCategorySelect').value;
    const customCatVal = document.getElementById('calFormCustomCategoryInput')
      ? document.getElementById('calFormCustomCategoryInput').value.trim()
      : '';
    const modeVal = document.getElementById('calFormAttendanceModeSelect')
      ? document.getElementById('calFormAttendanceModeSelect').value
      : (categoryVal === 'LIBUR' ? 'HOLIDAY' : 'DAILY_ONCE');
    const targetVal = document.getElementById('calFormAttendanceTargetSelect')
      ? document.getElementById('calFormAttendanceTargetSelect').value
      : 'ALL';
    const includeFridays = document.getElementById('calFormIncludeFridaysCheck')
      ? document.getElementById('calFormIncludeFridaysCheck').checked
      : false;
    const dailyAutoAlpa = document.getElementById('calFormDailyAutoAlpaCheck')
      ? document.getElementById('calFormDailyAutoAlpaCheck').checked
      : false;

    const payload = {
      academic_year_id: state.academicYearId || '2026/2027',
      title: document.getElementById('calFormTitleInput').value.trim(),
      category: categoryVal,
      custom_category: categoryVal === 'LAINNYA' ? customCatVal : null,
      start_date: document.getElementById('calFormStartDateInput').value,
      end_date: document.getElementById('calFormEndDateInput').value || document.getElementById('calFormStartDateInput').value,
      start_time: document.getElementById('calFormStartTimeInput').value.trim(),
      end_time: document.getElementById('calFormEndTimeInput').value.trim(),
      location: document.getElementById('calFormLocationInput').value.trim(),
      linked_assessment_type: document.getElementById('calFormAssessmentSelect').value || null,
      audience: document.getElementById('calFormAudienceSelect').value,
      attendance_mode: modeVal,
      attendance_target: modeVal === 'DAILY_ONCE' ? targetVal : 'ALL',
      include_fridays: includeFridays,
      daily_auto_alpa: modeVal === 'DAILY_ONCE' ? dailyAutoAlpa : false,
      disables_kbm: modeVal !== 'KBM_NORMAL',
      is_full_holiday: modeVal === 'HOLIDAY',
      description: document.getElementById('calFormDescInput').value.trim(),
      force_confirm_existing: Boolean(forceConfirm)
    };

    if (!payload.title || !payload.start_date) {
      showToast('Judul agenda dan tanggal mulai wajib diisi.', true);
      return;
    }
    if (payload.category === 'LAINNYA' && !payload.custom_category) {
      showToast('Nama kategori kustom wajib diisi saat memilih Lainnya.', true);
      return;
    }

    if (typeof window.showModalProcessing === 'function') {
      window.showModalProcessing(
        'calEventFormModal',
        state.editingEventId ? 'Memperbarui Agenda...' : 'Menyimpan Agenda...',
        'Menyinkronkan kalender, mode presensi Responder, dan pengingat.'
      );
    }
    showLoadingToast(
      state.editingEventId ? 'Memperbarui Agenda...' : 'Menyimpan Agenda...',
      'Menyinkronkan Kalender Akademik & mode presensi madrasah.'
    );

    try {
      if (state.editingEventId) {
        await window.simataClient.updateCalendarEvent(state.editingEventId, payload);
        showToast('Agenda kalender akademik berhasil diperbarui.');
      } else {
        await window.simataClient.createCalendarEvent(payload);
        showToast('Agenda kalender akademik berhasil disimpan.');
      }
      monthHolidayCache.clear();
      monthDailyActivityCache.clear();
      closeEventModal();
      await loadOverview();
      if (typeof window.__simataRefreshDashboardCalendar === 'function') {
        window.__simataRefreshDashboardCalendar();
      }
    } catch (err) {
      if (typeof window.hideModalProcessing === 'function') {
        window.hideModalProcessing('calEventFormModal');
      }
      if (err && err.code === 'CALENDAR_EXISTING_ATTENDANCE_WARNING' && !forceConfirm) {
        openExistingAttConfirmModal(err, () => {
          submitEventForm(null, true);
        });
        return;
      }
      showToast(err?.message || 'Gagal menyimpan agenda kalender.', true);
    }
  }

  function openDeleteConfirmModal(eventId) {
    const events = (state.overview && state.overview.events) || [];
    const target = events.find((ev) => ev.event_id === eventId);
    const modal = document.getElementById('calDeleteConfirmModal');
    if (!modal || !target) return;

    state.pendingDeleteEventId = eventId;
    const titleEl = document.getElementById('calDeleteConfirmTitle');
    const metaEl = document.getElementById('calDeleteConfirmMeta');
    if (titleEl) titleEl.textContent = target.title || '-';
    if (metaEl) {
      const dateStr = target.start_date === target.end_date
        ? formatDateIdShort(target.start_date)
        : `${formatDateIdShort(target.start_date)} – ${formatDateIdShort(target.end_date)}`;
      metaEl.textContent = `${dateStr} • ${target.category_label || target.category}`;
    }
    modal.style.display = 'flex';
  }

  function closeDeleteConfirmModal() {
    const modal = document.getElementById('calDeleteConfirmModal');
    if (modal) modal.style.display = 'none';
    if (typeof window.hideModalProcessing === 'function') {
      window.hideModalProcessing('calDeleteConfirmModal');
    }
    state.pendingDeleteEventId = null;
  }

  async function confirmDeleteEvent() {
    const eventId = state.pendingDeleteEventId;
    if (!eventId) return;

    if (typeof window.showModalProcessing === 'function') {
      window.showModalProcessing(
        'calDeleteConfirmModal',
        'Menghapus Agenda...',
        'Menyinkronkan Kalender Akademik & Auto-Alpa...'
      );
    }
    showLoadingToast('Menghapus Agenda...', 'Menyinkronkan Kalender Akademik & pengingat.');

    try {
      await window.simataClient.deleteCalendarEvent(eventId);
      monthHolidayCache.clear();
      monthDailyActivityCache.clear();
      closeDeleteConfirmModal();
      showToast('Agenda berhasil dihapus dari Kalender Akademik.', false, 'Agenda Dihapus');
      await loadOverview();
      if (typeof window.__simataRefreshDashboardCalendar === 'function') {
        window.__simataRefreshDashboardCalendar();
      }
    } catch (err) {
      if (typeof window.hideModalProcessing === 'function') {
        window.hideModalProcessing('calDeleteConfirmModal');
      }
      showToast(err?.message || 'Gagal menghapus agenda.', true);
    }
  }

  async function handleExportExcel() {
    if (!state.overview || typeof window.simataClient.exportFormattedExcel !== 'function') {
      showToast('Data kalender belum siap diekspor.', true);
      return;
    }
    const events = getFilteredEvents().filter((ev) => !ev.is_overlay);
    const headers = ['No', 'Tanggal Mulai', 'Tanggal Selesai', 'Nama Agenda / Kegiatan', 'Kategori', 'Waktu & Lokasi', 'Status KBM & Auto-Alpa', 'Audiens'];
    const rows = events.map((ev, idx) => [
      idx + 1,
      ev.start_date,
      ev.end_date,
      ev.title,
      ev.category_label || ev.category,
      `${ev.start_time ? `${ev.start_time}${ev.end_time ? `-${ev.end_time}` : ''} WIB` : 'Seharian'}${ev.location ? ` (${ev.location})` : ''}`,
      resolveEventModeCode(ev) === 'HOLIDAY' ? 'Libur Penuh (Auto-Alpa Nonaktif)' : (resolveEventModeCode(ev) === 'DAILY_ONCE' ? `Kegiatan 1× (${getEventTargetShortLabel(ev.attendance_target)})` : 'KBM Berjalan'),
      ev.audience === 'STAFF_ONLY' ? 'Admin & Guru' : 'Semua (Publik)'
    ]);

    try {
      await window.simataClient.exportFormattedExcel({
        filename: `Kalender_Akademik_${(state.academicYearId || '2026-2027').replace('/', '-')}.xlsx`,
        sheetName: 'Kalender Akademik',
        documentTitle: `KALENDER AKADEMIK MA AT-TAUJIH SARANG (${state.academicYearId || '2026/2027'})`,
        subtitleLines: [
          `Bulan Tinjauan: ${MONTH_NAMES_ID[state.viewMonth]} ${state.viewYear} • Hari Efektif Bulan Ini: ${Number(state.overview?.month_kpi?.effective_days || 0)} Hari`,
          `Total Hari Efektif Setahun: ${Number(state.overview?.yearly_heb?.total_year?.effective_days || 0)} Hari`
        ],
        headers,
        rows,
        summaryRows: [
          ['', '', '', 'RINGKASAN HARI EFEKTIF BELAJAR (HEB)', '', '', '', ''],
          ['', '', '', 'Semester Ganjil (Jul–Des)', `${Number(state.overview?.yearly_heb?.semester_ganjil?.effective_days || 0)} Hari Efektif`, '', '', ''],
          ['', '', '', 'Semester Genap (Jan–Jun)', `${Number(state.overview?.yearly_heb?.semester_genap?.effective_days || 0)} Hari Efektif`, '', '', '']
        ]
      });
      showToast('File Excel Kalender Akademik berhasil diunduh.');
    } catch (err) {
      showToast(err?.message || 'Gagal mengekspor Excel Kalender.', true);
    }
  }

  function handlePrintCalendar() {
    if (!state.overview) return;
    const sp = window.SimataPrint;
    const monthName = `${MONTH_NAMES_ID[state.viewMonth]} ${state.viewYear}`;
    const events = getFilteredEvents();
    const monthEvents = getEventsForMonth(state.viewYear, state.viewMonth, events);
    const weeks = buildMonthCalendarMatrix(state.viewYear, state.viewMonth);
    const heb = state.overview.yearly_heb || {};

    const weeksHtml = weeks
      .map((week) => {
        const tds = week
          .map((cell) => {
            const evs = getEventsForDate(cell.iso, events).slice(0, 3);
            const hijri = state.showHijri ? formatHijriShortCell(cell.iso) : '';
            const bg = cell.isFriday ? '#fef2f2' : (cell.inMonth ? '#ffffff' : '#f8fafc');
            const evsHtml = evs
              .map((ev) => `<div style="font-size:8.5px;padding:1.5px 4px;border-radius:3px;background:${(CATEGORY_META[ev.category] || {}).color || '#10b981'};color:#fff;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ev.title)}</div>`)
              .join('');
            return `
              <td style="width:14.28%;vertical-align:top;padding:5px;border:1px solid #cbd5e1;background:${bg};height:62px;">
                <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:${cell.isFriday ? '#dc2626' : (cell.inMonth ? '#0f172a' : '#94a3b8')};">
                  <span>${cell.day}</span>
                  <span style="font-weight:500;font-size:8.5px;color:#64748b;">${esc(hijri)}</span>
                </div>
                ${evsHtml}
              </td>
            `;
          })
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');

    const agendaRowsHtml = monthEvents.length
      ? monthEvents
          .map((ev, i) => `
            <tr>
              <td style="border:1px solid #cbd5e1;padding:4px 6px;text-align:center;">${i + 1}</td>
              <td style="border:1px solid #cbd5e1;padding:4px 6px;">${esc(ev.start_date === ev.end_date ? formatDateIdShort(ev.start_date) : `${formatDateIdShort(ev.start_date)} – ${formatDateIdShort(ev.end_date)}`)}</td>
              <td style="border:1px solid #cbd5e1;padding:4px 6px;font-weight:700;">${esc(ev.title)}</td>
              <td style="border:1px solid #cbd5e1;padding:4px 6px;">${esc(ev.category_label || ev.category)}</td>
              <td style="border:1px solid #cbd5e1;padding:4px 6px;">${ev.disables_kbm ? 'Non-KBM (Auto-Alpa Nonaktif)' : 'KBM Berjalan'}</td>
            </tr>
          `)
          .join('')
      : `<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#64748b;">Tidak ada agenda tercatat di bulan ini.</td></tr>`;

    const kopHtml = sp && typeof sp.buildHeaderHtml === 'function'
      ? sp.buildHeaderHtml({ title: `KALENDER AKADEMIK — ${monthName.toUpperCase()}`, subtitle: `Tahun Ajaran ${state.academicYearId}` })
      : `<div style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:10px;"><h2 style="margin:0;">MA AT-TAUJIH SARANG</h2><div>KALENDER AKADEMIK ${esc(monthName)} (${esc(state.academicYearId)})</div></div>`;

    const sigHtml = sp && typeof sp.buildSignatureHtml === 'function'
      ? sp.buildSignatureHtml({ rightRole: 'Kepala Madrasah', orientation: 'landscape' })
      : '';

    const docHtml = `<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8"><title>Kalender Akademik ${esc(monthName)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
</style></head><body>
  ${kopHtml}
  <div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;font-size:11px;">
    <strong>Kalender Bulan: ${esc(monthName)}</strong>
    <span>Hari Efektif Bulan Ini: <strong>${Number(state.overview?.month_kpi?.effective_days || 0)} Hari</strong> &bull; Total HEB Setahun: <strong>${Number(heb.total_year?.effective_days || 0)} Hari</strong></span>
  </div>
  <table>
    <thead>
      <tr style="background:#f8fafc;">
        <th style="border:1px solid #cbd5e1;padding:5px;">Senin</th>
        <th style="border:1px solid #cbd5e1;padding:5px;">Selasa</th>
        <th style="border:1px solid #cbd5e1;padding:5px;">Rabu</th>
        <th style="border:1px solid #cbd5e1;padding:5px;">Kamis</th>
        <th style="border:1px solid #cbd5e1;padding:5px;background:#fef2f2;color:#dc2626;">Jumat (Libur)</th>
        <th style="border:1px solid #cbd5e1;padding:5px;">Sabtu</th>
        <th style="border:1px solid #cbd5e1;padding:5px;">Ahad</th>
      </tr>
    </thead>
    <tbody>${weeksHtml}</tbody>
  </table>
  <div style="margin-top:10px;font-weight:700;">Daftar Agenda Bulan ${esc(monthName)}</div>
  <table style="margin-top:4px;table-layout:auto;font-size:10px;">
    <thead><tr style="background:#f8fafc;"><th style="border:1px solid #cbd5e1;padding:4px 6px;width:30px;">No</th><th style="border:1px solid #cbd5e1;padding:4px 6px;">Tanggal</th><th style="border:1px solid #cbd5e1;padding:4px 6px;">Agenda</th><th style="border:1px solid #cbd5e1;padding:4px 6px;">Kategori</th><th style="border:1px solid #cbd5e1;padding:4px 6px;">Status KBM</th></tr></thead>
    <tbody>${agendaRowsHtml}</tbody>
  </table>
  ${sigHtml}
</body></html>`;

    if (sp && typeof sp.printHtmlDocument === 'function') {
      sp.printHtmlDocument(docHtml);
      return;
    }
    const win = window.open('', '_blank', 'width=1100,height=780');
    if (!win) {
      showToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak kalender.', true);
      return;
    }
    win.document.open();
    win.document.write(docHtml);
    win.document.close();
    setTimeout(() => {
      try { win.focus(); win.print(); } catch (_) {}
    }, 450);
  }

  // Cross-Menu Integration Renderer (Home Dashboard, Jadwal, Responder, Nilai)
  function syncCrossMenuIntegrations(ov) {
    if (!ov) return;

    // 1. Home Dashboard Widget (#dashCalendarCard)
    const dashHost = document.getElementById('dashCalendarListHost');
    const dashBadge = document.getElementById('dashCalendarStatusBadge');
    const todaySt = ov.today_status || {};
    const todayMode = todaySt.attendance_mode || (todaySt.is_holiday_or_non_kbm ? 'HOLIDAY' : 'KBM_NORMAL');
    window.__simataTodayCalendarStatus = todaySt;
    if (dashBadge) {
      if (todayMode === 'DAILY_ONCE') {
        dashBadge.textContent = 'Kegiatan 1×';
        dashBadge.style.background = '#ede9fe';
        dashBadge.style.color = '#5b21b6';
      } else if (todaySt.is_holiday_or_non_kbm) {
        dashBadge.textContent = 'Hari Libur';
        dashBadge.style.background = '#fee2e2';
        dashBadge.style.color = '#b91c1c';
      } else {
        dashBadge.textContent = 'KBM Aktif';
        dashBadge.style.background = '#dcfce7';
        dashBadge.style.color = '#166534';
      }
    }
    if (dashHost) {
      const up = Array.isArray(ov.upcoming_events) ? ov.upcoming_events.slice(0, 3) : [];
      if (up.length === 0) {
        dashHost.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:4px 0;">Belum ada agenda terdekat untuk TA ${esc(ov.selected_academic_year_id || '2026/2027')}.</div>`;
      } else {
        dashHost.innerHTML = up
          .map((ev) => {
            const rangeStr = formatDateRangeInline(ev.start_date, ev.end_date);
            const mode = resolveEventModeCode(ev);
            const modeSub = mode === 'DAILY_ONCE'
              ? 'Mode Kegiatan 1×'
              : (mode === 'HOLIDAY' ? 'Libur Penuh' : 'Agenda Madrasah');
            const subText = ev.location ? `${modeSub} • ${ev.location}` : modeSub;
            return `
              <div class="dash-cal-item dash-cal-item--${esc(ev.category)}" onclick="if(typeof showCalendarView==='function')showCalendarView({date:'${esc(ev.start_date)}'});">
                <div class="dash-cal-item-left">
                  <span class="dash-cal-date-pill">${esc(rangeStr)}</span>
                  <div class="dash-cal-item-text">
                    <div class="dash-cal-item-title">${esc(ev.title)}</div>
                    <div class="dash-cal-item-sub">${esc(subText)}</div>
                  </div>
                </div>
                <span class="cal-cat-badge cal-cat-badge--${esc(ev.category)}">${esc(getEventCategoryBadgeText(ev))}</span>
              </div>
            `;
          })
          .join('');
      }
    }

    // 2. Jadwal Pelajaran & Responder Today Status Banners
    const bannerHtml = todayMode === 'DAILY_ONCE'
      ? `<div><strong>Mode Presensi Harian (1×) Aktif (${esc(todaySt.date)}):</strong> ${esc(todaySt.holiday_title || 'Kegiatan Madrasah')} &mdash; ${esc(getEventTargetShortLabel(todaySt.attendance_target))}, tanpa Jam Pelajaran 1–10.</div>
         <button type="button" class="cal-btn cal-btn--compact" onclick="if(typeof showCalendarView==='function')showCalendarView({date:'${esc(todaySt.date)}'});">Lihat Kalender &rarr;</button>`
      : (todaySt.is_holiday_or_non_kbm
          ? `<div><strong>Status Kalender Hari Ini (${esc(todaySt.date)}):</strong> ${esc(todaySt.holiday_title || 'Libur / Non-KBM')} &mdash; KBM &amp; Auto-Alpa Guru otomatis nonaktif.</div>
             <button type="button" class="cal-btn cal-btn--compact" onclick="if(typeof showCalendarView==='function')showCalendarView({date:'${esc(todaySt.date)}'});">Lihat Kalender &rarr;</button>`
          : (todaySt.events && todaySt.events.length > 0
              ? `<div><strong>Agenda Kalender Hari Ini:</strong> ${esc(todaySt.events.map((e) => e.title).join(', '))}</div>
                 <button type="button" class="cal-btn cal-btn--compact" onclick="if(typeof showCalendarView==='function')showCalendarView({date:'${esc(todaySt.date)}'});">Lihat Kalender &rarr;</button>`
              : ''));

    const schedBannerEl = document.getElementById('schedCalendarStatusBanner');
    if (schedBannerEl) {
      if (!bannerHtml) {
        schedBannerEl.style.display = 'none';
        schedBannerEl.innerHTML = '';
      } else {
        schedBannerEl.className = `cal-cross-banner${todayMode === 'DAILY_ONCE' ? ' cal-cross-banner--daily' : (todaySt.is_holiday_or_non_kbm ? ' cal-cross-banner--holiday' : '')}`;
        schedBannerEl.style.display = 'flex';
        schedBannerEl.innerHTML = bannerHtml;
      }
    }
    if (typeof window.__simataSyncResponderCalendarMode === 'function') {
      window.__simataSyncResponderCalendarMode(todaySt);
    } else {
      const respBannerEl = document.getElementById('respCalendarStatusBanner');
      if (respBannerEl) {
        if (!bannerHtml) {
          respBannerEl.style.display = 'none';
          respBannerEl.innerHTML = '';
        } else {
          respBannerEl.className = `cal-cross-banner${todayMode === 'DAILY_ONCE' ? ' cal-cross-banner--daily' : (todaySt.is_holiday_or_non_kbm ? ' cal-cross-banner--holiday' : '')}`;
          respBannerEl.style.display = 'flex';
          respBannerEl.innerHTML = bannerHtml;
        }
      }
    }

    // 3. Menu Nilai Exam/Rapor Banners
    window.__simataCalendarExamBanners = Array.isArray(ov.exam_banners) ? ov.exam_banners : [];
    if (typeof window.__simataSyncGradesCalendarBanner === 'function') {
      window.__simataSyncGradesCalendarBanner(window.__simataCalendarExamBanners);
    }
  }

  function bindEventsOnce() {
    if (state.initialized) return;
    state.initialized = true;

    const todayIso = getWibToday();
    const [y, m] = todayIso.split('-').map((n) => parseInt(n, 10));
    state.viewYear = y;
    state.viewMonth = m;
    state.selectedDate = todayIso;

    const deskYear = document.getElementById('calYearSelect');
    if (deskYear) {
      deskYear.addEventListener('change', () => {
        state.academicYearId = deskYear.value;
        loadOverview();
      });
    }
    const mobYear = document.getElementById('calMobYearSelect');
    if (mobYear) {
      mobYear.addEventListener('change', () => {
        state.academicYearId = mobYear.value;
        loadOverview();
      });
    }

    document.querySelectorAll('.cal-mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeMode = btn.dataset.calMode || 'month';
        renderAllViews();
      });
    });

    document.querySelectorAll('.cal-mob-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mobileTab = btn.dataset.calMobTab || 'calendar';
        renderAllViews();
      });
    });

    const prevBtn = document.getElementById('calPrevMonthBtn');
    const nextBtn = document.getElementById('calNextMonthBtn');
    const mobPrevBtn = document.getElementById('calMobPrevMonthBtn');
    const mobNextBtn = document.getElementById('calMobNextMonthBtn');
    if (prevBtn) prevBtn.addEventListener('click', () => changeMonth(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => changeMonth(1));
    if (mobPrevBtn) mobPrevBtn.addEventListener('click', () => changeMonth(-1));
    if (mobNextBtn) mobNextBtn.addEventListener('click', () => changeMonth(1));

    const todayBtn = document.getElementById('calTodayBtn');
    const mobTodayBtn = document.getElementById('calMobTodayBtn');
    if (todayBtn) todayBtn.addEventListener('click', jumpToToday);
    if (mobTodayBtn) mobTodayBtn.addEventListener('click', jumpToToday);

    const mobSearch = document.getElementById('calMobListSearchInput');
    if (mobSearch) {
      mobSearch.addEventListener('input', () => {
        state.mobListSearch = mobSearch.value;
        renderMobileShell();
      });
    }

    if (typeof window.matchMedia === 'function') {
      try {
        const mq = window.matchMedia('(max-width: 768px)');
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', syncMobileTopbarAcademicYear);
        }
      } catch (_) {}
    }

    const hijriToggle = document.getElementById('calHijriToggleInput');
    if (hijriToggle) {
      hijriToggle.addEventListener('change', () => {
        state.showHijri = hijriToggle.checked;
        renderDesktopCalendarGrid();
      });
    }

    document.querySelectorAll('[data-cal-filter-cat]').forEach((cb) => {
      cb.addEventListener('change', () => {
        state.enabledCategories[cb.dataset.calFilterCat] = cb.checked;
        renderDesktopCalendarGrid();
        renderDesktopSidePanel();
        renderDesktopListView();
      });
    });

    document.querySelectorAll('.cal-mob-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.mobCategoryFilter = chip.dataset.calMobCat || 'ALL';
        renderMobileShell();
      });
    });

    const listSearch = document.getElementById('calListSearchInput');
    if (listSearch) {
      listSearch.addEventListener('input', () => {
        state.listSearch = listSearch.value;
        renderDesktopListView();
      });
    }
    const listCat = document.getElementById('calListCategorySelect');
    if (listCat) {
      listCat.addEventListener('change', () => {
        state.listCategoryFilter = listCat.value;
        renderDesktopListView();
      });
    }

    const addBtn = document.getElementById('calAddBtn');
    const mobAddBtn = document.getElementById('calMobAddBtn');
    if (addBtn) addBtn.addEventListener('click', () => openEventModal(null, state.selectedDate));
    if (mobAddBtn) mobAddBtn.addEventListener('click', () => openEventModal(null, state.selectedDate));

    const expBtn = document.getElementById('calExportExcelBtn');
    if (expBtn) expBtn.addEventListener('click', handleExportExcel);

    const prtBtn = document.getElementById('calPrintBtn');
    if (prtBtn) prtBtn.addEventListener('click', handlePrintCalendar);

    // Event delegation on #calendarContent
    const root = document.getElementById('calendarContent');
    if (root) {
      root.addEventListener('click', (e) => {
        const dayCell = e.target.closest('[data-cal-date]');
        if (dayCell) {
          state.selectedDate = dayCell.dataset.calDate;
          renderDesktopCalendarGrid();
          renderDesktopSidePanel();
          return;
        }
        const mobDate = e.target.closest('[data-cal-mob-date]');
        if (mobDate) {
          const clickedIso = mobDate.dataset.calMobDate;
          if (state.selectedDate === clickedIso && !state.mobShowAllInMonth) {
            state.mobShowAllInMonth = true;
          } else {
            state.selectedDate = clickedIso;
            state.mobShowAllInMonth = false;
          }
          renderMobileShell();
          return;
        }
        if (e.target.closest('#calMobScopeToggleBtn')) {
          state.mobShowAllInMonth = !state.mobShowAllInMonth;
          renderMobileShell();
          return;
        }
        const mobJumpMonthEl = e.target.closest('[data-cal-mob-jump-month]');
        if (mobJumpMonthEl) {
          const [jy, jm] = mobJumpMonthEl.dataset.calMobJumpMonth.split('-').map((n) => parseInt(n, 10));
          state.viewYear = jy;
          state.viewMonth = jm;
          state.mobileTab = 'calendar';
          state.mobShowAllInMonth = true;
          state.selectedDate = `${jy}-${String(jm).padStart(2, '0')}-01`;
          loadOverview();
          return;
        }
        const mobMenuBtn = e.target.closest('[data-cal-mob-menu]');
        if (mobMenuBtn) {
          e.stopPropagation();
          openMobileActionSheet(mobMenuBtn.dataset.calMobMenu);
          return;
        }
        const mobCardEl = e.target.closest('[data-cal-mob-card]');
        if (mobCardEl) {
          openMobileActionSheet(mobCardEl.dataset.calMobCard);
          return;
        }
        if (e.target.closest('#calQuickAddSelectedBtn')) {
          openEventModal(null, state.selectedDate);
          return;
        }
        const jumpEl = e.target.closest('[data-cal-jump]');
        if (jumpEl) {
          const dIso = jumpEl.dataset.calJump;
          if (/^\d{4}-\d{2}-\d{2}$/.test(dIso)) {
            const [jy, jm] = dIso.split('-').map((n) => parseInt(n, 10));
            state.selectedDate = dIso;
            if (jy !== state.viewYear || jm !== state.viewMonth) {
              state.viewYear = jy;
              state.viewMonth = jm;
              loadOverview();
            } else {
              renderDesktopCalendarGrid();
              renderDesktopSidePanel();
            }
          }
          return;
        }
        const jumpMonthEl = e.target.closest('[data-cal-jump-month]');
        if (jumpMonthEl) {
          const [jy, jm] = jumpMonthEl.dataset.calJumpMonth.split('-').map((n) => parseInt(n, 10));
          state.viewYear = jy;
          state.viewMonth = jm;
          state.activeMode = 'month';
          state.selectedDate = `${jy}-${String(jm).padStart(2, '0')}-01`;
          loadOverview();
          return;
        }
        const editBtn = e.target.closest('[data-cal-edit]');
        if (editBtn) {
          const evId = editBtn.dataset.calEdit;
          const ev = ((state.overview && state.overview.events) || []).find((x) => x.event_id === evId);
          if (ev) openEventModal(ev);
          return;
        }
        const delBtn = e.target.closest('[data-cal-delete]');
        if (delBtn) {
          openDeleteConfirmModal(delBtn.dataset.calDelete);
        }
      });
    }

    // Modal bindings
    const form = document.getElementById('calEventFormElement');
    if (form) form.addEventListener('submit', submitEventForm);
    const closeBtn = document.getElementById('calFormCloseBtn');
    const cancelBtn = document.getElementById('calFormCancelBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeEventModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeEventModal);
    const modal = document.getElementById('calEventFormModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeEventModal();
      });
    }

    // Mobile Action Sheet bindings
    const mobSheet = document.getElementById('calMobActionSheet');
    const mobSheetClose = document.getElementById('calMobSheetCloseBtn');
    const mobSheetEdit = document.getElementById('calMobSheetEditBtn');
    const mobSheetDelete = document.getElementById('calMobSheetDeleteBtn');
    if (mobSheetClose) mobSheetClose.addEventListener('click', closeMobileActionSheet);
    if (mobSheet) {
      mobSheet.addEventListener('click', (e) => {
        if (e.target === mobSheet) closeMobileActionSheet();
      });
    }
    if (mobSheetEdit) {
      mobSheetEdit.addEventListener('click', () => {
        const evId = state.activeSheetEventId;
        closeMobileActionSheet();
        const ev = ((state.overview && state.overview.events) || []).find((x) => x.event_id === evId);
        if (ev) openEventModal(ev);
      });
    }
    if (mobSheetDelete) {
      mobSheetDelete.addEventListener('click', () => {
        const evId = state.activeSheetEventId;
        closeMobileActionSheet();
        if (evId) openDeleteConfirmModal(evId);
      });
    }

    // Delete confirm modal bindings (SIMATA custom modal)
    const delCloseBtn = document.getElementById('calDeleteCloseBtn');
    const delCancelBtn = document.getElementById('calDeleteCancelBtn');
    const delConfirmBtn = document.getElementById('calDeleteConfirmBtn');
    if (delCloseBtn) delCloseBtn.addEventListener('click', closeDeleteConfirmModal);
    if (delCancelBtn) delCancelBtn.addEventListener('click', closeDeleteConfirmModal);
    if (delConfirmBtn) delConfirmBtn.addEventListener('click', confirmDeleteEvent);
    const delModal = document.getElementById('calDeleteConfirmModal');
    if (delModal) {
      delModal.addEventListener('click', (e) => {
        if (e.target === delModal) closeDeleteConfirmModal();
      });
    }

    bindExistingAttModalOnce();

    // Toggle custom category field & auto-select attendance mode when user switches category
    const catSelect = document.getElementById('calFormCategorySelect');
    if (catSelect) {
      catSelect.addEventListener('change', () => {
        syncCustomCategoryField(true);
        if (!state.editingEventId) {
          applyDefaultModeForCategory(catSelect.value);
        }
      });
    }
    const modeSelect = document.getElementById('calFormAttendanceModeSelect');
    if (modeSelect) {
      modeSelect.addEventListener('change', syncAttendanceModeFields);
    }
  }

  let pendingExistingAttProceed = null;
  let existingAttModalBound = false;

  function closeExistingAttConfirmModal() {
    const modal = document.getElementById('calExistingAttConfirmModal');
    if (modal) modal.style.display = 'none';
    pendingExistingAttProceed = null;
  }

  function bindExistingAttModalOnce() {
    if (existingAttModalBound) return;
    const modal = document.getElementById('calExistingAttConfirmModal');
    if (!modal) return;
    existingAttModalBound = true;
    const closeBtn = document.getElementById('calExistingAttCloseBtn');
    const cancelBtn = document.getElementById('calExistingAttCancelBtn');
    const proceedBtn = document.getElementById('calExistingAttProceedBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeExistingAttConfirmModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeExistingAttConfirmModal);
    if (proceedBtn) {
      proceedBtn.addEventListener('click', () => {
        const cb = pendingExistingAttProceed;
        closeExistingAttConfirmModal();
        if (typeof cb === 'function') cb();
      });
    }
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeExistingAttConfirmModal();
    });
  }

  function openExistingAttConfirmModal(err, onProceed) {
    bindExistingAttModalOnce();
    const modal = document.getElementById('calExistingAttConfirmModal');
    if (!modal) {
      if (typeof showToast === 'function') showToast((err && err.message) || 'Terdapat data presensi eksisting.', true);
      return;
    }
    pendingExistingAttProceed = typeof onProceed === 'function' ? onProceed : null;
    const msgEl = document.getElementById('calExistingAttMessage');
    const sumEl = document.getElementById('calExistingAttSummary');
    if (msgEl) msgEl.textContent = (err && err.message) || 'Rentang tanggal tersebut sudah memiliki data presensi tercatat.';
    const ex = (err && err.details && err.details.existing_attendance) || {};
    if (sumEl) {
      const parts = [];
      if (ex.student_kbm_count) parts.push(`Siswa KBM: ${ex.student_kbm_count} baris`);
      if (ex.student_daily_count) parts.push(`Siswa 1×: ${ex.student_daily_count} baris`);
      if (ex.teacher_kbm_count) parts.push(`Guru KBM: ${ex.teacher_kbm_count} baris`);
      if (ex.teacher_daily_count) parts.push(`Guru 1×: ${ex.teacher_daily_count} baris`);
      sumEl.textContent = parts.length > 0 ? parts.join(' • ') : `Total: ${Number((err && err.details && err.details.conflict_count) || 0)} rekaman`;
    }
    modal.style.display = 'flex';
  }

  window.__simataPromptCalendarExistingAttConfirm = openExistingAttConfirmModal;

  window.__simataOpenCalendarModule = function (opts = null) {
    bindEventsOnce();
    if (opts && typeof opts === 'object') {
      state.pendingOpenOpts = opts;
    }
    loadOverview();
  };

  window.__simataSyncCalendarLeave = function () {
    // Reserved for future cleanup when leaving view
  };

  window.__simataRefreshDashboardCalendar = async function () {
    if (typeof window.simataClient === 'undefined' || typeof window.simataClient.getCalendarOverview !== 'function') {
      return;
    }
    try {
      const todayIso = getWibToday();
      const [y, m] = todayIso.split('-').map((n) => parseInt(n, 10));
      const res = await window.simataClient.getCalendarOverview({
        year: y,
        month: m,
        include_achievements: false
      });
      const ov = (res && res.data) || {};
      cacheHolidayMapFromOverview(ov);
      syncCrossMenuIntegrations(ov);
    } catch (_) {
      // Non-fatal on background dashboard widget refresh
    }
  };

  window.ensureSimataCalendarMonthMeta = async function (year, month) {
    const cleanY = parseInt(year, 10);
    const cleanM = parseInt(month, 10);
    if (!cleanY || !cleanM) return { holidays: {}, dailyActivities: {} };
    const key = `${cleanY}-${String(cleanM).padStart(2, '0')}`;
    if (monthHolidayCache.has(key) && monthDailyActivityCache.has(key)) {
      return {
        holidays: monthHolidayCache.get(key) || {},
        dailyActivities: monthDailyActivityCache.get(key) || {}
      };
    }
    try {
      if (typeof window.simataClient !== 'undefined' && typeof window.simataClient.getCalendarOverview === 'function') {
        const res = await window.simataClient.getCalendarOverview({
          year: cleanY,
          month: cleanM,
          include_achievements: false
        });
        const ov = (res && res.data) || {};
        cacheHolidayMapFromOverview(ov);
        return {
          holidays: ov.holiday_dates_in_month || {},
          dailyActivities: ov.daily_activity_dates_in_month || {}
        };
      }
    } catch (_) {}
    return { holidays: {}, dailyActivities: {} };
  };

  window.ensureSimataCalendarMonthHolidays = async function (year, month) {
    const meta = await window.ensureSimataCalendarMonthMeta(year, month);
    return meta.holidays || {};
  };
})(window, document);
