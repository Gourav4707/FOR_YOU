import {Check, ChevronLeft, ChevronRight, Copy, X} from 'lucide-react';
import {type CSSProperties, useEffect, useState} from 'react';
import {
  type DiscoveredEntry,
  formatPlantPart,
  getLanguageMeta,
} from '../data/languages';
import {type MoodTheme} from '../data/themes';

interface SpotlightCardProps {
  theme: MoodTheme;
  entry: DiscoveredEntry;
  occurrenceIndex: number;
  occurrenceTotal: number;
  location: {plantKind: string; part: string; hero: boolean} | null;
  drawerOpen: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClear: () => void;
}

export function SpotlightCard({
  theme,
  entry,
  occurrenceIndex,
  occurrenceTotal,
  location,
  drawerOpen,
  onPrev,
  onNext,
  onClear,
}: SpotlightCardProps) {
  const [copied, setCopied] = useState(false);
  const meta = getLanguageMeta(entry.lang);

  useEffect(() => {
    setCopied(false);
  }, [entry.id]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${entry.text} — ${entry.lang}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const cardStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
  };

  return (
    <section
      aria-label={`Spotlighted language: ${entry.lang}`}
      style={cardStyle}
      className={`fixed bottom-[calc(68px+env(safe-area-inset-bottom))] left-1/2 z-20 w-[calc(100%-24px)] max-w-[460px] -translate-x-1/2 rounded-xl border px-4 py-3.5 backdrop-blur-md transition-transform duration-200 ease-out motion-reduce:transition-none sm:px-5 sm:py-4 md:bottom-4 md:backdrop-blur-xl ${
        drawerOpen
          ? 'hidden md:block md:left-[calc(50%-190px)] md:max-w-[min(460px,calc(100%-412px))]'
          : 'block'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p
            dir={meta.rtl ? 'rtl' : 'ltr'}
            className="font-[var(--font-display)] text-[25px] leading-tight font-semibold tracking-wide text-[#fff4f8] sm:text-[32px]"
          >
            {entry.text}
          </p>
          {meta.pronunciation && (
            <p className="mt-0.5 font-[var(--font-display)] text-[15px] italic text-[#f2bfd2]/90 sm:text-base">
              {meta.pronunciation}
            </p>
          )}
          <p className="mt-1.5 text-xs leading-relaxed tracking-wide text-[#e0b2c5]/85 tabular-nums sm:mt-2">
            <span className="font-medium text-[#ffe3ee]">{entry.lang}</span>
            <span aria-hidden="true" className="mx-1.5 text-[#ffaacd]/40">
              ·
            </span>
            <span>{meta.script}</span>
            <span aria-hidden="true" className="mx-1.5 text-[#ffaacd]/40">
              ·
            </span>
            <span>{meta.region}</span>
            {location && (
              <>
                <span aria-hidden="true" className="mx-1.5 text-[#ffaacd]/40">
                  ·
                </span>
                <span>{formatPlantPart(location.plantKind, location.part, location.hero)}</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onClear}
          aria-label="Clear language spotlight"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#ffaacd]/22 text-[#ffd8e6] transition-colors duration-150 hover:border-[#ffaacd]/50 hover:bg-[#ff78b4]/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffaacd] md:h-10 md:w-10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ffaacd]/12 pt-2.5 sm:mt-3.5 sm:pt-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={occurrenceTotal <= 1}
            aria-label="Previous occurrence in bouquet"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-[#ffaacd]/20 text-[#ffe1ec] transition-colors duration-150 hover:border-[#ffaacd]/50 hover:bg-[#ff78b4]/12 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffaacd] md:h-9 md:w-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={occurrenceTotal <= 1}
            aria-label="Next occurrence in bouquet"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-[#ffaacd]/20 text-[#ffe1ec] transition-colors duration-150 hover:border-[#ffaacd]/50 hover:bg-[#ff78b4]/12 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffaacd] md:h-9 md:w-9"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="ml-1 text-xs text-[#d9a9bd]/80 tabular-nums sm:ml-1.5">
            {occurrenceTotal > 0
              ? `${(occurrenceIndex % occurrenceTotal) + 1} of ${occurrenceTotal}`
              : `${entry.count} phrases`}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#ffaacd]/22 px-3.5 text-xs font-medium whitespace-nowrap text-[#ffe3ee] transition-colors duration-150 hover:border-[#ffaacd]/50 hover:bg-[#ff78b4]/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffaacd] md:h-9 md:px-3"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[#ffd3e3]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </section>
  );
}
