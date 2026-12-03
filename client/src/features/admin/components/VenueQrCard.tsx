import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';

export function VenueQrCard({ shopName }: { shopName: string }) {
  const [targetUrl, setTargetUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    if (!targetUrl.trim()) {
      setQrDataUrl('');
      return;
    }

    QRCode.toDataURL(targetUrl.trim(), {
      width: 512,
      margin: 2,
      color: {
        dark: '#0b0d12',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [targetUrl]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'gaming-zone-booking-qr.png';
    a.click();
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2">
        <QrCode className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        <h2 className="text-base font-bold text-white">
          Venue QR Code Poster
        </h2>
      </div>
      <p className="text-xs text-zinc-400">
        Print this QR code only after your final production domain is live (avoid
        temporary preview URLs).
      </p>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex-1 space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="qr-url-input"
              className="block text-xs text-zinc-300"
            >
              Customer Booking URL
            </label>
            <input
              id="qr-url-input"
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://your-domain.example"
              className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!qrDataUrl}
            onClick={handleDownload}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PNG (512×512)
          </Button>
        </div>

        {qrDataUrl && (
          <div className="flex flex-col items-center rounded-2xl bg-white p-3 text-zinc-950 shrink-0 self-start">
            <img
              src={qrDataUrl}
              alt={`QR code for ${shopName} booking page`}
              className="h-36 w-36"
            />
            <span className="mt-1 text-[11px] font-bold tracking-tight">
              {shopName} · Scan to Book
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}
