import { formatClock } from '@shared/format';
import { cn } from '../../lib/cn';
import { Icon } from '../Icon';
import { LabeledRow } from '../ui';
import {
  Note,
  NumberField,
  SettingsPanel,
  TextField,
  ToggleRow,
  type SectionProps,
} from './Controls';

export function TeamSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.team;
  const team = status.team;

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Team Awake"
        description="Optional LAN-only presence. Off by default, no server, no internet."
        icon="users"
      >
        <ToggleRow
          title="Enable Team Awake"
          description="Broadcasts a tiny UDP presence packet to your local network while the screen is pinned awake."
          checked={config.enabled}
          onChange={(enabled) => void update({ team: { enabled } })}
        />
        <ToggleRow
          title="Share my display name"
          description="When off, teammates only see an anonymous Lumomamto id. Nothing leaves your subnet."
          checked={config.shareName}
          onChange={(shareName) => void update({ team: { shareName } })}
          disabled={!config.enabled}
        />
        <LabeledRow
          title="Display name"
          description="Shown to teammates only if sharing is enabled."
        >
          <TextField
            label="Team display name"
            value={config.displayName}
            placeholder="Alice"
            maxLength={40}
            disabled={!config.enabled || !config.shareName}
            onCommit={(displayName) => void update({ team: { displayName } })}
          />
        </LabeledRow>
        <LabeledRow
          title="UDP port"
          description="All teammates must use the same port. Change it if 41234 is taken."
        >
          <NumberField
            label="Team UDP port"
            value={config.port}
            min={1024}
            max={65535}
            suffix="udp"
            onCommit={(port) => void update({ team: { port } })}
          />
        </LabeledRow>
        <div className="flex items-start justify-between gap-3 py-3 text-xs">
          <span className="text-muted">Network status</span>
          <span className="text-right">
            <span
              className={cn(
                'font-medium',
                team.status === 'listening'
                  ? 'text-good'
                  : team.status === 'error'
                    ? 'text-warn'
                    : 'text-muted',
              )}
            >
              {team.status === 'listening'
                ? `Listening on UDP ${team.port}`
                : team.status === 'error'
                  ? 'Unavailable'
                  : 'Off'}
            </span>
            {team.error ? (
              <span className="mt-0.5 block text-[11px] text-warn">{team.error}</span>
            ) : null}
          </span>
        </div>
      </SettingsPanel>

      <SettingsPanel
        title="Pinned awake on your LAN"
        description="Peers appear while their screen is held awake and disappear within 20 seconds."
        icon="users"
      >
        {team.peers.length === 0 ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted">
            <Icon name="users" className="h-4 w-4 opacity-60" />
            <span>
              {config.enabled
                ? 'No teammates detected yet.'
                : 'Team Awake is off. Turn it on to see local peers.'}
            </span>
          </div>
        ) : (
          <ul className="divide-y divide-line/60">
            {team.peers.map((peer) => (
              <li key={peer.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">
                    {peer.name ?? `Lumomamto (${peer.id.slice(0, 4)})`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {peer.reason ?? 'Screen pinned awake'}
                  </p>
                </div>
                <span className="shrink-0 text-[10px] text-muted">
                  {formatClock(peer.lastSeen)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SettingsPanel>

      <Note>
        Privacy by design: opt-in only, broadcast-only while awake, no persistence of peers, no
        names unless explicitly shared, and no external servers. On networks that block broadcast
        (or with no network), the rest of Lumomamto keeps working normally.
      </Note>
    </div>
  );
}
