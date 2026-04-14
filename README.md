# bl_serverless

Salesforce sales dashboard, served by a small serverless backend.

It connects to Salesforce, reads your open opportunities, and exposes a clear
web dashboard with:

- Quota attainment and forecast for the current quarter
- Open pipeline by stage (raw + weighted)
- Top open deals (key deals)
- Recently updated opportunities
- 6-month trend of won deals

## Architecture

```
                          +-------------------+
   Browser  -- GET /  --> | Lambda  ui        |  -> public/index.html
                          +-------------------+

   Browser -- GET /api/dashboard --> +---------------------+
                                     | Lambda  dashboard   |
                                     | (aggregates all     |
                                     |  Salesforce calls)  |
                                     +----------+----------+
                                                |
                                                v
                                       +--------+--------+
                                       |  Salesforce     |
                                       |  REST API       |
                                       +-----------------+
```

The dashboard fans out 5 SOQL queries in parallel and caches the response
in-memory for `DASHBOARD_CACHE_TTL` seconds (default 5 min) to keep the UI
snappy and stay well under Salesforce API limits.

Individual endpoints (`/api/deals`, `/api/pipeline`, `/api/progress`) are
also exposed for ad-hoc consumption by Claude or other clients.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Salesforce credentials.
   Either:
   - **User + password + token** (simplest): `SF_USERNAME`, `SF_PASSWORD`,
     `SF_SECURITY_TOKEN`.
   - **OAuth client credentials** (Connected App): `SF_CLIENT_ID`,
     `SF_CLIENT_SECRET`. Leave `SF_USERNAME` empty to force this path.
3. Run locally:
   ```bash
   npm start  # http://localhost:3000
   ```
4. Deploy:
   ```bash
   npm run deploy            # dev
   npm run deploy:prod       # production
   ```

## Endpoints

| Method | Path              | Description                                                            |
|--------|-------------------|------------------------------------------------------------------------|
| GET    | `/`               | Dashboard UI (HTML)                                                    |
| GET    | `/api/dashboard`  | Full aggregated payload (KPIs, pipeline, key deals, recent, trend)     |
| GET    | `/api/deals`      | Top open opportunities (`?limit=10`)                                   |
| GET    | `/api/pipeline`   | Pipeline by stage with weighted forecast                               |
| GET    | `/api/progress`   | Quarter progress vs target (`?target=1000000`)                         |

All endpoints return JSON with `Cache-Control` headers and CORS enabled.

## Customising for your org

The SOQL queries live in `src/salesforce/queries.js` and assume the standard
`Opportunity` object. If you have custom fields or a custom sales process,
edit `OPP_FIELDS` and the per-stage logic there.

## Tests

```bash
npm test
```

Unit tests cover the cache and the formatting helpers. The Salesforce client
itself is exercised by integration testing against your sandbox.
