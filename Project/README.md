# CloudWise
## 1. Project overview
CloudWise by Ankit Raj (2503215400027), Problem 2. Summary: Cloud model advisor with cost comparison and scaling simulation.
## 2. System parameters
70% utilisation, minimum 1 instance, 1 hour scale-up delay. Set in `config.js` with the rate card.
## 3. Technical architecture
![diagram](docs/architecture.png)
- Frontend: Next.js on Vercel (PaaS): managed build and hosting.
- Backend: Vercel serverless functions (PaaS, function-as-a-service): scale to zero.
- Database: Neon Postgres (PaaS, managed database): no server to maintain.
- Storage: no object storage needed.
## 4. Proof of zero cost
Vercel Hobby and Neon Free. Confirm before submitting: no card entered, no paid plan started.
## 5. Scaling to 800 users
Vercel adds function instances automatically. The likely first limit is the database (connections and compute on the free plan), or the monthly function quota. The Neon HTTP driver avoids holding connections open. Estimates do not use the database. This has not been load tested.
## 6. Setup and API
`npm install`, copy `.env.example` to `.env.local`, set `DATABASE_URL` and `ROLL_NO`, then `npm run dev`.
- `POST /api/estimate`: returns recommendation, costs, elasticity, mixed plan, break-even. Body:
`{"users":200,"storage":50,"transfer":100,"osControl":false,"onCampus":false,"shared":false,"traffic":[24 numbers]}`
- `POST /api/scenarios` (same body plus `name`) returns `{id}`
- `GET /api/scenarios`, `GET /api/scenarios/{id}`
- `GET /health`
## 7. Important links
Live: TODO. Health: TODO. GitHub: TODO. Video: TODO.
## 8. Declaration
My own submission. AI tools used: Claude (generated the initial code). 
