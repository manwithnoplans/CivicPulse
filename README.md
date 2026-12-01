# CivicPulse

**Know before you go.**

CivicPulse is a community-driven hazard monitoring and urban situational awareness platform built for Nagpur, India. It combines crowdsourced incident reporting, interactive geospatial visualization and machine learning to help people understand local conditions before heading out.

Rather than displaying every submission as a separate hazard, CivicPulse helps identify related reports, highlights concentrations of incidents and compares available road routes against reported hazards.

**Project status:** Functional local MVP · Academic / portfolio project · Not publicly deployed

## Features

| Feature | Description |
| --- | --- |
| City Pulse | Data-grounded city and locality briefings, incident statistics, category filters and recent reports. |
| Interactive hazard map | Real OpenStreetMap geography, category-specific markers, incident details and hotspot overlays. |
| Community reporting | Submit a hazard with a description, severity, locality, map location and optional photograph. |
| NLP classification | Suggest a hazard category from the report description using a lightweight ML classifier or pretrained semantic embeddings. |
| Intelligent incident grouping | Identify nearby, recent, similar reports and allow the user to attach a submission to an existing incident. |
| Hotspot detection | Use DBSCAN to identify spatial concentrations of distinct active incidents. |
| Hazard-aware routing | Search for destinations, compare actual road routes and highlight reported hazards near each route. |
| Community verification | Signed-in users can confirm incidents; the original reporter can mark an incident resolved. |
| Nearby alerts | In-app list of active reported hazards within 2 km of the selected location. |
| Responsive interface | Map-first layout, incident inspector, mobile navigation, account drawer and persistent light/dark themes. |

## Technology stack

| Layer | Technology |
| --- | --- |
| Web application | Next.js 15 (App Router), React 19, TypeScript |
| Interface | CSS, Lucide React |
| Backend | Supabase, PostgreSQL, PostGIS |
| Authentication and media | Supabase Auth, Supabase Storage |
| Mapping | Leaflet, OpenStreetMap |
| Routing and place search | OpenRouteService / HeiGIT, Pelias geocoding |
| ML service | Python, FastAPI, Uvicorn, scikit-learn, NumPy |
| Semantic NLP (optional) | Sentence Transformers, `all-MiniLM-L6-v2` |
| Version control | Git, GitHub |

## Architecture

```mermaid
flowchart TD
    U[Citizen] --> W[Next.js / React web application]
    W --> M[Leaflet / OpenStreetMap]
    W --> S[Supabase]
    S --> A[Authentication]
    S --> D[PostgreSQL / PostGIS]
    S --> P[Photo storage]
    W --> API[Next.js server API routes]
    API --> ML[Python / FastAPI ML service]
    ML --> N[Classification and text similarity]
    API --> R[HeiGIT routing and geocoding]
    W --> G[Hotspot clustering and route risk ranking]
```

Supabase stores persistent community data and enforces access controls. Next.js server endpoints proxy ML, routing and geocoding requests. The routing API key remains server-side. The Python service runs independently of the web application and does not require a separate database.

### Reports and incidents

An **incident** represents a distinct hazard; a **report** represents an individual observation of that hazard. Multiple reports can support a single incident without creating duplicate map markers.

The database contains three main tables:

- `incidents` — hazard category, description, locality, severity, geographic location and lifecycle status.
- `reports` — individual observations, reporter references, coordinates and optional photo paths.
- `verifications` — unique user confirmations for incidents.

PostGIS provides geographic storage and spatial queries. Row Level Security (RLS) and validated database functions protect report submission, confirmation and resolution operations. Authentication identities are managed by Supabase Auth.

## Intelligence and geospatial processing

| Capability | Method |
| --- | --- |
| Baseline classification | Word-level TF-IDF and logistic regression trained on 36 illustrative descriptions. |
| Baseline duplicate ranking | Character n-gram TF-IDF with cosine similarity. |
| Semantic classification and matching | Optional pretrained MiniLM sentence embeddings; category selection uses similarity to reference examples. |
| Incident grouping | Same category, within 150 m and updated within 24 hours; the user reviews potential matches before grouping. |
| Hotspot clustering | DBSCAN with a 500 m neighbourhood and at least 3 distinct incidents. |
| City briefings | Deterministic, extractive summaries derived from the available incident records. No LLM API required. |
| Route comparison | Real road geometries ranked by the severity and freshness of reported hazards within 50 m of the route, then estimated duration. |

ML suggestions are advisory, not verified facts. Similarity scores are not calibrated probabilities. The initial thresholds are heuristic settings, and model performance has not been evaluated against a real-world labelled dataset.

## Getting started

### Prerequisites

- Node.js 22 (recommended) and npm.
- Python 3.11 or newer with compatible dependency wheels; Python 3.13 was used during local development.
- Git.
- A Supabase project for persistent data and authentication.
- An OpenRouteService API key for road routing and place search.
- Internet access for map tiles, hosted APIs and initial dependency/model downloads.

### 1. Clone the repository

```bash
git clone https://github.com/manwithnoplans/CivicPulse.git
cd CivicPulse
npm ci
```

The repository must be accessible to your GitHub account. `npm ci` installs the dependency versions recorded in `package-lock.json`.

### 2. Configure Supabase

Create a project in the [Supabase dashboard](https://supabase.com/dashboard). Open the SQL Editor and execute the following files **in order**, one at a time, for a fresh database:

| SQL file | Purpose |
| --- | --- |
| [`supabase/schema.sql`](supabase/schema.sql) | Enable PostGIS and create tables, spatial index and RLS policies. |
| [`supabase/backend.sql`](supabase/backend.sql) | Configure database functions, explicit access grants and the hazard photo storage bucket. |
| [`supabase/final.sql`](supabase/final.sql) | Enable original-reporter-only incident resolution. |

For an existing CivicPulse database, apply only migrations that have not already been executed. Do not rerun the initial schema against an existing installation.

Under **Authentication → URL Configuration**, set the local Site URL to `http://localhost:3000` and allow that address as a redirect destination. If you use a different local address or port, configure the corresponding URL. Email confirmation may be required before the first sign-in.

### 3. Configure environment variables

Create `.env.local` in the project root using [`.env.example`](.env.example) as a template.

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

macOS / Linux:

```bash
cp .env.example .env.local
```

Open `.env.local` and enter the appropriate values:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
ORS_API_KEY=your_openrouteservice_key
ML_SERVICE_URL=http://127.0.0.1:8000
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe Supabase publishable key. |
| `ORS_API_KEY` | Server-side routing and geocoding credential. |
| `ML_SERVICE_URL` | Optional ML service URL; defaults to `http://127.0.0.1:8000`. |

If Supabase is not configured, the application uses explicitly labelled local demonstration data. With a new Supabase project, the incident database starts empty. If the routing key is omitted, road routing and place search are unavailable.

**Never commit `.env.local`, database passwords or secret/service-role credentials.** Use placeholders in `.env.example`.

### 4. Start the ML service

In a terminal at the project root, create a Python virtual environment and install the lightweight inference dependencies.

**Windows (PowerShell)**

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ml/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn ml.main:app --host 127.0.0.1 --port 8000
```

**macOS / Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r ml/requirements.txt
.venv/bin/python -m uvicorn ml.main:app --host 127.0.0.1 --port 8000
```

Keep the terminal running. Visit [ML health check](http://127.0.0.1:8000/health) or [FastAPI documentation](http://127.0.0.1:8000/docs) to check the service.

#### Optional: enable semantic inference

Stop the ML server before installing the additional dependencies.

Windows:

```powershell
.\.venv\Scripts\python.exe -m pip install -r ml/requirements-semantic.txt
$env:CIVICPULSE_SEMANTIC="1"
.\.venv\Scripts\python.exe -m uvicorn ml.main:app --host 127.0.0.1 --port 8000
```

macOS / Linux:

```bash
.venv/bin/python -m pip install -r ml/requirements-semantic.txt
CIVICPULSE_SEMANTIC=1 .venv/bin/python -m uvicorn ml.main:app --host 127.0.0.1 --port 8000
```

MiniLM model weights download on first inference and run on the CPU. PyTorch and model dependencies can require substantial disk space. The first analysis may time out while the model downloads; retry after it is cached. If inference is unavailable, the web application offers labelled rule-based suggestions.

### 5. Start the web application

In a second terminal at the project root:

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

Keep the ML service and the Next.js application running simultaneously. Browser geolocation requires localhost or HTTPS in typical browsers; manual map selection remains available on a local network.

To check the production build:

```bash
npm run build
```

To serve that build locally:

```bash
npm start
```

Stop the development server first if it is occupying port 3000. Keep the ML service running when using ML features.

## Using CivicPulse

1. **Explore conditions** — open the city briefing or live map and filter reported hazards by category or locality.
2. **Report a hazard** — sign in, describe the hazard, select severity and locality, pin its location and optionally upload a photograph.
3. **Analyze the description** — review the suggested category and matching nearby incidents; choose whether to join an existing incident or create a new one.
4. **Confirm an incident** — use a separate account to corroborate a hazard. Users cannot confirm their own reports.
5. **Plan a journey** — search for a starting point and destination or select two map points; compare returned road routes and their reported-hazard warnings.
6. **Resolve an incident** — as the original reporter, mark it resolved so it no longer appears in active incident views. Historical records are retained.

## Project structure

```text
CivicPulse/
├── app/
│   ├── api/
│   │   ├── geocode/route.ts       # Place search proxy
│   │   ├── intelligence/route.ts  # Local ML proxy
│   │   └── route/route.ts         # Road-routing proxy
│   ├── globals.css               # Responsive design system and themes
│   ├── layout.tsx
│   └── page.tsx
├── components/                  # Map, city briefing, reports, auth and routing UI
├── lib/
│   ├── clustering.ts             # DBSCAN hotspot detection
│   ├── hazards.ts                # Hazard types, distance and summary logic
│   ├── ids.ts                    # UUID generation
│   └── supabase.ts               # Database client and operations
├── ml/
│   ├── main.py                   # FastAPI inference service
│   ├── requirements.txt
│   └── requirements-semantic.txt
├── supabase/
│   ├── schema.sql
│   ├── backend.sql
│   └── final.sql
├── .env.example
├── .gitignore
├── FINAL-CHECKS.md
├── package.json
├── package-lock.json
└── README.md
```

## Testing and known limitations

The Next.js production build passed compilation, linting and TypeScript validation during local development. Authentication, persistent reporting, incident grouping, ML analysis and road routing have been exercised locally. See [FINAL-CHECKS.md](FINAL-CHECKS.md) for the end-to-end acceptance checklist, including additional checks for both themes and mobile layouts.

Before any public release:

- Review dependencies with `npm audit` and resolve known security findings with compatibility testing.
- Validate ML accuracy, matching thresholds, route ranking and hotspot behaviour using representative data.
- Strengthen abuse prevention, moderation and media validation. Uploaded hazard photos are publicly accessible; do not upload private or identifying material.
- Resolve synthetic test incidents and verify permissions with separate user accounts.

Incident updates are refreshed through 20-second polling, not background push notifications. Nearby alerts fall back to the city centre if location access is unavailable. Route alternatives and place search depend on provider coverage, quotas and availability. City summaries are deterministic rather than LLM-generated; the application does not provide live traffic, weather forecasting or official emergency warnings.

## Safety notice

CivicPulse is a community information and decision-support prototype, **not an emergency service or an official source of road closures**. Reported hazards may be incomplete, inaccurate or outdated. A route with no reported hazards is not necessarily safe. Follow official instructions and use appropriate emergency services when required.

## Acknowledgements

Built using Supabase, OpenStreetMap contributors, Leaflet, OpenRouteService / HeiGIT, scikit-learn and Sentence Transformers. The current visual design was adapted from a Google AI Studio prototype; its simulated backend was not imported. The connected application uses real data services and does not require a Gemini API key.

---

**CivicPulse — community observations, geographic intelligence and informed journeys.**
