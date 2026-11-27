import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Lock,
  Maximize2,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  X,
} from 'lucide-react';
import { AtelierControls } from './components/AtelierControls';
import { LockScreenView } from './components/LockScreenView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SandClockCanvas } from './components/SandClockCanvas';
import { SetupGuideModal } from './components/SetupGuideModal';
import { useDeviceTilt } from './hooks/useDeviceTilt';
import { useRealtimeClock } from './hooks/useRealtimeClock';
import { useWakeLock } from './hooks/useWakeLock';
import {
  MATERIAL_THEMES,
  SAND_MINERALS,
  resolveThemeWithSand,
  type ClockSettings,
  type SyncMode,
} from './types/clock';
import { soundEngine } from './utils/soundEngine';

const STORAGE_KEY = 'sable-victorian-clock-v2';

const DEFAULT_SETTINGS: ClockSettings = {
  syncMode: 'hour',
  customDurationSec: 300,
  themeId: 'victorian-brass',
  vesselStyle: 'framed',
  glassQuality: 'clear',
  grainSize: 'medium',
  sandColorId: 'desert-gold',
  use24Hour: false,
  oledBlack: true,
  autoFlip: true,
  soundEnabled: false,
  tiltEnabled: true,
  showSecondsDigital: true,
};

function loadSettings(): ClockSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ClockSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      themeId:
        parsed.themeId && parsed.themeId in MATERIAL_THEMES
          ? parsed.themeId
          : DEFAULT_SETTINGS.themeId,
      sandColorId:
        parsed.sandColorId && parsed.sandColorId in SAND_MINERALS
          ? parsed.sandColorId
          : DEFAULT_SETTINGS.sandColorId,
      grainSize:
        parsed.grainSize === 'fine' ||
        parsed.grainSize === 'medium' ||
        parsed.grainSize === 'coarse'
          ? parsed.grainSize
          : DEFAULT_SETTINGS.grainSize,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<ClockSettings>(loadSettings);
  const [isFullscreenLock, setIsFullscreenLock] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [showLockChromeHint, setShowLockChromeHint] = useState(true);
  const [showZenExitHint, setShowZenExitHint] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [desktopTiltPreview, setDesktopTiltPreview] = useState(0);

  const hintTimerRef = useRef<number | null>(null);
  const zenHintTimerRef = useRef<number | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);

  const baseTheme = MATERIAL_THEMES[settings.themeId];
  const theme = resolveThemeWithSand(baseTheme, settings.sandColorId);

  // Persist settings & sync html.dark + theme-color meta
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
    const root = document.documentElement;
    root.classList.toggle('dark', theme.isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        settings.oledBlack && theme.isDark ? theme.oledBg : theme.canvasBg
      );
    }
  }, [settings, theme]);

  const updateSettings = useCallback((patch: Partial<ClockSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const wakeLock = useWakeLock();
  const deviceTilt = useDeviceTilt(settings.tiltEnabled);
  const effectiveTilt = settings.tiltEnabled
    ? Math.abs(deviceTilt.tiltAngle) > 0.005
      ? deviceTilt.tiltAngle
      : desktopTiltPreview
    : 0;

  const handleCycleFlip = useCallback(
    (isAuto: boolean) => {
      if (!settings.soundEnabled) return;
      if (isAuto) {
        soundEngine.playCycleChime();
      } else {
        soundEngine.playSandFlip();
      }
    },
    [settings.soundEnabled]
  );

  const clock = useRealtimeClock({
    syncMode: settings.syncMode,
    customDurationSec: settings.customDurationSec,
    use24Hour: settings.use24Hour,
    autoFlip: settings.autoFlip,
    onCycleFlip: handleCycleFlip,
  });

  // Calibrated flow intensity (0.35..1.0) matching real-time countdown rate
  let flowIntensity = 0.65;
  if (clock.isPreviewingHourEnd) {
    flowIntensity = 1.0;
  } else if (settings.syncMode === 'minute') {
    flowIntensity = 0.92;
  } else if (settings.syncMode === 'hour') {
    flowIntensity = 0.62;
  } else if (settings.syncMode === 'day') {
    flowIntensity = 0.42;
  } else {
    const dur = Math.max(30, settings.customDurationSec);
    flowIntensity = Math.max(0.45, Math.min(0.98, 1.05 - Math.log10(dur / 30) * 0.35));
  }

  // Dynamic ambient falling sand audio scaled by live flow rate
  useEffect(() => {
    const isFlowing =
      settings.syncMode === 'custom'
        ? clock.isCustomRunning && !clock.isCustomComplete
        : clock.progress < 0.998;

    let baseFlowRate = 0.32;
    if (clock.isPreviewingHourEnd) {
      baseFlowRate = 0.95;
    } else if (settings.syncMode === 'minute') {
      baseFlowRate = 0.85;
    } else if (settings.syncMode === 'hour') {
      baseFlowRate = 0.34;
    } else if (settings.syncMode === 'day') {
      baseFlowRate = 0.16;
    } else {
      const dur = Math.max(30, settings.customDurationSec);
      baseFlowRate = Math.max(0.22, Math.min(0.92, 1.05 - Math.log10(dur / 30) * 0.42));
    }

    const endTaper = clock.progress > 0.94 ? Math.max(0.25, (1 - clock.progress) / 0.06) : 1;
    soundEngine.updateAmbientSandFlow(settings.soundEnabled, isFlowing, baseFlowRate * endTaper);
  }, [
    settings.soundEnabled,
    settings.syncMode,
    settings.customDurationSec,
    clock.isCustomRunning,
    clock.isCustomComplete,
    clock.isPreviewingHourEnd,
    clock.progress,
  ]);

  useEffect(() => {
    return () => {
      soundEngine.stopAmbient();
    };
  }, []);

  const resetHintTimer = useCallback(() => {
    setShowLockChromeHint(true);
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setShowLockChromeHint(false);
    }, 3200);
  }, []);

  const resetZenHintTimer = useCallback(() => {
    setShowZenExitHint(true);
    if (zenHintTimerRef.current) window.clearTimeout(zenHintTimerRef.current);
    zenHintTimerRef.current = window.setTimeout(() => {
      setShowZenExitHint(false);
    }, 2200);
  }, []);

  const enterLockMode = useCallback(async () => {
    setMobileSheetOpen(false);
    setSetupModalOpen(false);
    setIsZenMode(false);
    setIsFullscreenLock(true);
    resetHintTimer();

    if (wakeLock.isSupported && !wakeLock.isActive) {
      wakeLock.requestWakeLock();
    }
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Fullscreen may be blocked inside preview iframes; CSS fixed overlay still engages cleanly
      }
    }
  }, [resetHintTimer, wakeLock]);

  const exitLockMode = useCallback(async () => {
    setIsFullscreenLock(false);
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    if (document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore
      }
    }
  }, []);

  const enterZenMode = useCallback(async () => {
    setMobileSheetOpen(false);
    setSetupModalOpen(false);
    setIsFullscreenLock(false);
    setIsZenMode(true);
    resetZenHintTimer();

    if (wakeLock.isSupported && !wakeLock.isActive) {
      wakeLock.requestWakeLock();
    }
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Fullscreen may be blocked inside preview iframes; CSS fixed overlay still engages cleanly
      }
    }
  }, [resetZenHintTimer, wakeLock]);

  const exitZenMode = useCallback(async () => {
    setIsZenMode(false);
    if (zenHintTimerRef.current) window.clearTimeout(zenHintTimerRef.current);
    if (document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore
      }
    }
  }, []);

  const toggleZenMode = useCallback(() => {
    if (isZenMode) {
      exitZenMode();
    } else {
      enterZenMode();
    }
  }, [enterZenMode, exitZenMode, isZenMode]);

  // Sync if user presses Escape to exit native fullscreen or CSS Zen/Lock overlay
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        if (isFullscreenLock) setIsFullscreenLock(false);
        if (isZenMode) setIsZenMode(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isZenMode) exitZenMode();
        else if (isFullscreenLock) exitLockMode();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exitLockMode, exitZenMode, isFullscreenLock, isZenMode]);

  const cycleQuickSync = () => {
    const order: SyncMode[] = ['minute', 'hour', 'day', 'custom'];
    const next = order[(order.indexOf(settings.syncMode) + 1) % order.length];
    updateSettings({ syncMode: next });
  };

  const scrollToSection = () => {
    controlsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pageBg = theme.isDark ? '#0B0B0E' : '#F8F6F2';

  return (
    <div
      style={{ backgroundColor: pageBg }}
      className="min-h-[100dvh] text-stone-900 dark:text-stone-100 transition-colors duration-300"
    >
      <OfflineIndicator />

      {/* Zen Mode: Pure Distraction-Free Hourglass View */}
      {isZenMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zen Mode hourglass focus view"
          onClick={resetZenHintTimer}
          onPointerMove={resetZenHintTimer}
          style={{
            backgroundColor:
              settings.oledBlack && theme.isDark ? theme.oledBg : theme.canvasBg,
            color: theme.textPrimary,
          }}
          className="fixed inset-0 z-50 flex items-center justify-center select-none transition-colors duration-300"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              exitZenMode();
            }}
            style={{
              borderColor: theme.borderSubtle,
              color: theme.textMuted,
              backgroundColor:
                settings.oledBlack && theme.isDark
                  ? 'rgba(0,0,0,0.65)'
                  : theme.isDark
                  ? 'rgba(9,9,11,0.65)'
                  : 'rgba(244,241,236,0.75)',
            }}
            className={`fixed top-4 right-4 z-10 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium backdrop-blur-md transition-opacity duration-500 whitespace-nowrap hover:opacity-100 ${
              showZenExitHint ? 'opacity-90' : 'opacity-0 pointer-events-none'
            }`}
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>Exit Zen Mode</span>
          </button>

          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              clock.triggerFlip();
            }}
            className="w-full max-w-[460px] h-[82dvh] max-h-[720px] px-4 flex items-center justify-center"
          >
            <SandClockCanvas
              progress={clock.progress}
              isFlowing={
                settings.syncMode === 'custom'
                  ? clock.isCustomRunning && !clock.isCustomComplete
                  : true
              }
              theme={theme}
              vesselStyle={settings.vesselStyle}
              glassQuality={settings.glassQuality}
              grainSize={settings.grainSize}
              flowIntensity={flowIntensity}
              oledBlack={settings.oledBlack}
              tiltAngle={effectiveTilt}
              flipVersion={clock.flipVersion}
            />
          </div>
        </div>
      )}

      {/* Fullscreen Interactive Lock Mode Overlay */}
      {isFullscreenLock && (
        <div className="fixed inset-0 z-50">
          <LockScreenView
            theme={theme}
            vesselStyle={settings.vesselStyle}
            glassQuality={settings.glassQuality}
            grainSize={settings.grainSize}
            flowIntensity={flowIntensity}
            oledBlack={settings.oledBlack}
            syncMode={settings.syncMode}
            progress={clock.progress}
            timeStr={clock.timeStr}
            ampm={clock.ampm}
            secondsStr={clock.secondsStr}
            dateStr={clock.dateStr}
            cycleLabel={clock.cycleLabel}
            showSecondsDigital={settings.showSecondsDigital}
            tiltAngle={effectiveTilt}
            flipVersion={clock.flipVersion}
            isCustomRunning={clock.isCustomRunning}
            isCustomComplete={clock.isCustomComplete}
            isFullscreenLock={true}
            showLockChromeHint={showLockChromeHint}
            onFlip={clock.triggerFlip}
            onToggleCustomPlay={clock.toggleCustomPlay}
            onResetCustom={clock.resetCustom}
            onExitFullscreen={exitLockMode}
            onSurfaceTap={resetHintTimer}
          />
        </div>
      )}

      {/* Desktop Studio View (lg+) */}
      <div className="hidden lg:flex lg:flex-col min-h-[100dvh]">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="w-full border-b border-stone-200 dark:border-white/10">
          <div className="max-w-7xl mx-auto px-8 py-4 flex items-center justify-between gap-8">
            <a
              href="/"
              className="text-xl font-semibold font-display tracking-tight whitespace-nowrap shrink-0"
            >
              Sable
            </a>

            <nav
              aria-label="Primary"
              className="flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-400"
            >
              <a
                href="#lock-preview"
                className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Lock Screen
              </a>
              <button
                type="button"
                onClick={scrollToSection}
                className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Time Cycle
              </button>
              <button
                type="button"
                onClick={scrollToSection}
                className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Materials
              </button>
              <button
                type="button"
                onClick={() => setSetupModalOpen(true)}
                className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Phone Setup
              </button>
              <button
                type="button"
                onClick={toggleZenMode}
                aria-pressed={isZenMode}
                className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Zen Mode
              </button>
            </nav>

            <div className="shrink-0">
              <button
                type="button"
                onClick={enterLockMode}
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Enter Lock Mode</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main 2-Column Studio Grid */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-8 py-10 grid grid-cols-[minmax(360px,420px)_1fr] gap-14 items-start">
          {/* Left Focal Anchor: Mobile Lock Screen Frame */}
          <section
            id="lock-preview"
            aria-label="Mobile Lock Screen Preview"
            className="sticky top-8 flex flex-col items-center"
          >
            <div className="relative w-full max-w-[376px] aspect-[9/19] max-h-[780px] rounded-[46px] p-2.5 bg-zinc-800 dark:bg-zinc-900 shadow-2xl border border-black/20 dark:border-white/10">
              {/* Dynamic Island / Speaker Cutout */}
              <div
                aria-hidden="true"
                className="absolute top-5 left-1/2 -translate-x-1/2 z-20 w-24 h-6 rounded-full bg-black pointer-events-none"
              />
              <div className="w-full h-full rounded-[38px] overflow-hidden pt-5">
                <LockScreenView
                  theme={theme}
                  vesselStyle={settings.vesselStyle}
                  glassQuality={settings.glassQuality}
                  grainSize={settings.grainSize}
                  flowIntensity={flowIntensity}
                  oledBlack={settings.oledBlack}
                  syncMode={settings.syncMode}
                  progress={clock.progress}
                  timeStr={clock.timeStr}
                  ampm={clock.ampm}
                  secondsStr={clock.secondsStr}
                  dateStr={clock.dateStr}
                  cycleLabel={clock.cycleLabel}
                  showSecondsDigital={settings.showSecondsDigital}
                  tiltAngle={effectiveTilt}
                  flipVersion={clock.flipVersion}
                  isCustomRunning={clock.isCustomRunning}
                  isCustomComplete={clock.isCustomComplete}
                  isFullscreenLock={false}
                  onFlip={clock.triggerFlip}
                  onToggleCustomPlay={clock.toggleCustomPlay}
                  onResetCustom={clock.resetCustom}
                />
              </div>
            </div>

            <p className="mt-4 text-xs text-stone-500 dark:text-stone-400 text-center">
              Live system clock · Double-tap glass to flip ·{' '}
              {wakeLock.isActive ? 'Wake Lock active' : 'Ready for mobile'}
            </p>
          </section>

          {/* Right Column: Editorial Intro + Atelier Controls */}
          <section ref={controlsRef} className="pt-2 max-w-xl">
            <div className="pb-8 border-b border-stone-200 dark:border-white/10">
              <h1
                style={{ textWrap: 'balance' }}
                className="text-4xl font-semibold font-display tracking-tight leading-[1.12]"
              >
                Victorian Real-Time Sand Clock for Your Lock Screen
              </h1>
              <p className="mt-3 text-base text-stone-600 dark:text-stone-400 leading-relaxed">
                Turned brass balusters, mahogany plinths, and realistic mineral grain physics. Tracks each hour in real time, rotating 180° at the top of every hour to begin the next.
              </p>
            </div>

            <div className="pt-8">
              <AtelierControls
                settings={settings}
                theme={theme}
                wakeLockSupported={wakeLock.isSupported}
                wakeLockActive={wakeLock.isActive}
                tiltNeedsPermission={deviceTilt.needsPermission}
                desktopTiltPreview={desktopTiltPreview}
                onUpdateSettings={updateSettings}
                onToggleWakeLock={wakeLock.toggleWakeLock}
                onRequestTiltPermission={deviceTilt.requestTiltPermission}
                onDesktopTiltPreview={setDesktopTiltPreview}
                onOpenSetupGuide={() => setSetupModalOpen(true)}
                onEnterLockMode={enterLockMode}
                onTestHourRotation={clock.triggerHourEndPreview}
                isPreviewingHourEnd={clock.isPreviewingHourEnd}
                zenMode={isZenMode}
                onToggleZenMode={toggleZenMode}
              />
            </div>
          </section>
        </main>
      </div>

      {/* Mobile Touch-First Lock Screen Experience (< lg) */}
      <div className="lg:hidden relative w-full h-[100dvh] overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 pb-16">
          <LockScreenView
            theme={theme}
            vesselStyle={settings.vesselStyle}
            glassQuality={settings.glassQuality}
            grainSize={settings.grainSize}
            flowIntensity={flowIntensity}
            oledBlack={settings.oledBlack}
            syncMode={settings.syncMode}
            progress={clock.progress}
            timeStr={clock.timeStr}
            ampm={clock.ampm}
            secondsStr={clock.secondsStr}
            dateStr={clock.dateStr}
            cycleLabel={clock.cycleLabel}
            showSecondsDigital={settings.showSecondsDigital}
            tiltAngle={effectiveTilt}
            flipVersion={clock.flipVersion}
            isCustomRunning={clock.isCustomRunning}
            isCustomComplete={clock.isCustomComplete}
            isFullscreenLock={false}
            onFlip={clock.triggerFlip}
            onToggleCustomPlay={clock.toggleCustomPlay}
            onResetCustom={clock.resetCustom}
          />
        </div>

        {/* Fixed Thumb-Zone Action Bar (<= 15% mobile sticky cap) */}
        <nav
          aria-label="Mobile sand clock controls"
          style={{
            backgroundColor:
              settings.oledBlack && theme.isDark
                ? 'rgba(0,0,0,0.88)'
                : theme.isDark
                ? 'rgba(9,9,11,0.88)'
                : 'rgba(244,241,236,0.9)',
            borderColor: theme.borderSubtle,
            color: theme.textPrimary,
          }}
          className="fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-5 items-center h-14 px-1.5">
            <button
              type="button"
              onClick={clock.triggerFlip}
              className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-xl active:scale-95 transition-transform"
            >
              <RotateCw className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">Flip</span>
            </button>

            <button
              type="button"
              onClick={cycleQuickSync}
              className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-xl active:scale-95 transition-transform"
            >
              <Clock className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight capitalize">
                {settings.syncMode === 'day' ? '24h' : settings.syncMode}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleZenMode}
              aria-pressed={isZenMode}
              className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-xl active:scale-95 transition-transform"
            >
              <Maximize2 className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">Zen</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-xl active:scale-95 transition-transform"
            >
              <SlidersHorizontal className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">Customize</span>
            </button>

            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              style={{ color: theme.accent }}
              className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-xl active:scale-95 transition-transform"
            >
              <Smartphone className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">Add Phone</span>
            </button>
          </div>
        </nav>

        {/* Mobile Bottom Sheet Drawer for Atelier Controls */}
        {mobileSheetOpen && (
          <div
            className="fixed inset-0 z-40 flex items-end bg-black/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Customize sand clock"
            onClick={() => setMobileSheetOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white dark:bg-zinc-950 text-stone-900 dark:text-stone-100 border-t border-stone-200 dark:border-white/10 p-5 pb-safe shadow-2xl"
            >
              <div className="w-10 h-1.5 bg-stone-300 dark:bg-zinc-700 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-white/10">
                <h2 className="text-lg font-semibold font-display">Customize Sand Clock</h2>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
                  aria-label="Close customization sheet"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="pt-5">
                <AtelierControls
                  settings={settings}
                  theme={theme}
                  wakeLockSupported={wakeLock.isSupported}
                  wakeLockActive={wakeLock.isActive}
                  tiltNeedsPermission={deviceTilt.needsPermission}
                  desktopTiltPreview={desktopTiltPreview}
                  onUpdateSettings={updateSettings}
                  onToggleWakeLock={wakeLock.toggleWakeLock}
                  onRequestTiltPermission={deviceTilt.requestTiltPermission}
                  onDesktopTiltPreview={setDesktopTiltPreview}
                  onOpenSetupGuide={() => {
                    setMobileSheetOpen(false);
                    setSetupModalOpen(true);
                  }}
                  onEnterLockMode={enterLockMode}
                  onTestHourRotation={() => {
                    setMobileSheetOpen(false);
                    clock.triggerHourEndPreview();
                  }}
                  isPreviewingHourEnd={clock.isPreviewingHourEnd}
                  zenMode={isZenMode}
                  onToggleZenMode={toggleZenMode}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <SetupGuideModal
        isOpen={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        theme={theme}
        vesselStyle={settings.vesselStyle}
        glassQuality={settings.glassQuality}
        grainSize={settings.grainSize}
        oledBlack={settings.oledBlack}
        progress={clock.progress}
        timeStr={clock.timeStr}
        dateStr={clock.dateStr}
      />
    </div>
  );
}
