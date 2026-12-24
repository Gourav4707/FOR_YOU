import {Eye, EyeOff, Search, Shuffle, X} from 'lucide-react';
import {type CSSProperties, useMemo} from 'react';
import {
  type DiscoveredEntry,
  getLanguageMeta,
  REGIONS,
  type RegionFilter,
} from '../data/languages';
import {type MoodTheme} from '../data/themes';

interface LanguageDrawerProps {
  open: boolean;
  theme: MoodTheme;
  entries: DiscoveredEntry[];
  totalInstances: number;
  selectedId: number | null;
  search: string;
  region: RegionFilter;
  hoverEnabled: boolean;
  isTouchDevice: boolean;
  onClose: () => void;
  onSearchChange: (value: string) => void;
  onRegionChange: (region: RegionFilter) => void;
  onSelect: (id: number) => void;
  onSurprise: () => void;
  onToggleHover: () => void;
  onClearSelection: () => void;
}

export function LanguageDrawer({
  open,
  theme,
  entries,
  totalInstances,
  selectedId,
  search,
  region,
  hoverEnabled,
  isTouchDevice,
  onClose,
  onSearchChange,
  onRegionChange,
  onSelect,
  onSurprise,
  onToggleHover,
  onClearSelection,
}: LanguageDrawerProps) {
  const panelStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06), -12px 0 40px rgba(0, 0, 0, 0.45)',
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      const meta = getLanguageMeta(entry.lang);
      if (region !== 'All' && meta.region !== region) return false;
      if (!q) return true;
      return (
        entry.lang.toLowerCase().includes(q) ||
        entry.text.toLowerCase().includes(q) ||
        meta.script.toLowerCase().includes(q) ||
        meta.region.toLowerCase().includes(q) ||
        (meta.pronunciation?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, search, region]);

  return (
    <>
      {/* Mobile backdrop tap-to-close (leaves top of bouquet visible above the bottom sheet) */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-20 bg-black/40 transition-opacity duration-200 motion-reduce:transition-none md:hidden ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        aria-label="Language explorer"
        aria-hidden={!open}
        style={panelStyle}
        className={`fixed right-0 bottom-0 left-0 z-30 flex h-[74dvh] max-h-[82dvh] w-full flex-col rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-300 ease-out motion-reduce:transition-none md:top-0 md:left-auto md:h-full md:max-h-none md:w-full md:max-w-[380px] md:rounded-none md:border-t-0 md:border-l md:pb-0 md:backdrop-blur-xl ${
          open
            ? 'pointer-events-auto translate-y-0 md:translate-x-0 md:translate-y-0'
            : 'pointer-events-none translate-y-full md:translate-x-full md:translate-y-0'
        }`}
      >
        {/* Mobile bottom sheet grab bar */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/25" />
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-4 pt-2.5 pb-3 md:px-5 md:pt-5 md:pb-4">
          <div className="min-w-0">
            <h2 className="font-[var(--font-display)] text-[28px] leading-none font-semibold tracking-wide">
              Languages
            </h2>
            <p className="mt-1.5 text-xs tracking-wide tabular-nums md:mt-2" style={{color: theme.textMuted}}>
              <span>{entries.length} languages</span>
              <span aria-hidden="true" className="mx-1.5 opacity-45">
                ·
              </span>
              <span>{totalInstances.toLocaleString()} phrases in bloom</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close languages panel"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 transition-colors duration-150 hover:border-white/45 hover:bg-white/10 md:h-10 md:w-10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-white/10 px-4 py-3 md:space-y-3 md:px-5 md:py-4">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 opacity-55"
              style={{color: theme.textMuted}}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search language, phrase, or script"
              aria-label="Search languages"
              style={{borderColor: theme.accentBorder, color: theme.textPrimary}}
              className="h-11 w-full rounded-lg border bg-black/30 pr-3 pl-10 text-base placeholder-white/40 transition-colors duration-150 focus:border-white/50 focus:outline-none md:h-10 md:text-sm"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter languages by region"
            className="bouquet-scroll flex items-center gap-1 overflow-x-auto pb-0.5"
          >
            {REGIONS.map((item) => {
              const active = region === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onRegionChange(item)}
                  style={
                    active
                      ? {backgroundColor: theme.accentBg, color: theme.textPrimary}
                      : {color: theme.textMuted}
                  }
                  className={`min-h-[38px] shrink-0 cursor-pointer rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 md:h-8 md:min-h-0 ${
                    active ? '' : 'opacity-80 hover:bg-white/8 hover:opacity-100'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={onSurprise}
              style={{
                borderColor: theme.accentBorder,
                backgroundColor: theme.accentBg,
                color: theme.textPrimary,
              }}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-xs font-medium whitespace-nowrap transition-opacity duration-150 hover:opacity-90 md:h-10"
            >
              <Shuffle className="h-3.5 w-3.5" style={{color: theme.accent}} />
              <span>Surprise me</span>
            </button>

            <div className="flex items-center gap-2">
              {selectedId !== null && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  style={{color: theme.accentSoft}}
                  className="h-11 shrink-0 cursor-pointer px-2.5 text-xs font-medium whitespace-nowrap underline decoration-white/30 underline-offset-4 transition-colors duration-150 hover:text-white md:h-10"
                >
                  Show all
                </button>
              )}
              {!isTouchDevice && (
                <button
                  type="button"
                  onClick={onToggleHover}
                  aria-pressed={hoverEnabled}
                  style={
                    hoverEnabled
                      ? {
                          borderColor: theme.accentBorder,
                          backgroundColor: 'rgba(255,255,255,0.06)',
                          color: theme.textPrimary,
                        }
                      : {borderColor: 'rgba(255,255,255,0.14)', color: theme.textMuted}
                  }
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-white/10 md:h-10"
                >
                  {hoverEnabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>Hover peek</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bouquet-scroll flex-1 overflow-y-auto px-2 py-1.5 md:py-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center md:py-16">
              <p
                className="font-[var(--font-display)] text-2xl"
                style={{color: theme.textPrimary}}
              >
                No matching languages
              </p>
              <p className="mt-1.5 text-xs" style={{color: theme.textMuted}}>
                Try clearing your search or choosing another region.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onRegionChange('All');
                }}
                style={{color: theme.accent}}
                className="mt-4 h-11 cursor-pointer px-4 text-xs font-medium underline decoration-white/35 underline-offset-4 hover:text-white md:h-10"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <ul role="list" className="divide-y divide-white/[0.08]">
              {filtered.map((entry) => {
                const meta = getLanguageMeta(entry.lang);
                const isSelected = selectedId === entry.id;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(entry.id)}
                      aria-pressed={isSelected}
                      style={
                        isSelected
                          ? {backgroundColor: theme.accentBg, color: theme.textPrimary}
                          : {color: theme.textPrimary}
                      }
                      className={`flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors duration-150 ${
                        isSelected ? '' : 'hover:bg-white/[0.07] active:bg-white/[0.11]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          dir={meta.rtl ? 'rtl' : 'ltr'}
                          className="truncate font-[var(--font-display)] text-[21px] leading-snug font-medium"
                        >
                          {entry.text}
                        </p>
                        <p
                          className="mt-0.5 truncate text-xs tracking-wide opacity-80"
                          style={{color: theme.textMuted}}
                        >
                          <span className="font-medium" style={{color: theme.textPrimary}}>
                            {entry.lang}
                          </span>
                          <span aria-hidden="true" className="mx-1.5 opacity-45">
                            ·
                          </span>
                          <span>{meta.script}</span>
                          <span aria-hidden="true" className="mx-1.5 opacity-45">
                            ·
                          </span>
                          <span>{meta.region}</span>
                        </p>
                      </div>
                      <span
                        className="shrink-0 text-xs tabular-nums opacity-70"
                        style={{color: theme.textMuted}}
                      >
                        {entry.count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div
          className="hidden border-t border-white/10 px-5 py-3 text-xs opacity-75 md:block"
          style={{color: theme.textMuted}}
        >
          Click any flower to spotlight its language · Esc clears
        </div>
      </aside>
    </>
  );
}
