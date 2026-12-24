import {ChevronLeft, ChevronRight, Pause, Play, X} from 'lucide-react';
import {type CSSProperties} from 'react';
import {type FlowerMemory, formatFlowerLabel} from '../data/memoryStore';
import {type MoodTheme} from '../data/themes';

interface MemoryTourCardProps {
  theme: MoodTheme;
  memory: FlowerMemory;
  index: number;
  total: number;
  flowerKind: string;
  flowerHero: boolean;
  tourActive: boolean;
  tourPaused: boolean;
  tourProgress: number;
  drawerOpen: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggleTourPlay: () => void;
  onClose: () => void;
}

export function MemoryTourCard({
  theme,
  memory,
  index,
  total,
  flowerKind,
  flowerHero,
  tourActive,
  tourPaused,
  tourProgress,
  drawerOpen,
  onPrev,
  onNext,
  onToggleTourPlay,
  onClose,
}: MemoryTourCardProps) {
  const cardStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 20px 50px rgba(0, 0, 0, 0.5)',
  };

  return (
    <section
      aria-label={`Memory ${index + 1} of ${total}`}
      style={cardStyle}
      className={`keepsake-popover fixed bottom-[calc(68px+env(safe-area-inset-bottom))] left-1/2 z-20 w-[calc(100%-24px)] max-w-[440px] -translate-x-1/2 overflow-hidden rounded-2xl border backdrop-blur-md md:bottom-5 md:backdrop-blur-xl ${
        drawerOpen
          ? 'hidden md:block md:left-[calc(50%-190px)] md:max-w-[min(440px,calc(100%-412px))]'
          : 'block'
      }`}
    >
      {/* Whisper-thin auto-advance progress bar */}
      {tourActive && (
        <div className="h-0.5 w-full bg-white/10">
          <div
            style={{
              width: `${Math.max(0, Math.min(100, tourProgress * 100))}%`,
              backgroundColor: theme.accent,
            }}
            className="h-full transition-[width] duration-100 ease-linear"
          />
        </div>
      )}

      <div className="flex items-center gap-3.5 px-4 py-3">
        <div
          style={{borderColor: theme.accentBorder}}
          className="h-14 w-14 shrink-0 overflow-hidden rounded-full border"
        >
          <img
            src={memory.dataUrl}
            alt={memory.caption || `Memory ${index + 1}`}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate font-[var(--font-display)] text-xl leading-tight font-semibold">
            {memory.caption || `Memory ${index + 1}`}
          </p>
          <p className="mt-0.5 truncate text-xs tracking-wide tabular-nums" style={{color: theme.textMuted}}>
            <span>{formatFlowerLabel(flowerKind, flowerHero)}</span>
            <span aria-hidden="true" className="mx-1.5 opacity-45">
              ·
            </span>
            <span>
              {index + 1} of {total}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={tourActive ? 'Stop memories tour' : 'Close memory'}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/18 text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={total <= 1}
            aria-label="Previous memory"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/18 transition-colors duration-150 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 md:h-9 md:w-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={total <= 1}
            aria-label="Next memory"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/18 transition-colors duration-150 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 md:h-9 md:w-9"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTourPlay}
          style={tourActive && !tourPaused ? {backgroundColor: theme.accentBg, borderColor: theme.accentBorder} : undefined}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/18 px-3.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-white/10 md:h-9"
        >
          {tourActive && !tourPaused ? (
            <>
              <Pause className="h-3.5 w-3.5" style={{color: theme.accent}} />
              <span>Pause tour</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" style={{color: theme.accent}} />
              <span>Go through memories</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
