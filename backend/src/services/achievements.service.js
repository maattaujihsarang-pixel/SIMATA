const fs = require('fs');
const db = require('../config/database');
const achievementCertificateStorage = require('../storage/achievement-certificate-storage.provider');
const { BadRequestError, NotFoundError, ForbiddenError } = require('../errors');
const { generateUUID } = require('../utils/id-generator.util');
const { getTodayISODate } = require('../utils/date.util');

const ACHIEVEMENT_CATEGORIES = [
  { code: 'AKADEMIK', label: 'Akademik', tone: 'blue' },
  { code: 'KEAGAMAAN', label: 'Keagamaan & Tahfidz', tone: 'emerald' },
  { code: 'BAHASA_SENI', label: 'Bahasa & Seni', tone: 'purple' },
  { code: 'OLAHRAGA', label: 'Olahraga', tone: 'orange' },
  { code: 'ORGANISASI', label: 'Organisasi & Pramuka', tone: 'teal' },
  { code: 'RISET_TEKNOLOGI', label: 'Riset & Teknologi', tone: 'indigo' },
  { code: 'LAINNYA', label: 'Lainnya', tone: 'slate' }
];

const CATEGORY_MAP = new Map(ACHIEVEMENT_CATEGORIES.map((c) => [c.code, c]));

const ACHIEVEMENT_LEVELS = [
  { code: 'INTERNASIONAL', label: 'Internasional', order: 6, tone: 'amber' },
  { code: 'NASIONAL', label: 'Nasional', order: 5, tone: 'amber' },
  { code: 'PROVINSI', label: 'Provinsi', order: 4, tone: 'gold' },
  { code: 'KABUPATEN', label: 'Kabupaten', order: 3, tone: 'teal' },
  { code: 'KECAMATAN', label: 'Kecamatan', order: 2, tone: 'blue' },
  { code: 'MADRASAH', label: 'Madrasah', order: 1, tone: 'emerald' }
];

const LEVEL_MAP = new Map(ACHIEVEMENT_LEVELS.map((l) => [l.code, l]));

function normalizeCategory(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!CATEGORY_MAP.has(code)) {
    throw new BadRequestError(
      'Kategori prestasi tidak valid. Pilih Akademik, Keagamaan & Tahfidz, Bahasa & Seni, Olahraga, Organisasi & Pramuka, Riset & Teknologi, atau Lainnya.'
    );
  }
  return code;
}

function normalizeLevel(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!LEVEL_MAP.has(code)) {
    throw new BadRequestError(
      'Tingkat prestasi tidak valid. Pilih Madrasah, Kecamatan, Kabupaten, Provinsi, Nasional, atau Internasional.'
    );
  }
  return code;
}

function normalizeIsoDate(raw) {
  const str = String(raw || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    throw new BadRequestError('Tanggal prestasi wajib berformat YYYY-MM-DD.');
  }
  const dt = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== str) {
    throw new BadRequestError(`Tanggal prestasi '${str}' tidak valid.`);
  }
  return str;
}

function getRankOrderWeight(rankLabel) {
  const s = String(rankLabel || '').trim().toLowerCase();
  if (!s) return 10;
  if (s.includes('umum') || s.includes('terbaik 1') || s.includes('gold') || s.includes('emas')) return 100;
  if (/\b(juara\s*1|peringkat\s*1|juara\s*i)\b/i.test(s) && !/harapan|ii|iii/i.test(s)) return 90;
  if (/\b(juara\s*2|peringkat\s*2|juara\s*ii|perak|silver)\b/i.test(s) && !/harapan|iii/i.test(s)) return 80;
  if (/\b(juara\s*3|peringkat\s*3|juara\s*iii|perunggu|bronze)\b/i.test(s) && !/harapan/i.test(s)) return 70;
  if (s.includes('harapan 1') || s.includes('harapan i')) return 60;
  if (s.includes('harapan 2') || s.includes('harapan ii')) return 55;
  if (s.includes('harapan 3') || s.includes('harapan iii')) return 50;
  if (s.includes('harapan')) return 45;
  if (s.includes('finalis')) return 30;
  return 20;
}

function formatDateIso(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  return str;
}

function mapAchievementRow(r) {
  const catMeta = CATEGORY_MAP.get(r.category) || CATEGORY_MAP.get('LAINNYA');
  const lvlMeta = LEVEL_MAP.get(r.level) || LEVEL_MAP.get('MADRASAH');
  const dateStr = formatDateIso(r.achievement_date);
  return {
    achievement_id: r.achievement_id,
    academic_year_id: r.academic_year_id,
    student_id: r.student_id,
    student_name: r.student_name || '-',
    student_nis: r.student_nis || '',
    class_id: r.class_id || r.student_class_id || null,
    class_name: r.class_name || '-',
    title: r.title,
    category: r.category,
    category_label: catMeta.label,
    category_tone: catMeta.tone,
    level: r.level,
    level_label: lvlMeta.label,
    level_tone: lvlMeta.tone,
    level_order: lvlMeta.order,
    rank_label: r.rank_label || 'Juara 1',
    organizer: r.organizer || '',
    achievement_date: dateStr,
    coach_teacher_id: r.coach_teacher_id || null,
    coach_teacher_name: r.coach_teacher_name || '',
    description: r.description || '',
    has_certificate: Boolean(r.certificate_file_name),
    certificate_original_name: r.certificate_original_name || '',
    certificate_mime_type: r.certificate_mime_type || '',
    certificate_file_size: r.certificate_file_size || null,
    recorded_by_name: r.recorded_by_name || '',
    created_at: r.created_at,
    updated_at: r.updated_at
  };
}

function buildLevelSummaryText(levelCountsMap) {
  const parts = [];
  ACHIEVEMENT_LEVELS.forEach((lvl) => {
    const count = levelCountsMap.get(lvl.code) || 0;
    if (count > 0) {
      parts.push(`${count} ${lvl.label}`);
    }
  });
  return parts.join(', ');
}

class AchievementsService {
  constructor() {
    this._schemaReadyPromise = null;
  }

  async ensureSchemaReady() {
    if (this._schemaReadyPromise) return this._schemaReadyPromise;
    this._schemaReadyPromise = (async () => {
      try {
        await db.query(`
          CREATE TABLE IF NOT EXISTS student_achievements (
            achievement_id            VARCHAR(40) PRIMARY KEY,
            academic_year_id          VARCHAR(9) NOT NULL REFERENCES academic_years(academic_year_id) ON DELETE RESTRICT,
            student_id                VARCHAR(20) NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
            class_id                  VARCHAR(20) NULL REFERENCES classes(class_id) ON DELETE SET NULL,
            title                     VARCHAR(200) NOT NULL,
            category                  VARCHAR(40) NOT NULL,
            level                     VARCHAR(30) NOT NULL,
            rank_label                VARCHAR(60) NOT NULL DEFAULT 'Juara 1',
            organizer                 VARCHAR(160) NOT NULL DEFAULT '',
            achievement_date          DATE NOT NULL,
            coach_teacher_id          VARCHAR(20) NULL REFERENCES teachers(teacher_id) ON DELETE SET NULL,
            description               TEXT NOT NULL DEFAULT '',
            certificate_file_name     VARCHAR(160) NULL,
            certificate_original_name VARCHAR(200) NULL,
            certificate_mime_type     VARCHAR(60) NULL,
            certificate_file_size     INTEGER NULL,
            recorded_by_user_id       INTEGER NULL REFERENCES users(user_id) ON DELETE SET NULL,
            created_at                TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at                TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
          )
        `);
      } catch (_) {
        // Ignore in lightweight test DB mocks or if schema already exists via migration 015
      }
    })();
    return this._schemaReadyPromise;
  }

  async getParentStudentIds(parentUserId) {
    const res = await db.query(
      `SELECT student_id FROM parent_student_mappings WHERE parent_user_id = $1`,
      [parentUserId]
    );
    return (res.rows || []).map((r) => r.student_id);
  }

  async resolveAcademicYear(requestedYearId) {
    const yearsRes = await db.query(
      `SELECT academic_year_id, name, is_active
       FROM academic_years
       ORDER BY is_active DESC, academic_year_id DESC`
    );
    const allYears = yearsRes.rows || [];
    const reqClean = String(requestedYearId || '').trim();
    if (reqClean.toUpperCase() === 'ALL') {
      const active = allYears.find((y) => y.is_active) || allYears[0] || { academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027', is_active: true };
      return { allYears, selectedYearId: 'ALL', activeYear: active };
    }
    let selected = allYears.find((y) => y.academic_year_id === reqClean)
      || allYears.find((y) => y.is_active)
      || allYears[0]
      || { academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027', is_active: true };
    return { allYears, selectedYearId: selected.academic_year_id, activeYear: selected };
  }

  async getOverview(params = {}, user = null) {
    await this.ensureSchemaReady();
    const roleUpper = String(user?.role || '').toUpperCase();
    const isAdmin = roleUpper === 'ADMIN';
    const isGuru = roleUpper === 'GURU';
    const isParent = roleUpper === 'ORANG_TUA';
    const canManage = isAdmin || isGuru;

    let allowedStudentIds = null;
    if (isParent) {
      allowedStudentIds = await this.getParentStudentIds(user.user_id);
    }

    const { allYears, selectedYearId, activeYear } = await this.resolveAcademicYear(params.academic_year_id);

    // Master filter lists
    const classesRes = await db.query(
      `SELECT class_id, class_name, level
       FROM classes
       WHERE status = 'Active'
       ORDER BY level ASC, class_name ASC`
    );
    const teachersRes = await db.query(
      `SELECT teacher_id, name, position, subject
       FROM teachers
       WHERE status = 'Active'
       ORDER BY name ASC`
    );

    let studentsQuery = `
      SELECT s.student_id, s.name, s.nis, s.class_id, c.class_name
      FROM students s
      LEFT JOIN classes c ON c.class_id = s.class_id
      WHERE s.status = 'Active'
    `;
    const studentsParams = [];
    if (isParent) {
      if (!allowedStudentIds || allowedStudentIds.length === 0) {
        studentsQuery += ` AND 1 = 0`;
      } else {
        studentsParams.push(allowedStudentIds);
        studentsQuery += ` AND s.student_id = ANY($1::varchar[])`;
      }
    }
    studentsQuery += ` ORDER BY c.level ASC NULLS LAST, s.name ASC`;
    const studentsRes = await db.query(studentsQuery, studentsParams);

    // Query base achievements for selected academic year (used for KPI & leaderboard before optional search/cat/level narrowings)
    const baseWhere = [];
    const baseParams = [];
    if (selectedYearId !== 'ALL') {
      baseParams.push(selectedYearId);
      baseWhere.push(`sa.academic_year_id = $${baseParams.length}`);
    }
    if (isParent) {
      if (!allowedStudentIds || allowedStudentIds.length === 0) {
        baseWhere.push('1 = 0');
      } else {
        baseParams.push(allowedStudentIds);
        baseWhere.push(`sa.student_id = ANY($${baseParams.length}::varchar[])`);
      }
    }

    const baseSql = `
      SELECT sa.*,
             s.name AS student_name,
             s.nis AS student_nis,
             s.class_id AS student_class_id,
             COALESCE(c.class_name, cs.class_name, '-') AS class_name,
             t.name AS coach_teacher_name,
             u.full_name AS recorded_by_name
      FROM student_achievements sa
      INNER JOIN students s ON s.student_id = sa.student_id
      LEFT JOIN classes c ON c.class_id = sa.class_id
      LEFT JOIN classes cs ON cs.class_id = s.class_id
      LEFT JOIN teachers t ON t.teacher_id = sa.coach_teacher_id
      LEFT JOIN users u ON u.user_id = sa.recorded_by_user_id
      ${baseWhere.length > 0 ? 'WHERE ' + baseWhere.join(' AND ') : ''}
      ORDER BY sa.achievement_date DESC, sa.created_at DESC
    `;

    const achRes = await db.query(baseSql, baseParams);
    const allItems = (achRes.rows || []).map(mapAchievementRow);

    // Apply optional UI filters
    const filterClassId = String(params.class_id || '').trim();
    const filterStudentId = String(params.student_id || '').trim();
    const filterCoachId = String(params.coach_teacher_id || '').trim();
    const filterCategory = String(params.category || '').trim().toUpperCase();
    const filterLevel = String(params.level || '').trim().toUpperCase();
    const search = String(params.search || '').trim().toLowerCase();

    const filteredItems = allItems.filter((item) => {
      if (filterClassId && item.class_id !== filterClassId) return false;
      if (filterStudentId && item.student_id !== filterStudentId) return false;
      if (filterCoachId && item.coach_teacher_id !== filterCoachId) return false;
      if (filterCategory && item.category !== filterCategory) return false;
      if (filterLevel && item.level !== filterLevel) return false;
      if (search) {
        const hay = `${item.student_name} ${item.student_nis} ${item.class_name} ${item.title} ${item.organizer} ${item.rank_label} ${item.coach_teacher_name}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    // Compute Summary KPIs from allItems (or scoped items)
    const todayIso = getTodayISODate();
    const curMonthPrefix = todayIso.slice(0, 7);
    const distinctStudents = new Set();
    let thisMonthCount = 0;
    let highLevelCount = 0;
    const categoryCounts = {};
    const levelCounts = {};
    ACHIEVEMENT_CATEGORIES.forEach((c) => { categoryCounts[c.code] = 0; });
    ACHIEVEMENT_LEVELS.forEach((l) => { levelCounts[l.code] = 0; });

    allItems.forEach((it) => {
      distinctStudents.add(it.student_id);
      if (String(it.achievement_date || '').startsWith(curMonthPrefix)) {
        thisMonthCount++;
      }
      if (it.level === 'PROVINSI' || it.level === 'NASIONAL' || it.level === 'INTERNASIONAL') {
        highLevelCount++;
      }
      if (categoryCounts[it.category] !== undefined) categoryCounts[it.category]++;
      if (levelCounts[it.level] !== undefined) levelCounts[it.level]++;
    });

    let topCategory = null;
    ACHIEVEMENT_CATEGORIES.forEach((c) => {
      const cnt = categoryCounts[c.code] || 0;
      if (cnt > 0 && (!topCategory || cnt > topCategory.count)) {
        topCategory = { code: c.code, label: c.label, count: cnt };
      }
    });

    // Build Student Leaderboard (ranked by highest level, total count, rank weight, latest date - ZERO points)
    const stuMap = new Map();
    const classAggMap = new Map();
    const coachAggMap = new Map();

    allItems.forEach((it) => {
      if (filterClassId && it.class_id !== filterClassId) return;
      if (filterCategory && it.category !== filterCategory) return;

      let sEntry = stuMap.get(it.student_id);
      if (!sEntry) {
        sEntry = {
          student_id: it.student_id,
          student_name: it.student_name,
          student_nis: it.student_nis,
          class_id: it.class_id,
          class_name: it.class_name,
          total_achievements: 0,
          highest_level: it.level,
          highest_level_label: it.level_label,
          highest_level_order: it.level_order,
          best_rank_weight: getRankOrderWeight(it.rank_label),
          latest_date: it.achievement_date,
          level_counts: new Map(),
          recent_titles: []
        };
        stuMap.set(it.student_id, sEntry);
      }
      sEntry.total_achievements++;
      sEntry.level_counts.set(it.level, (sEntry.level_counts.get(it.level) || 0) + 1);
      if (it.level_order > sEntry.highest_level_order) {
        sEntry.highest_level = it.level;
        sEntry.highest_level_label = it.level_label;
        sEntry.highest_level_order = it.level_order;
      }
      const rw = getRankOrderWeight(it.rank_label);
      if (rw > sEntry.best_rank_weight) sEntry.best_rank_weight = rw;
      if (it.achievement_date > sEntry.latest_date) sEntry.latest_date = it.achievement_date;
      if (sEntry.recent_titles.length < 3) {
        sEntry.recent_titles.push(`${it.rank_label} ${it.title}`.trim());
      }

      // Class aggregation
      if (it.class_id) {
        let cEntry = classAggMap.get(it.class_id);
        if (!cEntry) {
          cEntry = {
            class_id: it.class_id,
            class_name: it.class_name,
            total_achievements: 0,
            students_set: new Set(),
            high_level_count: 0
          };
          classAggMap.set(it.class_id, cEntry);
        }
        cEntry.total_achievements++;
        cEntry.students_set.add(it.student_id);
        if (it.level_order >= 4) cEntry.high_level_count++;
      }

      // Coach aggregation
      if (it.coach_teacher_id) {
        let tEntry = coachAggMap.get(it.coach_teacher_id);
        if (!tEntry) {
          tEntry = {
            coach_teacher_id: it.coach_teacher_id,
            coach_teacher_name: it.coach_teacher_name || 'Guru Pembimbing',
            total_guided: 0,
            highest_level_order: it.level_order,
            highest_level_label: it.level_label
          };
          coachAggMap.set(it.coach_teacher_id, tEntry);
        }
        tEntry.total_guided++;
        if (it.level_order > tEntry.highest_level_order) {
          tEntry.highest_level_order = it.level_order;
          tEntry.highest_level_label = it.level_label;
        }
      }
    });

    const leaderboard = Array.from(stuMap.values())
      .sort((a, b) => {
        if (b.highest_level_order !== a.highest_level_order) return b.highest_level_order - a.highest_level_order;
        if (b.total_achievements !== a.total_achievements) return b.total_achievements - a.total_achievements;
        if (b.best_rank_weight !== a.best_rank_weight) return b.best_rank_weight - a.best_rank_weight;
        return String(b.latest_date || '').localeCompare(String(a.latest_date || ''));
      })
      .map((entry, idx) => ({
        rank: idx + 1,
        student_id: entry.student_id,
        student_name: entry.student_name,
        student_nis: entry.student_nis,
        class_id: entry.class_id,
        class_name: entry.class_name,
        total_achievements: entry.total_achievements,
        highest_level: entry.highest_level,
        highest_level_label: entry.highest_level_label,
        level_summary: buildLevelSummaryText(entry.level_counts),
        latest_date: entry.latest_date,
        recent_titles: entry.recent_titles
      }));

    const classLeaderboard = Array.from(classAggMap.values())
      .map((c) => ({
        class_id: c.class_id,
        class_name: c.class_name,
        total_achievements: c.total_achievements,
        distinct_students: c.students_set.size,
        high_level_count: c.high_level_count
      }))
      .sort((a, b) => b.total_achievements - a.total_achievements || b.high_level_count - a.high_level_count);

    const coachLeaderboard = Array.from(coachAggMap.values())
      .sort((a, b) => b.total_guided - a.total_guided || b.highest_level_order - a.highest_level_order);

    return {
      academic_years: allYears,
      selected_academic_year_id: selectedYearId,
      active_academic_year: activeYear,
      categories: ACHIEVEMENT_CATEGORIES,
      levels: ACHIEVEMENT_LEVELS,
      classes: classesRes.rows || [],
      students: studentsRes.rows || [],
      teachers: teachersRes.rows || [],
      items: filteredItems,
      summary: {
        total_achievements: allItems.length,
        this_month_count: thisMonthCount,
        distinct_students: distinctStudents.size,
        high_level_count: highLevelCount,
        top_category: topCategory,
        category_counts: categoryCounts,
        level_counts: levelCounts
      },
      leaderboard,
      class_leaderboard: classLeaderboard,
      coach_leaderboard: coachLeaderboard,
      viewer: {
        role: roleUpper || 'GURU',
        is_admin: isAdmin,
        is_guru: isGuru,
        is_parent: isParent,
        can_manage: canManage
      }
    };
  }

  async getStudentAchievements(studentId, params = {}, user = null) {
    await this.ensureSchemaReady();
    if (!studentId) throw new BadRequestError('ID Siswa wajib diisi.');

    const roleUpper = String(user?.role || '').toUpperCase();
    if (roleUpper === 'ORANG_TUA') {
      const allowed = await this.getParentStudentIds(user.user_id);
      if (!allowed.includes(studentId)) {
        throw new ForbiddenError('Akses ditolak. Anda hanya dapat melihat prestasi putra/putri Anda sendiri.');
      }
    }

    const stRes = await db.query(
      `SELECT s.student_id, s.name, s.nis, s.class_id, c.class_name
       FROM students s
       LEFT JOIN classes c ON c.class_id = s.class_id
       WHERE s.student_id = $1`,
      [studentId]
    );
    const student = stRes.rows[0];
    if (!student) throw new NotFoundError('Data siswa tidak ditemukan.');

    const where = ['sa.student_id = $1'];
    const queryParams = [studentId];
    const yearFilter = String(params.academic_year_id || '').trim();
    if (yearFilter && yearFilter.toUpperCase() !== 'ALL') {
      queryParams.push(yearFilter);
      where.push(`sa.academic_year_id = $${queryParams.length}`);
    }

    const achRes = await db.query(
      `SELECT sa.*,
              s.name AS student_name,
              s.nis AS student_nis,
              s.class_id AS student_class_id,
              COALESCE(c.class_name, cs.class_name, '-') AS class_name,
              t.name AS coach_teacher_name,
              u.full_name AS recorded_by_name
       FROM student_achievements sa
       INNER JOIN students s ON s.student_id = sa.student_id
       LEFT JOIN classes c ON c.class_id = sa.class_id
       LEFT JOIN classes cs ON cs.class_id = s.class_id
       LEFT JOIN teachers t ON t.teacher_id = sa.coach_teacher_id
       LEFT JOIN users u ON u.user_id = sa.recorded_by_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY sa.achievement_date DESC, sa.created_at DESC`,
      queryParams
    );

    const items = (achRes.rows || []).map(mapAchievementRow);
    let highestOrder = 0;
    let highestLevel = null;
    let highestLevelLabel = null;
    items.forEach((it) => {
      if (it.level_order > highestOrder) {
        highestOrder = it.level_order;
        highestLevel = it.level;
        highestLevelLabel = it.level_label;
      }
    });

    return {
      student,
      items,
      total_achievements: items.length,
      highest_level: highestLevel,
      highest_level_label: highestLevelLabel
    };
  }

  async createAchievement(payload = {}, file = null, user = null) {
    await this.ensureSchemaReady();
    if (!payload || typeof payload !== 'object') {
      throw new BadRequestError('Payload data prestasi tidak valid.');
    }

    const studentId = String(payload.student_id || '').trim();
    if (!studentId) throw new BadRequestError('Siswa wajib dipilih.');

    const title = String(payload.title || '').trim();
    if (!title) throw new BadRequestError('Judul prestasi / nama lomba wajib diisi.');
    if (title.length > 200) throw new BadRequestError('Judul prestasi maksimal 200 karakter.');

    const category = normalizeCategory(payload.category);
    const level = normalizeLevel(payload.level);
    const rankLabel = String(payload.rank_label || 'Juara 1').trim().slice(0, 60) || 'Juara 1';
    const organizer = String(payload.organizer || '').trim().slice(0, 160);
    const achievementDate = normalizeIsoDate(payload.achievement_date || getTodayISODate());
    const description = String(payload.description || '').trim().slice(0, 2000);
    const coachTeacherId = String(payload.coach_teacher_id || '').trim() || null;

    const stRes = await db.query(
      `SELECT student_id, class_id, name FROM students WHERE student_id = $1`,
      [studentId]
    );
    const student = stRes.rows[0];
    if (!student) throw new NotFoundError('Siswa tidak ditemukan.');

    if (coachTeacherId) {
      const tRes = await db.query(`SELECT teacher_id FROM teachers WHERE teacher_id = $1`, [coachTeacherId]);
      if (!tRes.rows[0]) throw new BadRequestError('Guru pembimbing tidak ditemukan.');
    }

    const { selectedYearId } = await this.resolveAcademicYear(payload.academic_year_id);
    const yearId = selectedYearId === 'ALL'
      ? (await this.resolveAcademicYear('')).selectedYearId
      : selectedYearId;
    const classId = String(payload.class_id || student.class_id || '').trim() || null;

    let certMeta = null;
    if (file && file.buffer) {
      certMeta = await achievementCertificateStorage.saveCertificate({
        buffer: file.buffer,
        originalName: file.originalname || 'sertifikat.jpg'
      });
    }

    const achievementId = `ACH-${generateUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;

    try {
      await db.query(
        `INSERT INTO student_achievements (
          achievement_id, academic_year_id, student_id, class_id,
          title, category, level, rank_label, organizer, achievement_date,
          coach_teacher_id, description,
          certificate_file_name, certificate_original_name, certificate_mime_type, certificate_file_size,
          recorded_by_user_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
        [
          achievementId,
          yearId,
          studentId,
          classId,
          title,
          category,
          level,
          rankLabel,
          organizer,
          achievementDate,
          coachTeacherId,
          description,
          certMeta ? certMeta.fileName : null,
          certMeta ? certMeta.originalName : null,
          certMeta ? certMeta.mimeType : null,
          certMeta ? certMeta.fileSize : null,
          user?.user_id || null
        ]
      );
    } catch (err) {
      if (certMeta?.fileName) {
        await achievementCertificateStorage.deleteCertificate(certMeta.fileName);
      }
      throw err;
    }

    const createdRes = await db.query(
      `SELECT sa.*,
              s.name AS student_name,
              s.nis AS student_nis,
              s.class_id AS student_class_id,
              COALESCE(c.class_name, cs.class_name, '-') AS class_name,
              t.name AS coach_teacher_name,
              u.full_name AS recorded_by_name
       FROM student_achievements sa
       INNER JOIN students s ON s.student_id = sa.student_id
       LEFT JOIN classes c ON c.class_id = sa.class_id
       LEFT JOIN classes cs ON cs.class_id = s.class_id
       LEFT JOIN teachers t ON t.teacher_id = sa.coach_teacher_id
       LEFT JOIN users u ON u.user_id = sa.recorded_by_user_id
       WHERE sa.achievement_id = $1`,
      [achievementId]
    );
    return mapAchievementRow(createdRes.rows[0]);
  }

  async updateAchievement(achievementId, payload = {}, file = null, user = null) {
    await this.ensureSchemaReady();
    if (!achievementId) throw new BadRequestError('ID Prestasi wajib diisi.');

    const curRes = await db.query(
      `SELECT * FROM student_achievements WHERE achievement_id = $1`,
      [achievementId]
    );
    const current = curRes.rows[0];
    if (!current) throw new NotFoundError('Data prestasi tidak ditemukan.');

    const studentId = payload.student_id !== undefined
      ? String(payload.student_id || '').trim()
      : current.student_id;
    const stRes = await db.query(`SELECT student_id, class_id FROM students WHERE student_id = $1`, [studentId]);
    const student = stRes.rows[0];
    if (!student) throw new NotFoundError('Siswa tidak ditemukan.');

    const title = payload.title !== undefined ? String(payload.title || '').trim() : current.title;
    if (!title) throw new BadRequestError('Judul prestasi wajib diisi.');
    if (title.length > 200) throw new BadRequestError('Judul prestasi maksimal 200 karakter.');

    const category = payload.category !== undefined ? normalizeCategory(payload.category) : current.category;
    const level = payload.level !== undefined ? normalizeLevel(payload.level) : current.level;
    const rankLabel = payload.rank_label !== undefined
      ? (String(payload.rank_label || '').trim().slice(0, 60) || 'Juara 1')
      : current.rank_label;
    const organizer = payload.organizer !== undefined
      ? String(payload.organizer || '').trim().slice(0, 160)
      : current.organizer;
    const achievementDate = payload.achievement_date !== undefined
      ? normalizeIsoDate(payload.achievement_date)
      : formatDateIso(current.achievement_date);
    const description = payload.description !== undefined
      ? String(payload.description || '').trim().slice(0, 2000)
      : current.description;

    const coachTeacherId = payload.coach_teacher_id !== undefined
      ? (String(payload.coach_teacher_id || '').trim() || null)
      : current.coach_teacher_id;
    if (coachTeacherId) {
      const tRes = await db.query(`SELECT teacher_id FROM teachers WHERE teacher_id = $1`, [coachTeacherId]);
      if (!tRes.rows[0]) throw new BadRequestError('Guru pembimbing tidak ditemukan.');
    }

    const yearId = payload.academic_year_id !== undefined && String(payload.academic_year_id).toUpperCase() !== 'ALL'
      ? (await this.resolveAcademicYear(payload.academic_year_id)).selectedYearId
      : current.academic_year_id;
    const classId = studentId !== current.student_id
      ? (student.class_id || null)
      : (payload.class_id !== undefined ? (String(payload.class_id || '').trim() || null) : current.class_id);

    const removeCert = payload.remove_certificate === true || payload.remove_certificate === 'true' || payload.remove_certificate === '1';

    let newCertMeta = null;
    if (file && file.buffer) {
      newCertMeta = await achievementCertificateStorage.saveCertificate({
        buffer: file.buffer,
        originalName: file.originalname || 'sertifikat.jpg'
      });
    }

    const nextFileName = newCertMeta ? newCertMeta.fileName : (removeCert ? null : current.certificate_file_name);
    const nextOriginalName = newCertMeta ? newCertMeta.originalName : (removeCert ? null : current.certificate_original_name);
    const nextMimeType = newCertMeta ? newCertMeta.mimeType : (removeCert ? null : current.certificate_mime_type);
    const nextFileSize = newCertMeta ? newCertMeta.fileSize : (removeCert ? null : current.certificate_file_size);

    try {
      await db.query(
        `UPDATE student_achievements
         SET academic_year_id = $2,
             student_id = $3,
             class_id = $4,
             title = $5,
             category = $6,
             level = $7,
             rank_label = $8,
             organizer = $9,
             achievement_date = $10,
             coach_teacher_id = $11,
             description = $12,
             certificate_file_name = $13,
             certificate_original_name = $14,
             certificate_mime_type = $15,
             certificate_file_size = $16,
             recorded_by_user_id = COALESCE($17, recorded_by_user_id),
             updated_at = CURRENT_TIMESTAMP
         WHERE achievement_id = $1`,
        [
          achievementId,
          yearId,
          studentId,
          classId,
          title,
          category,
          level,
          rankLabel,
          organizer,
          achievementDate,
          coachTeacherId,
          description,
          nextFileName,
          nextOriginalName,
          nextMimeType,
          nextFileSize,
          user?.user_id || null
        ]
      );
    } catch (err) {
      if (newCertMeta?.fileName) {
        await achievementCertificateStorage.deleteCertificate(newCertMeta.fileName);
      }
      throw err;
    }

    if ((newCertMeta || removeCert) && current.certificate_file_name && current.certificate_file_name !== nextFileName) {
      await achievementCertificateStorage.deleteCertificate(current.certificate_file_name);
    }

    const updatedRes = await db.query(
      `SELECT sa.*,
              s.name AS student_name,
              s.nis AS student_nis,
              s.class_id AS student_class_id,
              COALESCE(c.class_name, cs.class_name, '-') AS class_name,
              t.name AS coach_teacher_name,
              u.full_name AS recorded_by_name
       FROM student_achievements sa
       INNER JOIN students s ON s.student_id = sa.student_id
       LEFT JOIN classes c ON c.class_id = sa.class_id
       LEFT JOIN classes cs ON cs.class_id = s.class_id
       LEFT JOIN teachers t ON t.teacher_id = sa.coach_teacher_id
       LEFT JOIN users u ON u.user_id = sa.recorded_by_user_id
       WHERE sa.achievement_id = $1`,
      [achievementId]
    );
    return mapAchievementRow(updatedRes.rows[0]);
  }

  async deleteAchievement(achievementId) {
    await this.ensureSchemaReady();
    if (!achievementId) throw new BadRequestError('ID Prestasi wajib diisi.');

    const res = await db.query(
      `DELETE FROM student_achievements
       WHERE achievement_id = $1
       RETURNING achievement_id, certificate_file_name`,
      [achievementId]
    );
    const deleted = res.rows[0];
    if (!deleted) throw new NotFoundError('Data prestasi tidak ditemukan.');

    if (deleted.certificate_file_name) {
      await achievementCertificateStorage.deleteCertificate(deleted.certificate_file_name);
    }

    return { achievement_id: deleted.achievement_id };
  }

  async getCertificateFile(achievementId, user = null) {
    await this.ensureSchemaReady();
    if (!achievementId) throw new BadRequestError('ID Prestasi wajib diisi.');

    const res = await db.query(
      `SELECT achievement_id, student_id, certificate_file_name, certificate_original_name, certificate_mime_type
       FROM student_achievements
       WHERE achievement_id = $1`,
      [achievementId]
    );
    const row = res.rows[0];
    if (!row) throw new NotFoundError('Data prestasi tidak ditemukan.');

    const roleUpper = String(user?.role || '').toUpperCase();
    if (roleUpper === 'ORANG_TUA') {
      const allowed = await this.getParentStudentIds(user.user_id);
      if (!allowed.includes(row.student_id)) {
        throw new ForbiddenError('Akses ditolak. Anda hanya dapat melihat sertifikat putra/putri Anda sendiri.');
      }
    }

    if (!row.certificate_file_name) {
      throw new NotFoundError('Sertifikat / piagam belum diunggah untuk prestasi ini.');
    }

    const filePath = achievementCertificateStorage.getCertificatePath(row.certificate_file_name);
    if (!filePath || !fs.existsSync(filePath)) {
      throw new NotFoundError('Berkas sertifikat tidak ditemukan di media storage.');
    }

    return {
      filePath,
      mimeType: row.certificate_mime_type || 'application/octet-stream',
      originalName: row.certificate_original_name || row.certificate_file_name
    };
  }
}

module.exports = new AchievementsService();
module.exports.ACHIEVEMENT_CATEGORIES = ACHIEVEMENT_CATEGORIES;
module.exports.ACHIEVEMENT_LEVELS = ACHIEVEMENT_LEVELS;
