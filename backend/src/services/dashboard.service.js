const db = require('../config/database');
const { getTodayISODate } = require('../utils/date.util');
const calendarService = require('./calendar.service');
const schedulesService = require('./schedules.service');

const ASSESSMENT_LABELS = {
  ASTS_GANJIL: 'ASTS Ganjil',
  ASAS_GANJIL: 'ASAS Ganjil',
  ASTS_GENAP: 'ASTS Genap',
  ASAS_GENAP: 'ASAS Genap'
};

function defaultAssessmentTypeForMonth(monthNum) {
  const m = Number(monthNum) || 12;
  if (m >= 7 && m <= 9) return 'ASTS_GANJIL';
  if (m >= 10 && m <= 12) return 'ASAS_GANJIL';
  if (m >= 1 && m <= 3) return 'ASTS_GENAP';
  return 'ASAS_GENAP';
}

function formatWibTimeLabel(tsValue, todayIso) {
  if (!tsValue) return '-';
  const dt = new Date(tsValue);
  if (Number.isNaN(dt.getTime())) return '-';
  const wib = new Date(dt.getTime() + 7 * 3600 * 1000);
  const iso = wib.toISOString();
  const datePart = iso.slice(0, 10);
  const hm = iso.slice(11, 16);
  if (datePart === todayIso) return hm;
  const p = datePart.split('-');
  return `${parseInt(p[2], 10)} ${MONTH_SHORT_ID[parseInt(p[1], 10)] || p[1]} • ${hm}`;
}

const DAY_SHORT_ID = ['Ahd', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTH_SHORT_ID = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getIsoDayMeta(isoDate) {
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay();
  return {
    dow,
    day_short: DAY_SHORT_ID[dow] || '-',
    date_short: `${d} ${MONTH_SHORT_ID[m] || m}`
  };
}

class DashboardService {
  async getDashboardSummary(date = null, user = null) {
    const targetDate = date || getTodayISODate();

    // 1. Total active students
    const studentsRes = await db.query(
      `SELECT COUNT(*)::int as total FROM students WHERE status = 'Active'`
    );

    // 2. Total active teachers
    const teachersRes = await db.query(
      `SELECT COUNT(*)::int as total FROM teachers WHERE status = 'Active'`
    );

    // 3. Total active classes
    const classesRes = await db.query(
      `SELECT COUNT(*)::int as total FROM classes WHERE status = 'Active'`
    );

    // 4. Student attendance breakdown for targetDate (legacy row count preserved)
    const studentAttRes = await db.query(
      `SELECT status, COUNT(*)::int as count
       FROM student_attendance
       WHERE attendance_date = $1
       GROUP BY status`,
      [targetDate]
    );

    const studentStats = {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
      total_recorded: 0
    };

    for (const row of studentAttRes.rows) {
      const key = (row.status || '').toLowerCase();
      if (studentStats[key] !== undefined) {
        studentStats[key] = row.count;
      }
      studentStats.total_recorded += row.count;
    }

    // 5. Teacher attendance count for targetDate
    const teacherAttRes = await db.query(
      `SELECT COUNT(DISTINCT teacher_id)::int as active_teachers_present,
              COUNT(*)::int as total_periods_taught
       FROM teacher_attendance
       WHERE attendance_date = $1`,
      [targetDate]
    );

    // 6. Active academic year
    const yearRes = await db.query(
      `SELECT academic_year_id, name FROM academic_years WHERE is_active = TRUE LIMIT 1`
    );
    const activeYear = yearRes.rows[0] || { academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027' };

    // 7. Student achievements highlight (gracefully optional if migration not yet run)
    let achievementsCount = 0;
    let recentAchievements = [];
    try {
      const achCountRes = await db.query(
        `SELECT COUNT(*)::int AS total FROM student_achievements WHERE academic_year_id = $1`,
        [activeYear.academic_year_id]
      );
      achievementsCount = achCountRes.rows[0]?.total || 0;

      const recentRes = await db.query(
        `SELECT sa.achievement_id, sa.student_id, sa.title, sa.category, sa.level, sa.rank_label,
                sa.achievement_date, s.name AS student_name, COALESCE(c.class_name, '-') AS class_name
         FROM student_achievements sa
         INNER JOIN students s ON s.student_id = sa.student_id
         LEFT JOIN classes c ON c.class_id = sa.class_id
         WHERE sa.academic_year_id = $1
         ORDER BY sa.achievement_date DESC, sa.created_at DESC
         LIMIT 3`,
        [activeYear.academic_year_id]
      );
      recentAchievements = recentRes.rows || [];
    } catch (_) {
      achievementsCount = 0;
      recentAchievements = [];
    }

    // 8. Real-time Dashboard Analytics (SMT-DASHBOARD-001) — safely degrades on mock/minimal DB
    const totalStudents = Number(studentsRes.rows[0]?.total || 0);
    const totalTeachers = Number(teachersRes.rows[0]?.total || 0);
    const teachersPresent = Number(teacherAttRes.rows[0]?.active_teachers_present || 0);

    const todaySummary = {
      total_students: totalStudents,
      recorded_students: 0,
      hadir: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
      attendance_pct: null,
      teachers_present: teachersPresent,
      total_teachers: totalTeachers,
      teachers_pct: totalTeachers > 0 ? Math.min(100, Math.round((teachersPresent / totalTeachers) * 100)) : 0
    };

    try {
      const uniqRes = await db.query(
        `SELECT sa.student_id,
                MAX(CASE WHEN LOWER(sa.status) = 'hadir' THEN 4
                         WHEN LOWER(sa.status) = 'sakit' THEN 3
                         WHEN LOWER(sa.status) = 'izin' THEN 2
                         WHEN LOWER(sa.status) = 'alpa' THEN 1
                         ELSE 0 END)::int AS prio
         FROM student_attendance sa
         INNER JOIN students s ON s.student_id = sa.student_id AND s.status = 'Active'
         WHERE sa.attendance_date = $1
         GROUP BY sa.student_id`,
        [targetDate]
      );
      for (const r of (uniqRes.rows || [])) {
        if (!r || typeof r.prio !== 'number') continue;
        if (r.prio === 4) todaySummary.hadir += 1;
        else if (r.prio === 3) todaySummary.sakit += 1;
        else if (r.prio === 2) todaySummary.izin += 1;
        else if (r.prio === 1) todaySummary.alpa += 1;
      }
      todaySummary.recorded_students = todaySummary.hadir + todaySummary.izin + todaySummary.sakit + todaySummary.alpa;
      todaySummary.attendance_pct = todaySummary.recorded_students > 0
        ? Math.round((todaySummary.hadir / todaySummary.recorded_students) * 100)
        : null;
    } catch (_) {}

    let classBreakdown = [];
    try {
      const clsRes = await db.query(
        `SELECT c.class_id, c.class_name, COUNT(DISTINCT s.student_id)::int AS total_students
         FROM classes c
         LEFT JOIN students s ON s.class_id = c.class_id AND s.status = 'Active'
         WHERE c.status = 'Active'
         GROUP BY c.class_id, c.class_name
         ORDER BY c.class_name ASC`
      );
      const clsAttMap = new Map();
      const clsAttRes = await db.query(
        `SELECT sub.class_id,
                COUNT(*)::int AS recorded_students,
                SUM(CASE WHEN sub.prio = 4 THEN 1 ELSE 0 END)::int AS hadir_students
         FROM (
           SELECT COALESCE(sa.class_id, s.class_id) AS class_id, sa.student_id,
                  MAX(CASE WHEN LOWER(sa.status) = 'hadir' THEN 4
                           WHEN LOWER(sa.status) = 'sakit' THEN 3
                           WHEN LOWER(sa.status) = 'izin' THEN 2
                           WHEN LOWER(sa.status) = 'alpa' THEN 1
                           ELSE 0 END)::int AS prio
           FROM student_attendance sa
           INNER JOIN students s ON s.student_id = sa.student_id AND s.status = 'Active'
           WHERE sa.attendance_date = $1
           GROUP BY COALESCE(sa.class_id, s.class_id), sa.student_id
         ) sub
         GROUP BY sub.class_id`,
        [targetDate]
      );
      for (const row of (clsAttRes.rows || [])) {
        if (row && row.class_id) {
          clsAttMap.set(String(row.class_id), {
            recorded: Number(row.recorded_students || 0),
            hadir: Number(row.hadir_students || 0)
          });
        }
      }
      classBreakdown = (clsRes.rows || [])
        .filter((r) => r && r.class_id && r.class_name)
        .map((r) => {
          const stat = clsAttMap.get(String(r.class_id)) || { recorded: 0, hadir: 0 };
          return {
            class_id: r.class_id,
            class_name: r.class_name,
            total_students: Number(r.total_students || 0),
            recorded_students: stat.recorded,
            hadir_students: stat.hadir,
            attendance_pct: stat.recorded > 0 ? Math.round((stat.hadir / stat.recorded) * 100) : null
          };
        });
    } catch (_) {
      classBreakdown = [];
    }

    let trend7d = [];
    try {
      const lookbackStart = shiftIsoDate(targetDate, -28);
      const stTrendMap = new Map();
      const teTrendMap = new Map();

      const stTrendRes = await db.query(
        `SELECT sub.att_date,
                COUNT(*)::int AS recorded_students,
                SUM(CASE WHEN sub.prio = 4 THEN 1 ELSE 0 END)::int AS hadir_students
         FROM (
           SELECT TO_CHAR(sa.attendance_date, 'YYYY-MM-DD') AS att_date, sa.student_id,
                  MAX(CASE WHEN LOWER(sa.status) = 'hadir' THEN 4
                           WHEN LOWER(sa.status) = 'sakit' THEN 3
                           WHEN LOWER(sa.status) = 'izin' THEN 2
                           WHEN LOWER(sa.status) = 'alpa' THEN 1
                           ELSE 0 END)::int AS prio
           FROM student_attendance sa
           INNER JOIN students s ON s.student_id = sa.student_id AND s.status = 'Active'
           WHERE sa.attendance_date BETWEEN $1 AND $2
           GROUP BY TO_CHAR(sa.attendance_date, 'YYYY-MM-DD'), sa.student_id
         ) sub
         GROUP BY sub.att_date
         ORDER BY sub.att_date ASC`,
        [lookbackStart, targetDate]
      );
      for (const r of (stTrendRes.rows || [])) {
        if (r && r.att_date) {
          stTrendMap.set(String(r.att_date), {
            recorded: Number(r.recorded_students || 0),
            hadir: Number(r.hadir_students || 0)
          });
        }
      }

      const teTrendRes = await db.query(
        `SELECT TO_CHAR(ta.attendance_date, 'YYYY-MM-DD') AS att_date,
                COUNT(DISTINCT CASE WHEN LOWER(COALESCE(ta.status, 'hadir')) = 'hadir' THEN ta.teacher_id END)::int AS hadir_teachers,
                COUNT(DISTINCT ta.teacher_id)::int AS recorded_teachers
         FROM teacher_attendance ta
         WHERE ta.attendance_date BETWEEN $1 AND $2
         GROUP BY TO_CHAR(ta.attendance_date, 'YYYY-MM-DD')
         ORDER BY att_date ASC`,
        [lookbackStart, targetDate]
      );
      for (const r of (teTrendRes.rows || [])) {
        if (r && r.att_date) {
          teTrendMap.set(String(r.att_date), {
            hadir: Number(r.hadir_teachers || 0),
            recorded: Number(r.recorded_teachers || 0)
          });
        }
      }

      const recordedDates = Array.from(new Set([...stTrendMap.keys(), ...teTrendMap.keys()])).sort();
      let windowDates = [];
      if (recordedDates.length >= 4) {
        windowDates = recordedDates.slice(-7);
      } else {
        let cursor = 0;
        while (windowDates.length < 7 && cursor > -21) {
          const iso = shiftIsoDate(targetDate, cursor);
          const meta = getIsoDayMeta(iso);
          if (meta.dow !== 5 || stTrendMap.has(iso) || teTrendMap.has(iso)) {
            windowDates.unshift(iso);
          }
          cursor -= 1;
        }
      }

      trend7d = windowDates.map((iso) => {
        const meta = getIsoDayMeta(iso);
        const st = stTrendMap.get(iso) || null;
        const te = teTrendMap.get(iso) || null;
        const stDenom = st && st.recorded > 0 ? st.recorded : 0;
        return {
          date: iso,
          day_short: meta.day_short,
          date_short: meta.date_short,
          student_hadir: st ? st.hadir : 0,
          student_total: st ? st.recorded : 0,
          student_pct: stDenom > 0 ? Math.round((st.hadir / stDenom) * 100) : null,
          teacher_present: te ? te.hadir : 0,
          teacher_total: totalTeachers,
          teacher_pct: te && te.recorded > 0 && totalTeachers > 0
            ? Math.min(100, Math.round((te.hadir / totalTeachers) * 100))
            : null
        };
      });
    } catch (_) {
      trend7d = [];
    }

    const [ty, tm] = String(targetDate).slice(0, 10).split('-').map((n) => parseInt(n, 10));
    const dayMeta = getIsoDayMeta(targetDate);
    let calendarSummary = {
      attendance_mode: dayMeta.dow === 5 ? 'HOLIDAY' : 'KBM_NORMAL',
      holiday_title: dayMeta.dow === 5 ? 'Libur Mingguan (Hari Jumat)' : '',
      is_holiday_or_non_kbm: dayMeta.dow === 5,
      month_effective_days: 0,
      month_holiday_days: 0,
      month_event_count: 0,
      active_event: null
    };

    try {
      const ov = await calendarService.getOverview(
        { academic_year_id: activeYear.academic_year_id, year: ty, month: tm, include_achievements: false },
        user
      );
      if (ov) {
        const tSt = ov.today_status || {};
        const kpi = ov.month_kpi || {};
        const activeTodayEv = Array.isArray(tSt.events) && tSt.events.length > 0 ? tSt.events[0] : null;
        const firstUpcomingEv = Array.isArray(ov.upcoming_events) && ov.upcoming_events.length > 0 ? ov.upcoming_events[0] : null;
        const highlightEv = activeTodayEv || firstUpcomingEv || null;
        calendarSummary = {
          attendance_mode: tSt.attendance_mode || (tSt.is_holiday_or_non_kbm ? 'HOLIDAY' : 'KBM_NORMAL'),
          holiday_title: tSt.holiday_title || '',
          is_holiday_or_non_kbm: Boolean(tSt.is_holiday_or_non_kbm),
          month_effective_days: Number(kpi.effective_days || 0),
          month_holiday_days: Number(kpi.holiday_non_kbm_days || 0),
          month_event_count: Number(kpi.month_event_count || 0),
          active_event: highlightEv
            ? {
                title: highlightEv.title,
                start_date: highlightEv.start_date,
                end_date: highlightEv.end_date,
                category: highlightEv.category,
                category_label: highlightEv.category_label || highlightEv.category,
                is_today: Boolean(activeTodayEv)
              }
            : null
        };
      }
    } catch (_) {}

    // 9. Live KBM & Active Period Status (SMT-DASHBOARD-003)
    const liveKbm = {
      status_type: 'OUTSIDE_HOURS',
      badge_text: 'Di Luar Jam KBM',
      subtitle: dayMeta.day_short,
      rows: []
    };

    try {
      if (calendarSummary.is_holiday_or_non_kbm && calendarSummary.attendance_mode === 'HOLIDAY') {
        liveKbm.status_type = 'HOLIDAY';
        liveKbm.badge_text = calendarSummary.holiday_title && calendarSummary.holiday_title.includes('Jumat')
          ? 'Libur Jumat'
          : 'Libur / Non-KBM';
        liveKbm.subtitle = calendarSummary.holiday_title || 'Hari Libur Madrasah';
        liveKbm.rows = [];
      } else if (calendarSummary.attendance_mode === 'DAILY_ONCE') {
        liveKbm.status_type = 'DAILY_ONCE';
        liveKbm.badge_text = 'Mode Kegiatan 1×';
        liveKbm.subtitle = (calendarSummary.active_event && calendarSummary.active_event.title) || 'Kegiatan Madrasah';
        const dailyClassesMap = new Map();
        try {
          const dailyRes = await db.query(
            `SELECT class_id, COUNT(DISTINCT student_id)::int AS cnt
             FROM student_attendance
             WHERE attendance_date = $1 AND period = 0
             GROUP BY class_id`,
            [targetDate]
          );
          for (const r of (dailyRes.rows || [])) {
            if (r && r.class_id) dailyClassesMap.set(String(r.class_id), Number(r.cnt || 0));
          }
        } catch (_) {}
        liveKbm.rows = classBreakdown.map((c) => {
          const recCnt = dailyClassesMap.get(String(c.class_id)) || 0;
          return {
            class_name: c.class_name,
            subject_name: liveKbm.subtitle,
            teacher_name: `Target: ${c.total_students} siswa`,
            status: recCnt > 0 ? 'RECORDED' : 'PENDING',
            status_label: recCnt > 0 ? `Tercatat (${recCnt}/${c.total_students}) ✓` : 'Belum Presensi'
          };
        });
      } else {
        const activeInfo = await schedulesService.getActiveNowForResponder({ date: targetDate });
        const teRowsRes = await db.query(
          `SELECT class_id, teacher_id, period, status
           FROM teacher_attendance
           WHERE attendance_date = $1`,
          [targetDate]
        );
        const teSet = new Set();
        const teCountByClass = new Map();
        for (const tr of (teRowsRes.rows || [])) {
          if (!tr) continue;
          const pNum = Number(tr.period);
          if (tr.class_id && pNum > 0) {
            teSet.add(`${tr.class_id}|${pNum}`);
            teCountByClass.set(String(tr.class_id), (teCountByClass.get(String(tr.class_id)) || 0) + 1);
          }
          if (tr.teacher_id && pNum > 0) {
            teSet.add(`T:${tr.teacher_id}|${pNum}`);
          }
        }

        const cp = activeInfo && activeInfo.current_period;
        const allDaySlots = (activeInfo && Array.isArray(activeInfo.day_slots)) ? activeInfo.day_slots : [];
        const dayLbl = (activeInfo && activeInfo.day_label) || dayMeta.day_short;

        if (!activeInfo || !activeInfo.is_school_day) {
          liveKbm.status_type = 'HOLIDAY';
          liveKbm.badge_text = 'Libur Mingguan';
          liveKbm.subtitle = `${dayLbl} — Tidak ada jadwal KBM`;
          liveKbm.rows = [];
        } else if (cp && cp.is_break) {
          liveKbm.status_type = 'BREAK';
          liveKbm.badge_text = `Istirahat • ${cp.start_time || ''}–${cp.end_time || ''}`;
          liveKbm.subtitle = cp.label || 'Waktu Istirahat';
          const nextPeriodNum = allDaySlots
            .map((s) => Number(s.period_number))
            .filter((n) => n > Number(cp.period_number || 0))
            .sort((a, b) => a - b)[0];
          const nextSlots = nextPeriodNum
            ? allDaySlots.filter((s) => Number(s.period_number) === nextPeriodNum)
            : [];
          liveKbm.rows = nextSlots
            .sort((a, b) => String(a.class_name || '').localeCompare(String(b.class_name || '')))
            .map((s) => ({
              class_name: s.class_name || s.class_id || '-',
              subject_name: `${s.subject_name || '-'} (Jam ke-${nextPeriodNum})`,
              teacher_name: s.teacher_name || 'Belum diatur',
              status: 'PENDING',
              status_label: `Berikutnya`
            }));
        } else if (cp && cp.period_number) {
          liveKbm.status_type = 'LIVE';
          liveKbm.badge_text = `Jam ke-${cp.period_number} • ${cp.start_time || ''}–${cp.end_time || ''}`;
          liveKbm.subtitle = dayLbl;
          const activeSlots = Array.isArray(activeInfo.active_class_slots) ? activeInfo.active_class_slots : [];
          liveKbm.rows = activeSlots
            .slice()
            .sort((a, b) => String(a.class_name || '').localeCompare(String(b.class_name || '')))
            .map((s) => {
              const isNonKbm = s.subject_category && s.subject_category !== 'KBM';
              const recorded = teSet.has(`${s.class_id}|${Number(cp.period_number)}`) ||
                (s.teacher_id && teSet.has(`T:${s.teacher_id}|${Number(cp.period_number)}`));
              return {
                class_name: s.class_name || s.class_id || '-',
                subject_name: s.subject_name || '-',
                teacher_name: s.teacher_name || (isNonKbm ? 'Kegiatan Bersama' : '-'),
                status: recorded ? 'RECORDED' : (isNonKbm ? 'NON_KBM' : 'PENDING'),
                status_label: recorded ? 'Sedang Mengajar ✓' : (isNonKbm ? 'Non-KBM' : 'Belum Presensi')
              };
            });
        } else {
          liveKbm.status_type = 'OUTSIDE_HOURS';
          liveKbm.badge_text = 'Di Luar Jam KBM';
          liveKbm.subtitle = dayLbl;
          const schedCountByClass = new Map();
          const classNameMap = new Map();
          for (const s of allDaySlots) {
            if (s.subject_category && s.subject_category !== 'KBM') continue;
            const cid = String(s.class_id || '');
            if (!cid) continue;
            schedCountByClass.set(cid, (schedCountByClass.get(cid) || 0) + 1);
            if (!classNameMap.has(cid)) classNameMap.set(cid, s.class_name || cid);
          }
          const targetClasses = classBreakdown.length > 0
            ? classBreakdown
            : Array.from(classNameMap.entries()).map(([class_id, class_name]) => ({ class_id, class_name }));
          liveKbm.rows = targetClasses.map((c) => {
            const totalSlots = schedCountByClass.get(String(c.class_id)) || 0;
            const recCnt = teCountByClass.get(String(c.class_id)) || 0;
            return {
              class_name: c.class_name,
              subject_name: totalSlots > 0 ? `${totalSlots} jam KBM dijadwalkan` : 'Jadwal belum diatur',
              teacher_name: recCnt > 0 ? `${recCnt} presensi guru masuk` : 'Belum ada presensi jam hari ini',
              status: recCnt > 0 && recCnt >= totalSlots && totalSlots > 0 ? 'RECORDED' : (recCnt > 0 ? 'NON_KBM' : 'PENDING'),
              status_label: totalSlots > 0 ? `${recCnt} / ${totalSlots} Jam` : `${recCnt} Jam`
            };
          });
        }
      }
    } catch (_) {}

    // 10. Progres Input Nilai & Rapor (SMT-DASHBOARD-003)
    const defaultAssessment = defaultAssessmentTypeForMonth(tm);
    const gradesProgress = {
      assessment_type: defaultAssessment,
      assessment_label: ASSESSMENT_LABELS[defaultAssessment] || defaultAssessment,
      overall_pct: 0,
      filled_total: 0,
      subjects_total: 0,
      classes: []
    };

    try {
      let activeType = defaultAssessment;
      const latestTypeRes = await db.query(
        `SELECT assessment_type, COUNT(*)::int AS cnt
         FROM grades
         WHERE academic_year_id = $1 AND score IS NOT NULL
         GROUP BY assessment_type
         ORDER BY MAX(updated_at) DESC NULLS LAST, COUNT(*) DESC
         LIMIT 1`,
        [activeYear.academic_year_id]
      );
      if (latestTypeRes.rows && latestTypeRes.rows[0] && latestTypeRes.rows[0].assessment_type) {
        activeType = String(latestTypeRes.rows[0].assessment_type);
      }
      gradesProgress.assessment_type = activeType;
      gradesProgress.assessment_label = ASSESSMENT_LABELS[activeType] || activeType.replace(/_/g, ' ');

      const cfgCountMap = new Map();
      try {
        const cfgRes = await db.query(
          `SELECT class_id, COUNT(*)::int AS total_subjects
           FROM grade_subject_configs
           WHERE academic_year_id = $1 AND is_active = TRUE
           GROUP BY class_id`,
          [activeYear.academic_year_id]
        );
        for (const r of (cfgRes.rows || [])) {
          if (r && r.class_id) cfgCountMap.set(String(r.class_id), Number(r.total_subjects || 0));
        }
      } catch (_) {}

      const schedSubjMap = new Map();
      if (cfgCountMap.size === 0) {
        try {
          const ssRes = await db.query(
            `SELECT cs.class_id, COUNT(DISTINCT cs.subject_id)::int AS total_subjects
             FROM class_schedules cs
             INNER JOIN subjects s ON s.subject_id = cs.subject_id AND s.category = 'KBM'
             WHERE cs.academic_year_id = $1
             GROUP BY cs.class_id`,
            [activeYear.academic_year_id]
          );
          for (const r of (ssRes.rows || [])) {
            if (r && r.class_id) schedSubjMap.set(String(r.class_id), Number(r.total_subjects || 0));
          }
        } catch (_) {}
      }

      const filledMap = new Map();
      const filledRes = await db.query(
        `SELECT class_id, COUNT(DISTINCT subject_code)::int AS filled_subjects
         FROM grades
         WHERE academic_year_id = $1 AND assessment_type = $2 AND score IS NOT NULL
         GROUP BY class_id`,
        [activeYear.academic_year_id, activeType]
      );
      for (const r of (filledRes.rows || [])) {
        if (r && r.class_id) filledMap.set(String(r.class_id), Number(r.filled_subjects || 0));
      }

      let totalSubjAll = 0;
      let filledSubjAll = 0;
      gradesProgress.classes = classBreakdown.map((c) => {
        const cid = String(c.class_id);
        const totalSubj = cfgCountMap.get(cid) || schedSubjMap.get(cid) || 0;
        const filledSubj = filledMap.get(cid) || 0;
        const denom = Math.max(totalSubj, filledSubj);
        const pct = denom > 0 ? Math.min(100, Math.round((filledSubj / denom) * 100)) : 0;
        totalSubjAll += denom;
        filledSubjAll += filledSubj;
        return {
          class_id: c.class_id,
          class_name: c.class_name,
          filled_subjects: filledSubj,
          total_subjects: denom,
          pct
        };
      });
      gradesProgress.subjects_total = totalSubjAll;
      gradesProgress.filled_total = filledSubjAll;
      gradesProgress.overall_pct = totalSubjAll > 0 ? Math.min(100, Math.round((filledSubjAll / totalSubjAll) * 100)) : 0;
    } catch (_) {}

    // 11. Aktivitas & Perubahan Terbaru (SMT-DASHBOARD-003)
    const recentActivities = [];
    try {
      const teActRes = await db.query(
        `SELECT ta.recorded_at, ta.period, t.name AS teacher_name, COALESCE(c.class_name, 'Kegiatan') AS class_name, ta.subject
         FROM teacher_attendance ta
         LEFT JOIN teachers t ON t.teacher_id = ta.teacher_id
         LEFT JOIN classes c ON c.class_id = ta.class_id
         WHERE ta.recorded_at IS NOT NULL
         ORDER BY ta.recorded_at DESC
         LIMIT 4`
      );
      for (const r of (teActRes.rows || [])) {
        if (!r || !r.recorded_at) continue;
        const pTxt = Number(r.period) === 0 ? 'Kegiatan 1×' : `Jam ke-${r.period}`;
        recentActivities.push({
          timestamp: new Date(r.recorded_at).toISOString(),
          time_label: formatWibTimeLabel(r.recorded_at, targetDate),
          message: `${r.teacher_name || 'Guru'} mengisi presensi ${r.class_name} (${pTxt})`,
          category: 'Presensi Guru',
          tone: 'emerald'
        });
      }
    } catch (_) {}

    try {
      const stActRes = await db.query(
        `SELECT sa.attendance_date, COALESCE(c.class_name, '-') AS class_name,
                MAX(sa.recorded_at) AS last_at, COUNT(DISTINCT sa.student_id)::int AS stu_cnt
         FROM student_attendance sa
         LEFT JOIN classes c ON c.class_id = sa.class_id
         WHERE sa.recorded_at IS NOT NULL
         GROUP BY sa.attendance_date, sa.class_id, c.class_name
         ORDER BY MAX(sa.recorded_at) DESC
         LIMIT 3`
      );
      for (const r of (stActRes.rows || [])) {
        if (!r || !r.last_at) continue;
        recentActivities.push({
          timestamp: new Date(r.last_at).toISOString(),
          time_label: formatWibTimeLabel(r.last_at, targetDate),
          message: `Presensi siswa ${r.class_name} tercatat (${Number(r.stu_cnt || 0)} siswa)`,
          category: 'Presensi Siswa',
          tone: 'blue'
        });
      }
    } catch (_) {}

    try {
      const calActRes = await db.query(
        `SELECT title, category, COALESCE(updated_at, created_at) AS last_at
         FROM academic_calendar_events
         ORDER BY COALESCE(updated_at, created_at) DESC
         LIMIT 3`
      );
      for (const r of (calActRes.rows || [])) {
        if (!r || !r.last_at || !r.title) continue;
        recentActivities.push({
          timestamp: new Date(r.last_at).toISOString(),
          time_label: formatWibTimeLabel(r.last_at, targetDate),
          message: `Agenda kalender "${r.title}" diperbarui`,
          category: 'Kalender',
          tone: 'amber'
        });
      }
    } catch (_) {}

    try {
      const grdActRes = await db.query(
        `SELECT actor_name, class_name, subject_name, created_at
         FROM grade_audit_logs
         ORDER BY created_at DESC
         LIMIT 3`
      );
      for (const r of (grdActRes.rows || [])) {
        if (!r || !r.created_at) continue;
        recentActivities.push({
          timestamp: new Date(r.created_at).toISOString(),
          time_label: formatWibTimeLabel(r.created_at, targetDate),
          message: `${r.actor_name || 'Admin/Guru'} merevisi nilai ${r.subject_name || '-'} (${r.class_name || '-'})`,
          category: 'Nilai',
          tone: 'purple'
        });
      }
    } catch (_) {}

    recentActivities.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    const topActivities = recentActivities.slice(0, 5);

    return {
      date: targetDate,
      academic_year: activeYear,
      counts: {
        students: totalStudents,
        teachers: totalTeachers,
        classes: Number(classesRes.rows[0]?.total || 0),
        achievements: achievementsCount
      },
      recent_achievements: recentAchievements,
      student_attendance: studentStats,
      teacher_attendance: {
        teachers_present: teachersPresent,
        periods_taught: teacherAttRes.rows[0]?.total_periods_taught || 0
      },
      analytics: {
        today_summary: todaySummary,
        class_breakdown: classBreakdown,
        trend_7d: trend7d,
        calendar: calendarSummary,
        live_kbm: liveKbm,
        grades_progress: gradesProgress,
        recent_activities: topActivities
      }
    };
  }
}

module.exports = new DashboardService();

