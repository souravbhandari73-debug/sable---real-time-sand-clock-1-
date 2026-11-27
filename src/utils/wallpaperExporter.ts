import {
  createInitialParticles,
  drawHourglassFrame,
} from '../components/SandClockCanvas';
import type {
  GlassQuality,
  GrainSize,
  MaterialTheme,
  VesselStyle,
} from '../types/clock';

interface ExportOptions {
  theme: MaterialTheme;
  vesselStyle: VesselStyle;
  glassQuality?: GlassQuality;
  grainSize?: GrainSize;
  oledBlack: boolean;
  progress: number;
  includeClockText: boolean;
  timeStr: string;
  dateStr: string;
}

function drawWallpaperBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: MaterialTheme,
  oledBlack: boolean
) {
  ctx.fillStyle = oledBlack && theme.isDark ? theme.oledBg : theme.canvasBg;
  ctx.fillRect(0, 0, w, h);

  if (!oledBlack || !theme.isDark) {
    const radial = ctx.createRadialGradient(w * 0.5, h * 0.58, 40, w * 0.5, h * 0.58, w * 0.85);
    radial.addColorStop(0, theme.isDark ? `${theme.sandPrimary}16` : `${theme.sandPrimary}0C`);
    radial.addColorStop(1, 'transparent');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawClockHeader(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: MaterialTheme,
  dateStr: string,
  timeStr: string
) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.textMuted;
  ctx.font = '500 32px "DM Sans", sans-serif';
  ctx.fillText(dateStr, w * 0.5, h * 0.145);

  ctx.fillStyle = theme.textPrimary;
  ctx.font = '500 184px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(timeStr, w * 0.5, h * 0.245);
  ctx.restore();
}

export async function exportLockScreenPNG(options: ExportOptions): Promise<void> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  drawWallpaperBackground(ctx, width, height, options.theme, options.oledBlack);

  if (options.includeClockText) {
    drawClockHeader(ctx, width, height, options.theme, options.dateStr, options.timeStr);
  }

  const hourglassTop = options.includeClockText ? height * 0.27 : height * 0.26;
  const hourglassHeight = height * 0.64;

  const particles = createInitialParticles().map((p) => ({
    ...p,
    size: p.size * 1.9,
  }));

  ctx.save();
  ctx.translate(0, hourglassTop);
  drawHourglassFrame(ctx, width, hourglassHeight, {
    progress: options.progress,
    isFlowing: options.progress < 0.995,
    theme: options.theme,
    vesselStyle: options.vesselStyle,
    glassQuality: options.glassQuality ?? 'clear',
    grainSize: options.grainSize ?? 'medium',
    tiltAngle: 0,
    flipAngle: 0,
    particles,
    nowMs: performance.now(),
  });
  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 1.0)
  );
  if (!blob) throw new Error('Failed to render wallpaper image');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sable-victorian-lockscreen-${options.theme.id}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function recordLockScreenVideo(
  options: ExportOptions & {
    durationSeconds?: number;
    onProgress?: (pct: number) => void;
  }
): Promise<{ filename: string; mimeType: string }> {
  const durationSec = options.durationSeconds ?? 8;
  const width = 720;
  const height = 1280;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('Live video recording is not supported in this browser.');
  }

  const preferredTypes = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const particles = createInitialParticles().map((p) => ({
    ...p,
    size: p.size * 1.45,
  }));

  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);

  const startTime = performance.now();
  const totalMs = durationSec * 1000;
  let lastFrame = startTime;

  await new Promise<void>((resolveRender) => {
    const renderStep = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      const t = Math.min(1, elapsed / totalMs);
      options.onProgress?.(Math.round(t * 100));

      const simProgress = 0.15 + t * 0.7;
      const duneApproxY = Math.max(0.24, 1 - Math.pow(simProgress, 0.72) * 0.68);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.mode === 'falling') {
          p.vy += 1.95 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y >= duneApproxY + Math.abs(p.x) * 0.54) {
            p.mode = 'avalanche';
            p.life = 0.14 + Math.random() * 0.22;
            const dir = Math.abs(p.x) < 0.008 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(p.x);
            p.vx = dir * (0.24 + Math.random() * 0.34);
            p.vy = -0.07 + Math.abs(p.vx) * 0.62;
          }
        } else {
          p.life -= dt;
          p.vx *= Math.pow(0.45, dt);
          p.vy = Math.abs(p.vx) * 0.64;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life <= 0 || Math.abs(p.x) > 0.86 || p.y > 0.96) {
            p.mode = 'falling';
            p.x = (Math.random() - 0.5) * 0.048;
            p.y = Math.random() * 0.025;
            p.vx = (Math.random() - 0.5) * 0.068;
            p.vy = 0.18 + Math.random() * 0.28;
          }
        }
      }

      drawWallpaperBackground(ctx, width, height, options.theme, options.oledBlack);
      if (options.includeClockText) {
        ctx.save();
        ctx.scale(width / 1080, height / 1920);
        drawClockHeader(ctx, 1080, 1920, options.theme, options.dateStr, options.timeStr);
        ctx.restore();
      }

      const hourglassTop = height * 0.26;
      const hourglassHeight = height * 0.64;

      ctx.save();
      ctx.translate(0, hourglassTop);
      drawHourglassFrame(ctx, width, hourglassHeight, {
        progress: simProgress,
        isFlowing: true,
        theme: options.theme,
        vesselStyle: options.vesselStyle,
        glassQuality: options.glassQuality ?? 'clear',
        grainSize: options.grainSize ?? 'medium',
        tiltAngle: 0,
        flipAngle: 0,
        particles,
        nowMs: now,
      });
      ctx.restore();

      if (elapsed < totalMs) {
        requestAnimationFrame(renderStep);
      } else {
        resolveRender();
      }
    };

    requestAnimationFrame(renderStep);
  });

  recorder.stop();
  await stopped;
  stream.getTracks().forEach((tr) => tr.stop());

  const blob = new Blob(chunks, { type: mimeType });
  const url = URL.createObjectURL(blob);
  const filename = `sable-victorian-lockscreen-${options.theme.id}.${ext}`;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  return { filename, mimeType };
}
