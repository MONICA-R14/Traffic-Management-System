const express = require('express');
const { verifyToken, requireRole } = require('../middleware/auth');
const {
  linkVehicle,
  getMyVehicles,
  getMyChallans,
  payChallan,
  getPaymentHistory,
  getNotifications,
  markNotificationsRead,
  unlinkVehicle,
  getReceiptFile,
} = require('../controllers/userController');
const { raiseDispute, getMyDisputes } = require('../controllers/disputeController');
const { claimByMatch, claimNew } = require('../controllers/vehicleClaimController');
const upload = require('../middleware/upload');

const router = express.Router();

router.post('/vehicles',              verifyToken, requireRole('user'), linkVehicle);
router.get('/vehicles',               verifyToken, requireRole('user'), getMyVehicles);
router.delete('/vehicles/:vehicle_id',verifyToken, requireRole('user'), unlinkVehicle);
router.get('/challans',               verifyToken, requireRole('user'), getMyChallans);
router.post('/challans/:id/pay',      verifyToken, requireRole('user'), payChallan);
router.get('/payments',               verifyToken, requireRole('user'), getPaymentHistory);
router.get('/payments/:id/receipt',   verifyToken, requireRole('user'), getReceiptFile);
router.post('/disputes', verifyToken, requireRole('user'), raiseDispute);
router.get('/disputes', verifyToken, requireRole('user'), getMyDisputes);
router.get('/notifications',          verifyToken, requireRole('user'), getNotifications);
router.put('/notifications/read-all', verifyToken, requireRole('user'), markNotificationsRead);
router.post('/vehicle-claims/match', verifyToken, requireRole('user'), claimByMatch);
router.post('/vehicle-claims/new', verifyToken, requireRole('user'), (req, res, next) => {
  upload.single('rc_document')(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: err.message, data: {} });
    next();
  });
}, claimNew);

module.exports = router;
