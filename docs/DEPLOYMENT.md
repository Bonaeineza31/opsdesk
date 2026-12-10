# OpsDesk deployment

The frontend is a Vite app in `frontend/`; the API is an Express app in `backend/`.
No live deployment URLs are provisioned yet. Replace the example URLs below with
the Render and Vercel URLs created for your deployment.

## Run locally

1. In a terminal, start the API:

   ```sh
   cd backend
   npm ci
   npm run db:setup
   npm start
   ```

   Configure PostgreSQL in `backend/.env` before running `npm run db:setup`.
   The API creates the required test accounts at startup, but does not create
   sample tickets. `GET http://localhost:8080/health` should return
   `{"status":"ok"}`.

2. Keep the API running. In a second terminal, start the frontend:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

   Vite proxies `/api` and `/health` to `http://127.0.0.1:8080`. If account
   creation reports HTTP 502, the API is not reachable; make sure the first
   terminal still shows the backend listening on port 8080.

## Deploy the API to Render

1. Create a Render PostgreSQL database and a Web Service for this repository.
2. Set the Web Service root directory to `backend`, the build command to
   `npm ci`, and the start command to `npm start`.
3. Configure `DATABASE_URL` with the Render database's internal connection URL,
   `NODE_ENV=production`, `JWT_SECRET` with a unique random secret, and
   `CORS_ORIGIN` with the exact Vercel frontend origin.
4. After deployment, verify `https://<render-service>.onrender.com/health`
   returns `{"status":"ok"}`.

## Deploy the frontend to Vercel

1. Import the repository in Vercel and set the project root directory to
   `frontend`.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. Set `VITE_API_BASE_URL` to `https://<render-service>.onrender.com` and redeploy.
4. Add the exact Vercel origin to the Render service's `CORS_ORIGIN` value.

The resulting production origins will be
`https://<your-vercel-project>.vercel.app` and
`https://<render-service>.onrender.com`; update this document when the live
services have been created.
