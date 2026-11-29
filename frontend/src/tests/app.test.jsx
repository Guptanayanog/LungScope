import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../contexts/ToastContext';
import HomePage from '../pages/public/HomePage';
import LoginPage from '../pages/public/LoginPage';
import RegisterPage from '../pages/public/RegisterPage';
import NewAnalysisPage from '../pages/dashboard/NewAnalysisPage';
import ScanResultsPage from '../pages/dashboard/ScanResultsPage';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

const mockUseAuth = vi.fn();

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    },
  };
});

describe('LungScope AI Frontend Test Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: {
        id: 'u1',
        fullName: 'Test Patient',
        email: 'patient@test.com',
        role: 'patient',
        doctorVerification: { isVerified: false },
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    });
  });

  it('renders HomePage hero, supported findings, and medical safety disclaimer', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Smarter Chest Imaging\./i)).toBeInTheDocument();
    expect(screen.getByText(/Medical Decision-Support Disclaimer/i)).toBeInTheDocument();
    expect(screen.getByText(/Pneumothorax/i)).toBeInTheDocument();
  });

  it('validates LoginPage form fields before submitting', async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <LoginPage />
        </ToastProvider>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    });
  });

  it('validates RegisterPage password confirmation and mandatory consent', async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <RegisterPage />
        </ToastProvider>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Jane Doe' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'jane@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Mismatch123' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
    });
  });

  it('rejects unsupported file extensions in NewAnalysisPage', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <NewAnalysisPage />
        </ToastProvider>
      </MemoryRouter>
    );
    const input = screen.getByTestId('xray-file-input');
    const invalidFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [invalidFile] } });
    expect(screen.getByText(/Unsupported file format/i)).toBeInTheDocument();
  });

  it('renders ScanResultsPage scores, Grad-CAM notice, and medical disclaimer safely', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/image/')) {
        return Promise.resolve({ data: new Blob(['img'], { type: 'image/png' }) });
      }
      return Promise.resolve({
        data: {
          data: {
            scan: {
              _id: 'scan123',
              patientReference: 'PAT-TEST01',
              originalFileName: 'chest_pa.png',
              uploadDate: new Date().toISOString(),
              analysisDate: new Date().toISOString(),
              analysisStatus: 'completed',
              modelVersion: '1.0.0',
              isDemoResult: false,
              heatmapStorageKey: 'hm.png',
              heatmapOverlayStorageKey: 'ov.png',
              heatmapTargetFinding: 'Cardiomegaly',
              imageMetadata: { originalFormat: 'PNG', width: 512, height: 512 },
              findings: [
                {
                  name: 'Cardiomegaly',
                  score: 0.82,
                  threshold: 0.5,
                  flagged: true,
                  interpretation: 'Possible finding detected. Requires clinical interpretation.',
                },
              ],
              summary: {
                flaggedFindings: ['Cardiomegaly'],
                unflaggedFindings: ['Pneumothorax'],
                limitations: ['Scores are uncalibrated unless validated.'],
                qualityWarnings: [],
              },
            },
            doctorReviews: [],
          },
        },
      });
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/scans/scan123']}>
        <ToastProvider>
          <Routes>
            <Route path="/dashboard/scans/:id" element={<ScanResultsPage />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Model score: 0\.82/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/NOT a clinically verified disease segmentation/i)).toBeInTheDocument();
    expect(screen.getByText(/Medical Decision-Support Disclaimer/i)).toBeInTheDocument();
  });

  it('enforces role-based navigation links in DashboardLayout', async () => {
    api.get.mockResolvedValue({ data: { data: { notifications: [], unreadCount: 0, aiService: { status: 'READY' } } } });

    // Patient role should NOT see Admin Dashboard or Doctor Dashboard
    const { rerender } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardLayout />
      </MemoryRouter>
    );
    expect(screen.queryByText('Admin Dashboard')).not.toBeInTheDocument();
    expect(screen.queryByText('Doctor Dashboard')).not.toBeInTheDocument();

    // Verified Doctor role sees Doctor Dashboard
    mockUseAuth.mockReturnValue({
      user: {
        id: 'd1',
        fullName: 'Dr. Test',
        role: 'doctor',
        doctorVerification: { isVerified: true },
      },
      logout: vi.fn(),
    });
    rerender(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardLayout />
      </MemoryRouter>
    );
    expect(screen.getByText('Doctor Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Admin Dashboard')).not.toBeInTheDocument();

    // Admin role sees Admin Dashboard
    mockUseAuth.mockReturnValue({
      user: {
        id: 'a1',
        fullName: 'Admin User',
        role: 'admin',
        doctorVerification: { isVerified: false },
      },
      logout: vi.fn(),
    });
    rerender(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardLayout />
      </MemoryRouter>
    );
    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
  });
});
