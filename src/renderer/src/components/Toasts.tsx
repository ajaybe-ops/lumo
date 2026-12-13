import type { Toast } from '@shared/types';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

const kindStyles: Record<Toast['kind'], { wrap: string; icon: IconName }> = {
  info: { wrap: 'border-line bg-surface', icon: 'info' },
  success: { wrap: 'border-good/40 bg-surface', icon: 'check' },
  warning: { wrap: 'border-warn/40 bg-surface', icon: 'alert' },
  error: { wrap: 'border-bad/40 bg-surface', icon: 'alert' },
};

const kindIconColor: Record<Toast['kind'], string> = {
  info: 'text-muted',
  success: 'text-good',
  warning: 'text-warn',
  error: 'text-bad',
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
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[320px] flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto animate-fade-up rounded-xl border p-3 shadow-card',
            kindStyles[toast.kind].wrap,
          )}
        >
          <div className="flex items-start gap-2.5">
            <Icon
              name={kindStyles[toast.kind].icon}
              className={cn('mt-0.5 h-4 w-4 shrink-0', kindIconColor[toast.kind])}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-5 text-ink">{toast.title}</p>
              {toast.message ? (
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{toast.message}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="-mr-1 -mt-1 rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink"
            >
              <Icon name="x" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
