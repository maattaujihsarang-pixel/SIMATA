const attendanceArchiveService = require('../services/attendance-archive.service');

class AttendanceArchiveController {
  async getYears(req, res, next) {
    try {
      const years = await attendanceArchiveService.getYearsWithArchiveStatus();
      return res.status(200).json({
        status: 'success',
        data: years
      });
    } catch (error) {
      next(error);
    }
  }

  async getOverview(req, res, next) {
    try {
      const overview = await attendanceArchiveService.getOverview();
      return res.status(200).json({
        status: 'success',
        data: overview
      });
    } catch (error) {
      next(error);
    }
  }

  async getMonthlyDetail(req, res, next) {
    try {
      const detail = await attendanceArchiveService.getMonthlySummaryDetail({
        academicYearId: req.query.academic_year_id || req.query.academicYearId,
        month: req.query.month,
        type: req.query.type || 'students',
        classId: req.query.class_id || req.query.classId || null
      });
      return res.status(200).json({
        status: 'success',
        data: detail
      });
    } catch (error) {
      next(error);
    }
  }

  async rebuildMonthly(req, res, next) {
    try {
      const result = await attendanceArchiveService.rebuildMonthlySummary({
        academicYearId: req.body?.academic_year_id || null,
        month: req.body?.month || null,
        lockCompletedMonths: req.body?.lock_completed_months !== false
      });
      return res.status(200).json({
        status: 'success',
        message: `Ringkasan bulanan berhasil diperbarui (${result.rebuilt_student_rows} ringkasan siswa, ${result.rebuilt_teacher_rows} ringkasan guru).`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async archiveYear(req, res, next) {
    try {
      const academicYearId = decodeURIComponent(req.params.academicYearId || '');
      const updated = await attendanceArchiveService.setYearArchiveState({
        academicYearId,
        isArchived: true,
        note: req.body?.archive_note || req.body?.note || '',
        userId: req.user?.user_id || null
      });
      return res.status(200).json({
        status: 'success',
        message: `Tahun ajaran ${academicYearId} berhasil diarsipkan (hanya baca, seluruh data tetap aman).`,
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  async unarchiveYear(req, res, next) {
    try {
      const academicYearId = decodeURIComponent(req.params.academicYearId || '');
      const updated = await attendanceArchiveService.setYearArchiveState({
        academicYearId,
        isArchived: false,
        note: req.body?.archive_note || req.body?.note || null,
        userId: req.user?.user_id || null
      });
      return res.status(200).json({
        status: 'success',
        message: `Kunci arsip tahun ajaran ${academicYearId} berhasil dibuka.`,
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AttendanceArchiveController();
