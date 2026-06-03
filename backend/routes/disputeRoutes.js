const express = require('express');
const { verifyToken, requireRole } = require('../middleware/auth');
const {
  raiseDispute,
  getPendingDisputes,
  resolveDispute,
  getMyDisputes,
} = require('../controllers/disputeController');
console.log('getPendingDisputes:', typeof getPendingDisputes);

const router = express.Router();


router.get('/admin', verifyToken, requireRole('admin'), getPendingDisputes);

router.put('/admin/:id', verifyToken, requireRole('admin'), resolveDispute);
router.post('/', verifyToken, requireRole('user'), raiseDispute);
router.get('/', verifyToken, requireRole('user'), getMyDisputes);

module.exports = router;