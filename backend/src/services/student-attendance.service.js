const studentAttendanceRepository = require('../repositories/student-attendance.repository');
const studentRepository = require('../repositories/student.repository');
const classRepository = require('../repositories/class.repository');
const academicYearRepository = require('../repositories/academic-year.repository');
const calendarService = require('./calendar.service');
const attendanceArchiveService = require('./attendance-archive.service');
const db = require('../config/database');
const { withTransaction } = db;
const { generateUUID } = require('../utils/id-generator.util');
const { getTodayISODate, getCurrentISOTime } = require('../utils/date.util');
const { BadRequestError, NotFoundError, ConflictError, ForbiddenError } = require('../errors');

const VALID_STATUSES = ['Hadir', 'Izin', 'Sakit', 'Alpa'];

function formatPeriodText(p) {
  return Number(p) === 0 ? 'Kegiatan Harian (1×)' : `Jam ke-${p}`;
}

function generateStudentAttendanceId(attendanceDate, period) {
  const dateCompact = attendanceDate.replace(/-/g, '');
  const timeCompact = getCurrentISOTime().replace(/:/g, '');
  const shortHash = generateUUID().substring(0, 8);
  return `ATT-STD-${dateCompact}-${timeCompact}-P${period}-${shortHash}`;
}

class StudentAttendanceService {
  async assertCalendarAndModeCompatibility(targetDate, periods, studentIds, client = null, { excludeAttendance = null } = {}) {
    const cleanDate = String(targetDate || '').trim().slice(0, 10);
    const cleanPeriods = Array.isArray(periods)
      ? [...new Set(periods.map((p) => parseInt(p, 10)).filter((p) => !isNaN(p) && p >= 0 && p <= 10))]
      : [];
    const cleanIds = [...new Set((Array.isArray(studentIds) ? studentIds : [studentIds]).map((s) => String(s || '').trim()).filter(Boolean))];
    const isDailyReq = cleanPeriods.includes(0);
    const isKbmReq = cleanPeriods.some((p) => p >= 1);

    let dayPolicy = null;
    try {
      dayPolicy = await calendarService.getDayPolicy(cleanDate);
    } catch (_) {
      dayPolicy = null;
    }

    if (dayPolicy) {
      if (dayPolicy.attendance_mode === 'HOLIDAY' && dayPolicy.event) {
        throw new ConflictError(
          `Tanggal ${cleanDate} tercatat sebagai Hari Libur (${dayPolicy.holiday_title || 'Libur'}) di Kalender Akademik. Presensi siswa dinonaktifkan.`,
          'CALENDAR_HOLIDAY_BLOCKED',
          { date: cleanDate, holiday_title: dayPolicy.holiday_title }
        );
      }
      if (dayPolicy.attendance_mode === 'DAILY_ONCE') {
        if (dayPolicy.attendance_target === 'TEACHERS_ONLY') {
          throw new ConflictError(
            `Agenda "${dayPolicy.holiday_title || 'Kegiatan'}" pada ${cleanDate} ditandai Khusus Guru. Presensi siswa tidak diperlukan.`,
            'CALENDAR_TEACHERS_ONLY_DAY',
            { date: cleanDate, holiday_title: dayPolicy.holiday_title }
          );
        }
        if (isKbmReq) {
          throw new ConflictError(
            `Tanggal ${cleanDate} berstatus Mode Kegiatan Harian 1× ("${dayPolicy.holiday_title || 'Kegiatan'}"). Presensi Jam ke-1 s.d. 10 diblokir; gunakan Scan QR Kelas Mode Kegiatan (1×) atau muat ulang halaman.`,
            'CALENDAR_DAILY_ONCE_MODE_REQUIRED',
            { date: cleanDate, holiday_title: dayPolicy.holiday_title }
          );
        }
      }
      if (dayPolicy.attendance_mode === 'KBM_NORMAL' && isDailyReq) {
        throw new ConflictError(
          `Tanggal ${cleanDate} adalah hari KBM Normal (bukan Mode Kegiatan 1× di Kalender Akademik). Gunakan presensi Jam ke-1 s.d. 10 atau aktifkan Mode Kegiatan 1× di Kalender terlebih dahulu.`,
          'CALENDAR_KBM_NORMAL_MODE_REQUIRED',
          { date: cleanDate }
        );
      }
    }

    if (cleanIds.length > 0 && (isDailyReq || isKbmReq)) {
      const oppositePeriods = isDailyReq ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [0];
      const rawOpposite = await studentAttendanceRepository.findExistingDuplicates(
        cleanIds,
        cleanDate,
        oppositePeriods,
        client
      );
      const exStudentId = excludeAttendance ? String(excludeAttendance.student_id || '').trim() : '';
      const exDate = excludeAttendance ? String(excludeAttendance.attendance_date || '').trim().slice(0, 10) : '';
      const exPeriod = excludeAttendance && excludeAttendance.period !== undefined && excludeAttendance.period !== null
        ? Number(excludeAttendance.period)
        : null;

      const oppositeRows = (rawOpposite || []).filter((r) => {
        if (!excludeAttendance) return true;
        return !(
          String(r.student_id || '').trim() === exStudentId &&
          String(r.attendance_date || '').trim().slice(0, 10) === exDate &&
          Number(r.period) === exPeriod
        );
      });

      if (oppositeRows.length > 0) {
        const sampleNames = [...new Set(oppositeRows.map((d) => d.student_name || d.student_id))].slice(0, 5).join(', ');
        throw new ConflictError(
          `Bentrok mode presensi pada ${cleanDate}: ${sampleNames} sudah memiliki data ${isDailyReq ? 'KBM (Jam 1–10)' : 'Kegiatan Harian (1×)'}. Tidak boleh mencampur KBM dan Kegiatan 1× pada tanggal yang sama.`,
          'MIXED_ATTENDANCE_MODE_CONFLICT',
          { conflicting_count: oppositeRows.length }
        );
      }
    }
  }

  async recordSingleAttendance(data, recordedByUserId) {
    const { student_id, attendance_date, period, status, method, note } = data;

    if (!student_id || !attendance_date || period === undefined || !status) {
      throw new BadRequestError('student_id, attendance_date, period, dan status wajib diisi');
    }

    if (!VALID_STATUSES.includes(status)) {
      throw new BadRequestError(`Status tidak valid. Nilai yang diperbolehkan: ${VALID_STATUSES.join(', ')}`);
    }

    const periodNum = parseInt(period, 10);
    if (isNaN(periodNum) || periodNum < 0 || periodNum > 10) {
      throw new BadRequestError('Period harus berupa angka 0 (Harian Kegiatan 1×) atau 1 sampai 10');
    }

    const student = await studentRepository.findById(student_id);
    if (!student) {
      throw new NotFoundError(`Siswa dengan ID '${student_id}' tidak ditemukan`);
    }

    const activeYear = await academicYearRepository.getActiveYear();
    if (!activeYear) {
      throw new BadRequestError('Tahun ajaran aktif belum dikonfigurasi');
    }
    await attendanceArchiveService.assertYearNotArchived(activeYear.academic_year_id);

    await this.assertCalendarAndModeCompatibility(attendance_date, [periodNum], [student_id], null);

    // DUPLICATE CHECK: Disallow silent overwrite, enforce 409 Conflict
    const existing = await studentAttendanceRepository.findByBusinessKey(student_id, attendance_date, periodNum);
    if (existing) {
      throw new ConflictError(
        `Presensi siswa '${student.name}' pada tanggal ${attendance_date} untuk ${formatPeriodText(periodNum)} sudah tercatat. Tidak ada perubahan yang disimpan.`,
        'DUPLICATE_STUDENT_ATTENDANCE',
        { duplicate_periods: [periodNum], student_id, student_name: student.name }
      );
    }

    const attendanceId = generateStudentAttendanceId(attendance_date, periodNum);

    return studentAttendanceRepository.insertSingle({
      attendance_id: attendanceId,
      student_id,
      class_id: student.class_id,
      academic_year_id: activeYear.academic_year_id,
      attendance_date,
      period: periodNum,
      status,
      method: method || 'Manual',
      note: note || null,
      recorded_by_user_id: recordedByUserId
    });
  }

  async recordBatchAttendance(payload, recordedByUserId, operatorRole = 'ADMIN') {
    const { class_id, attendance_date, periods, attendances, method } = payload;

    if (!class_id || !attendance_date || !Array.isArray(periods) || periods.length === 0 || !Array.isArray(attendances)) {
      throw new BadRequestError('class_id, attendance_date, periods (array), dan attendances (array) wajib diisi');
    }

    const cleanDate = String(attendance_date).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      throw new BadRequestError('Format attendance_date harus YYYY-MM-DD');
    }
    const todayIso = getTodayISODate();
    if (cleanDate > todayIso) {
      throw new BadRequestError('Tidak dapat mencatat presensi batch untuk tanggal di masa depan');
    }
    if (cleanDate < todayIso && String(operatorRole || 'ADMIN').toUpperCase() !== 'ADMIN') {
      throw new ForbiddenError('Hanya Admin / Operator yang dapat mencatat presensi batch susulan (tanggal lampau)');
    }

    const cls = await classRepository.findById(class_id);
    if (!cls) {
      throw new NotFoundError(`Kelas dengan ID '${class_id}' tidak ditemukan`);
    }

    const activeYear = await academicYearRepository.getActiveYear();
    if (!activeYear) {
      throw new BadRequestError('Tahun ajaran aktif belum dikonfigurasi');
    }
    await attendanceArchiveService.assertYearNotArchived(activeYear.academic_year_id);

    const parsedPeriods = [...new Set(periods.map(p => {
      const num = parseInt(p, 10);
      if (isNaN(num) || num < 0 || num > 10) {
        throw new BadRequestError(`Period '${p}' tidak valid. Harus angka 0 (Harian) atau 1-10.`);
      }
      return num;
    }))];

    if (parsedPeriods.includes(0) && parsedPeriods.length > 1) {
      throw new BadRequestError('Mode presensi Harian Kegiatan (period 0) tidak dapat digabung dengan Jam Pelajaran (1-10).');
    }

    const isDailyMode = parsedPeriods.length === 1 && parsedPeriods[0] === 0;
    const allowUpsertDaily = isDailyMode && Boolean(payload.allow_upsert_daily || payload.daily_mode);

    const uniqueAttendancesMap = new Map();
    for (const item of attendances) {
      if (!item || !item.student_id) continue;
      const sid = String(item.student_id).trim();
      if (!sid) continue;
      uniqueAttendancesMap.set(sid, { ...item, student_id: sid });
    }
    const uniqueAttendances = Array.from(uniqueAttendancesMap.values());
    const studentIds = uniqueAttendances.map(a => a.student_id);

    // Atomic All-or-Nothing Transaction
    return withTransaction(async (client) => {
      await this.assertCalendarAndModeCompatibility(attendance_date, parsedPeriods, studentIds, client);

      if (!allowUpsertDaily) {
        // 1. Atomic pre-check duplicate across all requested students and periods
        const duplicates = await studentAttendanceRepository.findExistingDuplicates(
          studentIds,
          attendance_date,
          parsedPeriods,
          client
        );

        if (duplicates.length > 0) {
          const dupDescriptions = duplicates.map(d => `${d.student_name} (${formatPeriodText(d.period)})`).join(', ');
          throw new ConflictError(
            `Presensi siswa sudah tercatat untuk: ${dupDescriptions}. Tidak ada perubahan yang disimpan.`,
            'DUPLICATE_STUDENT_ATTENDANCE',
            { duplicates }
          );
        }
      }

      // 2. Insert or upsert (in daily QR Kelas mode) records atomically
      const inserted = [];
      for (const item of uniqueAttendances) {
        if (!VALID_STATUSES.includes(item.status)) {
          throw new BadRequestError(`Status '${item.status}' untuk siswa ${item.student_id} tidak valid.`);
        }

        for (const periodNum of parsedPeriods) {
          const attendanceId = generateStudentAttendanceId(attendance_date, periodNum);
          const recPayload = {
            attendance_id: attendanceId,
            student_id: item.student_id,
            class_id,
            academic_year_id: activeYear.academic_year_id,
            attendance_date,
            period: periodNum,
            status: item.status,
            method: method || (isDailyMode ? 'QR_KELAS_HARIAN' : 'QR_BATCH'),
            note: item.note || null,
            recorded_by_user_id: recordedByUserId
          };
          const record = allowUpsertDaily
            ? await studentAttendanceRepository.upsertSingle(recPayload, client)
            : await studentAttendanceRepository.insertSingle(recPayload, client);
          inserted.push(record);
        }
      }

      return {
        total_inserted: inserted.length,
        is_daily_mode: isDailyMode,
        class_id,
        attendance_date,
        periods: parsedPeriods,
        records: inserted
      };
    });
  }

  async recordQrAttendance(payload, recordedByUserId) {
    const { qr_code_id, period, periods, status = 'Hadir', note } = payload;

    const hasPeriodsArray = Array.isArray(periods) && periods.length > 0;
    if (!qr_code_id || (!hasPeriodsArray && period === undefined)) {
      throw new BadRequestError('qr_code_id dan period wajib diisi');
    }

    if (!VALID_STATUSES.includes(status)) {
      throw new BadRequestError(`Status tidak valid. Nilai yang diperbolehkan: ${VALID_STATUSES.join(', ')}`);
    }

    const rawPeriods = hasPeriodsArray ? periods : [period];
    const cleanPeriods = [...new Set(rawPeriods.map(p => parseInt(p, 10)))];
    if (cleanPeriods.length === 0 || cleanPeriods.some(p => isNaN(p) || p < 0 || p > 10)) {
      throw new BadRequestError('Period harus berupa angka 0 (Harian) atau 1 sampai 10');
    }
    if (cleanPeriods.includes(0) && cleanPeriods.length > 1) {
      throw new BadRequestError('Mode presensi Harian (period 0) tidak dapat digabung dengan Jam 1-10');
    }
    cleanPeriods.sort((a, b) => a - b);

    const student = await studentRepository.findByQrCodeId(qr_code_id);
    if (!student) {
      throw new NotFoundError(`Siswa dengan QR Code '${qr_code_id}' tidak ditemukan`);
    }

    const activeYear = await academicYearRepository.getActiveYear();
    if (!activeYear) {
      throw new BadRequestError('Tahun ajaran aktif belum dikonfigurasi');
    }
    await attendanceArchiveService.assertYearNotArchived(activeYear.academic_year_id);

    const today = getTodayISODate();

    const inserted = await withTransaction(async (client) => {
      await this.assertCalendarAndModeCompatibility(today, cleanPeriods, [student.student_id], client);

      const duplicates = await studentAttendanceRepository.findExistingDuplicates(
        [student.student_id],
        today,
        cleanPeriods,
        client
      );

      if (duplicates.length > 0) {
        const dupPeriods = duplicates.map(d => formatPeriodText(d.period)).join(', ');
        throw new ConflictError(
          `Presensi siswa '${student.name}' pada tanggal ${today} untuk ${dupPeriods} sudah tercatat. Tidak ada perubahan yang disimpan.`,
          'DUPLICATE_STUDENT_ATTENDANCE',
          {
            duplicate_periods: duplicates.map(d => d.period),
            student_id: student.student_id,
            student_name: student.name
          }
        );
      }

      const records = [];
      for (const pNum of cleanPeriods) {
        const attendanceId = generateStudentAttendanceId(today, pNum);
        const rec = await studentAttendanceRepository.insertSingle({
          attendance_id: attendanceId,
          student_id: student.student_id,
          class_id: student.class_id,
          academic_year_id: activeYear.academic_year_id,
          attendance_date: today,
          period: pNum,
          status,
          method: 'QR',
          note: note || null,
          recorded_by_user_id: recordedByUserId
        }, client);
        records.push(rec);
      }
      return records;
    });

    if (hasPeriodsArray) {
      return {
        total_inserted: inserted.length,
        periods: cleanPeriods,
        records: inserted,
        attendance: inserted[0]
      };
    }

    return inserted[0];
  }

  async getAttendanceList(filters) {
    return studentAttendanceRepository.findByFilters(filters);
  }

  async getPaginatedAttendanceList(filters) {
    return studentAttendanceRepository.findPaginated(filters);
  }

  async getAttendanceById(attendanceId) {
    const att = await studentAttendanceRepository.findById(attendanceId);
    if (!att) {
      throw new NotFoundError(`Presensi siswa dengan ID '${attendanceId}' tidak ditemukan`);
    }
    return att;
  }

  async updateAttendance(attendanceId, data, updatedByUserId) {
    const { status, note, period, attendance_date } = data;

    const existing = await studentAttendanceRepository.findById(attendanceId);
    if (!existing) {
      throw new NotFoundError(`Presensi siswa dengan ID '${attendanceId}' tidak ditemukan`);
    }
    await attendanceArchiveService.assertYearNotArchived(existing.academic_year_id);

    if (status && !VALID_STATUSES.includes(status)) {
      throw new BadRequestError(`Status tidak valid. Nilai yang diperbolehkan: ${VALID_STATUSES.join(', ')}`);
    }

    let parsedPeriod = existing.period;
    if (period !== undefined && period !== null && period !== '') {
      parsedPeriod = parseInt(period, 10);
      if (isNaN(parsedPeriod) || parsedPeriod < 0 || parsedPeriod > 10) {
        throw new BadRequestError('Period harus berupa angka 0 (Kegiatan 1×) atau 1 sampai 10');
      }
    }

    const targetDate = attendance_date || existing.attendance_date;

    // Check calendar & mode compatibility + conflict if period or date changed
    if (Number(parsedPeriod) !== Number(existing.period) || String(targetDate).slice(0, 10) !== String(existing.attendance_date).slice(0, 10)) {
      await this.assertCalendarAndModeCompatibility(targetDate, [parsedPeriod], [existing.student_id], null, { excludeAttendance: existing });

      const duplicate = await studentAttendanceRepository.findByBusinessKey(
        existing.student_id,
        targetDate,
        parsedPeriod
      );
      if (duplicate && duplicate.attendance_id !== attendanceId) {
        throw new ConflictError(
          `Presensi siswa '${existing.student_name}' pada tanggal ${targetDate} untuk ${formatPeriodText(parsedPeriod)} sudah tercatat.`,
          'DUPLICATE_STUDENT_ATTENDANCE'
        );
      }
    }

    return studentAttendanceRepository.update(attendanceId, {
      status: status || existing.status,
      note: note !== undefined ? (note ? String(note).trim() : null) : existing.note,
      period: parsedPeriod,
      attendance_date: targetDate,
      recorded_by_user_id: updatedByUserId
    });
  }

  async getDailyProgress(date = null) {
    const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(String(date).trim())
      ? String(date).trim()
      : getTodayISODate();

    const policy = await calendarService.getDayPolicy(targetDate);
    const isDailyOnce = policy.attendance_mode === 'DAILY_ONCE';

    const [classesRes, studentsRes, studentAttRes, teachersRes, teacherAttRes] = await Promise.all([
      db.query(
        `SELECT class_id, class_name, level
         FROM classes
         WHERE status = 'Active'
         ORDER BY level ASC, class_name ASC`
      ),
      db.query(
        `SELECT student_id, class_id, name, nis
         FROM students
         WHERE status = 'Active'
         ORDER BY name ASC`
      ),
      db.query(
        isDailyOnce
          ? `SELECT student_id, class_id, status, note
             FROM student_attendance
             WHERE attendance_date = $1 AND period = 0`
          : `SELECT DISTINCT ON (student_id) student_id, class_id, status, note
             FROM student_attendance
             WHERE attendance_date = $1
             ORDER BY student_id, period ASC`,
        [targetDate]
      ),
      db.query(
        `SELECT teacher_id, name, position, subject
         FROM teachers
         WHERE status = 'Active'
         ORDER BY name ASC`
      ),
      db.query(
        isDailyOnce
          ? `SELECT teacher_id, class_id, status, method, note, recorded_at
             FROM teacher_attendance
             WHERE attendance_date = $1 AND period = 0`
          : `SELECT DISTINCT ON (teacher_id) teacher_id, class_id, status, method, note, recorded_at
             FROM teacher_attendance
             WHERE attendance_date = $1
             ORDER BY teacher_id, period ASC`,
        [targetDate]
      )
    ]);

    const studentsByClass = new Map();
    (studentsRes.rows || []).forEach((s) => {
      if (!studentsByClass.has(s.class_id)) studentsByClass.set(s.class_id, []);
      studentsByClass.get(s.class_id).push(s);
    });

    const recordedStudentMap = new Map();
    (studentAttRes.rows || []).forEach((r) => {
      recordedStudentMap.set(r.student_id, r);
    });

    let completedClasses = 0;
    let recordedStudentsTotal = 0;
    let activeStudentsTotal = 0;

    const classesProgress = (classesRes.rows || []).map((cls) => {
      const roster = studentsByClass.get(cls.class_id) || [];
      const totalSt = roster.length;
      activeStudentsTotal += totalSt;
      const missingStudents = [];
      let recordedCount = 0;
      let hadirCount = 0;
      let izinSakitCount = 0;
      let alpaCount = 0;

      roster.forEach((st) => {
        const rec = recordedStudentMap.get(st.student_id);
        if (rec) {
          recordedCount++;
          recordedStudentsTotal++;
          if (rec.status === 'Hadir') hadirCount++;
          else if (rec.status === 'Izin' || rec.status === 'Sakit') izinSakitCount++;
          else if (rec.status === 'Alpa') alpaCount++;
        } else {
          missingStudents.push({
            student_id: st.student_id,
            name: st.name,
            nis: st.nis || '-'
          });
        }
      });

      const isComplete = totalSt > 0 && recordedCount >= totalSt;
      if (isComplete) completedClasses++;

      return {
        class_id: cls.class_id,
        class_name: cls.class_name,
        level: cls.level,
        total_students: totalSt,
        recorded_students: recordedCount,
        missing_students_count: missingStudents.length,
        hadir_count: hadirCount,
        izin_sakit_count: izinSakitCount,
        alpa_count: alpaCount,
        is_complete: isComplete,
        missing_students: missingStudents
      };
    });

    const recordedTeacherMap = new Map();
    (teacherAttRes.rows || []).forEach((t) => {
      recordedTeacherMap.set(t.teacher_id, t);
    });

    const missingTeachers = [];
    let recordedTeachersCount = 0;
    (teachersRes.rows || []).forEach((t) => {
      if (recordedTeacherMap.has(t.teacher_id)) {
        recordedTeachersCount++;
      } else {
        missingTeachers.push({
          teacher_id: t.teacher_id,
          name: t.name,
          position: t.position || '',
          subject: t.subject || ''
        });
      }
    });

    return {
      date: targetDate,
      policy,
      summary: {
        total_classes: classesProgress.length,
        completed_classes: completedClasses,
        pending_classes: Math.max(0, classesProgress.length - completedClasses),
        total_students: activeStudentsTotal,
        recorded_students: recordedStudentsTotal,
        missing_students_count: Math.max(0, activeStudentsTotal - recordedStudentsTotal),
        total_teachers: (teachersRes.rows || []).length,
        recorded_teachers: recordedTeachersCount,
        missing_teachers_count: missingTeachers.length
      },
      classes: classesProgress,
      missing_teachers: missingTeachers
    };
  }
}

module.exports = new StudentAttendanceService();

