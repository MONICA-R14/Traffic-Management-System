const express = require('express');
const { searchVehicle } = require('../controllers/disputeController');

const router = express.Router();

router.get('/search', searchVehicle);

module.exports = router;