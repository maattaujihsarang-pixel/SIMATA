const studentAttendanceService = require('../services/student-attendance.service');

class StudentAttendanceController {
  async recordSingle(req, res, next) {
    try {
      const result = await studentAttendanceService.recordSingleAttendance(req.body, req.user.user_id);
      return res.status(201).json({
        status: 'success',
        message: 'Presensi siswa berhasil dicatat',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async recordBatch(req, res, next) {
    try {
      const result = await studentAttendanceService.recordBatchAttendance(
        req.body,
        req.user.user_id,
        req.user?.role || 'ADMIN'
      );
      const msg = result.is_daily_mode
        ? `Presensi harian kegiatan (1×) berhasil disimpan untuk ${result.records?.length || 0} siswa`
        : `Presensi batch berhasil dicatat (${result.total_inserted} rekaman tersimpan)`;
      return res.status(201).json({
        status: 'success',
        message: msg,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async recordQr(req, res, next) {
    try {
      const result = await studentAttendanceService.recordQrAttendance(req.body, req.user.user_id);
      return res.status(201).json({
        status: 'success',
        message: 'Presensi via QR berhasil dicatat',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  async list(req, res, next) {
    try {
      const {
        date,
        date_from,
        date_to,
        class_id,
        student_id,
        period,
        status,
        academic_year_id,
        academicYear,
        search,
        page,
        limit,
        mode,
        sort_field,
        sort_dir
      } = req.query;
      const parsedPeriodFilter = (period !== undefined && period !== null && period !== '')
        ? parseInt(period, 10)
        : null;
      const baseFilters = {
        date: date || null,
        dateFrom: date_from || null,
        dateTo: date_to || null,
        classId: class_id || null,
        studentId: student_id || null,
        period: !isNaN(parsedPeriodFilter) ? parsedPeriodFilter : null,
        status: status || null,
        academicYearId: academic_year_id || academicYear || null,
        search: search || null
      };

      const isPaginatedOrGrouped =
        page !== undefined ||
        limit !== undefined ||
        String(mode || '').toLowerCase() === 'grouped';

      if (isPaginatedOrGrouped) {
        const result = await studentAttendanceService.getPaginatedAttendanceList({
          ...baseFilters,
          mode: mode || 'grouped',
          page: page || 1,
          limit: limit || 10,
          sortField: sort_field || 'date',
          sortDir: sort_dir || 'desc'
        });
        return res.status(200).json({
          status: 'success',
          data: result.rows,
          pagination: result.pagination
        });
      }

      const attendances = await studentAttendanceService.getAttendanceList(baseFilters);
      return res.status(200).json({
        status: 'success',
        data: attendances
      });
    } catch (error) {
      next(error);
    }
  }

  async getDailyProgress(req, res, next) {
    try {
      const data = await studentAttendanceService.getDailyProgress(req.query?.date || null);
      return res.status(200).json({
        status: 'success',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async get(req, res, next) {
    try {
      const attendance = await studentAttendanceService.getAttendanceById(req.params.id);
      return res.status(200).json({
        status: 'success',
        data: attendance
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const result = await studentAttendanceService.updateAttendance(req.params.id, req.body, req.user.user_id);
      return res.status(200).json({
        status: 'success',
        message: 'Presensi siswa berhasil diperbarui',
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new StudentAttendanceController();

