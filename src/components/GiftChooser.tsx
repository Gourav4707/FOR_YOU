import {ArrowRight, Volume2} from 'lucide-react';
import {type CSSProperties} from 'react';
import {MOOD_THEMES, type MoodTheme, type ThemeId} from '../data/themes';
import {bStrokeToSvgD, LETTER_B_STROKES} from './letterBPath';

export const DEFAULT_PORTRAIT_URL =
  '/assets/aistudio/Screenshot_2025-10-09_212752_ae913677.png';

interface GiftChooserProps {
  theme: MoodTheme;
  forName?: string;
  fromName?: string;
  note?: string;
  onSelectBouquet: () => void;
  onSelectPortrait: () => void;
  onThemeChange: (id: ThemeId) => void;
}

export function GiftChooser({
  theme,
  forName,
  fromName,
  note,
  onSelectBouquet,
  onSelectPortrait,
  onThemeChange,
}: GiftChooserProps) {
  const hasDedication = Boolean(forName || note);

  const cardStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 60px rgba(0, 0, 0, 0.48)',
  };

  return (
    <section
      aria-label="Choose your gift"
      className="relative z-10 flex h-[100dvh] w-full flex-col overflow-y-auto px-[max(18px,env(safe-area-inset-left))] pr-[max(18px,env(safe-area-inset-right))] pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] bouquet-scroll sm:px-[max(28px,env(safe-area-inset-left))] sm:pr-[max(28px,env(safe-area-inset-right))] sm:pt-[max(22px,env(safe-area-inset-top))] sm:pb-[max(22px,env(safe-area-inset-bottom))]"
      style={{
        background: `radial-gradient(ellipse 92% 62% at 50% 14%, ${theme.scene.fog} 0%, ${theme.scene.bg} 56%, #030104 100%)`,
      }}
    >
      {/* Ambient zero-cost lighting washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute top-[-12%] left-1/2 h-[54vh] w-[92vw] max-w-[960px] -translate-x-1/2 rounded-full opacity-[0.22]"
          style={{
            background: `radial-gradient(ellipse at center, ${theme.scene.halo} 0%, transparent 68%)`,
          }}
        />
        <div
          className="absolute bottom-[-18%] left-1/2 h-[42vh] w-[86vw] max-w-[820px] -translate-x-1/2 rounded-full opacity-[0.14]"
          style={{
            background: `radial-gradient(ellipse at center, ${theme.scene.floor} 0%, transparent 72%)`,
          }}
        />
        {/* Subtle fine grain vignette without CSS filter cost */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 76% at 50% 50%, transparent 52%, rgba(0,0,0,0.48) 100%)',
          }}
        />
      </div>

      {/* Top quiet header row: Wordmark + Mood selector */}
      <header className="keepsake-fade relative mx-auto flex w-full max-w-5xl items-center justify-between gap-4 border-b border-white/[0.08] pb-3.5 sm:pb-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-4 w-4 shrink-0 opacity-90"
            style={{color: theme.accent}}
          >
            <path
              d="M12 2.5 C13.2 8.2 15.8 10.8 21.5 12 C15.8 13.2 13.2 15.8 12 21.5 C10.8 15.8 8.2 13.2 2.5 12 C8.2 10.8 10.8 8.2 12 2.5 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
            />
            <circle cx="12" cy="12" r="1.4" fill="currentColor" />
          </svg>
          <span
            className="truncate text-[10px] font-medium tracking-[0.26em] uppercase sm:text-[11px]"
            style={{color: theme.textMuted}}
          >
            The language of love
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span
            className="hidden text-[10px] tracking-[0.2em] uppercase opacity-70 sm:inline"
            style={{color: theme.textMuted}}
          >
            {theme.name}
          </span>
          <div
            role="group"
            aria-label="Color mood"
            style={{
              backgroundColor: 'rgba(255,255,255,0.04)',
              borderColor: theme.accentBorder,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1.5 backdrop-blur-sm"
          >
            {MOOD_THEMES.map((item) => {
              const active = item.id === theme.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onThemeChange(item.id)}
                  aria-label={`${item.name} mood`}
                  aria-pressed={active}
                  title={item.name}
                  style={{background: item.swatch}}
                  className={`h-5 w-5 cursor-pointer rounded-full border transition-transform duration-150 sm:h-5.5 sm:w-5.5 ${
                    active
                      ? 'scale-110 border-white/90 shadow-[0_0_10px_rgba(255,255,255,0.28)]'
                      : 'border-white/25 opacity-70 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </header>

      {/* Main editorial centerpiece */}
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center py-5 sm:py-9 lg:py-11">
        <div className="keepsake-rise max-w-2xl text-center">
          {/* Editorial kicker with delicate hairline diamond ornament */}
          <div className="flex items-center justify-center gap-3">
            <span
              aria-hidden="true"
              className="h-px w-8 sm:w-12"
              style={{
                background: `linear-gradient(to right, transparent, ${theme.accentBorder})`,
              }}
            />
            <p
              className="text-[10px] font-medium tracking-[0.28em] uppercase sm:text-[11px]"
              style={{color: theme.textMuted}}
            >
              {forName ? `A keepsake for ${forName}` : 'Two Keepsakes · 117 Languages'}
            </p>
            <span
              aria-hidden="true"
              className="h-px w-8 sm:w-12"
              style={{
                background: `linear-gradient(to left, transparent, ${theme.accentBorder})`,
              }}
            />
          </div>

          <h1
            className="mt-3 font-[var(--font-display)] text-[clamp(38px,8.2vw,74px)] leading-[0.95] font-semibold tracking-[0.015em] sm:mt-4"
            style={{
              color: theme.textPrimary,
              textShadow: `0 0 48px ${theme.accentBorder}`,
            }}
          >
            The language of love
          </h1>

          {hasDedication && note ? (
            <blockquote
              className="mx-auto mt-3.5 max-w-lg border-y border-white/10 py-3 font-[var(--font-display)] text-lg leading-relaxed italic sm:mt-5 sm:py-3.5 sm:text-[22px]"
              style={{color: theme.accentSoft}}
            >
              “{note}”
              {fromName ? (
                <footer
                  className="mt-1.5 text-[11px] not-italic tracking-[0.22em] uppercase"
                  style={{color: theme.textMuted}}
                >
                  — {fromName}
                </footer>
              ) : null}
            </blockquote>
          ) : (
            <p
              className="mx-auto mt-3 max-w-md text-[13px] leading-relaxed sm:mt-4 sm:text-[15px]"
              style={{color: theme.textMuted}}
            >
              A bouquet of blooms and a portrait woven from every way the world says{' '}
              <span
                className="font-[var(--font-display)] text-[1.12em] italic"
                style={{color: theme.textPrimary}}
              >
                I love you
              </span>
              . Choose which gift to unwrap first.
            </p>
          )}
        </div>

        {/* Two heirloom gallery presentation plates */}
        <div className="mt-7 grid w-full max-w-[880px] grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-6">
          {/* Gift I — The 3D Bouquet */}
          <button
            type="button"
            onClick={onSelectBouquet}
            style={cardStyle}
            className="keepsake-rise-1 group relative flex min-h-[270px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left backdrop-blur-md transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:border-white/40 sm:min-h-[360px] sm:p-7 lg:min-h-[390px]"
          >
            {/* Inner heirloom mat hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-xl border border-white/[0.06] transition-colors duration-200 group-hover:border-white/[0.14]"
            />

            {/* Soft radial glow wash (zero GPU blur filter cost) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full opacity-35 transition-opacity duration-300 group-hover:opacity-60"
              style={{
                background: `radial-gradient(circle, ${theme.scene.floor} 0%, transparent 68%)`,
              }}
            />

            {/* Edition index header */}
            <div className="relative flex items-center justify-between gap-3">
              <span
                className="text-[10px] font-medium tracking-[0.26em] uppercase tabular-nums"
                style={{color: theme.textMuted}}
              >
                I <span className="mx-1.5 opacity-40">·</span> 3D Blooming Bouquet
              </span>
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rotate-45 border transition-transform duration-200 group-hover:scale-125"
                style={{borderColor: theme.accent, backgroundColor: theme.accentBg}}
              />
            </div>

            {/* Minimal botanical crest visual */}
            <div className="relative flex flex-1 items-center justify-center py-4 sm:py-6">
              <div className="keepsake-float relative flex h-32 w-32 items-center justify-center sm:h-40 sm:w-40">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-5 rounded-full opacity-40 transition-transform duration-300 group-hover:scale-110"
                  style={{
                    background: `radial-gradient(circle, ${theme.accent} 0%, transparent 66%)`,
                  }}
                />
                {/* Delicate orbital hairline ring */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1 rounded-full border border-white/[0.08] transition-transform duration-500 group-hover:scale-105"
                />
                <svg
                  viewBox="0 0 120 120"
                  aria-hidden="true"
                  className="relative h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
                >
                  <g fill="none" stroke={theme.accent} strokeWidth="1.15" opacity="0.92">
                    <path d="M60 104 C60 80 58 64 60 44" strokeOpacity="0.62" />
                    <path d="M60 84 C45 78 36 67 34 57 C47 57 55 65 60 77" strokeOpacity="0.54" />
                    <path d="M60 79 C75 73 84 62 86 52 C73 52 65 60 60 72" strokeOpacity="0.54" />
                    {/* Outer layered petals */}
                    <path d="M60 18 C45 27 40 46 60 57 C80 46 75 27 60 18 Z" />
                    <path d="M60 57 C40 53 26 38 35 23 C48 23 58 36 60 57 Z" strokeOpacity="0.72" />
                    <path d="M60 57 C80 53 94 38 85 23 C72 23 62 36 60 57 Z" strokeOpacity="0.72" />
                    <path d="M60 57 C43 60 30 49 26 38" strokeOpacity="0.42" />
                    <path d="M60 57 C77 60 90 49 94 38" strokeOpacity="0.42" />
                    <path d="M60 28 C52 34 51 45 60 51 C69 45 68 34 60 28 Z" strokeOpacity="0.5" />
                    <circle
                      cx="60"
                      cy="39"
                      r="6"
                      fill={theme.accent}
                      fillOpacity="0.22"
                      strokeOpacity="0.88"
                    />
                    <circle cx="60" cy="39" r="2.2" fill={theme.textPrimary} fillOpacity="0.88" />
                  </g>
                  {/* Delicate starlight specks */}
                  <circle cx="34" cy="18" r="1.2" fill={theme.textPrimary} opacity="0.75" />
                  <circle cx="88" cy="19" r="1.0" fill={theme.accent} opacity="0.85" />
                  <circle cx="22" cy="49" r="1.1" fill={theme.accent} opacity="0.6" />
                  <circle cx="98" cy="48" r="1.3" fill={theme.textPrimary} opacity="0.65" />
                </svg>
              </div>
            </div>

            {/* Title, deck, and action footer */}
            <div className="relative">
              <h2 className="font-[var(--font-display)] text-[30px] leading-tight font-semibold tracking-wide sm:text-[36px]">
                The Bouquet
              </h2>
              <p
                className="mt-1.5 max-w-[34ch] text-xs leading-relaxed sm:text-[13.5px]"
                style={{color: theme.textMuted}}
              >
                An interactive blooming bouquet shaped from love phrases across the world, with hidden petal memories.
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.09] pt-3.5 sm:mt-5">
                <span
                  className="text-xs font-medium tracking-[0.06em]"
                  style={{color: theme.accent}}
                >
                  Open bouquet
                </span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  style={{color: theme.accent}}
                />
              </div>
            </div>
          </button>

          {/* Gift II — Living Typographic Portrait */}
          <button
            type="button"
            onClick={onSelectPortrait}
            style={cardStyle}
            className="keepsake-rise-2 group relative flex min-h-[270px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left backdrop-blur-md transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:border-white/40 sm:min-h-[360px] sm:p-7 lg:min-h-[390px]"
          >
            {/* Inner heirloom mat hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-xl border border-white/[0.06] transition-colors duration-200 group-hover:border-white/[0.14]"
            />

            {/* Soft golden-rose halo wash (zero GPU blur filter cost) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-16 h-72 w-72 rounded-full opacity-30 transition-opacity duration-300 group-hover:opacity-55"
              style={{
                background: 'radial-gradient(circle, #e8a86b 0%, transparent 68%)',
              }}
            />

            {/* Edition index header */}
            <div className="relative flex items-center justify-between gap-3">
              <span
                className="text-[10px] font-medium tracking-[0.26em] uppercase tabular-nums"
                style={{color: theme.textMuted}}
              >
                II <span className="mx-1.5 opacity-40">·</span> 117-Language Portrait
              </span>
              <span
                className="font-[var(--font-display)] text-sm italic opacity-85"
                style={{color: theme.accentSoft}}
              >
                until it became you
              </span>
            </div>

            {/* Illuminated framed Copperplate calligraphic letter B keeping the portrait a surprise until unwrapped */}
            <div className="relative flex flex-1 items-center justify-center py-4 sm:py-6">
              <div className="keepsake-float relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-5 rounded-full opacity-38 transition-transform duration-300 group-hover:scale-110"
                  style={{
                    background: 'radial-gradient(circle, #e8a86b 0%, transparent 66%)',
                  }}
                />
                {/* Outer gilded frame mat */}
                <div
                  className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border transition-transform duration-500 ease-out group-hover:scale-105"
                  style={{
                    borderColor: theme.accentBorder,
                    background: `radial-gradient(ellipse at 50% 44%, ${theme.accentBg} 0%, rgba(10,4,7,0.95) 78%)`,
                    boxShadow:
                      'inset 0 0 0 4px rgba(255,255,255,0.03), 0 18px 40px rgba(0,0,0,0.55)',
                  }}
                >
                  {/* Inner recessed hairline */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-2 rounded-lg border border-white/[0.12]"
                  />

                  {/* Subtle corner star dots */}
                  <span
                    aria-hidden="true"
                    className="absolute top-3 left-3 h-1 w-1 rounded-full bg-amber-200/75"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-3 right-3 h-1 w-1 rounded-full bg-amber-200/55"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-3 left-3 h-1 w-1 rounded-full bg-amber-200/55"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute right-3 bottom-3 h-1 w-1 rounded-full bg-amber-200/75"
                  />

                  <svg
                    viewBox="-0.58 -0.54 1.16 1.08"
                    aria-hidden="true"
                    className="relative h-[82%] w-[82%] overflow-visible"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {/* Soft warm calligraphic aura */}
                    <g stroke={theme.accent} opacity="0.34">
                      {LETTER_B_STROKES.map((seg, i) => (
                        <path
                          key={`aura-${i}`}
                          d={bStrokeToSvgD(seg)}
                          strokeWidth={0.045 + seg.weight * 0.022}
                        />
                      ))}
                    </g>
                    {/* Crisp luminous ivory-gold Copperplate script */}
                    <g stroke="#fff6ea" opacity="0.96">
                      {LETTER_B_STROKES.map((seg, i) => (
                        <path
                          key={`core-${i}`}
                          d={bStrokeToSvgD(seg)}
                          strokeWidth={0.011 + seg.weight * 0.0145}
                        />
                      ))}
                    </g>
                    {/* Tiny finishing ball terminal at bottom-left curl */}
                    <circle cx="-0.447" cy="0.243" r="0.014" fill="#fff6ea" opacity="0.92" />
                  </svg>

                  {/* Fine engraved horizontal texture */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(to bottom, rgba(10,4,6,0.22) 0px, rgba(10,4,6,0.22) 1px, transparent 1px, transparent 3.5px)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Title, deck, and action footer */}
            <div className="relative">
              <h2 className="font-[var(--font-display)] text-[30px] leading-tight font-semibold tracking-wide sm:text-[36px]">
                The Portrait
              </h2>
              <p
                className="mt-1.5 max-w-[34ch] text-xs leading-relaxed sm:text-[13.5px]"
                style={{color: theme.textMuted}}
              >
                Watch a portrait emerge letter by letter from 117 languages, framed by living flowers. Tap anywhere to read it.
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.09] pt-3.5 sm:mt-5">
                <span
                  className="text-xs font-medium tracking-[0.06em]"
                  style={{color: theme.accent}}
                >
                  Reveal portrait
                </span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  style={{color: theme.accent}}
                />
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Quiet bottom footer with audio cue and creator watermark */}
      <footer className="keepsake-rise-3 relative mx-auto flex w-full max-w-5xl flex-col items-center gap-2 border-t border-white/[0.07] pt-3.5 text-center sm:flex-row sm:justify-between sm:pt-4">
        <p
          className="inline-flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase opacity-70 sm:text-[11px]"
          style={{color: theme.textMuted}}
        >
          <Volume2 className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
          <span>Music begins gently when you open either gift</span>
        </p>

        <p
          className="font-[var(--font-display)] text-[14px] tracking-[0.06em] italic transition-opacity duration-200 hover:opacity-100 sm:text-[15px]"
          style={{color: theme.accentSoft, opacity: 0.88}}
        >
          by Gourav(ekdot_studios)
        </p>
      </footer>
    </section>
  );
}
