import { useState } from 'react';
import type { DetectorId, LumomamtoStatus } from '@shared/types';
import { formatLongDuration } from '@shared/format';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';
import { Badge } from './ui';

const icons: Record<DetectorId, IconName> = {
  meeting: 'mic',
  download: 'download',
  process: 'terminal',
  schedule: 'calendar',
  activity: 'activity',
  battery: 'battery',
  team: 'users',
};

export function WhyPanel({ status }: { status: LumomamtoStatus }): JSX.Element {
  const [open, setOpen] = useState(true);
  const { decision } = status;
  const reasons = decision.reasons;

  return (
    <section
      className="overflow-hidden rounded-2xl border border-line/80 bg-surface"
      aria-label="Why am I awake"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="why-panel-content"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-elevated/40"
      >
        <span className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Icon name="sparkles" className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold">Why am I awake?</span>
          <Badge tone={reasons.length > 0 ? 'good' : 'neutral'}>
            {reasons.length > 0
              ? `${reasons.length} reason${reasons.length === 1 ? '' : 's'}`
              : 'idle'}
          </Badge>
        </span>
        <Icon
          name="chevronDown"
          className={cn('h-4 w-4 text-muted transition-transform', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div id="why-panel-content" className="border-t border-line/70 px-4 pb-4 pt-3">
          {decision.forcedRelease ? (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/10 p-3">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <div>
                <p className="text-xs font-semibold text-warn">
                  Paused — {decision.forcedRelease.label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  {decision.forcedRelease.detail}
                </p>
              </div>
            </div>
          ) : null}

          {reasons.length > 0 ? (
            <ul className="space-y-1.5" aria-label="Active keep-awake reasons">
              {reasons.map((reason) => (
                <li key={`${reason.id}-${reason.label}`} className="flex items-start gap-2.5">
                  <span
                    className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium leading-5 text-ink">{reason.label}</p>
                    {reason.detail ? (
                      <p className="text-[11px] leading-4 text-muted">{reason.detail}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs leading-relaxed text-muted">
              Nothing is holding the screen awake. Lumomamto is watching quietly.
            </p>
          )}

          <div className="mt-3 space-y-1 border-t border-line/60 pt-3">
            {status.detectors.map((detector) => (
              <div
                key={detector.id}
                className="flex items-start gap-2.5 rounded-lg px-1 py-1.5"
              >
                <Icon
                  name={icons[detector.id]}
                  className={cn(
                    'mt-0.5 h-3.5 w-3.5 shrink-0',
                    detector.active && detector.available
                      ? 'text-good'
                      : detector.available
                        ? 'text-muted/70'
                        : 'text-warn',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink">{detector.label}</p>
                    <span
                      className={cn(
                        'text-[10px] font-semibold uppercase tracking-wide',
                        detector.active && detector.available
                          ? 'text-good'
                          : detector.available
                            ? 'text-muted/70'
                            : 'text-warn',
                      )}
                    >
                      {!detector.available
                        ? 'Unavailable'
                        : detector.active
                          ? 'On'
                          : 'Off'}
                    </span>
                  </div>
                  {detector.detail ? (
                    <p className="text-[11px] leading-4 text-muted">{detector.detail}</p>
                  ) : null}
                  {detector.note ? (
                    <p className="mt-0.5 text-[10px] leading-4 text-warn/90">{detector.note}</p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/60 pt-3 text-[10px] text-muted">
            <span>
              Battery {status.battery.percent === null ? '—' : `${status.battery.percent}%`}
              {status.battery.charging ? ' · charging' : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Idle{' '}
              {status.idleSeconds === null ? '—' : formatLongDuration(status.idleSeconds * 1000)}
            </span>
            <span aria-hidden="true">·</span>
            <span>Battery guard {decision.battery.stage}</span>
          </div>

          {status.team.peers.length > 0 ? (
            <div className="mt-3 rounded-xl border border-line/70 bg-elevated/40 p-3">
              <p className="text-[11px] font-semibold text-ink">Team Awake on your LAN</p>
              <ul className="mt-1 space-y-0.5">
                {status.team.peers.map((peer) => (
                  <li key={peer.id} className="text-[11px] text-muted">
                    {peer.name ?? `Lumomamto (${peer.id.slice(0, 4)})`}
                    {peer.reason ? ` — ${peer.reason}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
