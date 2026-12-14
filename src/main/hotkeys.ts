import { globalShortcut } from 'electron';
import type { HotkeyRegistration, HotkeySettings, HotkeyStatus } from '@shared/types';

export interface HotkeyHandlers {
  toggle(): void;
  presentation(): void;
}

/**
 * Register (or re-register) Lumomamto's global shortcuts.
 *
 * Accelerators are user editable, so registration is attempted defensively:
 * invalid strings and shortcuts owned by other apps produce a visible error in
 * Settings instead of throwing.
 */
export function registerHotkeys(
  hotkeys: HotkeySettings,
  handlers: HotkeyHandlers,
): HotkeyStatus {
  globalShortcut.unregisterAll();
  return {
    toggle: registerOne('Keep-awake toggle', hotkeys.toggle, handlers.toggle),
    presentation: registerOne(
      'Presentation Mode',
      hotkeys.presentation,
      handlers.presentation,
    ),
  };
}

export function unregisterHotkeys(): void {
  globalShortcut.unregisterAll();
}

function registerOne(
  label: string,
  accelerator: string,
  handler: () => void,
): HotkeyRegistration {
  const trimmed = accelerator.trim();
  if (!trimmed) {
    return {
      accelerator: trimmed,
      registered: false,
      error: `${label} has no shortcut assigned.`,
    };
  }
  try {
    const registered = globalShortcut.register(trimmed, () => {
      try {
        handler();
      } catch {
        /* handler errors are reported elsewhere */
      }
    });
    return {
      accelerator: trimmed,
      registered,
      error: registered ? null : `${trimmed} is already in use by another app.`,
    };
  } catch {
    return {
      accelerator: trimmed,
      registered: false,
      error: `${trimmed} is not a valid Electron accelerator.`,
    };
  }
}
