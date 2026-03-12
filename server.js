const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { google } = require('googleapis');
const OpenAI = require('openai');
const NodeCache = require('node-cache');

dotenv.config();

// Initialize cache: items expire after 1 hour (3600 seconds)
const analysisCache = new NodeCache({ stdTTL: 3600 });

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;

// Initialize YouTube API
const youtube = google.youtube({
  version: 'v3',
  auth: process.env.YOUTUBE_API_KEY
});

// Initialize OpenAI API
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { videoId } = req.body;
    if (!videoId) {
      return res.status(400).json({ error: 'Video ID is required' });
    }

    // Check cache first
    const cachedResult = analysisCache.get(videoId);
    if (cachedResult) {
      console.log(`Serving from cache for video: ${videoId}`);
      return res.json({
        success: true,
        data: cachedResult,
        cached: true
      });
    }

    // 1. Fetch comments from YouTube
    const ytResponse = await youtube.commentThreads.list({
      part: ['snippet'],
      videoId: videoId,
      maxResults: 100, // Increased to 100 comments as requested
      order: 'relevance' // Get most relevant comments
    });

    const comments = ytResponse.data.items.map(item => item.snippet.topLevelComment.snippet.textDisplay);

    if (comments.length === 0) {
      return res.status(404).json({ error: 'No comments found for this video.' });
    }

    // 2. Prepare prompt for OpenAI
    const commentsText = comments.join('\n- ');
    const prompt = `You are a helpful assistant analyzing YouTube comments.
Below are some comments from a YouTube video:

${commentsText}

Please analyze these comments and provide a JSON response with the following structure:
{
  "summary": "A brief overall summary of the audience reaction",
  "sentiment": {
    "positive": <percentage 0-100>,
    "neutral": <percentage 0-100>,
    "negative": <percentage 0-100>
  },
  "keyTopics": [
    "topic 1", "topic 2", "topic 3"
  ],
  "representativeComments": [
    { "text": "Exact text of a representative comment from the list", "sentiment": "positive or negative or neutral" }
  ]
}
Do not include markdown or formatting, just plain JSON string. Ensure you include exactly 3 representative comments that show distinct viewpoints.`;

    // 3. Get analysis from OpenAI
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" }
    });

    const analysisResult = JSON.parse(completion.choices[0].message.content);

    const responseData = {
      commentsCount: comments.length,
      analysis: analysisResult
    };

    // Save to cache
    analysisCache.set(videoId, responseData);

    // 4. Return results
    res.json({
      success: true,
      data: responseData
    });

  } catch (error) {
    console.error('Error analyzing comments:', error.message);
    
    // Detailed error handling
    let errorMessage = 'Failed to analyze comments. Please check the video ID and try again.';
    
    if (error.response && error.response.status === 403) {
      errorMessage = 'Comments are disabled for this video, or the video is private.';
    } else if (error.response && error.response.status === 404) {
      errorMessage = 'Video not found. Please verify the URL.';
    }

    res.status(500).json({ error: errorMessage });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
