const express = require('express');
const pkgController = require('../controllers/pkg.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');

const router = express.Router();

// PKG is strictly internal Admin-only
router.use(authMiddleware, requireAdmin);

router.get('/catalog', (req, res, next) => pkgController.getCatalog(req, res, next));
router.get('/overview', (req, res, next) => pkgController.getOverview(req, res, next));
router.get('/settings', (req, res, next) => pkgController.getSettings(req, res, next));
router.put('/settings', (req, res, next) => pkgController.upsertSettings(req, res, next));

router.post('/assessments', (req, res, next) => pkgController.createAssessment(req, res, next));
router.get('/assessments/:pkgId', (req, res, next) => pkgController.getAssessmentDetail(req, res, next));
router.put('/assessments/:pkgId', (req, res, next) => pkgController.updateAssessment(req, res, next));
router.post('/assessments/:pkgId/finalize', (req, res, next) => pkgController.finalizeAssessment(req, res, next));
router.post('/assessments/:pkgId/reopen', (req, res, next) => pkgController.reopenAssessment(req, res, next));
router.delete('/assessments/:pkgId', (req, res, next) => pkgController.deleteAssessment(req, res, next));

module.exports = router;
