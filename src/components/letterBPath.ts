/**
 * Shared Copperplate calligraphic letter "B" vector strokes in normalized
 * coordinates (-0.52..0.52), with authentic thick-downstroke / hairline weights.
 * Used identically for both the Gift II cover monogram and the Portrait reveal
 * star-trail animation.
 */

export interface BStrokeSeg {
  x0: number;
  y0: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x1: number;
  y1: number;
  t0: number;
  t1: number;
  /** Calligraphic pen pressure multiplier (hairline ~0.42, thick downstroke ~1.65) */
  weight: number;
  /** Optional moveTo break (true when pen lifts to begin a fresh downstroke) */
  move?: boolean;
}

export const LETTER_B_STROKES: BStrokeSeg[] = [
  // 0. Top crown curl rising gracefully over the peak
  {
    x0: -0.126, y0: -0.296,
    cx1: -0.136, cy1: -0.442,
    cx2: 0.087, cy2: -0.481,
    x1: 0.112, y1: -0.345,
    t0: 0.0, t1: 0.11,
    weight: 0.48,
    move: true,
  },
  // 1. Inner sweeping diagonal down-left into left oval bottom
  {
    x0: 0.112, y0: -0.345,
    cx1: 0.126, cy1: -0.194,
    cx2: -0.078, cy2: 0.17,
    x1: -0.286, y1: 0.17,
    t0: 0.11, t1: 0.25,
    weight: 0.44,
  },
  // 2. Left flourish oval rising gracefully back to the crown bridge
  {
    x0: -0.286, y0: 0.17,
    cx1: -0.427, cy1: 0.17,
    cx2: -0.33, cy2: -0.17,
    x1: -0.019, y1: -0.291,
    t0: 0.25, t1: 0.38,
    weight: 0.42,
  },
  // 3. Crown bridge sweeping rightward past the stem to the airy tip
  {
    x0: -0.019, y0: -0.291,
    cx1: 0.155, cy1: -0.34,
    cx2: 0.34, cy2: -0.296,
    x1: 0.466, y1: -0.257,
    t0: 0.38, t1: 0.47,
    weight: 0.44,
  },
  // 4. Signature slanted Copperplate spine (thick lush downstroke)
  {
    x0: 0.32, y0: -0.257,
    cx1: 0.214, cy1: -0.112,
    cx2: 0.058, cy2: 0.15,
    x1: -0.087, y1: 0.282,
    t0: 0.47, t1: 0.61,
    weight: 1.75,
    move: true,
  },
  // 5. Lower spine flowing cleanly into the left terminal loop & delicate hook
  {
    x0: -0.087, y0: 0.282,
    cx1: -0.233, cy1: 0.393,
    cx2: -0.505, cy2: 0.383,
    x1: -0.447, y1: 0.243,
    t0: 0.61, t1: 0.72,
    weight: 0.56,
  },
  // 6. Upper bowl swelling gracefully rightward & tucking into the waist
  {
    x0: 0.262, y0: -0.252,
    cx1: 0.398, cy1: -0.252,
    cx2: 0.359, cy2: -0.034,
    x1: 0.141, y1: -0.015,
    t0: 0.72, t1: 0.81,
    weight: 0.92,
    move: true,
  },
  // 7. Fuller lower bowl curving lushly down-left
  {
    x0: 0.141, y0: -0.015,
    cx1: 0.35, cy1: 0.005,
    cx2: 0.311, cy2: 0.316,
    x1: 0.01, y1: 0.35,
    t0: 0.81, t1: 0.90,
    weight: 1.25,
  },
  // 8. Interlocking base loop sweeping left & curling back inward
  {
    x0: 0.01, y0: 0.35,
    cx1: -0.223, cy1: 0.374,
    cx2: -0.282, cy2: 0.248,
    x1: -0.155, y1: 0.223,
    t0: 0.90, t1: 0.95,
    weight: 0.56,
  },
  // 9. Graceful closing cross-stroke descending into the final tail
  {
    x0: -0.155, y0: 0.223,
    cx1: 0.01, cy1: 0.199,
    cx2: 0.165, cy2: 0.306,
    x1: 0.175, y1: 0.442,
    t0: 0.95, t1: 1.0,
    weight: 0.46,
  },
];

export function evalBStroke(seg: BStrokeSeg, t: number): {x: number; y: number} {
  const s = 1 - t;
  const s2 = s * s;
  const t2 = t * t;
  return {
    x: s2 * s * seg.x0 + 3 * s2 * t * seg.cx1 + 3 * s * t2 * seg.cx2 + t2 * t * seg.x1,
    y: s2 * s * seg.y0 + 3 * s2 * t * seg.cy1 + 3 * s * t2 * seg.cy2 + t2 * t * seg.y1,
  };
}

export function sampleLetterB(u: number): {x: number; y: number} {
  const clamped = Math.max(0, Math.min(1, u));
  for (let i = 0; i < LETTER_B_STROKES.length; i++) {
    const seg = LETTER_B_STROKES[i];
    if (clamped <= seg.t1 || i === LETTER_B_STROKES.length - 1) {
      const local = Math.max(0, Math.min(1, (clamped - seg.t0) / Math.max(0.0001, seg.t1 - seg.t0)));
      return evalBStroke(seg, local);
    }
  }
  return {x: 0.175, y: 0.442};
}

/** SVG path string helper for rendering a single segment cleanly */
export function bStrokeToSvgD(seg: BStrokeSeg): string {
  return `M ${seg.x0} ${seg.y0} C ${seg.cx1} ${seg.cy1}, ${seg.cx2} ${seg.cy2}, ${seg.x1} ${seg.y1}`;
}
