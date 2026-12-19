import {useEffect, useRef} from 'react';
import {type MoodTheme, type QualityMode} from '../data/themes';

interface ParticleOverlayProps {
  enabled: boolean;
  paused: boolean;
  theme: MoodTheme;
  quality: QualityMode;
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

function createPetal(width: number, height: number, scatterY: boolean): Petal {
  const depth = 0.45 + Math.random() * 0.75;
  // Slightly favor the outer frame so the center bouquet remains crisp
  const edgeBias = Math.random();
  const x =
    edgeBias < 0.35
      ? Math.random() * width * 0.28
      : edgeBias < 0.7
        ? width * (0.72 + Math.random() * 0.28)
        : Math.random() * width;

  return {
    x,
    y: scatterY ? Math.random() * height : -28 - Math.random() * 90,
    size: (6.5 + Math.random() * 9.5) * depth,
    speedY: (18 + Math.random() * 26) * depth,
    speedX: -6 + Math.random() * 14,
    swayAmp: (18 + Math.random() * 34) * depth,
    swayFreq: 0.45 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (-0.9 + Math.random() * 1.8) * (0.5 + depth * 0.5),
    tilt: Math.random() * Math.PI * 2,
    tiltSpeed: 0.9 + Math.random() * 1.8,
    alpha: 0.38 + Math.random() * 0.44,
    colorIdx: Math.floor(Math.random() * 3),
    depth,
  };
}

function createSparkle(width: number, height: number, scatterY: boolean): Sparkle {
  return {
    x: Math.random() * width,
    y: scatterY ? Math.random() * height : height + 10 + Math.random() * 50,
    radius: 1.6 + Math.random() * 3.8,
    speedY: 7 + Math.random() * 18,
    driftX: -5 + Math.random() * 10,
    twinkleFreq: 0.8 + Math.random() * 2.1,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.35 + Math.random() * 0.65,
    colorIdx: Math.floor(Math.random() * 2),
  };
}

function drawPetal(
  ctx: CanvasRenderingContext2D,
  petal: Petal,
  color: string,
  highlight: string,
  opacity: number,
) {
  const s = petal.size;
  const flipX = Math.max(0.22, Math.abs(Math.cos(petal.tilt)));
  const flipY = 0.72 + 0.28 * Math.sin(petal.tilt * 0.8 + petal.phase);

  ctx.save();
  ctx.globalAlpha = petal.alpha * opacity;
  ctx.translate(petal.x, petal.y);
  ctx.rotate(petal.rot);
  ctx.scale(flipX, flipY);

  // Soft velvet petal silhouette
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.95);
  ctx.bezierCurveTo(s * 0.78, -s * 0.68, s * 0.95, s * 0.45, 0, s * 0.95);
  ctx.bezierCurveTo(-s * 0.95, s * 0.45, -s * 0.78, -s * 0.68, 0, -s * 0.95);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -s, 0, s);
  grad.addColorStop(0, highlight);
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle translucent edge gleam
  ctx.strokeStyle = highlight;
  ctx.globalAlpha = petal.alpha * opacity * 0.28;
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.restore();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  sparkle: Sparkle,
  color: string,
  twinkle: number,
  opacity: number,
) {
  const a = sparkle.alpha * twinkle * opacity;
  if (a < 0.02) return;

  const r = sparkle.radius * (0.75 + twinkle * 0.55);

  ctx.save();
  ctx.translate(sparkle.x, sparkle.y);

  // Soft radial halo glow
  const glowR = r * 4.2;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
  grad.addColorStop(0, color);
  grad.addColorStop(0.32, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a * 0.42;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 4-point star flare
  ctx.globalAlpha = a * 0.95;
  ctx.fillStyle = color;
  const inner = r * 0.22;
  const outer = r * 2.15;
  ctx.beginPath();
  ctx.moveTo(0, -outer);
  ctx.quadraticCurveTo(inner, -inner, outer, 0);
  ctx.quadraticCurveTo(inner, inner, 0, outer);
  ctx.quadraticCurveTo(-inner, inner, -outer, 0);
  ctx.quadraticCurveTo(-inner, -inner, 0, -outer);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function ParticleOverlay({enabled, paused, theme, quality}: ParticleOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enabledRef = useRef(enabled);
  const pausedRef = useRef(paused);
  const themeRef = useRef(theme);
  const qualityRef = useRef(quality);
  const fadeRef = useRef(enabled ? 1 : 0);
  const petalsRef = useRef<Petal[]>([]);
  const sparklesRef = useRef<Sparkle[]>([]);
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

    const computeScale = () => {
      const q = qualityRef.current;
      const small = Math.min(window.innerWidth, window.innerHeight) < 700;
      if (q === 'smooth') return small ? 0.42 : 0.58;
      if (q === 'high') return small ? 0.8 : 1.25;
      return small ? 0.55 : 1.0;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const q = qualityRef.current;
      const rawDpr = window.devicePixelRatio || 1;
      const small = Math.min(width, height) < 700;
      const maxDpr = small ? 1.25 : q === 'high' ? 2 : 1.5;
      const dpr = q === 'smooth' ? 1 : Math.min(rawDpr, maxDpr);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const syncCounts = () => {
      const pConf = themeRef.current.particles;
      const scale = computeScale() * (prefersReduced ? 0.55 : 1);
      const targetPetals = Math.max(6, Math.round(pConf.petalCount * scale));
      const targetSparkles = Math.max(10, Math.round(pConf.sparkleCount * scale));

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
      const rawDt = lastFrameRef.current ? (now - lastFrameRef.current) / 1000 : 0.016;
      lastFrameRef.current = now;
      const dt = Math.min(rawDt, 0.05);

      const targetFade = enabledRef.current ? 1 : 0;
      fadeRef.current += (targetFade - fadeRef.current) * (1 - Math.exp(-5.2 * dt));
      if (!enabledRef.current && fadeRef.current < 0.01) {
        fadeRef.current = 0;
        ctx.clearRect(0, 0, width, height);
        return;
      }

      syncCounts();

      const pConf = themeRef.current.particles;
      const motionScale = prefersReduced ? 0.25 : pausedRef.current ? 0 : pConf.speed;
      if (!pausedRef.current) {
        timeRef.current += dt * (prefersReduced ? 0.35 : 1);
      }

      ctx.clearRect(0, 0, width, height);

      const opacity = fadeRef.current * pConf.glowAlpha;
      const t = timeRef.current;

      // Drifting velvet petals
      ctx.globalCompositeOperation = 'source-over';
      const petalPalette = pConf.petalColors;
      for (let i = 0; i < petalsRef.current.length; i++) {
        const p = petalsRef.current[i];
        if (motionScale > 0) {
          p.y += p.speedY * motionScale * dt;
          p.x += (p.speedX + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp) * motionScale * dt * 0.45;
          p.rot += p.rotSpeed * motionScale * dt;
          p.tilt += p.tiltSpeed * motionScale * dt;

          if (p.y > height + 36) {
            petalsRef.current[i] = createPetal(width, height, false);
          } else if (p.x < -40) {
            p.x = width + 32;
          } else if (p.x > width + 40) {
            p.x = -32;
          }
        }
        drawPetal(ctx, p, petalPalette[p.colorIdx % petalPalette.length], petalPalette[2], opacity);
      }

      // Additive starlight sparkles
      ctx.globalCompositeOperation = 'lighter';
      const sparklePalette = pConf.sparkleColors;
      for (let i = 0; i < sparklesRef.current.length; i++) {
        const sp = sparklesRef.current[i];
        if (motionScale > 0) {
          sp.y -= sp.speedY * motionScale * dt;
          sp.x += Math.sin(t * 0.7 + sp.phase) * sp.driftX * motionScale * dt * 0.55;

          if (sp.y < -28) {
            sparklesRef.current[i] = createSparkle(width, height, false);
          } else if (sp.x < -20) {
            sp.x = width + 16;
          } else if (sp.x > width + 20) {
            sp.x = -16;
          }
        }

        const wave = 0.5 + 0.5 * Math.sin(t * sp.twinkleFreq * 1.45 + sp.phase);
        const twinkle = Math.pow(wave, 2.2);
        drawSparkle(ctx, sp, sparklePalette[sp.colorIdx % sparklePalette.length], twinkle, opacity);
      }

      ctx.globalCompositeOperation = 'source-over';
      rafRef.current = window.requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (rafRef.current === null) {
        lastFrameRef.current = 0;
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    startLoopRef.current = startLoop;
    window.addEventListener('resize', resize);
    if (enabledRef.current || fadeRef.current > 0.01) {
      startLoop();
    }

    return () => {
      startLoopRef.current = null;
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [quality]);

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
