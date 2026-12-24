import {
  ArrowLeft,
  BookOpen,
  Check,
  Gift,
  Images,
  Link2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {type CSSProperties, useMemo, useRef, useState} from 'react';
import {type AudioSourceMode, DEFAULT_TRACK_NAME} from '../audio/ambientEngine';
import {
  MOOD_THEMES,
  type MoodTheme,
  QUALITY_MODES,
  type QualityMode,
  type ThemeId,
} from '../data/themes';

export type ActivePopover = 'theme' | 'audio' | 'gift' | null;

export interface GiftDraft {
  forName: string;
  fromName: string;
  note: string;
  includeTheme: boolean;
  includeLang: boolean;
}

interface ControlBarProps {
  visible: boolean;
  theme: MoodTheme;
  quality: QualityMode;
  paused: boolean;
  introProgress: number;
  introComplete: boolean;
  audioMode: AudioSourceMode;
  muted: boolean;
  volume: number;
  customTrackName: string | null;
  languageCount: number;
  memoryCount: number;
  selectedLangName: string | null;
  activePopover: ActivePopover;
  giftDraft: GiftDraft;
  drawerOpen: boolean;
  memoriesOpen: boolean;
  particlesEnabled: boolean;
  onPopoverChange: (popover: ActivePopover) => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onSeek: (fraction: number) => void;
  onThemeChange: (id: ThemeId) => void;
  onQualityChange: (mode: QualityMode) => void;
  onToggleParticles: () => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onPickAudioFile: (file: File) => void;
  onUseDefault: () => void;
  onUseAmbient: () => void;
  onGiftDraftChange: (next: GiftDraft) => void;
  onOpenMemories: () => void;
  onOpenLanguages: () => void;
  onBackToGifts?: () => void;
}

export function ControlBar({
  visible,
  theme,
  quality,
  paused,
  introProgress,
  introComplete,
  audioMode,
  muted,
  volume,
  customTrackName,
  languageCount,
  memoryCount,
  selectedLangName,
  activePopover,
  giftDraft,
  drawerOpen,
  memoriesOpen,
  particlesEnabled,
  onPopoverChange,
  onTogglePause,
  onReplay,
  onSeek,
  onThemeChange,
  onQualityChange,
  onToggleParticles,
  onToggleMute,
  onVolumeChange,
  onPickAudioFile,
  onUseDefault,
  onUseAmbient,
  onGiftDraftChange,
  onOpenMemories,
  onOpenLanguages,
  onBackToGifts,
}: ControlBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.search = '';
    if (giftDraft.forName.trim()) url.searchParams.set('for', giftDraft.forName.trim());
    if (giftDraft.fromName.trim()) url.searchParams.set('from', giftDraft.fromName.trim());
    if (giftDraft.note.trim()) url.searchParams.set('note', giftDraft.note.trim());
    if (giftDraft.includeTheme && theme.id !== 'crimson') {
      url.searchParams.set('theme', theme.id);
    }
    if (giftDraft.includeLang && selectedLangName) {
      url.searchParams.set('lang', selectedLangName);
    }
    return url.toString();
  }, [giftDraft, selectedLangName, theme.id]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      setLinkCopied(false);
    }
  };

  const panelStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 18px 44px rgba(0, 0, 0, 0.45)',
  };

  const togglePopover = (target: Exclude<ActivePopover, null>) => {
    onPopoverChange(activePopover === target ? null : target);
  };

  const iconBtnClass =
    'flex h-10 w-8 min-[380px]:w-9 sm:w-10 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70';

  return (
    <div
      className={`fixed top-[max(12px,env(safe-area-inset-top))] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center transition-all duration-300 ease-out motion-reduce:transition-none ${
        drawerOpen || memoriesOpen ? 'md:left-[calc(50%-190px)]' : ''
      } ${
        visible || activePopover !== null
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none -translate-y-2 opacity-0'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPickAudioFile(file);
          e.target.value = '';
        }}
      />

      {/* Unified quiet floating bar */}
      <nav
        aria-label="Bouquet controls"
        style={panelStyle}
        className="flex max-w-[calc(100vw-max(16px,env(safe-area-inset-left)+env(safe-area-inset-right)))] items-center gap-0.5 rounded-full border px-1 py-1 backdrop-blur-md min-[380px]:px-1.5 sm:gap-1 sm:px-2 md:backdrop-blur-xl"
      >
        {onBackToGifts && (
          <>
            <button
              type="button"
              onClick={onBackToGifts}
              aria-label="Back to gifts"
              title="All gifts"
              className={iconBtnClass}
            >
              <ArrowLeft className="h-4 w-4" style={{color: theme.accent}} />
            </button>
            <div aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-white/14 min-[380px]:block" />
          </>
        )}

        <button
          type="button"
          onClick={onTogglePause}
          aria-label={paused ? 'Resume animation' : 'Pause animation'}
          title={paused ? 'Resume' : 'Pause'}
          className={iconBtnClass}
        >
          {paused ? <Play className="h-4 w-4 translate-x-[1px]" /> : <Pause className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onReplay}
          aria-label="Replay bloom animation"
          title="Replay (R)"
          className={iconBtnClass}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {!introComplete && (
          <div className="hidden items-center px-1.5 sm:flex" aria-label="Bloom progress">
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={introProgress}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Scrub bloom timeline"
              style={{color: theme.accent}}
              className="keepsake-slider w-24 md:w-28"
            />
          </div>
        )}

        <div aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-white/14 min-[380px]:block" />

        <button
          type="button"
          onClick={() => togglePopover('theme')}
          aria-expanded={activePopover === 'theme'}
          aria-label="Mood themes and quality"
          title="Mood & quality"
          style={activePopover === 'theme' ? {backgroundColor: theme.accentBg} : undefined}
          className={iconBtnClass}
        >
          <Palette className="h-4 w-4" style={{color: theme.accent}} />
        </button>

        <button
          type="button"
          onClick={onToggleParticles}
          aria-pressed={particlesEnabled}
          aria-label={particlesEnabled ? 'Hide sparkles and petals' : 'Show sparkles and petals'}
          title={particlesEnabled ? 'Hide sparkles & petals' : 'Show sparkles & petals'}
          style={particlesEnabled ? {backgroundColor: theme.accentBg} : undefined}
          className={iconBtnClass}
        >
          <Sparkles
            className={`h-4 w-4 transition-opacity ${particlesEnabled ? 'opacity-100' : 'opacity-55'}`}
            style={particlesEnabled ? {color: theme.accent} : undefined}
          />
        </button>

        <button
          type="button"
          onClick={() => togglePopover('audio')}
          aria-expanded={activePopover === 'audio'}
          aria-label="Sound settings"
          title={muted ? 'Sound muted (M)' : 'Sound & music (M)'}
          style={activePopover === 'audio' ? {backgroundColor: theme.accentBg} : undefined}
          className={iconBtnClass}
        >
          {muted ? (
            <VolumeX className="h-4 w-4 opacity-70" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => togglePopover('gift')}
          aria-expanded={activePopover === 'gift'}
          aria-label="Create shareable gift link"
          title="Share as gift"
          style={activePopover === 'gift' ? {backgroundColor: theme.accentBg} : undefined}
          className={iconBtnClass}
        >
          <Gift className="h-4 w-4" />
        </button>

        <div aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-white/14 min-[380px]:block" />

        <button
          type="button"
          onClick={onOpenMemories}
          aria-expanded={memoriesOpen}
          aria-label="Open flower memories"
          title="Flower memories"
          style={memoriesOpen ? {backgroundColor: theme.accentBg} : undefined}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 min-[380px]:gap-1.5 min-[380px]:px-2.5 sm:px-3 md:h-9"
        >
          <Images className="h-3.5 w-3.5" style={{color: theme.accent}} />
          <span className="hidden sm:inline">Memories</span>
          {memoryCount > 0 && <span className="tabular-nums opacity-75">{memoryCount}</span>}
        </button>

        <button
          type="button"
          onClick={onOpenLanguages}
          aria-expanded={drawerOpen}
          aria-label="Open languages explorer"
          style={drawerOpen ? {backgroundColor: theme.accentBg} : undefined}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 min-[380px]:gap-1.5 min-[380px]:px-2.5 sm:px-3 md:h-9"
        >
          <BookOpen className="h-3.5 w-3.5" style={{color: theme.accent}} />
          <span className="hidden sm:inline">Languages</span>
          <span className="tabular-nums opacity-75">{languageCount}</span>
        </button>
      </nav>

      {/* Popover: Mood themes & adaptive quality */}
      {activePopover === 'theme' && (
        <div
          role="dialog"
          aria-label="Mood themes and quality"
          style={panelStyle}
          className="keepsake-popover mt-2.5 max-h-[calc(100dvh-84px)] w-[min(320px,calc(100vw-24px))] overflow-y-auto rounded-2xl border p-4 backdrop-blur-md md:backdrop-blur-xl"
        >
          <p className="text-[10px] font-medium tracking-[0.22em] uppercase" style={{color: theme.textMuted}}>
            Mood theme
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {MOOD_THEMES.map((item) => {
              const active = item.id === theme.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onThemeChange(item.id)}
                  aria-pressed={active}
                  style={
                    active
                      ? {borderColor: item.accent, backgroundColor: item.accentBg}
                      : {borderColor: 'rgba(255,255,255,0.12)'}
                  }
                  className="flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors duration-150 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/70"
                >
                  <span
                    aria-hidden="true"
                    style={{background: item.swatch}}
                    className="h-5 w-5 shrink-0 rounded-full border border-white/25"
                  />
                  <span className="min-w-0 truncate text-xs font-medium">{item.name}</span>
                </button>
              );
            })}
          </div>

          <div className="my-3.5 h-px bg-white/10" />

          <p className="text-[10px] font-medium tracking-[0.22em] uppercase" style={{color: theme.textMuted}}>
            Rendering quality
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-white/6 p-1">
            {QUALITY_MODES.map((m) => {
              const active = quality === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onQualityChange(m.id)}
                  aria-pressed={active}
                  title={m.detail}
                  style={active ? {backgroundColor: theme.accentBg, color: theme.textPrimary} : undefined}
                  className={`h-9 cursor-pointer rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/70 ${
                    active ? '' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px]" style={{color: theme.textMuted}}>
            {QUALITY_MODES.find((m) => m.id === quality)?.detail}
          </p>

          <div className="my-3.5 h-px bg-white/10" />

          <button
            type="button"
            onClick={onToggleParticles}
            aria-pressed={particlesEnabled}
            style={
              particlesEnabled
                ? {borderColor: theme.accent, backgroundColor: theme.accentBg}
                : {borderColor: 'rgba(255,255,255,0.12)'}
            }
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors duration-150 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/70"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">Sparkles &amp; petals</p>
                <p className="truncate text-[11px] tabular-nums" style={{color: theme.textMuted}}>
                  {theme.particles.label} · {theme.particles.intensity.toFixed(2)}×
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xs font-medium">
              {particlesEnabled ? 'On' : 'Off'}
            </span>
          </button>
        </div>
      )}

      {/* Popover: Audio engine & custom song upload */}
      {activePopover === 'audio' && (
        <div
          role="dialog"
          aria-label="Audio settings"
          style={panelStyle}
          className="keepsake-popover mt-2.5 max-h-[calc(100dvh-84px)] w-[min(300px,calc(100vw-24px))] overflow-y-auto rounded-2xl border p-4 backdrop-blur-md md:backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-medium tracking-[0.22em] uppercase" style={{color: theme.textMuted}}>
              Soundtrack
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-xs font-medium transition-colors duration-150 hover:bg-white/10"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Unmute' : 'Mute'}</span>
            </button>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Music volume"
              style={{color: theme.accent}}
              className="keepsake-slider flex-1"
            />
            <span className="w-9 text-right text-xs tabular-nums opacity-80">
              {Math.round((muted ? 0 : volume) * 100)}%
            </span>
          </div>

          <div className="my-3.5 h-px bg-white/10" />

          <div className="space-y-2">
            <button
              type="button"
              onClick={onUseDefault}
              aria-pressed={audioMode === 'default'}
              style={
                audioMode === 'default'
                  ? {borderColor: theme.accent, backgroundColor: theme.accentBg}
                  : {borderColor: 'rgba(255,255,255,0.12)'}
              }
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs transition-colors duration-150 hover:bg-white/8"
            >
              <span className="truncate font-medium">{DEFAULT_TRACK_NAME}</span>
              {audioMode === 'default' && <Check className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />}
            </button>

            <button
              type="button"
              onClick={onUseAmbient}
              aria-pressed={audioMode === 'ambient'}
              style={
                audioMode === 'ambient'
                  ? {borderColor: theme.accent, backgroundColor: theme.accentBg}
                  : {borderColor: 'rgba(255,255,255,0.12)'}
              }
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-xl border px-3 text-left text-xs transition-colors duration-150 hover:bg-white/8"
            >
              <span className="font-medium">Built-in ambient</span>
              {audioMode === 'ambient' && <Check className="h-3.5 w-3.5" style={{color: theme.accent}} />}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={
                audioMode === 'custom'
                  ? {borderColor: theme.accent, backgroundColor: theme.accentBg}
                  : {borderColor: 'rgba(255,255,255,0.12)'}
              }
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs transition-colors duration-150 hover:bg-white/8"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Upload className="h-3.5 w-3.5 shrink-0 opacity-80" />
                <span className="truncate font-medium">
                  {customTrackName ? customTrackName : 'Upload your own song'}
                </span>
              </span>
              {audioMode === 'custom' && <Check className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />}
            </button>
          </div>
        </div>
      )}

      {/* Popover: Optional gift dedication & shareable link */}
      {activePopover === 'gift' && (
        <div
          role="dialog"
          aria-label="Share as a gift"
          style={panelStyle}
          className="keepsake-popover mt-2.5 max-h-[calc(100dvh-84px)] w-[min(320px,calc(100vw-24px))] overflow-y-auto rounded-2xl border p-4 backdrop-blur-md md:backdrop-blur-xl"
        >
          <p className="font-[var(--font-display)] text-xl leading-none font-semibold">
            Send as a gift
          </p>
          <p className="mt-1 text-xs" style={{color: theme.textMuted}}>
            Add an optional dedication and copy the link to share.
          </p>

          <div className="mt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={40}
                value={giftDraft.forName}
                onChange={(e) => onGiftDraftChange({...giftDraft, forName: e.target.value})}
                placeholder="For (name)"
                aria-label="Recipient name"
                className="h-10 rounded-lg border border-white/15 bg-black/25 px-3 text-base text-white placeholder-white/40 focus:border-white/45 focus:outline-none md:text-xs"
              />
              <input
                type="text"
                maxLength={40}
                value={giftDraft.fromName}
                onChange={(e) => onGiftDraftChange({...giftDraft, fromName: e.target.value})}
                placeholder="From (optional)"
                aria-label="Sender name"
                className="h-10 rounded-lg border border-white/15 bg-black/25 px-3 text-base text-white placeholder-white/40 focus:border-white/45 focus:outline-none md:text-xs"
              />
            </div>

            <textarea
              rows={2}
              maxLength={140}
              value={giftDraft.note}
              onChange={(e) => onGiftDraftChange({...giftDraft, note: e.target.value})}
              placeholder="Write a short note (optional)"
              aria-label="Personal note"
              className="w-full resize-none rounded-lg border border-white/15 bg-black/25 px-3 py-2 text-base text-white placeholder-white/40 focus:border-white/45 focus:outline-none md:text-xs"
            />

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs" style={{color: theme.textMuted}}>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={giftDraft.includeTheme}
                  onChange={(e) =>
                    onGiftDraftChange({...giftDraft, includeTheme: e.target.checked})
                  }
                  style={{accentColor: theme.accent}}
                />
                <span>Include mood</span>
              </label>
              {selectedLangName && (
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={giftDraft.includeLang}
                    onChange={(e) =>
                      onGiftDraftChange({...giftDraft, includeLang: e.target.checked})
                    }
                    style={{accentColor: theme.accent}}
                  />
                  <span>Highlight {selectedLangName}</span>
                </label>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyShareLink}
            style={{backgroundColor: theme.accentBg, borderColor: theme.accentBorder}}
            className="mt-3.5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-opacity duration-150 hover:opacity-90 md:h-10"
          >
            {linkCopied ? (
              <Check className="h-3.5 w-3.5" style={{color: theme.accent}} />
            ) : (
              <Link2 className="h-3.5 w-3.5" style={{color: theme.accent}} />
            )}
            <span>{linkCopied ? 'Link copied' : 'Copy shareable link'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
