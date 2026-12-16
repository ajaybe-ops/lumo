import { useEffect, useState } from 'react';
import { formatDuration } from '@shared/format';
import type { DeepPartial, DetectorId, Settings, TimerMode } from '@shared/types';
import { AwakeReasons } from './components/AwakeReasons';
import { CommandPalette } from './components/CommandPalette';
import { Icon, type IconName } from './components/Icon';
import { KeepAwakeToggle } from './components/KeepAwakeToggle';
import { TimerPicker } from './components/TimerPicker';
import { TitleBar } from './components/TitleBar';
import { Toasts } from './components/Toasts';
import { Button, IconButton } from './components/ui';
import { api } from './lib/api';
import { cn } from './lib/cn';
import { useCountdown, useLumomamto, useTheme, useToasts } from './lib/useLumomamto';

export default function App(): JSX.Element {
  const { status, settings, loading, error, clearError, updateSettings } = useLumomamto();
  const { toasts, dismiss } = useToasts();
  const [paletteOpen, setPaletteOpen] = useState(false);
  useTheme(settings);
  const remaining = useCountdown(status);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading && (!status || !settings)) {
    return (
      <div className="app-shell flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="aurora-fill flex h-12 w-12 animate-breathe items-center justify-center rounded-xl2 text-onaurora">
            <Icon name="moon" className="h-6 w-6" />
          </span>
          <p className="text-xs text-muted">Waking Lumomamto…</p>
        </div>
      </div>
    );
  }

  if (!status || !settings) {
    return (
      <div className="app-shell flex h-screen flex-col items-center justify-center gap-3 px-8 text-center">
        <Icon name="alert" className="h-6 w-6 text-warn" />
        <p className="text-sm font-medium">Lumomamto could not reach its main process.</p>
        <p className="text-xs text-muted">{error ?? 'Unknown error.'}</p>
        <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>
          Reload window
        </Button>
      </div>
    );
  }

  const engaged = status.manual.enabled || status.presentation;
  const awake = status.awake;
  const forced = status.decision.forcedRelease;
  const reasons = status.decision.reasons;

  const run = (promise: Promise<unknown>): void => {
    void promise.catch(() => undefined);
  };

  const toggleDetector = (key: 'meeting' | 'download' | 'process', enabled: boolean): void => {
    const patch: DeepPartial<Settings> =
      key === 'meeting'
        ? { meeting: { enabled } }
        : key === 'download'
          ? { download: { enabled } }
          : { process: { enabled } };
    run(updateSettings(patch));
  };

  const supporting = forced
    ? forced.detail
    : awake
      ? reasons.length > 0
        ? null
        : 'Holding the display lock for you.'
      : settings.meeting.enabled || settings.download.enabled || settings.process.enabled
        ? 'Watching for meetings, downloads and long jobs.'
        : 'Turn Lumomamto on whenever the screen must stay awake.';

  return (
    <div className="app-shell flex h-screen flex-col text-ink">
      <TitleBar
        platform={status.platform}
        onPalette={() => setPaletteOpen(true)}
        context={undefined}
      />

      <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-1 flex-col px-5 pb-3 pt-2.5">
          <div className="flex items-center justify-between">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-[10.5px] font-medium leading-none',
                forced
                  ? 'border-warn/35 bg-warn/10 text-warn'
                  : awake
                    ? 'border-good/30 bg-good/10 text-good'
                    : 'border-line/70 bg-elevated/50 text-muted',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  forced ? 'bg-warn' : awake ? 'bg-good animate-live-pulse' : 'bg-faint',
                )}
                aria-hidden="true"
              />
              {forced ? 'Paused by safety' : awake ? 'Keeping awake' : 'Resting'}
            </span>

            <div className="flex items-center gap-1">
              <span className="mr-1 hidden text-[10px] uppercase tracking-[0.14em] text-faint sm:inline">
                {status.mode === 'smart' ? 'Auto' : status.mode}
              </span>
              <IconButton
                icon="gear"
                label="Open settings"
                onClick={() => run(api.openSettings())}
                className="h-8 w-8 rounded-lg"
              />
            </div>
          </div>

          {error ? (
            <button
              type="button"
              onClick={clearError}
              className="mt-2 flex w-full items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-left"
            >
              <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
              <span className="flex-1 text-[11px] leading-4 text-warn">{error}</span>
              <Icon name="x" className="h-3.5 w-3.5 text-warn/70" />
            </button>
          ) : null}

          <main className="flex flex-1 flex-col justify-center">
            <div className="flex flex-col items-center">
              <KeepAwakeToggle
                engaged={engaged}
                awake={awake}
                forced={Boolean(forced)}
                remaining={remaining}
                onToggle={() => run(api.toggle())}
              />

              <div className="mt-2.5 text-center" aria-live="polite">
                <p className="text-[15px] font-semibold leading-5">
                  {forced
                    ? `Holding paused — ${forced.label}`
                    : awake
                      ? remaining !== null
                        ? `Awake for ${formatDuration(remaining)} more`
                        : status.manual.enabled
                          ? 'Awake until you turn it off'
                          : 'Screen stays awake'
                      : 'Screen can sleep'}
                </p>
                {supporting ? (
                  <p className="mx-auto mt-1 max-w-[320px] text-[11.5px] leading-relaxed text-muted">
                    {supporting}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-2.5">
              <TimerPicker
                current={status.manual.mode}
                active={status.manual.enabled}
                disableInfinite={settings.proofOfWork.enabled}
                onSelect={(mode: TimerMode) => run(api.setTimer(mode))}
              />
            </div>

            <div className="mt-2.5">
              <AwakeReasons status={status} />
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1">
              <ModeChip
                icon="mic"
                label="Meetings"
                enabled={settings.meeting.enabled}
                active={detectorActive(status.detectors, 'meeting')}
                onToggle={(enabled) => toggleDetector('meeting', enabled)}
              />
              <ModeChip
                icon="download"
                label="Downloads"
                enabled={settings.download.enabled}
                active={detectorActive(status.detectors, 'download')}
                onToggle={(enabled) => toggleDetector('download', enabled)}
              />
              <ModeChip
                icon="terminal"
                label="Builds"
                enabled={settings.process.enabled}
                active={detectorActive(status.detectors, 'process')}
                onToggle={(enabled) => toggleDetector('process', enabled)}
              />
              <button
                type="button"
                aria-pressed={status.presentation}
                onClick={() =>
                  run(
                    status.presentation
                      ? api.stopPresentation()
                      : api.startPresentation(),
                  )
                }
                className={cn(
                  'flex h-9 items-center justify-center gap-1 rounded-lg border text-[10.5px] font-medium transition duration-200 ease-expo',
                  status.presentation
                    ? 'border-aurora3/40 bg-aurora3/15 text-ink'
                    : 'border-line/55 bg-surface/50 text-muted hover:border-line/90 hover:text-ink',
                )}
              >
                <Icon name="screen" className="h-3.5 w-3.5" />
                {status.presentation ? 'Presenting' : 'Present'}
              </button>
            </div>
          </main>

          <footer className="mt-2 flex items-center justify-between border-t border-line/50 pt-2.5">
            <span className="flex items-center gap-1.5 text-[10px] text-faint">
              <span className="h-1 w-1 rounded-full bg-good" aria-hidden="true" />
              Offline · no telemetry
            </span>
            <div className="flex items-center gap-0.5">
              <Button
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-[11px]"
                onClick={() => run(api.quit())}
              >
                Quit
              </Button>
            </div>
          </footer>
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        status={status}
        settings={settings}
        onToggle={() => run(api.toggle())}
        onTimer={(mode) => run(api.setTimer(mode))}
        onPresentation={(start) =>
          run(start ? api.startPresentation() : api.stopPresentation())
        }
        onOpenSettings={(section) => run(api.openSettings(section))}
        onToggleDetector={toggleDetector}
        onQuit={() => run(api.quit())}
      />

      <Toasts toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

function detectorActive(
  detectors: Array<{ id: DetectorId; active: boolean }>,
  id: DetectorId,
): boolean {
  return detectors.some((detector) => detector.id === id && detector.active);
}

function ModeChip({
  icon,
  label,
  enabled,
  active,
  onToggle,
}: {
  icon: IconName;
  label: string;
  enabled: boolean;
  active: boolean;
  onToggle: (enabled: boolean) => void;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={enabled}
      aria-label={`${label} smart mode ${enabled ? 'on' : 'off'}`}
      title={`${label}: ${enabled ? 'watching' : 'off'}`}
      onClick={() => onToggle(!enabled)}
      className={cn(
        'relative flex h-9 items-center justify-center gap-1 rounded-lg border text-[10.5px] font-medium transition duration-200 ease-expo',
        enabled
          ? 'border-line/80 bg-elevated/50 text-ink hover:border-lineStrong/70'
          : 'border-line/50 bg-transparent text-muted hover:text-ink',
      )}
    >
      <span className="relative">
        <Icon name={icon} className="h-3 w-3" />
        {active ? (
          <span className="absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-good ring-2 ring-canvas" />
        ) : null}
      </span>
      {label}
    </button>
  );
}
