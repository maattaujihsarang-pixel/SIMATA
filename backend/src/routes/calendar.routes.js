const express = require('express');
const calendarController = require('../controllers/calendar.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { requireAdmin, requireRole } = require('../middleware/role.middleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/overview', requireRole('ADMIN', 'GURU', 'ORANG_TUA'), (req, res, next) =>
  calendarController.getOverview(req, res, next)
);

router.get('/day-policy', requireRole('ADMIN', 'GURU', 'ORANG_TUA'), (req, res, next) =>
  calendarController.getDayPolicy(req, res, next)
);

router.post('/quick-daily-override', requireAdmin, (req, res, next) =>
  calendarController.quickDailyOverride(req, res, next)
);

router.post('/', requireAdmin, (req, res, next) =>
  calendarController.createEvent(req, res, next)
);

router.post('/seed-template', requireAdmin, (req, res, next) =>
  calendarController.seedTemplate(req, res, next)
);

router.put('/:eventId', requireAdmin, (req, res, next) =>
  calendarController.updateEvent(req, res, next)
);

router.delete('/:eventId', requireAdmin, (req, res, next) =>
  calendarController.deleteEvent(req, res, next)
);

module.exports = router;
