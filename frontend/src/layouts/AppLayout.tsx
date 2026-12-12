import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  GraduationCap,
  History,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Mic,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useThemeSettings } from '../context/ThemeSettingsContext';
import { Logo } from '../components/Logo';
import { StatusBadge } from '../components/StatusBadge';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/translator', label: 'Live Translator', icon: Camera },
  { to: '/text-to-sign', label: 'Text to Sign', icon: MessageSquareText },
  { to: '/voice-to-sign', label: 'Voice to Sign', icon: Mic },
  { to: '/learn', label: 'Learn ISL', icon: GraduationCap },
  { to: '/dictionary', label: 'Sign Dictionary', icon: BookOpen },
  { to: '/history', label: 'Translation History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/about', label: 'About', icon: Info },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/translator': 'Live Sign Translator',
  '/text-to-sign': 'Text to Sign',
  '/voice-to-sign': 'Voice to Sign',
  '/learn': 'Learn Indian Sign Language',
  '/dictionary': 'ISL Sign Dictionary',
  '/history': 'Translation History',
  '/settings': 'Settings & Accessibility',
  '/about': 'About SignBridge AI',
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { resolvedTheme, cycleTheme } = useThemeSettings();
  const { session, backendOnline, logout } = useAuth();

  const pageTitle = ROUTE_TITLES[pathname] ?? 'SignBridge AI';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:bg-accent focus:text-white focus:rounded-md text-sm"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-border bg-surface transition-all duration-150 shrink-0 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
        aria-label="Application navigation"
      >
        <div className="h-14 px-4 border-b border-border flex items-center justify-between">
          <Logo to="/" compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-subtle"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent/10 text-accent'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-subtle'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border">
          {!collapsed ? (
            <div className="text-xs text-text-secondary">
              <div className="font-medium text-text-primary">SignBridge AI</div>
              <div>Real-Time ISL Translator</div>
            </div>
          ) : (
            <div className="text-[10px] text-center text-text-secondary font-medium">ISL</div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-surface border-r border-border flex flex-col z-50">
            <div className="h-14 px-4 border-b border-border flex items-center justify-between">
              <Logo to="/" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-md text-text-secondary hover:bg-surface-subtle"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium ${
                        isActive
                          ? 'bg-accent/10 text-accent'
                          : 'text-text-secondary hover:text-text-primary hover:bg-surface-subtle'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 px-4 sm:px-6 border-b border-border bg-surface flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-border text-text-secondary hover:text-text-primary"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-text-primary truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <StatusBadge tone={backendOnline ? 'success' : 'danger'}>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendOnline ? 'bg-success' : 'bg-danger'
                }`}
              />
              <span className="hidden sm:inline">
                {backendOnline ? 'API Connected' : 'API Offline'}
              </span>
            </StatusBadge>

            <button
              type="button"
              onClick={cycleTheme}
              className="p-2 rounded-md border border-border bg-surface hover:bg-surface-subtle text-text-secondary hover:text-text-primary"
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {session.authenticated && session.user ? (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-text-primary px-2.5 py-1 rounded-md bg-surface-subtle border border-border">
                  <User className="w-3.5 h-3.5 text-accent" />
                  {session.user.username}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline-block text-xs text-text-secondary px-2 py-1 rounded-md bg-surface-subtle border border-border">
                  Guest Mode
                </span>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs font-medium text-text-primary hover:bg-surface-subtle"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </Link>
              </div>
            )}
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
