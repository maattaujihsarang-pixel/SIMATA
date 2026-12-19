/**
 * SIMATA — Dashboard Utama Analytics & Bento Controller (SMT-DASHBOARD-001)
 * - Hydrates Variasi 1 (Opsi C Full-Width) cards with real database metrics
 * - Hijriah + Masehi date header, Today Attendance Donut, 7-Day Trend SVG Chart (Siswa/Guru),
 *   Class Breakdown progress bars, Calendar HEB card, & Role-Aware Quick Access Tiles
 */
(function initDashboardHomeController(window, document) {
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
  const DAY_FULL_ID = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const CATEGORY_SHORT_LABELS = {
    LIBUR: 'Libur',
    UJIAN: 'Ujian',
    KEGIATAN: 'Kegiatan',
    RAPAT: 'Rapat',
    PONDOK: 'Pondok',
    PRESTASI: 'Prestasi',
    LAINNYA: 'Lainnya'
  };

  function formatDateRangeCompact(startIso, endIso) {
    if (!startIso || !/^\d{4}-\d{2}-\d{2}/.test(String(startIso))) return '-';
    const s = String(startIso).slice(0, 10);
    const e = String(endIso || s).slice(0, 10);
    const sp = s.split('-');
    const ep = e.split('-');
    const sd = parseInt(sp[2], 10);
    const ed = parseInt(ep[2], 10);
    const sm = MONTH_SHORT_ID[parseInt(sp[1], 10)] || sp[1];
    if (s === e) return `${sd} ${sm}`;
    if (sp[0] === ep[0] && sp[1] === ep[1]) return `${sd} – ${ed} ${sm}`;
    const em = MONTH_SHORT_ID[parseInt(ep[1], 10)] || ep[1];
    return `${sd} ${sm} – ${ed} ${em}`;
  }

  const state = {
    lastData: null,
    trendTab: 'student', // 'student' | 'teacher'
    bound: false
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

  function getWibToday() {
    if (typeof window.getWibTodayISODate === 'function') {
      return window.getWibTodayISODate();
    }
    const now = new Date();
    const wib = new Date(now.getTime() + 7 * 3600 * 1000);
    return wib.toISOString().slice(0, 10);
  }

  function formatDateShort(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return '-';
    const p = String(iso).slice(0, 10).split('-');
    return `${parseInt(p[2], 10)} ${MONTH_SHORT_ID[parseInt(p[1], 10)] || p[1]} ${p[0]}`;
  }

  function formatDateFullId(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return '-';
    const [y, m, d] = String(iso).slice(0, 10).split('-').map((n) => parseInt(n, 10));
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayName = DAY_FULL_ID[dt.getUTCDay()] || '';
    return `${dayName}, ${d} ${MONTH_NAMES_ID[m] || m} ${y}`;
  }

  function formatHijriFull(isoDate) {
    const locales = ['id-ID-u-ca-islamic-umalqura', 'id-ID-u-ca-islamic-civil', 'en-US-u-ca-islamic-umalqura'];
    for (const loc of locales) {
      try {
        const fmt = new Intl.DateTimeFormat(loc, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
        const resolved = fmt.resolvedOptions ? fmt.resolvedOptions() : {};
        if (resolved.calendar && resolved.calendar.includes('islamic')) {
          const dt = new Date(`${isoDate}T00:00:00Z`);
          const parts = fmt.formatToParts(dt);
          const day = (parts.find((p) => p.type === 'day') || {}).value || '';
          const month = (parts.find((p) => p.type === 'month') || {}).value || '';
          const year = ((parts.find((p) => p.type === 'year') || {}).value || '').replace(/[^0-9]/g, '');
          if (day && month && year) {
            return `${day} ${month} ${year} H`;
          }
        }
      } catch (_) {}
    }
    // Arithmetic fallback
    const [y, m, d] = String(isoDate).slice(0, 10).split('-').map((n) => parseInt(n, 10));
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
    const names = ['', 'Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Syaban', 'Ramadhan', 'Syawal', 'Zulkaidah', 'Zulhijah'];
    return `${hDay} ${names[hMonth] || 'Hijri'} ${hYear} H`;
  }

  function renderHeroSection(d) {
    const ayObj = d.academic_year || {};
    const ayLabel = ayObj.academic_year_id || '2026/2027';
    const targetIso = d.date || getWibToday();
    const counts = d.counts || {};

    const eyebrowEl = document.getElementById('dashHeroAcademicYear');
    if (eyebrowEl) {
      eyebrowEl.textContent = `DASHBOARD UTAMA \u2022 TA ${ayLabel}`;
    }

    const subEl = document.getElementById('dashHeroSubtitle');
    if (subEl) {
      const masehi = formatDateFullId(targetIso);
      const hijri = formatHijriFull(targetIso);
      subEl.textContent = `${masehi} \u2022 ${hijri} \u2014 Kelola dan pantau aktivitas akademik MA At-Taujih Sarang.`;
    }

    const heroStu = document.getElementById('dashHeroStudents');
    const heroTea = document.getElementById('dashHeroTeachers');
    const heroCls = document.getElementById('dashHeroClasses');
    if (heroStu) heroStu.textContent = String(counts.students ?? 0);
    if (heroTea) heroTea.textContent = String(counts.teachers ?? 0);
    if (heroCls) heroCls.textContent = String(counts.classes ?? 0);

    const roleUpper = String(d.user?.role || '').trim().toUpperCase();
    const ctaBtn = document.getElementById('dashHeroResponderBtn');
    if (ctaBtn) {
      ctaBtn.style.display = (roleUpper === 'ADMIN' || roleUpper === 'GURU' || !roleUpper) ? '' : 'none';
    }
  }

  function renderTodayDonutCard(d) {
    const analytics = d.analytics || {};
    const summary = analytics.today_summary || {};
    const cal = analytics.calendar || {};
    const counts = d.counts || {};

    const modeBadge = document.getElementById('dashV3TodayModeBadge');
    if (modeBadge) {
      const mode = cal.attendance_mode || (cal.is_holiday_or_non_kbm ? 'HOLIDAY' : 'KBM_NORMAL');
      if (mode === 'DAILY_ONCE') {
        modeBadge.textContent = `\u2022 Mode Kegiatan 1\u00d7`;
        modeBadge.className = 'dash-v3-pill dash-v3-pill--purple';
      } else if (cal.is_holiday_or_non_kbm) {
        modeBadge.textContent = cal.holiday_title && cal.holiday_title.includes('Jumat')
          ? '\u2022 Libur Jumat'
          : '\u2022 Hari Libur';
        modeBadge.className = 'dash-v3-pill dash-v3-pill--red';
      } else {
        modeBadge.textContent = '\u2022 KBM Aktif';
        modeBadge.className = 'dash-v3-pill dash-v3-pill--green';
      }
    }

    const hadir = Number(summary.hadir || 0);
    const izin = Number(summary.izin || 0);
    const sakit = Number(summary.sakit || 0);
    const alpa = Number(summary.alpa || 0);
    const totalRec = hadir + izin + sakit + alpa;

    const elH = document.getElementById('dashV3HadirCount');
    const elI = document.getElementById('dashV3IzinCount');
    const elS = document.getElementById('dashV3SakitCount');
    const elA = document.getElementById('dashV3AlpaCount');
    if (elH) elH.textContent = String(hadir);
    if (elI) elI.textContent = String(izin);
    if (elS) elS.textContent = String(sakit);
    if (elA) elA.textContent = String(alpa);

    const donutHost = document.getElementById('dashV3DonutSvgHost');
    const centerPctEl = document.getElementById('dashV3DonutPct');
    const centerLblEl = document.getElementById('dashV3DonutLbl');

    if (centerPctEl && centerLblEl) {
      if (totalRec > 0 && summary.attendance_pct !== null && summary.attendance_pct !== undefined) {
        centerPctEl.textContent = `${summary.attendance_pct}%`;
        centerLblEl.textContent = 'Hadir';
      } else if (cal.is_holiday_or_non_kbm) {
        centerPctEl.textContent = 'Libur';
        centerLblEl.textContent = 'Non-KBM';
      } else {
        centerPctEl.textContent = 'Belum';
        centerLblEl.textContent = 'Presensi';
      }
    }

    if (donutHost) {
      const r = 46;
      const circ = 2 * Math.PI * r;
      if (totalRec <= 0) {
        donutHost.innerHTML = `
          <svg viewBox="0 0 120 120" width="116" height="116" aria-hidden="true">
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="#e5ece8" stroke-width="14"/>
          </svg>
        `;
      } else {
        const segs = [
          { val: hadir, color: '#116944' },
          { val: izin, color: '#3b82f6' },
          { val: sakit, color: '#f59e0b' },
          { val: alpa, color: '#ef4444' }
        ].filter((s) => s.val > 0);
        let offset = 0;
        const circlesHtml = segs
          .map((s) => {
            const len = (s.val / totalRec) * circ;
            const dash = `${Math.max(2, len - 1.5).toFixed(2)} ${circ.toFixed(2)}`;
            const curOffset = (-offset).toFixed(2);
            offset += len;
            return `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${dash}" stroke-dashoffset="${curOffset}" transform="rotate(-90 60 60)"/>`;
          })
          .join('');
        donutHost.innerHTML = `
          <svg viewBox="0 0 120 120" width="116" height="116" aria-hidden="true">
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="#eef2f6" stroke-width="14"/>
            ${circlesHtml}
          </svg>
        `;
      }
    }

    const totalStu = Number(summary.total_students ?? counts.students ?? 0);
    const covPct = totalStu > 0 ? Math.min(100, Math.round((totalRec / totalStu) * 100)) : 0;
    const stuCovEl = document.getElementById('dashV3StudentCovText');
    const stuCovBarEl = document.getElementById('dashV3StudentCovFill');
    if (stuCovEl) stuCovEl.textContent = `${totalRec} / ${totalStu} Siswa (${covPct}%)`;
    if (stuCovBarEl) stuCovBarEl.style.width = `${covPct}%`;

    const totalTeachers = Number(summary.total_teachers ?? counts.teachers ?? 0);
    const teachersPresent = Number(summary.teachers_present ?? d.teacher_attendance?.teachers_present ?? 0);
    const teachersPct = totalTeachers > 0 ? Math.min(100, Math.round((teachersPresent / totalTeachers) * 100)) : 0;

    const teaStatEl = document.getElementById('dashV3TeacherStatText');
    const teaBarEl = document.getElementById('dashV3TeacherProgressFill');
    if (teaStatEl) teaStatEl.textContent = `${teachersPresent} / ${totalTeachers} Guru (${teachersPct}%)`;
    if (teaBarEl) teaBarEl.style.width = `${teachersPct}%`;
  }

  function renderCalendarSummaryCard(d) {
    const analytics = d.analytics || {};
    const cal = analytics.calendar || {};
    const targetIso = d.date || getWibToday();
    const [y, m] = String(targetIso).slice(0, 10).split('-').map((n) => parseInt(n, 10));
    const mName = (MONTH_NAMES_ID[m] || '').toUpperCase();

    const eyebrowEl = document.getElementById('dashV3CalMonthEyebrow');
    if (eyebrowEl) eyebrowEl.textContent = `${mName} ${y}`;

    const hebEl = document.getElementById('dashV3CalHebBig');
    if (hebEl) hebEl.textContent = `${Number(cal.month_effective_days || 0)} Hari Efektif`;

    const effDays = Number(cal.month_effective_days || 0);
    const holDays = Number(cal.month_holiday_days || 0);
    const fallbackDaysInMonth = (y && m) ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 0;
    const totalMonthDays = (effDays + holDays) > 0 ? (effDays + holDays) : fallbackDaysInMonth;
    const effPct = totalMonthDays > 0 ? Math.min(100, Math.round((effDays / totalMonthDays) * 100)) : 0;
    const ratioEl = document.getElementById('dashV3CalRatioText');
    const ratioFillEl = document.getElementById('dashV3CalRatioFill');
    if (ratioEl) ratioEl.textContent = `${effDays} / ${totalMonthDays} hari (${effPct}%)`;
    if (ratioFillEl) ratioFillEl.style.width = `${effPct}%`;

    const holPill = document.getElementById('dashV3CalHolidayPill');
    const agPill = document.getElementById('dashV3CalAgendaCountPill');
    if (holPill) holPill.textContent = `${holDays} Libur`;
    if (agPill) agPill.textContent = `${Number(cal.month_event_count || 0)} Agenda`;

    const activeLabel = document.getElementById('dashV3CalActiveLabel');
    const activeTitle = document.getElementById('dashV3CalActiveTitle');
    const activeDate = document.getElementById('dashV3CalActiveDate');
    const activeBadge = document.getElementById('dashV3CalActiveBadge');
    const ev = cal.active_event;

    if (activeLabel && activeTitle && activeBadge) {
      if (ev) {
        const rangeTxt = formatDateRangeCompact(ev.start_date, ev.end_date);
        const catShort = CATEGORY_SHORT_LABELS[String(ev.category || '').toUpperCase()] || ev.category_label || 'Agenda';
        activeLabel.textContent = ev.is_today ? 'Agenda Aktif' : 'Agenda Terdekat';
        activeTitle.textContent = ev.title || '-';
        if (activeDate) {
          activeDate.textContent = rangeTxt;
          activeDate.style.display = '';
        }
        activeBadge.textContent = catShort;
        activeBadge.style.display = '';
      } else if (cal.is_holiday_or_non_kbm && cal.holiday_title) {
        activeLabel.textContent = 'Hari Ini';
        activeTitle.textContent = cal.holiday_title;
        if (activeDate) {
          activeDate.textContent = '';
          activeDate.style.display = 'none';
        }
        activeBadge.textContent = 'Libur';
        activeBadge.style.display = '';
      } else {
        activeLabel.textContent = 'Hari Ini';
        activeTitle.textContent = 'KBM Normal Berjalan';
        if (activeDate) {
          activeDate.textContent = '';
          activeDate.style.display = 'none';
        }
        activeBadge.textContent = 'Aktif';
        activeBadge.style.display = '';
      }
    }
  }

  function renderTrendChartAndClasses(d) {
    const analytics = d.analytics || {};
    const trend = Array.isArray(analytics.trend_7d) ? analytics.trend_7d : [];
    const classes = Array.isArray(analytics.class_breakdown) ? analytics.class_breakdown : [];

    document.querySelectorAll('[data-dash-trend-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.dashTrendTab === state.trendTab);
    });

    const chartHost = document.getElementById('dashV3TrendChartHost');
    if (chartHost) {
      const series = trend.map((pt) => ({
        label: pt.day_short || '-',
        dateShort: pt.date_short || '',
        pct: state.trendTab === 'teacher' ? pt.teacher_pct : pt.student_pct,
        num: state.trendTab === 'teacher' ? pt.teacher_present : pt.student_hadir,
        den: state.trendTab === 'teacher' ? pt.teacher_total : pt.student_total
      }));

      const recordedPts = series.filter((p) => p.pct !== null && p.pct !== undefined);
      if (series.length === 0 || recordedPts.length === 0) {
        chartHost.innerHTML = `
          <div style="text-align:center;padding:24px 16px;color:#64748b;font-size:13px;">
            <strong style="display:block;color:#0f172a;margin-bottom:4px;">Belum ada rekaman presensi 7 hari terakhir</strong>
            <span>Grafik tren akan muncul otomatis setelah presensi ${state.trendTab === 'teacher' ? 'guru' : 'siswa'} tercatat.</span>
          </div>
        `;
      } else {
        const w = 680;
        const h = 175;
        const leftPad = 48;
        const rightPad = 24;
        const topY = 24;
        const baseY = 142;

        // Compute dynamic Y bounds cleanly (usually 60–100% or 0–100%)
        const minPct = Math.min(...recordedPts.map((p) => p.pct));
        const yMin = minPct >= 70 ? 60 : (minPct >= 40 ? 30 : 0);
        const yRange = Math.max(10, 100 - yMin);
        const mapY = (val) => baseY - ((Math.max(yMin, Math.min(100, val)) - yMin) / yRange) * (baseY - topY);

        const stepX = series.length > 1 ? (w - leftPad - rightPad) / (series.length - 1) : 0;
        const coords = series.map((p, idx) => {
          const x = series.length > 1 ? leftPad + idx * stepX : w / 2;
          const hasVal = p.pct !== null && p.pct !== undefined;
          const y = hasVal ? mapY(p.pct) : null;
          return { ...p, x, y, hasVal };
        });

        // Build smooth path over valid points
        const validCoords = coords.filter((c) => c.hasVal);
        let linePath = '';
        let areaPath = '';
        if (validCoords.length === 1) {
          const c = validCoords[0];
          linePath = `M${c.x.toFixed(1)} ${c.y.toFixed(1)} L${(c.x + 1).toFixed(1)} ${c.y.toFixed(1)}`;
          areaPath = '';
        } else if (validCoords.length > 1) {
          linePath = validCoords.reduce((acc, pt, i, arr) => {
            if (i === 0) return `M${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
            const prev = arr[i - 1];
            const cpX = ((prev.x + pt.x) / 2).toFixed(1);
            return `${acc} C ${cpX} ${prev.y.toFixed(1)}, ${cpX} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
          }, '');
          const first = validCoords[0];
          const last = validCoords[validCoords.length - 1];
          areaPath = `${linePath} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
        }

        const peak = validCoords.reduce((best, cur) => (!best || cur.pct > best.pct ? cur : best), null);
        const tickVals = [100, Math.round(yMin + yRange * 0.66), Math.round(yMin + yRange * 0.33), yMin];
        const gridHtml = tickVals
          .map((tv) => {
            const ty = mapY(tv).toFixed(1);
            const isBase = tv === yMin;
            return `
              <line x1="${leftPad}" y1="${ty}" x2="${w - rightPad}" y2="${ty}" stroke="${isBase ? '#cbd5e1' : '#eef2f0'}" ${isBase ? '' : 'stroke-dasharray="3 3"'}/>
              <text x="6" y="${Number(ty) + 4}" font-size="11" fill="#64748b" font-weight="600">${tv}%</text>
            `;
          })
          .join('');

        const dotsHtml = coords
          .map((c) => {
            const labelHtml = `<text x="${c.x.toFixed(1)}" y="164" font-size="11" fill="${peak && c.dateShort === peak.dateShort ? '#116944' : '#64748b'}" font-weight="${peak && c.dateShort === peak.dateShort ? '800' : '600'}" text-anchor="middle">${esc(c.label)}</text>`;
            if (!c.hasVal) return labelHtml;
            const isPeak = peak && c.x === peak.x && c.y === peak.y;
            const dotSvg = isPeak
              ? `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5.5" fill="#116944" stroke="#ffffff" stroke-width="2.5"><title>${esc(c.dateShort)}: ${c.pct}% (${c.num}/${c.den})</title></circle>`
              : `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="#ffffff" stroke="#116944" stroke-width="2.4"><title>${esc(c.dateShort)}: ${c.pct}% (${c.num}/${c.den})</title></circle>`;
            return dotSvg + labelHtml;
          })
          .join('');

        const peakPillHtml = peak
          ? `<rect x="${Math.min(w - 64, Math.max(leftPad, peak.x - 26)).toFixed(1)}" y="${Math.max(2, peak.y - 28).toFixed(1)}" width="52" height="20" rx="6" fill="#0f4c35"/>
             <text x="${Math.min(w - 38, Math.max(leftPad + 26, peak.x)).toFixed(1)}" y="${Math.max(16, peak.y - 14).toFixed(1)}" font-size="11" font-weight="800" fill="#ffffff" text-anchor="middle">${peak.pct}%</text>`
          : '';

        chartHost.innerHTML = `
          <svg viewBox="0 0 ${w} ${h}" width="100%" height="175" style="display:block;" role="img" aria-label="Grafik Tren Kehadiran">
            <defs>
              <linearGradient id="dashV3AreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981" stop-opacity="0.28"/>
                <stop offset="100%" stop-color="#10b981" stop-opacity="0.01"/>
              </linearGradient>
            </defs>
            ${gridHtml}
            ${areaPath ? `<path d="${areaPath}" fill="url(#dashV3AreaGrad)"/>` : ''}
            ${linePath ? `<path d="${linePath}" fill="none" stroke="#116944" stroke-width="2.8" stroke-linecap="round"/>` : ''}
            ${dotsHtml}
            ${peakPillHtml}
          </svg>
        `;
      }
    }

    const classHost = document.getElementById('dashV3ClassBarsHost');
    if (classHost) {
      if (classes.length === 0) {
        classHost.innerHTML = `<div style="grid-column:1/-1;font-size:12px;color:#64748b;text-align:center;">Belum ada data kelas aktif.</div>`;
      } else {
        classHost.innerHTML = classes
          .slice(0, 6)
          .map((c) => {
            const hasPct = c.attendance_pct !== null && c.attendance_pct !== undefined;
            const pctTxt = hasPct ? `${c.attendance_pct}%` : 'Belum';
            const barWidth = hasPct ? Math.min(100, Math.max(0, c.attendance_pct)) : 0;
            return `
              <div class="dash-v3-class-pill-card">
                <div class="dash-v3-class-pill-top">
                  <span>${esc(c.class_name)} &bull; ${Number(c.total_students || 0)} Siswa</span>
                  <span class="dash-v3-class-pill-pct">${esc(pctTxt)}</span>
                </div>
                <div class="dash-v3-progress-track">
                  <div class="dash-v3-progress-fill" style="width:${barWidth}%;"></div>
                </div>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  function syncQuickAccessSixthTile(d) {
    const tile = document.getElementById('dashV3ShortcutSixth');
    if (!tile) return;
    const roleUpper = String(d.user?.role || '').trim().toUpperCase();
    const canSeeFinance = roleUpper === 'ADMIN' || roleUpper === 'BENDAHARA';
    const labelEl = tile.querySelector('.dash-v3-qa-label');
    const iconEl = tile.querySelector('.dash-v3-qa-icon');

    if (canSeeFinance) {
      tile.dataset.dashboardShortcut = 'menu-finance';
      tile.className = 'dash-v3-qa-tile dash-v3-tile--rose';
      if (labelEl) labelEl.textContent = 'Pusat Keuangan';
      if (iconEl) {
        iconEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2.5 5 1.5 5 4a2.5 2.5 0 0 1-5 0M12 6v12"/></svg>`;
      }
    } else {
      tile.dataset.dashboardShortcut = 'menu-achievements';
      tile.className = 'dash-v3-qa-tile dash-v3-tile--amber';
      if (labelEl) labelEl.textContent = 'Prestasi Siswa';
      if (iconEl) {
        iconEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/></svg>`;
      }
    }
  }

  function bindOnce() {
    if (state.bound) return;
    state.bound = true;

    const ctaBtn = document.getElementById('dashHeroResponderBtn');
    if (ctaBtn) {
      ctaBtn.addEventListener('click', () => {
        if (typeof window.startOrOpenResponder === 'function') {
          window.startOrOpenResponder();
        } else if (typeof window.showResponderView === 'function') {
          window.showResponderView();
        } else {
          const m = document.getElementById('menu-responder');
          if (m) m.click();
        }
      });
    }

    document.querySelectorAll('[data-dash-trend-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.trendTab = btn.dataset.dashTrendTab === 'teacher' ? 'teacher' : 'student';
        if (state.lastData) {
          renderTrendChartAndClasses(state.lastData);
        }
      });
    });
  }

  function renderLiveKbmCard(d) {
    const kbm = (d.analytics && d.analytics.live_kbm) || {};
    const badgeEl = document.getElementById('dashV3LiveKbmBadge');
    const subEl = document.getElementById('dashV3LiveKbmSub');
    const listEl = document.getElementById('dashV3LiveKbmList');

    if (badgeEl) {
      const st = kbm.status_type || 'OUTSIDE_HOURS';
      badgeEl.textContent = kbm.badge_text || 'Di Luar Jam KBM';
      if (st === 'LIVE' || st === 'DAILY_ONCE') {
        badgeEl.className = 'dash-v3-pill dash-v3-pill--green';
      } else if (st === 'HOLIDAY') {
        badgeEl.className = 'dash-v3-pill dash-v3-pill--red';
      } else if (st === 'BREAK') {
        badgeEl.className = 'dash-v3-pill dash-v3-pill--amber';
      } else {
        badgeEl.className = 'dash-v3-pill dash-v3-pill--slate';
      }
    }
    if (subEl) {
      subEl.textContent = kbm.subtitle || 'Jadwal & status presensi mengajar hari ini';
    }
    if (listEl) {
      const rows = Array.isArray(kbm.rows) ? kbm.rows : [];
      if (rows.length === 0) {
        const emptyMsg = kbm.status_type === 'HOLIDAY'
          ? 'Tidak ada jadwal KBM berlangsung pada hari libur ini.'
          : 'Belum ada slot jadwal KBM aktif yang ditampilkan.';
        listEl.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:10px 4px;">${esc(emptyMsg)}</div>`;
      } else {
        listEl.innerHTML = rows
          .map((r) => {
            const pillClass = r.status === 'RECORDED'
              ? 'dash-v3-pill dash-v3-pill--green'
              : (r.status === 'NON_KBM' ? 'dash-v3-pill dash-v3-pill--slate' : 'dash-v3-pill dash-v3-pill--amber');
            return `
              <div class="dash-v3-kbm-row">
                <div class="dash-v3-kbm-info">
                  <div class="dash-v3-kbm-class">${esc(r.class_name || '-')}</div>
                  <div class="dash-v3-kbm-sub">${esc(r.subject_name || '-')} &bull; ${esc(r.teacher_name || '-')}</div>
                </div>
                <span class="${pillClass}">${esc(r.status_label || 'Belum Presensi')}</span>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  function renderGradesProgressCard(d) {
    const gp = (d.analytics && d.analytics.grades_progress) || {};
    const periodEl = document.getElementById('dashV3GradesPeriodLabel');
    const overallEl = document.getElementById('dashV3GradesOverallBadge');
    const summaryEl = document.getElementById('dashV3GradesSummaryStrip');
    const listEl = document.getElementById('dashV3GradesProgressList');
    const classes = Array.isArray(gp.classes) ? gp.classes : [];
    const totalSubj = Number(gp.subjects_total || 0);
    const filledSubj = Number(gp.filled_total || 0);

    if (periodEl) {
      periodEl.textContent = gp.assessment_label ? `Periode ${gp.assessment_label}` : 'Periode Aktif';
    }
    if (overallEl) {
      overallEl.textContent = totalSubj > 0 ? `${Number(gp.overall_pct || 0)}% Selesai` : 'Belum Ada';
    }
    if (summaryEl) {
      if (totalSubj > 0 || classes.length > 0) {
        summaryEl.style.display = 'grid';
        summaryEl.innerHTML = `
          <div class="dash-v3-grd-mini">
            <span class="dash-v3-grd-mini-lbl">Mapel Terisi</span>
            <strong class="dash-v3-grd-mini-val">${filledSubj} / ${totalSubj}</strong>
          </div>
          <div class="dash-v3-grd-mini">
            <span class="dash-v3-grd-mini-lbl">Kelas Aktif</span>
            <strong class="dash-v3-grd-mini-val">${classes.length} Kelas</strong>
          </div>
        `;
      } else {
        summaryEl.style.display = 'none';
        summaryEl.innerHTML = '';
      }
    }
    if (listEl) {
      if (classes.length === 0) {
        listEl.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:10px 0;">Belum ada data progres input nilai.</div>`;
      } else {
        listEl.innerHTML = classes
          .map((c) => {
            const pct = Math.min(100, Math.max(0, Number(c.pct || 0)));
            const countTxt = Number(c.total_subjects || 0) > 0
              ? `${Number(c.filled_subjects || 0)} / ${Number(c.total_subjects || 0)} Mapel`
              : 'Belum diatur';
            return `
              <div class="dash-v3-grd-row">
                <span class="dash-v3-grd-cls">${esc(c.class_name || '-')}</span>
                <span class="dash-v3-grd-count">${esc(countTxt)}</span>
                <div class="dash-v3-progress-track">
                  <div class="dash-v3-progress-fill" style="width:${pct}%;"></div>
                </div>
                <span class="dash-v3-grd-pct">${pct}%</span>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  function renderActivityFeedCard(d) {
    const listEl = document.getElementById('dashV3ActivityFeedList');
    if (!listEl) return;
    const items = (d.analytics && Array.isArray(d.analytics.recent_activities))
      ? d.analytics.recent_activities
      : [];

    if (items.length === 0) {
      listEl.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:8px 4px;">Belum ada aktivitas terbaru tercatat.</div>`;
      return;
    }

    const toneDot = {
      emerald: '#116944',
      blue: '#2563eb',
      amber: '#d97706',
      purple: '#7c3aed'
    };
    const tonePill = {
      emerald: 'dash-v3-pill--green',
      blue: 'dash-v3-pill--slate',
      amber: 'dash-v3-pill--amber',
      purple: 'dash-v3-pill--purple'
    };

    listEl.innerHTML = items
      .map((it) => {
        const dotColor = toneDot[it.tone] || '#116944';
        const pillCls = tonePill[it.tone] || 'dash-v3-pill--slate';
        return `
          <div class="dash-v3-act-row">
            <div class="dash-v3-act-left">
              <span class="dash-v3-dot" style="background:${dotColor};"></span>
              <span class="dash-v3-act-time">${esc(it.time_label || '-')}</span>
              <span class="dash-v3-act-msg">${esc(it.message || '-')}</span>
            </div>
            <span class="dash-v3-pill ${pillCls}">${esc(it.category || 'Sistem')}</span>
          </div>
        `;
      })
      .join('');
  }

  window.__simataRenderDashboardHome = function (data) {
    bindOnce();
    if (!data || typeof data !== 'object') return;
    state.lastData = data;
    renderHeroSection(data);
    renderTodayDonutCard(data);
    renderCalendarSummaryCard(data);
    renderTrendChartAndClasses(data);
    syncQuickAccessSixthTile(data);
    renderLiveKbmCard(data);
    renderGradesProgressCard(data);
    renderActivityFeedCard(data);
  };
})(window, document);
