import { formatLongDuration } from '@shared/format';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { Icon } from '../Icon';
import { Button, LabeledRow } from '../ui';
import {
  Note,
  NumberField,
  SettingsPanel,
  TextListEditor,
  ToggleRow,
  type SectionProps,
} from './Controls';

function DetectorLine({
  active,
  available,
  detail,
}: {
  active: boolean;
  available: boolean;
  detail: string | null;
}): JSX.Element {
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <span className="text-xs text-muted">Right now</span>
      <span className="max-w-[70%] text-right text-xs leading-relaxed">
        <span
          className={cn(
            'font-medium',
            !available ? 'text-warn' : active ? 'text-good' : 'text-muted',
          )}
        >
          {!available ? 'Unavailable' : active ? 'Active' : 'Quiet'}
        </span>
        {detail ? <span className="text-muted"> — {detail}</span> : null}
      </span>
    </div>
  );
}

export function MeetingSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.meeting;
  const detector = status.detectors.find((entry) => entry.id === 'meeting');

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Meeting Guardian"
        description="Keeps the screen awake while you are on a call, then lets go automatically."
        icon="mic"
      >
        <ToggleRow
          title="Enable Meeting Guardian"
          description="Watches conferencing apps and, where available, microphone/camera activity."
          checked={config.enabled}
          onChange={(enabled) => void update({ meeting: { enabled } })}
        />
        <ToggleRow
          title="Use microphone & camera signals"
          description="Best-effort OS probes. If a probe is unavailable Lumomamto falls back to process detection."
          checked={config.audioSignals}
          onChange={(audioSignals) => void update({ meeting: { audioSignals } })}
        />
        {detector?.note ? <Note tone="warn">{detector.note}</Note> : null}
        <DetectorLine
          active={detector?.active ?? false}
          available={detector?.available ?? true}
          detail={detector?.detail ?? null}
        />
      </SettingsPanel>

      <SettingsPanel
        title="Meeting apps"
        description="One process name per line. Matching is case-insensitive and token-aware."
        icon="terminal"
      >
        <TextListEditor
          label="Watched processes"
          description="Add your own conferencing client if it is not listed."
          values={config.processNames}
          placeholder="zoom.us&#10;msteams&#10;webex"
          rows={7}
          onCommit={(processNames) => void update({ meeting: { processNames } })}
        />
      </SettingsPanel>

      <Note>
        Browser calls (Google Meet, Teams web) are detected when the microphone is in use while a
        browser is running. Lumomamto never records audio or video, and it does not request microphone
        permission itself.
      </Note>
    </div>
  );
}

export function DownloadSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.download;
  const detector = status.detectors.find((entry) => entry.id === 'download');
  const primary = detector?.reason ?? null;

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Download Buddy"
        description="Notices large files that are still growing and keeps the screen on until they settle."
        icon="download"
      >
        <ToggleRow
          title="Enable Download Buddy"
          description="Scans the folders below every few seconds."
          checked={config.enabled}
          onChange={(enabled) => void update({ download: { enabled } })}
        />
        <LabeledRow
          title="Minimum file size"
          description="Only transfers at least this large count."
        >
          <NumberField
            label="Minimum file size in MB"
            value={config.minSizeMB}
            min={1}
            max={102400}
            suffix="MB"
            onCommit={(minSizeMB) => void update({ download: { minSizeMB } })}
          />
        </LabeledRow>
        <LabeledRow
          title="Growth window"
          description="A file counts as growing if it changed within this window."
        >
          <NumberField
            label="Growth window seconds"
            value={config.growthWindowSec}
            min={2}
            max={120}
            suffix="sec"
            onCommit={(growthWindowSec) => void update({ download: { growthWindowSec } })}
          />
        </LabeledRow>
        <LabeledRow
          title="Settle time"
          description="Keep the lock for a grace period after the last write, so the release is not jumpy."
        >
          <NumberField
            label="Settle time seconds"
            value={config.settleSec}
            min={5}
            max={600}
            suffix="sec"
            onCommit={(settleSec) => void update({ download: { settleSec } })}
          />
        </LabeledRow>
        <DetectorLine
          active={detector?.active ?? false}
          available={detector?.available ?? true}
          detail={primary ?? detector?.detail ?? null}
        />
      </SettingsPanel>

      <SettingsPanel
        title="Watched folders"
        description="One absolute path or ~/relative path per line."
        icon="folder"
      >
        <TextListEditor
          label="Folders"
          description="Add a second drive or a project folder if you download there."
          values={config.folders}
          placeholder="~/Downloads&#10;~/Desktop"
          rows={4}
          onCommit={(folders) => void update({ download: { folders } })}
        />
        <Note>
          Partial downloads (.crdownload, .part, .tmp) are handled the same way: size + recent
          writes. Files are not opened or inspected, only stat&apos;ed.
          {detector?.detail && detector.active
            ? ` Currently: ${detector.detail}.`
            : ''}
        </Note>
      </SettingsPanel>
    </div>
  );
}

export function ProcessSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.process;
  const detector = status.detectors.find((entry) => entry.id === 'process');

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Compile Keeper"
        description="Stays awake while a build, render, sync or container job is running."
        icon="terminal"
      >
        <ToggleRow
          title="Enable Compile Keeper"
          description="Polls the process list a few times per minute using no shell."
          checked={config.enabled}
          onChange={(enabled) => void update({ process: { enabled } })}
        />
        <DetectorLine
          active={detector?.active ?? false}
          available={detector?.available ?? true}
          detail={detector?.detail ?? null}
        />
      </SettingsPanel>

      <SettingsPanel
        title="Job allow-list"
        description="One process or command fragment per line."
        icon="terminal"
      >
        <TextListEditor
          label="Watched processes"
          description="Multi-word entries match command lines (for example “go build”)."
          values={config.allowList}
          placeholder={'npm\ncargo\ndocker\nffmpeg'}
          rows={9}
          onCommit={(allowList) => void update({ process: { allowList } })}
        />
        <Note>
          Matching is token-aware, so <span className="font-mono">make</span> does not match
          <span className="font-mono"> makefile-helper</span>. Docker Desktop&apos;s background
          daemon is ignored; only <span className="font-mono">docker build/run/compose/…</span>
          counts. See README for an optional shell-hook helper.
        </Note>
      </SettingsPanel>
    </div>
  );
}

export function PresentationSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.presentation;
  const active = status.presentation;

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Presentation Mode"
        description="One switch for demos: block display sleep and dimming, suppress the screensaver, and optionally silence notifications."
        icon="screen"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-sm font-medium">
              {active ? 'Presentation Mode is on' : 'Presentation Mode is off'}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Shortcut: <span className="font-mono">{status.hotkeys.presentation.accelerator}</span>
              {status.hotkeys.presentation.registered ? '' : ' (not registered)'}
            </p>
          </div>
          <Button
            variant={active ? 'subtle' : 'primary'}
            onClick={() => {
              void (active ? api.stopPresentation() : api.startPresentation());
            }}
          >
            <Icon name="screen" className="h-4 w-4" />
            {active ? 'End Presentation' : 'Start Presentation'}
          </Button>
        </div>
        <ToggleRow
          title="Disable the screensaver"
          description="macOS writes idleTime 0 and restores it; Windows uses SystemParametersInfo. Linux relies on the idle inhibitor."
          checked={config.disableScreensaver}
          onChange={(disableScreensaver) => void update({ presentation: { disableScreensaver } })}
        />
        <ToggleRow
          title="Enable Do Not Disturb"
          description="Uses public OS mechanisms only; see the platform note below."
          checked={config.doNotDisturb}
          onChange={(doNotDisturb) => void update({ presentation: { doNotDisturb } })}
        />
        {status.platform === 'darwin' ? (
          <Note>
            macOS Focus needs two Shortcuts named “Lumomamto Presentation On” and “Lumomamto Presentation
            Off” that set Focus. Create them once in Shortcuts and Lumomamto will run them.
          </Note>
        ) : status.platform === 'win32' ? (
          <Note tone="warn">
            Windows has no public API to toggle Focus Assist. Lumomamto will say so instead of changing
            your notification settings silently. Enable Focus Assist manually if you need it.
          </Note>
        ) : (
          <Note>
            On Linux, Do Not Disturb uses GNOME&apos;s notification banners setting. Other desktops
            may not support it; Lumomamto reports the limitation instead of failing.
          </Note>
        )}
      </SettingsPanel>

      <Note>
        Presentation Mode is independent from the manual timer. Its lock is released when you end
        presentation, on app quit, or — as a safety override — when the battery guard triggers.
      </Note>
    </div>
  );
}

export function BatterySection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.battery;
  const battery = status.battery;

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Battery guard"
        description="Never sacrifice the rest of your battery just because a toggle was left on."
        icon="battery"
      >
        <ToggleRow
          title="Enable Battery guard"
          description="Only applies when you are unplugged. AC power always ignores the rule."
          checked={config.enabled}
          onChange={(enabled) => void update({ battery: { enabled } })}
        />
        <LabeledRow
          title="Release below"
          description="A warning toast appears shortly before the threshold."
        >
          <NumberField
            label="Battery threshold percent"
            value={config.thresholdPercent}
            min={5}
            max={90}
            suffix="%"
            onCommit={(thresholdPercent) => void update({ battery: { thresholdPercent } })}
          />
        </LabeledRow>
        <div className="flex items-center justify-between py-3 text-xs">
          <span className="text-muted">Current reading</span>
          <span className="font-medium">
            {!battery.available
              ? 'Unavailable'
              : `${battery.percent ?? '—'}% · ${
                  battery.source === 'ac'
                    ? 'on power'
                    : battery.charging
                      ? 'charging'
                      : 'on battery'
                }`}
          </span>
        </div>
        <div className="flex items-center justify-between py-3 text-xs">
          <span className="text-muted">Rule state</span>
          <span
            className={cn(
              'font-medium',
              status.decision.battery.stage === 'release'
                ? 'text-warn'
                : status.decision.battery.stage === 'warning'
                  ? 'text-warn'
                  : 'text-muted',
            )}
          >
            {status.decision.battery.detail}
          </span>
        </div>
      </SettingsPanel>

      <Note>
        When the guard fires, Lumomamto releases the system lock but remembers what was on. Plugging
        back in restores the previous state without you having to flip switches again.
      </Note>
    </div>
  );
}

export function PowSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.proofOfWork;
  const detector = status.detectors.find((entry) => entry.id === 'activity');
  const idle = status.idleSeconds;
  const report = status.decision.proofOfWork;

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Proof-of-Work"
        description="Only keep the screen awake while you are actually here."
        icon="activity"
      >
        <ToggleRow
          title="Enable Proof-of-Work"
          description="If there is no keyboard or mouse input for the threshold, release the lock."
          checked={config.enabled}
          onChange={(enabled) => void update({ proofOfWork: { enabled } })}
        />
        <LabeledRow
          title="Idle threshold"
          description="Measured by the OS idle clock, not an internal timer."
        >
          <NumberField
            label="Idle minutes"
            value={config.idleMinutes}
            min={1}
            max={120}
            suffix="min"
            onCommit={(idleMinutes) => void update({ proofOfWork: { idleMinutes } })}
          />
        </LabeledRow>
        <ToggleRow
          title="Let real work override the idle rule"
          description="A running compile, download or meeting keeps the screen awake even if you are not touching the keyboard."
          checked={config.allowDetectorOverride}
          onChange={(allowDetectorOverride) =>
            void update({ proofOfWork: { allowDetectorOverride } })
          }
        />
        <div className="flex items-center justify-between py-3 text-xs">
          <span className="text-muted">Current idle</span>
          <span className="font-medium">
            {idle === null ? 'Unavailable' : formatLongDuration(idle * 1000)}
          </span>
        </div>
        <div className="flex items-center justify-between py-3 text-xs">
          <span className="text-muted">Override</span>
          <span className={cn('font-medium', report.triggered ? 'text-warn' : 'text-muted')}>
            {report.triggered
              ? 'Released — you stepped away'
              : report.overriddenBy
                ? `Held by ${report.overriddenBy}`
                : 'Watching'}
          </span>
        </div>
        {detector?.note ? <Note tone="warn">{detector.note}</Note> : null}
      </SettingsPanel>

      <Note>
        Proof-of-Work disables the “Until I turn it off” timer. A finite timer keeps counting while
        you are away; when you return, the screen can stay awake again if time remains.
      </Note>
    </div>
  );
}


