import { createBrowserRouter } from 'react-router-dom';
import { BookingLandingPage } from '../pages/BookingLandingPage';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminBookingsPage } from '../pages/AdminBookingsPage';
import { AdminCalendarPage } from '../pages/AdminCalendarPage';
import { AdminBlocksPage } from '../pages/AdminBlocksPage';
import { AdminSettingsPage } from '../pages/AdminSettingsPage';
import { AdminAuditLogsPage } from '../pages/AdminAuditLogsPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <BookingLandingPage />
  },
  {
    path: '/admin/login',
    element: <AdminLoginPage />
  },
  {
    path: '/admin',
    element: <AdminDashboardPage />
  },
  {
    path: '/admin/bookings',
    element: <AdminBookingsPage />
  },
  {
    path: '/admin/calendar',
    element: <AdminCalendarPage />
  },
  {
    path: '/admin/blocks',
    element: <AdminBlocksPage />
  },
  {
    path: '/admin/settings',
    element: <AdminSettingsPage />
  },
  {
    path: '/admin/audit-logs',
    element: <AdminAuditLogsPage />
  },
  {
    path: '*',
    element: <NotFoundPage />
  }
]);
