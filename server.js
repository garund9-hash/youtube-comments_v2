const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { google } = require('googleapis');
const OpenAI = require('openai');

const { validateVideoId } = require('./validators/videoId');
const { createCommentService } = require('./services/commentService');
const { OpenAIAnalyzer, createAnalysisService } = require('./services/analysisService');
const cacheService = require('./services/cacheService');
const { AppError } = require('./errors');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;

// Wire up external clients (injected into services)
const youtubeClient = google.youtube({ version: 'v3', auth: process.env.YOUTUBE_API_KEY });
const openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const commentService = createCommentService(youtubeClient);
const analysisService = createAnalysisService(new OpenAIAnalyzer(openaiClient));

app.post('/api/analyze', async (req, res) => {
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
