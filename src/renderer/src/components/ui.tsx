import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

/* --------------------------------------------------------------------------
   Surfaces
   -------------------------------------------------------------------------- */

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}): JSX.Element {
  return (
    <Tag
      className={cn(
        'rounded-xl2 border border-line/70 bg-surface/85 shadow-card backdrop-blur-sm',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/* --------------------------------------------------------------------------
   Buttons
   -------------------------------------------------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'aurora-fill text-onaurora border border-transparent shadow-sm hover:shadow-glow hover:brightness-[1.06] active:brightness-95',
  secondary:
    'bg-elevated/70 text-ink border border-line/80 hover:border-lineStrong/70 hover:bg-elevated active:bg-elevated/70',
  subtle: 'bg-elevated/45 text-ink border border-transparent hover:bg-elevated/80',
  ghost:
    'bg-transparent text-muted border border-transparent hover:bg-elevated/60 hover:text-ink',
  danger:
    'bg-transparent text-bad border border-bad/35 hover:bg-bad/10 hover:border-bad/60',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-10 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-[13px] gap-2 rounded-xl',
  lg: 'h-12 px-5 text-sm gap-2 rounded-xl',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}): JSX.Element {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex select-none items-center justify-center font-medium transition duration-200 ease-expo disabled:pointer-events-none disabled:opacity-45',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  className,
  variant = 'ghost',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  variant?: ButtonVariant;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-xl transition duration-200 ease-expo disabled:opacity-40',
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

/* --------------------------------------------------------------------------
   Badges & keycaps
   -------------------------------------------------------------------------- */

export type BadgeTone = 'neutral' | 'accent' | 'good' | 'warn' | 'bad';

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-elevated/70 text-muted border-line/70',
  accent: 'bg-accentSoft text-accent border-accent/30',
  good: 'bg-good/10 text-good border-good/30',
  warn: 'bg-warn/10 text-warn border-warn/30',
  bad: 'bg-bad/10 text-bad border-bad/30',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}): JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }): JSX.Element {
  return <kbd className="keycap">{children}</kbd>;
}

/* --------------------------------------------------------------------------
   Switch
   -------------------------------------------------------------------------- */

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  size = 'md',
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  id?: string;
}): JSX.Element {
  const track = size === 'sm' ? 'h-4 w-7' : 'h-5 w-9';
  const knob = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  const travel = size === 'sm' ? 'translate-x-3' : 'translate-x-4';
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-10 shrink-0 items-center rounded-full px-0 focus-visible:outline-offset-4',
        'disabled:opacity-40',
      )}
    >
      <span
        className={cn(
          'relative inline-flex items-center rounded-full border transition-colors duration-200 ease-expo',
          track,
          checked
            ? 'border-aurora1/50 bg-aurora1/90'
            : 'border-line bg-inset hover:border-lineStrong/70',
        )}
      >
        <span
          className={cn(
            'pointer-events-none ml-0.5 rounded-full bg-white shadow-sm ring-1 ring-black/15 transition-transform duration-200 ease-spring',
            knob,
            checked ? travel : 'translate-x-0',
          )}
        />
      </span>
    </button>
  );
}

/* --------------------------------------------------------------------------
   Segmented control
   -------------------------------------------------------------------------- */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled = false,
}: {
  value: T;
  options: Array<{ value: T; label: string; disabled?: boolean; title?: string }>;
  onChange: (next: T) => void;
  label: string;
  disabled?: boolean;
}): JSX.Element {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-xl border border-line/60 bg-inset/70 p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled || option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-9 rounded-[10px] px-3 text-xs font-medium transition duration-200 ease-expo disabled:opacity-40',
              active
                ? 'bg-elevated text-ink shadow-sm ring-1 ring-line/70'
                : 'text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Rows
   -------------------------------------------------------------------------- */

export function LabeledRow({
  title,
  description,
  htmlFor,
  children,
  stacked = false,
}: {
  title: string;
  description?: string;
  htmlFor?: string;
  children: ReactNode;
  stacked?: boolean;
}): JSX.Element {
  return (
    <div
      className={cn(
        'flex gap-4 py-3.5',
        stacked ? 'flex-col items-stretch' : 'items-center justify-between',
      )}
    >
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink">
          {title}
        </label>
        {description ? (
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      <div className={cn('shrink-0', stacked && 'w-full')}>{children}</div>
    </div>
  );
}

export function Divider(): JSX.Element {
  return <div className="my-2 h-px w-full bg-line/60" role="presentation" />;
}

/* --------------------------------------------------------------------------
   Progress
   -------------------------------------------------------------------------- */

export function ProgressBar({
  value,
  className,
  label,
}: {
  value: number;
  className?: string;
  label?: string;
}): JSX.Element {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className={cn('h-1 w-full overflow-hidden rounded-pill bg-line/50', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <div
        className="aurora-fill h-full rounded-pill transition-[width] duration-500 ease-expo"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
