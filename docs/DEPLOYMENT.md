# OpsDesk deployment

The frontend is a Vite app in `frontend/`; the API is an Express app in `backend/`.
No live deployment URLs are provisioned yet. Replace the example URLs below with
the Render and Vercel URLs created for your deployment.

## Run locally

1. Start the API:

   ```sh
   cd backend
   npm ci
   npm start
   ```

   Without PostgreSQL environment variables, the API uses its in-memory store and
   seeds dummy users and tickets on startup. For persistent local data, configure
   PostgreSQL using `backend/.env.example`.

2. In another terminal, start the frontend:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

   Vite proxies `/api` and `/health` to `http://127.0.0.1:8080`. The demo login
   buttons use the seeded dummy accounts; all records are sample data.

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
