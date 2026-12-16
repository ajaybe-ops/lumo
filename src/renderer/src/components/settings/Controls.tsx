import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DeepPartial, LumomamtoStatus, Settings } from '@shared/types';
import { cn } from '../../lib/cn';
import { Icon, type IconName } from '../Icon';
import { Button, LabeledRow, Switch } from '../ui';

export interface SectionProps {
  status: LumomamtoStatus;
  settings: Settings;
  update: (patch: DeepPartial<Settings>) => Promise<Settings | null>;
}

export function SettingsPanel({
  title,
  description,
  icon,
  children,
  footer,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  children: ReactNode;
  footer?: ReactNode;
}): JSX.Element {
  return (
    <section className="overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
      <header className="flex items-start gap-3 border-b border-line/70 px-5 py-4">
        {icon ? (
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Icon name={icon} className="h-4 w-4" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
      </header>
      <div className="divide-y divide-line/60 px-5">{children}</div>
      {footer ? <div className="border-t border-line/60 px-5 py-3">{footer}</div> : null}
    </section>
  );
}

export function ToggleRow({
  title,
  description,
  checked,
  onChange,
  disabled,
  id,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  id?: string;
}): JSX.Element {
  return (
    <LabeledRow title={title} description={description} htmlFor={id}>
      <Switch id={id} label={title} checked={checked} onChange={onChange} disabled={disabled} />
    </LabeledRow>
  );
}

export function NumberField({
  value,
  min,
  max,
  step = 1,
  suffix,
  onCommit,
  label,
  id,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onCommit: (next: number) => void;
  label: string;
  id?: string;
}): JSX.Element {
  const [draft, setDraft] = useState(String(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(String(value));
    setInvalid(false);
  }, [value]);

  const commit = (): void => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      setInvalid(false);
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed / step) * step));
    setDraft(String(clamped));
    setInvalid(false);
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <div className="flex items-center gap-1.5">
      <input
        id={id}
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={draft}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          setDraft(event.target.value);
          setInvalid(event.target.value.trim().length === 0);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setDraft(String(value));
            event.currentTarget.blur();
          }
        }}
        className={cn(
          'h-9 w-20 rounded-xl border bg-elevated px-2.5 text-right text-sm tabular-nums outline-none transition focus:border-accent/60',
          invalid ? 'border-bad/60' : 'border-line/80',
        )}
      />
      {suffix ? <span className="text-xs text-muted">{suffix}</span> : null}
    </div>
  );
}

export function TextField({
  value,
  onCommit,
  placeholder,
  maxLength = 80,
  disabled = false,
  label,
  id,
  className,
}: {
  value: string;
  onCommit: (next: string) => void;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  label: string;
  id?: string;
  className?: string;
}): JSX.Element {
  const [draft, setDraft] = useState(value);

  useEffect(() => setDraft(value), [value]);

  const commit = (): void => {
    const trimmed = draft.trim();
    if (trimmed !== value) onCommit(trimmed);
  };

  return (
    <input
      id={id}
      type="text"
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      maxLength={maxLength}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
      className={cn(
        'h-9 w-56 rounded-xl border border-line/80 bg-elevated px-3 text-sm outline-none transition placeholder:text-muted/60 focus:border-accent/60 disabled:opacity-45',
        className,
      )}
    />
  );
}

export function TextListEditor({
  label,
  description,
  values,
  onCommit,
  placeholder,
  rows = 4,
  mono = true,
}: {
  label: string;
  description?: string;
  values: string[];
  onCommit: (next: string[]) => void;
  placeholder?: string;
  rows?: number;
  mono?: boolean;
}): JSX.Element {
  const serialized = values.join('\n');
  const [draft, setDraft] = useState(serialized);

  useEffect(() => {
    setDraft(serialized);
  }, [serialized]);

  const cleaned = parseLines(draft);
  const dirty = cleaned.join('\n') !== values.join('\n');

  return (
    <div className="py-3">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-ink">{label}</p>
          {description ? <p className="text-xs text-muted">{description}</p> : null}
        </div>
        <span className="text-[10px] uppercase tracking-wide text-muted">
          {cleaned.length} item{cleaned.length === 1 ? '' : 's'}
        </span>
      </div>
      <textarea
        aria-label={label}
        value={draft}
        rows={rows}
        spellCheck={false}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        className={cn(
          'w-full resize-y rounded-xl border border-line/80 bg-elevated px-3 py-2 text-xs leading-5 outline-none transition placeholder:text-muted/50 focus:border-accent/60',
          mono && 'font-mono',
        )}
      />
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" variant="primary" disabled={!dirty} onClick={() => onCommit(cleaned)}>
          Save list
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={!dirty}
          onClick={() => setDraft(serialized)}
        >
          Reset
        </Button>
        {dirty ? <span className="text-[10px] text-warn">Unsaved changes</span> : null}
      </div>
    </div>
  );
}

export function Note({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'warn';
}): JSX.Element {
  return (
    <div
      className={cn(
        'my-3 flex min-w-0 gap-2 rounded-xl border p-3 text-[11px] leading-relaxed',
        tone === 'info'
          ? 'border-line/70 bg-elevated/40 text-muted'
          : 'border-warn/30 bg-warn/10 text-warn',
      )}
    >
      <Icon
        name={tone === 'info' ? 'info' : 'alert'}
        className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', tone === 'info' ? 'text-muted' : 'text-warn')}
      />
      <div className="min-w-0 break-words [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

export function HotkeyField({
  label,
  accelerator,
  registered,
  error,
  onCommit,
  onReset,
}: {
  label: string;
  accelerator: string;
  registered: boolean;
  error: string | null;
  onCommit: (next: string) => void;
  onReset: () => void;
}): JSX.Element {
  const [listening, setListening] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!listening) return;

    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        setListening(false);
        setHint(null);
        return;
      }
      const next = acceleratorFromEvent(event);
      if (!next) {
        setHint('Use Ctrl/Cmd or Alt plus another key.');
        return;
      }
      setListening(false);
      setHint(null);
      onCommit(next);
      buttonRef.current?.focus();
    };

    const onBlur = (): void => {
      setListening(false);
      setHint(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [listening, onCommit]);

  return (
    <div className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{label}</p>
          <p className="mt-0.5 text-[11px] text-muted">
            {registered ? 'Registered system-wide.' : error ?? 'Not registered.'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => {
              setHint(null);
              setListening((value) => !value);
            }}
            aria-label={`Set ${label} shortcut`}
            aria-pressed={listening}
            className={cn(
              'inline-flex h-9 min-w-[190px] items-center justify-center gap-1.5 rounded-xl border px-3 font-mono text-xs transition',
              listening
                ? 'border-accent/60 bg-accent-soft text-accent'
                : registered
                  ? 'border-line/80 bg-elevated text-ink hover:bg-elevated/80'
                  : 'border-warn/40 bg-warn/10 text-warn',
            )}
          >
            {listening ? (
              <>Press shortcut…</>
            ) : (
              <>
                <Icon name="power" className="h-3.5 w-3.5 opacity-60" />
                {accelerator || 'Not set'}
              </>
            )}
          </button>
          <Button size="sm" variant="ghost" onClick={onReset} title="Reset to default">
            Reset
          </Button>
        </div>
      </div>
      {hint ? <p className="mt-1 text-[10px] text-warn">{hint}</p> : null}
    </div>
  );
}

function parseLines(value: string): string[] {
  const seen = new Set<string>();
  for (const line of value.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length > 0 && trimmed.length <= 300) seen.add(trimmed);
  }
  return [...seen].slice(0, 100);
}

export function acceleratorFromEvent(event: KeyboardEvent): string | null {
  const key = normalizeKey(event.key);
  if (!key) return null;
  const modifier = event.metaKey || event.ctrlKey || event.altKey;
  if (!modifier) return null;

  const parts: string[] = [];
  if (event.metaKey || event.ctrlKey) parts.push('CommandOrControl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  parts.push(key);
  return parts.join('+');
}

function normalizeKey(raw: string): string | null {
  if (['Control', 'Meta', 'Alt', 'Shift', 'CapsLock'].includes(raw)) return null;
  if (raw === ' ' || raw === 'Spacebar') return 'Space';
  if (raw === 'Escape') return 'Escape';
  if (raw === ',') return 'Comma';
  if (raw === '.') return 'Period';
  if (raw === '/') return '/';
  if (raw === '-') return '-';
  if (raw === '=') return '=';
  if (raw === ';') return ';';
  if (raw === "'") return "'";
  if (raw.startsWith('Arrow')) return raw.replace('Arrow', ''); // Up, Down, Left, Right
  if (/^F\d{1,2}$/.test(raw)) return raw;
  if (raw.length === 1) return raw.toUpperCase();
  const named: Record<string, string> = {
    Enter: 'Return',
    Backspace: 'Backspace',
    Delete: 'Delete',
    Tab: 'Tab',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Insert: 'Insert',
  };
  return named[raw] ?? null;
}
