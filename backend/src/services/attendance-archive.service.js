const fs = require('fs');
const path = require('path');
const db = require('../config/database');
const academicYearRepository = require('../repositories/academic-year.repository');
const { getTodayISODate } = require('../utils/date.util');
const logger = require('../utils/logger.util');
const { BadRequestError, ConflictError, NotFoundError } = require('../errors');

const MONTH_REGEX = /^\d{4}-\d{2}$/;
const ARCHIVE_CACHE_TTL_MS = 60 * 1000;
const SCHEDULER_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
const SCHEDULER_STARTUP_DELAY_MS = 30 * 1000; // 30 seconds after boot

class AttendanceArchiveService {
  constructor() {
    this._tablesEnsured = false;
    this._archiveStateCache = new Map();
    this._startupTimer = null;
    this._intervalTimer = null;
    this._lastSchedulerRunAt = null;
  }

  async ensureTables() {
    if (this._tablesEnsured) return;
    try {
      const sqlPath = path.resolve(__dirname, '../../migrations/020_attendance_summary_archives.sql');
      if (fs.existsSync(sqlPath)) {
        const sql = fs.readFileSync(sqlPath, 'utf8');
        await db.query(sql, []);
      }
      this._tablesEnsured = true;
    } catch (_) {
      // Ignore if running under unit-test mocked DB without DDL support
    }
  }

  invalidateArchiveCache(academicYearId = null) {
    if (academicYearId) {
      this._archiveStateCache.delete(String(academicYearId));
    } else {
      this._archiveStateCache.clear();
    }
  }

  async isYearArchived(academicYearId) {
    const cleanYear = String(academicYearId || '').trim();
    if (!cleanYear) return false;

    const cached = this._archiveStateCache.get(cleanYear);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.isArchived;
    }

    try {
      const res = await db.query(
        'SELECT is_archived FROM attendance_year_archives WHERE academic_year_id = $1',
        [cleanYear]
      );
      const isArchived = Boolean(res.rows?.[0]?.is_archived);
      this._archiveStateCache.set(cleanYear, {
        isArchived,
        expiresAt: Date.now() + ARCHIVE_CACHE_TTL_MS
      });
      return isArchived;
    } catch (_) {
      return false;
    }
  }

  async assertYearNotArchived(academicYearId) {
    const cleanYear = String(academicYearId || '').trim();
    if (!cleanYear) return;
    const archived = await this.isYearArchived(cleanYear);
    if (archived) {
      throw new ConflictError(
        `Tahun ajaran ${cleanYear} berstatus Arsip (hanya baca). Buka kunci arsip di menu Pengaturan > Arsip & Ringkasan bila perlu mengubah data.`,
        'ATTENDANCE_YEAR_ARCHIVED',
        { academic_year_id: cleanYear }
      );
    }
  }

  async rebuildMonthlySummary({ academicYearId = null, month = null, lockCompletedMonths = true } = {}) {
    await this.ensureTables();

    const cleanYear = academicYearId ? String(academicYearId).trim() : null;
    const cleanMonth = month ? String(month).trim() : null;
    if (cleanMonth && !MONTH_REGEX.test(cleanMonth)) {
      throw new BadRequestError('Format bulan harus YYYY-MM');
    }

    const currentWibMonth = String(getTodayISODate()).slice(0, 7);
    const shouldLock = Boolean(lockCompletedMonths);

    const buildScopeParams = () => {
      const params = [];
      let clause = '';
      if (cleanYear) {
        params.push(cleanYear);
        clause += ` AND academic_year_id = $${params.length}`;
      }
      if (cleanMonth) {
        params.push(cleanMonth);
        clause += ` AND TO_CHAR(attendance_date, 'YYYY-MM') = $${params.length}`;
      }
      return { params, clause };
    };

    // 1. Rebuild Student Monthly Summary
    const sScope = buildScopeParams();
    const sLockIdx = sScope.params.length + 1;
    const sMonthIdx = sScope.params.length + 2;
    const studentSql = `
      WITH scoped_sa AS (
        SELECT attendance_id, student_id, class_id, academic_year_id, attendance_date, period, status
        FROM student_attendance
        WHERE academic_year_id IS NOT NULL${sScope.clause}
      ),
      class_days AS (
        SELECT academic_year_id, class_id, attendance_date, COUNT(DISTINCT period)::int AS class_periods_day
        FROM scoped_sa
        GROUP BY academic_year_id, class_id, attendance_date
      ),
      student_days AS (
        SELECT
          academic_year_id,
          TO_CHAR(attendance_date, 'YYYY-MM') AS summary_month,
          student_id,
          class_id,
          attendance_date,
          BOOL_OR(period >= 1) AS has_kbm,
          BOOL_OR(period = 0) AS has_daily,
          COUNT(*)::int AS raw_rows_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1) ELSE COUNT(*) END)::int AS total_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Hadir') ELSE COUNT(*) FILTER (WHERE status = 'Hadir') END)::int AS hadir_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Izin') ELSE COUNT(*) FILTER (WHERE status = 'Izin') END)::int AS izin_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Sakit') ELSE COUNT(*) FILTER (WHERE status = 'Sakit') END)::int AS sakit_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Alpa') ELSE COUNT(*) FILTER (WHERE status = 'Alpa') END)::int AS alpa_jp_day
        FROM scoped_sa
        GROUP BY academic_year_id, TO_CHAR(attendance_date, 'YYYY-MM'), student_id, class_id, attendance_date
      ),
      classified_days AS (
        SELECT
          sd.*,
          CASE
            WHEN sd.hadir_jp_day > 0 THEN 'Hadir'
            WHEN sd.sakit_jp_day > 0 AND sd.sakit_jp_day >= sd.izin_jp_day AND sd.sakit_jp_day >= sd.alpa_jp_day THEN 'Sakit'
            WHEN sd.izin_jp_day > 0 AND sd.izin_jp_day >= sd.alpa_jp_day THEN 'Izin'
            WHEN sd.alpa_jp_day > 0 AND (NOT sd.has_kbm OR (COALESCE(cd.class_periods_day, sd.total_jp_day) >= 2 AND sd.alpa_jp_day >= COALESCE(cd.class_periods_day, sd.total_jp_day)) OR sd.has_daily) THEN 'Alpa'
            ELSE 'Alpa'
          END AS daily_status
        FROM student_days sd
        LEFT JOIN class_days cd
          ON cd.academic_year_id = sd.academic_year_id
         AND cd.class_id = sd.class_id
         AND cd.attendance_date = sd.attendance_date
      )
      INSERT INTO student_attendance_monthly_summary (
        academic_year_id, summary_month, student_id, class_id,
        total_days, kbm_days, daily_activity_days,
        hadir_days, izin_days, sakit_days, alpa_days,
        total_jp, hadir_jp, izin_jp, sakit_jp, alpa_jp,
        raw_rows_count, is_locked, generated_at, updated_at
      )
      SELECT
        academic_year_id,
        summary_month,
        student_id,
        class_id,
        COUNT(*)::int AS total_days,
        COUNT(*) FILTER (WHERE has_kbm)::int AS kbm_days,
        COUNT(*) FILTER (WHERE NOT has_kbm AND has_daily)::int AS daily_activity_days,
        COUNT(*) FILTER (WHERE daily_status = 'Hadir')::int AS hadir_days,
        COUNT(*) FILTER (WHERE daily_status = 'Izin')::int AS izin_days,
        COUNT(*) FILTER (WHERE daily_status = 'Sakit')::int AS sakit_days,
        COUNT(*) FILTER (WHERE daily_status = 'Alpa')::int AS alpa_days,
        COALESCE(SUM(total_jp_day), 0)::int AS total_jp,
        COALESCE(SUM(hadir_jp_day), 0)::int AS hadir_jp,
        COALESCE(SUM(izin_jp_day), 0)::int AS izin_jp,
        COALESCE(SUM(sakit_jp_day), 0)::int AS sakit_jp,
        COALESCE(SUM(alpa_jp_day), 0)::int AS alpa_jp,
        COALESCE(SUM(raw_rows_day), 0)::int AS raw_rows_count,
        ($${sLockIdx}::boolean AND summary_month < $${sMonthIdx}) AS is_locked,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      FROM classified_days
      GROUP BY academic_year_id, summary_month, student_id, class_id
      ON CONFLICT (academic_year_id, summary_month, student_id, class_id)
      DO UPDATE SET
        total_days = EXCLUDED.total_days,
        kbm_days = EXCLUDED.kbm_days,
        daily_activity_days = EXCLUDED.daily_activity_days,
        hadir_days = EXCLUDED.hadir_days,
        izin_days = EXCLUDED.izin_days,
        sakit_days = EXCLUDED.sakit_days,
        alpa_days = EXCLUDED.alpa_days,
        total_jp = EXCLUDED.total_jp,
        hadir_jp = EXCLUDED.hadir_jp,
        izin_jp = EXCLUDED.izin_jp,
        sakit_jp = EXCLUDED.sakit_jp,
        alpa_jp = EXCLUDED.alpa_jp,
        raw_rows_count = EXCLUDED.raw_rows_count,
        is_locked = EXCLUDED.is_locked,
        generated_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      RETURNING academic_year_id, summary_month
    `;
    const studentRes = await db.query(studentSql, [...sScope.params, shouldLock, currentWibMonth]);

    // 2. Rebuild Teacher Monthly Summary
    const tScope = buildScopeParams();
    const tLockIdx = tScope.params.length + 1;
    const tMonthIdx = tScope.params.length + 2;
    const teacherSql = `
      WITH scoped_ta AS (
        SELECT attendance_id, teacher_id, academic_year_id, attendance_date, period, status, method
        FROM teacher_attendance
        WHERE academic_year_id IS NOT NULL${tScope.clause}
      ),
      teacher_days AS (
        SELECT
          academic_year_id,
          TO_CHAR(attendance_date, 'YYYY-MM') AS summary_month,
          teacher_id,
          attendance_date,
          BOOL_OR(period >= 1) AS has_kbm,
          BOOL_OR(period = 0) AS has_daily,
          COUNT(*)::int AS raw_rows_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1) ELSE COUNT(*) END)::int AS total_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Hadir') ELSE COUNT(*) FILTER (WHERE status = 'Hadir') END)::int AS hadir_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND (status = 'Izin' OR status = 'TugasLuar')) ELSE COUNT(*) FILTER (WHERE status = 'Izin' OR status = 'TugasLuar') END)::int AS izin_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Sakit') ELSE COUNT(*) FILTER (WHERE status = 'Sakit') END)::int AS sakit_jp_day,
          (CASE WHEN BOOL_OR(period >= 1) THEN COUNT(*) FILTER (WHERE period >= 1 AND status = 'Alpa') ELSE COUNT(*) FILTER (WHERE status = 'Alpa') END)::int AS alpa_jp_day,
          COUNT(*) FILTER (WHERE LOWER(COALESCE(method, '')) LIKE '%auto-alpa%')::int AS auto_alpa_jp_day
        FROM scoped_ta
        GROUP BY academic_year_id, TO_CHAR(attendance_date, 'YYYY-MM'), teacher_id, attendance_date
      ),
      classified_days AS (
        SELECT
          td.*,
          CASE
            WHEN td.hadir_jp_day > 0 THEN 'Hadir'
            WHEN td.sakit_jp_day > 0 AND td.sakit_jp_day >= td.izin_jp_day AND td.sakit_jp_day >= td.alpa_jp_day THEN 'Sakit'
            WHEN td.izin_jp_day > 0 AND td.izin_jp_day >= td.alpa_jp_day THEN 'Izin'
            ELSE 'Alpa'
          END AS daily_status
        FROM teacher_days td
      )
      INSERT INTO teacher_attendance_monthly_summary (
        academic_year_id, summary_month, teacher_id,
        total_days, kbm_days, daily_activity_days,
        hadir_days, izin_days, sakit_days, alpa_days,
        total_jp, hadir_jp, izin_jp, sakit_jp, alpa_jp, auto_alpa_jp,
        raw_rows_count, is_locked, generated_at, updated_at
      )
      SELECT
        academic_year_id,
        summary_month,
        teacher_id,
        COUNT(*)::int AS total_days,
        COUNT(*) FILTER (WHERE has_kbm)::int AS kbm_days,
        COUNT(*) FILTER (WHERE NOT has_kbm AND has_daily)::int AS daily_activity_days,
        COUNT(*) FILTER (WHERE daily_status = 'Hadir')::int AS hadir_days,
        COUNT(*) FILTER (WHERE daily_status = 'Izin')::int AS izin_days,
        COUNT(*) FILTER (WHERE daily_status = 'Sakit')::int AS sakit_days,
        COUNT(*) FILTER (WHERE daily_status = 'Alpa')::int AS alpa_days,
        COALESCE(SUM(total_jp_day), 0)::int AS total_jp,
        COALESCE(SUM(hadir_jp_day), 0)::int AS hadir_jp,
        COALESCE(SUM(izin_jp_day), 0)::int AS izin_jp,
        COALESCE(SUM(sakit_jp_day), 0)::int AS sakit_jp,
        COALESCE(SUM(alpa_jp_day), 0)::int AS alpa_jp,
        COALESCE(SUM(auto_alpa_jp_day), 0)::int AS auto_alpa_jp,
        COALESCE(SUM(raw_rows_day), 0)::int AS raw_rows_count,
        ($${tLockIdx}::boolean AND summary_month < $${tMonthIdx}) AS is_locked,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      FROM classified_days
      GROUP BY academic_year_id, summary_month, teacher_id
      ON CONFLICT (academic_year_id, summary_month, teacher_id)
      DO UPDATE SET
        total_days = EXCLUDED.total_days,
        kbm_days = EXCLUDED.kbm_days,
        daily_activity_days = EXCLUDED.daily_activity_days,
        hadir_days = EXCLUDED.hadir_days,
        izin_days = EXCLUDED.izin_days,
        sakit_days = EXCLUDED.sakit_days,
        alpa_days = EXCLUDED.alpa_days,
        total_jp = EXCLUDED.total_jp,
        hadir_jp = EXCLUDED.hadir_jp,
        izin_jp = EXCLUDED.izin_jp,
        sakit_jp = EXCLUDED.sakit_jp,
        alpa_jp = EXCLUDED.alpa_jp,
        auto_alpa_jp = EXCLUDED.auto_alpa_jp,
        raw_rows_count = EXCLUDED.raw_rows_count,
        is_locked = EXCLUDED.is_locked,
        generated_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      RETURNING academic_year_id, summary_month
    `;
    const teacherRes = await db.query(teacherSql, [...tScope.params, shouldLock, currentWibMonth]);

    const monthsSet = new Set();
    (studentRes.rows || []).forEach((r) => monthsSet.add(`${r.academic_year_id}|${r.summary_month}`));
    (teacherRes.rows || []).forEach((r) => monthsSet.add(`${r.academic_year_id}|${r.summary_month}`));

    this._lastSchedulerRunAt = new Date().toISOString();

    return {
      rebuilt_student_rows: (studentRes.rows || []).length,
      rebuilt_teacher_rows: (teacherRes.rows || []).length,
      months_processed: Array.from(monthsSet).sort().reverse(),
      current_wib_month: currentWibMonth
    };
  }

  async getYearsWithArchiveStatus() {
    await this.ensureTables();
    const res = await db.query(
      `SELECT
         ay.academic_year_id,
         ay.name,
         ay.is_active,
         ay.start_date,
         ay.end_date,
         COALESCE(aya.is_archived, FALSE) AS is_archived,
         aya.archived_at,
         aya.archived_by_user_id,
         aya.archive_note,
         COALESCE(sa_cnt.cnt, 0)::int AS student_raw_rows,
         COALESCE(ta_cnt.cnt, 0)::int AS teacher_raw_rows,
         COALESCE(ss_cnt.cnt, 0)::int AS student_summary_rows,
         COALESCE(ts_cnt.cnt, 0)::int AS teacher_summary_rows
       FROM academic_years ay
       LEFT JOIN attendance_year_archives aya ON aya.academic_year_id = ay.academic_year_id
       LEFT JOIN (
         SELECT academic_year_id, COUNT(*)::int AS cnt FROM student_attendance GROUP BY academic_year_id
       ) sa_cnt ON sa_cnt.academic_year_id = ay.academic_year_id
       LEFT JOIN (
         SELECT academic_year_id, COUNT(*)::int AS cnt FROM teacher_attendance GROUP BY academic_year_id
       ) ta_cnt ON ta_cnt.academic_year_id = ay.academic_year_id
       LEFT JOIN (
         SELECT academic_year_id, COUNT(*)::int AS cnt FROM student_attendance_monthly_summary GROUP BY academic_year_id
       ) ss_cnt ON ss_cnt.academic_year_id = ay.academic_year_id
       LEFT JOIN (
         SELECT academic_year_id, COUNT(*)::int AS cnt FROM teacher_attendance_monthly_summary GROUP BY academic_year_id
       ) ts_cnt ON ts_cnt.academic_year_id = ay.academic_year_id
       ORDER BY ay.is_active DESC, ay.academic_year_id DESC`
    );
    return res.rows || [];
  }

  async getOverview() {
    await this.ensureTables();

    const [activeYear, years, storageStats, monthlyRes] = await Promise.all([
      academicYearRepository.getActiveYear().catch(() => null),
      this.getYearsWithArchiveStatus(),
      db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM student_attendance) AS student_raw_rows,
           (SELECT COUNT(*)::int FROM teacher_attendance) AS teacher_raw_rows,
           (SELECT COUNT(*)::int FROM student_attendance_monthly_summary) AS student_summary_rows,
           (SELECT COUNT(*)::int FROM teacher_attendance_monthly_summary) AS teacher_summary_rows,
           pg_size_pretty(pg_total_relation_size('student_attendance')) AS student_raw_size,
           pg_size_pretty(pg_total_relation_size('teacher_attendance')) AS teacher_raw_size,
           pg_size_pretty(pg_total_relation_size('student_attendance_monthly_summary')) AS student_summary_size,
           pg_size_pretty(pg_total_relation_size('teacher_attendance_monthly_summary')) AS teacher_summary_size`
      ).catch(() => ({
        rows: [{
          student_raw_rows: 0,
          teacher_raw_rows: 0,
          student_summary_rows: 0,
          teacher_summary_rows: 0,
          student_raw_size: '-',
          teacher_raw_size: '-',
          student_summary_size: '-',
          teacher_summary_size: '-'
        }]
      })),
      db.query(
        `WITH s_agg AS (
           SELECT
             academic_year_id,
             summary_month,
             COUNT(*)::int AS student_rows,
             COALESCE(SUM(raw_rows_count), 0)::int AS student_raw_rows,
             COALESCE(SUM(hadir_days), 0)::int AS student_hadir_days,
             COALESCE(SUM(sakit_days), 0)::int AS student_sakit_days,
             COALESCE(SUM(izin_days), 0)::int AS student_izin_days,
             COALESCE(SUM(alpa_days), 0)::int AS student_alpa_days,
             BOOL_OR(is_locked) AS is_locked,
             MAX(generated_at) AS generated_at
           FROM student_attendance_monthly_summary
           GROUP BY academic_year_id, summary_month
         ),
         t_agg AS (
           SELECT
             academic_year_id,
             summary_month,
             COUNT(*)::int AS teacher_rows,
             COALESCE(SUM(raw_rows_count), 0)::int AS teacher_raw_rows,
             COALESCE(SUM(hadir_days), 0)::int AS teacher_hadir_days,
             COALESCE(SUM(sakit_days), 0)::int AS teacher_sakit_days,
             COALESCE(SUM(izin_days), 0)::int AS teacher_izin_days,
             COALESCE(SUM(alpa_days), 0)::int AS teacher_alpa_days,
             BOOL_OR(is_locked) AS is_locked,
             MAX(generated_at) AS generated_at
           FROM teacher_attendance_monthly_summary
           GROUP BY academic_year_id, summary_month
         )
         SELECT
           COALESCE(s.academic_year_id, t.academic_year_id) AS academic_year_id,
           COALESCE(s.summary_month, t.summary_month) AS summary_month,
           COALESCE(s.student_rows, 0)::int AS student_summary_rows,
           COALESCE(s.student_raw_rows, 0)::int AS student_raw_rows,
           COALESCE(s.student_hadir_days, 0)::int AS student_hadir_days,
           COALESCE(s.student_sakit_days, 0)::int AS student_sakit_days,
           COALESCE(s.student_izin_days, 0)::int AS student_izin_days,
           COALESCE(s.student_alpa_days, 0)::int AS student_alpa_days,
           COALESCE(t.teacher_rows, 0)::int AS teacher_summary_rows,
           COALESCE(t.teacher_raw_rows, 0)::int AS teacher_raw_rows,
           COALESCE(t.teacher_hadir_days, 0)::int AS teacher_hadir_days,
           COALESCE(t.teacher_sakit_days, 0)::int AS teacher_sakit_days,
           COALESCE(t.teacher_izin_days, 0)::int AS teacher_izin_days,
           COALESCE(t.teacher_alpa_days, 0)::int AS teacher_alpa_days,
           COALESCE(s.is_locked, t.is_locked, FALSE) AS is_locked,
           GREATEST(s.generated_at, t.generated_at) AS last_generated_at
         FROM s_agg s
         FULL OUTER JOIN t_agg t
           ON t.academic_year_id = s.academic_year_id
          AND t.summary_month = s.summary_month
         ORDER BY summary_month DESC, academic_year_id DESC`
      ).catch(() => ({ rows: [] }))
    ]);

    return {
      active_academic_year: activeYear,
      storage_stats: storageStats.rows?.[0] || {},
      monthly_summaries: monthlyRes.rows || [],
      academic_years: years,
      scheduler_status: {
        enabled: true,
        interval_hours: 6,
        last_run_at: this._lastSchedulerRunAt
      }
    };
  }

  async getMonthlySummaryDetail({ academicYearId, month, type = 'students', classId = null }) {
    await this.ensureTables();

    const cleanYear = String(academicYearId || '').trim();
    const cleanMonth = String(month || '').trim();
    const cleanType = String(type || 'students').trim().toLowerCase() === 'teachers' ? 'teachers' : 'students';
    const cleanClass = classId ? String(classId).trim() : null;

    if (!cleanYear) throw new BadRequestError('academic_year_id wajib diisi');
    if (!MONTH_REGEX.test(cleanMonth)) throw new BadRequestError('month wajib berformat YYYY-MM');

    if (cleanType === 'teachers') {
      const res = await db.query(
        `SELECT
           tam.academic_year_id,
           tam.summary_month,
           tam.teacher_id,
           t.name AS teacher_name,
           t.nip,
           tam.total_days,
           tam.kbm_days,
           tam.daily_activity_days,
           tam.hadir_days,
           tam.izin_days,
           tam.sakit_days,
           tam.alpa_days,
           tam.total_jp,
           tam.hadir_jp,
           tam.izin_jp,
           tam.sakit_jp,
           tam.alpa_jp,
           tam.auto_alpa_jp,
           tam.raw_rows_count,
           tam.is_locked,
           tam.generated_at
         FROM teacher_attendance_monthly_summary tam
         JOIN teachers t ON t.teacher_id = tam.teacher_id
         WHERE tam.academic_year_id = $1 AND tam.summary_month = $2
         ORDER BY t.name ASC`,
        [cleanYear, cleanMonth]
      );
      return {
        type: 'teachers',
        academic_year_id: cleanYear,
        summary_month: cleanMonth,
        rows: res.rows || []
      };
    }

    const params = [cleanYear, cleanMonth];
    let classClause = '';
    if (cleanClass) {
      params.push(cleanClass);
      classClause = ' AND sam.class_id = $3';
    }

    const res = await db.query(
      `SELECT
         sam.academic_year_id,
         sam.summary_month,
         sam.student_id,
         s.name AS student_name,
         s.nis AS student_nis,
         sam.class_id,
         c.class_name,
         sam.total_days,
         sam.kbm_days,
         sam.daily_activity_days,
         sam.hadir_days,
         sam.izin_days,
         sam.sakit_days,
         sam.alpa_days,
         sam.total_jp,
         sam.hadir_jp,
         sam.izin_jp,
         sam.sakit_jp,
         sam.alpa_jp,
         sam.raw_rows_count,
         sam.is_locked,
         sam.generated_at
       FROM student_attendance_monthly_summary sam
       JOIN students s ON s.student_id = sam.student_id
       JOIN classes c ON c.class_id = sam.class_id
       WHERE sam.academic_year_id = $1 AND sam.summary_month = $2${classClause}
       ORDER BY c.level ASC, c.class_name ASC, s.name ASC`,
      params
    );
    return {
      type: 'students',
      academic_year_id: cleanYear,
      summary_month: cleanMonth,
      rows: res.rows || []
    };
  }

  async setYearArchiveState({ academicYearId, isArchived, note = '', userId = null }) {
    await this.ensureTables();
    const cleanYear = String(academicYearId || '').trim();
    if (!cleanYear) throw new BadRequestError('academic_year_id wajib diisi');

    const yearRow = await academicYearRepository.findById(cleanYear);
    if (!yearRow) {
      throw new NotFoundError(`Tahun ajaran '${cleanYear}' tidak ditemukan`);
    }

    const archivedBool = Boolean(isArchived);
    if (archivedBool) {
      await this.rebuildMonthlySummary({ academicYearId: cleanYear, lockCompletedMonths: true });
    }

    const countsRes = await db.query(
      `SELECT
         (SELECT COUNT(*)::int FROM student_attendance WHERE academic_year_id = $1) AS student_raw_rows,
         (SELECT COUNT(*)::int FROM teacher_attendance WHERE academic_year_id = $1) AS teacher_raw_rows,
         (SELECT COUNT(*)::int FROM student_attendance_monthly_summary WHERE academic_year_id = $1) AS student_summary_rows,
         (SELECT COUNT(*)::int FROM teacher_attendance_monthly_summary WHERE academic_year_id = $1) AS teacher_summary_rows`,
      [cleanYear]
    );
    const counts = countsRes.rows?.[0] || {};

    const cleanNote = note ? String(note).trim() : null;
    const upsertRes = await db.query(
      `INSERT INTO attendance_year_archives (
         academic_year_id, is_archived, archived_at, archived_by_user_id, archive_note,
         student_raw_rows, teacher_raw_rows, student_summary_rows, teacher_summary_rows, updated_at
       )
       VALUES (
         $1, $2,
         CASE WHEN $2 THEN CURRENT_TIMESTAMP ELSE NULL END,
         $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP
       )
       ON CONFLICT (academic_year_id)
       DO UPDATE SET
         is_archived = EXCLUDED.is_archived,
         archived_at = CASE WHEN EXCLUDED.is_archived THEN CURRENT_TIMESTAMP ELSE attendance_year_archives.archived_at END,
         archived_by_user_id = CASE WHEN EXCLUDED.is_archived THEN EXCLUDED.archived_by_user_id ELSE attendance_year_archives.archived_by_user_id END,
         archive_note = COALESCE(EXCLUDED.archive_note, attendance_year_archives.archive_note),
         student_raw_rows = EXCLUDED.student_raw_rows,
         teacher_raw_rows = EXCLUDED.teacher_raw_rows,
         student_summary_rows = EXCLUDED.student_summary_rows,
         teacher_summary_rows = EXCLUDED.teacher_summary_rows,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        cleanYear,
        archivedBool,
        userId || null,
        cleanNote,
        Number(counts.student_raw_rows || 0),
        Number(counts.teacher_raw_rows || 0),
        Number(counts.student_summary_rows || 0),
        Number(counts.teacher_summary_rows || 0)
      ]
    );

    this.invalidateArchiveCache(cleanYear);
    return upsertRes.rows?.[0] || null;
  }

  startScheduler() {
    if (process.env.NODE_ENV === 'test') return;
    this.stopScheduler();

    const runSweep = async () => {
      try {
        const res = await this.rebuildMonthlySummary({ lockCompletedMonths: true });
        logger.info(
          `[AttendanceArchiveScheduler] Ringkasan bulanan diperbarui: ${res.rebuilt_student_rows} baris siswa, ${res.rebuilt_teacher_rows} baris guru (${res.months_processed.length} bulan).`
        );
      } catch (err) {
        logger.warn('[AttendanceArchiveScheduler] Gagal memperbarui ringkasan bulanan:', err.message);
      }
    };

    this._startupTimer = setTimeout(runSweep, SCHEDULER_STARTUP_DELAY_MS);
    if (this._startupTimer.unref) this._startupTimer.unref();

    this._intervalTimer = setInterval(runSweep, SCHEDULER_INTERVAL_MS);
    if (this._intervalTimer.unref) this._intervalTimer.unref();
  }

  stopScheduler() {
    if (this._startupTimer) {
      clearTimeout(this._startupTimer);
      this._startupTimer = null;
    }
    if (this._intervalTimer) {
      clearInterval(this._intervalTimer);
      this._intervalTimer = null;
    }
  }
}

module.exports = new AttendanceArchiveService();
