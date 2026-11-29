# LungScope AI — Deployment Guide

## Option 1: Docker Compose (Recommended)
1. Set strong production secrets in your shell or root `.env`:
   - `JWT_ACCESS_SECRET` (32+ random chars)
   - `JWT_REFRESH_SECRET` (32+ random chars)
   - `AI_SERVICE_API_KEY` (shared secret)
   - `ALLOW_DEMO_MODE=false`
2. Place trained PyTorch weights at `./ai-service/weights/densenet121_chestxray.pth`.
3. Build and start all services:
```bash
docker compose up --build -d
```
4. Seed the initial admin inside the backend container:
```bash
docker compose exec backend npm run seed:admin
```

## Option 2: Separate Cloud / VM Services
- **Frontend**: `npm --prefix frontend run build` -> serve `frontend/dist` behind Nginx, Vercel, or Netlify, proxying `/api` to the Node backend.
- **Backend**: Run `node server.js` behind HTTPS/TLS reverse proxy with `NODE_ENV=production`, MongoDB Atlas URI, and `STORAGE_PROVIDER=s3` (with private S3 bucket & AES-256 encryption).
- **AI Service**: Run `uvicorn main:app --host 0.0.0.0 --port 8000` on a GPU or multi-core CPU instance inside a private VPC network accessible only by the Node backend using `x-api-key`.

## Health Checks
- Backend + DB + AI composite health: `GET /api/health`
- AI Service readiness: `GET /health`
