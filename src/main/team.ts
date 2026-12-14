import dgram from 'node:dgram';
import { randomUUID } from 'node:crypto';
import { TEAM_BROADCAST_MS, TEAM_PEER_TTL_MS } from '@shared/defaults';
import type { TeamPeer, TeamSettings, TeamState } from '@shared/types';
import { logger } from './logger';

interface TeamPacket {
  v: 1;
  type: 'lumomamto-presence';
  id: string;
  name: string | null;
  active: boolean;
  reason: string | null;
  ts: number;
}

/**
 * IDEA 8 — Team Awake (opt-in, LAN only).
 *
 * A single UDP socket broadcasts small presence packets to 255.255.255.255.
 * There is no server, no internet, no persistence of peers. Every failure
 * (no NIC, port in use, firewall) is contained: Team Awake simply reports an
 * error state and the rest of Lumomamto keeps working.
 *
 * Privacy: broadcasts only happen while the screen is pinned awake, and a
 * display name is included only when the user explicitly enables sharing.
 */
export class TeamManager {
  private socket: dgram.Socket | null = null;
  private timer: NodeJS.Timeout | null = null;
  private peers = new Map<string, TeamPeer>();
  private readonly selfId = randomUUID();
  private settings: TeamSettings;
  private status: TeamState['status'] = 'off';
  private error: string | null = null;
  private active = false;
  private reason: string | null = null;
  private lastSentActive = false;
  private onChange: ((state: TeamState) => void) | null = null;

  constructor(settings: TeamSettings) {
    this.settings = { ...settings };
  }

  setOnChange(listener: ((state: TeamState) => void) | null): void {
    this.onChange = listener;
  }

  get state(): TeamState {
    const now = Date.now();
    this.prune(now);
    const peers = [...this.peers.values()]
      .filter((peer) => peer.active)
      .sort((a, b) => a.id.localeCompare(b.id));
    return {
      enabled: this.settings.enabled,
      status: this.status,
      peers,
      error: this.error,
      port: this.settings.port,
    };
  }

  configure(settings: TeamSettings): void {
    const restart =
      settings.enabled !== this.settings.enabled || settings.port !== this.settings.port;
    this.settings = { ...settings };
    if (restart) {
      this.stop();
      if (this.settings.enabled) this.start();
      this.emit();
      return;
    }
    this.emit();
  }

  start(): void {
    if (!this.settings.enabled || this.socket) return;
    try {
      const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      this.socket = socket;
      this.status = 'listening';
      this.error = null;

      socket.on('error', (error) => {
        logger.warn('team', 'UDP socket error', error);
        this.status = 'error';
        this.error = `LAN broadcast failed: ${error.message}`;
        this.teardownSocket();
        this.emit();
      });

      socket.on('message', (message, remote) => {
        this.handleMessage(message, remote.address);
      });

      socket.bind(this.settings.port, '0.0.0.0', () => {
        try {
          socket.setBroadcast(true);
        } catch (error) {
          logger.warn('team', 'could not enable broadcast', error);
        }
        this.status = 'listening';
        this.error = null;
        this.startBroadcastLoop();
        this.emit();
      });
    } catch (error) {
      logger.warn('team', 'could not start team socket', error);
      this.status = 'error';
      this.error = error instanceof Error ? error.message : String(error);
      this.teardownSocket();
      this.emit();
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.sendPresence(false);
    this.teardownSocket();
    this.status = 'off';
    this.error = null;
    this.peers.clear();
    this.emit();
  }

  setPresence(active: boolean, reason: string | null): void {
    const changed = active !== this.active;
    this.active = active;
    this.reason = active ? reason : null;
    if (!this.settings.enabled) return;
    if (changed) {
      this.sendPresence(active);
    }
  }

  private startBroadcastLoop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.prune(Date.now());
      if (this.active) this.sendPresence(true);
      else if (this.lastSentActive) this.sendPresence(false);
      this.emit();
    }, TEAM_BROADCAST_MS);
    this.timer.unref();
    if (this.active) this.sendPresence(true);
  }

  private sendPresence(active: boolean): void {
    const socket = this.socket;
    if (!socket) return;
    this.lastSentActive = active;
    const packet: TeamPacket = {
      v: 1,
      type: 'lumomamto-presence',
      id: this.selfId,
      name:
        this.settings.shareName && this.settings.displayName.trim().length > 0
          ? this.settings.displayName.trim().slice(0, 40)
          : null,
      active,
      reason: active ? (this.reason === null ? null : this.reason.slice(0, 120)) : null,
      ts: Date.now(),
    };
    try {
      const payload = Buffer.from(JSON.stringify(packet), 'utf8');
      socket.send(payload, 0, payload.length, this.settings.port, '255.255.255.255', (error) => {
        if (error) logger.debug('team', 'broadcast failed', error.message);
      });
    } catch (error) {
      logger.debug('team', 'broadcast threw', error);
    }
  }

  private handleMessage(message: Buffer, address: string): void {
    if (message.length === 0 || message.length > 2048) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(message.toString('utf8'));
    } catch {
      return;
    }
    if (!isTeamPacket(parsed)) return;
    if (parsed.id === this.selfId) return;
    if (Math.abs(Date.now() - parsed.ts) > 120_000) return;

    if (!parsed.active) {
      this.peers.delete(parsed.id);
      this.emit();
      return;
    }

    const peer: TeamPeer = {
      id: parsed.id,
      name: parsed.name,
      active: true,
      reason: parsed.reason,
      lastSeen: Date.now(),
    };
    this.peers.set(parsed.id, peer);
    logger.debug('team', `peer presence from ${address}`);
    this.emit();
  }

  private prune(now: number): void {
    for (const [id, peer] of this.peers) {
      if (now - peer.lastSeen > TEAM_PEER_TTL_MS) this.peers.delete(id);
    }
  }

  private teardownSocket(): void {
    const socket = this.socket;
    this.socket = null;
    if (!socket) return;
    try {
      socket.removeAllListeners();
      socket.close();
    } catch {
      /* already closed */
    }
  }

  private emit(): void {
    if (!this.onChange) return;
    try {
      this.onChange(this.state);
    } catch (error) {
      logger.warn('team', 'listener failed', error);
    }
  }
}

function isTeamPacket(value: unknown): value is TeamPacket {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    record.v === 1 &&
    record.type === 'lumomamto-presence' &&
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    record.id.length <= 64 &&
    typeof record.active === 'boolean' &&
    typeof record.ts === 'number' &&
    (record.name === null || typeof record.name === 'string') &&
    (record.reason === null || typeof record.reason === 'string')
  );
}
