import React, { useEffect, useRef } from 'react';
import type {
  GlassQuality,
  GrainSize,
  MaterialTheme,
  VesselStyle,
} from '../types/clock';

export interface SandClockCanvasProps {
  progress: number; // 0.0 (top full) -> 1.0 (bottom full)
  isFlowing: boolean;
  theme: MaterialTheme;
  vesselStyle: VesselStyle;
  glassQuality?: GlassQuality;
  grainSize?: GrainSize;
  flowIntensity?: number; // 0.25..1.0 calibrated emission density
  oledBlack: boolean;
  tiltAngle: number; // radians
  flipVersion: number;
  className?: string;
  onCanvasRef?: (el: HTMLCanvasElement | null) => void;
}

export interface FallingGrain {
  x: number; // normalized to maxW (-1..1)
  y: number; // normalized to vesselH (0..1 in bottom bulb, or -1..1 during tumble)
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  tone: number; // 0: primary, 1: secondary, 2: highlight, 3: dark fleck
  mode: 'falling' | 'avalanche' | 'tumble';
  life: number;
}

export interface DustSpeck {
  x: number; // normalized to bulb half-width (-0.85..0.85)
  y: number; // normalized to vesselH (-0.9..0.9)
  vx: number;
  vy: number;
  phase: number;
  freq: number;
  size: number;
  alpha: number;
}

export function createInitialParticles(): FallingGrain[] {
  const arr: FallingGrain[] = [];
  for (let i = 0; i < 420; i++) {
    arr.push({
      x: (Math.random() - 0.5) * 0.011,
      y: Math.random() * 0.9,
      vx: (Math.random() - 0.5) * 0.055,
      vy: 0.28 + Math.random() * 0.65,
      size: 0.85 + Math.random() * 0.3,
      alpha: 0.16 + Math.random() * 0.42,
      tone: Math.random() < 0.14 ? 3 : Math.floor(Math.random() * 3),
      mode: 'falling',
      life: 0,
    });
  }
  return arr;
}

export function createInitialDustSpecks(): DustSpeck[] {
  const arr: DustSpeck[] = [];
  for (let i = 0; i < 28; i++) {
    const inUpper = i % 2 === 0;
    arr.push({
      x: (Math.random() * 2 - 1) * 0.72,
      y: inUpper
        ? -(0.08 + Math.random() * 0.76)
        : 0.06 + Math.random() * 0.78,
      vx: (Math.random() - 0.5) * 0.028,
      vy: (Math.random() - 0.5) * 0.022,
      phase: Math.random() * Math.PI * 2,
      freq: 0.6 + Math.random() * 0.9,
      size: 0.75 + Math.random() * 0.45,
      alpha: 0.07 + Math.random() * 0.12,
    });
  }
  return arr;
}

// Cache high-frequency procedural 1px mineral grain patterns per theme + grainSize
const sandPatternCache = new Map<string, CanvasPattern>();

function getSandTexturePattern(
  ctx: CanvasRenderingContext2D,
  theme: MaterialTheme,
  grainSize: GrainSize = 'medium'
): CanvasPattern | null {
  const key = `micro-v2:${theme.sandPrimary}:${theme.sandSecondary}:${theme.sandHighlight}:${theme.sandFleck}:${grainSize}`;
  const cached = sandPatternCache.get(key);
  if (cached) return cached;

  const size = 96;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  // Transparent base so 3D volumetric horizontal gradient shows cleanly underneath
  tctx.clearRect(0, 0, size, size);

  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const count = grainSize === 'fine' ? 3200 : grainSize === 'coarse' ? 1600 : 2600;
  const fleck = grainSize === 'fine' ? 0.85 : grainSize === 'coarse' ? 1.45 : 1.0;

  for (let i = 0; i < count; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const pick = rand();
    if (pick < 0.42) {
      tctx.fillStyle = theme.sandHighlight;
      tctx.globalAlpha = 0.14 + rand() * 0.22;
    } else if (pick < 0.82) {
      tctx.fillStyle = theme.sandSecondary;
      tctx.globalAlpha = 0.14 + rand() * 0.22;
    } else {
      tctx.fillStyle = theme.sandFleck;
      tctx.globalAlpha = 0.12 + rand() * 0.20;
    }
    tctx.fillRect(x, y, fleck, fleck);
  }
  tctx.globalAlpha = 1;

  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    sandPatternCache.set(key, pattern);
  }
  return pattern;
}

// Smooth frosted glass sheen pattern (no coarse dots)
let frostedPatternCache: CanvasPattern | null = null;
function getFrostedPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (frostedPatternCache) return frostedPatternCache;
  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  let seed = 314159;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 640; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    tctx.fillStyle = rand() < 0.6 ? 'rgba(255,255,255,0.08)' : 'rgba(220,225,235,0.05)';
    tctx.fillRect(x, y, 1, 1);
  }
  frostedPatternCache = ctx.createPattern(tile, 'repeat');
  return frostedPatternCache;
}

export function bulbHalfWidth(yNorm: number, maxW: number, neckW: number): number {
  const clamped = Math.min(1, Math.max(0, yNorm));
  // Victorian pear-shaped ampoule: slender waist widening to full shoulders
  const s = Math.sin(Math.min(1, clamped * 1.06) * Math.PI * 0.5);
  return neckW + (maxW - neckW) * Math.pow(s, 1.42);
}

const CONE_SLOPE = 0.72; // ~35.7 deg angle of repose for pointed dry sand cone

// Evaluate bottom conical dune Y coordinate (in pixels relative to center, 0..vesselH)
function evalBottomConeY(
  x: number,
  apexY: number,
  shiftX: number,
  slope: number,
  tiltAngle: number,
  vesselH: number
): number {
  const raw = apexY + Math.abs(x - shiftX) * slope - (x - shiftX) * Math.tan(tiltAngle * 0.38);
  return Math.min(vesselH + 1, Math.max(4, raw));
}

function solveBottomApexY(
  elapsedFrac: number,
  maxFillArea: number,
  vesselH: number,
  maxW: number,
  neckW: number,
  slope: number,
  shiftX: number,
  tiltAngle: number
): number {
  if (elapsedFrac <= 0.001) return vesselH;
  const targetArea = elapsedFrac * maxFillArea;
  let loY = 0;
  let hiY = vesselH;
  const sampleCount = 46;
  const dx = (maxW * 2) / sampleCount;

  for (let iter = 0; iter < 14; iter++) {
    const midY = (loY + hiY) * 0.5;
    let area = 0;
    for (let s = 0; s <= sampleCount; s++) {
      const x = -maxW + s * dx;
      const clampedSurface = evalBottomConeY(x, midY, shiftX, slope, tiltAngle, vesselH);
      const avgY = (clampedSurface + vesselH) * 0.5;
      const bw = bulbHalfWidth(avgY / vesselH, maxW, neckW);
      if (Math.abs(x) <= bw) {
        area += Math.max(0, vesselH - clampedSurface) * dx;
      }
    }
    if (area < targetArea) hiY = midY;
    else loY = midY;
  }
  return (loY + hiY) * 0.5;
}

function drawVictorianTurnedPillar(
  ctx: CanvasRenderingContext2D,
  xCenter: number,
  vesselH: number,
  maxW: number,
  theme: MaterialTheme
) {
  const baseW = Math.max(3.6, maxW * 0.056);
  const steps = 48;

  // Symmetric lathe-turned baluster profile width multiplier along normalized t in [-1, 1]
  const profileHalfW = (tAbs: number): number => {
    // Collars at ends (0.9..1.0), central spherical knop (0..0.14), tapered shafts between
    if (tAbs > 0.91) return baseW * 1.38;
    if (tAbs > 0.84) return baseW * 0.85;
    if (tAbs < 0.11) return baseW * (1.55 - (tAbs / 0.11) * 0.35);
    if (tAbs < 0.18) return baseW * 0.82;
    // Tapered classical baluster curve
    const u = (tAbs - 0.18) / (0.84 - 0.18);
    return baseW * (0.72 + Math.sin(u * Math.PI) * 0.42);
  };

  const pillarGrad = ctx.createLinearGradient(
    xCenter - baseW * 1.6,
    0,
    xCenter + baseW * 1.6,
    0
  );
  pillarGrad.addColorStop(0, theme.frameDark);
  pillarGrad.addColorStop(0.28, theme.frameColor);
  pillarGrad.addColorStop(0.5, theme.frameHighlight);
  pillarGrad.addColorStop(0.75, theme.frameColor);
  pillarGrad.addColorStop(1, theme.frameDark);

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = -1 + (i / steps) * 2;
    const y = t * vesselH;
    const w = profileHalfW(Math.abs(t));
    if (i === 0) ctx.moveTo(xCenter + w, y);
    else ctx.lineTo(xCenter + w, y);
  }
  for (let i = steps; i >= 0; i--) {
    const t = -1 + (i / steps) * 2;
    const y = t * vesselH;
    const w = profileHalfW(Math.abs(t));
    ctx.lineTo(xCenter - w, y);
  }
  ctx.closePath();

  ctx.fillStyle = pillarGrad;
  ctx.fill();

  ctx.strokeStyle = theme.isDark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Horizontal lathe collar grooves for authentic Victorian metalwork
  const ringOffsets = [-0.91, -0.84, -0.18, -0.11, 0.11, 0.18, 0.84, 0.91];
  ctx.strokeStyle = theme.frameDark;
  ctx.lineWidth = 0.9;
  for (const r of ringOffsets) {
    const y = r * vesselH;
    const w = profileHalfW(Math.abs(r));
    ctx.beginPath();
    ctx.moveTo(xCenter - w, y);
    ctx.lineTo(xCenter + w, y);
    ctx.stroke();
  }
}

function drawVictorianEndCap(
  ctx: CanvasRenderingContext2D,
  isTop: boolean,
  vesselH: number,
  maxW: number,
  pillarX: number,
  theme: MaterialTheme
) {
  const dir = isTop ? -1 : 1;
  const baseY = dir * vesselH; // inner edge touching glass & pillars
  const innerPlateW = maxW * 2.48;
  const outerPlateW = maxW * 2.66;
  const tier1H = Math.max(7, vesselH * 0.044);
  const tier2H = Math.max(10, vesselH * 0.064);

  // Brass inlay ring right against the glass rim
  const brassW = maxW * 2.16;
  const brassH = Math.max(3.5, vesselH * 0.02);
  const brassGrad = ctx.createLinearGradient(-brassW * 0.5, 0, brassW * 0.5, 0);
  brassGrad.addColorStop(0, theme.frameDark);
  brassGrad.addColorStop(0.25, theme.frameColor);
  brassGrad.addColorStop(0.5, theme.frameHighlight);
  brassGrad.addColorStop(0.75, theme.frameColor);
  brassGrad.addColorStop(1, theme.frameDark);

  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.roundRect(
    -brassW * 0.5,
    isTop ? baseY - brassH + 1 : baseY - 1,
    brassW,
    brassH,
    2
  );
  ctx.fill();

  // Tier 1: Ogee beveled mahogany/walnut inner plinth
  const woodGrad1 = ctx.createLinearGradient(-innerPlateW * 0.5, 0, innerPlateW * 0.5, 0);
  woodGrad1.addColorStop(0, theme.woodDark);
  woodGrad1.addColorStop(0.32, theme.woodLight);
  woodGrad1.addColorStop(0.65, theme.woodDark);
  woodGrad1.addColorStop(1, theme.woodDark);

  const t1Y = isTop ? baseY - brassH - tier1H + 1.5 : baseY + brassH - 1.5;
  ctx.fillStyle = woodGrad1;
  ctx.beginPath();
  ctx.roundRect(-innerPlateW * 0.5, t1Y, innerPlateW, tier1H, 4);
  ctx.fill();

  // Tier 2: Stepped outer Victorian plinth crown
  const woodGrad2 = ctx.createLinearGradient(-outerPlateW * 0.5, 0, outerPlateW * 0.5, 0);
  woodGrad2.addColorStop(0, theme.woodDark);
  woodGrad2.addColorStop(0.26, theme.woodLight);
  woodGrad2.addColorStop(0.55, theme.woodLight);
  woodGrad2.addColorStop(0.85, theme.woodDark);
  woodGrad2.addColorStop(1, theme.woodDark);

  const t2Y = isTop ? t1Y - tier2H + 2 : t1Y + tier1H - 2;
  ctx.fillStyle = woodGrad2;
  ctx.beginPath();
  ctx.roundRect(-outerPlateW * 0.5, t2Y, outerPlateW, tier2H, 5);
  ctx.fill();

  // Specular beveled edge highlight
  ctx.strokeStyle = theme.isDark ? 'rgba(255,240,210,0.14)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Brass acorn finials above/below each pillar + center crest
  const finialPositions = [-pillarX, pillarX];
  const finialBaseY = isTop ? t2Y : t2Y + tier2H;
  const finialR = Math.max(3.8, maxW * 0.048);

  for (const fx of finialPositions) {
    const fGrad = ctx.createRadialGradient(
      fx - finialR * 0.25,
      finialBaseY + dir * finialR * 0.7,
      finialR * 0.1,
      fx,
      finialBaseY + dir * finialR * 0.7,
      finialR * 1.4
    );
    fGrad.addColorStop(0, theme.frameHighlight);
    fGrad.addColorStop(0.55, theme.frameColor);
    fGrad.addColorStop(1, theme.frameDark);

    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(fx, finialBaseY + dir * finialR * 0.65, finialR * 0.95, finialR * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small pointed acorn tip
    ctx.beginPath();
    ctx.arc(fx, finialBaseY + dir * finialR * 1.75, finialR * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHourglassFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: {
    progress: number;
    isFlowing: boolean;
    theme: MaterialTheme;
    vesselStyle: VesselStyle;
    glassQuality?: GlassQuality;
    grainSize?: GrainSize;
    flowIntensity?: number;
    tiltAngle: number;
    flipAngle: number;
    particles: FallingGrain[];
    dustSpecks?: DustSpeck[];
    nowMs: number;
  }
) {
  const {
    progress,
    isFlowing,
    theme,
    vesselStyle,
    glassQuality = 'clear',
    grainSize = 'medium',
    flowIntensity = 0.75,
    tiltAngle,
    flipAngle,
    particles,
    dustSpecks,
    nowMs,
  } = options;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.5;
  const vesselH = Math.min(height * 0.375, width * 0.78);
  const maxW = vesselH * 0.49;
  const neckW = Math.max(3.4, maxW * 0.068);
  const pillarX = maxW * 1.11;

  const totalRotation = flipAngle + tiltAngle * 0.24;
  ctx.translate(cx, cy);
  ctx.rotate(totalRotation);

  // Precompute cumulative area table for half-bulb [0..vesselH]
  const steps = 120;
  const dy = vesselH / steps;
  const cumArea = new Float64Array(steps + 1);
  for (let i = 1; i <= steps; i++) {
    const y0 = (i - 1) * dy;
    const y1 = i * dy;
    const w0 = bulbHalfWidth(y0 / vesselH, maxW, neckW);
    const w1 = bulbHalfWidth(y1 / vesselH, maxW, neckW);
    cumArea[i] = cumArea[i - 1] + (w0 + w1) * dy;
  }
  const totalBulbArea = cumArea[steps];
  const maxFillArea = totalBulbArea * 0.76;

  // Warm ambient brass/sand halo
  const glowGrad = ctx.createRadialGradient(0, 0, neckW, 0, 0, vesselH * 1.15);
  glowGrad.addColorStop(0, theme.isDark ? `${theme.sandPrimary}1A` : `${theme.sandPrimary}10`);
  glowGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, vesselH * 1.15, 0, Math.PI * 2);
  ctx.fill();

  const traceGlassPath = () => {
    const pts = 72;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const y = -vesselH + (i / pts) * (vesselH * 2);
      const w = bulbHalfWidth(Math.abs(y) / vesselH, maxW, neckW);
      if (i === 0) ctx.moveTo(w, y);
      else ctx.lineTo(w, y);
    }
    for (let i = pts; i >= 0; i--) {
      const y = -vesselH + (i / pts) * (vesselH * 2);
      const w = bulbHalfWidth(Math.abs(y) / vesselH, maxW, neckW);
      ctx.lineTo(-w, y);
    }
    ctx.closePath();
  };

  // 1. Hand-blown glass backdrop
  traceGlassPath();
  const glassBg = ctx.createLinearGradient(-maxW, -vesselH, maxW, vesselH);
  glassBg.addColorStop(0, theme.glassFillTop);
  glassBg.addColorStop(0.5, theme.glassFillBottom);
  glassBg.addColorStop(1, theme.glassFillTop);
  ctx.fillStyle = glassBg;
  ctx.fill();

  // Clip inside glass ampoule for realistic mineral sand
  ctx.save();
  traceGlassPath();
  ctx.clip();

  const sandPattern = getSandTexturePattern(ctx, theme, grainSize);
  const grainScale = grainSize === 'fine' ? 0.56 : grainSize === 'coarse' ? 1.75 : 1.0;
  const remainingFrac = Math.max(0, Math.min(1, 1 - progress));
  const elapsedFrac = Math.max(0, Math.min(1, progress));
  const isTumbling = Math.abs(flipAngle) > 0.25;

  let topSurfaceEval: ((x: number) => number) | null = null;

  // 2. TOP BULB SAND + 3D VOLUMETRIC SHADING + 1px MICRO-GRAIN TEXTURE
  if (remainingFrac > 0.001) {
    const targetArea = remainingFrac * maxFillArea;
    let lo = 0;
    let hi = steps;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumArea[mid] < targetArea) lo = mid + 1;
      else hi = mid;
    }
    const baseDistFromNeck = Math.max(2, (lo / steps) * vesselH);
    const funnelActive = isFlowing && remainingFrac > 0.008 && !isTumbling;
    const funnelDepth = funnelActive
      ? Math.min(baseDistFromNeck * 0.62, vesselH * 0.165) * Math.min(1, remainingFrac * 4.0)
      : 0;
    const surfaceY = -baseDistFromNeck - funnelDepth * 0.28;
    const funnelRadius = maxW * 0.78;
    const tiltSlope = Math.tan(tiltAngle * 0.65);

    const evalTopSurfaceY = (x: number) => {
      const distNorm = Math.min(1, Math.abs(x) / funnelRadius);
      const dip = funnelDepth * Math.pow(1 - distNorm, 1.45);
      return Math.min(-1, surfaceY + dip + x * tiltSlope);
    };
    topSurfaceEval = evalTopSurfaceY;

    ctx.beginPath();
    const segs = 56;
    for (let i = 0; i <= segs; i++) {
      const x = -maxW + (i / segs) * (maxW * 2);
      const y = evalTopSurfaceY(x);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(maxW, 2);
    ctx.lineTo(-maxW, 2);
    ctx.closePath();

    // 3D Volumetric horizontal linear gradient across the upper funnel
    const topVolGrad = ctx.createLinearGradient(-maxW, 0, maxW, 0);
    topVolGrad.addColorStop(0, theme.sandPrimary);
    topVolGrad.addColorStop(0.28, theme.sandHighlight);
    topVolGrad.addColorStop(0.55, theme.sandPrimary);
    topVolGrad.addColorStop(0.84, theme.sandSecondary);
    topVolGrad.addColorStop(1, theme.sandFleck);
    ctx.fillStyle = topVolGrad;
    ctx.fill();

    // Clip strictly inside the top sand path for micro-grain & funnel shadow
    ctx.save();
    ctx.clip();

    if (sandPattern) {
      ctx.fillStyle = sandPattern;
      ctx.fillRect(-maxW, -vesselH, maxW * 2, vesselH + 4);
    }

    if (funnelDepth > 1.5) {
      const funnelShadow = ctx.createRadialGradient(
        0,
        surfaceY + funnelDepth * 0.35,
        2,
        0,
        surfaceY + funnelDepth * 0.35,
        funnelRadius * 0.72
      );
      funnelShadow.addColorStop(0, 'rgba(0,0,0,0.34)');
      funnelShadow.addColorStop(0.55, 'rgba(0,0,0,0.10)');
      funnelShadow.addColorStop(1, 'transparent');
      ctx.fillStyle = funnelShadow;
      ctx.fillRect(-maxW, -vesselH, maxW * 2, vesselH + 4);
    }

    // Subtle left-to-right volumetric depth sheen & funnel rim highlight
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const x = -maxW + (i / segs) * (maxW * 2);
      const y = evalTopSurfaceY(x);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = theme.sandHighlight;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 3. BOTTOM BULB 3D CONICAL MOUND + 1px MICRO-GRAIN TEXTURE
  const slope = CONE_SLOPE;
  const shiftX = Math.sin(tiltAngle * 0.65) * maxW * 0.25;
  const apexY = solveBottomApexY(
    elapsedFrac,
    maxFillArea,
    vesselH,
    maxW,
    neckW,
    slope,
    shiftX,
    tiltAngle
  );
  const tipY = evalBottomConeY(shiftX, apexY, shiftX, slope, tiltAngle, vesselH);

  if (elapsedFrac > 0.001) {
    ctx.beginPath();
    const segs = 56;
    for (let i = 0; i <= segs; i++) {
      const x = -maxW + (i / segs) * (maxW * 2);
      const y = evalBottomConeY(x, apexY, shiftX, slope, tiltAngle, vesselH);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(maxW + 4, vesselH + 4);
    ctx.lineTo(-maxW - 4, vesselH + 4);
    ctx.closePath();

    // 3D Volumetric lighting across the cone (bright gold/cream left-center -> deep amber/ochre right)
    const coneVolGrad = ctx.createLinearGradient(-maxW, 0, maxW, 0);
    coneVolGrad.addColorStop(0, theme.sandPrimary);
    coneVolGrad.addColorStop(0.28, theme.sandHighlight);
    coneVolGrad.addColorStop(0.50, theme.sandPrimary);
    coneVolGrad.addColorStop(0.78, theme.sandSecondary);
    coneVolGrad.addColorStop(1, theme.sandFleck);
    ctx.fillStyle = coneVolGrad;
    ctx.fill();

    // Clip strictly inside bottom cone path for subtle vertical grounding + 1px micro-grain pattern
    ctx.save();
    ctx.clip();

    const baseAO = ctx.createLinearGradient(0, apexY, 0, vesselH);
    baseAO.addColorStop(0, 'rgba(255,255,255,0.06)');
    baseAO.addColorStop(0.55, 'rgba(0,0,0,0.04)');
    baseAO.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = baseAO;
    ctx.fillRect(-maxW, apexY - 4, maxW * 2, vesselH - apexY + 8);

    if (sandPattern) {
      ctx.fillStyle = sandPattern;
      ctx.fillRect(-maxW, apexY - 4, maxW * 2, vesselH - apexY + 8);
    }

    // Crisp crest highlight along the sunlit cone ridge
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const x = -maxW + (i / segs) * (maxW * 2);
      const y = evalBottomConeY(x, apexY, shiftX, slope, tiltAngle, vesselH);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = theme.sandHighlight;
    ctx.globalAlpha = 0.44;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  // 4. FINE MIST FALLING STREAM (1.5px core dispersing into 1x3 motion-blurred micro-particles + cone tip scatter)
  if (isFlowing || isTumbling) {
    if (!isTumbling && remainingFrac > 0.002 && tipY > 4) {
      // Hair-thin 1.5px semi-transparent golden core near the neck that tapers & fades into the mist
      const coreEndY = Math.min(tipY * 0.72, vesselH * 0.40);
      if (coreEndY > 4) {
        const coreTipX = shiftX * (coreEndY / Math.max(1, tipY)) * 0.45;
        const coreGrad = ctx.createLinearGradient(0, 0, coreTipX, coreEndY);
        coreGrad.addColorStop(0, theme.sandHighlight);
        coreGrad.addColorStop(0.35, theme.sandPrimary);
        coreGrad.addColorStop(1, 'transparent');

        ctx.save();
        ctx.strokeStyle = coreGrad;
        ctx.globalAlpha = 0.56;
        ctx.lineWidth = 1.5 * Math.min(1.35, Math.max(0.75, grainScale));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(coreTipX, coreEndY);
        ctx.stroke();
        ctx.restore();
      }
    }

    const densityFactor = grainSize === 'coarse' ? 0.76 : 1.0;
    const activeCount = isTumbling
      ? Math.round(particles.length * densityFactor)
      : Math.max(
          160,
          Math.round(particles.length * Math.min(1, 0.42 + flowIntensity * 0.58) * densityFactor)
        );

    const microW = 1 * grainScale;
    for (let i = 0; i < activeCount; i++) {
      const p = particles[i];
      const px = p.x * maxW;
      const py = p.y * vesselH;
      if (py > vesselH || py < -vesselH) continue;
      if (!isTumbling && py < 0.5) continue;

      ctx.fillStyle =
        p.tone === 3
          ? theme.sandFleck
          : p.tone === 2
          ? theme.sandHighlight
          : p.tone === 1
          ? theme.sandSecondary
          : theme.sandPrimary;

      if (p.mode === 'falling' && !isTumbling) {
        // 1px micro-particles with vertical velocity motion-blur (1x3 at low opacities)
        const streakH = Math.max(2, Math.min(4, 2.2 + p.vy * 1.1));
        ctx.globalAlpha = p.alpha;
        ctx.fillRect(px - microW * 0.5, py, microW, streakH);
      } else {
        // Tiny 1px flecks sliding along cone flank or tumbling
        ctx.globalAlpha = Math.min(0.65, p.alpha + 0.12);
        ctx.fillRect(px - microW * 0.5, py - microW * 0.5, microW, microW);
      }
    }

    // 5. Cone Tip Impact Scatter: 7 tiny 1px particles arcing 2-4px outward at exact cone apex before fading
    if (!isTumbling && elapsedFrac > 0.002 && remainingFrac > 0.002 && tipY > 6) {
      const scatterCount = 7;
      for (let k = 0; k < scatterCount; k++) {
        const phase = (nowMs * 0.0026 + k * 0.143) % 1;
        const dir = k % 2 === 0 ? 1 : -1;
        const reach = 2.0 + ((k * 7) % 5) * 0.5; // 2.0 .. 4.0 px outward
        const peakH = 1.6 + (k % 3) * 0.7;
        const bx = shiftX + dir * reach * phase;
        const by =
          tipY -
          peakH * 4 * phase * (1 - phase) +
          Math.abs(bx - shiftX) * slope * 0.28;

        ctx.fillStyle = k % 3 === 0 ? theme.sandHighlight : theme.sandPrimary;
        ctx.globalAlpha = (1 - phase) * 0.78;
        ctx.fillRect(bx, by, microW, microW);
      }
    }
    ctx.globalAlpha = 1;
  }

  // 5b. Suspended Dust Specks (slow-moving, low-opacity specks drifting in internal air currents)
  if (dustSpecks && dustSpecks.length > 0) {
    ctx.fillStyle = theme.sandHighlight;
    for (let i = 0; i < dustSpecks.length; i++) {
      const d = dustSpecks[i];
      const py = d.y * vesselH;
      const bw = bulbHalfWidth(Math.abs(d.y), maxW, neckW);
      const px = d.x * bw;

      if (Math.abs(py) < 4 || Math.abs(py) > vesselH - 6) continue;

      // Only render dust in the open air chambers above the settled sand
      if (!isTumbling) {
        if (py < 0 && topSurfaceEval && py > topSurfaceEval(px) - 2) continue;
        if (
          py > 0 &&
          elapsedFrac > 0.001 &&
          py > evalBottomConeY(px, apexY, shiftX, slope, tiltAngle, vesselH) - 2
        ) {
          continue;
        }
      }

      const shimmer = 0.55 + 0.45 * Math.sin(nowMs * 0.0013 * d.freq + d.phase);
      ctx.globalAlpha = d.alpha * shimmer;
      ctx.fillRect(px, py, d.size, d.size);
    }
    ctx.globalAlpha = 1;
  }

  // 6. Clean Glass Interior & Smooth Vertical Curved Edge Specular Highlights (no scanlines or rings)
  if (glassQuality === 'frosted') {
    const frostGrad = ctx.createLinearGradient(-maxW, -vesselH, maxW, vesselH);
    frostGrad.addColorStop(0, theme.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.36)');
    frostGrad.addColorStop(0.5, theme.isDark ? 'rgba(235,240,248,0.08)' : 'rgba(255,255,255,0.22)');
    frostGrad.addColorStop(1, theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.34)');
    ctx.fillStyle = frostGrad;
    ctx.fillRect(-maxW - 4, -vesselH - 4, maxW * 2 + 8, vesselH * 2 + 8);

    const frostPat = getFrostedPattern(ctx);
    if (frostPat) {
      ctx.fillStyle = frostPat;
      ctx.fillRect(-maxW - 4, -vesselH - 4, maxW * 2 + 8, vesselH * 2 + 8);
    }
  } else if (glassQuality === 'antique') {
    const antiqueEdge = ctx.createRadialGradient(0, 0, maxW * 0.35, 0, 0, vesselH * 0.98);
    antiqueEdge.addColorStop(0, 'transparent');
    antiqueEdge.addColorStop(0.75, 'rgba(175, 152, 96, 0.05)');
    antiqueEdge.addColorStop(1, 'rgba(128, 108, 62, 0.12)');
    ctx.fillStyle = antiqueEdge;
    ctx.fillRect(-maxW - 4, -vesselH - 4, maxW * 2 + 8, vesselH * 2 + 8);
  }

  traceGlassPath();
  ctx.strokeStyle =
    glassQuality === 'frosted'
      ? theme.isDark
        ? 'rgba(255,255,255,0.38)'
        : 'rgba(28,25,23,0.30)'
      : glassQuality === 'antique'
      ? theme.isDark
        ? 'rgba(240,218,170,0.36)'
        : 'rgba(82,60,30,0.32)'
      : theme.glassStroke;
  ctx.lineWidth = glassQuality === 'clear' ? 1.6 : 1.85;
  ctx.stroke();

  // Clean smooth vertical specular highlight along the curved left inner edge
  ctx.beginPath();
  const rPts = 44;
  for (let i = 2; i < rPts - 2; i++) {
    const t = i / rPts;
    const y = -vesselH * 0.9 + t * (vesselH * 1.8);
    const w = bulbHalfWidth(Math.abs(y) / vesselH, maxW, neckW);
    const rx = -w * 0.80;
    if (i === 2) ctx.moveTo(rx, y);
    else ctx.lineTo(rx, y);
  }
  ctx.strokeStyle =
    glassQuality === 'frosted'
      ? theme.isDark
        ? 'rgba(255,255,255,0.12)'
        : 'rgba(255,255,255,0.45)'
      : theme.isDark
      ? 'rgba(255,248,235,0.18)'
      : 'rgba(255,255,255,0.68)';
  ctx.lineWidth =
    glassQuality === 'frosted'
      ? Math.max(3.5, maxW * 0.07)
      : Math.max(1.6, maxW * 0.028);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Clean secondary specular highlight along the curved right inner edge
  ctx.beginPath();
  for (let i = 5; i < rPts - 5; i++) {
    const t = i / rPts;
    const y = -vesselH * 0.85 + t * (vesselH * 1.7);
    const w = bulbHalfWidth(Math.abs(y) / vesselH, maxW, neckW);
    const rx = w * 0.85;
    if (i === 5) ctx.moveTo(rx, y);
    else ctx.lineTo(rx, y);
  }
  ctx.strokeStyle = theme.isDark ? 'rgba(255,248,235,0.08)' : 'rgba(255,255,255,0.36)';
  ctx.lineWidth = Math.max(1, maxW * 0.016);
  ctx.stroke();

  ctx.restore(); // end glass clip

  // 6. VICTORIAN BRASS WAIST COLLAR & FILIGREE RING
  if (vesselStyle === 'framed') {
    const collarW = neckW * 2.55;
    const collarH = Math.max(5, vesselH * 0.03);
    const collarGrad = ctx.createLinearGradient(-collarW * 0.5, 0, collarW * 0.5, 0);
    collarGrad.addColorStop(0, theme.frameDark);
    collarGrad.addColorStop(0.35, theme.frameHighlight);
    collarGrad.addColorStop(0.65, theme.frameColor);
    collarGrad.addColorStop(1, theme.frameDark);

    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.roundRect(-collarW * 0.5, -collarH * 0.5, collarW, collarH, 2.5);
    ctx.fill();
    ctx.strokeStyle = theme.frameDark;
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Twin Victorian Lathe-Turned Baluster Pillars
    drawVictorianTurnedPillar(ctx, -pillarX, vesselH, maxW, theme);
    drawVictorianTurnedPillar(ctx, pillarX, vesselH, maxW, theme);

    // Stepped Mahogany/Walnut Plinths & Brass Finials
    drawVictorianEndCap(ctx, true, vesselH, maxW, pillarX, theme);
    drawVictorianEndCap(ctx, false, vesselH, maxW, pillarX, theme);
  } else {
    // Floating glass minimal brass caps
    const capW = maxW * 2.18;
    const capH = Math.max(7, vesselH * 0.048);
    const drawMiniCap = (yTop: number) => {
      const grad = ctx.createLinearGradient(-capW * 0.5, yTop, capW * 0.5, yTop);
      grad.addColorStop(0, theme.frameDark);
      grad.addColorStop(0.35, theme.frameHighlight);
      grad.addColorStop(0.7, theme.frameColor);
      grad.addColorStop(1, theme.frameDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-capW * 0.5, yTop, capW, capH, capH * 0.45);
      ctx.fill();
    };
    drawMiniCap(-vesselH - capH + 1);
    drawMiniCap(vesselH - 1);
  }

  ctx.restore();
}

export const SandClockCanvas: React.FC<SandClockCanvasProps> = ({
  progress,
  isFlowing,
  theme,
  vesselStyle,
  glassQuality = 'clear',
  grainSize = 'medium',
  flowIntensity = 0.75,
  oledBlack,
  tiltAngle,
  flipVersion,
  className = '',
  onCanvasRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<FallingGrain[]>([]);
  const dustRef = useRef<DustSpeck[]>([]);
  const flipStartRef = useRef<number | null>(null);
  const prevFlipVersionRef = useRef<number>(flipVersion);

  const stateRef = useRef({
    progress,
    isFlowing,
    theme,
    vesselStyle,
    glassQuality,
    grainSize,
    flowIntensity,
    oledBlack,
    tiltAngle,
  });
  stateRef.current = {
    progress,
    isFlowing,
    theme,
    vesselStyle,
    glassQuality,
    grainSize,
    flowIntensity,
    oledBlack,
    tiltAngle,
  };

  useEffect(() => {
    if (flipVersion !== prevFlipVersionRef.current) {
      prevFlipVersionRef.current = flipVersion;
      flipStartRef.current = performance.now();
      // Transition grains into tumbling flight across the rotating glass
      particlesRef.current.forEach((p, idx) => {
        p.mode = 'tumble';
        const angle = (idx / particlesRef.current.length) * Math.PI * 2;
        p.vx = Math.cos(angle) * (0.25 + Math.random() * 0.45);
        p.vy = Math.sin(angle) * (0.25 + Math.random() * 0.45);
        p.y = -0.35 + Math.random() * 0.7;
        p.x = (Math.random() - 0.5) * 0.35;
      });
      // Gently stir suspended dust specks on flip
      dustRef.current.forEach((d) => {
        d.vx = (Math.random() - 0.5) * 0.09;
        d.vy = (Math.random() - 0.5) * 0.08;
      });
    }
  }, [flipVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onCanvasRef?.(canvas);

    if (particlesRef.current.length === 0) {
      particlesRef.current = createInitialParticles();
    }
    if (dustRef.current.length === 0) {
      dustRef.current = createInitialDustSpecks();
    }

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(100, Math.round(rect.width * dpr));
      const targetH = Math.max(100, Math.round(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const s = stateRef.current;

        // Weighted 180-degree Victorian brass rotation (~1050ms with subtle damped settle)
        let flipAngle = 0;
        if (flipStartRef.current !== null) {
          const t = (now - flipStartRef.current) / 1050;
          if (t >= 1) {
            flipStartRef.current = null;
            flipAngle = 0;
            // Return tumbling grains smoothly to narrow neck pinhole
            particlesRef.current.forEach((p) => {
              if (p.mode === 'tumble') {
                p.mode = 'falling';
                p.x = (Math.random() - 0.5) * 0.018;
                p.y = Math.random() * 0.15;
                p.vx = (Math.random() - 0.5) * 0.04;
                p.vy = 0.25 + Math.random() * 0.35;
              }
            });
          } else {
            const ease =
              t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            const settle = t > 0.8 ? Math.sin((t - 0.8) * 5 * Math.PI) * 0.025 * (1 - t) : 0;
            flipAngle = Math.PI * (1 - ease) + settle;
          }
        }

        // Compute exact current cone apex so grains land on the visible peak and slide down the slopes
        const vesselH = Math.min(rect.height * 0.375, rect.width * 0.78);
        const maxW = vesselH * 0.49;
        const neckW = Math.max(3.4, maxW * 0.068);
        const steps = 60;
        const dy = vesselH / steps;
        let totalArea = 0;
        for (let i = 1; i <= steps; i++) {
          const w0 = bulbHalfWidth(((i - 1) * dy) / vesselH, maxW, neckW);
          const w1 = bulbHalfWidth((i * dy) / vesselH, maxW, neckW);
          totalArea += (w0 + w1) * dy;
        }
        const maxFillArea = totalArea * 0.76;
        const shiftX = Math.sin(s.tiltAngle * 0.65) * maxW * 0.25;
        const shiftXNorm = shiftX / maxW;
        const exactApexY = solveBottomApexY(
          s.progress,
          maxFillArea,
          vesselH,
          maxW,
          neckW,
          CONE_SLOPE,
          shiftX,
          s.tiltAngle
        );
        const apexYNorm = exactApexY / vesselH;

        const particles = particlesRef.current;
        const tiltDrift = Math.sin(s.tiltAngle * 0.65) * 0.55;
        const isTumbling = Math.abs(flipAngle) > 0.25;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];

          if (isTumbling || p.mode === 'tumble') {
            const gx = Math.sin(flipAngle) * 1.35;
            const gy = Math.cos(flipAngle) * 1.35;
            p.vx += gx * dt;
            p.vy += gy * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (Math.abs(p.x) > 0.72) {
              p.x = Math.sign(p.x) * 0.72;
              p.vx *= -0.4;
            }
            if (Math.abs(p.y) > 0.82) {
              p.y = Math.sign(p.y) * 0.82;
              p.vy *= -0.35;
            }
            continue;
          }

          if (!s.isFlowing || s.progress >= 0.998) {
            p.y += p.vy * dt * 1.6;
            if (p.y > apexYNorm) p.y = 2;
            continue;
          }

          if (p.mode === 'falling') {
            // Narrow stream breaks up slightly in air with gravity acceleration & subtle lateral drift
            p.vy += 2.25 * dt;
            p.vx += tiltDrift * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;

            const surfaceYAtX =
              evalBottomConeY(
                p.x * maxW,
                exactApexY,
                shiftX,
                CONE_SLOPE,
                s.tiltAngle,
                vesselH
              ) / vesselH;

            if (p.y >= surfaceYAtX) {
              p.mode = 'avalanche';
              p.y = surfaceYAtX;
              p.life = 0.22 + Math.random() * 0.34;
              const relX = p.x - shiftXNorm;
              const dir = Math.abs(relX) < 0.01 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(relX);
              p.vx = dir * (0.28 + Math.random() * 0.36);
              p.vy = 0;
            }
          } else {
            // Slide smoothly down the exact angled cone flank toward the base
            p.life -= dt;
            p.vx *= Math.pow(0.42, dt);
            p.x += p.vx * dt;
            p.y =
              evalBottomConeY(
                p.x * maxW,
                exactApexY,
                shiftX,
                CONE_SLOPE,
                s.tiltAngle,
                vesselH
              ) / vesselH;

            const wallNorm = bulbHalfWidth(Math.min(1, p.y), maxW, neckW) / maxW;
            if (p.life <= 0 || Math.abs(p.x) >= wallNorm * 0.95 || p.y >= 0.985) {
              // Re-emit from narrow neck pinhole as fine silica mist
              p.mode = 'falling';
              p.x = (Math.random() - 0.5) * 0.011;
              p.y = Math.random() * 0.018;
              p.vx = (Math.random() - 0.5) * 0.055;
              p.vy = 0.25 + Math.random() * 0.34;
              p.alpha = 0.16 + Math.random() * 0.42;
            }
          }
        }

        // Update slow convective air drift for suspended dust specks inside the glass vessel
        const dustSpecks = dustRef.current;
        const airStir = isTumbling ? 2.4 : s.isFlowing ? 1.0 : 0.45;
        for (let i = 0; i < dustSpecks.length; i++) {
          const d = dustSpecks[i];
          const eddyX = Math.sin(now * 0.00065 * d.freq + d.phase) * 0.022 * airStir;
          const eddyY = Math.cos(now * 0.00052 * d.freq + d.phase * 1.3) * 0.016 * airStir;
          d.vx = d.vx * Math.pow(0.82, dt) + (eddyX + tiltDrift * 0.025) * dt;
          d.vy = d.vy * Math.pow(0.82, dt) + eddyY * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;

          if (d.x > 0.82 || d.x < -0.82) {
            d.x = Math.sign(d.x) * 0.82;
            d.vx *= -0.7;
          }
          if (d.y > 0.88 || d.y < -0.88) {
            d.y = Math.sign(d.y) * 0.88;
            d.vy *= -0.7;
          }
          // Keep dust out of the solid waist pinch unless tumbling
          if (!isTumbling && Math.abs(d.y) < 0.05) {
            d.y = (d.y >= 0 ? 1 : -1) * 0.06;
            d.vy *= -0.6;
          }
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        drawHourglassFrame(ctx, rect.width, rect.height, {
          progress: s.progress,
          isFlowing: s.isFlowing,
          theme: s.theme,
          vesselStyle: s.vesselStyle,
          glassQuality: s.glassQuality,
          grainSize: s.grainSize,
          flowIntensity: s.flowIntensity,
          tiltAngle: s.tiltAngle,
          flipAngle,
          particles,
          dustSpecks,
          nowMs: now,
        });
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      onCanvasRef?.(null);
    };
  }, [onCanvasRef]);

  return (
    <canvas
      ref={canvasRef}
      className={`block w-full h-full touch-none select-none ${className}`}
      aria-label="Real-time Victorian sand clock hourglass"
    />
  );
};
