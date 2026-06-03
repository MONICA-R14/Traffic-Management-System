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
  updateViolation,
  getDashboard,
} = require('../controllers/adminController');

const router = express.Router();

router.use(verifyToken);
router.use(requireRole('admin'));

router.post('/officers', createOfficer);
router.get('/officers', getOfficers);
router.put('/officers/:id/status', toggleOfficerStatus);
router.post('/violations', addViolation);
router.put('/violations/:id', updateViolation);
router.get('/dashboard', getDashboard);

module.exports = router;