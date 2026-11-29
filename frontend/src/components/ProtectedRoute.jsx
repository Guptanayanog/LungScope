import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { PageSkeleton } from './CommonUI';

export default function ProtectedRoute({ children, allowedRoles = null, requireVerifiedDoctor = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (
    requireVerifiedDoctor &&
    user.role !== 'admin' &&
    !(user.role === 'doctor' && user.doctorVerification?.isVerified)
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
