import {type MutableRefObject, useEffect, useRef} from 'react';
import {type MoodTheme, type QualityMode} from '../data/themes';

export interface StarTrailSample {
  x: number;
  y: number;
  vx: number;
  vy: number;
  intensity: number; // 0..1
}

export interface StarTrailEmitter {
  samples: StarTrailSample[];
  head: {x: number; y: number; active: boolean; alpha: number};
  clear: () => void;
}

export function createStarTrailEmitter(): StarTrailEmitter {
  return {
    samples: [],
    head: {x: 0, y: 0, active: false, alpha: 0},
    clear() {
      this.samples.length = 0;
      this.head.active = false;
      this.head.alpha = 0;
    },
  };
}

interface ParticleOverlayProps {
  enabled: boolean;
  paused: boolean;
  theme: MoodTheme;
  quality: QualityMode;
  starTrailRef?: MutableRefObject<StarTrailEmitter>;
}

interface Petal {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  tilt: number;
  tiltSpeed: number;
  alpha: number;
  colorIdx: number;
  depth: number;
}

interface Sparkle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftX: number;
  twinkleFreq: number;
  phase: number;
  alpha: number;
  colorIdx: number;
}

interface TrailStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  twinklePhase: number;
  colorIdx: number;
  isStar: boolean;
}

interface SpriteBank {
  themeId: string;
  petals: HTMLCanvasElement[];
  sparkles: HTMLCanvasElement[];
  trailOrbs: HTMLCanvasElement[];
  headGlow: HTMLCanvasElement;
}

function resetPetal(p: Petal, width: number, height: number, scatterY: boolean) {
  const depth = 0.45 + Math.random() * 0.75;
  const edgeBias = Math.random();
  p.x =
    edgeBias < 0.35
      ? Math.random() * width * 0.28
      : edgeBias < 0.7
        ? width * (0.72 + Math.random() * 0.28)
        : Math.random() * width;
  p.y = scatterY ? Math.random() * height : -28 - Math.random() * 90;
  p.size = (6.5 + Math.random() * 9.5) * depth;
  p.speedY = (18 + Math.random() * 26) * depth;
  p.speedX = -6 + Math.random() * 14;
  p.swayAmp = (18 + Math.random() * 34) * depth;
  p.swayFreq = 0.45 + Math.random() * 0.65;
  p.phase = Math.random() * Math.PI * 2;
  p.rot = Math.random() * Math.PI * 2;
  p.rotSpeed = (-0.9 + Math.random() * 1.8) * (0.5 + depth * 0.5);
  p.tilt = Math.random() * Math.PI * 2;
  p.tiltSpeed = 0.9 + Math.random() * 1.8;
  p.alpha = 0.38 + Math.random() * 0.44;
  p.colorIdx = Math.floor(Math.random() * 3);
  p.depth = depth;
}

function createPetal(width: number, height: number, scatterY: boolean): Petal {
  const p: Petal = {
    x: 0,
    y: 0,
    size: 10,
    speedY: 24,
    speedX: 0,
    swayAmp: 20,
    swayFreq: 0.6,
    phase: 0,
    rot: 0,
    rotSpeed: 0,
    tilt: 0,
    tiltSpeed: 1,
    alpha: 0.6,
    colorIdx: 0,
    depth: 1,
  };
  resetPetal(p, width, height, scatterY);
  return p;
}

function resetSparkle(sp: Sparkle, width: number, height: number, scatterY: boolean) {
  sp.x = Math.random() * width;
  sp.y = scatterY ? Math.random() * height : height + 10 + Math.random() * 50;
  sp.radius = 1.6 + Math.random() * 3.8;
  sp.speedY = 7 + Math.random() * 18;
  sp.driftX = -5 + Math.random() * 10;
  sp.twinkleFreq = 0.8 + Math.random() * 2.1;
  sp.phase = Math.random() * Math.PI * 2;
  sp.alpha = 0.35 + Math.random() * 0.65;
  sp.colorIdx = Math.floor(Math.random() * 2);
}

function createSparkle(width: number, height: number, scatterY: boolean): Sparkle {
  const sp: Sparkle = {
    x: 0,
    y: 0,
    radius: 2.5,
    speedY: 12,
    driftX: 0,
    twinkleFreq: 1.2,
    phase: 0,
    alpha: 0.7,
    colorIdx: 0,
  };
  resetSparkle(sp, width, height, scatterY);
  return sp;
}

function createTrailStarPool(capacity: number): TrailStar[] {
  const pool: TrailStar[] = [];
  for (let i = 0; i < capacity; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 6,
      rot: 0,
      rotSpeed: 0,
      twinklePhase: 0,
      colorIdx: 0,
      isStar: false,
    });
  }
  return pool;
}

/** Pre-renders reusable petal, sparkle, glowing orb, and comet-head sprites once per theme */
function buildSpriteBank(theme: MoodTheme): SpriteBank {
  const petalPalette = theme.particles.petalColors;
  const highlight = petalPalette[2];

  const petals = petalPalette.map((color) => {
    const dim = 48;
    const s = 18;
    const c = document.createElement('canvas');
    c.width = dim;
    c.height = dim;
    const g = c.getContext('2d')!;
    g.translate(dim / 2, dim / 2);

    g.beginPath();
    g.moveTo(0, -s * 0.95);
    g.bezierCurveTo(s * 0.78, -s * 0.68, s * 0.95, s * 0.45, 0, s * 0.95);
    g.bezierCurveTo(-s * 0.95, s * 0.45, -s * 0.78, -s * 0.68, 0, -s * 0.95);
    g.closePath();

    const grad = g.createLinearGradient(0, -s, 0, s);
    grad.addColorStop(0, highlight);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, color);
    g.fillStyle = grad;
    g.fill();

    g.strokeStyle = highlight;
    g.globalAlpha = 0.28;
    g.lineWidth = 1.1;
    g.stroke();
    return c;
  });

  const makeStarSprite = (color: string, warmCore = false) => {
    const dim = 48;
    const half = dim / 2;
    const r = 4.6;
    const c = document.createElement('canvas');
    c.width = dim;
    c.height = dim;
    const g = c.getContext('2d')!;
    g.translate(half, half);

    const glowR = r * 4.4;
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, glowR);
    grad.addColorStop(0, warmCore ? '#fff8ea' : color);
    grad.addColorStop(0.32, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = warmCore ? 0.65 : 0.45;
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, glowR, 0, Math.PI * 2);
    g.fill();

    g.globalAlpha = 0.98;
    g.fillStyle = warmCore ? '#fffaf0' : color;
    const inner = r * 0.22;
    const outer = r * 2.45;
    g.beginPath();
    g.moveTo(0, -outer);
    g.quadraticCurveTo(inner, -inner, outer, 0);
    g.quadraticCurveTo(inner, inner, 0, outer);
    g.quadraticCurveTo(-inner, inner, -outer, 0);
    g.quadraticCurveTo(-inner, -inner, 0, -outer);
    g.closePath();
    g.fill();
    return c;
  };

  const sparkles = [
    ...theme.particles.sparkleColors.map((color) => makeStarSprite(color, false)),
    makeStarSprite('#ffdfab', true),
  ];

  // Luminous soft ember orbs for star trails following the letter B stroke
  const trailOrbColors = [theme.accent, '#ffefd2', theme.accentSoft];
  const trailOrbs = trailOrbColors.map((color) => {
    const dim = 32;
    const c = document.createElement('canvas');
    c.width = dim;
    c.height = dim;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 15);
    grad.addColorStop(0, '#fffaf0');
    grad.addColorStop(0.3, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, dim, dim);
    return c;
  });

  // Glowing comet nib sprite tracing the active head of letter B
  const headGlow = document.createElement('canvas');
  headGlow.width = 96;
  headGlow.height = 96;
  const hg = headGlow.getContext('2d')!;
  const hGrad = hg.createRadialGradient(48, 48, 1, 48, 48, 46);
  hGrad.addColorStop(0, '#ffffff');
  hGrad.addColorStop(0.18, '#ffeed4');
  hGrad.addColorStop(0.45, theme.accent);
  hGrad.addColorStop(1, 'rgba(0,0,0,0)');
  hg.fillStyle = hGrad;
  hg.fillRect(0, 0, 96, 96);

  // Crisp starburst flare across the glowing comet nib
  hg.translate(48, 48);
  hg.fillStyle = '#fffaf0';
  hg.beginPath();
  hg.moveTo(0, -28);
  hg.quadraticCurveTo(2.4, -2.4, 28, 0);
  hg.quadraticCurveTo(2.4, 2.4, 0, 28);
  hg.quadraticCurveTo(-2.4, 2.4, -28, 0);
  hg.quadraticCurveTo(-2.4, -2.4, 0, -28);
  hg.closePath();
  hg.fill();

  return {themeId: theme.id, petals, sparkles, trailOrbs, headGlow};
}

export function ParticleOverlay({
  enabled,
  paused,
  theme,
  quality,
  starTrailRef,
}: ParticleOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enabledRef = useRef(enabled);
  const pausedRef = useRef(paused);
  const themeRef = useRef(theme);
  const qualityRef = useRef(quality);
  const fadeRef = useRef(enabled ? 1 : 0);
  const petalsRef = useRef<Petal[]>([]);
  const sparklesRef = useRef<Sparkle[]>([]);
  const spritesRef = useRef<SpriteBank | null>(null);
  const rafRef = useRef<number | null>(null);
  const startLoopRef = useRef<(() => void) | null>(null);
  const timeRef = useRef(0);
  const lastFrameRef = useRef(0);

  enabledRef.current = enabled;
  pausedRef.current = paused;
  themeRef.current = theme;
  qualityRef.current = quality;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = 1;
    let isCompact = Math.min(width, height) < 700;

    // Pre-allocated zero-garbage ring buffer for star-trail sparks following the letter B reveal
    const poolSize = isCompact || qualityRef.current === 'smooth' ? 88 : 168;
    const trailPool = createTrailStarPool(poolSize);
    let trailCursor = 0;
    let activeTrailCount = 0;

    const spawnTrailStar = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      intensity: number,
    ) => {
      const slot = trailPool[trailCursor];
      trailCursor = (trailCursor + 1) % poolSize;
      if (!slot.active) activeTrailCount++;

      // Gentle perpendicular scatter + upward shimmer curl
      const speed = Math.hypot(vx, vy);
      const nx = speed > 0.001 ? -vy / speed : Math.cos(Math.random() * Math.PI * 2);
      const ny = speed > 0.001 ? vx / speed : Math.sin(Math.random() * Math.PI * 2);
      const spread = (Math.random() - 0.5) * (isCompact ? 34 : 46);
      const isStar = Math.random() < 0.34;

      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 6;
      slot.y = y + (Math.random() - 0.5) * 6;
      slot.vx = vx * 0.14 + nx * spread + (Math.random() - 0.5) * 18;
      slot.vy = vy * 0.14 + ny * spread - (14 + Math.random() * 26);
      slot.life = 0;
      slot.maxLife = isStar ? 0.65 + Math.random() * 0.72 : 0.42 + Math.random() * 0.55;
      slot.size = (isStar ? 10 + Math.random() * 14 : 6 + Math.random() * 9) * (0.7 + intensity * 0.45);
      slot.rot = Math.random() * Math.PI;
      slot.rotSpeed = (Math.random() - 0.5) * 3.4;
      slot.twinklePhase = Math.random() * Math.PI * 2;
      slot.colorIdx = Math.floor(Math.random() * 3);
      slot.isStar = isStar;
    };

    const computeScale = () => {
      const q = qualityRef.current;
      if (q === 'smooth') return isCompact ? 0.36 : 0.48;
      if (q === 'high') return isCompact ? 0.65 : 0.95;
      return isCompact ? 0.44 : 0.72;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isCompact = Math.min(width, height) < 700;
      const q = qualityRef.current;
      const rawDpr = window.devicePixelRatio || 1;
      dpr = isCompact || q === 'smooth' ? 1 : Math.min(rawDpr, q === 'high' ? 1.5 : 1.25);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const syncCounts = () => {
      const pConf = themeRef.current.particles;
      const scale = computeScale() * (prefersReduced ? 0.55 : 1);
      const targetPetals = Math.max(5, Math.round(pConf.petalCount * scale));
      const targetSparkles = Math.max(8, Math.round(pConf.sparkleCount * scale));

      const petals = petalsRef.current;
      while (petals.length < targetPetals) {
        petals.push(createPetal(width, height, true));
      }
      if (petals.length > targetPetals) {
        petals.length = targetPetals;
      }

      const sparkles = sparklesRef.current;
      while (sparkles.length < targetSparkles) {
        sparkles.push(createSparkle(width, height, true));
      }
      if (sparkles.length > targetSparkles) {
        sparkles.length = targetSparkles;
      }
    };

    resize();
    syncCounts();

    const step = (now: number) => {
      rafRef.current = null;
      if (document.hidden) return;

      const emitter = starTrailRef?.current;
      const hasLiveTrail =
        activeTrailCount > 0 ||
        Boolean(emitter && (emitter.samples.length > 0 || (emitter.head.active && emitter.head.alpha > 0.02)));

      // Smooth 60fps during active B star-trail reveal, throttled ~30fps on idle compact/smooth mode
      const minInterval = !hasLiveTrail && (isCompact || qualityRef.current === 'smooth') ? 32 : 0;
      if (minInterval > 0 && lastFrameRef.current && now - lastFrameRef.current < minInterval) {
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      const rawDt = lastFrameRef.current ? (now - lastFrameRef.current) / 1000 : 0.016;
      lastFrameRef.current = now;
      const dt = Math.min(rawDt, 0.06);

      const targetFade = enabledRef.current ? 1 : 0;
      fadeRef.current += (targetFade - fadeRef.current) * (1 - Math.exp(-5.2 * dt));
      if (!enabledRef.current && fadeRef.current < 0.01 && !hasLiveTrail) {
        fadeRef.current = 0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const activeTheme = themeRef.current;
      if (!spritesRef.current || spritesRef.current.themeId !== activeTheme.id) {
        spritesRef.current = buildSpriteBank(activeTheme);
      }
      const sprites = spritesRef.current;

      // Consume queued star-trail points emitted during PortraitGift's letter B formation
      if (emitter && emitter.samples.length > 0) {
        if (!prefersReduced && enabledRef.current) {
          const batch = emitter.samples;
          const perSample = isCompact ? 2 : 3;
          for (let i = 0; i < batch.length; i++) {
            const s = batch[i];
            for (let k = 0; k < perSample; k++) {
              spawnTrailStar(s.x, s.y, s.vx, s.vy, s.intensity);
            }
          }
        }
        emitter.samples.length = 0;
      }

      syncCounts();

      const pConf = activeTheme.particles;
      const motionScale = prefersReduced ? 0.25 : pausedRef.current ? 0 : pConf.speed;
      if (!pausedRef.current) {
        timeRef.current += dt * (prefersReduced ? 0.35 : 1);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const opacity = fadeRef.current * pConf.glowAlpha;
      const t = timeRef.current;

      // 1. Pre-rendered drifting velvet petals
      if (opacity > 0.01) {
        ctx.globalCompositeOperation = 'source-over';
        const petalSprites = sprites.petals;
        const petalLen = petalSprites.length;
        for (let i = 0; i < petalsRef.current.length; i++) {
          const p = petalsRef.current[i];
          if (motionScale > 0) {
            p.y += p.speedY * motionScale * dt;
            p.x += (p.speedX + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp) * motionScale * dt * 0.45;
            p.rot += p.rotSpeed * motionScale * dt;
            p.tilt += p.tiltSpeed * motionScale * dt;

            if (p.y > height + 36) {
              resetPetal(p, width, height, false);
            } else if (p.x < -40) {
              p.x = width + 32;
            } else if (p.x > width + 40) {
              p.x = -32;
            }
          }
          const a = p.alpha * opacity;
          if (a < 0.02) continue;

          const baseScale = p.size / 18;
          const sx = Math.max(0.22, Math.abs(Math.cos(p.tilt))) * baseScale;
          const sy = (0.72 + 0.28 * Math.sin(p.tilt * 0.8 + p.phase)) * baseScale;
          const cos = Math.cos(p.rot);
          const sin = Math.sin(p.rot);
          ctx.setTransform(
            dpr * cos * sx,
            dpr * sin * sx,
            dpr * -sin * sy,
            dpr * cos * sy,
            dpr * p.x,
            dpr * p.y,
          );
          ctx.globalAlpha = a;
          ctx.drawImage(petalSprites[p.colorIdx % petalLen], -24, -24);
        }
      }

      // 2. Pre-rendered ambient starlight sparkles
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      if (opacity > 0.01) {
        const sparkleSprites = sprites.sparkles;
        const sparkleLen = sparkleSprites.length;
        for (let i = 0; i < sparklesRef.current.length; i++) {
          const sp = sparklesRef.current[i];
          if (motionScale > 0) {
            sp.y -= sp.speedY * motionScale * dt;
            sp.x += Math.sin(t * 0.7 + sp.phase) * sp.driftX * motionScale * dt * 0.55;

            if (sp.y < -28) {
              resetSparkle(sp, width, height, false);
            } else if (sp.x < -20) {
              sp.x = width + 16;
            } else if (sp.x > width + 20) {
              sp.x = -16;
            }
          }

          const wave = 0.5 + 0.5 * Math.sin(t * sp.twinkleFreq * 1.45 + sp.phase);
          const twinkle = wave * wave;
          const a = sp.alpha * twinkle * opacity;
          if (a < 0.025) continue;

          const rScale = (sp.radius * (0.75 + twinkle * 0.55)) / 4.6;
          const half = 24 * rScale;
          ctx.globalAlpha = a;
          ctx.drawImage(sparkleSprites[sp.colorIdx % sparkleLen], sp.x - half, sp.y - half, half * 2, half * 2);
        }
      }

      // 3. Sparkling glowing star trails following the calligraphic letter B reveal!
      if (activeTrailCount > 0) {
        const drag = Math.exp(-2.4 * dt);
        const starSprites = sprites.sparkles;
        const orbSprites = sprites.trailOrbs;
        for (let i = 0; i < poolSize; i++) {
          const ts = trailPool[i];
          if (!ts.active) continue;

          ts.life += dt;
          if (ts.life >= ts.maxLife) {
            ts.active = false;
            activeTrailCount--;
            continue;
          }

          ts.x += ts.vx * dt;
          ts.y += ts.vy * dt;
          ts.vx *= drag;
          ts.vy *= drag;
          ts.vy -= 12 * dt; // delicate upward fairy-dust lift
          ts.rot += ts.rotSpeed * dt;

          const frac = ts.life / ts.maxLife;
          const fadeOut = (1 - frac) * (1 - frac);
          const popIn = Math.min(1, frac * 6.5);
          const twinkle = 0.65 + 0.35 * Math.sin(t * 14 + ts.twinklePhase);
          const alpha = fadeOut * popIn * twinkle;
          if (alpha < 0.02) continue;

          const curSize = ts.size * (0.65 + 0.55 * (1 - frac));
          if (ts.isStar) {
            const scale = curSize / 24;
            const cos = Math.cos(ts.rot) * scale;
            const sin = Math.sin(ts.rot) * scale;
            ctx.setTransform(
              dpr * cos,
              dpr * sin,
              dpr * -sin,
              dpr * cos,
              dpr * ts.x,
              dpr * ts.y,
            );
            ctx.globalAlpha = alpha * 0.96;
            ctx.drawImage(starSprites[ts.colorIdx % starSprites.length], -24, -24);
          } else {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.globalAlpha = alpha * 0.85;
            const half = curSize * 0.72;
            ctx.drawImage(
              orbSprites[ts.colorIdx % orbSprites.length],
              ts.x - half,
              ts.y - half,
              half * 2,
              half * 2,
            );
          }
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // 4. Luminous comet starburst nib right at the tip of the forming letter B
      if (enabledRef.current && emitter && emitter.head.active && emitter.head.alpha > 0.02) {
        const pulse = 0.88 + 0.12 * Math.sin(t * 12);
        const half = (isCompact ? 34 : 42) * pulse * (0.75 + 0.25 * emitter.head.alpha);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = Math.min(1, emitter.head.alpha * 0.95);
        ctx.drawImage(
          sprites.headGlow,
          emitter.head.x - half,
          emitter.head.y - half,
          half * 2,
          half * 2,
        );
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      rafRef.current = window.requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (rafRef.current === null) {
        lastFrameRef.current = 0;
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      } else if (enabledRef.current || fadeRef.current > 0.01 || activeTrailCount > 0) {
        startLoop();
      }
    };

    startLoopRef.current = startLoop;
    window.addEventListener('resize', resize, {passive: true});
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden && (enabledRef.current || fadeRef.current > 0.01)) {
      startLoop();
    }

    return () => {
      startLoopRef.current = null;
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [quality, starTrailRef]);

  useEffect(() => {
    if (enabled) {
      startLoopRef.current?.();
    }
  }, [enabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
    />
  );
}
