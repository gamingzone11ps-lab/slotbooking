import { Check, Gamepad2, MonitorPlay, Users } from 'lucide-react';
import type { PublicConfig, ResourceCode, ResourceItem } from '../types';

interface ResourceSelectorProps {
  resources: ResourceItem[];
  config: PublicConfig;
  selectedCode: ResourceCode;
  onSelect: (code: ResourceCode) => void;
}

export function ResourceSelector({
  resources,
  config,
  selectedCode,
  onSelect
}: ResourceSelectorProps) {
  return (
    <section aria-labelledby="choose-system-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2
          id="choose-system-heading"
          className="text-sm font-semibold uppercase tracking-wider text-zinc-400"
        >
          1. Choose Gaming Setup
        </h2>
        <span className="text-xs text-zinc-500">Pay at counter</span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {resources.map((resource) => {
          const isSelected = resource.code === selectedCode;
          const pricing = config.pricing[resource.code];
          const isGta = resource.code === 'GTA6';

          return (
            <button
              key={resource.code}
              type="button"
              onClick={() => onSelect(resource.code)}
              aria-pressed={isSelected}
              className={`group relative flex flex-col justify-between rounded-2xl border p-4 sm:p-5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40 shadow-lg shadow-emerald-950/30'
                  : 'border-zinc-800 bg-[#12161f] hover:border-zinc-700 hover:bg-[#161b26]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        isSelected
                          ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                          : isGta
                            ? 'border-zinc-700 bg-zinc-800/80 text-emerald-400'
                            : 'border-zinc-700 bg-zinc-800/80 text-cyan-400'
                      }`}
                    >
                      {isGta ? (
                        <MonitorPlay className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        {resource.name}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {isGta ? 'Dedicated GTA VI Console' : '10-Game Collection'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isSelected && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {resource.description}
                </p>

                {!isGta && resource.gameList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {resource.gameList.map((game) => (
                      <span
                        key={game}
                        className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        {game}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-bold text-white">
                    ₹{pricing.basePricePerHour}
                  </span>
                  <span className="text-xs text-zinc-400">/ 1st hr</span>
                  <span className="text-xs text-zinc-500">
                    (+₹{pricing.additionalPersonPricePerHour}/extra person)
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                  <Users className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  Max {resource.maxMembersPerBooking} players
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
