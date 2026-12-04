import QRCode from 'qrcode';
import type { ConfirmedBooking } from '../types';
import { formatReadableDate, formatTime12h } from './dateAndPrice';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function generateBookingPassBlob(
  booking: ConfirmedBooking
): Promise<Blob> {
  const width = 840;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  // Background
  ctx.fillStyle = '#0b0d12';
  ctx.fillRect(0, 0, width, height);

  // Outer Ticket Card
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 28);
  ctx.fillStyle = '#12161f';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#27272a';
  ctx.stroke();

  // Top Emerald Accent Strip
  drawRoundedRect(ctx, 36, 36, width - 72, 12, 6);
  ctx.fillStyle = '#10b981';
  ctx.fill();

  // Header
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.fillText('CONFIRMED BOOKING PASS', 76, 102);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Inter, system-ui, sans-serif';
  ctx.fillText(booking.shop.name || 'Gaming Zone', 76, 152);

  // Reference Box + QR
  drawRoundedRect(ctx, 72, 184, width - 144, 186, 20);
  ctx.fillStyle = '#090b10';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#10b981';
  ctx.stroke();

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.fillText('BOOKING ID', 102, 232);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 44px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(booking.bookingReference, 102, 288);

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '18px Inter, system-ui, sans-serif';
  ctx.fillText('Show this ID at the counter to check in', 102, 334);

  // QR Code for booking reference
  const qrDataUrl = await QRCode.toDataURL(booking.bookingReference, {
    width: 148,
    margin: 1,
    color: { dark: '#0b0d12', light: '#ffffff' }
  });
  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('Failed to load QR image'));
    qrImg.src = qrDataUrl;
  });
  drawRoundedRect(ctx, width - 238, 203, 148, 148, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.drawImage(qrImg, width - 234, 207, 140, 140);

  // Details Rows
  const setupLabel = booking.resourceCode === 'GTA6' ? 'GTA 6' : 'Multi-Game PS';
  const hours = booking.durationMinutes / 60;
  const rows: Array<{ label: string; value: string; accent?: boolean }> = [
    { label: 'Customer', value: `${booking.customer.name} (${booking.customer.phone})` },
    { label: 'Gaming Setup', value: setupLabel },
    ...(booking.selectedGame
      ? [{ label: 'Preferred Game', value: booking.selectedGame }]
      : []),
    {
      label: 'Date',
      value: formatReadableDate(booking.date, booking.shop.timezone)
    },
    {
      label: 'Time Slot',
      value: `${formatTime12h(booking.startTime)} – ${formatTime12h(booking.endTime)} (${hours} ${hours === 1 ? 'hr' : 'hrs'})`
    },
    {
      label: 'Group Size',
      value: `${booking.memberCount} ${booking.memberCount === 1 ? 'person' : 'people'}`
    },
    {
      label: 'Payable at Shop',
      value: `₹${booking.pricing.totalAmount} (INR)`,
      accent: true
    }
  ];

  let y = 432;
  const rowGap = booking.selectedGame ? 72 : 80;
  for (const row of rows) {
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '22px Inter, system-ui, sans-serif';
    ctx.fillText(row.label, 76, y);

    ctx.fillStyle = row.accent ? '#34d399' : '#ffffff';
    ctx.font = row.accent
      ? 'bold 28px Inter, system-ui, sans-serif'
      : '600 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(row.value, width - 76, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(76, y + 22);
    ctx.lineTo(width - 76, y + 22);
    ctx.stroke();

    y += rowGap;
  }

  // Footer
  ctx.fillStyle = '#71717a';
  ctx.font = '18px Inter, system-ui, sans-serif';
  ctx.fillText(
    `${booking.shop.name} · Contact: ${booking.shop.contact}`,
    76,
    height - 76
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to export booking pass image.'));
      }
    }, 'image/png');
  });
}

export async function downloadBookingPass(
  booking: ConfirmedBooking
): Promise<void> {
  const blob = await generateBookingPassBlob(booking);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `GamingZone-${booking.bookingReference}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
