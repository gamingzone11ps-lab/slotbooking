import { Calendar } from 'lucide-react';
import type { DateOption } from '../utils/dateAndPrice';

interface DateStripProps {
  dates: DateOption[];
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
}

export function DateStrip({
  dates,
  selectedDate,
  onSelectDate
}: DateStripProps) {
  return (
    <section aria-labelledby="choose-date-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2
          id="choose-date-heading"
          className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400"
        >
          <Calendar className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          2. Pick a Date
        </h2>
        <span className="text-xs text-zinc-500">Next {dates.length} days</span>
      </div>

      <div
        role="listbox"
        aria-label="Available booking dates"
        className="flex gap-2 overflow-x-auto pb-1 snap-x"
      >
        {dates.map((item) => {
          const isSelected = item.dateStr === selectedDate;
          return (
            <button
              key={item.dateStr}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => onSelectDate(item.dateStr)}
              className={`snap-start flex min-w-[74px] flex-1 flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 transition-all cursor-pointer ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/15 text-white ring-1 ring-emerald-500/40'
                  : item.isClosed
                    ? 'border-zinc-800/60 bg-zinc-900/40 text-zinc-500 hover:border-zinc-700'
                    : 'border-zinc-800 bg-[#12161f] text-zinc-300 hover:border-zinc-700 hover:bg-[#161b26]'
              }`}
            >
              <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                {item.relativeLabel ?? item.shortDay}
              </span>
              <span className="mt-0.5 text-lg font-bold leading-tight">
                {item.dayNumber}
              </span>
              <span className="text-[11px] text-zinc-400">
                {item.isClosed ? 'Closed' : item.monthShort}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
