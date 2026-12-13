import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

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
    <Tag className={cn('rounded-2xl border border-line/80 bg-surface shadow-card', className)}>
      {children}
    </Tag>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white shadow-sm hover:brightness-110 active:brightness-95 border border-transparent',
  secondary:
    'bg-surface text-ink border border-line hover:bg-elevated active:bg-elevated/80',
  subtle: 'bg-elevated text-ink border border-transparent hover:brightness-105',
  ghost: 'bg-transparent text-muted hover:text-ink hover:bg-elevated/70 border border-transparent',
  danger:
    'bg-transparent text-bad border border-bad/40 hover:bg-bad/10 focus-visible:outline-bad',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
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
        'inline-flex select-none items-center justify-center font-medium transition disabled:pointer-events-none disabled:opacity-45',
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
        'inline-flex h-9 w-9 items-center justify-center rounded-xl transition disabled:opacity-40',
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

export type BadgeTone = 'neutral' | 'accent' | 'good' | 'warn' | 'bad';

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-elevated text-muted border-line/70',
  accent: 'bg-accent-soft text-accent border-accent/30',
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
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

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
  const track = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
  const knob = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const travel = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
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
        'relative inline-flex shrink-0 items-center rounded-full border transition-colors',
        track,
        checked
          ? 'border-accent/50 bg-accent'
          : 'border-line bg-elevated hover:bg-line/70',
        disabled && 'opacity-40',
      )}
    >
      <span
        className={cn(
          'pointer-events-none ml-0.5 rounded-full bg-white shadow-sm transition-transform',
          knob,
          checked ? travel : 'translate-x-0',
        )}
      />
    </button>
  );
}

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
      className="inline-flex rounded-xl border border-line/70 bg-elevated p-0.5"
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
              'rounded-[10px] px-3 py-1.5 text-xs font-medium transition disabled:opacity-40',
              active
                ? 'bg-surface text-ink shadow-sm'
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
        'flex gap-4 py-3',
        stacked ? 'flex-col items-stretch' : 'items-center justify-between',
      )}
    >
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
          {title}
        </label>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      <div className={cn('shrink-0', stacked && 'w-full')}>{children}</div>
    </div>
  );
}

export function Divider(): JSX.Element {
  return <div className="my-2 h-px w-full bg-line/70" role="presentation" />;
}
