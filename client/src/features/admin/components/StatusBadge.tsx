import { Badge } from '../../../components/ui/Badge';
import type { BookingStatus } from '../types';

const STATUS_MAP: Record<
  BookingStatus,
  { label: string; tone: 'success' | 'info' | 'danger' | 'warning' }
> = {
  CONFIRMED: { label: 'Confirmed', tone: 'success' },
  COMPLETED: { label: 'Completed', tone: 'info' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  NO_SHOW: { label: 'No Show', tone: 'warning' }
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const cfg = STATUS_MAP[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}
