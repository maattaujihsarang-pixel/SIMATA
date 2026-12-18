const pkgService = require('../services/pkg.service');

class PkgController {
  async getCatalog(req, res, next) {
    try {
      const data = pkgService.getCatalog();
      return res.status(200).json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async getOverview(req, res, next) {
    try {
      const data = await pkgService.getOverview(req.query || {});
      return res.status(200).json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async getSettings(req, res, next) {
    try {
      const data = await pkgService.getSettings(req.query?.academic_year_id || null);
      return res.status(200).json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async upsertSettings(req, res, next) {
    try {
      const data = await pkgService.upsertSettings(req.body || {}, req.user);
      return res.status(200).json({
        status: 'success',
        message: 'Identitas madrasah, Kepala Madrasah, & SK Penilai PKG berhasil disimpan.',
        data
      });
    } catch (err) {
      next(err);
    }
  }

  async createAssessment(req, res, next) {
    try {
      const data = await pkgService.createAssessment(req.body || {}, req.user);
      return res.status(201).json({
        status: 'success',
        message: 'Draft penilaian PKG berhasil dibuat.',
        data
      });
    } catch (err) {
      next(err);
    }
  }

  async getAssessmentDetail(req, res, next) {
    try {
      const data = await pkgService.getAssessmentDetail(req.params.pkgId);
      return res.status(200).json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async updateAssessment(req, res, next) {
    try {
      const data = await pkgService.updateAssessment(req.params.pkgId, req.body || {}, req.user);
      return res.status(200).json({
        status: 'success',
        message: 'Perubahan penilaian PKG berhasil disimpan.',
        data
      });
    } catch (err) {
      next(err);
    }
  }

  async finalizeAssessment(req, res, next) {
    try {
      const data = await pkgService.finalizeAssessment(req.params.pkgId, req.user);
      return res.status(200).json({
        status: 'success',
        message: 'Penilaian PKG berhasil difinalisasi.',
        data
      });
    } catch (err) {
      next(err);
    }
  }

  async reopenAssessment(req, res, next) {
    try {
      const data = await pkgService.reopenAssessment(req.params.pkgId, req.user);
      return res.status(200).json({
        status: 'success',
        message: 'Status PKG dikembalikan ke Draft untuk penyuntingan.',
        data
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteAssessment(req, res, next) {
    try {
      const data = await pkgService.deleteAssessment(req.params.pkgId);
      return res.status(200).json({
        status: 'success',
        message: 'Data penilaian PKG berhasil dihapus.',
        data
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new PkgController();
