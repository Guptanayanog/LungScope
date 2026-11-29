# LungScope AI — Security & Medical Privacy Architecture

## Authentication & Authorization
- **Password Hashing**: `bcryptjs` (cost factor 12).
- **Tokens**: Short-lived JWT access tokens (`15m`, held in memory on the frontend) paired with rotated HTTP-only `SameSite=Lax` refresh cookies (`7d`, SHA-256 hashed in MongoDB).
- **Role-Based Access Control (RBAC)**:
  - Self-registration always assigns `patient`.
  - Physician applicants must provide license details and remain `patient` until an administrator approves them via `PUT /api/admin/users/:id/role`.
  - Doctor portal endpoints enforce `requireVerifiedDoctor`.
  - Scan and report endpoints verify ownership, assigned doctor authorization, or admin role on every request.

## File Upload & Private Medical Storage
- **No Public URLs**: Uploaded X-rays, Grad-CAM heatmaps, and PDF reports are stored in private non-static directories (`backend/storage/private_uploads` and `private_reports`) or configured private S3 storage.
- **Validation**: Extension allowlist (`.jpg`, `.jpeg`, `.png`, `.dcm`), MIME check, binary magic-byte signature verification, size cap (25 MB), and Python OpenCV/Pillow/pydicom decoding.
- **Path Traversal Prevention**: UUID storage keys + `path.basename` + `path.resolve` prefix checks.
- **DICOM PII Protection**: Patient-identifying DICOM tags are never returned in AI service metadata or logs.

## HTTP & API Hardening
- `helmet` security headers, strict `cors` origin allowlist, `express-rate-limit` (including strict limits on `/api/auth`), Zod request validation, centralized error handling hiding internal stack traces in production, and persistent `AuditLog` tracking.
