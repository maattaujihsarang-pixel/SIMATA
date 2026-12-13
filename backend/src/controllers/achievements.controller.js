const achievementsService = require('../services/achievements.service');

class AchievementsController {
  async getOverview(req, res, next) {
    try {
      const data = await achievementsService.getOverview(req.query || {}, req.user);
      return res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  async getStudentAchievements(req, res, next) {
    try {
      const data = await achievementsService.getStudentAchievements(
        req.params.studentId,
        req.query || {},
        req.user
      );
      return res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  async createAchievement(req, res, next) {
    try {
      const data = await achievementsService.createAchievement(
        req.body || {},
        req.file || null,
        req.user
      );
      return res.status(201).json({
        status: 'success',
        message: 'Catatan prestasi siswa berhasil disimpan.',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async updateAchievement(req, res, next) {
    try {
      const data = await achievementsService.updateAchievement(
        req.params.achievementId,
        req.body || {},
        req.file || null,
        req.user
      );
      return res.status(200).json({
        status: 'success',
        message: 'Catatan prestasi siswa berhasil diperbarui.',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteAchievement(req, res, next) {
    try {
      const data = await achievementsService.deleteAchievement(req.params.achievementId);
      return res.status(200).json({
        status: 'success',
        message: 'Catatan prestasi siswa berhasil dihapus.',
        data
      });
    } catch (error) {
      next(error);
    }
  }

  async viewCertificate(req, res, next) {
    try {
      const fileInfo = await achievementsService.getCertificateFile(req.params.achievementId, req.user);
      res.setHeader('Content-Type', fileInfo.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${fileInfo.originalName.replace(/"/g, '')}"`);
      return res.sendFile(fileInfo.filePath);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AchievementsController();
