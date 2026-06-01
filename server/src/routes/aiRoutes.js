const express        = require('express');
const router         = express.Router();
const { analyze }    = require('../controllers/user/aiController');
const { verifyToken } = require('../middleware/authMiddleware');
const rateLimit      = require('express-rate-limit');

// Dedicated rate limiter: max 15 AI calls per user per minute
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  keyGenerator: (req) => req.user?.id || req.ip,
  message: { success: false, error: 'Too many AI requests. Please wait a moment.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/ai/analyze-complaint
router.post('/analyze-complaint', verifyToken, aiLimiter, analyze);

module.exports = router;
