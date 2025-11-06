const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { auth } = require('../middleware/authMiddleware');

const router = express.Router();

// Citizen register + login
router.post('/register', register);
router.post('/login', login); 

// Protected route
router.get('/me', auth, getMe);

module.exports = router;
