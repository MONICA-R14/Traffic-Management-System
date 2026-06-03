const express = require('express');
const { verifyToken, requireRole } = require('../middleware/auth');
const {
  linkVehicle,
  getMyVehicles,
  getMyChallans,
  payChallan,
  getPaymentHistory,
} = require('../controllers/userController');

const router = express.Router();

router.post('/vehicles', verifyToken, requireRole('user'), linkVehicle);
router.get('/vehicles', verifyToken, requireRole('user'), getMyVehicles);
router.get('/challans', verifyToken, requireRole('user'), getMyChallans);
router.post('/challans/:id/pay', verifyToken, requireRole('user'), payChallan);
router.get('/payments', verifyToken, requireRole('user'), getPaymentHistory);

module.exports = router;