import type { DetectorId, LumomamtoStatus } from '@shared/types';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

const reasonMeta: Record<
  'manual' | 'presentation' | DetectorId,
  { icon: IconName; color: string }
> = {
  manual: { icon: 'clock', color: 'var(--state-awake)' },
  presentation: { icon: 'screen', color: 'var(--aurora-3)' },
  meeting: { icon: 'mic', color: 'var(--detector-meeting)' },
  download: { icon: 'download', color: 'var(--detector-download)' },
  process: { icon: 'terminal', color: 'var(--detector-compile)' },
  schedule: { icon: 'calendar', color: 'var(--detector-schedule)' },
  activity: { icon: 'activity', color: 'var(--detector-pow)' },
  battery: { icon: 'battery', color: 'var(--detector-battery)' },
  team: { icon: 'users', color: 'var(--detector-team)' },
};

export function AwakeReasons({ status }: { status: LumomamtoStatus }): JSX.Element {
  const { reasons, forcedRelease } = status.decision;
  const visible = reasons.slice(0, 2);

  if (forcedRelease) {
    return (
      <section aria-labelledby="reasons-heading" className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-0.5">
          <h2
            id="reasons-heading"
            className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint"
          >
            Why you are awake
          </h2>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-warn/30 bg-warn/[0.07] px-3 py-2.5">
          <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-warn">{forcedRelease.label}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              {forcedRelease.detail}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="reasons-heading" className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between px-0.5">
        <h2
          id="reasons-heading"
          className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint"
        >
          Why you are awake
        </h2>
        {reasons.length > 0 ? (
          <span className="text-[10px] tabular text-faint">
            {reasons.length} signal{reasons.length === 1 ? '' : 's'}
          </span>
        ) : null}
      </div>

      {reasons.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-line/70 px-3 py-3">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-elevated/60 text-faint">
            <Icon name="moon" className="h-3.5 w-3.5" />
          </span>
          <p className="text-[11.5px] leading-relaxed text-muted">
            Nothing is holding the screen. Smart modes are watching quietly.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {visible.map((reason) => {
            const meta = reasonMeta[reason.id];
            const detail = trimDetail(reason.label, reason.detail);
            return (
              <li key={reason.id}>
                <div
                  className="reason-chip"
                  data-live="true"
                  style={{ ['--reason-color' as string]: meta.color }}
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[6px] bg-elevated/70">
                    <Icon name={meta.icon} className="h-3 w-3" />
                  </span>
                  <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                    <span className="shrink-0 truncate text-[12px] font-medium leading-4">
                      {reason.label}
                    </span>
                    {detail ? (
                      <span className="min-w-0 flex-1 truncate text-[10.5px] leading-4 text-faint">
                        {detail}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn('h-1.5 w-1.5 shrink-0 rounded-full')}
                    style={{ background: meta.color }}
                    aria-hidden="true"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * Detector details often repeat the label (`Weekday work hours (09:00–18:00)`).
 * Show only the part that adds information.
 */
function trimDetail(label: string, detail: string | null): string | null {
  if (!detail) return null;
  if (!detail.startsWith(label)) return detail;
  const rest = detail
    .slice(label.length)
    .replace(/^[\s·:–—-]+/, '')
    .trim();
  return rest.length > 0 ? rest : null;
}
