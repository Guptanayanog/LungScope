# LungScope AI — Local Setup Guide

## Prerequisites
- **Node.js** 18+ (LTS 20 recommended) and **npm** 9+
- **Python** 3.10–3.14 with `pip`
- **MongoDB** 6.0+ (local MongoDB Community Server or MongoDB Atlas URI)
- Optional: **Docker** & **Docker Compose**

## 1. Configure Environment Files
Copy each `.env.example` to `.env`:
```bash
cp backend/.env.example backend/.env
cp ai-service/.env.example ai-service/.env
cp frontend/.env.example frontend/.env
```
Update `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MONGODB_URI`, and `AI_SERVICE_API_KEY` (matching between `backend/.env` and `ai-service/.env`).

## 2. Install Dependencies
```bash
# Backend & Frontend
npm run install:all

# Python AI Service
cd ai-service
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

## 3. Seed Initial Administrator Account
```bash
npm --prefix backend run seed:admin
```

## 4. Start All Three Services
Open three terminals:
1. **Python AI Service**: `cd ai-service && uvicorn main:app --host 0.0.0.0 --port 8000`
2. **Node.js Backend**: `npm --prefix backend run dev`
3. **React Frontend**: `npm --prefix frontend run dev`

Access the app at `http://localhost:5173` and Swagger API docs at `http://localhost:5000/api/docs`.
