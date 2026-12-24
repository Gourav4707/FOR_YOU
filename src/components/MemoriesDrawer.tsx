import {ImagePlus, Play, Trash2, X} from 'lucide-react';
import {type CSSProperties, useRef} from 'react';
import {type FlowerMemory, formatFlowerLabel} from '../data/memoryStore';
import {type MoodTheme} from '../data/themes';

export interface MemoryAssignment {
  id: string;
  flowerKind: string;
  flowerHero: boolean;
}

interface MemoriesDrawerProps {
  open: boolean;
  theme: MoodTheme;
  memories: FlowerMemory[];
  assignments: MemoryAssignment[];
  activeMemoryId: string | null;
  tourActive: boolean;
  onClose: () => void;
  onAddFiles: (files: FileList) => void;
  onUpdateCaption: (id: string, caption: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onSelect: (id: string) => void;
  onStartTour: () => void;
}

export function MemoriesDrawer({
  open,
  theme,
  memories,
  assignments,
  activeMemoryId,
  tourActive,
  onClose,
  onAddFiles,
  onUpdateCaption,
  onRemove,
  onClearAll,
  onSelect,
  onStartTour,
}: MemoriesDrawerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const assignmentMap = new Map(assignments.map((a) => [a.id, a]));

  const panelStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06), -12px 0 40px rgba(0, 0, 0, 0.45)',
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) onAddFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-20 bg-black/35 transition-opacity duration-200 motion-reduce:transition-none md:hidden ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        aria-label="Flower memories"
        aria-hidden={!open}
        style={panelStyle}
        className={`fixed right-0 bottom-0 left-0 z-30 flex h-[74dvh] max-h-[82dvh] w-full flex-col rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-300 ease-out motion-reduce:transition-none md:top-0 md:left-auto md:h-full md:max-h-none md:w-full md:max-w-[380px] md:rounded-none md:border-t-0 md:border-l md:pb-0 md:backdrop-blur-xl ${
          open
            ? 'pointer-events-auto translate-y-0 md:translate-x-0 md:translate-y-0'
            : 'pointer-events-none translate-y-full md:translate-x-full md:translate-y-0'
        }`}
      >
        <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/25" />
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-4 pt-2.5 pb-3 md:px-5 md:pt-5 md:pb-4">
          <div className="min-w-0">
            <h2 className="font-[var(--font-display)] text-[26px] leading-none font-semibold tracking-wide md:text-[28px]">
              Memories
            </h2>
            <p className="mt-1.5 text-xs tracking-wide tabular-nums md:mt-2" style={{color: theme.textMuted}}>
              <span>
                {memories.length} {memories.length === 1 ? 'photo' : 'photos'} tucked in bloom
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close memories panel"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 transition-colors duration-150 hover:border-white/45 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 md:h-10 md:w-10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-white/10 px-4 py-3 md:px-5 md:py-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            style={{borderColor: theme.accentBorder, backgroundColor: theme.accentBg}}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-xs font-medium tracking-wide whitespace-nowrap transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
          >
            <ImagePlus className="h-4 w-4" style={{color: theme.accent}} />
            <span>Add photos between petals</span>
          </button>

          {memories.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onStartTour}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/6 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
              >
                <Play className="h-3.5 w-3.5" style={{color: theme.accent}} />
                <span>{tourActive ? 'Restart memories tour' : 'Go through memories'}</span>
              </button>

              <button
                type="button"
                onClick={onClearAll}
                className="h-10 shrink-0 cursor-pointer px-3 text-xs font-medium text-white/65 underline decoration-white/30 underline-offset-4 transition-colors duration-150 hover:text-white"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        <div className="bouquet-scroll flex-1 overflow-y-auto px-3 py-2">
          {memories.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
              <p className="font-[var(--font-display)] text-2xl font-medium">
                Hide memories inside the flowers
              </p>
              <p className="mt-2 max-w-[260px] text-xs leading-relaxed" style={{color: theme.textMuted}}>
                Photos nestle organically in a petal pattern between the “I Love You” phrases without
                breaking the blooms. Zoom in to discover them—or press Go through memories to glide
                through every photo automatically.
              </p>
            </div>
          ) : (
            <ul role="list" className="divide-y divide-white/10">
              {memories.map((mem, idx) => {
                const asgn = assignmentMap.get(mem.id);
                const flowerName = asgn ? formatFlowerLabel(asgn.flowerKind, asgn.flowerHero) : 'Bloom';
                const active = activeMemoryId === mem.id;
                return (
                  <li
                    key={mem.id}
                    className={`flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors duration-150 ${
                      active ? 'bg-white/8' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(mem.id)}
                      aria-label={`Zoom to memory ${idx + 1} in ${flowerName}`}
                      className="h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-full border border-white/25 transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
                    >
                      <img
                        src={mem.dataUrl}
                        alt={mem.caption || `Memory ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        maxLength={60}
                        value={mem.caption}
                        onChange={(e) => onUpdateCaption(mem.id, e.target.value)}
                        placeholder={`Memory ${idx + 1} (add caption)`}
                        aria-label={`Caption for memory ${idx + 1}`}
                        className="w-full truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 text-base text-white placeholder-white/40 transition-colors focus:border-white/25 focus:bg-black/25 focus:outline-none md:text-sm"
                      />
                      <p className="px-1.5 text-[11px] tracking-wide tabular-nums" style={{color: theme.textMuted}}>
                        <span>{flowerName}</span>
                        <span aria-hidden="true" className="mx-1.5 opacity-45">
                          ·
                        </span>
                        <span>Photo {idx + 1}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemove(mem.id)}
                      aria-label={`Remove memory ${idx + 1}`}
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="hidden border-t border-white/10 px-5 py-3 text-xs" style={{color: theme.textMuted}}>
          Photos are stored privately in this browser · Zoom into any flower to reveal them
        </div>
      </aside>
    </>
  );
}
