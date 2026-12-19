const db = require('../config/database');
const { getTodayISODate } = require('../utils/date.util');
const calendarService = require('./calendar.service');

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
        calendar: calendarSummary
      }
    };
  }
}

module.exports = new DashboardService();

