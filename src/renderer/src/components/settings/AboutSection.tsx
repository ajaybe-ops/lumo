import { useState } from 'react';
import { api, usePlatformInfo } from '../../lib/api';
import { Icon } from '../Icon';
import { Button } from '../ui';
import { Note, SettingsPanel, type SectionProps } from './Controls';

export function AboutSection({ status, settings }: SectionProps): JSX.Element {
  const info = usePlatformInfo();
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const copy = async (): Promise<void> => {
    try {
      await api.copyDiagnostics();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const reset = async (): Promise<void> => {
    setConfirmReset(false);
    try {
      await api.resetSettings();
    } catch {
      /* surfaced by the main-process toast */
    }
  };

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Lumomamto"
        description="Smart keep-awake. Only when it actually needs to."
        icon="sparkles"
      >
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 py-3 text-xs">
          <InfoPair label="Version" value={status.version} />
          <InfoPair label="Platform" value={`${status.platform} ${info?.arch ?? ''}`} />
          <InfoPair label="Electron" value={info?.electronVersion ?? '—'} />
          <InfoPair
            label="Power backend"
            value={
              status.platform === 'darwin'
                ? 'caffeinate -d -i'
                : status.platform === 'win32'
                  ? 'SetThreadExecutionState'
                  : 'systemd-inhibit / xset'
            }
          />
        </dl>
        <div className="py-3">
          <p className="text-xs font-medium">Log file</p>
          <p className="mt-1 select-all break-all rounded-lg bg-elevated px-2.5 py-2 font-mono text-[10px] leading-4 text-muted">
            {info?.logFile ?? '…'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <Button size="sm" variant="secondary" onClick={() => void copy()}>
            <Icon name={copied ? 'check' : 'copy'} className="h-3.5 w-3.5" />
            {copied ? 'Copied' : 'Copy diagnostics'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void api.revealLogs()}>
            <Icon name="folder" className="h-3.5 w-3.5" />
            Show log file
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void api.openMain()}>
            <Icon name="power" className="h-3.5 w-3.5" />
            Open Lumomamto
          </Button>
        </div>
      </SettingsPanel>

      <SettingsPanel
        title="Privacy"
        description="What Lumomamto does — and deliberately does not do."
        icon="lock"
      >
        <ul className="space-y-2 py-3 text-xs leading-relaxed text-muted">
          <li className="flex gap-2">
            <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-good" />
            No telemetry, no analytics, no accounts, no internet requests.
          </li>
          <li className="flex gap-2">
            <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-good" />
            Detectors only read local state: process names, folder metadata, idle time, battery.
          </li>
          <li className="flex gap-2">
            <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-good" />
            Team Awake is opt-in, LAN-only UDP, and broadcasts no name unless you share it.
          </li>
          <li className="flex gap-2">
            <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-good" />
            Logs stay in your user-data folder and are rotated at 1 MB.
          </li>
        </ul>
      </SettingsPanel>

      <SettingsPanel
        title="Support note"
        description="Something not detecting correctly?"
        icon="info"
      >
        <div className="py-3">
          <p className="text-xs leading-relaxed text-muted">
            Copy diagnostics attaches your current detector states, settings and lock backend so a
            bug report can be reproduced without remote access. Current mode:{' '}
            <span className="font-medium text-ink">{status.mode}</span>, battery guard:{' '}
            <span className="font-medium text-ink">{status.decision.battery.stage}</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 py-3">
          {confirmReset ? (
            <>
              <span className="text-[11px] text-warn">Reset all settings to defaults?</span>
              <Button size="sm" variant="danger" onClick={() => void reset()}>
                Yes, reset
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirmReset(true)}>
              Reset all settings
            </Button>
          )}
        </div>
      </SettingsPanel>

      {status.team.enabled ? (
        <Note>
          Team Awake is enabled and will broadcast on UDP {settings.team.port} while the screen is
          pinned awake. Disable it any time in Team Awake.
        </Note>
      ) : null}
    </div>
  );
}

function InfoPair({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 truncate font-medium text-ink">{value || '—'}</dd>
    </div>
  );
}
