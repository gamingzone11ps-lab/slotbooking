import { Link, useLocation } from 'react-router-dom';
import { Gamepad2, ArrowLeft } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  const location = useLocation();

  return (
    <div className="min-h-dvh bg-[#0b0d12] flex items-center justify-center px-4 py-8">
      <Card className="w-full max-w-md text-center space-y-5 p-6 sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
          <Gamepad2 className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="font-mono text-4xl font-extrabold tracking-tight text-emerald-400">
            404
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Level Not Found
          </h1>
          <p className="text-sm text-zinc-400">
            The route{' '}
            <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-xs text-zinc-300">
              {location.pathname}
            </code>{' '}
            does not exist at Gaming Zone.
          </p>
        </div>

        <Link to="/" className="block">
          <Button size="lg" fullWidth>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Slot Booking
          </Button>
        </Link>
      </Card>
    </div>
  );
}
