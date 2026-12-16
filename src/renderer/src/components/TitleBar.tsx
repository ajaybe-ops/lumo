import type { LumomamtoStatus } from '@shared/types';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { Icon } from './Icon';

export function TitleBar({
  platform,
  context,
  onPalette,
}: {
  platform: LumomamtoStatus['platform'] | undefined;
  context?: string;
  onPalette?: () => void;
}): JSX.Element {
  const isMac = platform === 'darwin';
  const showControls = platform !== undefined && !isMac;

  return (
    <header
      className={cn('titlebar titlebar-drag', isMac && 'titlebar--mac')}
      aria-label="Window title bar"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="aurora-fill flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] text-onaurora shadow-sm">
          <Icon name="moon" className="h-3 w-3" strokeWidth={2} />
        </span>
        <span className="truncate text-[12.5px] font-semibold leading-none tracking-[-0.01em] text-ink">
          lumomamto<span className="text-accent">.</span>
        </span>
        {context ? (
          <span className="truncate text-[11px] leading-none text-faint">/ {context}</span>
        ) : null}
      </div>

      <div className="ml-auto flex items-center gap-0.5">
        {onPalette ? (
          <button
            type="button"
            onClick={onPalette}
            aria-label="Open command palette"
            title="Command palette"
            className="mr-1 inline-flex h-7 items-center gap-1.5 rounded-lg border border-line/60 bg-surface/60 px-2 text-[10.5px] font-medium text-faint transition hover:border-lineStrong/60 hover:text-ink"
          >
            <Icon name="search" className="h-3 w-3" />
            <span className="keycap !border-0 !bg-transparent !p-0 !text-[10px]">
              {isMac ? '⌘K' : 'Ctrl K'}
            </span>
          </button>
        ) : null}

        {showControls ? (
          <>
            <button
              type="button"
              onClick={() => void api.minimizeWindow()}
              aria-label="Minimize window"
              className="titlebar__control"
            >
              <Icon name="minus" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void api.closeWindow()}
              aria-label={context ? 'Close settings' : 'Close window'}
              className="titlebar__control titlebar__control--close"
            >
              <Icon name="x" className="h-3.5 w-3.5" />
            </button>
          </>
        ) : null}
      </div>
    </header>
  );
}
