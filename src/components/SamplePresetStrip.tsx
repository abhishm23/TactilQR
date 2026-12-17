import type { SamplePreset } from '../types/barcode';
import { SAMPLE_PRESETS } from '../lib/samplePresets';

interface SamplePresetStripProps {
  activePresetId: string | null;
  onSelectPreset: (preset: SamplePreset) => void;
}

export function SamplePresetStrip({
  activePresetId,
  onSelectPreset,
}: SamplePresetStripProps) {
  return (
    <section
      aria-label="One-click studio presets"
      className="border-b border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-3 py-2.5 sm:px-4"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold tracking-[0.09em] text-[var(--ink-secondary)] uppercase">
          00 / Instant Print Presets
        </span>
        <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
          1-Click Offline Fixtures
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {SAMPLE_PRESETS.map((preset) => {
          const selected = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`preset-btn-${preset.id}`}
              onClick={() => onSelectPreset(preset)}
              className={`swiss-btn group flex min-w-0 cursor-pointer flex-col items-start justify-between border px-2.5 py-2 text-left ${
                selected
                  ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-rule)]'
              }`}
            >
              <span
                className={`font-mono text-[9px] font-bold tracking-[0.06em] uppercase ${
                  selected ? 'text-[var(--accent-primary)]' : 'text-[var(--accent-ink)]'
                }`}
              >
                {preset.badge}
              </span>
              <span className="mt-1 line-clamp-1 w-full text-xs font-semibold tracking-[-0.01em]">
                {preset.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
