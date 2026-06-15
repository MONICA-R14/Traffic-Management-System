const express = require('express');
const { searchVehicle } = require('../controllers/publicController');

const router = express.Router();

router.get('/search', searchVehicle);

module.exports = router;