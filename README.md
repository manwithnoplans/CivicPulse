# CivicPulse

Local Next.js application. Existing users: stop dev server, merge this folder into your project without deleting `.env.local` or `node_modules`. Keep the installed package versions if already installed (the package manifest lists minimum compatible ranges). In Supabase SQL Editor run `supabase/backend.sql` after the original `schema.sql`. Do not rerun the original schema on an existing database. Run `npm install` if needed and `npm run dev`.

Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in `.env.local`. The dashboard uses real records when both are configured; otherwise it uses clearly labelled local demo data. The real database begins empty. Sign up, confirm email if required, sign in and submit a report. Public photos should contain no private details. Route planning needs ORS_API_KEY. Classification and candidate matching remain rule-based. A 20-second polling interval refreshes incidents; no push alerts. Not an emergency service. Before public release review abuse controls, photo validation and dependencies.

LAN compatibility update: both report IDs and photo filenames use Web Crypto getRandomValues (no secure-context-only randomUUID). GPS still requires HTTPS or localhost; map selection works on HTTP. Hotspot overlays now use DBSCAN on distinct incident records, not individual supporting reports. No new dependencies or SQL migration for this update.

## Local ML service
No SQL changes. In a second PowerShell terminal from the project root:

```
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ml/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn ml.main:app --host 127.0.0.1 --port 8000
```

The default model is a small supervised TF-IDF/logistic regression classifier trained on 36 illustrative examples, with character TF-IDF duplicate ranking (lexical, not semantic). In Report Hazard, pin the location and enter the description, then click Analyze description. Review suggestions before saving. If the service is down the existing rules remain available and are labelled.

For genuine pretrained semantic inference, stop the ML service and install `ml/requirements-semantic.txt` instead, set `$env:CIVICPULSE_SEMANTIC="1"`, then restart uvicorn. MiniLM downloads on first inference and can require substantial disk space (PyTorch dependencies); do not install if storage is limited. No API key needed. First request may time out while the model downloads; retry once the model is cached. Model scores are similarity, not verified probabilities. No measured real-world accuracy yet. City summaries remain deterministic. No deployment.

## Routing and briefing update
Set ORS_API_KEY in .env.local and restart Next.js. Pick two road points and compare routes. The API retrieves road geometry, falls back to one route when alternatives are rejected, and ranks returned routes by severity and freshness of nearby reports. This is not live traffic or guaranteed hazard avoidance. City briefing is extractive/rule-based, not an LLM. No SQL or additional npm packages required. Optional semantic model setup remains as above.

## Final local update (existing project)
Stop both servers, merge the ZIP into the existing project, preserving `.env.local`, `.venv`, `node_modules` and `package-lock.json`. Run **only `supabase/final.sql`** in the Supabase SQL Editor if the earlier schema and backend migrations have already been applied. This adds an authenticated, original-reporter-only resolution operation; resolved incidents are no longer returned by `list_hazards`. No data is deleted. Open an incident you originally submitted to find Mark resolved.

The road routing endpoint now uses `api.heigit.org/openrouteservice/v2/directions/driving-car/geojson`; place search uses `api.heigit.org/pelias/v1/search` with the existing ORS key. Search requires provider availability and geocoding entitlement; map selection remains available. Place results are biased toward Nagpur, not restricted to city boundaries. The final visual pass retains the original four screens.

Start the ML server in PowerShell (semantic mode, already installed):
```
$env:CIVICPULSE_SEMANTIC="1"
.\.venv\Scripts\python.exe -m uvicorn ml.main:app --host 127.0.0.1 --port 8000
```
In a separate terminal run `npm run dev`. See FINAL-CHECKS.md for a final acceptance test. No public deployment or GitHub changes. Existing dependency audit issues are not automatically fixed; run `npm audit` and resolve them before public deployment.

## Gemini design integration (current build)
The supplied design prototype is a visual reference, not the runtime. This implementation ports the top navigation, amber/slate palette, light/dark themes, map-first incident dossier, city conditions layout, hamburger menu, authentication entry points and mobile tabs into the existing Next.js components. Real Leaflet/OSM geography, Supabase authentication and reports, Python ML, and HeiGIT routing are retained. No simulated corridor graph, synthetic telemetry, demo user accounts or Gemini API is used in connected mode. No new npm or Python dependencies. No new SQL migration: if `final.sql` was already run, do not rerun it. If it was skipped, run it once to enable original-reporter resolution. Start the two services as above. Existing source filenames and ZIP root are preserved.
