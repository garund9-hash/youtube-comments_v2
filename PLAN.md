# Technical Implementation Plan: YouTube Comments Analyzer

## Summary of Changes
This document outlines the planning and execution phases for building the full-stack YouTube Comments Analyzer. The primary goal was to create a service that takes a YouTube URL, securely fetches its comments via the YouTube API, analyzes the sentiments and topics via the OpenAI API, and elegantly displays the results on a distinctive, bright-toned frontend UI.

## Implementation Checklist

### Phase 1: Backend Setup & Security
- [x] Initialize Node.js project (`npm init -y`) and install dependencies (`express`, `cors`, `dotenv`, `googleapis`, `openai`, `node-cache`).
- [x] Create `.env` file to securely manage `YOUTUBE_API_KEY` and `OPENAI_API_KEY`. ensuring they are never exposed to the client.
- [x] Set up Express server (`server.js`) with CORS and static file serving.
- [x] Implement the `/api/analyze` POST endpoint to handle incoming video URLs.

### Phase 2: API Integrations & Logic
- [x] Integrate YouTube Data API v3 to fetch the top 100 top-level comments based on relevance.
- [x] Construct an effective prompt for the OpenAI `gpt-4o` model.
- [x] Map OpenAI's JSON response (Summary, Sentiment data, Key Topics, Representative Comments) to the frontend payload.

### Phase 3: Frontend Development (UI/UX)
- [x] Build `index.html` structure (Header, Search Module, Loader, Dashboard Grid).
- [x] Implement initial bright-toned CSS (`style.css`).
- [x] Redesign UI based on the `Frontend-design` skill to provide a premium, editorial aesthetic (Mesh gradient background, `Playfair Display`/`Outfit` typography, Glassmorphism cards).
- [x] Write `script.js` to handle DOM manipulation, form submissions, and API fetch calls.
- [x] Integrate `Chart.js` for rendering the Doughnut chart for sentiment analysis.
- [x] Revert the search module CSS to the cleaner, original horizontal layout based on user feedback.

### Phase 4: Robustness & Refinements
- [x] Implement an in-memory caching system (`node-cache`) with a 1-hour TTL to prevent redundant API calls for previously analyzed videos.
- [x] Add robust error handling in the backend for cases like `403 Forbidden` (comments disabled) or `404 Not Found` (video deleted).
- [x] Implement UX enhancements including dynamic loading text cycles (e.g., "Decoding audience discourse...") and a Dark Mode toggle (saving preferences to Local Storage).
- [x] Implement deeper analysis by extracting 3 representative audience voices mapped by sentiment and rendering them on the UI.
- [x] Create project documentation (`README.md` and `PLAN.md`).

## Potential Side Effects & Considerations
1. **API Quotas:** 
   - YouTube API has a daily quota. Fetching 100 comments per request is relatively inexpensive, but high traffic could exhaust the free tier.
   - OpenAI `gpt-4o` incurs costs per token. The implemented caching (`node-cache`) mitigates duplicate analyses, significantly reducing costs and API limit risks.
2. **Comment Volume/Length:** Very highly engaged videos may have long comment threads. The AI model has a context window limit; thus, capping the fetch to 100 comments balances context richness with token limits.
3. **Memory Usage:** The in-memory cache stores JSON structures. For a very large number of unique video URLs queried within an hour, server RAM usage will incrementally increase. (Can be monitored or replaced with Redis if scaled).
