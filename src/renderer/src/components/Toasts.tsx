import type { Toast } from '@shared/types';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

const kindMeta: Record<
  Toast['kind'],
  { icon: IconName; ring: string; color: string }
> = {
  info: { icon: 'info', ring: 'border-line/80', color: 'var(--state-info)' },
  success: { icon: 'check', ring: 'border-good/35', color: 'var(--state-awake)' },
  warning: { icon: 'alert', ring: 'border-warn/35', color: 'var(--state-warning)' },
  error: { icon: 'alert', ring: 'border-bad/40', color: 'var(--state-danger)' },
};

export function Toasts({
  toasts,
  dismiss,
}: {
  toasts: Toast[];
  dismiss: (id: string) => void;
}): JSX.Element {
  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col items-center gap-2"
      role="status"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const meta = kindMeta[toast.kind];
        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto w-full max-w-[400px] animate-toast-in overflow-hidden rounded-xl border bg-elevated/95 shadow-elevated backdrop-blur-md',
              meta.ring,
            )}
          >
            <div
              className="h-[2px] w-full"
              style={{
                background: `linear-gradient(90deg, transparent, ${meta.color}, transparent)`,
              }}
              aria-hidden="true"
            />
            <div className="flex items-start gap-2.5 px-3 py-2.5">
              <span
                className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md"
                style={{ color: meta.color, background: `color-mix(in oklch, ${meta.color} 16%, transparent)` }}
                aria-hidden="true"
              >
                <Icon name={meta.icon} className="h-3 w-3" strokeWidth={2.2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium leading-4 text-ink">{toast.title}</p>
                {toast.message ? (
                  <p className="mt-0.5 text-[11px] leading-4 text-muted">{toast.message}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="-m-1 grid h-6 w-6 shrink-0 place-items-center rounded-md text-faint transition hover:bg-inset hover:text-ink"
              >
                <Icon name="x" className="h-3 w-3" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
