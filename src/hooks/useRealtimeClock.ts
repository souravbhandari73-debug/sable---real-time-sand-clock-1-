import { useCallback, useEffect, useRef, useState } from 'react';
import type { SyncMode } from '../types/clock';

export interface RealtimeClockState {
  now: Date;
  progress: number; // 0.0 (full top) -> 1.0 (empty top, full bottom)
  remainingMs: number;
  totalMs: number;
  timeStr: string;
  ampm: string;
  secondsStr: string;
  dateStr: string;
  cycleLabel: string;
  isCustomRunning: boolean;
  isCustomComplete: boolean;
  isPreviewingHourEnd: boolean;
  flipVersion: number;
  triggerFlip: () => void;
  triggerHourEndPreview: () => void;
  toggleCustomPlay: () => void;
  resetCustom: () => void;
}

interface UseRealtimeClockOptions {
  syncMode: SyncMode;
  customDurationSec: number;
  use24Hour: boolean;
  autoFlip: boolean;
  onCycleFlip?: (isAuto: boolean) => void;
}

export function useRealtimeClock({
  syncMode,
  customDurationSec,
  use24Hour,
  autoFlip,
  onCycleFlip,
}: UseRealtimeClockOptions): RealtimeClockState {
  const [now, setNow] = useState<Date>(() => new Date());
  const [progress, setProgress] = useState<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(3600000);
  const [totalMs, setTotalMs] = useState<number>(3600000);
  const [flipVersion, setFlipVersion] = useState<number>(0);

  // Custom countdown timer state
  const [isCustomRunning, setIsCustomRunning] = useState<boolean>(true);
  const [isCustomComplete, setIsCustomComplete] = useState<boolean>(false);
  const [isPreviewingHourEnd, setIsPreviewingHourEnd] = useState<boolean>(false);

  const customElapsedRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(performance.now());
  const lastCycleIndexRef = useRef<number>(-1);
  const previewStartRef = useRef<number | null>(null);
  const previewFlippedRef = useRef<boolean>(false);
  const onCycleFlipRef = useRef(onCycleFlip);
  onCycleFlipRef.current = onCycleFlip;

  useEffect(() => {
    customElapsedRef.current = 0;
    setIsCustomComplete(false);
    setIsCustomRunning(true);
    lastFrameTimeRef.current = performance.now();
  }, [customDurationSec]);

  useEffect(() => {
    lastCycleIndexRef.current = -1;
    previewStartRef.current = null;
    setIsPreviewingHourEnd(false);
    lastFrameTimeRef.current = performance.now();
  }, [syncMode]);

  const triggerFlip = useCallback(() => {
    setFlipVersion((v) => v + 1);
    if (syncMode === 'custom') {
      const total = Math.max(1000, customDurationSec * 1000);
      const fallen = Math.min(total, customElapsedRef.current);
      customElapsedRef.current = total - fallen;
      setIsCustomComplete(fallen <= 0);
      if (fallen > 0) {
        setIsCustomRunning(true);
      }
    }
    onCycleFlipRef.current?.(false);
  }, [syncMode, customDurationSec]);

  // Allows immediate preview of the end-of-hour drain, 180-degree rotation, and start of next hour
  const triggerHourEndPreview = useCallback(() => {
    previewStartRef.current = performance.now();
    previewFlippedRef.current = false;
    setIsPreviewingHourEnd(true);
  }, []);

  const toggleCustomPlay = useCallback(() => {
    if (isCustomComplete) {
      customElapsedRef.current = 0;
      setIsCustomComplete(false);
      setIsCustomRunning(true);
      setFlipVersion((v) => v + 1);
      onCycleFlipRef.current?.(false);
      return;
    }
    lastFrameTimeRef.current = performance.now();
    setIsCustomRunning((r) => !r);
  }, [isCustomComplete]);

  const resetCustom = useCallback(() => {
    customElapsedRef.current = 0;
    setIsCustomComplete(false);
    setIsCustomRunning(true);
    lastFrameTimeRef.current = performance.now();
    setFlipVersion((v) => v + 1);
    onCycleFlipRef.current?.(false);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const tick = (perfNow: number) => {
      const dt = Math.min(250, Math.max(0, perfNow - lastFrameTimeRef.current));
      lastFrameTimeRef.current = perfNow;

      const current = new Date();
      setNow(current);

      // End-of-hour rotation preview sequence (4.8 seconds total)
      if (previewStartRef.current !== null) {
        const elapsedPreview = perfNow - previewStartRef.current;
        if (elapsedPreview < 2300) {
          // Final seconds of the ending hour draining to bottom
          const t = elapsedPreview / 2300;
          const p = 0.92 + t * 0.08;
          setTotalMs(3600000);
          setRemainingMs(Math.round((1 - p) * 3600000));
          setProgress(p);
        } else if (elapsedPreview < 4800) {
          if (!previewFlippedRef.current) {
            previewFlippedRef.current = true;
            setFlipVersion((v) => v + 1);
            onCycleFlipRef.current?.(true);
          }
          // Next hour begins immediately after rotation
          const tNext = (elapsedPreview - 2300) / 2500;
          const p = tNext * 0.035;
          setTotalMs(3600000);
          setRemainingMs(Math.round((1 - p) * 3600000));
          setProgress(p);
        } else {
          previewStartRef.current = null;
          setIsPreviewingHourEnd(false);
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      const h = current.getHours();
      const m = current.getMinutes();
      const s = current.getSeconds();
      const ms = current.getMilliseconds();

      if (syncMode === 'minute') {
        const cycleTotal = 60000;
        const elapsed = s * 1000 + ms;
        const cycleIdx = Math.floor(current.getTime() / 60000);
        if (lastCycleIndexRef.current !== -1 && cycleIdx !== lastCycleIndexRef.current) {
          if (autoFlip) {
            setFlipVersion((v) => v + 1);
            onCycleFlipRef.current?.(true);
          }
        }
        lastCycleIndexRef.current = cycleIdx;
        setTotalMs(cycleTotal);
        setRemainingMs(cycleTotal - elapsed);
        setProgress(elapsed / cycleTotal);
      } else if (syncMode === 'hour') {
        const cycleTotal = 3600000;
        const elapsed = (m * 60 + s) * 1000 + ms;
        const cycleIdx = Math.floor(current.getTime() / 3600000);
        if (lastCycleIndexRef.current !== -1 && cycleIdx !== lastCycleIndexRef.current) {
          if (autoFlip) {
            setFlipVersion((v) => v + 1);
            onCycleFlipRef.current?.(true);
          }
        }
        lastCycleIndexRef.current = cycleIdx;
        setTotalMs(cycleTotal);
        setRemainingMs(cycleTotal - elapsed);
        setProgress(elapsed / cycleTotal);
      } else if (syncMode === 'day') {
        const cycleTotal = 86400000;
        const elapsed = (h * 3600 + m * 60 + s) * 1000 + ms;
        const dayKey = current.getFullYear() * 1000 + current.getMonth() * 32 + current.getDate();
        if (lastCycleIndexRef.current !== -1 && dayKey !== lastCycleIndexRef.current) {
          if (autoFlip) {
            setFlipVersion((v) => v + 1);
            onCycleFlipRef.current?.(true);
          }
        }
        lastCycleIndexRef.current = dayKey;
        setTotalMs(cycleTotal);
        setRemainingMs(cycleTotal - elapsed);
        setProgress(elapsed / cycleTotal);
      } else {
        const total = Math.max(1000, customDurationSec * 1000);
        if (isCustomRunning && !isCustomComplete) {
          customElapsedRef.current = Math.min(total, customElapsedRef.current + dt);
          if (customElapsedRef.current >= total) {
            setIsCustomComplete(true);
            setIsCustomRunning(false);
            onCycleFlipRef.current?.(true);
          }
        }
        setTotalMs(total);
        setRemainingMs(Math.max(0, total - customElapsedRef.current));
        setProgress(Math.min(1, customElapsedRef.current / total));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [syncMode, customDurationSec, autoFlip, isCustomRunning, isCustomComplete]);

  const rawHours = now.getHours();
  const displayHours = use24Hour ? rawHours : rawHours % 12 || 12;
  const hoursStr = use24Hour
    ? String(displayHours).padStart(2, '0')
    : String(displayHours);
  const minsStr = String(now.getMinutes()).padStart(2, '0');
  const secondsStr = String(now.getSeconds()).padStart(2, '0');
  const ampm = use24Hour ? '' : rawHours >= 12 ? 'PM' : 'AM';

  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  let cycleLabel = '';
  if (isPreviewingHourEnd) {
    const secsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
    cycleLabel = secsLeft > 3000 ? 'Next hour started' : `${secsLeft}s to hour rotation`;
  } else if (syncMode === 'minute') {
    const remSec = Math.ceil(remainingMs / 1000);
    cycleLabel = `${String(remSec).padStart(2, '0')}s to next minute`;
  } else if (syncMode === 'hour') {
    const minsLeft = Math.floor(remainingMs / 60000);
    const secsLeft = Math.floor((remainingMs % 60000) / 1000);
    cycleLabel = `${minsLeft}m ${String(secsLeft).padStart(2, '0')}s to next hour`;
  } else if (syncMode === 'day') {
    const hrsLeft = Math.floor(remainingMs / 3600000);
    const minsLeft = Math.floor((remainingMs % 3600000) / 60000);
    cycleLabel = `${hrsLeft}h ${String(minsLeft).padStart(2, '0')}m left today`;
  } else {
    const totalSec = Math.ceil(remainingMs / 1000);
    const minsLeft = Math.floor(totalSec / 60);
    const secsLeft = totalSec % 60;
    cycleLabel = isCustomComplete
      ? 'Timer complete'
      : `${String(minsLeft).padStart(2, '0')}:${String(secsLeft).padStart(2, '0')} remaining`;
  }

  return {
    now,
    progress,
    remainingMs,
    totalMs,
    timeStr: `${hoursStr}:${minsStr}`,
    ampm,
    secondsStr,
    dateStr,
    cycleLabel,
    isCustomRunning,
    isCustomComplete,
    isPreviewingHourEnd,
    flipVersion,
    triggerFlip,
    triggerHourEndPreview,
    toggleCustomPlay,
    resetCustom,
  };
}
