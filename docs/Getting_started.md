# Getting Started

This guide helps you run **youtube-comments_v2** locally in under five minutes.

---

## Prerequisites

| Tool | Minimum version | Check |
|------|----------------|-------|
| Node.js | 18.x | `node -v` |
| npm | 9.x | `npm -v` |
| YouTube Data API v3 key | — | [Google Cloud Console](https://console.cloud.google.com) |
| OpenAI API key | — | [platform.openai.com](https://platform.openai.com) |

---

## 1 — Clone and install

```bash
git clone <your-repo-url>
cd youtube-comments_v2
npm install
```

Expected output: a `node_modules/` folder with no errors.

---

## 2 — Configure environment variables

Create a `.env` file in the project root:

```bash
cp .env.example .env   # if an example exists, otherwise create it manually
```

Open `.env` and fill in the two required values:

```dotenv
YOUTUBE_API_KEY=your_youtube_data_api_v3_key_here
OPENAI_API_KEY=your_openai_api_key_here

# Optional — defaults to http://localhost:3000
# ALLOWED_ORIGIN=https://yourdomain.com

# Optional — defaults to 3000
# PORT=3000
```

> **Never commit `.env` to version control.** It is already listed in `.gitignore`.

### Getting a YouTube Data API v3 key

1. Open [Google Cloud Console](https://console.cloud.google.com).
2. Create a project (or select an existing one).
3. Go to **APIs & Services → Library** and enable **YouTube Data API v3**.
4. Go to **APIs & Services → Credentials → Create credentials → API key**.
5. (Recommended) Restrict the key to the YouTube Data API v3.

### Getting an OpenAI API key

1. Log in at [platform.openai.com](https://platform.openai.com).
2. Go to **API Keys → Create new secret key**.
3. Copy the key immediately — it will not be shown again.

---

## 3 — Start the server

```bash
node server.js
```

Expected output:

```
Server is running on http://localhost:3000
```

Open your browser at `http://localhost:3000`.

---

## 4 — Analyze a video

1. Paste any public YouTube video URL into the input field. Examples:
   - `https://www.youtube.com/watch?v=dQw4w9WgXcQ`
   - `https://youtu.be/dQw4w9WgXcQ`
2. Click **Analyze Comments**.
3. The dashboard displays:
   - An **AI-generated summary** of audience reaction.
   - A **sentiment doughnut chart** (positive / neutral / negative percentages).
   - The top **key topics** discussed.
   - Three **representative comments** spanning different viewpoints.

---

## 5 — Run the test suite

```bash
npm test
```

Expected output: `36 pass, 0 fail`.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|-------------|-----|
| `Missing required environment variable: YOUTUBE_API_KEY` | `.env` not found or empty | Create `.env` with both keys |
| `CommentsDisabledError` (403) | Video has comments disabled or is private | Try a different public video |
| `VideoNotFoundError` (404) | Invalid or deleted video URL | Double-check the URL |
| `NoCommentsError` (404) | Video exists but has zero comments | Try a more popular video |
| `Too many requests` (429) | Exceeded 20 requests per 15 minutes per IP | Wait and retry |
| Port already in use | Another process owns port 3000 | Set `PORT=3001` in `.env` |
| OpenAI request times out | Slow API response or network issue | Retry; the 30-second timeout will surface a clean error |

---

## Project layout (quick reference)

```
youtube-comments_v2/
├── server.js                  # Express entry point, dependency wiring
├── public/
│   ├── index.html             # Single-page UI
│   └── script.js              # Client-side logic (chart, rendering, URL parsing)
├── services/
│   ├── commentService.js      # Fetches comments via YouTube Data API v3
│   ├── analysisService.js     # Sends comments to OpenAI; Strategy pattern
│   └── cacheService.js        # In-memory TTL cache (node-cache)
├── prompts/
│   └── analyzeComments.js     # Builds the LLM prompt; defines JSON schema
├── validators/
│   └── videoId.js             # Validates 11-char YouTube video IDs
├── errors/
│   └── index.js               # Custom error hierarchy (AppError → subtypes)
├── tests/                     # Unit tests (Node built-in test runner)
└── docs/                      # Architecture, ADRs, and this guide
```

---

## Next steps

- Read [Walkthrough.md](Walkthrough.md) for a line-by-line tour of how a request flows through the system.
- Read [ADR.md](ADR.md) for the rationale behind key architectural decisions.
