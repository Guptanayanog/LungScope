import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  UploadCloud,
  FolderClock,
  FileText,
  User,
  Settings,
  HelpCircle,
  LogOut,
  Bell,
  Menu,
  X,
  Stethoscope,
  Shield,
  ChevronRight,
  ChevronDown,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

const BREADCRUMB_MAP = {
  dashboard: 'Overview',
  analyze: 'New X-ray Analysis',
  scans: 'My Scans',
  reports: 'Reports',
  profile: 'Profile',
  settings: 'Settings',
  help: 'Help & Support',
  doctor: 'Doctor Portal',
  review: 'Scan Review',
  admin: 'Admin Dashboard',
  users: 'User Management',
  'audit-logs': 'Audit Logs',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [aiStatus, setAiStatus] = useState('CHECKING');

  useEffect(() => {
    let active = true;
    async function loadMeta() {
      try {
        const [notifRes, healthRes] = await Promise.allSettled([
          api.get('/users/notifications'),
          api.get('/health'),
        ]);
        if (!active) return;
        if (notifRes.status === 'fulfilled') {
          setNotifications(notifRes.value.data.data.notifications || []);
          setUnreadCount(notifRes.value.data.data.unreadCount || 0);
        }
        if (healthRes.status === 'fulfilled') {
          setAiStatus(healthRes.value.data.data?.aiService?.status || 'UNAVAILABLE');
        } else {
          setAiStatus('UNAVAILABLE');
        }
      } catch (_err) {
        if (active) setAiStatus('UNAVAILABLE');
      }
    }
    loadMeta();
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/users/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (_err) {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isVerifiedDoctor =
    (user?.role === 'doctor' && user?.doctorVerification?.isVerified) || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const patientNav = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/dashboard/analyze', label: 'New X-ray Analysis', icon: UploadCloud },
    { to: '/dashboard/scans', label: 'My Scans', icon: FolderClock },
    { to: '/dashboard/reports', label: 'Reports', icon: FileText },
    { to: '/dashboard/profile', label: 'Profile', icon: User },
    { to: '/dashboard/settings', label: 'Settings', icon: Settings },
    { to: '/dashboard/help', label: 'Help & Support', icon: HelpCircle },
  ];

  const pathSegments = location.pathname.split('/').filter(Boolean);

  const linkStyle = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
      isActive
        ? 'bg-secondary text-white shadow-sm'
        : 'text-slate-300 hover:text-white hover:bg-white/10'
    }`;

  const aiPillStyle =
    aiStatus === 'READY'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : aiStatus === 'DEMO_MODE'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-primary text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-accent">
            <Activity className="w-5 h-5" />
          </div>
          <span className="font-extrabold tracking-tight text-base">
            LungScope <span className="text-accent">AI</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-300 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1.5">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
          Patient Workspace
        </p>
        {patientNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={linkStyle}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        {isVerifiedDoctor && (
          <div className="pt-5">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Clinician Portal
            </p>
            <NavLink to="/doctor" end onClick={() => setSidebarOpen(false)} className={linkStyle}>
              <Stethoscope className="w-4 h-4 shrink-0" />
              <span>Doctor Dashboard</span>
            </NavLink>
          </div>
        )}

        {isAdmin && (
          <div className="pt-5">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Administration
            </p>
            <NavLink to="/admin" end onClick={() => setSidebarOpen(false)} className={linkStyle}>
              <Shield className="w-4 h-4 shrink-0" />
              <span>Admin Dashboard</span>
            </NavLink>
            <NavLink to="/admin/users" onClick={() => setSidebarOpen(false)} className={linkStyle}>
              <User className="w-4 h-4 shrink-0" />
              <span>User Management</span>
            </NavLink>
            <NavLink to="/admin/scans" onClick={() => setSidebarOpen(false)} className={linkStyle}>
              <FolderClock className="w-4 h-4 shrink-0" />
              <span>All Scans</span>
            </NavLink>
            <NavLink to="/admin/audit-logs" onClick={() => setSidebarOpen(false)} className={linkStyle}>
              <FileText className="w-4 h-4 shrink-0" />
              <span>Audit Logs</span>
            </NavLink>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-64 max-w-xs h-full z-10">{SidebarContent}</div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            {/* Breadcrumb navigation */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-sm text-muted truncate">
              <Link to="/dashboard" className="hover:text-ink font-medium">
                LungScope AI
              </Link>
              {pathSegments.map((seg, idx) => (
                <React.Fragment key={`${seg}-${idx}`}>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className={idx === pathSegments.length - 1 ? 'text-ink font-semibold truncate' : ''}>
                    {BREADCRUMB_MAP[seg] || (seg.length > 14 ? 'Details' : seg)}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${aiPillStyle}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  aiStatus === 'READY'
                    ? 'bg-emerald-500'
                    : aiStatus === 'DEMO_MODE'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
              />
              AI: {aiStatus.replace(/_/g, ' ')}
            </span>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs text-secondary hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-muted text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={`p-3.5 cursor-pointer hover:bg-slate-50 ${
                            !n.read ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-ink">{n.title}</p>
                          <p className="text-xs text-muted mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-1.5 hover:bg-slate-50 transition"
              >
                <div className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center text-xs font-bold">
                  {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-ink leading-tight">{user?.fullName}</p>
                  <p className="text-[11px] text-muted capitalize leading-tight">{user?.role}</p>
                </div>
                <ChevronDown className="w-4 h-4 text-muted" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-40">
                  <Link
                    to="/dashboard/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2 text-sm text-ink hover:bg-slate-50"
                  >
                    Profile
                  </Link>
                  <Link
                    to="/dashboard/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2 text-sm text-ink hover:bg-slate-50"
                  >
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-rose-50"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
