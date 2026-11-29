import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Activity, Menu, X, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function PublicLayout() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navClass = ({ isActive }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-secondary' : 'text-slate-600 hover:text-ink'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-accent shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-primary">LungScope</span>
              <span className="text-lg font-extrabold tracking-tight text-secondary ml-1">AI</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/about" className={navClass}>
              About &amp; Safety
            </NavLink>
            <NavLink to="/contact" className={navClass}>
              Contact
            </NavLink>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-ink">
              Home
            </NavLink>
            <NavLink to="/about" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-ink">
              About &amp; Safety
            </NavLink>
            <NavLink to="/contact" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-ink">
              Contact
            </NavLink>
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    Sign In
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-primary text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5 text-white mb-3">
                <Activity className="w-5 h-5 text-accent" />
                <span className="text-lg font-bold">LungScope AI</span>
              </div>
              <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                AI-powered chest radiograph research and clinical decision-support platform featuring DenseNet121
                multi-label scoring, Grad-CAM visual explanations, and structured PDF reporting.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 text-xs text-accent bg-white/5 border border-white/10 rounded-full px-3 py-1.5">
                <ShieldCheck className="w-4 h-4" />
                Research &amp; Decision-Support Only — Not an Autonomous Diagnostic Device
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-3">Platform</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/" className="hover:text-white">Home</Link></li>
                <li><Link to="/about" className="hover:text-white">AI Methodology</Link></li>
                <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-3">Access</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/login" className="hover:text-white">Sign In</Link></li>
                <li><Link to="/register" className="hover:text-white">Create Account</Link></li>
                <li><Link to="/dashboard" className="hover:text-white">Patient Portal</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-400">
            <p>&copy; {new Date().getFullYear()} LungScope AI. All rights reserved.</p>
            <p>AI predictions require interpretation by a qualified healthcare professional.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
