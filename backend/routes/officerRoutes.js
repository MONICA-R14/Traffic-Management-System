const express = require('express');
const { verifyToken, requireRole } = require('../middleware/auth');
const {
  issueChallan,
  getMyChallans,
  cancelChallan,
  startShift,
  endShift,
  getMyShifts,
  getProfile,
  getVehicleDetail,
  getViolationsForOfficer,
  getActiveShiftStatus,
  getAnomalyCount,
  getShiftChallansHandler,
  getOfficerAnomaliesHandler,
} = require('../controllers/officerController');

const router = express.Router();

router.get('/profile',          verifyToken, requireRole('officer'), getProfile);
router.get('/violations',       verifyToken, requireRole('officer'), getViolationsForOfficer);
router.get('/anomalies/count',  verifyToken, requireRole('officer'), getAnomalyCount);
router.get('/shift/active',     verifyToken, requireRole('officer'), getActiveShiftStatus);
router.get('/vehicle/:number',  verifyToken, requireRole('officer'), getVehicleDetail);

router.post('/challans',        verifyToken, requireRole('officer'), issueChallan);
router.get('/challans',         verifyToken, requireRole('officer'), getMyChallans);
router.put('/challans/:id/cancel', verifyToken, requireRole('officer'), cancelChallan);

router.post('/shifts/start',    verifyToken, requireRole('officer'), startShift);
router.put('/shifts/end',       verifyToken, requireRole('officer'), endShift);
router.post('/shift/end',       verifyToken, requireRole('officer'), endShift);
router.get('/shifts',                        verifyToken, requireRole('officer'), getMyShifts);
router.get('/shifts/:shift_id/challans',     verifyToken, requireRole('officer'), getShiftChallansHandler);
router.get('/anomalies',                     verifyToken, requireRole('officer'), getOfficerAnomaliesHandler);

module.exports = router;
