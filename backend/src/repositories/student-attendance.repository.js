const db = require('../config/database');

let periodConstraintEnsured = false;

async function ensurePeriodZeroConstraint(queryFn) {
  if (periodConstraintEnsured) return;
  periodConstraintEnsured = true;
  try {
    await queryFn(
      `ALTER TABLE student_attendance DROP CONSTRAINT IF EXISTS student_attendance_period_check;
       ALTER TABLE student_attendance ADD CONSTRAINT student_attendance_period_check CHECK (period >= 0 AND period <= 10);`,
      []
    );
  } catch (_) {}
}

class StudentAttendanceRepository {
  async findByBusinessKey(studentId, attendanceDate, period, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    const res = await queryFn(
      `SELECT attendance_id, student_id, class_id, academic_year_id,
              attendance_date, period, status, method, note, recorded_at, recorded_by_user_id
       FROM student_attendance
       WHERE student_id = $1 AND attendance_date = $2 AND period = $3`,
      [studentId, attendanceDate, period]
    );
    return res.rows[0] || null;
  }

  async findExistingDuplicates(studentIds, attendanceDate, periods, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    const res = await queryFn(
      `SELECT sa.student_id, sa.attendance_date, sa.period, sa.status, s.name as student_name
       FROM student_attendance sa
       JOIN students s ON sa.student_id = s.student_id
       WHERE sa.student_id = ANY($1::varchar[])
         AND sa.attendance_date = $2
         AND sa.period = ANY($3::smallint[])`,
      [studentIds, attendanceDate, periods]
    );
    return res.rows;
  }

  async insertSingle(data, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    await ensurePeriodZeroConstraint(queryFn);
    const res = await queryFn(
      `INSERT INTO student_attendance (
        attendance_id, student_id, class_id, academic_year_id,
        attendance_date, period, status, method, note, recorded_at, recorded_by_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        data.attendance_id, data.student_id, data.class_id, data.academic_year_id,
        data.attendance_date, data.period, data.status, data.method || 'QR_BATCH',
        data.note || null, data.recorded_at || new Date().toISOString(), data.recorded_by_user_id || null
      ]
    );
    return res.rows[0];
  }

  async upsertSingle(data, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    await ensurePeriodZeroConstraint(queryFn);
    const res = await queryFn(
      `INSERT INTO student_attendance (
        attendance_id, student_id, class_id, academic_year_id,
        attendance_date, period, status, method, note, recorded_at, recorded_by_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (student_id, attendance_date, period) DO UPDATE SET
        status = EXCLUDED.status,
        method = EXCLUDED.method,
        note = EXCLUDED.note,
        recorded_at = EXCLUDED.recorded_at,
        recorded_by_user_id = COALESCE(EXCLUDED.recorded_by_user_id, student_attendance.recorded_by_user_id)
      RETURNING *`,
      [
        data.attendance_id, data.student_id, data.class_id, data.academic_year_id,
        data.attendance_date, data.period, data.status, data.method || 'QR_KELAS_HARIAN',
        data.note || null, data.recorded_at || new Date().toISOString(), data.recorded_by_user_id || null
      ]
    );
    return res.rows[0];
  }

  buildFilterClause({ date = null, dateFrom = null, dateTo = null, classId = null, studentId = null, period = null, status = null, academicYearId = null, search = null } = {}) {
    let where = '';
    const params = [];
    let idx = 1;

    if (date) {
      where += ` AND sa.attendance_date = $${idx++}`;
      params.push(date);
    } else {
      if (dateFrom) {
        where += ` AND sa.attendance_date >= $${idx++}`;
        params.push(dateFrom);
      }
      if (dateTo) {
        where += ` AND sa.attendance_date <= $${idx++}`;
        params.push(dateTo);
      }
    }
    if (classId) {
      where += ` AND sa.class_id = $${idx++}`;
      params.push(classId);
    }
    if (studentId) {
      where += ` AND sa.student_id = $${idx++}`;
      params.push(studentId);
    }
    if (period !== null && period !== undefined && period !== '') {
      where += ` AND sa.period = $${idx++}`;
      params.push(period);
    }
    if (academicYearId) {
      where += ` AND sa.academic_year_id = $${idx++}`;
      params.push(academicYearId);
    }
    if (status) {
      where += ` AND LOWER(sa.status) = LOWER($${idx++})`;
      params.push(status);
    }
    const q = String(search || '').trim();
    if (q) {
      where += ` AND (
        s.name ILIKE $${idx} OR
        COALESCE(s.nis, '') ILIKE $${idx} OR
        COALESCE(c.class_name, '') ILIKE $${idx} OR
        sa.status ILIKE $${idx} OR
        COALESCE(sa.note, '') ILIKE $${idx} OR
        sa.attendance_id ILIKE $${idx}
      )`;
      params.push(`%${q}%`);
      idx++;
    }

    return { where, params, nextIdx: idx };
  }

  async findByFilters(filters = {}) {
    const { where, params } = this.buildFilterClause(filters);
    const sql = `SELECT sa.attendance_id, sa.student_id, sa.class_id, sa.academic_year_id,
                        sa.attendance_date, sa.period, sa.status, sa.method, sa.note,
                        sa.recorded_at, sa.recorded_by_user_id,
                        s.name as student_name, s.nis as student_nis, c.class_name
                 FROM student_attendance sa
                 JOIN students s ON sa.student_id = s.student_id
                 JOIN classes c ON sa.class_id = c.class_id
                 WHERE 1=1${where}
                 ORDER BY sa.attendance_date DESC, (CASE WHEN sa.period = 0 THEN 0 ELSE 1 END) ASC, sa.period DESC, s.name ASC`;
    const res = await db.query(sql, params);
    return res.rows;
  }

  async findPaginated({
    date = null,
    dateFrom = null,
    dateTo = null,
    classId = null,
    studentId = null,
    period = null,
    status = null,
    academicYearId = null,
    search = null,
    mode = 'grouped',
    page = 1,
    limit = 10,
    sortField = 'date',
    sortDir = 'desc'
  } = {}) {
    const safeMode = String(mode || 'grouped').toLowerCase() === 'detail' ? 'detail' : 'grouped';
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(500, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (safePage - 1) * safeLimit;
    const dirSql = String(sortDir || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const { where, params, nextIdx } = this.buildFilterClause({
      date, dateFrom, dateTo, classId, studentId, period, status, academicYearId, search
    });

    if (safeMode === 'detail') {
      const countSql = `SELECT COUNT(*)::int AS total
                        FROM student_attendance sa
                        JOIN students s ON sa.student_id = s.student_id
                        JOIN classes c ON sa.class_id = c.class_id
                        WHERE 1=1${where}`;
      const countRes = await db.query(countSql, params);
      const total = Number(countRes.rows?.[0]?.total || 0);

      let orderByClause = `sa.attendance_date ${dirSql}, (CASE WHEN sa.period = 0 THEN 0 ELSE 1 END) ASC, sa.period ${dirSql}, s.name ASC`;
      switch (String(sortField || 'date')) {
        case 'id':
          orderByClause = `sa.attendance_id ${dirSql}, s.name ASC`;
          break;
        case 'nis':
          orderByClause = `COALESCE(s.nis, '') ${dirSql}, sa.attendance_date DESC, sa.period ASC`;
          break;
        case 'name':
          orderByClause = `s.name ${dirSql}, sa.attendance_date DESC, sa.period ASC`;
          break;
        case 'class':
          orderByClause = `c.class_name ${dirSql}, sa.attendance_date DESC, s.name ASC, sa.period ASC`;
          break;
        case 'period':
          orderByClause = `sa.period ${dirSql}, sa.attendance_date DESC, s.name ASC`;
          break;
        case 'status':
          orderByClause = `sa.status ${dirSql}, sa.attendance_date DESC, s.name ASC`;
          break;
        case 'time':
          orderByClause = `sa.recorded_at ${dirSql}, s.name ASC`;
          break;
        case 'note':
          orderByClause = `COALESCE(sa.note, '') ${dirSql}, sa.attendance_date DESC, s.name ASC`;
          break;
        default:
          break;
      }

      const dataSql = `SELECT sa.attendance_id, sa.student_id, sa.class_id, sa.academic_year_id,
                              sa.attendance_date, sa.period, sa.status, sa.method, sa.note,
                              sa.recorded_at, sa.recorded_by_user_id,
                              s.name as student_name, s.nis as student_nis, c.class_name
                       FROM student_attendance sa
                       JOIN students s ON sa.student_id = s.student_id
                       JOIN classes c ON sa.class_id = c.class_id
                       WHERE 1=1${where}
                       ORDER BY ${orderByClause}
                       LIMIT $${nextIdx} OFFSET $${nextIdx + 1}`;
      const dataRes = await db.query(dataSql, [...params, safeLimit, offset]);
      return {
        rows: dataRes.rows || [],
        pagination: {
          mode: 'detail',
          page: safePage,
          limit: safeLimit,
          total,
          total_pages: Math.max(1, Math.ceil(total / safeLimit)),
          total_raw_rows: total
        }
      };
    }

    // Grouped daily summary (1 row per student per class per date)
    const countSql = `SELECT COUNT(*)::int AS total_groups, COALESCE(SUM(g.grp_cnt), 0)::int AS total_raw_rows
                      FROM (
                        SELECT COUNT(*)::int AS grp_cnt
                        FROM student_attendance sa
                        JOIN students s ON sa.student_id = s.student_id
                        JOIN classes c ON sa.class_id = c.class_id
                        WHERE 1=1${where}
                        GROUP BY sa.attendance_date, sa.student_id, sa.class_id
                      ) g`;
    const countRes = await db.query(countSql, params);
    const totalGroups = Number(countRes.rows?.[0]?.total_groups || 0);
    const totalRawRows = Number(countRes.rows?.[0]?.total_raw_rows || 0);

    let groupedOrder = `sa.attendance_date ${dirSql}, (CASE WHEN BOOL_OR(sa.period = 0) THEN 0 ELSE 1 END) ASC, MAX(s.name) ASC`;
    switch (String(sortField || 'date')) {
      case 'id':
        groupedOrder = `MAX(sa.attendance_id) ${dirSql}, sa.attendance_date DESC`;
        break;
      case 'nis':
        groupedOrder = `COALESCE(MAX(s.nis), '') ${dirSql}, sa.attendance_date DESC`;
        break;
      case 'name':
        groupedOrder = `MAX(s.name) ${dirSql}, sa.attendance_date DESC`;
        break;
      case 'class':
        groupedOrder = `MAX(c.class_name) ${dirSql}, sa.attendance_date DESC, MAX(s.name) ASC`;
        break;
      case 'period':
        groupedOrder = `COUNT(*) ${dirSql}, sa.attendance_date DESC, MAX(s.name) ASC`;
        break;
      case 'status':
        groupedOrder = `(CASE WHEN COUNT(*) FILTER (WHERE sa.status = 'Hadir') > 0 THEN 'Hadir' WHEN COUNT(*) FILTER (WHERE sa.status = 'Sakit') > 0 THEN 'Sakit' WHEN COUNT(*) FILTER (WHERE sa.status = 'Izin') > 0 THEN 'Izin' ELSE 'Alpa' END) ${dirSql}, sa.attendance_date DESC, MAX(s.name) ASC`;
        break;
      case 'time':
        groupedOrder = `MAX(sa.recorded_at) ${dirSql}, MAX(s.name) ASC`;
        break;
      case 'note':
        groupedOrder = `COALESCE(MAX(sa.note), '') ${dirSql}, sa.attendance_date DESC, MAX(s.name) ASC`;
        break;
      default:
        break;
    }

    const groupedSql = `SELECT
                          sa.attendance_date,
                          sa.student_id,
                          sa.class_id,
                          MAX(sa.academic_year_id) AS academic_year_id,
                          MAX(s.name) AS student_name,
                          MAX(s.nis) AS student_nis,
                          MAX(c.class_name) AS class_name,
                          BOOL_OR(sa.period = 0) AS is_daily_mode,
                          COUNT(*)::int AS total_periods,
                          COUNT(*) FILTER (WHERE sa.status = 'Hadir')::int AS hadir_count,
                          COUNT(*) FILTER (WHERE sa.status = 'Izin')::int AS izin_count,
                          COUNT(*) FILTER (WHERE sa.status = 'Sakit')::int AS sakit_count,
                          COUNT(*) FILTER (WHERE sa.status = 'Alpa')::int AS alpa_count,
                          MIN(sa.recorded_at) AS first_recorded_at,
                          MAX(sa.recorded_at) AS last_recorded_at,
                          MAX(sa.attendance_id) AS primary_attendance_id,
                          STRING_AGG(DISTINCT NULLIF(TRIM(sa.note), ''), '; ') AS note_summary,
                          JSON_AGG(
                            JSON_BUILD_OBJECT(
                              'attendance_id', sa.attendance_id,
                              'student_id', sa.student_id,
                              'class_id', sa.class_id,
                              'academic_year_id', sa.academic_year_id,
                              'attendance_date', sa.attendance_date,
                              'period', sa.period,
                              'status', sa.status,
                              'method', sa.method,
                              'note', sa.note,
                              'recorded_at', sa.recorded_at
                            )
                            ORDER BY sa.period ASC
                          ) AS records
                        FROM student_attendance sa
                        JOIN students s ON sa.student_id = s.student_id
                        JOIN classes c ON sa.class_id = c.class_id
                        WHERE 1=1${where}
                        GROUP BY sa.attendance_date, sa.student_id, sa.class_id
                        ORDER BY ${groupedOrder}
                        LIMIT $${nextIdx} OFFSET $${nextIdx + 1}`;
    const groupedRes = await db.query(groupedSql, [...params, safeLimit, offset]);
    const rows = (groupedRes.rows || []).map((r) => {
      const hadirCnt = Number(r.hadir_count || 0);
      const sakitCnt = Number(r.sakit_count || 0);
      const izinCnt = Number(r.izin_count || 0);
      const alpaCnt = Number(r.alpa_count || 0);
      let canonicalStatus = 'Alpa';
      if (hadirCnt > 0) canonicalStatus = 'Hadir';
      else if (sakitCnt > 0 && sakitCnt >= izinCnt && sakitCnt >= alpaCnt) canonicalStatus = 'Sakit';
      else if (izinCnt > 0 && izinCnt >= alpaCnt) canonicalStatus = 'Izin';
      return {
        ...r,
        canonical_status: canonicalStatus,
        records: Array.isArray(r.records) ? r.records : []
      };
    });

    return {
      rows,
      pagination: {
        mode: 'grouped',
        page: safePage,
        limit: safeLimit,
        total: totalGroups,
        total_pages: Math.max(1, Math.ceil(totalGroups / safeLimit)),
        total_raw_rows: totalRawRows
      }
    };
  }

  async findById(attendanceId) {
    const res = await db.query(
      `SELECT sa.attendance_id, sa.student_id, sa.class_id, sa.academic_year_id,
              sa.attendance_date, sa.period, sa.status, sa.method, sa.note,
              sa.recorded_at, sa.recorded_by_user_id,
              s.name as student_name, c.class_name
       FROM student_attendance sa
       JOIN students s ON sa.student_id = s.student_id
       JOIN classes c ON sa.class_id = c.class_id
       WHERE sa.attendance_id = $1`,
      [attendanceId]
    );
    return res.rows[0] || null;
  }

  async update(attendanceId, { status, note, period, attendance_date, recorded_by_user_id } = {}) {
    const res = await db.query(
      `UPDATE student_attendance
       SET status = COALESCE($1, status),
           note = $2,
           period = COALESCE($3, period),
           attendance_date = COALESCE($4, attendance_date),
           recorded_by_user_id = COALESCE($5, recorded_by_user_id)
       WHERE attendance_id = $6
       RETURNING *`,
      [status, note, period, attendance_date, recorded_by_user_id, attendanceId]
    );
    return res.rows[0] || null;
  }
}

module.exports = new StudentAttendanceRepository();

