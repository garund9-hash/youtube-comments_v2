# YouTube Comments Analyzer (유튜브 댓글 분석기) 📊

A full-stack web application that fetches comments from any YouTube video and provides deep, AI-powered analysis of audience sentiment and key topics perfectly visualized on a beautiful, modern dashboard.

## Features ✨

- **Instant Sentiment Analysis**: Analyzes up to 100 top comments sorting them into Positive, Neutral, and Negative sentiments.
- **Topic Extraction**: Distills thousands of words into the most dominant conversational topics.
- **Representative Voices**: Handpicks 3 representative comments that best encapsulate the overall audience reaction, categorized by sentiment.
- **Premium UI/UX**:
  - Distinctive editorial typography (`Playfair Display` & `Outfit`).
  - Dynamic, smooth Mesh Gradient background.
  - Interactive Doughnut Chart using `Chart.js`.
  - Dark Mode Toggle with persistence via `localStorage`.
  - Engaging dynamic loading states for better UX.
- **Robust Backend & Caching**: 
  - Uses `node-cache` for 1-hour in-memory caching to prevent redundant YouTube/OpenAI API calls.
  - Graceful error handling for missing videos and disabled comments.
- **Secure Architecture**: All sensitive API keys (YouTube Data API v3, OpenAI) are strictly managed on the Node.js Express backend and are never exposed to the client.

## Tech Stack 🛠️

- **Frontend**: HTML5, Vanilla CSS (Custom Variables, CSS Grid, Glassmorphism), Vanilla JavaScript, Chart.js
- **Backend**: Node.js, Express.js
- **APIs**:
  - [YouTube Data API v3](https://developers.google.com/youtube/v3)
  - [OpenAI API (gpt-4o)](https://platform.openai.com/docs/api-reference)
- **Utilities**: `dotenv` (Environment variables), `cors` (Cross-Origin Resource Sharing), `node-cache` (In-memory caching)

## Getting Started 🚀

### Prerequisites
- Node.js installed on your machine.
- A YouTube Data API Key.
- An OpenAI API Key.

### Installation

1. Clone the repository and navigate to the project directory:
   ```bash
   cd projects/youtube-comments_v2
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create an environment file:
   Make sure you have a `.env` file in the root directory. Do NOT use `.env.local` for the default `dotenv` setup unless customized.
   ```env
   YOUTUBE_API_KEY=your_youtube_api_key_here
   OPENAI_API_KEY=your_openai_api_key_here
   PORT=3000
   ```

4. Start the server:
   ```bash
   node server.js
   ```

5. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

## Usage 💡
1. Find a YouTube video you want to analyze and copy its URL.
2. Paste the URL into the search bar on the homepage.
3. Click **"Analyze Comments"**.
4. Wait a few seconds while the AI reads and synthesizes the data.
5. Review the AI Executive Summary, Sentiment Pulse Chart, Dominant Topics, and Audience Voices.

## License

This project is licensed under the MIT License.
