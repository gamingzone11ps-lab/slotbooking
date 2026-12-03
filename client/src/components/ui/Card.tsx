import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-zinc-800 bg-[#12161f] p-4 sm:p-5 shadow-lg shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}
