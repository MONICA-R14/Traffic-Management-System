const express = require('express');
const {
  verifyToken,
  requireRole,
} = require('../middleware/auth');
const {
  createOfficer,
  getOfficers,
  toggleOfficerStatus,
  addViolation,
  getViolations,
  updateViolation,
  getDashboard,
  getAnomalies,
  getCourtReferrals,
  getJurisdictions,
  createJurisdiction,
  updateOfficerJurisdiction,
  setJurisdictionFine,
  runReminderNow,
  getAdminChallans,
  getAdminVehicles,
  updateVehicleStatus,
  markChallanPaid,
  getAdminShifts,
  getAdminShiftChallans,
} = require('../controllers/adminController');
const {
  officerAnalytics,
  habitualOffenders,
  violationPatterns,
  analyticsSummary,
} = require('../controllers/analyticsController');
const { getPendingDisputes, resolveDispute, getResolvedDisputes } = require('../controllers/disputeController');
const { getPendingVehicleClaims, getResolvedVehicleClaims, resolveVehicleClaim } = require('../controllers/vehicleClaimController');

const router = express.Router();

router.use(verifyToken);
router.use(requireRole('admin'));

router.post('/officers', createOfficer);
router.get('/officers', getOfficers);
router.put('/officers/:id/status', toggleOfficerStatus);
router.post('/violations', addViolation);
router.get('/violations', verifyToken, requireRole('admin'), getViolations);
router.put('/violations/:id', updateViolation);
router.get('/dashboard', getDashboard);
router.get('/disputes', getPendingDisputes);
router.get('/disputes/resolved', getResolvedDisputes);
router.put('/disputes/:id', resolveDispute);
router.get('/challans', getAdminChallans);
router.put('/challans/:id/mark-paid', markChallanPaid);
router.get('/vehicles', getAdminVehicles);
router.put('/vehicles/:id/status', updateVehicleStatus);
router.get('/vehicle-claims', getPendingVehicleClaims);
router.get('/vehicle-claims/resolved', getResolvedVehicleClaims);
router.put('/vehicle-claims/:id', resolveVehicleClaim);
router.get('/anomalies', getAnomalies);
router.get('/court-referrals', getCourtReferrals);
router.get('/jurisdictions', getJurisdictions);
router.post('/jurisdictions', createJurisdiction);
router.put('/jurisdictions/:id/fines', setJurisdictionFine);
router.put('/officers/:id/jurisdiction', updateOfficerJurisdiction);

// Reminder job — manual trigger
router.post('/reminders/run-now', runReminderNow);

// Shift monitoring
router.get('/shifts',                      getAdminShifts);
router.get('/shifts/:shift_id/challans',   getAdminShiftChallans);

// Smart Enforcement Analytics
router.get('/analytics/officers', officerAnalytics);
router.get('/analytics/habitual-offenders', habitualOffenders);
router.get('/analytics/patterns', violationPatterns);
router.get('/analytics/summary', analyticsSummary);

module.exports = router;