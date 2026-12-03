import { useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, useNavigate } from 'react-router-dom';
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  ExternalLink,
  Gamepad2,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings
} from 'lucide-react';
import { useAdminLogout, useAdminMe } from '../hooks/useAdminQueries';
import { ChangePasswordModal } from './ChangePasswordModal';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck, end: false },
  { to: '/admin/calendar', label: 'Calendar', icon: CalendarDays, end: false },
  { to: '/admin/blocks', label: 'Blocks', icon: Ban, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: History, end: false }
];

export function AdminShell({ children }: { children: ReactNode }) {
  const meQuery = useAdminMe();
  const logoutMutation = useAdminLogout();
  const navigate = useNavigate();
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  if (meQuery.isLoading) {
    return (
      <div className="min-h-dvh bg-[#0b0d12] flex items-center justify-center text-sm text-zinc-400">
        Verifying admin session...
      </div>
    );
  }

  if (meQuery.isError || !meQuery.data) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    await logoutMutation.mutateAsync().catch(() => undefined);
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-[#0b0d12] text-zinc-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-zinc-800 lg:bg-[#10141c] lg:sticky lg:top-0 lg:h-dvh">
        <div className="flex items-center gap-2.5 border-b border-zinc-800 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
            <Gamepad2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Gaming Zone</p>
            <p className="text-[11px] text-zinc-400">
              Admin · {meQuery.data.username}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-zinc-800 p-3">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200"
          >
            <span>Customer Booking Page</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setShowPasswordModal(true)}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800/70 cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            Change Password
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content + Mobile Header */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-20 border-b border-zinc-800 bg-[#0b0d12]/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <Gamepad2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <span className="text-sm font-bold text-white">GZ Admin</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPasswordModal(true)}
                aria-label="Change password"
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-rose-300"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <nav
            className="flex gap-1.5 overflow-x-auto px-4 pb-2.5"
            aria-label="Admin mobile navigation"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
          {children}
        </main>
      </div>

      {showPasswordModal && (
        <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />
      )}
    </div>
  );
}
