const express = require('express');
const attendanceArchiveController = require('../controllers/attendance-archive.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { requireAdmin, requireRole } = require('../middleware/role.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/years', requireRole('ADMIN', 'GURU', 'ORANG_TUA'), (req, res, next) =>
  attendanceArchiveController.getYears(req, res, next)
);

router.get('/overview', requireAdmin, (req, res, next) =>
  attendanceArchiveController.getOverview(req, res, next)
);

router.get('/monthly-detail', requireAdmin, (req, res, next) =>
  attendanceArchiveController.getMonthlyDetail(req, res, next)
);

router.post('/rebuild', requireAdmin, (req, res, next) =>
  attendanceArchiveController.rebuildMonthly(req, res, next)
);

router.post('/years/:academicYearId/archive', requireAdmin, (req, res, next) =>
  attendanceArchiveController.archiveYear(req, res, next)
);

router.post('/years/:academicYearId/unarchive', requireAdmin, (req, res, next) =>
  attendanceArchiveController.unarchiveYear(req, res, next)
);

module.exports = router;
