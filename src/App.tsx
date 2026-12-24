/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {Play, X} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {type AudioSourceMode, BouquetAudioEngine} from './audio/ambientEngine';
import {
  type ActivePopover,
  ControlBar,
  type GiftDraft,
} from './components/ControlBar';
import {GiftChooser} from './components/GiftChooser';
import {LanguageDrawer} from './components/LanguageDrawer';
import {
  MemoriesDrawer,
  type MemoryAssignment,
} from './components/MemoriesDrawer';
import {MemoryTourCard} from './components/MemoryTourCard';
import {createStarTrailEmitter, ParticleOverlay} from './components/ParticleOverlay';
import {PortraitGift} from './components/PortraitGift';
import {SpotlightCard} from './components/SpotlightCard';
import {
  type DiscoveredEntry,
  formatPlantPart,
  getLanguageMeta,
  type HoverMatch,
  type RegionFilter,
} from './data/languages';
import {
  clearAllMemories,
  deleteMemory,
  type FlowerMemory,
  loadMemories,
  resizePhotoFile,
  saveMemory,
} from './data/memoryStore';
import {
  getThemeById,
  type QualityMode,
  type SceneThemeConfig,
  type ThemeId,
} from './data/themes';

interface FlyResult {
  part: string;
  plantKind: string;
  hero: boolean;
  total: number;
}

interface TimelineState {
  paused: boolean;
  progress: number;
  duration: number;
  complete: boolean;
}

interface BouquetDiscoverBridge {
  entries: DiscoveredEntry[];
  totalInstances: number;
  playing: boolean;
  setFocus: (id: number | null) => void;
  flyTo: (id: number, occIdx?: number) => FlyResult | null;
  pickAt: (clientX: number, clientY: number) => HoverMatch | null;
  getPlaying: () => boolean;
  setTheme: (cfg: SceneThemeConfig) => void;
  setQuality: (mode: QualityMode) => number;
  setPaused: (paused: boolean) => boolean;
  togglePause: () => boolean;
  replay: () => void;
  seekIntro: (fraction: number) => void;
  getTimeline: () => TimelineState;
  setMemories: (list: FlowerMemory[]) => void;
  setFocusedMemory: (id: string | null) => void;
  getMemoryAssignments: () => MemoryAssignment[];
  flyToMemory: (id: string) => {
    id: string;
    caption: string;
    flowerKind: string;
    flowerHero: boolean;
  } | null;
  pickMemoryAt: (clientX: number, clientY: number) => {
    id: string;
    caption: string;
    dataUrl: string;
    flowerKind: string;
    flowerHero: boolean;
  } | null;
}

type BridgeWindow = Window & {
  __bqDiscover?: BouquetDiscoverBridge;
};

interface SharedGift {
  forName: string;
  fromName: string;
  note: string;
  langName: string;
}

const THEME_STORAGE_KEY = 'bouquet.theme';
const QUALITY_STORAGE_KEY = 'bouquet.quality';
const PARTICLES_STORAGE_KEY = 'bouquet.particles';

type ActiveGift = 'chooser' | 'bouquet' | 'portrait';

function readInitialGift(): {
  gift: SharedGift | null;
  themeParam: ThemeId | null;
  initialView: ActiveGift;
} {
  if (typeof window === 'undefined') {
    return {gift: null, themeParam: null, initialView: 'chooser'};
  }
  const params = new URLSearchParams(window.location.search);
  const forName = (params.get('for') ?? '').trim().slice(0, 40);
  const fromName = (params.get('from') ?? '').trim().slice(0, 40);
  const note = (params.get('note') ?? '').trim().slice(0, 140);
  const langName = (params.get('lang') ?? '').trim();
  const themeRaw = params.get('theme');
  const validThemes: ThemeId[] = ['crimson', 'blush', 'midnight', 'amethyst'];
  const themeParam = validThemes.includes(themeRaw as ThemeId) ? (themeRaw as ThemeId) : null;
  const gift = forName || fromName || note || langName ? {forName, fromName, note, langName} : null;

  const giftParam = params.get('gift');
  let initialView: ActiveGift = 'chooser';
  if (giftParam === 'portrait') {
    initialView = 'portrait';
  } else if (
    giftParam === 'bouquet' ||
    params.has('seek') ||
    params.has('autostart') ||
    params.has('only')
  ) {
    initialView = 'bouquet';
  }

  return {gift, themeParam, initialView};
}

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const audioRef = useRef<BouquetAudioEngine | null>(null);
  const pointerDownPos = useRef<{x: number; y: number} | null>(null);
  const hoverRaf = useRef<number | null>(null);
  const pendingPointer = useRef<{x: number; y: number} | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const appliedInitialLangRef = useRef(false);
  const starTrailRef = useRef(createStarTrailEmitter());

  const initialShared = useMemo(() => readInitialGift(), []);
  const [activeGift, setActiveGift] = useState<ActiveGift>(initialShared.initialView);

  const [themeId, setThemeId] = useState<ThemeId>(() => {
    if (initialShared.themeParam) return initialShared.themeParam;
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'crimson' || saved === 'blush' || saved === 'midnight' || saved === 'amethyst') {
        return saved;
      }
    } catch {
      // Ignore storage access issues
    }
    return 'crimson';
  });

  const [quality, setQuality] = useState<QualityMode>(() => {
    try {
      const saved = window.localStorage.getItem(QUALITY_STORAGE_KEY);
      if (saved === 'auto' || saved === 'smooth' || saved === 'high') return saved;
    } catch {
      // Ignore storage access issues
    }
    return 'auto';
  });

  const [particlesEnabled, setParticlesEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(PARTICLES_STORAGE_KEY);
      if (saved === 'false') return false;
    } catch {
      // Ignore storage access issues
    }
    return true;
  });

  const theme = useMemo(() => getThemeById(themeId), [themeId]);

  const [entries, setEntries] = useState<DiscoveredEntry[]>([]);
  const [totalInstances, setTotalInstances] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [memoriesOpen, setMemoriesOpen] = useState(false);
  const [memories, setMemories] = useState<FlowerMemory[]>([]);
  const [memoryAssignments, setMemoryAssignments] = useState<MemoryAssignment[]>([]);
  const [activeMemoryId, setActiveMemoryId] = useState<string | null>(null);
  const [memoryTourActive, setMemoryTourActive] = useState(false);
  const [memoryTourPaused, setMemoryTourPaused] = useState(false);
  const [memoryTourProgress, setMemoryTourProgress] = useState(0);
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);
  const [barVisible, setBarVisible] = useState(true);
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<RegionFilter>('All');
  const [hoverEnabled, setHoverEnabled] = useState(true);
  const [hoverMatch, setHoverMatch] = useState<HoverMatch | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [occIndex, setOccIndex] = useState(0);
  const [location, setLocation] = useState<{
    plantKind: string;
    part: string;
    hero: boolean;
  } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showGiftNote, setShowGiftNote] = useState(
    Boolean(initialShared.gift?.forName || initialShared.gift?.note),
  );
  const [webglLost, setWebglLost] = useState(false);

  const [timeline, setTimeline] = useState<TimelineState>({
    paused: false,
    progress: 0,
    duration: 41,
    complete: false,
  });

  const [audioMode, setAudioMode] = useState<AudioSourceMode>('default');
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [customTrackName, setCustomTrackName] = useState<string | null>(null);

  const [giftDraft, setGiftDraft] = useState<GiftDraft>({
    forName: initialShared.gift?.forName ?? '',
    fromName: initialShared.gift?.fromName ?? '',
    note: initialShared.gift?.note ?? '',
    includeTheme: true,
    includeLang: true,
  });

  const src = useMemo(() => {
    const searchParams = typeof window !== 'undefined' ? window.location.search : '';
    return `/assets/aistudio/index_43b2bd11.html${searchParams}`;
  }, []);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(hover: none), (pointer: coarse)').matches;
  }, []);

  // Initialize audio engine once
  useEffect(() => {
    const engine = new BouquetAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  const getBridge = useCallback((): BouquetDiscoverBridge | null => {
    try {
      const win = iframeRef.current?.contentWindow as BridgeWindow | null | undefined;
      return win?.__bqDiscover ?? null;
    } catch {
      return null;
    }
  }, []);

  const wakeBar = useCallback(() => {
    setBarVisible(true);
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      setBarVisible(false);
    }, 4500);
  }, []);

  const handleOpenBouquet = useCallback(() => {
    audioRef.current?.start();
    setActiveGift('bouquet');
    wakeBar();
  }, [wakeBar]);

  const handleOpenPortrait = useCallback(() => {
    audioRef.current?.start();
    setActiveGift('portrait');
  }, []);

  const handleBackToGifts = useCallback(() => {
    setDrawerOpen(false);
    setMemoriesOpen(false);
    setActivePopover(null);
    setHoverMatch(null);
    setMemoryTourActive(false);
    setMemoryTourPaused(false);
    setActiveMemoryId(null);
    setSelectedId(null);
    setLocation(null);
    setIsPlaying(false);
    setWebglLost(false);
    starTrailRef.current.clear();
    setActiveGift('chooser');
  }, []);

  const syncFromBridge = useCallback(() => {
    const bridge = getBridge();
    if (!bridge) return false;
    setEntries(bridge.entries);
    setTotalInstances(bridge.totalInstances);
    setIsPlaying(bridge.getPlaying());
    bridge.setTheme(theme.scene);
    bridge.setQuality(quality);
    setTimeline(bridge.getTimeline());
    return true;
  }, [getBridge, quality, theme.scene]);

  // Apply mood theme changes immediately to the live 3D scene
  useEffect(() => {
    getBridge()?.setTheme(theme.scene);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme.id);
    } catch {
      // Ignore storage access issues
    }
  }, [getBridge, theme]);

  // Apply quality preset immediately to WebGLRenderer DPR
  useEffect(() => {
    getBridge()?.setQuality(quality);
    try {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, quality);
    } catch {
      // Ignore storage access issues
    }
  }, [getBridge, quality]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PARTICLES_STORAGE_KEY, String(particlesEnabled));
    } catch {
      // Ignore storage access issues
    }
  }, [particlesEnabled]);

  // Load saved photos from IndexedDB once on startup
  useEffect(() => {
    let alive = true;
    loadMemories().then((list) => {
      if (alive) setMemories(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Push photo list into the live 3D bouquet scene whenever loaded or changed
  useEffect(() => {
    const bridge = getBridge();
    if (!bridge) return;
    bridge.setMemories(memories);
    const t = window.setTimeout(() => {
      setMemoryAssignments(getBridge()?.getMemoryAssignments() ?? []);
    }, 120);
    return () => window.clearTimeout(t);
  }, [getBridge, memories]);

  const clearSpotlight = useCallback(() => {
    setSelectedId(null);
    setLocation(null);
    setOccIndex(0);
    getBridge()?.setFocus(null);
  }, [getBridge]);

  const stopMemoryTour = useCallback(() => {
    setMemoryTourActive(false);
    setMemoryTourPaused(false);
    setMemoryTourProgress(0);
    setActiveMemoryId(null);
    getBridge()?.setFocusedMemory(null);
  }, [getBridge]);

  const focusMemoryById = useCallback(
    (id: string) => {
      const bridge = getBridge();
      if (!bridge) return;
      clearSpotlight();
      setActivePopover(null);
      setShowHint(false);
      setActiveMemoryId(id);
      setMemoryTourProgress(0);
      bridge.flyToMemory(id);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMemoriesOpen(false);
      }
    },
    [clearSpotlight, getBridge],
  );

  const handleAddMemoryFiles = useCallback(
    async (files: FileList) => {
      const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (!imageFiles.length) return;
      const added: FlowerMemory[] = [];
      for (const file of imageFiles) {
        try {
          const maxPhotoSize = isTouchDevice ? 512 : 640;
          const dataUrl = await resizePhotoFile(file, maxPhotoSize);
          const mem: FlowerMemory = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            dataUrl,
            caption: '',
            createdAt: Date.now() + added.length,
          };
          await saveMemory(mem);
          added.push(mem);
        } catch {
          // Skip invalid images gracefully
        }
      }
      if (!added.length) {
        showToast('Could not read the selected image.');
        return;
      }
      setMemories((prev) => [...prev, ...added]);
      showToast(
        added.length === 1
          ? 'Photo tucked gently between the petals.'
          : `${added.length} photos nestled across the flowers.`,
      );
    },
    [isTouchDevice, showToast],
  );

  const handleUpdateMemoryCaption = useCallback((id: string, caption: string) => {
    setMemories((prev) => {
      const next = prev.map((m) => (m.id === id ? {...m, caption} : m));
      const updated = next.find((m) => m.id === id);
      if (updated) saveMemory(updated);
      return next;
    });
  }, []);

  const handleRemoveMemory = useCallback(
    (id: string) => {
      deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
      if (activeMemoryId === id) {
        stopMemoryTour();
      }
    },
    [activeMemoryId, stopMemoryTour],
  );

  const handleClearAllMemories = useCallback(() => {
    clearAllMemories();
    setMemories([]);
    stopMemoryTour();
    showToast('All flower memories cleared.');
  }, [showToast, stopMemoryTour]);

  const handleStartMemoryTour = useCallback(() => {
    if (!memories.length) return;
    setDrawerOpen(false);
    setMemoriesOpen(false);
    setActivePopover(null);
    clearSpotlight();
    setShowHint(false);
    setMemoryTourActive(true);
    setMemoryTourPaused(false);
    setMemoryTourProgress(0);
    const startId = activeMemoryId && memories.some((m) => m.id === activeMemoryId)
      ? activeMemoryId
      : memories[0].id;
    setActiveMemoryId(startId);
    getBridge()?.flyToMemory(startId);
  }, [activeMemoryId, clearSpotlight, getBridge, memories]);

  const handlePrevMemory = useCallback(() => {
    if (!memories.length) return;
    const idx = memories.findIndex((m) => m.id === activeMemoryId);
    const prevIdx = idx <= 0 ? memories.length - 1 : idx - 1;
    const target = memories[prevIdx];
    setActiveMemoryId(target.id);
    setMemoryTourProgress(0);
    getBridge()?.flyToMemory(target.id);
  }, [activeMemoryId, getBridge, memories]);

  const handleNextMemory = useCallback(() => {
    if (!memories.length) return;
    const idx = memories.findIndex((m) => m.id === activeMemoryId);
    const nextIdx = (idx + 1) % memories.length;
    const target = memories[nextIdx];
    setActiveMemoryId(target.id);
    setMemoryTourProgress(0);
    getBridge()?.flyToMemory(target.id);
  }, [activeMemoryId, getBridge, memories]);

  // Auto-advance timer during "Go through memories" tour (~4.8s per flower photo)
  useEffect(() => {
    if (!memoryTourActive || memoryTourPaused || !memories.length || !activeMemoryId) return;
    const durationMs = 4800;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const frac = Math.min(1, elapsed / durationMs);
      setMemoryTourProgress(frac);
      if (frac >= 1) {
        const idx = memories.findIndex((m) => m.id === activeMemoryId);
        const nextIdx = (idx + 1) % memories.length;
        const nextMem = memories[nextIdx];
        setActiveMemoryId(nextMem.id);
        setMemoryTourProgress(0);
        getBridge()?.flyToMemory(nextMem.id);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeMemoryId, getBridge, memories, memoryTourActive, memoryTourPaused]);

  const selectLanguage = useCallback(
    (id: number, nextOccIdx = 0, fly = true) => {
      const bridge = getBridge();
      if (!bridge) return;
      setSelectedId(id);
      setOccIndex(nextOccIdx);
      setShowHint(false);
      bridge.setFocus(id);
      if (fly) {
        const info = bridge.flyTo(id, nextOccIdx);
        if (info) {
          setLocation({plantKind: info.plantKind, part: info.part, hero: info.hero});
        }
      }
    },
    [getBridge],
  );

  // If a shared gift link includes ?lang=..., spotlight it softly once playing starts
  useEffect(() => {
    if (!isPlaying || !entries.length || appliedInitialLangRef.current) return;
    const requested = initialShared.gift?.langName?.toLowerCase();
    if (!requested) {
      appliedInitialLangRef.current = true;
      return;
    }
    const found = entries.find((e) => e.lang.toLowerCase() === requested);
    appliedInitialLangRef.current = true;
    if (found) {
      window.setTimeout(() => selectLanguage(found.id, 0, true), 1200);
    }
  }, [entries, initialShared.gift?.langName, isPlaying, selectLanguage]);

  const handleTogglePause = useCallback(() => {
    wakeBar();
    const bridge = getBridge();
    if (!bridge) return;
    const nextPaused = bridge.togglePause();
    setTimeline((prev) => ({...prev, paused: nextPaused}));
  }, [getBridge, wakeBar]);

  const handleReplay = useCallback(() => {
    wakeBar();
    const bridge = getBridge();
    if (!bridge) return;
    bridge.replay();
    setTimeline((prev) => ({...prev, paused: false, progress: 0, complete: false}));
    if (!muted) {
      audioRef.current?.start();
    }
  }, [getBridge, muted, wakeBar]);

  const handleSeek = useCallback(
    (fraction: number) => {
      wakeBar();
      const bridge = getBridge();
      if (!bridge) return;
      bridge.seekIntro(fraction);
      setTimeline(bridge.getTimeline());
    },
    [getBridge, wakeBar],
  );

  const handleToggleMute = useCallback(() => {
    wakeBar();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, [wakeBar]);

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      wakeBar();
      setVolume(nextVol);
      if (nextVol > 0 && muted) setMuted(false);
      audioRef.current?.setVolume(nextVol);
    },
    [muted, wakeBar],
  );

  const handlePickAudioFile = useCallback(
    (file: File) => {
      wakeBar();
      const engine = audioRef.current;
      if (!engine) return;
      const trackName = engine.loadCustomFile(file);
      setCustomTrackName(trackName);
      setAudioMode('custom');
      setMuted(false);
      showToast(`Playing “${trackName}”`);
    },
    [showToast, wakeBar],
  );

  const handleUseDefault = useCallback(() => {
    wakeBar();
    audioRef.current?.useDefault();
    setAudioMode('default');
  }, [wakeBar]);

  const handleUseAmbient = useCallback(() => {
    wakeBar();
    audioRef.current?.useAmbient();
    setAudioMode('ambient');
  }, [wakeBar]);

  const handleSurprise = useCallback(() => {
    if (!entries.length) return;
    const candidates = entries.length > 1 ? entries.filter((e) => e.id !== selectedId) : entries;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    selectLanguage(pick.id, 0, true);
  }, [entries, selectedId, selectLanguage]);

  const handlePrevOcc = useCallback(() => {
    if (selectedId === null) return;
    const entry = entries[selectedId];
    const total = entry?.count ?? 1;
    const prev = (occIndex - 1 + total) % total;
    selectLanguage(selectedId, prev, true);
  }, [entries, occIndex, selectedId, selectLanguage]);

  const handleNextOcc = useCallback(() => {
    if (selectedId === null) return;
    const entry = entries[selectedId];
    const total = entry?.count ?? 1;
    const next = (occIndex + 1) % total;
    selectLanguage(selectedId, next, true);
  }, [entries, occIndex, selectedId, selectLanguage]);

  const handleDrawerSelect = useCallback(
    (id: number) => {
      selectLanguage(id, 0, true);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setDrawerOpen(false);
      }
    },
    [selectLanguage],
  );

  const handleSurpriseFromDrawer = useCallback(() => {
    handleSurprise();
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setDrawerOpen(false);
    }
  }, [handleSurprise]);

  // Show a quiet one-time discovery cue & wake the floating bar once playing begins
  useEffect(() => {
    if (!isPlaying) return;
    wakeBar();
    setShowHint(true);
    const timer = window.setTimeout(() => setShowHint(false), 6500);
    return () => window.clearTimeout(timer);
  }, [isPlaying, wakeBar]);

  // Gentle timeline progress sync for the floating bar scrubber
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const bridge = getBridge();
      if (!bridge) return;
      const next = bridge.getTimeline();
      setTimeline((prev) =>
        prev.paused === next.paused &&
        prev.complete === next.complete &&
        Math.abs(prev.progress - next.progress) < 0.004
          ? prev
          : next,
      );
    }, isTouchDevice ? 420 : 220);
    return () => window.clearInterval(id);
  }, [getBridge, isPlaying, isTouchDevice]);

  const selectedIdRef = useRef<number | null>(selectedId);
  const drawerOpenRef = useRef(drawerOpen);
  const memoriesOpenRef = useRef(memoriesOpen);
  const memoriesRef = useRef(memories);
  const activeMemoryIdRef = useRef<string | null>(activeMemoryId);
  const memoryTourActiveRef = useRef(memoryTourActive);
  const popoverRef = useRef<ActivePopover>(activePopover);
  const hoverEnabledRef = useRef(hoverEnabled);
  const themeSceneRef = useRef(theme.scene);
  const qualityRef = useRef(quality);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);
  useEffect(() => {
    memoriesOpenRef.current = memoriesOpen;
  }, [memoriesOpen]);
  useEffect(() => {
    memoriesRef.current = memories;
  }, [memories]);
  useEffect(() => {
    activeMemoryIdRef.current = activeMemoryId;
  }, [activeMemoryId]);
  useEffect(() => {
    memoryTourActiveRef.current = memoryTourActive;
  }, [memoryTourActive]);
  useEffect(() => {
    popoverRef.current = activePopover;
  }, [activePopover]);
  useEffect(() => {
    hoverEnabledRef.current = hoverEnabled;
  }, [hoverEnabled]);
  useEffect(() => {
    themeSceneRef.current = theme.scene;
  }, [theme.scene]);
  useEffect(() => {
    qualityRef.current = quality;
  }, [quality]);

  // Attach bridge sync, ambient start, pointer discovery, auto-hide wake, and keyboard shortcuts
  useEffect(() => {
    if (activeGift !== 'bouquet') return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cleanupInner: (() => void) | null = null;
    let pollId: number | null = null;

    const attachToIframeWindow = () => {
      cleanupInner?.();
      cleanupInner = null;

      let win: BridgeWindow | null = null;
      try {
        win = iframe.contentWindow as BridgeWindow | null;
      } catch {
        return;
      }
      if (!win) return;

      const onReady = () => {
        const bridge = getBridge();
        if (!bridge) return;
        setEntries(bridge.entries);
        setTotalInstances(bridge.totalInstances);
        setIsPlaying(bridge.getPlaying());
        bridge.setTheme(themeSceneRef.current);
        bridge.setQuality(qualityRef.current);
        bridge.setMemories(memoriesRef.current);
        window.setTimeout(() => {
          setMemoryAssignments(getBridge()?.getMemoryAssignments() ?? []);
        }, 120);
        setTimeline(bridge.getTimeline());
      };

      const onBegin = () => {
        audioRef.current?.start();
        setIsPlaying(true);
        wakeBar();
      };

      const onToast = (e: Event) => {
        const detail = (e as CustomEvent<string>).detail;
        if (detail) showToast(detail);
      };

      const onWebglLost = () => setWebglLost(true);
      const onWebglRestored = () => setWebglLost(false);

      const onPointerMove = (e: PointerEvent) => {
        wakeBar();
        if (!hoverEnabledRef.current || !getBridge()?.getPlaying()) return;
        if (e.pointerType === 'touch') return;
        pendingPointer.current = {x: e.clientX, y: e.clientY};
        if (hoverRaf.current !== null) return;
        hoverRaf.current = window.requestAnimationFrame(() => {
          hoverRaf.current = null;
          const pt = pendingPointer.current;
          const bridge = getBridge();
          if (!pt || !bridge || !bridge.getPlaying()) {
            setHoverMatch(null);
            return;
          }
          setHoverMatch(bridge.pickAt(pt.x, pt.y));
        });
      };

      const onPointerLeave = () => {
        pendingPointer.current = null;
        setHoverMatch(null);
      };

      const onPointerDown = (e: PointerEvent) => {
        wakeBar();
        pointerDownPos.current = {x: e.clientX, y: e.clientY};
      };

      const onPointerUp = (e: PointerEvent) => {
        const down = pointerDownPos.current;
        pointerDownPos.current = null;
        if (!down) return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (moved > 6) return;
        const bridge = getBridge();
        if (!bridge || !bridge.getPlaying()) return;
        const target = e.target as HTMLElement | null;
        if (target && target.closest('button, input, label, a')) return;
        if (popoverRef.current !== null) {
          setActivePopover(null);
          return;
        }
        // Check hidden flower memory photos first so zoomed clicks reveal the photo cleanly
        const memHit = bridge.pickMemoryAt(e.clientX, e.clientY);
        if (memHit) {
          setShowHint(false);
          clearSpotlight();
          setMemoryTourActive(false);
          setMemoryTourPaused(false);
          setActiveMemoryId(memHit.id);
          bridge.flyToMemory(memHit.id);
          return;
        }
        const hit = bridge.pickAt(e.clientX, e.clientY);
        if (hit) {
          setShowHint(false);
          stopMemoryTour();
          setSelectedId(hit.id);
          setOccIndex(0);
          setLocation({plantKind: hit.plantKind, part: hit.part, hero: hit.hero});
          bridge.setFocus(hit.id);
        } else if (activeMemoryIdRef.current !== null) {
          stopMemoryTour();
        } else if (selectedIdRef.current !== null) {
          clearSpotlight();
        }
      };

      const onKeyDown = (e: KeyboardEvent) => {
        wakeBar();
        const key = e.key.toLowerCase();
        if (e.key === 'Escape') {
          if (popoverRef.current !== null) {
            setActivePopover(null);
          } else if (activeMemoryIdRef.current !== null || memoryTourActiveRef.current) {
            stopMemoryTour();
          } else if (selectedIdRef.current !== null) {
            clearSpotlight();
          } else if (memoriesOpenRef.current) {
            setMemoriesOpen(false);
          } else if (drawerOpenRef.current) {
            setDrawerOpen(false);
          }
        } else if (key === 'm') {
          handleToggleMute();
        } else if (key === ' ' && getBridge()?.getPlaying()) {
          e.preventDefault();
          handleTogglePause();
        }
      };

      win.addEventListener('bq-discover-ready', onReady);
      win.addEventListener('bq-begin', onBegin);
      win.addEventListener('bq-toast', onToast);
      win.addEventListener('bq-webgl-lost', onWebglLost);
      win.addEventListener('bq-webgl-restored', onWebglRestored);
      win.addEventListener('pointermove', onPointerMove, {passive: true});
      win.addEventListener('pointerleave', onPointerLeave, {passive: true});
      win.addEventListener('pointerdown', onPointerDown, {passive: true});
      win.addEventListener('pointerup', onPointerUp, {passive: true});
      win.addEventListener('keydown', onKeyDown);

      syncFromBridge();

      cleanupInner = () => {
        win?.removeEventListener('bq-discover-ready', onReady);
        win?.removeEventListener('bq-begin', onBegin);
        win?.removeEventListener('bq-toast', onToast);
        win?.removeEventListener('bq-webgl-lost', onWebglLost);
        win?.removeEventListener('bq-webgl-restored', onWebglRestored);
        win?.removeEventListener('pointermove', onPointerMove);
        win?.removeEventListener('pointerleave', onPointerLeave);
        win?.removeEventListener('pointerdown', onPointerDown);
        win?.removeEventListener('pointerup', onPointerUp);
        win?.removeEventListener('keydown', onKeyDown);
      };
    };

    iframe.addEventListener('load', attachToIframeWindow);
    attachToIframeWindow();

    pollId = window.setInterval(() => {
      if (syncFromBridge() && getBridge()?.getPlaying() && pollId !== null) {
        window.clearInterval(pollId);
        pollId = null;
      }
    }, 350);

    return () => {
      iframe.removeEventListener('load', attachToIframeWindow);
      cleanupInner?.();
      if (pollId !== null) window.clearInterval(pollId);
      if (hoverRaf.current !== null) {
        window.cancelAnimationFrame(hoverRaf.current);
        hoverRaf.current = null;
      }
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [activeGift, clearSpotlight, getBridge, handleToggleMute, handleTogglePause, showToast, stopMemoryTour, syncFromBridge, wakeBar]);

  useEffect(() => {
    if (!hoverEnabled) setHoverMatch(null);
  }, [hoverEnabled]);

  // Host window wake + keyboard shortcuts
  useEffect(() => {
    const onMove = () => wakeBar();
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      wakeBar();
      if (e.key === 'Escape') {
        if (popoverRef.current !== null) {
          setActivePopover(null);
        } else if (activeMemoryIdRef.current !== null || memoryTourActiveRef.current) {
          stopMemoryTour();
        } else if (selectedIdRef.current !== null) {
          clearSpotlight();
        } else if (memoriesOpenRef.current) {
          setMemoriesOpen(false);
        } else if (drawerOpenRef.current) {
          setDrawerOpen(false);
        }
        return;
      }
      if (isTyping) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        handleToggleMute();
      } else if (key === 'r' && isPlaying) {
        handleReplay();
      } else if (key === ' ' && isPlaying) {
        e.preventDefault();
        handleTogglePause();
      }
    };
    window.addEventListener('pointermove', onMove, {passive: true});
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [clearSpotlight, handleReplay, handleToggleMute, handleTogglePause, isPlaying, stopMemoryTour, wakeBar]);

  useEffect(() => {
    if (activeGift === 'bouquet') {
      iframeRef.current?.focus();
    }
  }, [activeGift]);

  const selectedEntry = selectedId !== null ? entries[selectedId] ?? null : null;
  const activeMemoryIndex = activeMemoryId ? memories.findIndex((m) => m.id === activeMemoryId) : -1;
  const activeMemory = activeMemoryIndex >= 0 ? memories[activeMemoryIndex] : null;
  const activeMemoryAssignment = activeMemory
    ? memoryAssignments.find((a) => a.id === activeMemory.id)
    : undefined;
  const hoverMeta = hoverMatch ? getLanguageMeta(hoverMatch.lang) : null;

  const tooltipStyle = useMemo(() => {
    if (!hoverMatch || typeof window === 'undefined') return undefined;
    const pad = 18;
    const w = 260;
    const h = 76;
    let left = hoverMatch.screenX + 18;
    let top = hoverMatch.screenY - 22;
    if (left + w + pad > window.innerWidth) left = hoverMatch.screenX - w - 18;
    if (top + h + pad > window.innerHeight) top = window.innerHeight - h - pad;
    if (top < pad) top = pad;
    if (left < pad) left = pad;
    return {transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`};
  }, [hoverMatch]);

  const hasGiftDedication = Boolean(initialShared.gift?.forName || initialShared.gift?.note);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#050206]">
      {/* Opening two-gift welcome screen (instant load, zero WebGL overhead until Gift I is chosen) */}
      {activeGift === 'chooser' && (
        <GiftChooser
          theme={theme}
          forName={initialShared.gift?.forName}
          fromName={initialShared.gift?.fromName}
          note={initialShared.gift?.note}
          onSelectBouquet={handleOpenBouquet}
          onSelectPortrait={handleOpenPortrait}
          onThemeChange={(nextId) => setThemeId(nextId)}
        />
      )}

      {/* Gift II — Animated typographic portrait formed from 117 languages */}
      {activeGift === 'portrait' && (
        <PortraitGift
          theme={theme}
          muted={muted}
          volume={volume}
          particlesEnabled={particlesEnabled}
          starTrailRef={starTrailRef}
          onBackToGifts={handleBackToGifts}
          onThemeChange={(nextId) => setThemeId(nextId)}
          onToggleParticles={() => setParticlesEnabled((v) => !v)}
          onToggleMute={handleToggleMute}
          onVolumeChange={handleVolumeChange}
          onToast={showToast}
        />
      )}

      {/* Gift I — Interactive 3D floral bouquet */}
      {activeGift === 'bouquet' && (
        <iframe
          ref={iframeRef}
          src={src}
          title="The language of love"
          allow="autoplay; fullscreen"
          className="block h-full w-full border-0"
        />
      )}

      {/* Toggleable floating sparkle and velvet petal overlay scaled by active mood theme */}
      <ParticleOverlay
        enabled={particlesEnabled}
        paused={activeGift === 'bouquet' && isPlaying && timeline.paused}
        theme={theme}
        quality={quality}
        starTrailRef={starTrailRef}
      />

      {/* Quiet gift dedication displayed cleanly on the bouquet opening screen when opened via a gift link */}
      {activeGift === 'bouquet' && !isPlaying && hasGiftDedication && initialShared.gift && (
        <div className="pointer-events-none fixed inset-x-0 top-[18vh] z-20 flex flex-col items-center px-6 text-center">
          {initialShared.gift.forName && (
            <p
              className="font-[var(--font-display)] text-[clamp(28px,5vw,44px)] leading-tight font-semibold tracking-wide"
              style={{
                color: theme.textPrimary,
                textShadow: `0 0 28px ${theme.accentBorder}`,
              }}
            >
              For {initialShared.gift.forName}
            </p>
          )}
          {initialShared.gift.note && (
            <p
              className="mt-3 max-w-md font-[var(--font-display)] text-lg leading-relaxed italic sm:text-xl"
              style={{color: theme.accentSoft}}
            >
              “{initialShared.gift.note}”
            </p>
          )}
          {initialShared.gift.fromName && (
            <p
              className="mt-2.5 text-xs tracking-[0.2em] uppercase"
              style={{color: theme.textMuted}}
            >
              — {initialShared.gift.fromName}
            </p>
          )}
        </div>
      )}

      {/* Dismissible keepsake note card after entering a gifted bouquet */}
      {activeGift === 'bouquet' &&
        isPlaying &&
        showGiftNote &&
        hasGiftDedication &&
        initialShared.gift &&
        !drawerOpen &&
        !selectedEntry && (
        <div
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.accentBorder,
            color: theme.textPrimary,
          }}
          className="fixed bottom-[calc(68px+env(safe-area-inset-bottom))] left-1/2 z-20 w-[calc(100%-24px)] max-w-[380px] -translate-x-1/2 rounded-xl border px-4 py-3 text-center backdrop-blur-md md:top-[72px] md:bottom-auto md:backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={() => setShowGiftNote(false)}
            aria-label="Dismiss dedication note"
            className="absolute top-2 right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          {initialShared.gift.forName && (
            <p className="pr-6 font-[var(--font-display)] text-xl font-semibold">
              For {initialShared.gift.forName}
            </p>
          )}
          {initialShared.gift.note && (
            <p
              className="mt-1 font-[var(--font-display)] text-base italic"
              style={{color: theme.accentSoft}}
            >
              “{initialShared.gift.note}”
            </p>
          )}
          {initialShared.gift.fromName && (
            <p className="mt-1 text-[11px] tracking-widest uppercase" style={{color: theme.textMuted}}>
              — {initialShared.gift.fromName}
            </p>
          )}
        </div>
      )}

      {/* Quiet hover discovery label (desktop pointer) */}
      {isPlaying &&
        !isTouchDevice &&
        hoverEnabled &&
        hoverMatch &&
        hoverMeta &&
        !drawerOpen &&
        activePopover === null &&
        tooltipStyle && (
          <div
            aria-hidden="true"
            style={{
              ...tooltipStyle,
              backgroundColor: theme.surface,
              borderColor: theme.accentBorder,
              color: theme.textPrimary,
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 14px 36px rgba(0, 0, 0, 0.45)',
            }}
            className="pointer-events-none fixed top-0 left-0 z-20 max-w-[270px] rounded-xl border px-3.5 py-2.5 backdrop-blur-md transition-opacity duration-150 motion-reduce:transition-none"
          >
            <p
              dir={hoverMeta.rtl ? 'rtl' : 'ltr'}
              className="truncate font-[var(--font-display)] text-[22px] leading-tight font-semibold"
            >
              {hoverMatch.text}
            </p>
            <p className="mt-0.5 truncate text-[11px] tracking-wide" style={{color: theme.textMuted}}>
              <span className="font-medium" style={{color: theme.textPrimary}}>
                {hoverMatch.lang}
              </span>
              <span className="mx-1.5 opacity-45">·</span>
              <span>{formatPlantPart(hoverMatch.plantKind, hoverMatch.part, hoverMatch.hero)}</span>
            </p>
          </div>
        )}

      {/* Discreet one-time discovery cue below the floating bar */}
      {isPlaying && showHint && selectedId === null && !drawerOpen && activePopover === null && (
        <p
          style={{color: theme.accentSoft}}
          className="pointer-events-none fixed top-[calc(max(12px,env(safe-area-inset-top))+58px)] left-1/2 z-20 max-w-[calc(100%-32px)] -translate-x-1/2 text-center text-xs tracking-wide opacity-85 transition-opacity duration-500"
        >
          {isTouchDevice
            ? 'Tap any flower to discover its language'
            : 'Hover or click any flower to discover its language'}
        </p>
      )}

      {/* Inline toast replacing browser alert() */}
      {toast && (
        <div
          role="status"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.accentBorder,
            color: theme.textPrimary,
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 14px 34px rgba(0, 0, 0, 0.45)',
          }}
          className="keepsake-fade fixed bottom-[calc(72px+env(safe-area-inset-bottom))] left-1/2 z-40 max-w-[calc(100%-32px)] -translate-x-1/2 rounded-full border px-4 py-2 text-center text-xs font-medium backdrop-blur-md md:bottom-6 md:backdrop-blur-xl"
        >
          {toast}
        </div>
      )}

      {/* Graceful recovery overlay if mobile WebGL drops context or fails to initialize */}
      {webglLost && (
        <div
          role="alert"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.accentBorder,
            color: theme.textPrimary,
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 60px rgba(0, 0, 0, 0.55)',
          }}
          className="keepsake-popover fixed inset-x-4 bottom-[max(20px,env(safe-area-inset-bottom))] z-50 mx-auto max-w-sm rounded-2xl border p-5 text-center backdrop-blur-md md:top-1/2 md:bottom-auto md:-translate-y-1/2"
        >
          <p className="font-[var(--font-display)] text-2xl font-semibold">
            Display paused
          </p>
          <p className="mt-1.5 text-xs leading-relaxed" style={{color: theme.textMuted}}>
            Your device freed graphics memory for this 3D scene. Tap below to restore the bouquet.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{backgroundColor: theme.accentBg, borderColor: theme.accentBorder}}
            className="mt-4 h-11 cursor-pointer rounded-full border px-6 text-xs font-medium tracking-wider uppercase transition-opacity hover:opacity-90"
          >
            Reload bouquet
          </button>
        </div>
      )}

      {/* Unified auto-hiding quiet floating bar (bouquet view) */}
      {activeGift === 'bouquet' && isPlaying && (
        <ControlBar
          visible={barVisible || drawerOpen || memoriesOpen}
          theme={theme}
          quality={quality}
          paused={timeline.paused}
          introProgress={timeline.progress}
          introComplete={timeline.complete}
          audioMode={audioMode}
          muted={muted}
          volume={volume}
          customTrackName={customTrackName}
          languageCount={entries.length}
          memoryCount={memories.length}
          selectedLangName={selectedEntry?.lang ?? null}
          activePopover={activePopover}
          giftDraft={giftDraft}
          drawerOpen={drawerOpen}
          memoriesOpen={memoriesOpen}
          particlesEnabled={particlesEnabled}
          onPopoverChange={(next) => {
            wakeBar();
            setShowHint(false);
            setActivePopover(next);
          }}
          onTogglePause={handleTogglePause}
          onReplay={handleReplay}
          onSeek={handleSeek}
          onThemeChange={(nextId) => {
            wakeBar();
            setThemeId(nextId);
          }}
          onQualityChange={(nextQuality) => {
            wakeBar();
            setQuality(nextQuality);
          }}
          onToggleParticles={() => {
            wakeBar();
            setParticlesEnabled((v) => !v);
          }}
          onToggleMute={handleToggleMute}
          onVolumeChange={handleVolumeChange}
          onPickAudioFile={handlePickAudioFile}
          onUseDefault={handleUseDefault}
          onUseAmbient={handleUseAmbient}
          onGiftDraftChange={setGiftDraft}
          onOpenMemories={() => {
            wakeBar();
            setShowHint(false);
            setHoverMatch(null);
            setActivePopover(null);
            setDrawerOpen(false);
            setMemoriesOpen((v) => !v);
          }}
          onOpenLanguages={() => {
            wakeBar();
            setShowHint(false);
            setHoverMatch(null);
            setActivePopover(null);
            setMemoriesOpen(false);
            setDrawerOpen((v) => !v);
          }}
          onBackToGifts={handleBackToGifts}
        />
      )}

      {/* Prominent one-tap Go through memories pill when photos are tucked inside flowers */}
      {isPlaying &&
        memories.length > 0 &&
        !memoryTourActive &&
        !activeMemory &&
        !selectedEntry &&
        !drawerOpen &&
        !memoriesOpen &&
        activePopover === null && (
          <button
            type="button"
            onClick={handleStartMemoryTour}
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.accentBorder,
              color: theme.textPrimary,
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 14px 36px rgba(0, 0, 0, 0.45)',
            }}
            className="keepsake-fade fixed bottom-[calc(70px+env(safe-area-inset-bottom))] left-1/2 z-20 inline-flex h-11 -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full border px-5 text-xs font-medium tracking-wide whitespace-nowrap backdrop-blur-md transition-transform duration-150 hover:scale-[1.03] md:bottom-5 md:h-10 md:backdrop-blur-xl"
          >
            <Play className="h-3.5 w-3.5" style={{color: theme.accent}} />
            <span>Go through memories</span>
          </button>
        )}

      {/* Auto-playing flower memory keepsake card */}
      {isPlaying && activeMemory && !selectedEntry && (
        <MemoryTourCard
          theme={theme}
          memory={activeMemory}
          index={activeMemoryIndex}
          total={memories.length}
          flowerKind={activeMemoryAssignment?.flowerKind ?? 'rose'}
          flowerHero={activeMemoryAssignment?.flowerHero ?? false}
          tourActive={memoryTourActive}
          tourPaused={memoryTourPaused}
          tourProgress={memoryTourProgress}
          drawerOpen={drawerOpen || memoriesOpen}
          onPrev={handlePrevMemory}
          onNext={handleNextMemory}
          onToggleTourPlay={() => {
            if (!memoryTourActive) {
              setMemoryTourActive(true);
              setMemoryTourPaused(false);
              setMemoryTourProgress(0);
            } else {
              setMemoryTourPaused((p) => !p);
            }
          }}
          onClose={stopMemoryTour}
        />
      )}

      {/* Spotlight card when a language is selected */}
      {isPlaying && selectedEntry && (
        <SpotlightCard
          theme={theme}
          entry={selectedEntry}
          occurrenceIndex={occIndex}
          occurrenceTotal={selectedEntry.count}
          location={location}
          drawerOpen={drawerOpen || memoriesOpen}
          onPrev={handlePrevOcc}
          onNext={handleNextOcc}
          onClear={clearSpotlight}
        />
      )}

      {/* Flower memories panel (bottom sheet on mobile, side drawer on desktop) */}
      <MemoriesDrawer
        open={memoriesOpen}
        theme={theme}
        memories={memories}
        assignments={memoryAssignments}
        activeMemoryId={activeMemoryId}
        tourActive={memoryTourActive && !memoryTourPaused}
        onClose={() => setMemoriesOpen(false)}
        onAddFiles={handleAddMemoryFiles}
        onUpdateCaption={handleUpdateMemoryCaption}
        onRemove={handleRemoveMemory}
        onClearAll={handleClearAllMemories}
        onSelect={focusMemoryById}
        onStartTour={handleStartMemoryTour}
      />

      {/* Languages explorer drawer (bottom sheet on mobile, side drawer on desktop) */}
      <LanguageDrawer
        open={drawerOpen}
        theme={theme}
        entries={entries}
        totalInstances={totalInstances}
        selectedId={selectedId}
        search={search}
        region={region}
        hoverEnabled={hoverEnabled}
        isTouchDevice={isTouchDevice}
        onClose={() => setDrawerOpen(false)}
        onSearchChange={setSearch}
        onRegionChange={setRegion}
        onSelect={handleDrawerSelect}
        onSurprise={handleSurpriseFromDrawer}
        onToggleHover={() => setHoverEnabled((v) => !v)}
        onClearSelection={clearSpotlight}
      />
    </main>
  );
}
