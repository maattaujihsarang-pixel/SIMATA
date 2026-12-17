const db = require('../config/database');

let statusConstraintEnsured = false;

async function ensureStatusConstraint(queryFn) {
  if (statusConstraintEnsured) return;
  statusConstraintEnsured = true;
  try {
    await queryFn(
      `ALTER TABLE teacher_attendance DROP CONSTRAINT IF EXISTS teacher_attendance_status_check;
       ALTER TABLE teacher_attendance ADD CONSTRAINT teacher_attendance_status_check CHECK (status IN ('Hadir', 'Izin', 'Sakit', 'Alpa', 'TugasLuar'));
       ALTER TABLE teacher_attendance DROP CONSTRAINT IF EXISTS teacher_attendance_period_check;
       ALTER TABLE teacher_attendance ADD CONSTRAINT teacher_attendance_period_check CHECK (period >= 0 AND period <= 10);
       ALTER TABLE teacher_attendance ALTER COLUMN class_id DROP NOT NULL;`,
      []
    );
  } catch (_) {}
}

class TeacherAttendanceRepository {
  async findByBusinessKey(teacherId, attendanceDate, period, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    const res = await queryFn(
      `SELECT attendance_id, teacher_id, class_id, academic_year_id,
              attendance_date, period, subject, materi, status, method,
              recorded_at, note, recorded_by_user_id
       FROM teacher_attendance
       WHERE teacher_id = $1 AND attendance_date = $2 AND period = $3`,
      [teacherId, attendanceDate, period]
    );
    return res.rows[0] || null;
  }

  async findExistingDuplicates(teacherId, attendanceDate, periods, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    const res = await queryFn(
      `SELECT ta.attendance_id, ta.teacher_id, ta.class_id, ta.attendance_date, ta.period, ta.subject,
              t.name as teacher_name, c.class_name
       FROM teacher_attendance ta
       JOIN teachers t ON ta.teacher_id = t.teacher_id
       LEFT JOIN classes c ON ta.class_id = c.class_id
       WHERE ta.teacher_id = $1 
         AND ta.attendance_date = $2 
         AND ta.period = ANY($3::smallint[])`,
      [teacherId, attendanceDate, periods]
    );
    return res.rows;
  }

  async findClassPeriodDuplicates(classId, attendanceDate, periods, excludeAttendanceId = null, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    let sql = `SELECT ta.attendance_id, ta.teacher_id, ta.class_id, ta.attendance_date, ta.period, ta.subject,
                      t.name as teacher_name, c.class_name
               FROM teacher_attendance ta
               JOIN teachers t ON ta.teacher_id = t.teacher_id
               LEFT JOIN classes c ON ta.class_id = c.class_id
               WHERE ta.class_id = $1
                 AND ta.attendance_date = $2
                 AND ta.period = ANY($3::smallint[])`;
    const params = [classId, attendanceDate, periods];
    if (excludeAttendanceId) {
      sql += ` AND ta.attendance_id != $4`;
      params.push(excludeAttendanceId);
    }
    const res = await queryFn(sql, params);
    return res.rows;
  }

  async findByClassDatePeriod(classId, attendanceDate, period, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    const res = await queryFn(
      `SELECT ta.attendance_id, ta.teacher_id, ta.class_id, ta.academic_year_id,
              ta.attendance_date, ta.period, ta.subject, ta.materi, ta.status, ta.method,
              ta.recorded_at, ta.note, ta.recorded_by_user_id,
              t.name as teacher_name, c.class_name
       FROM teacher_attendance ta
       JOIN teachers t ON ta.teacher_id = t.teacher_id
       LEFT JOIN classes c ON ta.class_id = c.class_id
       WHERE ta.class_id = $1 AND ta.attendance_date = $2 AND ta.period = $3`,
      [classId, attendanceDate, period]
    );
    return res.rows;
  }

  async insertSingle(data, client = null) {
    const queryFn = client ? (q, p) => client.query(q, p) : (q, p) => db.query(q, p);
    await ensureStatusConstraint(queryFn);
    const res = await queryFn(
      `INSERT INTO teacher_attendance (
        attendance_id, teacher_id, class_id, academic_year_id,
        attendance_date, period, subject, materi, status, method,
        recorded_at, note, recorded_by_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        data.attendance_id, data.teacher_id, data.class_id, data.academic_year_id,
        data.attendance_date, data.period, data.subject, data.materi,
        data.status || 'Hadir', data.method || 'Camera',
        data.recorded_at || new Date().toISOString(), data.note || null, data.recorded_by_user_id || null
      ]
    );
    return res.rows[0];
  }

  buildFilterClause({ date = null, dateFrom = null, dateTo = null, teacherId = null, classId = null, period = null, status = null, subject = null, academicYearId = null, search = null } = {}) {
    let where = '';
    const params = [];
    let idx = 1;

    if (date) {
      where += ` AND ta.attendance_date = $${idx++}`;
      params.push(date);
    } else {
      if (dateFrom) {
        where += ` AND ta.attendance_date >= $${idx++}`;
        params.push(dateFrom);
      }
      if (dateTo) {
        where += ` AND ta.attendance_date <= $${idx++}`;
        params.push(dateTo);
      }
    }
    if (teacherId) {
      where += ` AND ta.teacher_id = $${idx++}`;
      params.push(teacherId);
    }
    if (classId) {
      where += ` AND ta.class_id = $${idx++}`;
      params.push(classId);
    }
    if (period !== null && period !== undefined && period !== '') {
      where += ` AND ta.period = $${idx++}`;
      params.push(period);
    }
    if (academicYearId) {
      where += ` AND ta.academic_year_id = $${idx++}`;
      params.push(academicYearId);
    }
    if (subject) {
      where += ` AND LOWER(ta.subject) = LOWER($${idx++})`;
      params.push(subject);
    }
    if (status) {
      const normStatus = String(status).replace(/\s+/g, '').toLowerCase();
      if (normStatus === 'izin') {
        where += ` AND REPLACE(LOWER(ta.status), ' ', '') IN ('izin', 'tugasluar')`;
      } else {
        where += ` AND REPLACE(LOWER(ta.status), ' ', '') = REPLACE(LOWER($${idx++}), ' ', '')`;
        params.push(status);
      }
    }
    const q = String(search || '').trim();
    if (q) {
      where += ` AND (
        t.name ILIKE $${idx} OR
        COALESCE(c.class_name, '') ILIKE $${idx} OR
        COALESCE(ta.subject, '') ILIKE $${idx} OR
        COALESCE(ta.materi, '') ILIKE $${idx} OR
        ta.status ILIKE $${idx} OR
        COALESCE(ta.note, '') ILIKE $${idx} OR
        COALESCE(ta.method, '') ILIKE $${idx} OR
        ta.attendance_id ILIKE $${idx}
      )`;
      params.push(`%${q}%`);
      idx++;
    }

    return { where, params, nextIdx: idx };
  }

  async findByFilters(filters = {}) {
    const { where, params } = this.buildFilterClause(filters);
    const sql = `SELECT ta.attendance_id, ta.teacher_id, ta.class_id, ta.academic_year_id,
                        ta.attendance_date, ta.period, ta.subject, ta.materi, ta.status,
                        ta.method, ta.recorded_at, ta.note, ta.recorded_by_user_id,
                        ta.evidence_purged_at,
                        t.name as teacher_name, t.nik, t.nip, t.nuptk, c.class_name,
                        ae.evidence_id, ae.file_id, ae.file_url
                 FROM teacher_attendance ta
                 JOIN teachers t ON ta.teacher_id = t.teacher_id
                 LEFT JOIN classes c ON ta.class_id = c.class_id
                 LEFT JOIN attendance_evidences ae ON ta.attendance_id = ae.attendance_id
                 WHERE 1=1${where}
                 ORDER BY ta.attendance_date DESC, (CASE WHEN ta.period = 0 THEN 0 ELSE 1 END) ASC, ta.period DESC, t.name ASC`;
    const res = await db.query(sql, params);
    return res.rows;
  }

  async findPaginated({
    date = null,
    dateFrom = null,
    dateTo = null,
    teacherId = null,
    classId = null,
    period = null,
    status = null,
    subject = null,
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
      date, dateFrom, dateTo, teacherId, classId, period, status, subject, academicYearId, search
    });

    if (safeMode === 'detail') {
      const countSql = `SELECT COUNT(*)::int AS total
                        FROM teacher_attendance ta
                        JOIN teachers t ON ta.teacher_id = t.teacher_id
                        LEFT JOIN classes c ON ta.class_id = c.class_id
                        WHERE 1=1${where}`;
      const countRes = await db.query(countSql, params);
      const total = Number(countRes.rows?.[0]?.total || 0);

      let orderByClause = `ta.attendance_date ${dirSql}, (CASE WHEN ta.period = 0 THEN 0 ELSE 1 END) ASC, ta.period ${dirSql}, t.name ASC`;
      switch (String(sortField || 'date')) {
        case 'id':
          orderByClause = `ta.attendance_id ${dirSql}, t.name ASC`;
          break;
        case 'teacher':
          orderByClause = `t.name ${dirSql}, ta.attendance_date DESC, ta.period ASC`;
          break;
        case 'class':
          orderByClause = `COALESCE(c.class_name, '') ${dirSql}, ta.attendance_date DESC, t.name ASC`;
          break;
        case 'period':
          orderByClause = `ta.period ${dirSql}, ta.attendance_date DESC, t.name ASC`;
          break;
        case 'subject':
          orderByClause = `COALESCE(ta.subject, '') ${dirSql}, ta.attendance_date DESC, t.name ASC`;
          break;
        case 'materi':
          orderByClause = `COALESCE(ta.materi, '') ${dirSql}, ta.attendance_date DESC, t.name ASC`;
          break;
        case 'status':
          orderByClause = `ta.status ${dirSql}, ta.attendance_date DESC, t.name ASC`;
          break;
        case 'time':
          orderByClause = `ta.recorded_at ${dirSql}, t.name ASC`;
          break;
        case 'note':
          orderByClause = `COALESCE(ta.note, '') ${dirSql}, ta.attendance_date DESC, t.name ASC`;
          break;
        default:
          break;
      }

      const dataSql = `SELECT ta.attendance_id, ta.teacher_id, ta.class_id, ta.academic_year_id,
                              ta.attendance_date, ta.period, ta.subject, ta.materi, ta.status,
                              ta.method, ta.recorded_at, ta.note, ta.recorded_by_user_id,
                              ta.evidence_purged_at,
                              t.name as teacher_name, t.nik, t.nip, t.nuptk, c.class_name,
                              (SELECT ae.file_url FROM attendance_evidences ae WHERE ae.attendance_id = ta.attendance_id LIMIT 1) AS file_url
                       FROM teacher_attendance ta
                       JOIN teachers t ON ta.teacher_id = t.teacher_id
                       LEFT JOIN classes c ON ta.class_id = c.class_id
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

    // Grouped daily summary (1 row per teacher per date)
    const countSql = `SELECT COUNT(*)::int AS total_groups, COALESCE(SUM(g.grp_cnt), 0)::int AS total_raw_rows
                      FROM (
                        SELECT COUNT(*)::int AS grp_cnt
                        FROM teacher_attendance ta
                        JOIN teachers t ON ta.teacher_id = t.teacher_id
                        LEFT JOIN classes c ON ta.class_id = c.class_id
                        WHERE 1=1${where}
                        GROUP BY ta.attendance_date, ta.teacher_id
                      ) g`;
    const countRes = await db.query(countSql, params);
    const totalGroups = Number(countRes.rows?.[0]?.total_groups || 0);
    const totalRawRows = Number(countRes.rows?.[0]?.total_raw_rows || 0);

    let groupedOrder = `ta.attendance_date ${dirSql}, (CASE WHEN BOOL_OR(ta.period = 0) THEN 0 ELSE 1 END) ASC, MAX(t.name) ASC`;
    switch (String(sortField || 'date')) {
      case 'id':
        groupedOrder = `MAX(ta.attendance_id) ${dirSql}, ta.attendance_date DESC`;
        break;
      case 'teacher':
        groupedOrder = `MAX(t.name) ${dirSql}, ta.attendance_date DESC`;
        break;
      case 'class':
        groupedOrder = `COALESCE(MAX(c.class_name), '') ${dirSql}, ta.attendance_date DESC, MAX(t.name) ASC`;
        break;
      case 'period':
        groupedOrder = `COUNT(*) ${dirSql}, ta.attendance_date DESC, MAX(t.name) ASC`;
        break;
      case 'subject':
        groupedOrder = `COALESCE(MAX(ta.subject), '') ${dirSql}, ta.attendance_date DESC, MAX(t.name) ASC`;
        break;
      case 'materi':
        groupedOrder = `COALESCE(MAX(ta.materi), '') ${dirSql}, ta.attendance_date DESC, MAX(t.name) ASC`;
        break;
      case 'status':
        groupedOrder = `(CASE WHEN COUNT(*) FILTER (WHERE ta.status = 'Hadir') > 0 THEN 'Hadir' WHEN COUNT(*) FILTER (WHERE ta.status = 'Sakit') > 0 THEN 'Sakit' WHEN COUNT(*) FILTER (WHERE ta.status = 'Izin' OR ta.status = 'TugasLuar') > 0 THEN 'Izin' ELSE 'Alpa' END) ${dirSql}, ta.attendance_date DESC, MAX(t.name) ASC`;
        break;
      case 'time':
        groupedOrder = `MAX(ta.recorded_at) ${dirSql}, MAX(t.name) ASC`;
        break;
      case 'note':
        groupedOrder = `COALESCE(MAX(ta.note), '') ${dirSql}, ta.attendance_date DESC, MAX(t.name) ASC`;
        break;
      default:
        break;
    }

    const groupedSql = `SELECT
                          ta.attendance_date,
                          ta.teacher_id,
                          MAX(ta.academic_year_id) AS academic_year_id,
                          MAX(t.name) AS teacher_name,
                          STRING_AGG(DISTINCT COALESCE(c.class_name, CASE WHEN ta.period = 0 THEN 'Kegiatan Umum' ELSE '-' END), ', ') AS classes_summary,
                          STRING_AGG(DISTINCT ta.subject, ', ') AS subjects_summary,
                          BOOL_OR(ta.period = 0) AS is_daily_mode,
                          COUNT(*)::int AS total_periods,
                          COUNT(*) FILTER (WHERE ta.status = 'Hadir')::int AS hadir_count,
                          COUNT(*) FILTER (WHERE ta.status = 'Izin' OR ta.status = 'TugasLuar')::int AS izin_count,
                          COUNT(*) FILTER (WHERE ta.status = 'Sakit')::int AS sakit_count,
                          COUNT(*) FILTER (WHERE ta.status = 'Alpa')::int AS alpa_count,
                          BOOL_OR(LOWER(COALESCE(ta.method, '')) LIKE '%auto-alpa%') AS has_auto_alpa,
                          BOOL_OR(LOWER(COALESCE(ta.method, '')) LIKE '%koreksi admin%') AS has_koreksi,
                          BOOL_OR(LOWER(COALESCE(ta.method, '')) LIKE '%susulan%') AS has_susulan,
                          MAX(ta.recorded_at) AS last_recorded_at,
                          MAX(ta.attendance_id) AS primary_attendance_id,
                          STRING_AGG(DISTINCT NULLIF(TRIM(ta.materi), ''), ' • ') AS materi_summary,
                          STRING_AGG(DISTINCT NULLIF(TRIM(ta.note), ''), '; ') AS note_summary,
                          JSON_AGG(
                            JSON_BUILD_OBJECT(
                              'attendance_id', ta.attendance_id,
                              'teacher_id', ta.teacher_id,
                              'class_id', ta.class_id,
                              'class_name', c.class_name,
                              'academic_year_id', ta.academic_year_id,
                              'attendance_date', ta.attendance_date,
                              'period', ta.period,
                              'subject', ta.subject,
                              'materi', ta.materi,
                              'status', ta.status,
                              'method', ta.method,
                              'note', ta.note,
                              'recorded_at', ta.recorded_at,
                              'file_url', ae_one.file_url
                            )
                            ORDER BY ta.period ASC
                          ) AS records
                        FROM teacher_attendance ta
                        JOIN teachers t ON ta.teacher_id = t.teacher_id
                        LEFT JOIN classes c ON ta.class_id = c.class_id
                        LEFT JOIN LATERAL (
                          SELECT ae.file_url
                          FROM attendance_evidences ae
                          WHERE ae.attendance_id = ta.attendance_id
                          LIMIT 1
                        ) ae_one ON true
                        WHERE 1=1${where}
                        GROUP BY ta.attendance_date, ta.teacher_id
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
      `SELECT ta.attendance_id, ta.teacher_id, ta.class_id, ta.academic_year_id,
              ta.attendance_date, ta.period, ta.subject, ta.materi, ta.status,
              ta.method, ta.recorded_at, ta.note, ta.recorded_by_user_id,
              ta.evidence_purged_at,
              t.name as teacher_name, t.nik, t.nip, t.nuptk, c.class_name,
              ae.evidence_id, ae.file_id, ae.file_url
       FROM teacher_attendance ta
       JOIN teachers t ON ta.teacher_id = t.teacher_id
       LEFT JOIN classes c ON ta.class_id = c.class_id
       LEFT JOIN attendance_evidences ae ON ta.attendance_id = ae.attendance_id
       WHERE ta.attendance_id = $1`,
      [attendanceId]
    );
    return res.rows[0] || null;
  }

  async update(attendanceId, { status, subject, materi, note, period, class_id, attendance_date, recorded_by_user_id, method = null } = {}) {
    await ensureStatusConstraint((q, p) => db.query(q, p));
    const res = await db.query(
      `UPDATE teacher_attendance
       SET status = COALESCE($1, status),
           subject = COALESCE($2, subject),
           materi = COALESCE($3, materi),
           note = $4,
           period = COALESCE($5, period),
           class_id = COALESCE($6, class_id),
           attendance_date = COALESCE($7, attendance_date),
           recorded_by_user_id = COALESCE($8, recorded_by_user_id),
           method = COALESCE($10, method)
       WHERE attendance_id = $9
       RETURNING *`,
      [status, subject, materi, note, period, class_id, attendance_date, recorded_by_user_id, attendanceId, method]
    );
    return res.rows[0] || null;
  }
}

module.exports = new TeacherAttendanceRepository();

