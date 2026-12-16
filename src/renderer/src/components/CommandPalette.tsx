import { useEffect, useMemo, useRef, useState } from 'react';
import type { LumomamtoStatus, Settings, SettingsSection, TimerMode } from '@shared/types';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';
import { Kbd } from './ui';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: IconName;
  keywords?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  status,
  settings,
  onToggle,
  onTimer,
  onPresentation,
  onOpenSettings,
  onToggleDetector,
  onQuit,
}: {
  open: boolean;
  onClose: () => void;
  status: LumomamtoStatus;
  settings: Settings;
  onToggle: () => void;
  onTimer: (mode: TimerMode) => void;
  onPresentation: (start: boolean) => void;
  onOpenSettings: (section: SettingsSection) => void;
  onToggleDetector: (key: 'meeting' | 'download' | 'process', enabled: boolean) => void;
  onQuit: () => void;
}): JSX.Element | null {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const actions = useMemo<PaletteAction[]>(() => {
    const engaged = status.manual.enabled || status.presentation;
    const timers: Array<{ mode: TimerMode; label: string }> = [
      { mode: '15m', label: 'Stay awake for 15 minutes' },
      { mode: '30m', label: 'Stay awake for 30 minutes' },
      { mode: '1h', label: 'Stay awake for 1 hour' },
      { mode: '2h', label: 'Stay awake for 2 hours' },
      { mode: 'infinite', label: 'Stay awake until I turn it off' },
    ];

    return [
      {
        id: 'toggle',
        group: 'Keep awake',
        label: engaged ? 'Release keep-awake' : 'Turn keep-awake on',
        hint: engaged ? 'Lets the screen sleep again' : 'Holds the display lock',
        icon: 'power',
        keywords: 'toggle off on awake sleep',
        run: onToggle,
      },
      ...timers.map<PaletteAction>((timer) => ({
        id: `timer-${timer.mode}`,
        group: 'Timers',
        label: timer.label,
        icon: 'clock',
        keywords: `timer ${timer.mode} duration`,
        run: () => onTimer(timer.mode),
      })),
      {
        id: 'presentation',
        group: 'Presentation',
        label: status.presentation ? 'End Presentation Mode' : 'Start Presentation Mode',
        hint: 'Display lock + screensaver suppression',
        icon: 'screen',
        keywords: 'present demo meeting display',
        run: () => onPresentation(!status.presentation),
      },
      {
        id: 'settings-general',
        group: 'Settings',
        label: 'Open settings',
        icon: 'gear',
        keywords: 'preferences appearance theme startup',
        run: () => onOpenSettings('general'),
      },
      {
        id: 'settings-schedule',
        group: 'Settings',
        label: 'Edit the awake schedule',
        icon: 'calendar',
        keywords: 'weekday hours overnight plan',
        run: () => onOpenSettings('schedule'),
      },
      {
        id: 'settings-team',
        group: 'Settings',
        label: 'Configure Team Awake',
        icon: 'users',
        keywords: 'lan peers network',
        run: () => onOpenSettings('team'),
      },
      {
        id: 'meeting',
        group: 'Smart modes',
        label: `${settings.meeting.enabled ? 'Disable' : 'Enable'} Meeting Guardian`,
        icon: 'mic',
        keywords: 'call zoom teams mic',
        run: () => onToggleDetector('meeting', !settings.meeting.enabled),
      },
      {
        id: 'download',
        group: 'Smart modes',
        label: `${settings.download.enabled ? 'Disable' : 'Enable'} Download Buddy`,
        icon: 'download',
        keywords: 'transfer files',
        run: () => onToggleDetector('download', !settings.download.enabled),
      },
      {
        id: 'process',
        group: 'Smart modes',
        label: `${settings.process.enabled ? 'Disable' : 'Enable'} Compile Keeper`,
        icon: 'terminal',
        keywords: 'build compile render sync docker',
        run: () => onToggleDetector('process', !settings.process.enabled),
      },
      {
        id: 'quit',
        group: 'App',
        label: 'Quit Lumomamto',
        icon: 'x',
        keywords: 'exit close',
        run: onQuit,
      },
    ];
  }, [
    onOpenSettings,
    onPresentation,
    onQuit,
    onTimer,
    onToggle,
    onToggleDetector,
    settings.download.enabled,
    settings.meeting.enabled,
    settings.process.enabled,
    status.manual.enabled,
    status.presentation,
  ]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return actions;
    return actions.filter((action) =>
      `${action.label} ${action.group} ${action.keywords ?? ''}`
        .toLowerCase()
        .includes(needle),
    );
  }, [actions, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((index) => (filtered.length === 0 ? 0 : (index + 1) % filtered.length));
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((index) =>
          filtered.length === 0 ? 0 : (index - 1 + filtered.length) % filtered.length,
        );
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        const action = filtered[active];
        if (!action) return;
        onClose();
        action.run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, filtered, onClose, open]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  let lastGroup = '';

  return (
    <div
      className="palette-scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="palette"
      >
        <div className="flex items-center gap-2.5 border-b border-line/60 px-4 py-3">
          <Icon name="search" className="h-4 w-4 shrink-0 text-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search actions, timers, settings…"
            aria-label="Search commands"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={filtered[active] ? `palette-${filtered[active].id}` : undefined}
            className="h-8 min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-faint focus:outline-none"
          />
          <Kbd>Esc</Kbd>
        </div>

        <div
          ref={listRef}
          id="palette-list"
          role="listbox"
          aria-label="Commands"
          className="palette__list scrollbar-thin"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted">
              No actions match “{query}”.
            </p>
          ) : (
            filtered.map((action, index) => {
              const showGroup = action.group !== lastGroup;
              lastGroup = action.group;
              return (
                <div key={action.id}>
                  {showGroup ? (
                    <p className="px-2.5 pb-1 pt-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-faint">
                      {action.group}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    id={`palette-${action.id}`}
                    data-index={index}
                    data-active={index === active}
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => {
                      onClose();
                      action.run();
                    }}
                    className="palette__row"
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-elevated/60">
                      <Icon name={action.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium leading-4">
                        {action.label}
                      </span>
                      {action.hint ? (
                        <span className="mt-0.5 block truncate text-[10.5px] text-faint">
                          {action.hint}
                        </span>
                      ) : null}
                    </span>
                    {index === active ? <Kbd>↵</Kbd> : null}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line/60 px-4 py-2 text-[10px] text-faint">
          <span className={cn('flex items-center gap-2')}>
            <span className="flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              move
            </span>
            <span className="flex items-center gap-1">
              <Kbd>↵</Kbd>
              run
            </span>
          </span>
          <span className="flex items-center gap-1">
            <Icon name="lock" className="h-2.5 w-2.5" />
            Local only
          </span>
        </div>
      </div>
    </div>
  );
}
