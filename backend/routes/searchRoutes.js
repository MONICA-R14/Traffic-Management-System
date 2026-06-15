const express = require('express');
const { verifyToken } = require('../middleware/auth');
const { search } = require('../controllers/searchController');

const router = express.Router();

router.get('/search', verifyToken, search);

module.exports = router;
