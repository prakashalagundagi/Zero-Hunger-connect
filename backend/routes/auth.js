// Auth routes — public register/login + protected me/logout
const express = require('express');
const router = express.Router();
const { register, login, getMe, logout, forgotPassword, resetPassword, setSecurityQuestions } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/security-questions', protect, setSecurityQuestions);

module.exports = router;
