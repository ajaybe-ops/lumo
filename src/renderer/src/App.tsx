import { Icon } from './components/Icon';
import { TimerPicker } from './components/TimerPicker';
import { Toasts } from './components/Toasts';
import { WhyPanel } from './components/WhyPanel';
import { Badge, Button, Card, IconButton } from './components/ui';
import { api } from './lib/api';
import { cn } from './lib/cn';
import { useCountdown, useLumomamto, useTheme, useToasts } from './lib/useLumomamto';
import { formatDuration } from '@shared/format';
import type { DeepPartial, DetectorId, Settings } from '@shared/types';

export default function App(): JSX.Element {
  const { status, settings, loading, error, clearError } = useLumomamto();
  const { toasts, dismiss } = useToasts();
  useTheme(settings);
  const remaining = useCountdown(status);

  if (loading && (!status || !settings)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-12 w-12 animate-breathe items-center justify-center rounded-2xl bg-accent text-white">
            <Icon name="moon" className="h-6 w-6" />
          </span>
          <p className="text-xs text-muted">Waking Lumomamto…</p>
        </div>
      </div>
    );
  }

  if (!status || !settings) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-8 text-center">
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

  const modeLabel =
    status.mode === 'smart'
      ? 'Auto'
      : status.mode === 'manual'
        ? 'Manual'
        : status.mode === 'presentation'
          ? 'Presentation'
          : 'Off';

  const statusLine = forced
    ? `Paused — ${forced.label}`
    : awake
      ? remaining !== null
        ? `Screen stays awake — ${formatDuration(remaining)} left`
        : status.manual.enabled
          ? 'Screen stays awake — until you turn it off'
          : 'Screen stays awake'
      : 'Screen can sleep';

  const supporting = forced
    ? forced.detail
    : awake
      ? reasons
          .slice(0, 3)
          .map((reason) => reason.label)
          .join(' · ')
      : settings.meeting.enabled || settings.download.enabled || settings.process.enabled
        ? 'Watching for meetings, downloads and long jobs.'
        : 'Turn Lumomamto on whenever you need the screen to stay awake.';

  const run = (promise: Promise<unknown>): void => {
    void promise.catch(() => undefined);
  };

  return (
    <div className="relative min-h-screen bg-canvas text-ink">
      {status.platform === 'darwin' ? (
        <div className="titlebar-drag absolute inset-x-0 top-0 h-7" aria-hidden="true" />
      ) : null}

      <div className="mx-auto flex min-h-screen w-full max-w-[520px] flex-col px-5 pb-5 pt-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-[0_8px_24px_-12px_hsl(var(--accent)/0.8)]">
              <Icon name="moon" className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-sm font-semibold leading-4">Lumomamto</p>
              <p className="text-[9px] uppercase tracking-[0.18em] text-muted">
                Smart keep-awake
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge tone={forced ? 'warn' : awake ? 'good' : 'neutral'}>{modeLabel}</Badge>
            <IconButton
              icon="gear"
              label="Open settings"
              onClick={() => run(api.openSettings())}
            />
          </div>
        </header>

        {error ? (
          <button
            type="button"
            onClick={clearError}
            className="mt-3 flex w-full items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-left"
          >
            <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
            <span className="flex-1 text-[11px] leading-4 text-warn">{error}</span>
            <Icon name="x" className="h-3.5 w-3.5 text-warn/70" />
          </button>
        ) : null}

        <main className="flex-1">
          <div className="relative mt-6 flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              {awake ? (
                <span
                  aria-hidden="true"
                  className="absolute h-40 w-40 animate-breathe rounded-full bg-accent/25 blur-2xl"
                />
              ) : null}
              <button
                type="button"
                onClick={() => run(api.toggle())}
                aria-pressed={engaged}
                aria-label={engaged ? 'Turn keep-awake off' : 'Turn keep-awake on'}
                className={cn(
                  'relative flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-full border transition duration-300',
                  awake
                    ? 'border-accent/30 bg-accent text-white shadow-[0_24px_70px_-24px_hsl(var(--accent)/0.75)] hover:brightness-105'
                    : forced
                      ? 'border-warn/50 bg-surface text-warn hover:border-warn/70'
                      : 'border-line bg-surface text-muted hover:border-accent/40 hover:text-ink',
                )}
              >
                <Icon
                  name={awake ? 'sun' : forced ? 'lock' : 'moon'}
                  className="h-8 w-8"
                  strokeWidth={1.6}
                />
                <span className="text-lg font-semibold leading-5">
                  {awake ? 'Awake' : engaged ? 'Paused' : 'Resting'}
                </span>
                <span
                  className={cn(
                    'text-[9px] uppercase tracking-[0.2em]',
                    awake ? 'text-white/75' : 'text-muted',
                  )}
                >
                  {engaged ? 'Tap to release' : awake ? 'Held automatically' : 'Tap to keep awake'}
                </span>
              </button>
            </div>

            <div className="mt-5 text-center" aria-live="polite">
              <p className="text-lg font-semibold leading-6">{statusLine}</p>
              <p className="mx-auto mt-1 max-w-[330px] text-xs leading-relaxed text-muted">
                {supporting}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <TimerPicker
              current={status.manual.mode}
              active={status.manual.enabled}
              disableInfinite={settings.proofOfWork.enabled}
              onSelect={(mode) => run(api.setTimer(mode))}
            />
            <p className="mt-1.5 text-center text-[10px] text-muted">
              {status.manual.enabled
                ? 'Choose another duration to replace the timer.'
                : 'Pick a duration to start — or use the big toggle.'}
            </p>
          </div>

          <Card className="mt-4 flex items-center gap-3 px-4 py-3">
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                status.presentation
                  ? 'bg-accent text-white'
                  : 'bg-elevated text-muted',
              )}
            >
              <Icon name="screen" className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Presentation Mode</p>
              <p className="truncate text-[11px] text-muted">
                {status.presentation
                  ? 'Display lock and screensaver suppression are on.'
                  : 'Block sleep, dimming and the screensaver.'}
              </p>
            </div>
            <Button
              size="sm"
              variant={status.presentation ? 'subtle' : 'secondary'}
              onClick={() =>
                run(status.presentation ? api.stopPresentation() : api.startPresentation())
              }
            >
              {status.presentation ? 'End' : 'Start'}
            </Button>
          </Card>

          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <QuickMode
              icon="mic"
              label="Meetings"
              enabled={settings.meeting.enabled}
              active={detectorActive(status.detectors, 'meeting')}
              onToggle={(enabled) => run(updateQuick('meeting', enabled))}
            />
            <QuickMode
              icon="download"
              label="Downloads"
              enabled={settings.download.enabled}
              active={detectorActive(status.detectors, 'download')}
              onToggle={(enabled) => run(updateQuick('download', enabled))}
            />
            <QuickMode
              icon="terminal"
              label="Builds"
              enabled={settings.process.enabled}
              active={detectorActive(status.detectors, 'process')}
              onToggle={(enabled) => run(updateQuick('process', enabled))}
            />
          </div>

          <div className="mt-4">
            <WhyPanel status={status} />
          </div>
        </main>

        <footer className="mt-4 flex items-center justify-between border-t border-line/60 pt-3">
          <span className="flex items-center gap-1.5 text-[10px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-good" aria-hidden="true" />
            Offline · no telemetry
          </span>
          <div className="flex items-center gap-0.5">
            <Button size="sm" variant="ghost" onClick={() => run(api.openSettings())}>
              <Icon name="gear" className="h-3.5 w-3.5" />
              Settings
            </Button>
            <Button size="sm" variant="ghost" onClick={() => run(api.quit())}>
              Quit
            </Button>
          </div>
        </footer>
      </div>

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

function updateQuick(
  key: 'meeting' | 'download' | 'process',
  enabled: boolean,
): Promise<unknown> {
  const patch: DeepPartial<Settings> =
    key === 'meeting'
      ? { meeting: { enabled } }
      : key === 'download'
        ? { download: { enabled } }
        : { process: { enabled } };
  return api.updateSettings(patch);
}

function QuickMode({
  icon,
  label,
  enabled,
  active,
  onToggle,
}: {
  icon: 'mic' | 'download' | 'terminal';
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
        'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-medium transition',
        enabled
          ? 'border-line/80 bg-surface text-ink hover:bg-elevated'
          : 'border-line/50 bg-transparent text-muted hover:text-ink',
      )}
    >
      <span className="relative">
        <Icon name={icon} className="h-3.5 w-3.5" />
        {active ? (
          <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-good ring-2 ring-surface" />
        ) : null}
      </span>
      {label}
    </button>
  );
}
