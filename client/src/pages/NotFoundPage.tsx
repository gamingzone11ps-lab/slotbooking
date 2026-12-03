import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-dvh bg-[#0b0d12] flex items-center justify-center px-4">
      <Card className="w-full max-w-md text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Page Not Found</h1>
        <p className="text-sm text-zinc-400">
          The page you requested does not exist.
        </p>
        <Link to="/" className="block">
          <Button fullWidth>Back to Booking</Button>
        </Link>
      </Card>
    </div>
  );
}
