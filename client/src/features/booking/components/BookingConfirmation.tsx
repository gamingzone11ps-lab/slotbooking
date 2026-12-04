import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Gamepad2,
  IndianRupee,
  Phone,
  Users
} from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import type { ConfirmedBooking } from '../types';
import { formatReadableDate, formatTime12h } from '../utils/dateAndPrice';
import { downloadBookingPass } from '../utils/bookingPassImage';

interface BookingConfirmationProps {
  booking: ConfirmedBooking;
  onBookAnother: () => void;
}

const autoDownloadedRefs = new Set<string>();

export function BookingConfirmation({
  booking,
  onBookAnother
}: BookingConfirmationProps) {
  const [copied, setCopied] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<
    'idle' | 'downloading' | 'downloaded' | 'error'
  >('idle');

  useEffect(() => {
    if (autoDownloadedRefs.has(booking.bookingReference)) {
      setDownloadStatus('downloaded');
      return;
    }

    autoDownloadedRefs.add(booking.bookingReference);
    setDownloadStatus('downloading');
    downloadBookingPass(booking)
      .then(() => setDownloadStatus('downloaded'))
      .catch(() => setDownloadStatus('error'));
  }, [booking]);

  const handleManualDownload = async () => {
    setDownloadStatus('downloading');
    try {
      await downloadBookingPass(booking);
      setDownloadStatus('downloaded');
    } catch {
      setDownloadStatus('error');
    }
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(booking.bookingReference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  const hours = booking.durationMinutes / 60;
  const setupLabel = booking.resourceCode === 'GTA6' ? 'GTA 6' : 'Multi-Game PS';

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Card className="border-emerald-500/40 bg-gradient-to-b from-emerald-500/10 to-[#12161f] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Slot Reserved!
          </h2>
          <p className="text-sm text-zinc-300">
            Show this booking reference at the{' '}
            <span className="font-semibold text-white">{booking.shop.name}</span>{' '}
            counter when you arrive.
          </p>
        </div>

        {/* Reference Box */}
        <div className="flex items-center justify-between rounded-xl border border-zinc-700/80 bg-zinc-900/90 px-4 py-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Booking Reference
            </p>
            <p className="font-mono text-xl font-bold tracking-wider text-emerald-400">
              {booking.bookingReference}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyRef}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Details */}
        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-zinc-400">
              <Gamepad2 className="h-4 w-4 text-zinc-500" aria-hidden="true" />
              Setup
            </dt>
            <dd className="font-semibold text-white">{setupLabel}</dd>
          </div>

          {booking.selectedGame && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-zinc-400">Preferred Game</dt>
              <dd className="font-medium text-cyan-300">{booking.selectedGame}</dd>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-zinc-400">
              <Calendar className="h-4 w-4 text-zinc-500" aria-hidden="true" />
              Date
            </dt>
            <dd className="font-medium text-white">
              {formatReadableDate(booking.date, booking.shop.timezone)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-zinc-400">
              <Clock className="h-4 w-4 text-zinc-500" aria-hidden="true" />
              Time
            </dt>
            <dd className="font-medium text-white">
              {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)} (
              {hours} {hours === 1 ? 'hr' : 'hrs'})
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-zinc-400">
              <Users className="h-4 w-4 text-zinc-500" aria-hidden="true" />
              Group Size
            </dt>
            <dd className="font-medium text-white">
              {booking.memberCount} {booking.memberCount === 1 ? 'person' : 'people'}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <dt className="font-semibold text-zinc-200">Amount Due at Shop</dt>
            <dd className="flex items-center text-lg font-bold text-emerald-400">
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
              {booking.pricing.totalAmount}
            </dd>
          </div>
        </dl>

        {/* Shop contact & pass download status */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3.5 text-xs text-zinc-300 space-y-2">
          <p className="text-emerald-300/90">
            {downloadStatus === 'downloading'
              ? 'Saving your booking pass PNG...'
              : downloadStatus === 'downloaded'
                ? 'Your booking pass has been downloaded automatically. Present the Booking ID at the counter.'
                : 'Tap "Download Booking Pass" below to save your Booking ID for counter verification.'}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="font-medium text-white">{booking.shop.name}</span>
            <a
              href={`tel:${booking.shop.contact.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:text-emerald-300"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {booking.shop.contact}
            </a>
          </div>
        </div>

        <div className="space-y-2.5">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={downloadStatus === 'downloading'}
            onClick={handleManualDownload}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {downloadStatus === 'downloading'
              ? 'Saving Pass...'
              : 'Download Booking Pass (PNG)'}
          </Button>
          <Button variant="secondary" size="lg" fullWidth onClick={onBookAnother}>
            Book Another Session
          </Button>
        </div>
      </Card>
    </div>
  );
}
