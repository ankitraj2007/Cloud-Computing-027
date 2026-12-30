# CloudWise

## 1. Project overview
CloudWise by Ankit Raj (2503215400027), Problem 2. Cloud service-model, deployment-model, cost comparison, mixed reserved+burst optimizer, break-even calculator, and 24-hour elasticity simulator at ABES Cloud rates.

## 2. System parameters
Configured in `config.js`:
- **Currency:** INR (`₹`)
- **Target utilization:** 70% (`util: 0.7`)
- **Minimum instances:** 1 (`min: 1`)
- **Scale-up delay:** 1 hour (`scaleDelay: 1`)
- **Billing month:** 30 days / 720 hours (`days: 30`, `hours: 720`)
- **IaaS VMs (per instance-hour):** Small ₹4 (100 RPS), Medium ₹8 (200 RPS), Large ₹16 (400 RPS), 40% reserved discount
- **PaaS:** ₹6/instance-hour (150 RPS)
- **SaaS:** ₹150/user-month (all-inclusive)
- **On-Premise:** ₹2,40,000 upfront over 36 months + ₹3,000/month upkeep (400 RPS cap)
- **Data:** ₹2/GB-month storage, ₹5/GB-month outbound transfer

## 3. Technical architecture
![Architecture diagram](docs/architecture.svg)
- **Frontend & SSR:** Next.js 15 App Router on Render (PaaS Web Service, Node 22).
- **Backend API:** Next.js Route Handlers (`/api/estimate`, `/api/scenarios`, `/api/scenarios/[id]`, `/health`).
- **Database:** Neon Postgres (PaaS managed database) via `@neondatabase/serverless` HTTP driver. The `scenarios` table is created automatically on first DB request.
- **Storage:** No object storage needed.

## 4. Proof of zero cost
Render Free Web Service + Neon Free tier. No credit card required; free Render services spin down after inactivity and wake on the next request.

## 5. Scaling to 800 users
Estimates run completely in memory without hitting Postgres. The likely first bottleneck when saving/loading scenarios at high concurrency is Neon Free compute/quota limits or Render Free single-instance CPU/RAM limits. The Neon HTTP driver avoids holding persistent idle TCP connections. This has not been load tested.

## 6. Setup and API
Local setup (from `Project/`):
```bash
npm install
cp .env.example .env.local
# Set DATABASE_URL (Neon connection string) and ROLL_NO
npm run dev
```

Deploy on Render:
- Connect this repository to Render as a **Blueprint** (uses root `render.yaml`), **or** create a Web Service manually with:
  - **Root Directory:** `Project`
  - **Build Command:** `npm ci && npm run build`
  - **Start Command:** `npm run start`
  - **Health Check Path:** `/health`
  - **Environment Variables:** `DATABASE_URL` (your Neon Postgres URL), `ROLL_NO` (`2503215400027`), `NODE_VERSION` (`22`)

Endpoints:
- `POST /api/estimate` — returns recommendation, cost table, breakdown, elasticity simulation, mixed plan, and break-even analysis. Body:
  `{"users":200,"storage":50,"transfer":100,"osControl":false,"onCampus":false,"shared":false,"traffic":[24 numbers]}`
- `POST /api/scenarios` — same body plus `name`; returns HTTP 201 `{id}`
- `GET /api/scenarios` — returns saved scenario summaries
- `GET /api/scenarios/{id}` — returns full saved scenario
- `GET /health` — health check endpoint (`db`: `connected`, `not_configured`, or `error`)

## 7. Important links
- Live: TODO
- Health: TODO
- GitHub: TODO
- Video: TODO

## 8. Declaration
My own submission. AI tools used: Claude (generated the initial code) and Antigravity (completed structure, backend, UI, and Render deployment config).
