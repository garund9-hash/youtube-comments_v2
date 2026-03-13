# System Walkthrough

A detailed tour of how a single analysis request flows through the entire application — from the browser click to the rendered dashboard.

---

## High-level data flow

```mermaid
sequenceDiagram
    participant Browser
    participant Express (server.js)
    participant cacheService
    participant commentService
    participant YouTube Data API v3
    participant analysisService
    participant OpenAI API

    Browser->>Express (server.js): POST /api/analyze { videoId }
    Express (server.js)->>Express (server.js): validateVideoId()
    Express (server.js)->>cacheService: get(videoId)
    alt Cache hit
        cacheService-->>Express (server.js): cached payload
        Express (server.js)-->>Browser: 200 { success, data, cached: true }
    else Cache miss
        Express (server.js)->>commentService: fetchComments(videoId)
        commentService->>YouTube Data API v3: commentThreads.list (8s timeout)
        YouTube Data API v3-->>commentService: up to 100 comment threads
        commentService-->>Express (server.js): string[]
        Express (server.js)->>analysisService: analyze(comments)
        analysisService->>OpenAI API: chat.completions.create (30s timeout)
        OpenAI API-->>analysisService: JSON analysis
        analysisService-->>Express (server.js): parsed analysis object
        Express (server.js)->>cacheService: set(videoId, payload)
        Express (server.js)-->>Browser: 200 { success, data }
    end
    Browser->>Browser: renderChart(), renderTopics(), renderVoices()
```

---

## Layer-by-layer walkthrough

### 1. Browser — `public/script.js`

**Entry point:** `analyzeBtn` click → `handleAnalyze()`

```
User pastes URL
    → extractVideoId(url)          [YOUTUBE_URL_REGEX, returns 11-char ID or null]
    → fetch POST /api/analyze      [sends { videoId } as JSON]
    → displayResults(analysis)     [renders chart, topics, voices]
```

**Key implementation details:**

- `extractVideoId` uses a module-scope regex constant `YOUTUBE_URL_REGEX` compiled once.
- `renderTopics` and `renderVoices` use `DocumentFragment` to batch DOM mutations into a single browser reflow.
- `CHART_OPTIONS` is a module-scope constant — Chart.js receives the same object reference on every render, avoiding unnecessary GC pressure.
- Theme toggle re-renders the chart with the current data to update the neutral segment colour (dark mode uses `#3a3a3c`, light uses `#e5e5ea`).

---

### 2. Server entry point — `server.js`

**Middleware stack (applied in order):**

| Middleware | Purpose |
|-----------|---------|
| `helmet` | Sets secure HTTP headers (CSP, X-Frame-Options, X-Content-Type-Options, etc.) |
| `cors` | Restricts cross-origin requests to `ALLOWED_ORIGIN` |
| `express.json()` | Parses JSON request bodies |
| `express.static('public')` | Serves the frontend |
| `analyzeRateLimiter` | 20 requests / IP / 15 min on `POST /api/analyze` |

**Dependency wiring (top of file):**

```
YouTubeClient  ──► createCommentService(youtubeClient)   → commentService
OpenAIClient   ──► new OpenAIAnalyzer(openaiClient)
                   createAnalysisService(openaiAnalyzer) → analysisService
NodeCache      ──► cacheService (singleton)
```

All external clients are injected into services at startup — making every service independently unit-testable without real API calls.

**Route handler: `POST /api/analyze`**

```
1. validateVideoId(videoId)          → throws ValidationError (400) if invalid
2. cacheService.get(videoId)         → return early if cache hit
3. commentService.fetchComments()    → fetch from YouTube (8s timeout)
4. analysisService.analyze()         → send to OpenAI (30s timeout)
5. cacheService.set(videoId, ...)    → store result for 1 hour (max 500 entries)
6. res.json(payload)
```

**Error handling:**

All thrown errors bubble up to the catch block. `AppError` subclasses carry a `statusCode`; unknown errors return `500` with a generic message (no internal details leak to the client).

---

### 3. Validator — `validators/videoId.js`

```js
const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
```

Accepts exactly 11 characters: `a-z`, `A-Z`, `0-9`, `-`, `_`. Anything else throws `ValidationError(400)`. This is the first line of defence before any external API call is made.

---

### 4. Comment Service — `services/commentService.js`

**Inputs:** `videoId: string`
**Output:** `string[]` — array of plain comment text

```
AbortController (8s timeout)
    ↓
youtubeClient.commentThreads.list({ part: ['snippet'], maxResults: 100, order: 'relevance' })
    ↓ on 403 → CommentsDisabledError
    ↓ on 404 → VideoNotFoundError
    ↓ on timeout → AbortError (re-thrown)
    ↓ on success
ytResponse.data.items.map(extractCommentText)
    ↓ if empty → NoCommentsError
    ↓ return string[]
```

`extractCommentText` navigates the YouTube API's nested structure:
`item.snippet.topLevelComment.snippet.textDisplay`

---

### 5. Analysis Service — `services/analysisService.js`

Uses the **Strategy pattern**. The route only ever calls `analysisService.analyze(comments)` — it has no knowledge of which AI provider is in use.

```
createAnalysisService(analyzer)   ← injected analyzer strategy
    .analyze(comments)
        → analyzer.analyze(comments)   ← currently OpenAIAnalyzer
```

**`OpenAIAnalyzer.analyze`:**

```
buildAnalyzePrompt(comments)
    ↓
openai.chat.completions.create({ model: 'gpt-4o', response_format: 'json_object', timeout: 30000 })
    ↓
JSON.parse(completion.choices[0].message.content)
    ↓ return { summary, sentiment, keyTopics, representativeComments }
```

To swap providers (e.g. Gemini), implement a class with `analyze(comments)` and pass it to `createAnalysisService`.

---

### 6. Prompt — `prompts/analyzeComments.js`

`buildAnalyzePrompt(comments)` assembles a structured prompt that instructs the model to return a strict JSON schema:

```json
{
  "summary": "string",
  "sentiment": { "positive": 0–100, "neutral": 0–100, "negative": 0–100 },
  "keyTopics": ["topic1", "topic2", "topic3"],
  "representativeComments": [
    { "text": "...", "sentiment": "positive|neutral|negative" }
  ]
}
```

The `response_format: { type: 'json_object' }` option forces the model to emit valid JSON, making `JSON.parse` safe.

---

### 7. Cache Service — `services/cacheService.js`

| Property | Value |
|----------|-------|
| Backend | `node-cache` (in-process, no external dependency) |
| TTL | 3600 seconds (1 hour) |
| Max keys | 500 (protects heap from unbounded growth) |
| Key | YouTube video ID (11-char string) |
| Value | `{ commentsCount, analysis }` |

Cache hit path: the route returns `{ cached: true }` in the response body and skips both external API calls entirely.

---

### 8. Error hierarchy — `errors/index.js`

```
Error
└── AppError (statusCode: 500)
    ├── ValidationError (400)
    └── CommentsFetchError (500)
        ├── CommentsDisabledError (403)
        ├── VideoNotFoundError (404)
        └── NoCommentsError (404)
```

The route handler distinguishes `AppError` instances (structured, safe to return to the client) from unknown errors (opaque 500 with a generic message).

---

## Tests

Tests live in `tests/` and use Node's built-in `node:test` runner — no extra test framework dependency.

| Test file | What it covers |
|-----------|---------------|
| `analysisService.test.js` | `OpenAIAnalyzer` JSON parsing, model selection, error propagation |
| `cacheService.test.js` | Get/set round-trip, miss normalization, overwrite |
| `commentService.test.js` | Happy path, empty comments, 403/404/unknown errors |
| `errors.test.js` | Error class hierarchy, statusCodes, messages |
| `prompts.test.js` | Prompt formatting, schema presence, special characters |
| `validators.test.js` | Valid IDs, invalid lengths, disallowed characters |

Run with:

```bash
npm test
```
