import React from 'react';
import { Pause, Play, RotateCw, RotateCcw } from 'lucide-react';
import { SandClockCanvas } from './SandClockCanvas';
import type {
  GlassQuality,
  GrainSize,
  MaterialTheme,
  SyncMode,
  VesselStyle,
} from '../types/clock';

interface LockScreenViewProps {
  theme: MaterialTheme;
  vesselStyle: VesselStyle;
  glassQuality: GlassQuality;
  grainSize?: GrainSize;
  flowIntensity?: number;
  oledBlack: boolean;
  syncMode: SyncMode;
  progress: number;
  timeStr: string;
  ampm: string;
  secondsStr: string;
  dateStr: string;
  cycleLabel: string;
  showSecondsDigital: boolean;
  tiltAngle: number;
  flipVersion: number;
  isCustomRunning: boolean;
  isCustomComplete: boolean;
  isFullscreenLock: boolean;
  showLockChromeHint?: boolean;
  onFlip: () => void;
  onToggleCustomPlay: () => void;
  onResetCustom: () => void;
  onExitFullscreen?: () => void;
  onSurfaceTap?: () => void;
}

export const LockScreenView: React.FC<LockScreenViewProps> = ({
  theme,
  vesselStyle,
  glassQuality,
  grainSize = 'medium',
  flowIntensity = 0.75,
  oledBlack,
  syncMode,
  progress,
  timeStr,
  ampm,
  secondsStr,
  dateStr,
  cycleLabel,
  showSecondsDigital,
  tiltAngle,
  flipVersion,
  isCustomRunning,
  isCustomComplete,
  isFullscreenLock,
  showLockChromeHint = false,
  onFlip,
  onToggleCustomPlay,
  onResetCustom,
  onExitFullscreen,
  onSurfaceTap,
}) => {
  const bg = oledBlack && theme.isDark ? theme.oledBg : theme.canvasBg;
  const isFlowing = syncMode === 'custom' ? isCustomRunning && !isCustomComplete : true;
  const modeDisplayName =
    syncMode === 'minute'
      ? 'Minute Cycle'
      : syncMode === 'hour'
      ? 'Hour Cycle'
      : syncMode === 'day'
      ? '24h Cycle'
      : 'Custom Timer';

  return (
    <div
      onClick={onSurfaceTap}
      style={{ backgroundColor: bg, color: theme.textPrimary }}
      className={`relative flex flex-col items-center justify-between w-full h-full select-none transition-colors duration-300 ${
        isFullscreenLock ? 'pt-safe pb-safe px-6' : 'py-5 px-5'
      }`}
    >
      {/* Top Lock Screen Clock Zone */}
      <div className="w-full flex flex-col items-center text-center pt-2 sm:pt-3 shrink-0">
        <div
          style={{ color: theme.textMuted }}
          className="flex items-center gap-2 text-xs sm:text-sm font-medium tracking-wide"
        >
          <span>{dateStr}</span>
          <span aria-hidden="true">·</span>
          <span>{modeDisplayName}</span>
        </div>

        <div className="mt-1 flex items-baseline justify-center gap-1.5">
          <time
            dateTime={timeStr}
            className="font-display-numerals font-medium tracking-tight leading-none text-[4.5rem] sm:text-[5rem]"
          >
            {timeStr}
          </time>
          {(showSecondsDigital || ampm) && (
            <div
              style={{ color: theme.textMuted }}
              className="flex flex-col items-start text-left leading-tight mb-1.5"
            >
              {showSecondsDigital && (
                <span className="font-mono-tabular text-base sm:text-lg font-medium">
                  {secondsStr}
                </span>
              )}
              {ampm && (
                <span className="text-[11px] font-medium tracking-wider">{ampm}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dominant Center Hourglass Canvas */}
      <div
        className="relative w-full flex-1 min-h-[240px] max-h-[460px] flex items-center justify-center my-1"
        onDoubleClick={(e) => {
          e.stopPropagation();
          onFlip();
        }}
      >
        <SandClockCanvas
          progress={progress}
          isFlowing={isFlowing}
          theme={theme}
          vesselStyle={vesselStyle}
          glassQuality={glassQuality}
          grainSize={grainSize}
          flowIntensity={flowIntensity}
          oledBlack={oledBlack}
          tiltAngle={tiltAngle}
          flipVersion={flipVersion}
        />
      </div>

      {/* Bottom Readout & Tactile Actions */}
      <div
        className="w-full flex flex-col items-center gap-3 pb-1 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Unboxed tabular progress & remaining time readout */}
        <div className="flex flex-col items-center gap-1.5 w-full max-w-[220px]">
          <div
            style={{ color: theme.textMuted }}
            className="flex items-center justify-center gap-2 text-xs font-mono-tabular"
          >
            <span>{cycleLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{Math.round((1 - progress) * 100)}%</span>
          </div>
          <div
            style={{ backgroundColor: theme.borderSubtle }}
            className="w-full h-[2px] rounded-full overflow-hidden"
          >
            <div
              style={{
                backgroundColor: theme.accent,
                transform: `scaleX(${Math.max(0.02, 1 - progress)})`,
                transformOrigin: 'left center',
              }}
              className="w-full h-full transition-transform duration-150 ease-linear"
            />
          </div>
        </div>

        {/* Minimal Lock-Screen Interactive Controls */}
        {(!isFullscreenLock || showLockChromeHint) && (
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onFlip}
              style={{
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium backdrop-blur-md transition-transform active:scale-95 hover:bg-white/5 whitespace-nowrap shrink-0"
              aria-label="Flip hourglass"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Flip</span>
            </button>

            {syncMode === 'custom' && (
              <>
                <button
                  type="button"
                  onClick={onToggleCustomPlay}
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.accentContrast,
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium transition-transform active:scale-95 whitespace-nowrap shrink-0"
                  aria-label={isCustomRunning ? 'Pause timer' : 'Start timer'}
                >
                  {isCustomRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>{isCustomComplete ? 'Restart' : 'Resume'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onResetCustom}
                  style={{
                    borderColor: theme.borderSubtle,
                    color: theme.textMuted,
                  }}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border transition-colors hover:bg-white/5"
                  aria-label="Reset custom timer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {isFullscreenLock && onExitFullscreen && (
              <button
                type="button"
                onClick={onExitFullscreen}
                style={{
                  borderColor: theme.borderSubtle,
                  color: theme.textMuted,
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium transition-colors hover:bg-white/5 whitespace-nowrap shrink-0"
              >
                Exit Lock Mode
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
