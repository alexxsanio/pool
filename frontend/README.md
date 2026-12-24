# Research Desk — Next.js frontend

A responsive frontend for the existing FastAPI research service. No search provider or LLM credentials are required by the frontend itself.

## Run locally

1. Run the existing FastAPI application (and Ollama if required):
   ```bash
   uvicorn main:app --reload --port 8000
   ```
2. From this frontend directory, using Node.js 20.19+:
   ```bash
   npm install
   cp .env.example .env.local
   npm run dev
   ```
3. Open http://localhost:3000.

The browser posts to the Next.js route `/meta_search`. That route proxies JSON to `BACKEND_URL + META_SEARCH_PATH`, defaulting to `http://127.0.0.1:8000/meta_search`. The proxy avoids browser CORS restrictions. The saved older backend defines `/google_search`; if running that version, configure `META_SEARCH_PATH=/google_search` in .env.local or rename the FastAPI route. Restart Next.js after changing the environment.

## Interface and API contract

- Prompt (1–500 characters).
- Breadth: 1–10 results.
- Depth: 25–375 approximate words per source.
- Essay: 25–1,500 approximate words.

The backend uses tokens rather than words. The frontend estimates token budgets with `ceil(words * 4 / 3)`, preserving its documented 30–500 source and 30–2,000 essay token ranges. Actual word counts vary by language, model and the material returned.

Example request:

```json
{
  "search_term": "How does dam removal affect river ecosystems?",
  "k": 5,
  "sub_summary_tokens": 147,
  "max_summary_tokens": 800
}
```

The UI supports the new response format: `search_term`, `result_count`, `summarized_results` (an array of summary strings or nulls for unavailable summaries), `hrefs` (an array of URLs), and `summary` (the final essay, nullable). For example:

```json
{
  "search_term": "River restoration",
  "result_count": 2,
  "summarized_results": ["First source summary.", "Second source summary."],
  "hrefs": ["https://example.com/one", "https://example.org/two"],
  "summary": "Final synthesized essay."
}
```

Each source summary starts collapsed. Click its Expand summary button to reveal the Markdown summary; click Collapse summary to hide it again. The link opens the original source. Keep both arrays in the same order, using null for an unavailable summary rather than skipping its position. If array lengths differ, the frontend lists the URLs separately rather than guessing which URL belongs to each summary.

The older response format with `summarized_count` and `results` (title, url, description, summary, status, error) remains compatible. Partial results are retained when the backend returns a synthesis failure with detail.results. 

Requests may take minutes; the proxy waits at most ten minutes. Cancelling stops waiting in the browser, but may not stop ongoing FastAPI/Ollama work. The service is intended for local development; public deployments need authentication, rate limiting, and suitable request deadlines or background jobs.

## Verify
```bash
npm test
npm run typecheck
npm run build
```
