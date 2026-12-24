import {LOVE_PHRASES} from '../data/phrases';
import {type MoodTheme} from '../data/themes';
import {createPhraseAtlas, drawAtlasSprite, type PhraseAtlas} from './phraseAtlas';
import {type PortraitColorMode} from './PortraitGift';

export interface FlowerPhraseDot {
  // Position in normalized viewport space (x: 0..1, y: 0..1)
  tx: number;
  ty: number;
  // Angle along stem/leaf/petal
  angle: number;
  // Font scale relative to viewport minDim
  fontSize: number;
  text: string;
  phraseIdx: number;
  // Curved Bezier origin offset (relative to target in px-normalized coords)
  ox: number;
  oy: number;
  cx: number;
  cy: number;
  // Bloom rotation offset (tight bud -> open flower)
  budAngle: number;
  budRadiusScale: number;
  hx: number; // hinge x (flower center or stem attachment)
  hy: number;
  // Staggered timing across 0..1 timeline
  tStart: number;
  tFly: number;
  tBloomStart: number;
  tBloomDur: number;
  // Part: 0 stem, 1 leaf, 2 petal, 3 center
  part: 0 | 1 | 2 | 3;
  // Palette index (resolved dynamically from theme + colorMode)
  tone: number; // 0 dark, 1 mid, 2 bright, 3 highlight
  alpha: number;
  swayWeight: number;
  phase: number;
  stamped?: boolean;
}

export interface FlowerHalo {
  cx: number;
  cy: number;
  radius: number;
  tStart: number;
  kind: 'rose' | 'lily' | 'tulip';
  side: 'left' | 'right';
}

export interface SideFlowerGardenData {
  dots: FlowerPhraseDot[];
  halos: FlowerHalo[];
  isMobile: boolean;
  settledCanvas?: HTMLCanvasElement | null;
  settledCtx?: CanvasRenderingContext2D | null;
  settledKey?: string;
  settledLastFrac?: number;
  haloSprite?: HTMLCanvasElement | null;
  haloSpriteKey?: string;
  atlas?: PhraseAtlas | null;
  atlasKey?: string;
}

interface FlowerSpec {
  side: 'left' | 'right';
  kind: 'rose' | 'lily' | 'tulip';
  baseX: number;
  baseY: number;
  headX: number;
  headY: number;
  radius: number;
  t0: number; // 0..0.55
  phase: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Evaluates a cubic Bezier point for graceful organic flower stems */
function cubicPt(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  t: number,
) {
  const s = 1 - t;
  const s2 = s * s;
  const t2 = t * t;
  return {
    x: s2 * s * x0 + 3 * s2 * t * x1 + 3 * s * t2 * x2 + t2 * t * x3,
    y: s2 * s * y0 + 3 * s2 * t * y1 + 3 * s * t2 * y2 + t2 * t * y3,
  };
}

/**
 * Generates bouquet-style typographic flowers (stems, leaves, roses, lilies, tulips)
 * framing both sides of the portrait so the side screens bloom in the exact same style as Gift I.
 */
export function createSideFlowerGarden(isMobile: boolean, isLowPower: boolean): SideFlowerGardenData {
  let seed = 31415;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Pick compact graceful phrases for stems, leaves, and petals (store exact index into LOVE_PHRASES for atlas blit!)
  const shortIndices: number[] = [];
  for (let i = 0; i < LOVE_PHRASES.length; i++) {
    if (LOVE_PHRASES[i].text.length <= 15) shortIndices.push(i);
  }
  const poolIdx = shortIndices.length >= 24 ? shortIndices : LOVE_PHRASES.map((_, i) => i);
  const nextPhraseIdx = () => poolIdx[Math.floor(rnd() * poolIdx.length)];

  // Adapt flower framing smoothly across narrow phones, tablets, landscape phones, and wide desktops
  const specs: FlowerSpec[] = isMobile
    ? [
        {side: 'left', kind: 'rose', baseX: -0.02, baseY: 1.05, headX: 0.1, headY: 0.72, radius: 0.105, t0: 0.12, phase: 0.4},
        {side: 'left', kind: 'lily', baseX: -0.04, baseY: 0.96, headX: 0.08, headY: 0.27, radius: 0.095, t0: 0.22, phase: 1.6},
        {side: 'right', kind: 'rose', baseX: 1.02, baseY: 1.05, headX: 0.9, headY: 0.68, radius: 0.105, t0: 0.16, phase: 2.3},
        {side: 'right', kind: 'tulip', baseX: 1.04, baseY: 0.96, headX: 0.92, headY: 0.25, radius: 0.095, t0: 0.26, phase: 3.1},
      ]
    : [
        // Left flank bouquet
        {side: 'left', kind: 'rose', baseX: 0.055, baseY: 1.08, headX: 0.15, headY: 0.34, radius: 0.092, t0: 0.06, phase: 0.3},
        {side: 'left', kind: 'lily', baseX: 0.015, baseY: 1.06, headX: 0.08, headY: 0.56, radius: 0.086, t0: 0.14, phase: 1.2},
        {side: 'left', kind: 'rose', baseX: 0.1, baseY: 1.1, headX: 0.205, headY: 0.69, radius: 0.078, t0: 0.2, phase: 2.1},
        {side: 'left', kind: 'tulip', baseX: 0.01, baseY: 1.04, headX: 0.055, headY: 0.22, radius: 0.07, t0: 0.28, phase: 2.9},
        // Right flank bouquet (mirror-balanced organically, never identical)
        {side: 'right', kind: 'lily', baseX: 0.945, baseY: 1.08, headX: 0.85, headY: 0.31, radius: 0.094, t0: 0.09, phase: 0.8},
        {side: 'right', kind: 'rose', baseX: 0.985, baseY: 1.06, headX: 0.92, headY: 0.54, radius: 0.088, t0: 0.17, phase: 1.8},
        {side: 'right', kind: 'rose', baseX: 0.9, baseY: 1.1, headX: 0.795, headY: 0.69, radius: 0.076, t0: 0.23, phase: 2.7},
        {side: 'right', kind: 'tulip', baseX: 0.99, baseY: 1.04, headX: 0.945, headY: 0.2, radius: 0.068, t0: 0.3, phase: 3.6},
      ];

  const dots: FlowerPhraseDot[] = [];
  const halos: FlowerHalo[] = [];
  const density = isLowPower ? 0.52 : isMobile ? 0.68 : 1.0;

  for (const sp of specs) {
    halos.push({
      cx: sp.headX,
      cy: sp.headY,
      radius: sp.radius * 2.1,
      tStart: sp.t0 + 0.14,
      kind: sp.kind,
      side: sp.side,
    });

    const dir = sp.side === 'left' ? 1 : -1;
    // Organic curved stem control points
    const cp1x = sp.baseX + dir * (0.04 + rnd() * 0.04);
    const cp1y = sp.baseY - (sp.baseY - sp.headY) * 0.34;
    const cp2x = sp.headX - dir * (0.03 + rnd() * 0.035);
    const cp2y = sp.headY + (sp.baseY - sp.headY) * 0.3;

    // 1. Stem phrases rising smoothly from the bottom edge (matching Gift I's uGrow stems)
    const stemSteps = Math.max(8, Math.round(16 * density));
    for (let i = 0; i < stemSteps; i++) {
      const f = i / Math.max(1, stemSteps - 1);
      const pt = cubicPt(sp.baseX, sp.baseY, cp1x, cp1y, cp2x, cp2y, sp.headX, sp.headY, f);
      const pt2 = cubicPt(
        sp.baseX,
        sp.baseY,
        cp1x,
        cp1y,
        cp2x,
        cp2y,
        sp.headX,
        sp.headY,
        Math.min(1, f + 0.03),
      );
      const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x);
      dots.push({
        tx: pt.x + (rnd() - 0.5) * 0.008,
        ty: pt.y,
        angle: ang,
        fontSize: (isMobile ? 0.014 : 0.0105) * (0.85 + rnd() * 0.3),
        ...(() => {
          const pIdx = nextPhraseIdx();
          return {text: LOVE_PHRASES[pIdx].text, phraseIdx: pIdx};
        })(),
        ox: (rnd() - 0.5) * 0.08,
        oy: 0.08 + rnd() * 0.1,
        cx: dir * (0.04 + rnd() * 0.06),
        cy: 0.02 - rnd() * 0.05,
        budAngle: 0,
        budRadiusScale: 1,
        hx: pt.x,
        hy: pt.y,
        tStart: clamp(sp.t0 + f * 0.18, 0.02, 0.72),
        tFly: (0.12 + rnd() * 0.06) * (15 / 19),
        tBloomStart: sp.t0,
        tBloomDur: 0.1,
        part: 0,
        tone: f > 0.7 ? 1 : 0,
        alpha: 0.42 + f * 0.32,
        swayWeight: 0.35 + f * 0.65,
        phase: sp.phase,
      });
    }

    // 2. Curved leaf pairs unfolding along the stem
    const leafPairs = isLowPower ? 2 : 3;
    for (let lp = 0; lp < leafPairs; lp++) {
      const f = 0.25 + (lp / Math.max(1, leafPairs)) * 0.5;
      const base = cubicPt(sp.baseX, sp.baseY, cp1x, cp1y, cp2x, cp2y, sp.headX, sp.headY, f);
      for (const sideSign of [-1, 1]) {
        const leafAng = -Math.PI / 2 + sideSign * (0.68 + rnd() * 0.38);
        const leafLen = sp.radius * (0.85 + rnd() * 0.35);
        const leafSteps = Math.max(4, Math.round(7 * density));
        for (let k = 1; k <= leafSteps; k++) {
          const lf = k / leafSteps;
          const arch = Math.sin(lf * Math.PI) * 0.012 * sideSign;
          const lx = base.x + Math.cos(leafAng) * leafLen * lf - Math.sin(leafAng) * arch;
          const ly = base.y + Math.sin(leafAng) * leafLen * lf * 0.9 + Math.cos(leafAng) * arch;
          dots.push({
            tx: lx,
            ty: ly,
            angle: leafAng + (lf - 0.5) * 0.3 * sideSign,
            fontSize: (isMobile ? 0.0125 : 0.0095) * (0.8 + Math.sin(lf * Math.PI) * 0.42),
            ...(() => {
              const pIdx = nextPhraseIdx();
              return {text: LOVE_PHRASES[pIdx].text, phraseIdx: pIdx};
            })(),
            ox: sideSign * (0.06 + rnd() * 0.09),
            oy: -0.04 + rnd() * 0.12,
            cx: sideSign * (0.02 + rnd() * 0.05),
            cy: -0.08 + rnd() * 0.04,
            budAngle: -0.45 * sideSign,
            budRadiusScale: 0.28,
            hx: base.x,
            hy: base.y,
            tStart: clamp(sp.t0 + 0.12 + f * 0.14 + lf * 0.06, 0.08, 0.78),
            tFly: (0.11 + rnd() * 0.05) * (15 / 19),
            tBloomStart: clamp(sp.t0 + 0.18 + f * 0.12, 0.12, 0.78),
            tBloomDur: 0.24,
            part: 1,
            tone: lf > 0.65 ? 1 : 0,
            alpha: 0.36 + Math.sin(lf * Math.PI) * 0.4,
            swayWeight: 0.5 + f * 0.55,
            phase: sp.phase + lp * 0.4,
          });
        }
      }
    }

    // 3. Flower head built purely of golden-angle layered typographic petals (just like Gift I!)
    const GOLDEN_ANGLE = 2.3999632297;
    if (sp.kind === 'rose') {
      const petalCount = Math.max(22, Math.round(48 * density));
      for (let i = 0; i < petalCount; i++) {
        const u = i / Math.max(1, petalCount - 1); // 0 inner heart -> 1 outer wide velvet petal
        const theta = i * GOLDEN_ANGLE + sp.phase;
        const ringR = sp.radius * (0.14 + Math.pow(u, 0.78) * 0.92);
        const aspectY = 0.86;
        const px = sp.headX + Math.cos(theta) * ringR;
        const py = sp.headY + Math.sin(theta) * ringR * aspectY;
        const tangent = theta + Math.PI / 2;
        const layers = u < 0.32 ? 1 : 2;
        for (let l = 0; l < layers; l++) {
          const jitterR = ringR * (0.86 + l * 0.14 + (rnd() - 0.5) * 0.06);
          const ox = (rnd() - 0.5) * 0.28 + dir * -0.06;
          const oy = -0.14 + (rnd() - 0.5) * 0.28;
          dots.push({
            tx: sp.headX + Math.cos(theta + l * 0.09) * jitterR,
            ty: sp.headY + Math.sin(theta + l * 0.09) * jitterR * aspectY,
            angle: tangent + l * 0.12,
            fontSize: (isMobile ? 0.0135 : 0.0102) * (0.76 + u * 0.48),
            ...(() => {
              const pIdx = nextPhraseIdx();
              return {text: LOVE_PHRASES[pIdx].text, phraseIdx: pIdx};
            })(),
            ox,
            oy,
            cx: ox * 0.4 + -oy * 0.45 * (rnd() > 0.5 ? 1 : -1),
            cy: oy * 0.4 - 0.06,
            budAngle: (rnd() - 0.5) * 0.45,
            budRadiusScale: 0.22 + (1 - u) * 0.18,
            hx: sp.headX,
            hy: sp.headY,
            tStart: clamp(sp.t0 + 0.14 + u * 0.24 + rnd() * 0.08, 0.1, 0.78),
            tFly: (0.12 + rnd() * 0.07) * (15 / 19),
            tBloomStart: clamp(sp.t0 + 0.28 + u * 0.14, 0.22, 0.76),
            tBloomDur: 0.26,
            part: u < 0.16 ? 3 : 2,
            tone: u < 0.22 ? 3 : u < 0.55 ? 2 : u < 0.8 ? 1 : 0,
            alpha: 0.58 + (1 - u) * 0.38,
            swayWeight: 1.0,
            phase: sp.phase,
          });
        }
      }
    } else if (sp.kind === 'lily') {
      // 6 sweeping arched star petals radiating gracefully outward
      const petals = 6;
      const stepsPerPetal = Math.max(6, Math.round(12 * density));
      for (let pi = 0; pi < petals; pi++) {
        const baseA = (pi / petals) * Math.PI * 2 + sp.phase * 0.4;
        for (let k = 1; k <= stepsPerPetal; k++) {
          const u = k / stepsPerPetal;
          const dist = sp.radius * (0.1 + u * 1.15);
          const archWidth = Math.sin(u * Math.PI) * sp.radius * 0.22;
          for (const edge of [-1, 1]) {
            if (u < 0.22 && edge === 1) continue;
            const px =
              sp.headX + Math.cos(baseA) * dist - Math.sin(baseA) * archWidth * edge * 0.5;
            const py =
              sp.headY + Math.sin(baseA) * dist * 0.9 + Math.cos(baseA) * archWidth * edge * 0.45;
            const ox = Math.cos(baseA) * (0.12 + rnd() * 0.14);
            const oy = Math.sin(baseA) * (0.12 + rnd() * 0.14) - 0.12;
            dots.push({
              tx: px,
              ty: py,
              angle: baseA + edge * 0.22 * (1 - u),
              fontSize: (isMobile ? 0.013 : 0.01) * (0.78 + Math.sin(u * Math.PI) * 0.42),
              ...(() => {
                const pIdx = nextPhraseIdx();
                return {text: LOVE_PHRASES[pIdx].text, phraseIdx: pIdx};
              })(),
              ox,
              oy,
              cx: -oy * 0.5 + ox * 0.35,
              cy: ox * 0.5 - 0.08,
              budAngle: -0.3 * edge,
              budRadiusScale: 0.24,
              hx: sp.headX,
              hy: sp.headY,
              tStart: clamp(sp.t0 + 0.16 + u * 0.22 + rnd() * 0.08, 0.1, 0.78),
              tFly: (0.12 + rnd() * 0.06) * (15 / 19),
              tBloomStart: clamp(sp.t0 + 0.3 + u * 0.1, 0.22, 0.78),
              tBloomDur: 0.24,
              part: u < 0.2 ? 3 : 2,
              tone: u < 0.26 ? 3 : u > 0.72 ? 2 : 1,
              alpha: 0.55 + Math.sin(u * Math.PI) * 0.4,
              swayWeight: 1.0,
              phase: sp.phase,
            });
          }
        }
      }
      // Luminous lily center stamens
      for (let st = 0; st < 6; st++) {
        const a = (st / 6) * Math.PI * 2 + 0.3;
        dots.push({
          tx: sp.headX + Math.cos(a) * sp.radius * 0.18,
          ty: sp.headY + Math.sin(a) * sp.radius * 0.16,
          angle: a,
          fontSize: isMobile ? 0.011 : 0.0085,
          ...(() => {
            const pIdx = nextPhraseIdx();
            return {text: LOVE_PHRASES[pIdx].text, phraseIdx: pIdx};
          })(),
          ox: (rnd() - 0.5) * 0.18,
          oy: -0.18,
          cx: (rnd() - 0.5) * 0.1,
          cy: -0.06,
          budAngle: 0,
          budRadiusScale: 0.4,
          hx: sp.headX,
          hy: sp.headY,
          tStart: clamp(sp.t0 + 0.18 + rnd() * 0.08, 0.1, 0.78),
          tFly: 0.12 * (15 / 19),
          tBloomStart: sp.t0 + 0.28,
          tBloomDur: 0.2,
          part: 3,
          tone: 3,
          alpha: 0.92,
          swayWeight: 1.0,
          phase: sp.phase,
        });
      }
    } else {
      // Cupped tulip silhouette formed from softly curving upward petal arcs
      const cupPetals = 5;
      const rows = Math.max(8, Math.round(14 * density));
      for (let pi = 0; pi < cupPetals; pi++) {
        const spread = (pi / (cupPetals - 1) - 0.5) * 1.45;
        for (let r = 0; r < rows; r++) {
          const u = r / Math.max(1, rows - 1);
          const wCup = Math.sin(u * Math.PI * 0.85) * sp.radius * 0.65;
          const px = sp.headX + spread * wCup;
          const py = sp.headY + sp.radius * (0.45 - u * 1.25);
          const ang = -Math.PI / 2 + spread * 0.55 * (1 - u * 0.5);
          const ox = spread * 0.14 + (rnd() - 0.5) * 0.12;
          const oy = -0.16 + (rnd() - 0.5) * 0.16;
          dots.push({
            tx: px,
            ty: py,
            angle: ang,
            fontSize: (isMobile ? 0.013 : 0.01) * (0.8 + u * 0.32),
            ...(() => {
              const pIdx = nextPhraseIdx();
              return {text: LOVE_PHRASES[pIdx].text, phraseIdx: pIdx};
            })(),
            ox,
            oy,
            cx: ox * 0.45,
            cy: oy * 0.45 - 0.08,
            budAngle: -spread * 0.28,
            budRadiusScale: 0.32,
            hx: sp.headX,
            hy: sp.headY + sp.radius * 0.42,
            tStart: clamp(sp.t0 + 0.16 + u * 0.22 + rnd() * 0.08, 0.1, 0.78),
            tFly: (0.12 + rnd() * 0.06) * (15 / 19),
            tBloomStart: clamp(sp.t0 + 0.28 + u * 0.12, 0.22, 0.78),
            tBloomDur: 0.24,
            part: u < 0.18 ? 3 : 2,
            tone: u > 0.72 ? 3 : u > 0.42 ? 2 : 1,
            alpha: 0.52 + u * 0.42,
            swayWeight: 1.0,
            phase: sp.phase,
          });
        }
      }
    }
  }

  return {dots, halos, isMobile};
}

function getFlowerColors(theme: MoodTheme, colorMode: PortraitColorMode) {
  if (colorMode === 'golden') {
    return {
      stem: '#5c6b42',
      leaf: '#6e7e50',
      petals: ['#8c2a3a', '#c94c62', '#eba08d', '#ffebd2'],
      halo: '#f0b878',
    };
  }
  if (colorMode === 'color') {
    return {
      stem: '#487a52',
      leaf: '#5f9c68',
      petals: ['#9e1640', '#df2c64', '#ff7aa8', '#ffe6f0'],
      halo: '#ff70a0',
    };
  }
  switch (theme.id) {
    case 'midnight':
      return {
        stem: '#5e6240',
        leaf: '#787d52',
        petals: ['#7d5418', '#bf882e', '#ecc06b', '#fff2cf'],
        halo: '#e8b85a',
      };
    case 'amethyst':
      return {
        stem: '#4f4f72',
        leaf: '#6b6496',
        petals: ['#5a2e98', '#8d5ad4', '#c9a6ff', '#f3ebff'],
        halo: '#b284f6',
      };
    case 'blush':
      return {
        stem: '#5b6d54',
        leaf: '#7d8e70',
        petals: ['#9b4462', '#d47494', '#f2b8cc', '#fff2f7'],
        halo: '#f2b0c6',
      };
    default:
      return {
        stem: '#4b6844',
        leaf: '#628758',
        petals: ['#7f102c', '#c8234a', '#ff7ca6', '#ffe3ec'],
        halo: '#e83862',
      };
  }
}

function getHaloSprite(garden: SideFlowerGardenData, haloColor: string): HTMLCanvasElement {
  if (garden.haloSprite && garden.haloSpriteKey === haloColor) {
    return garden.haloSprite;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, haloColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  garden.haloSprite = c;
  garden.haloSpriteKey = haloColor;
  return c;
}

/** Releases offscreen RAM buffers used by the side flower bouquet */
export function disposeSideFlowerGarden(garden: SideFlowerGardenData | null) {
  if (!garden) return;
  if (garden.settledCanvas) {
    garden.settledCanvas.width = 0;
    garden.settledCanvas.height = 0;
    garden.settledCanvas = null;
    garden.settledCtx = null;
  }
  if (garden.haloSprite) {
    garden.haloSprite.width = 0;
    garden.haloSprite.height = 0;
    garden.haloSprite = null;
  }
  if (garden.atlas) {
    garden.atlas.dispose();
    garden.atlas = null;
  }
}

export function renderSideFlowerGarden(
  ctx: CanvasRenderingContext2D,
  garden: SideFlowerGardenData,
  vw: number,
  vh: number,
  curFrac: number,
  swaySec: number,
  theme: MoodTheme,
  colorMode: PortraitColorMode,
  dpr = 1,
) {
  const colors = getFlowerColors(theme, colorMode);
  const minDim = Math.min(vw, vh);
  const baseOpacity = garden.isMobile ? 0.72 : 0.92;

  // 1. Pre-baked glowing ambient halos behind blooming flower heads (zero gradient allocs/frame!)
  const haloSprite = getHaloSprite(garden, colors.halo);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haloBaseAlpha = garden.isMobile ? 0.14 : 0.22;
  for (let i = 0; i < garden.halos.length; i++) {
    const h = garden.halos[i];
    const vis = smoothstep(h.tStart, h.tStart + 0.34, curFrac);
    if (vis < 0.01) continue;
    const sw = Math.sin(swaySec * 0.55 + i * 0.9) * vw * 0.004;
    const hx = h.cx * vw + sw;
    const hy = h.cy * vh;
    const rad = h.radius * Math.min(vw, vh * 1.15);
    ctx.globalAlpha = vis * haloBaseAlpha;
    ctx.drawImage(haloSprite, hx - rad, hy - rad, rad * 2, rad * 2);
  }
  ctx.restore();

  // 2. Ensure offscreen settled layer matches viewport size + palette; rebuild ONLY on resize/theme/scrub-back
  const cacheW = Math.max(1, Math.round(vw));
  const cacheH = Math.max(1, Math.round(vh));
  const settledKey = `${cacheW}x${cacheH}:${theme.id}:${colorMode}`;
  const scrubbedBack = garden.settledLastFrac !== undefined && curFrac + 0.001 < garden.settledLastFrac;

  if (!garden.settledCanvas || garden.settledKey !== settledKey || scrubbedBack) {
    let sc = garden.settledCanvas;
    if (!sc) {
      sc = document.createElement('canvas');
      garden.settledCanvas = sc;
      garden.settledCtx = sc.getContext('2d');
    }
    if (sc.width !== cacheW || sc.height !== cacheH) {
      sc.width = cacheW;
      sc.height = cacheH;
    } else if (garden.settledCtx) {
      garden.settledCtx.clearRect(0, 0, cacheW, cacheH);
    }
    garden.settledKey = settledKey;
    for (let i = 0; i < garden.dots.length; i++) {
      garden.dots[i].stamped = false;
    }
  }
  garden.settledLastFrac = curFrac;

  const sCtx = garden.settledCtx;
  if (sCtx) {
    let lastFontKey = -1;
    let lastColor = '';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';

    // Stamp newly landed & fully unfolded dots ONCE onto the offscreen canvas (never re-drawn!)
    for (let i = 0; i < garden.dots.length; i++) {
      const d = garden.dots[i];
      if (d.stamped) continue;
      if (curFrac >= d.tStart + d.tFly && curFrac >= d.tBloomStart + d.tBloomDur) {
        d.stamped = true;
        const sx = d.tx * vw;
        const sy = d.ty * vh;
        if (sx < -120 || sx > vw + 120 || sy < -80 || sy > vh + 80) continue;

        const fontKey = Math.max(12, Math.round(d.fontSize * minDim * 2));
        if (fontKey !== lastFontKey) {
          lastFontKey = fontKey;
          sCtx.font = `600 ${(fontKey * 0.5).toFixed(1)}px "Cormorant Garamond", "DM Sans", Georgia, serif`;
        }
        const color =
          d.part === 0 ? colors.stem : d.part === 1 ? colors.leaf : colors.petals[Math.min(3, d.tone)];
        if (color !== lastColor) {
          lastColor = color;
          sCtx.fillStyle = color;
        }
        const cos = Math.cos(d.angle);
        const sin = Math.sin(d.angle);
        sCtx.setTransform(cos, sin, -sin, cos, sx, sy);
        sCtx.globalAlpha = d.alpha * baseOpacity;
        sCtx.fillText(d.text, 0, 0);
      }
    }
    sCtx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Blit entire settled left & right side flower bouquets in just 2 GPU drawImage calls with whisper-gentle breeze sway!
  if (garden.settledCanvas) {
    const halfW = Math.floor(cacheW * 0.5);
    const swayL = Math.sin(swaySec * 0.52) * Math.min(4, vw * 0.003);
    const swayR = Math.sin(swaySec * 0.52 + 1.4) * Math.min(4, vw * 0.003);
    const liftL = Math.cos(swaySec * 0.4) * 1.5;
    const liftR = Math.cos(swaySec * 0.4 + 1.1) * 1.5;
    ctx.drawImage(garden.settledCanvas, 0, 0, halfW, cacheH, swayL, liftL, halfW, cacheH);
    ctx.drawImage(
      garden.settledCanvas,
      halfW,
      0,
      cacheW - halfW,
      cacheH,
      halfW + swayR,
      liftR,
      cacheW - halfW,
      cacheH,
    );
  }

  // 3. Draw ONLY currently in-flight / unfolding dots via GPU PhraseSpriteAtlas (ZERO fillText per frame!)
  if (curFrac < 0.999) {
    const atlasKey = `${theme.id}:${colorMode}`;
    if (!garden.atlas || garden.atlasKey !== atlasKey) {
      garden.atlas?.dispose();
      garden.atlas = createPhraseAtlas(
        [
          colors.stem,
          colors.leaf,
          colors.petals[0],
          colors.petals[1],
          colors.petals[2],
          colors.petals[3],
        ],
        13,
        4,
        2,
      );
      garden.atlasKey = atlasKey;
    }
    const atlas = garden.atlas;
    const invBase = 1 / 13;

    for (let i = 0; i < garden.dots.length; i++) {
      const d = garden.dots[i];
      if (d.stamped || curFrac < d.tStart) continue;

      const local = clamp((curFrac - d.tStart) / d.tFly, 0, 1);
      const inv = 1 - local;
      const e = 1 - inv * inv * inv;
      const bloomT = smoothstep(d.tBloomStart, d.tBloomStart + d.tBloomDur, curFrac);
      const rScale = d.budRadiusScale + (1 - d.budRadiusScale) * bloomT;

      const bx = d.hx + (d.tx - d.hx) * rScale;
      const by = d.hy + (d.ty - d.hy) * rScale;

      const q0 = (1 - e) * (1 - e);
      const q1 = 2 * (1 - e) * e;
      const sx = (bx + q0 * d.ox + q1 * d.cx) * vw;
      const sy = (by + q0 * d.oy + q1 * d.cy) * vh;
      if (sx < -120 || sx > vw + 120 || sy < -80 || sy > vh + 80) continue;

      const a = d.alpha * smoothstep(0, 0.25, local) * baseOpacity;
      if (a < 0.02) continue;

      const curAngle = d.angle + d.budAngle * (1 - bloomT) + (1 - e) * 0.6;
      const spriteScale = Math.max(0.45, d.fontSize * minDim * (1 + (1 - e) * 0.55) * invBase);
      const toneIdx = d.part === 0 ? 0 : d.part === 1 ? 1 : 2 + Math.min(3, d.tone);
      drawAtlasSprite(ctx, atlas, d.phraseIdx, toneIdx, sx, sy, spriteScale, curAngle, a, dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
  }
}
