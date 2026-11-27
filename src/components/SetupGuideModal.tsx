import React, { useState } from 'react';
import { Check, Download, Film, Image as ImageIcon, Smartphone, X } from 'lucide-react';
import type {
  GlassQuality,
  GrainSize,
  MaterialTheme,
  VesselStyle,
} from '../types/clock';
import { exportLockScreenPNG, recordLockScreenVideo } from '../utils/wallpaperExporter';
import { PWAInstallButton } from './PWAInstallButton';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: MaterialTheme;
  vesselStyle: VesselStyle;
  glassQuality: GlassQuality;
  grainSize?: GrainSize;
  oledBlack: boolean;
  progress: number;
  timeStr: string;
  dateStr: string;
}

export const SetupGuideModal: React.FC<SetupGuideModalProps> = ({
  isOpen,
  onClose,
  theme,
  vesselStyle,
  glassQuality,
  grainSize = 'medium',
  oledBlack,
  progress,
  timeStr,
  dateStr,
}) => {
  const [includeClockText, setIncludeClockText] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordPct, setRecordPct] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [platformTab, setPlatformTab] = useState<'ios' | 'android'>('ios');

  if (!isOpen) return null;

  const handleDownloadPng = async () => {
    setIsExportingPng(true);
    setFeedback(null);
    try {
      await exportLockScreenPNG({
        theme,
        vesselStyle,
        glassQuality,
        grainSize,
        oledBlack,
        progress,
        includeClockText,
        timeStr,
        dateStr,
      });
      setFeedback('Saved 1080×1920 lock screen PNG wallpaper.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not export image.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleRecordVideo = async () => {
    setIsRecording(true);
    setRecordPct(0);
    setFeedback(null);
    try {
      const res = await recordLockScreenVideo({
        theme,
        vesselStyle,
        glassQuality,
        grainSize,
        oledBlack,
        progress,
        includeClockText,
        timeStr,
        dateStr,
        durationSeconds: 8,
        onProgress: setRecordPct,
      });
      setFeedback(`Saved live sand clock video (${res.filename}).`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Video recording unavailable.');
    } finally {
      setIsRecording(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
    >
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-zinc-950 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-white/10 shadow-2xl p-6">
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-zinc-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="setup-guide-title" className="text-xl font-semibold font-display tracking-tight">
              Use on Your Mobile Lock Screen
            </h2>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Export a native lock screen wallpaper loop or install Sable as a full-screen StandBy display.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            aria-label="Close mobile lock screen guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Export Section */}
        <div className="mt-6 pt-5 border-t border-stone-200 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold">01. Export Lock Screen Media</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Framed in the lower 68% so your phone&apos;s native OS clock sits cleanly above the glass.
              </p>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
            <span className="text-sm text-stone-700 dark:text-stone-300">
              Include Sable digital clock overlay in export
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={includeClockText}
              onClick={() => setIncludeClockText((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                includeClockText ? 'bg-amber-500' : 'bg-stone-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  includeClockText ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleRecordVideo}
              disabled={isRecording}
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>{isRecording ? `Recording ${recordPct}%` : 'Record 8s Live Video'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={isExportingPng}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium border border-stone-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>{isExportingPng ? 'Rendering...' : 'Save 1080p Wallpaper'}</span>
            </button>
          </div>

          {feedback && (
            <p className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </p>
          )}
        </div>

        {/* Live Interactive Setup Section */}
        <div className="mt-6 pt-5 border-t border-stone-200 dark:border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">02. Real-Time Phone Setup</h3>
            <PWAInstallButton accentColor={theme.accent} accentContrast={theme.accentContrast} />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900 w-fit">
            <button
              type="button"
              onClick={() => setPlatformTab('ios')}
              className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                platformTab === 'ios'
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              iPhone / iOS
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab('android')}
              className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                platformTab === 'android'
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              Android
            </button>
          </div>

          {platformTab === 'ios' ? (
            <ol className="space-y-2.5 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-stone-400 pt-0.5">01.</span>
                <span>
                  <strong className="font-medium text-stone-900 dark:text-white">Always-On Real-Time Clock:</strong> Open this URL in Safari, tap Share → <em>Add to Home Screen</em>, then open Sable and tap <em>Enter Lock Mode</em> with <em>Keep Awake</em> enabled.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-stone-400 pt-0.5">02.</span>
                <span>
                  <strong className="font-medium text-stone-900 dark:text-white">Native Lock Screen Motion:</strong> Record the 8s live video above (with clock overlay off), convert it to a Live Photo in Photos/intoLive, and set it as your iOS Lock Screen wallpaper.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-stone-400 pt-0.5">03.</span>
                <span>
                  <strong className="font-medium text-stone-900 dark:text-white">Lock Screen Quick Launch:</strong> Add an iOS Lock Screen widget using <em>Shortcuts → Open URL</em> pointing to Sable so one tap from your lock screen opens the live sand clock.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-stone-400 pt-0.5">01.</span>
                <span>
                  <strong className="font-medium text-stone-900 dark:text-white">Video Lock Screen Wallpaper:</strong> Tap <em>Record 8s Live Video</em> above (turn off Sable&apos;s clock overlay), then open your Gallery → Set as Wallpaper → Lock Screen (native on Samsung, Xiaomi, OnePlus).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-stone-400 pt-0.5">02.</span>
                <span>
                  <strong className="font-medium text-stone-900 dark:text-white">Live Real-Time Desk / Dock Lock Clock:</strong> Install Sable via Chrome&apos;s <em>Install App</em> button and enable <em>Keep Awake</em> + <em>Lock Mode</em> for continuous real-time sand flow.
                </span>
              </li>
            </ol>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-stone-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Works offline once installed</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
