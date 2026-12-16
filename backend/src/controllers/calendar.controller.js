const calendarService = require('../services/calendar.service');

class CalendarController {
  async getOverview(req, res, next) {
    try {
      const data = await calendarService.getOverview(req.query || {}, req.user);
      return res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  async createEvent(req, res, next) {
    try {
      const data = await calendarService.createEvent(req.body || {}, req.user);
      return res.status(201).json({
        status: 'success',
        message: 'Agenda kalender akademik berhasil disimpan.',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async updateEvent(req, res, next) {
    try {
      const data = await calendarService.updateEvent(req.params.eventId, req.body || {}, req.user);
      return res.status(200).json({
        status: 'success',
        message: 'Agenda kalender akademik berhasil diperbarui.',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteEvent(req, res, next) {
    try {
      const data = await calendarService.deleteEvent(req.params.eventId);
      return res.status(200).json({
        status: 'success',
        message: 'Agenda kalender akademik berhasil dihapus.',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async getDayPolicy(req, res, next) {
    try {
      const data = await calendarService.getDayPolicy(req.query?.date || null);
      return res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  async quickDailyOverride(req, res, next) {
    try {
      const data = await calendarService.quickDailyOverride(req.body || {}, req.user);
      return res.status(201).json({
        status: 'success',
        message: 'Hari ini berhasil dialihkan ke Mode Kegiatan Harian (1×).',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async seedTemplate(req, res, next) {
    try {
      const data = await calendarService.seedMadrasahTemplate(req.body || {}, req.user);
      return res.status(200).json({
        status: 'success',
        message:
          data.inserted_count > 0
            ? `${data.inserted_count} agenda template madrasah berhasil dimuat.`
            : 'Semua agenda template untuk tahun ajaran ini sudah tersedia.',
        data
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CalendarController();
