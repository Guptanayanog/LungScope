const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'LungScope AI REST API',
      version: '1.0.0',
      description:
        'Backend API for LungScope AI Chest X-ray Analysis & Lung Abnormality Decision-Support Platform. ' +
        'All AI predictions are research/decision-support outputs and require clinical interpretation.',
    },
    servers: [{ url: '/api', description: 'API Base Path' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    paths: {
      '/health': {
        get: { summary: 'System health status (Backend, DB, AI Service)', tags: ['System'] },
      },
      '/auth/register': { post: { summary: 'Register a new user account', tags: ['Auth'] } },
      '/auth/login': { post: { summary: 'Authenticate user and issue JWT + refresh cookie', tags: ['Auth'] } },
      '/auth/logout': { post: { summary: 'Logout and revoke refresh token', tags: ['Auth'] } },
      '/auth/refresh': { post: { summary: 'Refresh short-lived access token', tags: ['Auth'] } },
      '/auth/forgot-password': { post: { summary: 'Request password reset token', tags: ['Auth'] } },
      '/auth/reset-password': { post: { summary: 'Reset password using token', tags: ['Auth'] } },
      '/auth/me': { get: { summary: 'Get authenticated user profile', tags: ['Auth'], security: [{ bearerAuth: [] }] } },
      '/users/profile': {
        get: { summary: 'Get user profile', tags: ['Users'], security: [{ bearerAuth: [] }] },
        put: { summary: 'Update user profile', tags: ['Users'], security: [{ bearerAuth: [] }] },
      },
      '/users/account': {
        delete: { summary: 'Delete user account and associated data', tags: ['Users'], security: [{ bearerAuth: [] }] },
      },
      '/scans/upload': {
        post: { summary: 'Upload and validate a chest X-ray (JPG, PNG, or DICOM)', tags: ['Scans'], security: [{ bearerAuth: [] }] },
      },
      '/scans/{id}/analyze': {
        post: { summary: 'Run AI analysis and Grad-CAM heatmap generation on scan', tags: ['Scans'], security: [{ bearerAuth: [] }] },
      },
      '/scans': {
        get: { summary: 'List paginated scans belonging to the current user', tags: ['Scans'], security: [{ bearerAuth: [] }] },
      },
      '/scans/{id}': {
        get: { summary: 'Get scan details and findings', tags: ['Scans'], security: [{ bearerAuth: [] }] },
        delete: { summary: 'Delete a scan and private image files', tags: ['Scans'], security: [{ bearerAuth: [] }] },
      },
      '/reports/{scanId}/generate': {
        post: { summary: 'Generate downloadable PDF analysis report', tags: ['Reports'], security: [{ bearerAuth: [] }] },
      },
      '/reports/{id}': {
        get: { summary: 'Get report metadata', tags: ['Reports'], security: [{ bearerAuth: [] }] },
      },
      '/reports/{id}/download': {
        get: { summary: 'Download generated PDF report', tags: ['Reports'], security: [{ bearerAuth: [] }] },
      },
      '/doctor/patients': {
        get: { summary: 'List authorized patients assigned to doctor', tags: ['Doctor'], security: [{ bearerAuth: [] }] },
      },
      '/doctor/scans': {
        get: { summary: 'List scans assigned for doctor review', tags: ['Doctor'], security: [{ bearerAuth: [] }] },
      },
      '/doctor/reviews': {
        get: { summary: 'List reviews authored by current doctor', tags: ['Doctor'], security: [{ bearerAuth: [] }] },
        post: { summary: 'Submit human clinical review for a scan', tags: ['Doctor'], security: [{ bearerAuth: [] }] },
      },
      '/admin/dashboard': {
        get: { summary: 'Get platform-wide analytics and counts', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
      '/admin/users': {
        get: { summary: 'List all platform users', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
      '/admin/users/{id}/status': {
        put: { summary: 'Activate or suspend a user account', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
      '/admin/users/{id}/role': {
        put: { summary: 'Update user role and doctor verification', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
      '/admin/scans': {
        get: { summary: 'List all platform scans', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
      '/admin/audit-logs': {
        get: { summary: 'Query security and activity audit logs', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
      '/admin/system-health': {
        get: { summary: 'Inspect backend, database, and AI model availability', tags: ['Admin'], security: [{ bearerAuth: [] }] },
      },
    },
  },
  apis: [],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
