// Authentication controller — handles register, login, logout, and profile
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { demoUsers } = require('../config/demoStore');

/**
 * Generate a signed JWT token for the given user ID.
 * Expires in 30 days.
 */
const generateToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn('⚠️  JWT_SECRET is not set — using insecure fallback. Set it in .env for production.');
  }
  return jwt.sign({ id }, secret || 'demo_secret_key_for_development_purpose_only', {
    expiresIn: '30d',
  });
};

/**
 * Format a user document (Mongoose or plain object) into the shape the frontend expects.
 * Mirrors the TypeScript User interface in src/app/types/index.ts.
 */
const formatUser = (user) => ({
  id: user._id ? user._id.toString() : user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone || '',
  location: user.location || { lat: 12.9716, lng: 77.5946, address: '' },
  avatar: user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.name)}`,
  createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt,
});

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password, role, phone, address } = req.body;

    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'Name, email, password and role are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const validRoles = ['donor', 'receiver', 'volunteer', 'ngo'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    try {
      // ── Database path ──────────────────────────────────────────────────────
      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'An account with this email already exists' });
      }

      // Small random offset so map markers don't all overlap at the same point
      const latOffset = (Math.random() - 0.5) * 0.1;
      const lngOffset = (Math.random() - 0.5) * 0.1;

      const user = await User.create({
        name,
        email,
        password,
        role,
        phone: phone || '',
        location: {
          lat: 12.9716 + latOffset,
          lng: 77.5946 + lngOffset,
          address: address || '',
        },
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
      });

      const token = generateToken(user._id);
      return res.status(201).json({ success: true, token, user: formatUser(user) });

    } catch (dbError) {
      // ── Demo / offline path ────────────────────────────────────────────────
      console.log('Database not available, storing user in demo storage:', dbError.message);

      const emailKey = email.toLowerCase();
      if (demoUsers.has(emailKey)) {
        return res.status(400).json({ success: false, message: 'An account with this email already exists' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const demoId = `demo_${Date.now()}`;
      const user = {
        _id: demoId,
        id: demoId,
        name,
        email: emailKey,
        role,
        phone: phone || '',
        location: {
          lat: 12.9716,
          lng: 77.5946,
          address: address || 'Bengaluru, Karnataka, India',
        },
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
        createdAt: new Date(),
        password: hashedPassword,
      };

      demoUsers.set(emailKey, user);

      const token = generateToken(demoId);
      return res.status(201).json({ success: true, token, user: formatUser(user) });
    }
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Server error during registration' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    try {
      // ── Database path ──────────────────────────────────────────────────────
      const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const token = generateToken(user._id);
      return res.json({ success: true, token, user: formatUser(user) });

    } catch (dbError) {
      // ── Demo / offline path ────────────────────────────────────────────────
      console.log('Database not available, checking demo storage:', dbError.message);

      const user = demoUsers.get(email.toLowerCase());
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const token = generateToken(user._id || user.id);
      return res.json({ success: true, token, user: formatUser(user) });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
};

// GET /api/auth/me — returns the currently authenticated user
const getMe = async (req, res) => {
  try {
    // req.user is already populated by the protect middleware
    // Try to get a fresh copy from the database
    try {
      const user = await User.findById(req.user._id || req.user.id);
      if (!user) {
        // Fall back to the user object already on req (demo mode)
        return res.json({ success: true, user: formatUser(req.user) });
      }
      return res.json({ success: true, user: formatUser(user) });
    } catch (dbError) {
      // Database not available — return the user already attached by middleware
      return res.json({ success: true, user: formatUser(req.user) });
    }
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/auth/logout — JWT is stateless; client removes the token.
// This endpoint exists for a clean server-side confirmation.
const logout = async (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
};

// POST /api/auth/forgot-password — Step 1: verify email + security questions
const forgotPassword = async (req, res) => {
  try {
    const { email, answers } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with this email address' });
    }

    // Step 1: return the security questions (no answers yet)
    if (!answers) {
      const questions = {
        q1: user.securityQuestions?.q1?.question || '',
        q2: user.securityQuestions?.q2?.question || '',
        q3: user.securityQuestions?.q3?.question || '',
      };
      // Check if user has security questions set up
      if (!questions.q1 || !questions.q2 || !questions.q3) {
        return res.status(400).json({
          success: false,
          message: 'This account has no security questions set up. Please contact support.',
        });
      }
      return res.json({ success: true, step: 'questions', questions });
    }

    // Step 2: verify all 3 answers
    const { a1, a2, a3 } = answers;
    if (!a1 || !a2 || !a3) {
      return res.status(400).json({ success: false, message: 'All 3 answers are required' });
    }

    const sq = user.securityQuestions;
    const [match1, match2, match3] = await Promise.all([
      bcrypt.compare(a1.trim().toLowerCase(), sq.q1.answerHash),
      bcrypt.compare(a2.trim().toLowerCase(), sq.q2.answerHash),
      bcrypt.compare(a3.trim().toLowerCase(), sq.q3.answerHash),
    ]);

    if (!match1 || !match2 || !match3) {
      return res.status(400).json({ success: false, message: 'One or more answers are incorrect. Please try again.' });
    }

    // All answers correct — generate a reset token valid for 15 minutes
    const resetToken = Math.random().toString(36).substring(2) + Date.now().toString(36);
    const salt = await bcrypt.genSalt(10);
    user.resetPasswordToken = await bcrypt.hash(resetToken, salt);
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    return res.json({
      success: true,
      step: 'verified',
      resetToken, // passed to reset-password step
      message: 'Identity verified! You can now reset your password.',
    });
  } catch (error) {
    console.error('ForgotPassword error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/auth/reset-password — Step 2: set new password using reset token
const resetPassword = async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;

    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email, reset token and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user || !user.resetPasswordToken) {
      return res.status(400).json({ success: false, message: 'Reset session expired. Please start over.' });
    }

    const isMatch = await bcrypt.compare(resetToken, user.resetPasswordToken);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid reset token' });
    }

    // Set new password and clear reset fields
    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    // Auto-login after reset
    const token = generateToken(user._id);
    res.json({
      success: true,
      message: 'Password reset successfully! You are now logged in.',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    console.error('ResetPassword error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/auth/set-security-questions — save security questions for a user
const setSecurityQuestions = async (req, res) => {
  try {
    const { questions } = req.body; // [{question, answer}, {question, answer}, {question, answer}]
    if (!questions || questions.length !== 3) {
      return res.status(400).json({ success: false, message: '3 security questions required' });
    }

    const user = await User.findById(req.user._id || req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const salt = await bcrypt.genSalt(10);
    const [h1, h2, h3] = await Promise.all([
      bcrypt.hash(questions[0].answer.trim().toLowerCase(), salt),
      bcrypt.hash(questions[1].answer.trim().toLowerCase(), salt),
      bcrypt.hash(questions[2].answer.trim().toLowerCase(), salt),
    ]);

    user.securityQuestions = {
      q1: { question: questions[0].question, answerHash: h1 },
      q2: { question: questions[1].question, answerHash: h2 },
      q3: { question: questions[2].question, answerHash: h3 },
    };
    await user.save({ validateBeforeSave: false });

    res.json({ success: true, message: 'Security questions saved' });
  } catch (error) {
    console.error('SetSecurityQuestions error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { register, login, getMe, logout, forgotPassword, resetPassword, setSecurityQuestions };
