# LungScope AI — AI-Powered Chest X-ray Analysis & Decision-Support Platform

LungScope AI is a full-stack medical AI research and clinical decision-support web platform enabling patients, verified clinicians, and administrators to manage chest X-ray uploads, run PyTorch DenseNet121 multi-label analysis, inspect Grad-CAM visual explanations, and generate structured PDF reports.

> **IMPORTANT MEDICAL SAFETY NOTICE**: LungScope AI is intended strictly for research, educational, and decision-support use. It is **not** an autonomous diagnostic device. AI model scores are not confirmed diagnoses, are not calibrated probabilities unless explicitly validated, and an unflagged result does not rule out disease. Always consult a qualified healthcare professional.

---

## Features
- **Public Portal**: Landing page, About & Responsible AI page, validated Contact form, Login, Registration (with admin-gated physician verification requests), and Password Reset flow.
- **Patient Dashboard**: Real backend metrics & Recharts history charts, Drag-and-drop JPG/JPEG/PNG/DICOM (`.dcm`) uploader, image quality & suitability validation, interactive Grad-CAM viewer (side-by-side, opacity slider, zoom, fullscreen), scan history with search/date/status filters & pagination, downloadable PDF reports, profile/settings, and notifications.
- **Clinician Portal**: Restricted to administrator-verified physicians (`doctor` role + `isVerified=true`); review assigned patient scans and submit independent human interpretations separate from AI outputs.
- **Admin Dashboard**: Platform KPIs, user activation/suspension, physician verification, scan-to-doctor assignment, audit logs, system health, and configuration management.
- **Python AI Inference Service**: FastAPI + PyTorch DenseNet121 (14 thoracic findings), `pydicom` medical image parsing, Grad-CAM explainability, and strict `MODEL_NOT_CONFIGURED` safety when weights are absent (never fabricates clinical predictions).

---

## Technology Stack
- **Frontend**: React 18, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, React Hook Form, Zod
- **Backend**: Node.js, Express.js, MongoDB, Mongoose, JWT + HTTP-only Refresh Cookies, bcryptjs, Multer, Helmet, Express Rate Limit, Zod, PDFKit, Swagger/OpenAPI
- **AI Service**: Python 3, FastAPI, PyTorch, TorchVision, OpenCV, Pillow, NumPy, Scikit-learn, pydicom, Grad-CAM

---

## Project Structure
```text
LungScope/
├── frontend/               # React + Vite + Tailwind CSS SPA
│   ├── src/
│   │   ├── components/     # AuthImage, ProtectedRoute, CommonUI
│   │   ├── contexts/       # AuthContext, ToastContext
│   │   ├── layouts/        # PublicLayout, DashboardLayout
│   │   ├── pages/          # public/, dashboard/, doctor/, admin/
│   │   ├── services/       # Axios client with token refresh
│   │   ├── validation/     # Zod form schemas
│   │   └── tests/          # Vitest + React Testing Library suite
├── backend/                # Node.js + Express + MongoDB REST API
│   ├── config/             # Env, MongoDB, Swagger OpenAPI
│   ├── controllers/        # Auth, User, Scan, Report, Doctor, Admin, Contact
│   ├── middleware/         # JWT auth, RBAC, Zod validator, error handler
│   ├── models/             # Mongoose schemas & indexes
│   ├── routes/             # Express routers
│   ├── services/           # Private storage, AI HTTP client, PDFKit generator
│   ├── utils/              # File magic-byte validator, audit logger, seedAdmin
│   └── tests/              # Jest + Supertest + MongoMemoryServer suite
├── ai-service/             # Python FastAPI + PyTorch DenseNet121 service
│   ├── app/                # api/, models/, preprocessing/, inference/, explainability/, schemas/
│   ├── training/           # Patient-split Dataset, train.py, evaluate.py
│   └── tests/              # Pytest suite
├── docs/                   # API.md, SETUP.md, AI_MODEL.md, SECURITY.md, DEPLOYMENT.md
└── docker-compose.yml
```

---

## Prerequisites & Installation

### Prerequisites
- Node.js 18+ and npm
- Python 3.10–3.14
- MongoDB (local or Atlas)

### 1. Environment Setup
```bash
cp backend/.env.example backend/.env
cp ai-service/.env.example ai-service/.env
cp frontend/.env.example frontend/.env
```
Configure `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `AI_SERVICE_API_KEY`.

### 2. Install Dependencies
```bash
# Node.js backend & React frontend
npm run install:all

# Python AI service
cd ai-service
pip install -r requirements.txt
```

### 3. Model Installation or Training
Place a trained 14-class DenseNet121 checkpoint at `ai-service/weights/densenet121_chestxray.pth` (see [docs/AI_MODEL.md](docs/AI_MODEL.md) for NIH ChestX-ray14 / CheXpert training commands with patient-level leak-free splitting).
- If no checkpoint is present and `ALLOW_DEMO_MODE=false` (default), the AI service safely enters `MODEL_NOT_CONFIGURED` and refuses to fabricate predictions.
- For UI/workflow testing without weights, you may explicitly set `ALLOW_DEMO_MODE=true` in `ai-service/.env` (results will be clearly labeled as uncalibrated demo mode).

### 4. Start Services Locally
```bash
# Terminal 1: Python AI Service (port 8000)
cd ai-service && uvicorn main:app --host 0.0.0.0 --port 8000

# Terminal 2: Node.js Backend (port 5000)
npm --prefix backend run seed:admin
npm --prefix backend run dev

# Terminal 3: React Frontend (port 5173)
npm --prefix frontend run dev
```

---

## Automated Testing
```bash
# Backend API & Security tests (Jest + Supertest + MongoMemoryServer)
npm run test:backend

# Frontend Component, Form, Upload & RBAC tests (Vitest + RTL)
npm run test:frontend

# Python AI Service tests (Pytest)
cd ai-service && pytest -v
```

---

## Documentation
- [API Documentation](docs/API.md) (also live at `http://localhost:5000/api/docs`)
- [Setup Guide](docs/SETUP.md)
- [AI Model & Training Guide](docs/AI_MODEL.md)
- [Security & Privacy Architecture](docs/SECURITY.md)
- [Deployment & Docker Guide](docs/DEPLOYMENT.md)
