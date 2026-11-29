const path = require('path');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const aiClient = require('../services/aiClient');

let mongoServer;

// Minimal valid 1x1 PNG binary
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea73581840000000049454e44ae426082',
  'hex'
);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.MONGOMS_DOWNLOAD_DIR =
    process.env.MONGOMS_DOWNLOAD_DIR || path.resolve(__dirname, '../.cache/mongodb-binaries');
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
}, 300000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
}, 30000);

beforeEach(async () => {
  jest.restoreAllMocks();
});

describe('LungScope AI Backend API Integration & Security Tests', () => {
  let patientAToken;
  let patientBToken;
  let doctorToken;
  let doctorUserId;
  let adminToken;
  let scanId;
  let reportId;

  test('Registers patient and rejects self-assignment of admin/verified doctor', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Patient',
      email: 'alice@example.com',
      password: 'Password123',
      role: 'admin',
      requestDoctorRole: true,
      licenseNumber: 'MD-99999',
      acceptedTerms: true,
      acceptedPrivacy: true,
      acceptedMedicalDisclaimer: true,
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.user.role).toBe('patient');
    expect(res.body.data.user.doctorVerification.isVerified).toBe(false);
    expect(res.body.data.accessToken).toBeTruthy();
    patientAToken = res.body.data.accessToken;

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Clone',
      email: 'alice@example.com',
      password: 'Password123',
      acceptedTerms: true,
      acceptedPrivacy: true,
      acceptedMedicalDisclaimer: true,
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  test('Registers second patient and enforces authentication & RBAC', async () => {
    const regB = await request(app).post('/api/auth/register').send({
      fullName: 'Bob Patient',
      email: 'bob@example.com',
      password: 'Password123',
      acceptedTerms: true,
      acceptedPrivacy: true,
      acceptedMedicalDisclaimer: true,
    });
    expect(regB.statusCode).toBe(201);
    patientBToken = regB.body.data.accessToken;

    // Unauthenticated rejected
    const unauth = await request(app).get('/api/scans');
    expect(unauth.statusCode).toBe(401);

    // Patient blocked from admin & doctor portals
    const adminBlocked = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(adminBlocked.statusCode).toBe(403);

    const docBlocked = await request(app)
      .get('/api/doctor/scans')
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(docBlocked.statusCode).toBe(403);
  });

  test('Upload validation rejects missing consent and forged file signatures', async () => {
    const noConsent = await request(app)
      .post('/api/scans/upload')
      .set('Authorization', `Bearer ${patientAToken}`)
      .field('patientUploadConsent', 'false')
      .attach('image', VALID_PNG_BUFFER, { filename: 'chest.png', contentType: 'image/png' });
    expect(noConsent.statusCode).toBe(400);
    expect(noConsent.body.error.code).toBe('UPLOAD_CONSENT_REQUIRED');

    const forged = await request(app)
      .post('/api/scans/upload')
      .set('Authorization', `Bearer ${patientAToken}`)
      .field('patientUploadConsent', 'true')
      .attach('image', Buffer.from('not-a-png'), { filename: 'fake.png', contentType: 'image/png' });
    expect(forged.statusCode).toBe(400);
    expect(forged.body.error.code).toBe('INVALID_FILE_SIGNATURE');
  });

  test('Uploads valid X-ray, enforces ownership, handles MODEL_NOT_CONFIGURED, and generates PDF on success', async () => {
    jest.spyOn(aiClient, 'validateImage').mockResolvedValue({
      valid: true,
      image_metadata: {
        width: 512,
        height: 512,
        original_format: 'PNG',
        color_mode: 'L',
        channels: 1,
        is_dicom: false,
        dicom_metadata: null,
        quality_warnings: [],
        is_suitable_for_model: true,
      },
    });

    const uploadRes = await request(app)
      .post('/api/scans/upload')
      .set('Authorization', `Bearer ${patientAToken}`)
      .field('patientUploadConsent', 'true')
      .attach('image', VALID_PNG_BUFFER, { filename: 'chest_pa.png', contentType: 'image/png' });

    expect(uploadRes.statusCode).toBe(201);
    scanId = uploadRes.body.data.scan._id;

    // Patient B cannot read or delete Patient A's scan
    const forbiddenRead = await request(app)
      .get(`/api/scans/${scanId}`)
      .set('Authorization', `Bearer ${patientBToken}`);
    expect(forbiddenRead.statusCode).toBe(403);

    const forbiddenDelete = await request(app)
      .delete(`/api/scans/${scanId}`)
      .set('Authorization', `Bearer ${patientBToken}`);
    expect(forbiddenDelete.statusCode).toBe(403);

    // Simulate AI service MODEL_NOT_CONFIGURED (503)
    jest.spyOn(aiClient, 'predict').mockRejectedValueOnce({
      response: {
        status: 503,
        data: { detail: { error_code: 'MODEL_NOT_CONFIGURED', message: 'Weights missing' } },
      },
    });
    const unconfiguredRes = await request(app)
      .post(`/api/scans/${scanId}/analyze`)
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(unconfiguredRes.statusCode).toBe(503);
    expect(unconfiguredRes.body.error.code).toBe('MODEL_NOT_CONFIGURED');

    // Simulate valid AI prediction + Grad-CAM response
    const b64Png = VALID_PNG_BUFFER.toString('base64');
    jest.spyOn(aiClient, 'predict').mockResolvedValueOnce({
      status: 'READY',
      is_demo: false,
      model_name: 'densenet121-chestxray',
      model_version: '1.0.0',
      dataset_info: 'NIH ChestX-ray14',
      inference_time_ms: 42.5,
      image_metadata: {
        width: 512,
        height: 512,
        original_format: 'PNG',
        color_mode: 'L',
        channels: 1,
        is_dicom: false,
        dicom_metadata: null,
        quality_warnings: [],
        is_suitable_for_model: true,
      },
      findings: [
        {
          name: 'Cardiomegaly',
          description: 'Enlarged cardiac silhouette',
          score: 0.78,
          threshold: 0.5,
          flagged: true,
          interpretation: 'Possible finding detected. Requires clinical interpretation.',
          evaluation_status: 'RESEARCH_DECISION_SUPPORT',
        },
      ],
      summary: {
        flagged_findings: ['Cardiomegaly'],
        unflagged_findings: ['Atelectasis'],
        limitations: ['Requires clinical interpretation'],
        quality_warnings: [],
        disclaimer: 'Research & decision support only.',
      },
      heatmap_base64: b64Png,
      heatmap_overlay_base64: b64Png,
      heatmap_target_finding: 'Cardiomegaly',
    });

    const analyzeRes = await request(app)
      .post(`/api/scans/${scanId}/analyze`)
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(analyzeRes.statusCode).toBe(200);
    expect(analyzeRes.body.data.scan.analysisStatus).toBe('completed');

    // Generate & download PDF report
    const genReport = await request(app)
      .post(`/api/reports/${scanId}/generate`)
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(genReport.statusCode).toBe(201);
    reportId = genReport.body.data.report._id;

    const dlRes = await request(app)
      .get(`/api/reports/${reportId}/download`)
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(dlRes.statusCode).toBe(200);
    expect(dlRes.headers['content-type']).toContain('application/pdf');
    expect(dlRes.body.slice(0, 4).toString()).toBe('%PDF');
  });

  test('Admin verifies doctor, assigns scan, doctor submits separate clinical review', async () => {
    const adminHash = await bcrypt.hash('AdminPass123', 10);
    await User.create({
      fullName: 'Root Admin',
      email: 'admin@lungscope.ai',
      passwordHash: adminHash,
      role: 'admin',
      accountStatus: 'active',
    });

    const docReg = await request(app).post('/api/auth/register').send({
      fullName: 'Dr. Elena Clinician',
      email: 'elena@hospital.org',
      password: 'Password123',
      requestDoctorRole: true,
      licenseNumber: 'LIC-4421',
      specialty: 'Thoracic Radiology',
      acceptedTerms: true,
      acceptedPrivacy: true,
      acceptedMedicalDisclaimer: true,
    });
    doctorToken = docReg.body.data.accessToken;
    doctorUserId = docReg.body.data.user.id;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@lungscope.ai',
      password: 'AdminPass123',
    });
    adminToken = adminLogin.body.data.accessToken;

    // Verify doctor & assign scan
    const verifyRes = await request(app)
      .put(`/api/admin/users/${doctorUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'doctor', verifyDoctor: true });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.data.user.doctorVerification.isVerified).toBe(true);

    const assignRes = await request(app)
      .put(`/api/admin/scans/${scanId}/assign-doctor`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ doctorId: doctorUserId });
    expect(assignRes.statusCode).toBe(200);

    // Doctor submits separate clinical review
    const reviewRes = await request(app)
      .post('/api/doctor/reviews')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        scanId,
        reviewStatus: 'reviewed',
        humanInterpretation: 'Clinical correlation with PA chest radiograph recommended.',
        reviewNotes: 'Reviewed cardiothoracic ratio.',
      });
    expect(reviewRes.statusCode).toBe(201);

    // Admin audit logs populated
    const auditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.body.data.logs.length).toBeGreaterThan(0);

    // Cleanup scan
    const delRes = await request(app)
      .delete(`/api/scans/${scanId}`)
      .set('Authorization', `Bearer ${patientAToken}`);
    expect(delRes.statusCode).toBe(200);
  });
});
