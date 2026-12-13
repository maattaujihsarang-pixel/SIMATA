const express = require('express');
const multer = require('multer');
const achievementsController = require('../controllers/achievements.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { requireGuruOrAdmin, requireRole } = require('../middleware/role.middleware');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB
  }
});

router.use(authMiddleware);

router.get('/overview', requireRole('ADMIN', 'GURU', 'ORANG_TUA'), (req, res, next) =>
  achievementsController.getOverview(req, res, next)
);

router.get('/student/:studentId', requireRole('ADMIN', 'GURU', 'ORANG_TUA'), (req, res, next) =>
  achievementsController.getStudentAchievements(req, res, next)
);

router.get('/:achievementId/certificate', requireRole('ADMIN', 'GURU', 'ORANG_TUA'), (req, res, next) =>
  achievementsController.viewCertificate(req, res, next)
);

router.post('/', requireGuruOrAdmin, upload.single('certificate'), (req, res, next) =>
  achievementsController.createAchievement(req, res, next)
);

router.put('/:achievementId', requireGuruOrAdmin, upload.single('certificate'), (req, res, next) =>
  achievementsController.updateAchievement(req, res, next)
);

router.delete('/:achievementId', requireGuruOrAdmin, (req, res, next) =>
  achievementsController.deleteAchievement(req, res, next)
);

module.exports = router;
