import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeepPartial, LumomamtoStatus, Settings, Toast } from '@shared/types';
import { api } from './api';
import { errorMessage } from './cn';

export interface LumomamtoState {
  status: LumomamtoStatus | null;
  settings: Settings | null;
  error: string | null;
  loading: boolean;
  updateSettings: (patch: DeepPartial<Settings>) => Promise<Settings | null>;
  clearError: () => void;
}

export function useLumomamto(): LumomamtoState {
  const [status, setStatus] = useState<LumomamtoStatus | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [nextStatus, nextSettings] = await Promise.all([
          api.getStatus(),
          api.getSettings(),
        ]);
        if (cancelled) return;
        setStatus(nextStatus);
        setSettings(nextSettings);
      } catch (caught) {
        if (!cancelled) setError(errorMessage(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    const offStatus = api.onStatus((next) => setStatus(next));
    const offSettings = api.onSettings((next) => setSettings(next));
    return () => {
      cancelled = true;
      offStatus();
      offSettings();
    };
  }, []);

  const updateSettings = useCallback(
    async (patch: DeepPartial<Settings>): Promise<Settings | null> => {
      try {
        const next = await api.updateSettings(patch);
        setSettings(next);
        setError(null);
        return next;
      } catch (caught) {
        setError(errorMessage(caught));
        return null;
      }
    },
    [],
  );

  const clearError = useCallback(() => setError(null), []);

  return { status, settings, error, loading, updateSettings, clearError };
}

/** Local 1s countdown so the UI stays smooth even between IPC ticks. */
export function useCountdown(status: LumomamtoStatus | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  const expiresAt = status?.manual.expiresAt ?? null;
  const enabled = status?.manual.enabled ?? false;

  useEffect(() => {
    if (!enabled || expiresAt === null) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [enabled, expiresAt]);

  if (!enabled || expiresAt === null) return null;
  return Math.max(0, expiresAt - now);
}

export interface ToastApi {
  toasts: Toast[];
  dismiss: (id: string) => void;
}

export function useToasts(): ToastApi {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const off = api.onToast((toast) => {
      setToasts((previous) => [...previous, toast].slice(-3));
      const timer = window.setTimeout(() => dismiss(toast.id), 6500);
      timers.current.set(toast.id, timer);
    });
    const activeTimers = timers.current;
    return () => {
      off();
      for (const timer of activeTimers.values()) window.clearTimeout(timer);
      activeTimers.clear();
    };
  }, [dismiss]);

  return { toasts, dismiss };
}

export function useTheme(settings: Settings | null): void {
  useEffect(() => {
    if (!settings) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = (): void => {
      const resolved =
        settings.general.theme === 'system'
          ? media.matches
            ? 'dark'
            : 'light'
          : settings.general.theme;
      document.documentElement.dataset['theme'] = resolved;
      document.documentElement.style.colorScheme = resolved;
      document.documentElement.classList.toggle('hc', settings.general.highContrast);
      document.documentElement.classList.toggle('reduce-motion', settings.general.reduceMotion);
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings]);
}
