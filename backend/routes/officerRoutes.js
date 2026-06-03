const express = require('express');
const { verifyToken, requireRole } = require('../middleware/auth');
const { issueChallan, getMyChallans } = require('../controllers/officerController');

const router = express.Router();

router.post('/challans', verifyToken, requireRole('officer'), issueChallan);
router.get('/challans', verifyToken, requireRole('officer'), getMyChallans);

module.exports = router;