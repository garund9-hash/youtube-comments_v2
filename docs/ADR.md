# Architecture Decision Records

This document captures the key architectural decisions made in **youtube-comments_v2**, following the standard ADR format: **Title · Status · Context · Decision · Consequences**.

---

## ADR-001 — Use Dependency Injection for all external clients

**Status:** Accepted

### Context

The application depends on two external APIs (YouTube Data API v3 and OpenAI) and an in-memory cache. Early prototypes instantiated these clients directly inside route handlers and service functions, making it impossible to test the business logic without making real network calls.

### Decision

All external clients (`youtubeClient`, `openaiClient`) are instantiated once in `server.js` and injected into service factories (`createCommentService`, `createAnalysisService`). Services receive their dependencies as constructor arguments rather than importing them directly.

```js
// server.js — wiring at startup
const commentService  = createCommentService(youtubeClient);
const analysisService = createAnalysisService(new OpenAIAnalyzer(openaiClient));
```

### Consequences

**Easier:**
- Every service can be unit-tested by passing mock clients — no real API calls needed.
- Swapping a provider (e.g. YouTube → another video platform) requires changing only the wiring in `server.js`.
- 36 unit tests run instantly without network access.

**Harder:**
- The wiring code in `server.js` grows as new services are added. A DI container (e.g. `awilix`) could manage this at scale, but is unnecessary for the current scope.

---

## ADR-002 — Strategy pattern for the AI analyzer

**Status:** Accepted

### Context

The initial implementation hard-coded OpenAI calls inside the route handler. When evaluating alternative models (Gemini, local LLMs), it became clear that the provider-selection logic would pollute the HTTP layer and require changing the route to switch providers.

### Decision

Introduce an analyzer **Strategy** interface: any object with `analyze(comments: string[]): Promise<object>` is a valid strategy. `OpenAIAnalyzer` is the current concrete implementation. `createAnalysisService` wraps the strategy in a thin service facade.

```js
// To switch to Gemini in the future:
const analysisService = createAnalysisService(new GeminiAnalyzer(geminiClient));
// The route handler is unchanged.
```

### Consequences

**Easier:**
- New AI providers can be added by implementing one class with one method.
- The route handler (`server.js`) is completely decoupled from the AI provider.
- `analysisService.test.js` mocks the analyzer strategy directly without any OpenAI SDK dependency.

**Harder:**
- Provider-specific options (e.g. model parameters, temperature) must be configured at the analyzer level, not at the route level. This is a deliberate trade-off in favour of separation of concerns.

---

## ADR-003 — Isolate the LLM prompt in its own module

**Status:** Accepted

### Context

The prompt sent to OpenAI defines the expected JSON schema for the analysis response. Embedding it as a template literal inside `analysisService.js` would couple the schema to the service, making it hard to iterate on the prompt independently.

### Decision

Extract the prompt into `prompts/analyzeComments.js` as a pure function `buildAnalyzePrompt(comments)`. The function has no side effects and no dependencies — it takes an array of strings and returns a string.

### Consequences

**Easier:**
- The prompt schema can be changed, versioned, or A/B tested without touching service code.
- `prompts.test.js` can validate prompt structure (JSON schema shape, special character handling) in isolation.
- Future multi-prompt scenarios (summarize only, sentiment only) can be added as additional functions in the same module.

**Harder:**
- One more file to maintain. Acceptable given the prompt's size and importance to output quality.

---

## ADR-004 — In-process caching with `node-cache`

**Status:** Accepted

### Context

Each analysis request makes two expensive external API calls (YouTube + OpenAI). Repeated analyses of the same video would waste quota, increase latency, and incur unnecessary API costs. A distributed cache (Redis, Memcached) was considered but deemed overkill for a single-server deployment.

### Decision

Use `node-cache` (in-process, no external dependency) with:
- **TTL:** 3600 seconds (1 hour) — balances freshness with savings.
- **maxKeys:** 500 — caps heap memory; entries are evicted when the limit is reached.
- **Key:** YouTube video ID (11-char string).
- **Cache hit:** both external API calls are skipped entirely; response includes `cached: true`.

### Consequences

**Easier:**
- Zero infrastructure dependency — works in any environment with no setup.
- Latency drops from ~5–15s to <5ms on cache hits.
- API quota consumption is significantly reduced for popular videos.

**Harder:**
- Cache is lost on server restart. Acceptable for a development/demo deployment; a persistent store (Redis) would be needed for production with high availability requirements.
- Multi-instance deployments would have independent caches per process. A shared cache layer would be required for horizontal scaling.

---

## ADR-005 — Custom error hierarchy over ad-hoc status codes

**Status:** Accepted

### Context

Early versions of the route handler contained scattered `if/else` blocks that checked raw error messages to decide which HTTP status to return. This was brittle, duplicated across tests, and made it easy to accidentally leak internal error details to the client.

### Decision

Introduce a typed error hierarchy rooted at `AppError`:

```
AppError (500)
├── ValidationError (400)
└── CommentsFetchError (500)
    ├── CommentsDisabledError (403)
    ├── VideoNotFoundError (404)
    └── NoCommentsError (404)
```

The route handler uses a single `instanceof AppError` check:
- `AppError` → use `err.statusCode` and `err.message` (safe to expose).
- Unknown error → return `500` with a generic message (no internal details leak).

### Consequences

**Easier:**
- Adding a new error type requires one class definition and no changes to the route.
- Each error class is independently testable (`errors.test.js`).
- Callers (services, validators) throw meaningful, typed errors without caring about HTTP.

**Harder:**
- Slightly more boilerplate than throwing plain `Error` objects. Acceptable given the clarity gained.

---

## ADR-006 — Rate limiting on the analysis endpoint

**Status:** Accepted

### Context

`POST /api/analyze` triggers calls to two paid external APIs. Without limits, a single client could exhaust API quota or generate large unexpected charges.

### Decision

Apply `express-rate-limit` to `POST /api/analyze`:
- **Window:** 15 minutes
- **Limit:** 20 requests per IP
- **Headers:** Standard RateLimit headers returned (`RateLimit-*`); legacy `X-RateLimit-*` headers disabled.

### Consequences

**Easier:**
- Protects YouTube and OpenAI quota from abuse or runaway clients.
- No additional infrastructure — middleware runs in-process.

**Harder:**
- IP-based limiting is ineffective behind a shared NAT or proxy where many users share an IP. For a public production deployment, user-level authentication and per-account limits would be more robust.

---

## ADR-007 — API timeouts on all external calls

**Status:** Accepted

### Context

Without timeouts, a slow or unresponsive external API would hold an Express connection open indefinitely. Under concurrent load, this exhausts the Node.js event loop and starves other requests.

### Decision

- **YouTube Data API:** `AbortController` with an 8-second timeout passed as `signal` to the googleapis call.
- **OpenAI SDK:** `timeout: 30000` (30 seconds) passed in the request options (OpenAI Node SDK supports this natively).

Both timeouts are applied in `finally` blocks to ensure the timeout handle is always cleared regardless of outcome.

### Consequences

**Easier:**
- Server remains responsive even when an upstream API is degraded.
- Errors surface as clean, catchable exceptions rather than indefinite hangs.

**Harder:**
- Legitimate slow responses (large comment sets, slow OpenAI responses) may hit the timeout. The 8s/30s values were chosen conservatively; they may need tuning based on observed p95 latencies in production.

---

## ADR-008 — Security headers via Helmet with a strict CSP

**Status:** Accepted

### Context

Serving a browser application without security headers exposes users to clickjacking, MIME-sniffing, and content injection attacks.

### Decision

Apply `helmet` with a custom Content Security Policy:

| Directive | Allowed sources |
|-----------|----------------|
| `default-src` | `'self'` |
| `script-src` | `'self'`, `cdn.jsdelivr.net` (Chart.js CDN) |
| `style-src` | `'self'`, `'unsafe-inline'`, `fonts.googleapis.com` |
| `font-src` | `'self'`, `fonts.gstatic.com` |
| `connect-src` | `'self'` |
| `img-src` | `'self'`, `data:` |

CORS is restricted to `ALLOWED_ORIGIN` (defaults to `http://localhost:PORT`).

### Consequences

**Easier:**
- Comprehensive protection against XSS, clickjacking, and MIME sniffing with a single middleware.
- `connect-src: 'self'` ensures the browser can only call the app's own API, blocking exfiltration.

**Harder:**
- Adding new third-party resources (fonts, scripts, images) requires explicitly updating the CSP. This is intentional — every addition is a conscious security decision.
