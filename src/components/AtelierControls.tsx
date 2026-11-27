import React, { useRef, useState } from 'react';
import {
  Check,
  Compass,
  Download,
  Lock,
  Smartphone,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MATERIAL_THEMES,
  SAND_MINERALS,
  type ClockSettings,
  type GlassQuality,
  type GrainSize,
  type MaterialTheme,
  type MaterialThemeId,
  type SandColorId,
  type SyncMode,
  type VesselStyle,
} from '../types/clock';
import { PWAInstallButton } from './PWAInstallButton';

interface AtelierControlsProps {
  settings: ClockSettings;
  theme: MaterialTheme;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  tiltNeedsPermission: boolean;
  desktopTiltPreview: number;
  onUpdateSettings: (patch: Partial<ClockSettings>) => void;
  onToggleWakeLock: () => void;
  onRequestTiltPermission: () => void;
  onDesktopTiltPreview: (rad: number) => void;
  onOpenSetupGuide: () => void;
  onEnterLockMode: () => void;
  onTestHourRotation: () => void;
  isPreviewingHourEnd: boolean;
  zenMode: boolean;
  onToggleZenMode: () => void;
}

const CUSTOM_PRESETS = [
  { label: '1m', sec: 60 },
  { label: '3m', sec: 180 },
  { label: '5m', sec: 300 },
  { label: '15m', sec: 900 },
  { label: '25m', sec: 1500 },
];

function sanitizeImportedSettings(raw: unknown): Partial<ClockSettings> | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate =
    'settings' in raw && raw.settings && typeof raw.settings === 'object'
      ? (raw.settings as Record<string, unknown>)
      : (raw as Record<string, unknown>);

  const patch: Partial<ClockSettings> = {};

  if (
    candidate.syncMode === 'minute' ||
    candidate.syncMode === 'hour' ||
    candidate.syncMode === 'day' ||
    candidate.syncMode === 'custom'
  ) {
    patch.syncMode = candidate.syncMode;
  }
  if (
    typeof candidate.customDurationSec === 'number' &&
    Number.isFinite(candidate.customDurationSec)
  ) {
    patch.customDurationSec = Math.max(
      60,
      Math.min(10800, Math.round(candidate.customDurationSec))
    );
  }
  if (
    typeof candidate.themeId === 'string' &&
    candidate.themeId in MATERIAL_THEMES
  ) {
    patch.themeId = candidate.themeId as MaterialThemeId;
  }
  if (candidate.vesselStyle === 'framed' || candidate.vesselStyle === 'floating') {
    patch.vesselStyle = candidate.vesselStyle;
  }
  if (
    candidate.glassQuality === 'clear' ||
    candidate.glassQuality === 'frosted' ||
    candidate.glassQuality === 'antique'
  ) {
    patch.glassQuality = candidate.glassQuality;
  }
  if (
    candidate.grainSize === 'fine' ||
    candidate.grainSize === 'medium' ||
    candidate.grainSize === 'coarse'
  ) {
    patch.grainSize = candidate.grainSize;
  }
  if (
    typeof candidate.sandColorId === 'string' &&
    candidate.sandColorId in SAND_MINERALS
  ) {
    patch.sandColorId = candidate.sandColorId as SandColorId;
  }
  if (typeof candidate.use24Hour === 'boolean') patch.use24Hour = candidate.use24Hour;
  if (typeof candidate.oledBlack === 'boolean') patch.oledBlack = candidate.oledBlack;
  if (typeof candidate.autoFlip === 'boolean') patch.autoFlip = candidate.autoFlip;
  if (typeof candidate.soundEnabled === 'boolean') patch.soundEnabled = candidate.soundEnabled;
  if (typeof candidate.tiltEnabled === 'boolean') patch.tiltEnabled = candidate.tiltEnabled;
  if (typeof candidate.showSecondsDigital === 'boolean') {
    patch.showSecondsDigital = candidate.showSecondsDigital;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

export const AtelierControls: React.FC<AtelierControlsProps> = ({
  settings,
  theme,
  wakeLockSupported,
  wakeLockActive,
  tiltNeedsPermission,
  desktopTiltPreview,
  onUpdateSettings,
  onToggleWakeLock,
  onRequestTiltPermission,
  onDesktopTiltPreview,
  onOpenSetupGuide,
  onEnterLockMode,
  onTestHourRotation,
  isPreviewingHourEnd,
  zenMode,
  onToggleZenMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleExportSettings = () => {
    try {
      const json = JSON.stringify(settings, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sable-clock-settings-${settings.themeId}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setSettingsFeedback({
        type: 'success',
        text: 'Configuration exported to JSON file.',
      });
    } catch {
      setSettingsFeedback({
        type: 'error',
        text: 'Could not export configuration file.',
      });
    }
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const sanitized = sanitizeImportedSettings(parsed);
      if (!sanitized) {
        setSettingsFeedback({
          type: 'error',
          text: 'Unrecognized file format. Choose a valid Sable JSON backup.',
        });
        return;
      }
      onUpdateSettings(sanitized);
      setSettingsFeedback({
        type: 'success',
        text: `Restored configuration from ${file.name}.`,
      });
    } catch {
      setSettingsFeedback({
        type: 'error',
        text: 'Invalid JSON file. Could not restore settings.',
      });
    }
  };
  const syncModes: { id: SyncMode; label: string; desc: string }[] = [
    { id: 'hour', label: '1 Hour', desc: 'Rotates automatically at each hour' },
    { id: 'minute', label: '1 Min', desc: 'Synced to real clock seconds' },
    { id: 'day', label: '24h Day', desc: 'Midnight to midnight cycle' },
    { id: 'custom', label: 'Timer', desc: 'Interactive countdown hourglass' },
  ];

  const vesselStyles: { id: VesselStyle; label: string }[] = [
    { id: 'framed', label: 'Victorian Baluster' },
    { id: 'floating', label: 'Minimal Glass' },
  ];

  const glassQualities: { id: GlassQuality; label: string }[] = [
    { id: 'clear', label: 'Clear' },
    { id: 'frosted', label: 'Frosted' },
    { id: 'antique', label: 'Antique' },
  ];

  const grainSizes: { id: GrainSize; label: string; desc: string }[] = [
    { id: 'fine', label: 'Fine', desc: 'Fine powder' },
    { id: 'medium', label: 'Medium', desc: 'Natural silica' },
    { id: 'coarse', label: 'Coarse', desc: 'Coarse sand' },
  ];

  const SwitchRow: React.FC<{
    label: string;
    hint?: string;
    checked: boolean;
    onChange: () => void;
    disabled?: boolean;
  }> = ({ label, hint, checked, onChange, disabled }) => (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {hint && (
          <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{hint}</div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        style={checked ? { backgroundColor: theme.accent } : undefined}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40 ${
          checked ? '' : 'bg-stone-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="flex flex-col divide-y divide-stone-200 dark:divide-white/10">
      {/* 01. Sync Mode */}
      <section className="pb-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold font-display tracking-tight">
            01. Time Synchronization
          </h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {syncModes.find((m) => m.id === settings.syncMode)?.desc}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-stone-200/70 dark:bg-zinc-900">
          {syncModes.map((mode) => {
            const active = settings.syncMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onUpdateSettings({ syncMode: mode.id })}
                className={`min-h-[44px] px-2 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {settings.syncMode !== 'custom' && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Turns 180° at the end of every {settings.syncMode === 'minute' ? 'minute' : settings.syncMode === 'day' ? 'day' : 'hour'}
            </span>
            <button
              type="button"
              onClick={onTestHourRotation}
              disabled={isPreviewingHourEnd}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border border-stone-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isPreviewingHourEnd ? 'Rotating...' : 'Preview End-of-Hour Flip'}
            </button>
          </div>
        )}

        {settings.syncMode === 'custom' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {CUSTOM_PRESETS.map((preset) => {
                const active = settings.customDurationSec === preset.sec;
                return (
                  <button
                    key={preset.sec}
                    type="button"
                    onClick={() => onUpdateSettings({ customDurationSec: preset.sec })}
                    style={
                      active
                        ? { backgroundColor: theme.accent, color: theme.accentContrast }
                        : undefined
                    }
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-mono-tabular font-medium transition-colors whitespace-nowrap ${
                      active
                        ? ''
                        : 'bg-stone-200/70 dark:bg-zinc-900 text-stone-700 dark:text-stone-300 hover:bg-stone-300/70 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              <div className="flex items-center gap-1.5 ml-auto">
                <label htmlFor="custom-mins-input" className="text-xs text-stone-500 dark:text-stone-400">
                  Min:
                </label>
                <input
                  id="custom-mins-input"
                  type="number"
                  min={1}
                  max={180}
                  value={Math.max(1, Math.round(settings.customDurationSec / 60))}
                  onChange={(e) => {
                    const mins = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                    onUpdateSettings({ customDurationSec: mins * 60 });
                  }}
                  className="w-16 min-h-[40px] px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-900 border border-stone-300 dark:border-white/10 text-xs font-mono-tabular text-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 02. Material & Glass Finish */}
      <section className="py-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold font-display tracking-tight">
            02. Sand &amp; Vessel Material
          </h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {theme.name}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {(Object.keys(MATERIAL_THEMES) as MaterialThemeId[]).map((id) => {
            const item = MATERIAL_THEMES[id];
            const active = settings.themeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateSettings({ themeId: id })}
                className={`flex items-center gap-3 min-h-[52px] p-3 rounded-xl text-left border transition-all ${
                  active
                    ? 'border-stone-900 dark:border-white/40 bg-stone-100 dark:bg-zinc-900'
                    : 'border-stone-200 dark:border-white/10 hover:border-stone-400 dark:hover:border-white/25'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                  style={{
                    background: `linear-gradient(135deg, ${item.canvasBg} 48%, ${item.sandPrimary} 52%)`,
                  }}
                />
                <span className="min-w-0">
                  <span className="block text-xs font-medium truncate">{item.name}</span>
                  <span className="block text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {item.isDark ? 'Dark surface' : 'Daylight stone'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Vessel Frame</span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-zinc-900">
            {vesselStyles.map((vs) => {
              const active = settings.vesselStyle === vs.id;
              return (
                <button
                  key={vs.id}
                  type="button"
                  onClick={() => onUpdateSettings({ vesselStyle: vs.id })}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {vs.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Glass Quality</span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-zinc-900">
            {glassQualities.map((gq) => {
              const active = settings.glassQuality === gq.id;
              return (
                <button
                  key={gq.id}
                  type="button"
                  onClick={() => onUpdateSettings({ glassQuality: gq.id })}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {gq.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="block text-sm font-medium">Grain Size</span>
            <span className="block text-xs text-stone-500 dark:text-stone-400">
              {grainSizes.find((g) => g.id === settings.grainSize)?.desc ?? 'Natural silica'}
            </span>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-zinc-900 shrink-0">
            {grainSizes.map((gs) => {
              const active = settings.grainSize === gs.id;
              return (
                <button
                  key={gs.id}
                  type="button"
                  onClick={() => onUpdateSettings({ grainSize: gs.id })}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {gs.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-stone-200/70 dark:border-white/5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium">Sand Color</span>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {SAND_MINERALS[settings.sandColorId]?.name ?? 'Desert Gold'}
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(Object.keys(SAND_MINERALS) as SandColorId[]).map((id) => {
              const mineral = SAND_MINERALS[id];
              const active = settings.sandColorId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ sandColorId: id })}
                  className={`inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-stone-900 dark:border-white/45 bg-stone-100 dark:bg-zinc-900 text-stone-900 dark:text-white shadow-sm'
                      : 'border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-400 hover:border-stone-400 dark:hover:border-white/25'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-black/20 dark:border-white/20"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${mineral.sandHighlight}, ${mineral.sandPrimary} 60%, ${mineral.sandSecondary})`,
                    }}
                  />
                  <span>{mineral.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 03. Lock Screen & Physics */}
      <section className="py-6 space-y-1">
        <h2 className="text-base font-semibold font-display tracking-tight mb-2">
          03. Lock Screen &amp; Physics
        </h2>

        <SwitchRow
          label="Zen Mode"
          hint="Hides all clocks and UI elements except the hourglass"
          checked={zenMode}
          onChange={onToggleZenMode}
        />

        <SwitchRow
          label="Keep Screen Awake"
          hint={
            wakeLockSupported
              ? wakeLockActive
                ? 'Active · Screen will stay lit'
                : 'Prevents auto-dim on desk or stand'
              : 'Screen Wake Lock unavailable in this iframe'
          }
          checked={wakeLockActive}
          onChange={onToggleWakeLock}
          disabled={!wakeLockSupported}
        />

        <SwitchRow
          label="OLED True Black"
          hint="Zero-pixel black canvas for dark themes"
          checked={settings.oledBlack}
          onChange={() => onUpdateSettings({ oledBlack: !settings.oledBlack })}
          disabled={!theme.isDark}
        />

        <SwitchRow
          label="Auto-Flip on Cycle End"
          hint="Turns hourglass 180° at each minute or hour rollover"
          checked={settings.autoFlip}
          onChange={() => onUpdateSettings({ autoFlip: !settings.autoFlip })}
        />

        <SwitchRow
          label="24-Hour Clock"
          checked={settings.use24Hour}
          onChange={() => onUpdateSettings({ use24Hour: !settings.use24Hour })}
        />

        <SwitchRow
          label="Show Digital Seconds"
          checked={settings.showSecondsDigital}
          onChange={() =>
            onUpdateSettings({ showSecondsDigital: !settings.showSecondsDigital })
          }
        />

        <div className="flex items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-2.5">
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-stone-500 dark:text-stone-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-stone-500 dark:text-stone-400" />
            )}
            <div>
              <div className="text-sm font-medium">Sand &amp; Chime Audio</div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                Ambient falling sand scaled by flow rate, plus flip chime
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            style={settings.soundEnabled ? { backgroundColor: theme.accent } : undefined}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              settings.soundEnabled ? '' : 'bg-stone-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Tilt Gravity Control */}
        <div className="pt-2 space-y-2">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Compass className="w-4 h-4 text-stone-500 dark:text-stone-400" />
              <div>
                <div className="text-sm font-medium">Gravity Tilt Response</div>
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Sand stream and cone slant with phone tilt
                </div>
              </div>
            </div>
            {tiltNeedsPermission ? (
              <button
                type="button"
                onClick={onRequestTiltPermission}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border border-stone-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
              >
                Allow Motion
              </button>
            ) : (
              <button
                type="button"
                role="switch"
                aria-checked={settings.tiltEnabled}
                onClick={() => onUpdateSettings({ tiltEnabled: !settings.tiltEnabled })}
                style={settings.tiltEnabled ? { backgroundColor: theme.accent } : undefined}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                  settings.tiltEnabled ? '' : 'bg-stone-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    settings.tiltEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            )}
          </div>

          {settings.tiltEnabled && (
            <div className="hidden lg:flex items-center gap-3 pt-1">
              <span className="text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap">
                Test Tilt
              </span>
              <input
                type="range"
                min={-0.38}
                max={0.38}
                step={0.01}
                value={desktopTiltPreview}
                onChange={(e) => onDesktopTiltPreview(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
                aria-label="Preview hourglass gravity tilt"
              />
              {desktopTiltPreview !== 0 && (
                <button
                  type="button"
                  onClick={() => onDesktopTiltPreview(0)}
                  className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white whitespace-nowrap"
                >
                  Level
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 04. Mobile Lock Screen Actions */}
      <section className="py-6 space-y-3">
        <h2 className="text-base font-semibold font-display tracking-tight">
          04. Add to Mobile Lock Screen
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
          Launch edge-to-edge Lock Mode on your phone, export an 8-second live video wallpaper, or install Sable to your home screen.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onEnterLockMode}
            style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>Enter Lock Mode</span>
          </button>

          <button
            type="button"
            onClick={onOpenSetupGuide}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border border-stone-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Export &amp; Phone Guide</span>
          </button>

          <PWAInstallButton accentColor={theme.accent} accentContrast={theme.accentContrast} />
        </div>

        <div className="hidden sm:flex items-center gap-4 pt-2 text-xs text-stone-500 dark:text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5" />
            <span>Double-tap glass to flip</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" />
            <span>1080×1920 PNG &amp; Video export</span>
          </span>
        </div>
      </section>

      {/* 05. Export / Import Settings */}
      <section className="pt-6 space-y-3">
        <h2 className="text-base font-semibold font-display tracking-tight">
          05. Backup &amp; Restore Settings
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
          Save your current material, sand, glass, and timer configuration to a JSON file or restore from a local backup.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFileChange}
          className="hidden"
          aria-label="Import clock settings JSON file"
        />

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportSettings}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border border-stone-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Export Settings</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border border-stone-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>Import Settings</span>
          </button>
        </div>

        {settingsFeedback && (
          <p
            role="status"
            className={`flex items-center gap-1.5 text-xs ${
              settingsFeedback.type === 'success'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {settingsFeedback.type === 'success' && (
              <Check className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{settingsFeedback.text}</span>
          </p>
        )}
      </section>
    </div>
  );
};
