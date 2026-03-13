const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const { google } = require('googleapis');
const OpenAI = require('openai');

const { validateVideoId } = require('./validators/videoId');
const { createCommentService } = require('./services/commentService');
const { OpenAIAnalyzer, createAnalysisService } = require('./services/analysisService');
const cacheService = require('./services/cacheService');
const { AppError } = require('./errors');

dotenv.config();

// Fail fast if required API keys are missing
const REQUIRED_ENV_VARS = ['YOUTUBE_API_KEY', 'OPENAI_API_KEY'];
REQUIRED_ENV_VARS.forEach(key => {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
});

const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || `http://localhost:${PORT}`;

const app = express();

// Security headers (CSP, X-Frame-Options, X-Content-Type-Options, etc.)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      imgSrc: ["'self'", 'data:'],
    },
  },
}));

// Restrict CORS to the serving origin
app.use(cors({ origin: ALLOWED_ORIGIN }));

app.use(express.json());
app.use(express.static('public'));

// Rate limiter: max 20 analysis requests per IP per 15 minutes
const analyzeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes before trying again.' },
});

// Wire up external clients (injected into services)
const youtubeClient = google.youtube({ version: 'v3', auth: process.env.YOUTUBE_API_KEY });
const openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const commentService = createCommentService(youtubeClient);
const analysisService = createAnalysisService(new OpenAIAnalyzer(openaiClient));

app.post('/api/analyze', analyzeRateLimiter, async (req, res) => {
  try {
    const { videoId } = req.body;
    validateVideoId(videoId);

    const cachedResult = cacheService.get(videoId);
    if (cachedResult) {
      console.log(`Serving from cache for video: ${videoId}`);
      return res.json({ success: true, data: cachedResult, cached: true });
    }

    const comments = await commentService.fetchComments(videoId);
    const analysis = await analysisService.analyze(comments);

    const analysisPayload = { commentsCount: comments.length, analysis };
    cacheService.set(videoId, analysisPayload);

    res.json({ success: true, data: analysisPayload });
  } catch (err) {
    console.error('Error analyzing comments:', err.message);
    const statusCode = err instanceof AppError ? err.statusCode : 500;
    const message = err instanceof AppError
      ? err.message
      : 'Failed to analyze comments. Please check the video ID and try again.';
    res.status(statusCode).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
