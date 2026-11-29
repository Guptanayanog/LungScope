# LungScope AI — API Documentation

Interactive Swagger/OpenAPI UI is available at `GET /api/docs` (and OpenAPI JSON at `GET /api/docs.json`) when the Node.js backend is running.

## Base URL
- Development: `http://localhost:5000/api`
- AI Service (internal): `http://localhost:8000`

## Authentication Endpoints (`/api/auth`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register patient or physician applicant (physician role requires admin verification) |
| POST | `/auth/login` | Public | Authenticate and receive short-lived JWT access token + HTTP-only refresh cookie |
| POST | `/auth/refresh` | Cookie | Rotate refresh token and issue new access token |
| POST | `/auth/logout` | Cookie | Revoke refresh token and clear cookie |
| POST | `/auth/forgot-password` | Public | Request password reset token |
| POST | `/auth/reset-password` | Public | Reset password with valid token |
| GET | `/auth/me` | Bearer | Return current user profile |

## User Endpoints (`/api/users`)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/users/profile` | Bearer | Fetch current user profile |
| PUT | `/users/profile` | Bearer | Update profile fields or password |
| DELETE | `/users/account` | Bearer | Delete account and cascade-delete private images & PDF reports |
| GET | `/users/notifications` | Bearer | List user notifications and unread count |
| PUT | `/users/notifications/:id/read` | Bearer | Mark single notification read |
| PUT | `/users/notifications/read-all` | Bearer | Mark all notifications read |

## Scan Endpoints (`/api/scans`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/scans/upload` | Bearer | Multipart upload (`image`, `patientUploadConsent=true`) supporting JPG, JPEG, PNG, DICOM |
| POST | `/scans/:id/analyze` | Bearer | Run PyTorch DenseNet121 inference & Grad-CAM generation |
| GET | `/scans/stats` | Bearer | Real user dashboard counts & time-series chart data |
| GET | `/scans` | Bearer | Paginated scan history with `search`, `status`, `sort`, `fromDate`, `toDate` |
| GET | `/scans/:id` | Bearer | Scan details, 14 finding scores, quality warnings, and doctor reviews |
| GET | `/scans/:id/image/:kind?` | Bearer | Authenticated streaming of private `original`, `heatmap`, or `overlay` |
| DELETE | `/scans/:id` | Bearer | Delete scan, heatmaps, and associated reports |

## Report Endpoints (`/api/reports`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/reports/:scanId/generate` | Bearer | Generate PDFKit decision-support report |
| GET | `/reports` | Bearer | List generated reports for user |
| GET | `/reports/:id` | Bearer | Get report metadata |
| GET | `/reports/:id/download` | Bearer | Stream downloadable PDF binary |

## Doctor Endpoints (`/api/doctor`) — Verified Physicians / Admins Only
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/doctor/patients` | Verified Doctor | List authorized assigned patients |
| GET | `/doctor/scans` | Verified Doctor | List assigned scans |
| POST | `/doctor/reviews` | Verified Doctor | Submit independent human interpretation & review notes |
| GET | `/doctor/reviews` | Verified Doctor | List doctor's submitted reviews |

## Admin Endpoints (`/api/admin`) — Admins Only
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/admin/dashboard` | Admin | Platform counts, AI health, recent errors |
| GET | `/admin/users` | Admin | Paginated user list |
| PUT | `/admin/users/:id/status` | Admin | Activate or suspend user |
| PUT | `/admin/users/:id/role` | Admin | Update user role and verify/approve physician credentials |
| GET | `/admin/scans` | Admin | List all platform scans |
| PUT | `/admin/scans/:id/assign-doctor` | Admin | Assign verified doctor to scan |
| GET | `/admin/audit-logs` | Admin | Query audit trail |
| GET | `/admin/system-health` | Admin | Inspect backend, MongoDB, and AI service status |
| PUT | `/admin/config` | Admin | Update system configuration |

## Python AI Service Endpoints
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | Public | Returns `READY`, `DEMO_MODE`, or `MODEL_NOT_CONFIGURED` |
| GET | `/model-info` | Public | Architecture, version, and 14 canonical labels |
| POST | `/validate-image` | `x-api-key` | Deep Pillow/OpenCV/pydicom validation |
| POST | `/predict` | `x-api-key` | DenseNet121 inference + Grad-CAM (`503 MODEL_NOT_CONFIGURED` if weights absent) |
| POST | `/generate-heatmap` | `x-api-key` | Generate Grad-CAM for a specific target finding |
