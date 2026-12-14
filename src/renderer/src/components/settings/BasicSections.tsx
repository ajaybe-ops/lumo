import { DEFAULT_SETTINGS, TIMER_MODE_LABELS } from '@shared/defaults';
import type { TimerMode } from '@shared/types';
import { Note, SettingsPanel, ToggleRow, HotkeyField, type SectionProps } from './Controls';
import { LabeledRow, Segmented } from '../ui';

export function GeneralSection({ settings, update }: SectionProps): JSX.Element {
  const general = settings.general;

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Appearance"
        description="A calm interface that follows your system by default."
        icon="sun"
      >
        <LabeledRow title="Theme" description="System follows macOS / Windows / desktop appearance.">
          <Segmented
            label="Theme"
            value={general.theme}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(theme) => void update({ general: { theme } })}
          />
        </LabeledRow>
        <ToggleRow
          title="High contrast"
          description="Stronger borders and text contrast for low-vision use."
          checked={general.highContrast}
          onChange={(highContrast) => void update({ general: { highContrast } })}
        />
        <ToggleRow
          title="Reduce motion"
          description="Disables the breathing glow and toast animations. Your OS setting is also respected."
          checked={general.reduceMotion}
          onChange={(reduceMotion) => void update({ general: { reduceMotion } })}
        />
      </SettingsPanel>

      <SettingsPanel
        title="Startup"
        description="Lumomamto lives in the tray, so it is always one click away."
        icon="power"
      >
        <ToggleRow
          title="Launch at login"
          description="Starts Lumomamto when you sign in. Applied by packaged builds (and via XDG autostart on Linux)."
          checked={general.launchAtLogin}
          onChange={(launchAtLogin) => void update({ general: { launchAtLogin } })}
        />
        <ToggleRow
          title="Start minimized"
          description="Open straight to the tray without showing the window."
          checked={general.startMinimized}
          onChange={(startMinimized) => void update({ general: { startMinimized } })}
        />
      </SettingsPanel>

      <SettingsPanel
        title="Notifications"
        description="Detector events and safety warnings."
        icon="info"
      >
        <ToggleRow
          title="Show notifications"
          description="Native notifications plus in-app toasts when a meeting, download or build is detected."
          checked={general.showNotifications}
          onChange={(showNotifications) => void update({ general: { showNotifications } })}
        />
        <ToggleRow
          title="Confirm before quitting while awake"
          description="Asks before quitting if the screen is currently pinned awake."
          checked={general.confirmQuitWhileAwake}
          onChange={(confirmQuitWhileAwake) =>
            void update({ general: { confirmQuitWhileAwake } })
          }
        />
      </SettingsPanel>

      <Note>
        Lumomamto is fully offline. There is no telemetry, no account, and no outbound internet
        request. The only optional network use is the LAN-only Team Awake broadcast, which is off
        by default.
      </Note>
    </div>
  );
}

export function TimersSection({ status, settings, update }: SectionProps): JSX.Element {
  const pow = settings.proofOfWork.enabled;
  const modes: TimerMode[] = ['15m', '30m', '1h', '2h', 'infinite'];

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Default timer"
        description="Used by the big toggle, tray and global hotkey."
        icon="clock"
      >
        <LabeledRow
          title="When I turn Lumomamto on"
          description={
            pow
              ? '“Until I turn it off” is unavailable while Proof-of-Work is enabled.'
              : 'Pick a sensible default. You can always choose another duration in the app.'
          }
        >
          <Segmented
            label="Default timer"
            value={settings.timer.defaultMode}
            options={modes.map((mode) => ({
              value: mode,
              label: mode === 'infinite' ? '∞' : mode,
              disabled: mode === 'infinite' && pow,
              title: TIMER_MODE_LABELS[mode],
            }))}
            onChange={(defaultMode) => void update({ timer: { defaultMode } })}
          />
        </LabeledRow>
        <Note>
          “∞” is disabled while Proof-of-Work is on, so Lumomamto can release the screen when you walk
          away. Infinite timers survive restarts; finite timers auto-release at zero.
        </Note>
      </SettingsPanel>

      <SettingsPanel
        title="Global shortcuts"
        description="Work even when Lumomamto is hidden in the tray."
        icon="power"
        footer={
          <p className="text-[10px] text-muted">
            If a shortcut is already owned by another app, Windows/macOS will reject it and Lumomamto
            shows the conflict above. Press Esc while recording to cancel.
          </p>
        }
      >
        <HotkeyField
          label="Keep-awake toggle"
          accelerator={status.hotkeys.toggle.accelerator}
          registered={status.hotkeys.toggle.registered}
          error={status.hotkeys.toggle.error}
          onCommit={(toggle) => void update({ hotkeys: { toggle } })}
          onReset={() =>
            void update({ hotkeys: { toggle: DEFAULT_SETTINGS.hotkeys.toggle } })
          }
        />
        <HotkeyField
          label="Presentation Mode"
          accelerator={status.hotkeys.presentation.accelerator}
          registered={status.hotkeys.presentation.registered}
          error={status.hotkeys.presentation.error}
          onCommit={(presentation) => void update({ hotkeys: { presentation } })}
          onReset={() =>
            void update({ hotkeys: { presentation: DEFAULT_SETTINGS.hotkeys.presentation } })
          }
        />
      </SettingsPanel>

      <SettingsPanel title="How timers behave" icon="info">
        <div className="space-y-2 py-3 text-xs leading-relaxed text-muted">
          <p>
            A running timer is reference-counted against smart triggers: if a meeting ends but
            your timer still has time left, the screen stays awake.
          </p>
          <p>
            When the timer reaches zero, Lumomamto releases its lock immediately and lets the OS resume
            normal sleep behaviour. No daemon keeps running afterwards.
          </p>
        </div>
      </SettingsPanel>
    </div>
  );
}
