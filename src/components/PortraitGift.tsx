import {
  ArrowLeft,
  ImagePlus,
  Minus,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {type CSSProperties, type MutableRefObject, useCallback, useEffect, useRef, useState} from 'react';
import {LOVE_PHRASES, type LovePhrase} from '../data/phrases';
import {MOOD_THEMES, type MoodTheme, type ThemeId} from '../data/themes';
import {DEFAULT_PORTRAIT_URL} from './GiftChooser';
import {evalBStroke, LETTER_B_STROKES, sampleLetterB} from './letterBPath';
import {type StarTrailEmitter} from './ParticleOverlay';
import {createPhraseAtlas, drawAtlasSprite, type PhraseAtlas} from './phraseAtlas';
import {
  createSideFlowerGarden,
  disposeSideFlowerGarden,
  renderSideFlowerGarden,
  type SideFlowerGardenData,
} from './SideFlowerGarden';

export type PortraitColorMode = 'golden' | 'rose' | 'color';

interface PortraitGiftProps {
  theme: MoodTheme;
  muted: boolean;
  volume: number;
  particlesEnabled: boolean;
  starTrailRef?: MutableRefObject<StarTrailEmitter>;
  onBackToGifts: () => void;
  onThemeChange: (id: ThemeId) => void;
  onToggleParticles: () => void;
  onToggleMute: () => void;
  onVolumeChange: (vol: number) => void;
  onToast: (message: string) => void;
}

interface PhraseParticle {
  id: number;
  lang: string;
  text: string;
  phraseIdx: number;
  toneIdx: number;
  colorStr: string;
  rtl?: boolean;
  // Target position & dimensions in portrait coordinate space (0..texW, 0..texH)
  row: number;
  tx: number;
  ty: number;
  w: number;
  fontSize: number;
  // Curved quadratic Bezier flight parameters (matching bouquet R3 shader math)
  ox: number; // start offset relative to target (normalized portrait space)
  oy: number;
  cx: number; // control offset relative to target
  cy: number;
  rot0: number;
  scale0: number;
  // Staggered timing: 0..0.88 over full formation duration
  startFrac: number;
  flightFrac: number;
  // Photo-derived luminance & RGB strictly for THIS phrase (no background photo layer!)
  lum: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  settled: boolean;
}

interface BuiltPortrait {
  texW: number;
  texH: number;
  particles: PhraseParticle[];
  photoCanvas: HTMLCanvasElement;
  flyAtlas: PhraseAtlas;
  totalCount: number;
  rowHeight: number;
  rowCount: number;
  accentHex: string;
  bgHex: string;
}

// Exact measured crop for the uploaded screenshot so neutral grey sidebars/bottom bar are completely removed
const DEFAULT_CROP = {
  sx: 140 / 630,
  sy: 0,
  sw: 326 / 630,
  sh: 608 / 633,
};

// Extended 19-second bloom (+4s longer total reveal) while keeping every word's exact flight speed unchanged
const BASE_FORMATION_SEC = 15;
const FORMATION_DURATION_SEC = 19;
const WORD_FLIGHT_SCALE = BASE_FORMATION_SEC / FORMATION_DURATION_SEC;

// Matches the real "I love you" instance count used across the 11 flowers + foliage in the 3D bouquet
function getTargetPhraseCount(isMobile: boolean, isLowPower: boolean): number {
  if (isLowPower) return 1900;
  if (isMobile) return 2700;
  return 4400;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Auto-detects neutral grey screenshot sidebars on uploaded images */
function detectSmartCrop(
  img: HTMLImageElement,
  isDefault: boolean,
): {sx: number; sy: number; sw: number; sh: number} {
  if (isDefault) return DEFAULT_CROP;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const probeW = Math.min(200, iw);
  const probeH = Math.min(200, ih);
  const c = document.createElement('canvas');
  c.width = probeW;
  c.height = probeH;
  const ctx = c.getContext('2d');
  if (!ctx) return {sx: 0, sy: 0, sw: 1, sh: 1};

  ctx.drawImage(img, 0, 0, probeW, probeH);
  const {data} = ctx.getImageData(0, 0, probeW, probeH);

  const colSat = (x: number) => {
    let sum = 0;
    let n = 0;
    const y0 = Math.floor(probeH * 0.1);
    const y1 = Math.floor(probeH * 0.9);
    for (let y = y0; y < y1; y += 2) {
      const i = (y * probeW + x) * 4;
      sum += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
      n++;
    }
    return n ? sum / n : 0;
  };

  let left = 0;
  while (left < probeW * 0.3 && colSat(left) < 10) left++;
  let right = probeW - 1;
  while (right > probeW * 0.7 && colSat(right) < 10) right--;

  if (left > probeW * 0.04 || right < probeW * 0.96) {
    const l = Math.max(0, left + 2);
    const r = Math.min(probeW, right - 2);
    if (r - l > probeW * 0.35) {
      return {sx: l / probeW, sy: 0, sw: (r - l) / probeW, sh: 1};
    }
  }
  return {sx: 0, sy: 0, sw: 1, sh: 1};
}

function getTonePalette(theme: MoodTheme, colorMode: PortraitColorMode) {
  if (colorMode === 'golden') {
    return {
      bgHex: '#070303',
      accentHex: '#f6d2a4',
      midR: 186,
      midG: 112,
      midB: 68,
      hiR: 255,
      hiG: 238,
      hiB: 208,
      colorMix: 0.18,
    };
  }
  if (colorMode === 'color') {
    return {
      bgHex: '#060205',
      accentHex: '#ffaacd',
      midR: 215,
      midG: 145,
      midB: 168,
      hiR: 255,
      hiG: 244,
      hiB: 248,
      colorMix: 0.9,
    };
  }
  switch (theme.id) {
    case 'midnight':
      return {
        bgHex: '#04050e',
        accentHex: theme.accent,
        midR: 204,
        midG: 146,
        midB: 62,
        hiR: 255,
        hiG: 242,
        hiB: 206,
        colorMix: 0.22,
      };
    case 'amethyst':
      return {
        bgHex: '#060312',
        accentHex: theme.accent,
        midR: 166,
        midG: 116,
        midB: 224,
        hiR: 246,
        hiG: 236,
        hiB: 255,
        colorMix: 0.24,
      };
    case 'blush':
      return {
        bgHex: '#0e0509',
        accentHex: theme.accent,
        midR: 224,
        midG: 138,
        midB: 168,
        hiR: 255,
        hiG: 244,
        hiB: 248,
        colorMix: 0.34,
      };
    default:
      return {
        bgHex: '#070205',
        accentHex: theme.accent,
        midR: 218,
        midG: 90,
        midB: 124,
        hiR: 255,
        hiG: 232,
        hiB: 240,
        colorMix: 0.28,
      };
  }
}

/**
 * Generates an exact flower-bouquet count of individual "I love you" phrase particles.
 * Zero underlying photo image is ever drawn — 100% of the portrait emerges purely from glowing text!
 */
function buildPhraseParticles(
  img: HTMLImageElement,
  isDefault: boolean,
  theme: MoodTheme,
  colorMode: PortraitColorMode,
  isMobile: boolean,
  isLowPower: boolean,
): BuiltPortrait {
  const crop = detectSmartCrop(img, isDefault);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const srcX = Math.round(crop.sx * iw);
  const srcY = Math.round(crop.sy * ih);
  const srcW = Math.max(1, Math.round(crop.sw * iw));
  const srcH = Math.max(1, Math.round(crop.sh * ih));

  const aspect = clamp(srcW / srcH, 0.56, 1.32);
  const texW = isMobile ? 840 : 1140;
  const texH = Math.round(texW / aspect);

  // Sample photo pixels for color/luminance lookup only (never displayed as an image!)
  const sampleW = 360;
  const sampleH = Math.round(sampleW / aspect);
  const sCanvas = document.createElement('canvas');
  sCanvas.width = sampleW;
  sCanvas.height = sampleH;
  const sCtx = sCanvas.getContext('2d')!;
  const scale = Math.max(sampleW / srcW, sampleH / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  sCtx.drawImage(img, srcX, srcY, srcW, srcH, (sampleW - dw) / 2, (sampleH - dh) / 2, dw, dh);
  const pxData = sCtx.getImageData(0, 0, sampleW, sampleH).data;

  const sampleColor = (cx: number, cy: number, halfW: number) => {
    const sy = clamp(Math.floor((cy / texH) * sampleH), 0, sampleH - 1);
    const sx0 = clamp(Math.floor(((cx - halfW * 0.7) / texW) * sampleW), 0, sampleW - 1);
    const sx1 = clamp(Math.floor(((cx + halfW * 0.7) / texW) * sampleW), sx0, sampleW - 1);
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((sx1 - sx0) / 5));
    for (let sx = sx0; sx <= sx1; sx += step) {
      const i = (sy * sampleW + sx) * 4;
      sr += pxData[i];
      sg += pxData[i + 1];
      sb += pxData[i + 2];
      count++;
    }
    return count ? {r: sr / count, g: sg / count, b: sb / count} : {r: 0, g: 0, b: 0};
  };

  // Measure text widths once for accurate tightly-packed rows matching exact target phrase count
  const targetCount = getTargetPhraseCount(isMobile, isLowPower);
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d')!;

  // Pick row count & font size mathematically so total packed phrases closely equals targetCount (~4,400 desktop / ~2,700 mobile)
  // Average phrase occupies ~texW / 32 horizontally across ~135 rows on desktop (4,320 phrases), ~texW / 24 across ~112 rows on mobile (2,688 phrases)
  const rowCount = isLowPower ? 88 : isMobile ? 106 : 132;
  const rowHeight = texH / rowCount;
  const avgFontSize = clamp(rowHeight * 1.18, 6.4, 11.2);
  mCtx.font = `600 ${avgFontSize}px "Cormorant Garamond", "DM Sans", Georgia, serif`;

  const widthCache = new Map<string, number>();
  const getW = (phrase: LovePhrase) => {
    const c = widthCache.get(phrase.text);
    if (c !== undefined) return c;
    const w = mCtx.measureText(phrase.text).width;
    widthCache.set(phrase.text, w);
    return w;
  };

  const palette = getTonePalette(theme, colorMode);

  // Deterministic PRNG so the portrait composition stays artistically balanced
  let seed = 7919;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const particles: PhraseParticle[] = [];
  let phraseIdx = 0;
  const totalLangs = LOVE_PHRASES.length;

  for (let r = 0; r < rowCount; r++) {
    const cy = (r + 0.5) * rowHeight;
    let x = -rnd() * 18;
    const horizGap = isLowPower ? 1.8 : isMobile ? 1.6 : 1.5;

    while (x < texW - 2 && particles.length < targetCount) {
      // Pick shorter/varied phrases naturally while cycling through all 117 languages
      const pick = (phraseIdx + Math.floor(rnd() * 5)) % totalLangs;
      phraseIdx = (phraseIdx + 1) % totalLangs;
      const p = LOVE_PHRASES[pick];
      // Slight gentle scaling variation keeps text organic yet tightly packed
      const rawW = getW(p);
      const shrink = rawW > texW / 18 ? 0.8 : 1;
      const fontSize = avgFontSize * shrink;
      const pw = rawW * shrink;
      const cx = x + pw * 0.5;

      // Soft radial portrait edge mask so edges dissolve cleanly without a boxy rectangle
      const nx = (cx / texW - 0.5) * 2;
      const ny = (cy / texH - 0.45) * 2;
      const radial = Math.hypot(nx * 0.96, ny * 0.92);
      const edgeMask = 1 - smoothstep(0.76, 1.12, radial);

      const sampled = sampleColor(cx, cy, pw * 0.5);
      const rawLum = (0.299 * sampled.r + 0.587 * sampled.g + 0.114 * sampled.b) / 255;
      const contrasted = clamp((rawLum - 0.08) * 1.24, 0, 1);
      const lum = Math.pow(contrasted, 0.82);

      // Compute final phrase color strictly from photo luminance + active palette/color mode
      let tr: number;
      let tg: number;
      let tb: number;
      if (lum < 0.6) {
        const k = lum / 0.6;
        tr = palette.midR * (0.28 + 0.72 * k);
        tg = palette.midG * (0.24 + 0.76 * k);
        tb = palette.midB * (0.24 + 0.76 * k);
      } else {
        const k = (lum - 0.6) / 0.4;
        tr = palette.midR + (palette.hiR - palette.midR) * k;
        tg = palette.midG + (palette.hiG - palette.midG) * k;
        tb = palette.midB + (palette.hiB - palette.midB) * k;
      }

      const boost = 0.72 + lum * 0.65;
      const cr = sampled.r * boost;
      const cg = sampled.g * boost;
      const cb = sampled.b * boost;

      const finalR = clamp(Math.round(tr * (1 - palette.colorMix) + cr * palette.colorMix), 0, 255);
      const finalG = clamp(Math.round(tg * (1 - palette.colorMix) + cg * palette.colorMix), 0, 255);
      const finalB = clamp(Math.round(tb * (1 - palette.colorMix) + cb * palette.colorMix), 0, 255);

      // Faint dark phrases still gently suggest shadow regions just like the reference video
      const finalAlpha = clamp((0.12 + lum * 0.96) * edgeMask, 0, 1);

      // Curved Bezier origin & swirl control point — identical philosophy to the flower bouquet's R3 shader!
      const angle = rnd() * Math.PI * 2;
      const dist = 0.35 + rnd() * 0.68;
      const ox = Math.cos(angle) * dist * texW;
      const oy = Math.sin(angle) * dist * texH;
      const swirlSign = rnd() > 0.5 ? 1 : -1;
      const cxOff = ox * 0.45 + -oy * 0.38 * swirlSign;
      const cyOff = oy * 0.45 + ox * 0.38 * swirlSign - (0.08 + rnd() * 0.14) * texH;

      // Brightest facial highlights & golden embroidery lock in slightly earlier than dark edges,
      // yet spread gradually across the full slow reveal so nothing pops in instantly!
      const lumPriority = (1 - lum) * 0.42;
      const radialPriority = clamp(radial * 0.24, 0, 0.24);
      const startFrac = clamp(0.02 + lumPriority + radialPriority + rnd() * 0.28, 0.02, 0.885);
      // Preserve identical per-word flight duration in seconds despite the longer 19s reveal
      const flightFrac = (0.085 + rnd() * 0.055) * WORD_FLIGHT_SCALE;
      const toneIdx = clamp(Math.floor(lum * 5), 0, 4);

      if (edgeMask > 0.03) {
        particles.push({
          id: particles.length,
          lang: p.lang,
          text: p.text,
          phraseIdx: pick,
          toneIdx,
          colorStr: `rgb(${finalR},${finalG},${finalB})`,
          rtl: p.rtl,
          row: r,
          tx: cx,
          ty: cy,
          w: pw,
          fontSize,
          ox,
          oy,
          cx: cxOff,
          cy: cyOff,
          rot0: (rnd() - 0.5) * 1.35,
          scale0: 1.8 + rnd() * 1.4,
          startFrac,
          flightFrac,
          lum,
          r: finalR,
          g: finalG,
          b: finalB,
          alpha: finalAlpha,
          settled: false,
        });
      }

      x += pw + horizGap + rnd() * 2.2;
    }
    if (particles.length >= targetCount) break;
  }

  // Pre-bake a 5-tone GPU sprite atlas matching this portrait's exact luminance palette
  // so every single in-flight swirling phrase renders via pure GPU drawImage (ZERO fillText per frame!)
  const atlasTones = [0.22, 0.44, 0.64, 0.82, 0.98].map((l) => {
    let ar: number;
    let ag: number;
    let ab: number;
    if (l < 0.6) {
      const k = l / 0.6;
      ar = palette.midR * (0.34 + 0.66 * k);
      ag = palette.midG * (0.3 + 0.7 * k);
      ab = palette.midB * (0.3 + 0.7 * k);
    } else {
      const k = (l - 0.6) / 0.4;
      ar = palette.midR + (palette.hiR - palette.midR) * k;
      ag = palette.midG + (palette.hiG - palette.midG) * k;
      ab = palette.midB + (palette.hiB - palette.midB) * k;
    }
    return `rgb(${Math.round(ar)},${Math.round(ag)},${Math.round(ab)})`;
  });
  const flyAtlas = createPhraseAtlas(atlasTones, 14, 4, 2);

  // Pre-bake a softly feathered, tone-matched photo layer that slowly blooms underneath
  // the glowing text phrases ONLY during the second half of the animation (38% -> 95%)
  const photoCanvas = document.createElement('canvas');
  photoCanvas.width = sampleW;
  photoCanvas.height = sampleH;
  const pCtx = photoCanvas.getContext('2d')!;
  const pImg = pCtx.createImageData(sampleW, sampleH);
  const pOut = pImg.data;
  for (let i = 0; i < sampleW * sampleH; i++) {
    const o = i * 4;
    const sr = pxData[o];
    const sg = pxData[o + 1];
    const sb = pxData[o + 2];
    const rawLum = (0.299 * sr + 0.587 * sg + 0.114 * sb) / 255;
    const lum = Math.pow(clamp((rawLum - 0.08) * 1.18, 0, 1), 0.92);

    let tr: number;
    let tg: number;
    let tb: number;
    if (lum < 0.65) {
      const k = lum / 0.65;
      tr = palette.midR * (0.24 + 0.76 * k);
      tg = palette.midG * (0.2 + 0.8 * k);
      tb = palette.midB * (0.2 + 0.8 * k);
    } else {
      const k = (lum - 0.65) / 0.35;
      tr = palette.midR + (palette.hiR - palette.midR) * k;
      tg = palette.midG + (palette.hiG - palette.midG) * k;
      tb = palette.midB + (palette.hiB - palette.midB) * k;
    }

    const mix = Math.min(1, palette.colorMix + 0.12);
    const boost = 0.74 + lum * 0.42;
    pOut[o] = clamp(Math.round(tr * (1 - mix) + sr * boost * mix), 0, 255);
    pOut[o + 1] = clamp(Math.round(tg * (1 - mix) + sg * boost * mix), 0, 255);
    pOut[o + 2] = clamp(Math.round(tb * (1 - mix) + sb * boost * mix), 0, 255);
    pOut[o + 3] = 255;
  }
  pCtx.putImageData(pImg, 0, 0);

  // Feather edges organically so the softly revealed portrait blends seamlessly into dark velvet + side flowers
  pCtx.globalCompositeOperation = 'destination-in';
  const fGrad = pCtx.createRadialGradient(
    sampleW * 0.5,
    sampleH * 0.44,
    Math.min(sampleW, sampleH) * 0.28,
    sampleW * 0.5,
    sampleH * 0.48,
    Math.max(sampleW, sampleH) * 0.64,
  );
  fGrad.addColorStop(0, 'rgba(255,255,255,1)');
  fGrad.addColorStop(0.7, 'rgba(255,255,255,0.88)');
  fGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pCtx.fillStyle = fGrad;
  pCtx.fillRect(0, 0, sampleW, sampleH);
  pCtx.globalCompositeOperation = 'source-over';

  return {
    texW,
    texH,
    particles,
    photoCanvas,
    flyAtlas,
    totalCount: particles.length,
    rowHeight,
    rowCount,
    accentHex: palette.accentHex,
    bgHex: palette.bgHex,
  };
}

interface DrawStateCache {
  fontKey: string;
  dir: CanvasDirection;
  fillStyle: string;
}

function getPortraitPadding(vw: number, vh: number) {
  const isShortLandscape = vh < 520;
  const isNarrow = vw < 640;
  return {
    padX: isNarrow ? 16 : isShortLandscape ? 28 : 44,
    padTop: isShortLandscape ? 46 : isNarrow ? 64 : 78,
    padBottom: isShortLandscape ? 66 : isNarrow ? 92 : 94,
  };
}

function drawPhraseOnCtx(
  ctx: CanvasRenderingContext2D,
  p: PhraseParticle,
  x: number,
  y: number,
  scale: number,
  rot: number,
  alpha: number,
  dpr: number,
  cache?: DrawStateCache,
) {
  if (alpha <= 0.015) return;
  const quantizedSize = (Math.round(p.fontSize * 2) * 0.5).toFixed(1);
  const dir: CanvasDirection = p.rtl ? 'rtl' : 'ltr';
  const fillStyle = p.colorStr;

  if (rot !== 0) {
    const cos = Math.cos(rot) * scale;
    const sin = Math.sin(rot) * scale;
    ctx.setTransform(dpr * cos, dpr * sin, dpr * -sin, dpr * cos, dpr * x, dpr * y);
  } else {
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * x, dpr * y);
  }
  ctx.globalAlpha = alpha;
  if (!cache || cache.fillStyle !== fillStyle) {
    ctx.fillStyle = fillStyle;
    if (cache) cache.fillStyle = fillStyle;
  }
  if (!cache || cache.fontKey !== quantizedSize) {
    ctx.font = `600 ${quantizedSize}px "Cormorant Garamond", "DM Sans", Georgia, serif`;
    if (cache) cache.fontKey = quantizedSize;
  }
  if (!cache || cache.dir !== dir) {
    ctx.direction = dir;
    if (cache) cache.dir = dir;
  }
  ctx.fillText(p.text, 0, 0);
}

export function PortraitGift({
  theme,
  muted,
  volume,
  particlesEnabled,
  starTrailRef,
  onBackToGifts,
  onThemeChange,
  onToggleParticles,
  onToggleMute,
  onVolumeChange,
  onToast,
}: PortraitGiftProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settledCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gardenRef = useRef<SideFlowerGardenData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const builtRef = useRef<BuiltPortrait | null>(null);
  const imgRef = useRef<{img: HTMLImageElement; isDefault: boolean} | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const animSecRef = useRef(0);
  const shimmerSecRef = useRef(0);
  const idleTimerRef = useRef<number | null>(null);

  const viewRef = useRef({
    zoom: 1,
    targetZoom: 1,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
  });

  const pointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const pinchStartRef = useRef<{dist: number; zoom: number} | null>(null);
  const dragStartRef = useRef<{x: number; y: number; panX: number; panY: number; moved: boolean} | null>(
    null,
  );
  const lastTapRef = useRef(0);
  const lastTapPosRef = useRef<{x: number; y: number} | null>(null);
  const hoveredRef = useRef<{p: PhraseParticle; sx: number; sy: number} | null>(null);
  const pinnedRef = useRef(false);
  const popoverRef = useRef<'theme' | 'audio' | null>(null);
  const phaseRef = useRef<'forming' | 'revealed'>('forming');
  const captionRef = useRef<'first' | 'second'>('first');
  const lastProgressReportRef = useRef(0);

  const [colorMode, setColorMode] = useState<PortraitColorMode>('golden');
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activePopover, setActivePopover] = useState<'theme' | 'audio' | null>(null);
  const [progress, setProgress] = useState(0);
  const [totalPhrases, setTotalPhrases] = useState(0);
  const [phase, setPhase] = useState<'forming' | 'revealed'>('forming');
  const [captionMode, setCaptionMode] = useState<'first' | 'second'>('first');
  const [activePhrase, setActivePhrase] = useState<{
    lang: string;
    text: string;
    rtl?: boolean;
    sx: number;
    sy: number;
    pinned: boolean;
  } | null>(null);
  const [zoomDisplay, setZoomDisplay] = useState(1);

  const pausedRef = useRef(paused);
  const themeRef = useRef(theme);
  const colorModeRef = useRef(colorMode);
  pausedRef.current = paused;
  themeRef.current = theme;
  colorModeRef.current = colorMode;
  popoverRef.current = activePopover;

  const isCompact =
    typeof window !== 'undefined' &&
    (Math.min(window.innerWidth, window.innerHeight) < 700 ||
      (window.matchMedia?.('(pointer: coarse)').matches ?? false));

  const isLowPower =
    typeof window !== 'undefined' &&
    isCompact &&
    (((navigator as Navigator & {deviceMemory?: number}).deviceMemory ?? 8) <= 4 ||
      (navigator.hardwareConcurrency ?? 8) <= 4 ||
      Math.min(window.innerWidth, window.innerHeight) < 420);

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      if (popoverRef.current === null) {
        setControlsVisible(false);
      }
    }, 4500);
  }, []);

  /** Rebuilds the offscreen layer containing ONLY locked/settled phrases up to `curFrac` */
  const rebuildSettledLayer = useCallback((curFrac: number) => {
    const built = builtRef.current;
    if (!built) return;
    let sc = settledCanvasRef.current;
    if (!sc || sc.width !== built.texW || sc.height !== built.texH) {
      sc = document.createElement('canvas');
      sc.width = built.texW;
      sc.height = built.texH;
      settledCanvasRef.current = sc;
    }
    const sCtx = sc.getContext('2d');
    if (!sCtx) return;
    sCtx.clearRect(0, 0, built.texW, built.texH);

    const drawCache: DrawStateCache = {fontKey: '', dir: 'ltr', fillStyle: ''};
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    for (let i = 0; i < built.particles.length; i++) {
      const p = built.particles[i];
      if (curFrac >= p.startFrac + p.flightFrac) {
        p.settled = true;
        drawPhraseOnCtx(sCtx, p, p.tx, p.ty, 1, 0, p.alpha, 1, drawCache);
      } else {
        p.settled = false;
      }
    }
    sCtx.setTransform(1, 0, 0, 1, 0, 0);
    sCtx.globalAlpha = 1;
  }, []);

  const rebuildFromImage = useCallback(
    (resetAnimation: boolean) => {
      const current = imgRef.current;
      if (!current) return;
      if (!gardenRef.current) {
        gardenRef.current = createSideFlowerGarden(isCompact, isLowPower);
      }
      builtRef.current?.flyAtlas.dispose();
      const built = buildPhraseParticles(
        current.img,
        current.isDefault,
        themeRef.current,
        colorModeRef.current,
        isCompact,
        isLowPower,
      );
      builtRef.current = built;
      setTotalPhrases(built.totalCount);

      if (resetAnimation) {
        animSecRef.current = 0;
        phaseRef.current = 'forming';
        captionRef.current = 'first';
        setPaused(false);
        setProgress(0);
        setPhase('forming');
        setCaptionMode('first');
        setActivePhrase(null);
        hoveredRef.current = null;
        viewRef.current = {
          zoom: 1,
          targetZoom: 1,
          panX: 0,
          panY: 0,
          targetPanX: 0,
          targetPanY: 0,
        };
        setZoomDisplay(1);
        rebuildSettledLayer(0);
      } else {
        const curFrac = clamp(animSecRef.current / FORMATION_DURATION_SEC, 0, 1);
        rebuildSettledLayer(curFrac);
      }
      setLoading(false);
    },
    [isCompact, isLowPower, rebuildSettledLayer],
  );

  // Load default portrait once fonts are ready
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        await document.fonts?.ready;
      } catch {
        // Proceed smoothly even if FontFaceSet isn't ready
      }
      if (cancelled) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        imgRef.current = {img, isDefault: true};
        rebuildFromImage(true);
      };
      img.onerror = () => {
        if (cancelled) return;
        setLoading(false);
        onToast('Could not load the portrait image.');
      };
      img.src = DEFAULT_PORTRAIT_URL;
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [onToast, rebuildFromImage]);

  // Recolor settled phrase particles live when mood theme or tone mode changes (preserving formation progress!)
  useEffect(() => {
    if (!imgRef.current) return;
    themeRef.current = theme;
    colorModeRef.current = colorMode;
    rebuildFromImage(false);
  }, [colorMode, rebuildFromImage, theme]);

  const handlePickPhoto = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onerror = () => onToast('Could not read that photo.');
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => onToast('Please choose a valid image file.');
        img.onload = () => {
          imgRef.current = {img, isDefault: false};
          rebuildFromImage(true);
          onToast('Weaving your photo from individual phrases.');
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    },
    [onToast, rebuildFromImage],
  );

  const handleSeek = useCallback(
    (nextFrac: number) => {
      wakeControls();
      const clamped = clamp(nextFrac, 0, 1);
      animSecRef.current = clamped * FORMATION_DURATION_SEC;
      rebuildSettledLayer(clamped);
      setProgress(clamped);
      const nextPhase = clamped >= 0.99 ? 'revealed' : 'forming';
      if (phaseRef.current !== nextPhase) {
        phaseRef.current = nextPhase;
        setPhase(nextPhase);
      }
      const nextCaption = clamped >= 0.56 ? 'second' : 'first';
      if (captionRef.current !== nextCaption) {
        captionRef.current = nextCaption;
        setCaptionMode(nextCaption);
      }
      starTrailRef?.current.clear();
    },
    [rebuildSettledLayer, starTrailRef, wakeControls],
  );

  // Main silky 60fps loop:
  // - Stamps newly landed phrases ONCE onto `settledCanvas` (zero redraw overhead)
  // - Animates ONLY in-flight phrases along curved quadratic Bezier arcs (exact flower shader feel!)
  // - Switches cleanly to razor-sharp culled vector text when zoomed in deeply
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = 1;
    let lastOrientationCompact = Math.min(vw, vh) < 700;
    let lastIsLandscape = vw >= vh;
    let resizeDebounce: number | null = null;
    let isDisposed = false;

    // Pre-baked radial velvet background canvas (rebuilt ONLY on resize or theme change — zero gradient allocs/frame!)
    const bgCanvas = document.createElement('canvas');
    let bgKey = '';
    const ensureBgCanvas = (bgHex: string, fogHex: string) => {
      const key = `${vw}x${vh}:${bgHex}:${fogHex}`;
      if (bgKey === key) return;
      bgKey = key;
      const bw = Math.max(1, Math.round(vw * 0.5));
      const bh = Math.max(1, Math.round(vh * 0.5));
      bgCanvas.width = bw;
      bgCanvas.height = bh;
      const bgCtx = bgCanvas.getContext('2d');
      if (!bgCtx) return;
      bgCtx.fillStyle = bgHex;
      bgCtx.fillRect(0, 0, bw, bh);
      const grad = bgCtx.createRadialGradient(
        bw * 0.5,
        bh * 0.45,
        Math.min(bw, bh) * 0.04,
        bw * 0.5,
        bh * 0.48,
        Math.max(bw, bh) * 0.78,
      );
      grad.addColorStop(0, fogHex);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      bgCtx.globalAlpha = 0.6;
      bgCtx.fillStyle = grad;
      bgCtx.fillRect(0, 0, bw, bh);
      bgCtx.globalAlpha = 1;
    };

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const small = Math.min(vw, vh) < 700;
      dpr = isLowPower ? 1 : Math.min(window.devicePixelRatio || 1, small ? 1.15 : 1.5);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Rebuild side flower garden cleanly when rotating or crossing mobile/tablet breakpoints
      const isLandscape = vw >= vh;
      if (small !== lastOrientationCompact || isLandscape !== lastIsLandscape) {
        lastOrientationCompact = small;
        lastIsLandscape = isLandscape;
        if (resizeDebounce !== null) window.clearTimeout(resizeDebounce);
        resizeDebounce = window.setTimeout(() => {
          if (!isDisposed) {
            disposeSideFlowerGarden(gardenRef.current);
            gardenRef.current = createSideFlowerGarden(small, isLowPower);
          }
        }, 120);
      }
    };
    resize();
    window.addEventListener('resize', resize, {passive: true});
    window.addEventListener('orientationchange', resize, {passive: true});

    const settledDrawCache: DrawStateCache = {fontKey: '', dir: 'ltr', fillStyle: ''};
    let lastBU = -1;
    let prevNibX = 0;
    let prevNibY = 0;

    const frame = (now: number) => {
      if (isDisposed || document.hidden) {
        rafRef.current = null;
        return;
      }
      const rawDt = lastFrameRef.current ? (now - lastFrameRef.current) / 1000 : 0.016;
      lastFrameRef.current = now;
      const dt = Math.min(rawDt, 0.05);

      const built = builtRef.current;
      if (!pausedRef.current && built) {
        if (prefersReduced) {
          animSecRef.current = FORMATION_DURATION_SEC;
        } else {
          animSecRef.current = Math.min(FORMATION_DURATION_SEC, animSecRef.current + dt);
        }
        shimmerSecRef.current += dt;
      }

      const curFrac = clamp(animSecRef.current / FORMATION_DURATION_SEC, 0, 1);

      if (now - lastProgressReportRef.current > 220) {
        lastProgressReportRef.current = now;
        setProgress(curFrac);
      }

      if (curFrac >= 0.99 && phaseRef.current !== 'revealed') {
        phaseRef.current = 'revealed';
        setPhase('revealed');
      }
      if (curFrac >= 0.56 && captionRef.current !== 'second') {
        captionRef.current = 'second';
        setCaptionMode('second');
      }

      const v = viewRef.current;
      const lf = 1 - Math.exp(-10 * dt);
      v.zoom += (v.targetZoom - v.zoom) * lf;
      v.panX += (v.targetPanX - v.panX) * lf;
      v.panY += (v.targetPanY - v.panY) * lf;

      // Single drawImage blit for velvet darkness + ambient radial glow
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ensureBgCanvas(built ? built.bgHex : '#050206', themeRef.current.scene.fog);
      ctx.drawImage(bgCanvas, 0, 0, vw, vh);

      // Living bouquet-style typographic flowers framing both sides (cached + GPU atlas!)
      if (gardenRef.current) {
        renderSideFlowerGarden(
          ctx,
          gardenRef.current,
          vw,
          vh,
          curFrac,
          shimmerSecRef.current,
          themeRef.current,
          colorModeRef.current,
          dpr,
        );
      }

      if (built) {
        const {padX, padTop, padBottom} = getPortraitPadding(vw, vh);
        const availW = Math.max(120, vw - padX * 2);
        const availH = Math.max(140, vh - padTop - padBottom);
        const fitScale = Math.min(availW / built.texW, availH / built.texH);
        const totalScale = fitScale * v.zoom;

        const drawW = built.texW * totalScale;
        const drawH = built.texH * totalScale;
        const maxPanX = Math.max(0, (drawW - vw * 0.5) * 0.5);
        const maxPanY = Math.max(0, (drawH - vh * 0.5) * 0.5);
        v.targetPanX = clamp(v.targetPanX, -maxPanX, maxPanX);
        v.targetPanY = clamp(v.targetPanY, -maxPanY, maxPanY);

        const ox = vw * 0.5 - drawW * 0.5 + v.panX;
        const oy = (padTop + (vh - padBottom)) * 0.5 - drawH * 0.5 + v.panY;

        // Softly bloom the photo luminance slowly behind the glowing text phrases (38% -> 95%)
        const photoBloom = smoothstep(0.38, 0.95, curFrac);
        if (photoBloom > 0.005) {
          const zoomFade = clamp(1 - (v.zoom - 1.5) * 0.16, 0.28, 1);
          ctx.globalAlpha = photoBloom * 0.58 * zoomFade;
          ctx.drawImage(built.photoCanvas, ox, oy, drawW, drawH);
          ctx.globalAlpha = 1;
        }

        const sc = settledCanvasRef.current;
        const sCtx = sc?.getContext('2d') ?? null;

        // 1. Stamp newly landed phrases ONCE onto `settledCanvas` (zero save/restore overhead!)
        if (sCtx) {
          sCtx.textAlign = 'center';
          sCtx.textBaseline = 'middle';
          let stampedAny = false;
          for (let i = 0; i < built.particles.length; i++) {
            const p = built.particles[i];
            if (!p.settled && curFrac >= p.startFrac + p.flightFrac) {
              p.settled = true;
              stampedAny = true;
              drawPhraseOnCtx(sCtx, p, p.tx, p.ty, 1, 0, p.alpha, 1, settledDrawCache);
            }
          }
          if (stampedAny) {
            sCtx.setTransform(1, 0, 0, 1, 0, 0);
            sCtx.globalAlpha = 1;
          }
        }

        // 2. Render settled phrases: fast cached canvas at normal zoom, culled vector text when zoomed deep
        if (v.zoom <= 1.6 && sc) {
          ctx.drawImage(sc, ox, oy, drawW, drawH);
        } else {
          const minTx = ((0 - ox) / drawW) * built.texW - 60;
          const maxTx = ((vw - ox) / drawW) * built.texW + 60;
          const minTy = ((0 - oy) / drawH) * built.texH - 28;
          const maxTy = ((vh - oy) / drawH) * built.texH + 28;
          const zoomCache: DrawStateCache = {fontKey: '', dir: 'ltr', fillStyle: ''};
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let i = 0; i < built.particles.length; i++) {
            const p = built.particles[i];
            if (!p.settled) continue;
            if (p.tx < minTx || p.tx > maxTx || p.ty < minTy || p.ty > maxTy) continue;
            drawPhraseOnCtx(
              ctx,
              p,
              ox + p.tx * totalScale,
              oy + p.ty * totalScale,
              totalScale,
              0,
              p.alpha,
              dpr,
              zoomCache,
            );
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.globalAlpha = 1;
        }

        // 3. Animate ONLY currently in-flight phrases via GPU PhraseSpriteAtlas (ZERO fillText per frame!)
        if (curFrac < 1) {
          const atlas = built.flyAtlas;
          const invAtlasBase = 1 / 14;
          for (let i = 0; i < built.particles.length; i++) {
            const p = built.particles[i];
            if (p.settled || curFrac < p.startFrac) continue;
            const local = clamp((curFrac - p.startFrac) / p.flightFrac, 0, 1);
            const inv = 1 - local;
            const e = 1 - inv * inv * inv;
            const q0 = (1 - e) * (1 - e);
            const q1 = 2 * (1 - e) * e;
            const px = p.tx + q0 * p.ox + q1 * p.cx;
            const py = p.ty + q0 * p.oy + q1 * p.cy;
            const sx = ox + px * totalScale;
            const sy = oy + py * totalScale;
            if (sx < -120 || sx > vw + 120 || sy < -60 || sy > vh + 60) continue;

            const curScale = totalScale * (p.scale0 + (1 - p.scale0) * e);
            const curRot = p.rot0 * (1 - e);
            const enter = smoothstep(0, 0.25, local);
            const flyAlpha = enter * (0.28 + 0.72 * p.alpha);
            const spriteScale = p.fontSize * invAtlasBase * curScale;
            drawAtlasSprite(ctx, atlas, p.phraseIdx, p.toneIdx, sx, sy, spriteScale, curRot, flyAlpha, dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.globalAlpha = 1;
        } else {
          // Gentle breathing light sheen sweeping slowly over the locked phrases
          const waveCycle = (shimmerSecRef.current * 0.16) % 1;
          const waveY = oy - drawH * 0.2 + waveCycle * drawH * 1.4;
          const sheen = ctx.createLinearGradient(0, waveY - drawH * 0.14, 0, waveY + drawH * 0.14);
          sheen.addColorStop(0, 'rgba(255,255,255,0)');
          sheen.addColorStop(0.5, built.accentHex);
          sheen.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.09;
          ctx.fillStyle = sheen;
          ctx.fillRect(ox, oy, drawW, drawH);
          ctx.restore();
        }

        // 4. Calligraphic glowing Copperplate letter "B" trace + live sparkling star-trail emission (0% -> 52%)
        const emitter = starTrailRef?.current;
        const bDrawStart = 0.015;
        const bDrawEnd = 0.38;
        const bFadeStart = 0.35;
        const bFadeEnd = 0.54;
        if (curFrac >= bDrawStart && curFrac <= bFadeEnd) {
          const bAlpha = 1 - smoothstep(bFadeStart, bFadeEnd, curFrac);
          const bU = clamp((curFrac - bDrawStart) / (bDrawEnd - bDrawStart), 0, 1);
          const bSize = Math.min(drawW, drawH) * 0.72;
          const bCx = ox + drawW * 0.5;
          const bCy = oy + drawH * 0.44;
          const strokeColor = colorModeRef.current === 'golden' ? '#ffefd8' : built.accentHex;
          const baseW = Math.max(1.5, bSize * 0.0075);

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.globalCompositeOperation = 'lighter';

          // Render each Copperplate segment with its authentic thick/hairline pen weight
          for (let si = 0; si < LETTER_B_STROKES.length; si++) {
            const seg = LETTER_B_STROKES[si];
            if (bU <= seg.t0) break;
            const segFrac = clamp((bU - seg.t0) / Math.max(0.0001, seg.t1 - seg.t0), 0, 1);
            const steps = 20;
            const lastStep = Math.max(1, Math.ceil(segFrac * steps));
            const p0 = evalBStroke(seg, 0);

            ctx.beginPath();
            ctx.moveTo(bCx + p0.x * bSize, bCy + p0.y * bSize);
            for (let k = 1; k <= lastStep; k++) {
              const pt = evalBStroke(seg, Math.min(segFrac, k / steps));
              ctx.lineTo(bCx + pt.x * bSize, bCy + pt.y * bSize);
            }

            // Soft wide atmospheric aura stroke
            ctx.strokeStyle = built.accentHex;
            ctx.globalAlpha = bAlpha * 0.22;
            ctx.lineWidth = Math.max(8, bSize * (0.036 + seg.weight * 0.014));
            ctx.stroke();

            // Warm mid glow
            ctx.globalAlpha = bAlpha * 0.48;
            ctx.lineWidth = Math.max(3.2, baseW * (1.6 + seg.weight * 1.15));
            ctx.stroke();

            // Crisp luminous ivory-gold Copperplate core with thick-downstroke contrast
            ctx.strokeStyle = strokeColor;
            ctx.globalAlpha = bAlpha * 0.94;
            ctx.lineWidth = Math.max(1.2, baseW * (0.55 + seg.weight * 0.95));
            ctx.stroke();
          }

          // Finishing ball terminal dot at bottom-left flourish curl
          if (bU >= 0.72) {
            ctx.fillStyle = strokeColor;
            ctx.globalAlpha = bAlpha * 0.92;
            ctx.beginPath();
            ctx.arc(bCx - 0.447 * bSize, bCy + 0.243 * bSize, Math.max(1.8, baseW * 1.15), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Emit sparkling star-trail samples along the active nib position into ParticleOverlay!
          if (emitter && !prefersReduced) {
            if (bU < 0.999 && curFrac <= bDrawEnd + 0.02) {
              const nibLocal = sampleLetterB(bU);
              const nibX = bCx + nibLocal.x * bSize;
              const nibY = bCy + nibLocal.y * bSize;
              emitter.head.x = nibX;
              emitter.head.y = nibY;
              emitter.head.active = true;
              emitter.head.alpha = bAlpha;

              if (!pausedRef.current && bU > lastBU + 0.004) {
                const distJump = lastBU >= 0 ? Math.hypot(nibX - prevNibX, nibY - prevNibY) : 0;
                const isPenLift = distJump > bSize * 0.14;
                const vx = lastBU >= 0 && !isPenLift ? (nibX - prevNibX) / Math.max(0.016, dt) : 0;
                const vy = lastBU >= 0 && !isPenLift ? (nibY - prevNibY) / Math.max(0.016, dt) : -24;

                // Sub-sample gently so fast sweeps leave continuous ribbons of glowing starlight
                if (lastBU >= 0 && !isPenLift && bU - lastBU > 0.012) {
                  const midU = (lastBU + bU) * 0.5;
                  const midPt = sampleLetterB(midU);
                  emitter.samples.push({
                    x: bCx + midPt.x * bSize,
                    y: bCy + midPt.y * bSize,
                    vx,
                    vy,
                    intensity: bAlpha,
                  });
                }
                emitter.samples.push({x: nibX, y: nibY, vx, vy, intensity: bAlpha});
                if (emitter.samples.length > 26) {
                  emitter.samples.splice(0, emitter.samples.length - 26);
                }
                prevNibX = nibX;
                prevNibY = nibY;
                lastBU = bU;
              }
            } else {
              emitter.head.alpha = Math.max(0, emitter.head.alpha - dt * 2.4);
              emitter.head.active = emitter.head.alpha > 0.02;
              lastBU = bU;
            }
          }
        } else if (emitter && emitter.head.active) {
          emitter.head.active = false;
          emitter.head.alpha = 0;
          lastBU = -1;
        }

        // 5. Interactive circular magnifying discovery lens reticle (locks onto phrase when zoomed/panned)
        const hovered = hoveredRef.current;
        if (hovered && (hovered.p.settled || pinnedRef.current)) {
          const rx = ox + hovered.p.tx * totalScale;
          const ry = oy + hovered.p.ty * totalScale;
          hovered.sx = rx;
          hovered.sy = ry;
          const r = vw < 640 ? (pinnedRef.current ? 24 : 22) : pinnedRef.current ? 22 : 20;
          ctx.save();
          if (pinnedRef.current) {
            ctx.strokeStyle = built.accentHex;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.arc(rx, ry, r + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          ctx.strokeStyle = 'rgba(255,244,230,0.92)';
          ctx.lineWidth = pinnedRef.current ? 1.8 : 1.4;
          ctx.beginPath();
          ctx.arc(rx, ry, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fill();
          ctx.restore();
        }
      }

      rafRef.current = window.requestAnimationFrame(frame);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      } else if (!isDisposed && rafRef.current === null) {
        lastFrameRef.current = 0;
        rafRef.current = window.requestAnimationFrame(frame);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      rafRef.current = window.requestAnimationFrame(frame);
    }

    return () => {
      isDisposed = true;
      bgCanvas.width = 0;
      bgCanvas.height = 0;
      starTrailRef?.current.clear();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (resizeDebounce !== null) window.clearTimeout(resizeDebounce);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isLowPower, starTrailRef]);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      // Immediately release offscreen canvas RAM on mobile when switching views
      disposeSideFlowerGarden(gardenRef.current);
      gardenRef.current = null;
      if (settledCanvasRef.current) {
        settledCanvasRef.current.width = 0;
        settledCanvasRef.current.height = 0;
        settledCanvasRef.current = null;
      }
      if (builtRef.current?.photoCanvas) {
        builtRef.current.photoCanvas.width = 0;
        builtRef.current.photoCanvas.height = 0;
      }
      builtRef.current?.flyAtlas.dispose();
    };
  }, []);

  const pickParticleAt = useCallback(
    (clientX: number, clientY: number, allowAnyState = false): {p: PhraseParticle; sx: number; sy: number} | null => {
      const built = builtRef.current;
      const canvas = canvasRef.current;
      if (!built || !canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const vw = rect.width;
      const vh = rect.height;
      const {padX, padTop, padBottom} = getPortraitPadding(vw, vh);
      const availW = Math.max(120, vw - padX * 2);
      const availH = Math.max(140, vh - padTop - padBottom);
      const fitScale = Math.min(availW / built.texW, availH / built.texH);
      const totalScale = fitScale * viewRef.current.zoom;
      const drawW = built.texW * totalScale;
      const drawH = built.texH * totalScale;
      const ox = vw * 0.5 - drawW * 0.5 + viewRef.current.panX;
      const oy = (padTop + (vh - padBottom)) * 0.5 - drawH * 0.5 + viewRef.current.panY;

      const tx = ((clientX - rect.left - ox) / drawW) * built.texW;
      const ty = ((clientY - rect.top - oy) / drawH) * built.texH;
      // Generous outer margin on clicks/taps so edges of the portrait are always responsive
      const edgePad = allowAnyState ? built.texW * 0.04 : 0;
      if (tx < -edgePad || tx > built.texW + edgePad || ty < -edgePad || ty > built.texH + edgePad) {
        return null;
      }

      // Pass 1: exact tight hit on a visible settled phrase
      let best: PhraseParticle | null = null;
      let bestDist = Infinity;
      for (let i = 0; i < built.particles.length; i++) {
        const p = built.particles[i];
        if (!p.settled || p.alpha < 0.06) continue;
        const dy = Math.abs(ty - p.ty);
        if (dy > built.rowHeight * 1.4) continue;
        const dx = Math.abs(tx - p.tx);
        if (dx <= p.w * 0.65) {
          const d = dy * 2 + dx * 0.15;
          if (d < bestDist) {
            bestDist = d;
            best = p;
          }
        }
      }

      // Pass 2 (for clicks/taps anywhere on the photo): match the nearest phrase even in dark shadows or gaps
      if (!best && allowAnyState) {
        let bestSq = Infinity;
        for (let i = 0; i < built.particles.length; i++) {
          const p = built.particles[i];
          const dx = tx - p.tx;
          const dy = ty - p.ty;
          const sq = dx * dx + dy * dy * 1.6;
          if (sq < bestSq) {
            bestSq = sq;
            best = p;
          }
        }
      }

      if (!best) return null;
      return {
        p: best,
        sx: rect.left + ox + best.tx * totalScale,
        sy: rect.top + oy + best.ty * totalScale,
      };
    },
    [],
  );

  const clearActivePhrase = useCallback(() => {
    pinnedRef.current = false;
    hoveredRef.current = null;
    setActivePhrase(null);
  }, []);

  const handleZoomBy = useCallback(
    (delta: number) => {
      wakeControls();
      const v = viewRef.current;
      v.targetZoom = clamp(v.targetZoom * delta, 1, 6);
      if (v.targetZoom <= 1.02) {
        v.targetZoom = 1;
        v.targetPanX = 0;
        v.targetPanY = 0;
      }
      setZoomDisplay(Number(v.targetZoom.toFixed(1)));
      if (pinnedRef.current) clearActivePhrase();
    },
    [clearActivePhrase, wakeControls],
  );

  const handleResetView = useCallback(() => {
    wakeControls();
    viewRef.current.targetZoom = 1;
    viewRef.current.targetPanX = 0;
    viewRef.current.targetPanY = 0;
    setZoomDisplay(1);
    clearActivePhrase();
  }, [clearActivePhrase, wakeControls]);

  const handleReplay = useCallback(() => {
    wakeControls();
    animSecRef.current = 0;
    phaseRef.current = 'forming';
    captionRef.current = 'first';
    setPaused(false);
    setProgress(0);
    setPhase('forming');
    setCaptionMode('first');
    clearActivePhrase();
    viewRef.current.targetZoom = 1;
    viewRef.current.targetPanX = 0;
    viewRef.current.targetPanY = 0;
    setZoomDisplay(1);
    starTrailRef?.current.clear();
    rebuildSettledLayer(0);
  }, [clearActivePhrase, rebuildSettledLayer, starTrailRef, wakeControls]);

  // Allow Escape key to dismiss a pinned language card cleanly on keyboard/tablet devices
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearActivePhrase();
        setActivePopover(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearActivePhrase]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    wakeControls();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture failures on older browsers
    }
    pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = {dist, zoom: viewRef.current.targetZoom};
      dragStartRef.current = null;
      if (pinnedRef.current) clearActivePhrase();
    } else if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: viewRef.current.targetPanX,
        panY: viewRef.current.targetPanY,
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    wakeControls();
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    }

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartRef.current.dist > 10) {
        const nextZoom = clamp(
          pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist),
          1,
          6,
        );
        viewRef.current.targetZoom = nextZoom;
        setZoomDisplay(Number(nextZoom.toFixed(1)));
      }
      return;
    }

    const dragThreshold = e.pointerType === 'touch' ? 14 : 6;
    if (dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > dragThreshold) {
        dragStartRef.current.moved = true;
        if (viewRef.current.targetZoom > 1.05 && pinnedRef.current) {
          clearActivePhrase();
        }
      }
      if (viewRef.current.targetZoom > 1.05) {
        viewRef.current.targetPanX = dragStartRef.current.panX + dx;
        viewRef.current.targetPanY = dragStartRef.current.panY + dy;
      }
    }

    // Live hover preview on mouse devices only when no phrase is pinned by click
    if (e.pointerType !== 'touch' && !pinnedRef.current) {
      const hit = pickParticleAt(e.clientX, e.clientY, false);
      if (hit) {
        hoveredRef.current = hit;
        setActivePhrase({
          lang: hit.p.lang,
          text: hit.p.text,
          rtl: hit.p.rtl,
          sx: hit.sx,
          sy: hit.sy,
          pinned: false,
        });
      } else {
        hoveredRef.current = null;
        setActivePhrase(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;

    const drag = dragStartRef.current;
    dragStartRef.current = null;

    if (drag && !drag.moved) {
      if (activePopover !== null) {
        setActivePopover(null);
        return;
      }

      // Check double-tap/double-click zoom only when hitting the same tight spot twice rapidly
      const now = performance.now();
      const prevTap = lastTapPosRef.current;
      const isDoubleTap =
        now - lastTapRef.current < 280 &&
        prevTap !== null &&
        Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 28;
      if (isDoubleTap) {
        if (viewRef.current.targetZoom > 1.4) {
          handleResetView();
        } else {
          viewRef.current.targetZoom = 2.6;
          setZoomDisplay(2.6);
          clearActivePhrase();
        }
        lastTapRef.current = 0;
        lastTapPosRef.current = null;
        return;
      }
      lastTapRef.current = now;
      lastTapPosRef.current = {x: e.clientX, y: e.clientY};

      // Always resolve & pin the clicked/tapped language anywhere inside the photo on EVERY device!
      const hit = pickParticleAt(e.clientX, e.clientY, true);
      if (hit) {
        pinnedRef.current = true;
        hoveredRef.current = hit;
        setActivePhrase({
          lang: hit.p.lang,
          text: hit.p.text,
          rtl: hit.p.rtl,
          sx: hit.sx,
          sy: hit.sy,
          pinned: true,
        });
      } else {
        clearActivePhrase();
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    wakeControls();
    handleZoomBy(e.deltaY < 0 ? 1.16 : 0.86);
  };

  const panelStyle: CSSProperties = {
    backgroundColor: theme.surface,
    borderColor: theme.accentBorder,
    color: theme.textPrimary,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 18px 44px rgba(0, 0, 0, 0.48)',
  };

  // Flip pill cleanly below the reticle if tapped near the top edge so it's never clipped on any device
  const pillStyle: CSSProperties | undefined =
    activePhrase && typeof window !== 'undefined'
      ? (() => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const halfPad = Math.min(118, vw * 0.34);
          const x = Math.round(clamp(activePhrase.sx, halfPad, Math.max(halfPad, vw - halfPad)));
          const showBelow = activePhrase.sy < 140;
          const y = showBelow
            ? Math.round(clamp(activePhrase.sy + 34, 62, vh - 120))
            : Math.round(clamp(activePhrase.sy - 34, 72, Math.max(72, vh - 110)));
          return {
            ...panelStyle,
            transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, ${showBelow ? '0%' : '-100%'})`,
          };
        })()
      : undefined;

  return (
    <section
      aria-label="Portrait formed gradually from individual I love you phrases across 117 languages"
      className="relative h-[100dvh] w-screen overflow-hidden bg-[#050206] select-none"
      onPointerMove={wakeControls}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handlePickPhoto(file);
          e.target.value = '';
        }}
      />

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStartRef.current = null;
          pinchStartRef.current = null;
        }}
        onPointerLeave={(e) => {
          // Never dismiss tapped/pinned phrases on mobile touchscreens or after desktop click
          if (e.pointerType !== 'touch' && !pinnedRef.current) {
            hoveredRef.current = null;
            setActivePhrase(null);
          }
        }}
        onWheel={handleWheel}
        className={`block h-full w-full touch-none ${
          zoomDisplay > 1.05 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
        }`}
      />

      {/* Quiet poetic header */}
      <div className="pointer-events-none fixed inset-x-0 top-[max(14px,env(safe-area-inset-top))] z-10 flex flex-col items-center px-[max(24px,env(safe-area-inset-left),env(safe-area-inset-right))] text-center">
        <div className="flex items-center justify-center gap-3">
          <span
            aria-hidden="true"
            className="hidden h-px w-8 sm:block"
            style={{background: `linear-gradient(to right, transparent, ${theme.accentBorder})`}}
          />
          <p
            className="font-[var(--font-display)] text-[clamp(21px,4.2vw,34px)] leading-tight italic tracking-wide transition-opacity duration-700"
            style={{
              color: colorMode === 'golden' ? '#fff3e2' : theme.textPrimary,
              textShadow: '0 2px 20px rgba(0,0,0,0.9)',
            }}
          >
            {captionMode === 'first' ? 'one love, every language' : 'until it became you'}
          </p>
          <span
            aria-hidden="true"
            className="hidden h-px w-8 sm:block"
            style={{background: `linear-gradient(to left, transparent, ${theme.accentBorder})`}}
          />
        </div>
      </div>

      {/* Subtle loading state */}
      {loading && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <p className="font-[var(--font-display)] text-xl italic tracking-wide text-white/75">
            Gathering phrases of love…
          </p>
        </div>
      )}

      {/* Language discovery pill anchored cleanly above or below the clicked/hovered phrase */}
      {activePhrase && pillStyle && (
        <div
          aria-live="polite"
          style={pillStyle}
          className={`keepsake-fade fixed top-0 left-0 z-20 flex max-w-[min(280px,calc(100vw-24px))] items-center gap-2.5 rounded-2xl border px-3.5 py-2 backdrop-blur-md ${
            activePhrase.pinned ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="min-w-0 text-center">
            <p className="font-[var(--font-display)] text-[16px] italic leading-tight tracking-wide">
              {activePhrase.lang}
            </p>
            <p
              dir={activePhrase.rtl ? 'rtl' : 'ltr'}
              className="mt-0.5 text-xs leading-snug font-medium"
              style={{color: theme.accentSoft}}
            >
              {activePhrase.text}
            </p>
          </div>
          {activePhrase.pinned && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearActivePhrase();
              }}
              aria-label="Close language label"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Quiet bottom helper hint */}
      {phase === 'revealed' && !activePhrase && zoomDisplay <= 1.05 && controlsVisible && (
        <p
          className="pointer-events-none fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 whitespace-nowrap text-center text-[11px] tracking-wide opacity-65 md:bottom-[94px]"
          style={{color: theme.textMuted}}
        >
          {isCompact
            ? 'Tap anywhere on the photo to read its language'
            : 'Click or hover anywhere on the photo to read its language'}
        </p>
      )}

      {/* Quiet auto-hiding floating control dock with formation timeline scrubber */}
      <div
        className={`fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center transition-all duration-300 ease-out motion-reduce:transition-none ${
          controlsVisible || activePopover !== null
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-2 opacity-0'
        }`}
      >
        {/* Theme & color tone popover */}
        {activePopover === 'theme' && (
          <div
            role="dialog"
            aria-label="Portrait style and mood"
            style={panelStyle}
            className="keepsake-popover mb-2.5 max-h-[calc(100dvh-132px)] w-[min(310px,calc(100vw-24px))] overflow-y-auto rounded-2xl border p-4 backdrop-blur-md md:backdrop-blur-xl"
          >
            <p className="text-[10px] font-medium tracking-[0.22em] uppercase" style={{color: theme.textMuted}}>
              Portrait tone
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-white/6 p-1">
              {(
                [
                  {id: 'golden', label: 'Golden'},
                  {id: 'rose', label: 'Mood'},
                  {id: 'color', label: 'Color'},
                ] as {id: PortraitColorMode; label: string}[]
              ).map((item) => {
                const active = colorMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setColorMode(item.id)}
                    aria-pressed={active}
                    style={active ? {backgroundColor: theme.accentBg, color: theme.textPrimary} : undefined}
                    className={`h-9 cursor-pointer rounded-lg text-xs font-medium transition-colors ${
                      active ? '' : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="my-3 h-px bg-white/10" />

            <p className="text-[10px] font-medium tracking-[0.22em] uppercase" style={{color: theme.textMuted}}>
              Mood theme
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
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
                    className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-white/8"
                  >
                    <span
                      aria-hidden="true"
                      style={{background: item.swatch}}
                      className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                    />
                    <span className="truncate font-medium">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Audio popover */}
        {activePopover === 'audio' && (
          <div
            role="dialog"
            aria-label="Audio settings"
            style={panelStyle}
            className="keepsake-popover mb-2.5 max-h-[calc(100dvh-132px)] w-[min(270px,calc(100vw-24px))] overflow-y-auto rounded-2xl border p-4 backdrop-blur-md md:backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] font-medium tracking-[0.22em] uppercase" style={{color: theme.textMuted}}>
                Soundtrack
              </span>
              <button
                type="button"
                onClick={onToggleMute}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-xs font-medium hover:bg-white/10"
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
          </div>
        )}

        {/* Formation progress scrubber pill */}
        {!loading && totalPhrases > 0 && (
          <div
            style={panelStyle}
            className="mb-2 flex w-[min(320px,calc(100vw-24px))] items-center gap-2.5 rounded-full border px-3.5 py-1.5 backdrop-blur-md"
          >
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={progress}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Formation progress"
              style={{color: theme.accent}}
              className="keepsake-slider flex-1"
            />
            <span className="shrink-0 text-[11px] tabular-nums opacity-80">
              {Math.round(progress * 100)}%
            </span>
          </div>
        )}

        <nav
          aria-label="Portrait controls"
          style={panelStyle}
          className="flex max-w-[calc(100vw-16px)] items-center gap-0.5 rounded-full border px-1.5 py-1 backdrop-blur-md sm:gap-1 sm:px-2 md:backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={onBackToGifts}
            aria-label="Back to gifts"
            title="All gifts"
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors hover:bg-white/10 sm:px-3 md:h-9"
          >
            <ArrowLeft className="h-3.5 w-3.5" style={{color: theme.accent}} />
            <span className="hidden sm:inline">Gifts</span>
          </button>

          <div aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-white/14 min-[380px]:block" />

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Resume reveal' : 'Pause reveal'}
            title={paused ? 'Resume' : 'Pause'}
            className="flex h-10 w-8 min-[380px]:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 md:h-9 md:w-9"
          >
            {paused ? <Play className="h-4 w-4 translate-x-[1px]" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay portrait reveal"
            title="Replay reveal"
            className="flex h-10 w-8 min-[380px]:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 md:h-9 md:w-9"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleZoomBy(0.8)}
            aria-label="Zoom out"
            title="Zoom out"
            className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 sm:flex"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleZoomBy(1.28)}
            aria-label="Zoom in"
            title="Zoom in"
            className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 sm:flex"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <div aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-white/14 min-[380px]:block" />

          <button
            type="button"
            onClick={() => setActivePopover((p) => (p === 'theme' ? null : 'theme'))}
            aria-expanded={activePopover === 'theme'}
            aria-label="Portrait tone and mood"
            title="Tone & mood"
            style={activePopover === 'theme' ? {backgroundColor: theme.accentBg} : undefined}
            className="flex h-10 w-8 min-[380px]:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 md:h-9 md:w-9"
          >
            <Palette className="h-4 w-4" style={{color: theme.accent}} />
          </button>

          <button
            type="button"
            onClick={onToggleParticles}
            aria-pressed={particlesEnabled}
            aria-label={particlesEnabled ? 'Hide sparkles and petals' : 'Show sparkles and petals'}
            title="Sparkles & petals"
            style={particlesEnabled ? {backgroundColor: theme.accentBg} : undefined}
            className="flex h-10 w-8 min-[380px]:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 md:h-9 md:w-9"
          >
            <Sparkles
              className={`h-4 w-4 transition-opacity ${particlesEnabled ? 'opacity-100' : 'opacity-55'}`}
              style={particlesEnabled ? {color: theme.accent} : undefined}
            />
          </button>

          <button
            type="button"
            onClick={() => setActivePopover((p) => (p === 'audio' ? null : 'audio'))}
            aria-expanded={activePopover === 'audio'}
            aria-label="Sound settings"
            title="Sound"
            style={activePopover === 'audio' ? {backgroundColor: theme.accentBg} : undefined}
            className="flex h-10 w-8 min-[380px]:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 md:h-9 md:w-9"
          >
            {muted ? <VolumeX className="h-4 w-4 opacity-70" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Try another photo"
            title="Change photo"
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors hover:bg-white/10 sm:px-3 md:h-9"
          >
            <ImagePlus className="h-3.5 w-3.5" style={{color: theme.accent}} />
            <span className="hidden sm:inline">Photo</span>
          </button>
        </nav>
      </div>
    </section>
  );
}
