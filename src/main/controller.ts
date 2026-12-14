import { app, powerMonitor, powerSaveBlocker } from 'electron';
import { randomUUID } from 'node:crypto';
import { DEFAULT_SETTINGS } from '@shared/defaults';
import { formatLongDuration } from '@shared/format';
import { evaluateRules, sortDetectors } from '@shared/ruleEngine';
import { hasExpired, restoreManual, startManual, stopManual, tickManual } from '@shared/timer';
import type {
  DeepPartial,
  DetectorSnapshot,
  HotkeySettings,
  HotkeyStatus,
  LumomamtoStatus,
  ManualState,
  Settings,
  TeamState,
  TimerMode,
  Toast,
  ToastKind,
} from '@shared/types';
import { createPowerBackend } from './power';
import { PowerLockManager } from './core/PowerLockManager';
import { ActivityDetector } from './detectors/ActivityDetector';
import { BatteryDetector } from './detectors/BatteryDetector';
import { DownloadDetector } from './detectors/DownloadDetector';
import { MeetingDetector } from './detectors/MeetingDetector';
import { ProcessDetector } from './detectors/ProcessDetector';
import { ScheduleDetector } from './detectors/ScheduleDetector';
import { PresentationMode } from './presentation';
import { TeamManager } from './team';
import { readManual, readSettings, writeManual, writeSettings } from './store';
import { applySettingsPatch } from './util/settings';
import { logger } from './logger';

export interface ControllerHooks {
  broadcastStatus(status: LumomamtoStatus): void;
  broadcastSettings(settings: Settings): void;
  pushToast(toast: Toast): void;
  onTrayUpdate(status: LumomamtoStatus): void;
  registerHotkeys(hotkeys: HotkeySettings): HotkeyStatus;
  applyLaunchAtLogin(enabled: boolean): void;
}

/**
 * Lumomamto's brain.
 *
 * Owns the single source of truth (settings + manual timer + presentation),
 * polls detectors, evaluates the pure rule engine once per second, and drives
 * exactly one reference-counted power lock.
 */
export class LumomamtoController {
  private settings: Settings;
  private manual: ManualState;
  private readonly meeting: MeetingDetector;
  private readonly download: DownloadDetector;
  private readonly process: ProcessDetector;
  private readonly activity: ActivityDetector;
  private readonly schedule: ScheduleDetector;
  private readonly battery: BatteryDetector;
  private readonly team: TeamManager;
  private readonly presentation = new PresentationMode();
  private readonly lock: PowerLockManager;
  private readonly hooks: ControllerHooks;

  private hotkeys: HotkeyStatus;
  private ticker: NodeJS.Timeout | null = null;
  private presentationSince: number | null = null;
  private awakeSince: number | null = null;
  private lastAwake = false;
  private lastLockAwake = false;
  private lastLockReason = '';
  private lastBatteryStage: string | null = null;
  private lastPowTriggered = false;
  private lastActive = new Map<string, boolean>();
  private disposed = false;
  private initialized = false;
  private suspended = false;

  constructor(hooks: ControllerHooks) {
    this.hooks = hooks;
    this.settings = readSettings();
    this.manual = restoreManual(readManual(), Date.now());

    const detectorLog = (message: string, meta?: unknown): void =>
      logger.warn('detectors', message, meta);

    this.meeting = new MeetingDetector(this.settings, detectorLog);
    this.download = new DownloadDetector(this.settings, detectorLog);
    this.process = new ProcessDetector(this.settings, detectorLog);
    this.activity = new ActivityDetector(this.settings, detectorLog);
    this.schedule = new ScheduleDetector(this.settings, detectorLog);
    this.battery = new BatteryDetector(this.settings, detectorLog);
    this.team = new TeamManager(this.settings.team);

    const backend = createPowerBackend();
    let fallbackId: number | null = null;
    this.lock = new PowerLockManager(backend, {
      onError: (message) => {
        logger.error('power', message);
        this.toast('error', 'Power control problem', message);
      },
      fallbackStart: () => {
        if (fallbackId === null) {
          fallbackId = powerSaveBlocker.start('prevent-display-sleep');
        }
      },
      fallbackStop: () => {
        if (fallbackId !== null) {
          powerSaveBlocker.stop(fallbackId);
          fallbackId = null;
        }
      },
    });

    this.hotkeys = {
      toggle: { accelerator: this.settings.hotkeys.toggle, registered: false, error: null },
      presentation: {
        accelerator: this.settings.hotkeys.presentation,
        registered: false,
        error: null,
      },
    };

    for (const detector of this.allDetectors()) {
      detector.setOnChange((snapshot) => this.handleDetectorChange(snapshot));
    }

    this.team.setOnChange((state) => {
      this.handleTeamChange(state);
    });
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    this.hotkeys = this.hooks.registerHotkeys(this.settings.hotkeys);
    this.reportHotkeyFailures();
    this.hooks.applyLaunchAtLogin(this.settings.general.launchAtLogin);

    for (const detector of this.allDetectors()) {
      detector.start();
    }
    this.team.start();

    powerMonitor.on('suspend', this.onSuspend);
    powerMonitor.on('resume', this.onResume);
    powerMonitor.on('on-battery', this.onPowerSourceChange);
    powerMonitor.on('on-ac', this.onPowerSourceChange);

    await Promise.all([
      this.schedule.refresh(),
      this.battery.refresh(),
      this.activity.refresh(),
    ]);

    this.recompute(Date.now());
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  get status(): LumomamtoStatus {
    return this.buildStatus(Date.now());
  }

  getSettings(): Settings {
    return this.settings;
  }

  updateSettings(patch: DeepPartial<Settings>): Settings {
    const previous = this.settings;
    const next = applySettingsPatch(previous, patch);
    this.settings = next;
    writeSettings(next);

    if (next.general.launchAtLogin !== previous.general.launchAtLogin) {
      this.hooks.applyLaunchAtLogin(next.general.launchAtLogin);
    }

    if (JSON.stringify(next.hotkeys) !== JSON.stringify(previous.hotkeys)) {
      this.hotkeys = this.hooks.registerHotkeys(next.hotkeys);
      this.reportHotkeyFailures();
    }

    for (const detector of this.allDetectors()) {
      detector.configure(next);
    }
    this.team.configure(next.team);

    if (
      next.proofOfWork.enabled &&
      this.manual.enabled &&
      this.manual.mode === 'infinite'
    ) {
      this.manual = startManual('2h', Date.now());
      writeManual(this.manual);
      this.toast(
        'warning',
        'Timer capped to 2 hours',
        'Proof-of-Work mode is on, so "Until I turn it off" is disabled.',
      );
    }

    if (next.battery.enabled !== previous.battery.enabled) {
      void this.battery.refresh();
    }

    this.hooks.broadcastSettings(next);
    this.recompute(Date.now());
    logger.info('settings', 'settings updated');
    return next;
  }

  resetSettings(): Settings {
    this.settings = applySettingsPatch(DEFAULT_SETTINGS, {});
    writeSettings(this.settings);
    for (const detector of this.allDetectors()) detector.configure(this.settings);
    this.team.configure(this.settings.team);
    this.hooks.broadcastSettings(this.settings);
    this.recompute(Date.now());
    return this.settings;
  }

  async setManualEnabled(enabled: boolean): Promise<LumomamtoStatus> {
    if (!enabled) {
      this.manual = stopManual(this.manual.mode);
      writeManual(this.manual);
      this.recompute(Date.now());
      return this.status;
    }

    const mode = this.guardInfiniteMode(this.manual.mode);
    this.manual = startManual(mode, Date.now());
    writeManual(this.manual);
    logger.info('timer', `manual keep-awake started (${mode})`);
    this.recompute(Date.now());
    return this.status;
  }

  async setTimer(mode: TimerMode): Promise<LumomamtoStatus> {
    const safeMode = this.guardInfiniteMode(mode);
    this.manual = startManual(safeMode, Date.now());
    writeManual(this.manual);
    logger.info('timer', `timer set to ${safeMode}`);
    this.recompute(Date.now());
    return this.status;
  }

  /** Extend the current timer (tray +15/+30/+60) or start one. */
  async extendTimer(minutes: number): Promise<LumomamtoStatus> {
    const safeMinutes = Math.max(1, Math.min(24 * 60, Math.round(minutes)));
    if (this.manual.enabled && this.manual.expiresAt !== null) {
      const expiresAt = Math.max(Date.now(), this.manual.expiresAt) + safeMinutes * 60_000;
      this.manual = {
        ...this.manual,
        expiresAt,
        remainingMs: Math.max(0, expiresAt - Date.now()),
      };
      writeManual(this.manual);
      this.toast('info', `Added ${safeMinutes} minutes`, 'Your timer has been extended.');
    } else if (this.manual.enabled) {
      this.toast('info', 'Already unlimited', 'Lumomamto is set to stay awake until you turn it off.');
    } else {
      const mode: TimerMode =
        safeMinutes === 15
          ? '15m'
          : safeMinutes === 30
            ? '30m'
            : safeMinutes === 60
              ? '1h'
              : safeMinutes === 120
                ? '2h'
                : 'infinite';
      this.manual =
        mode === 'infinite'
          ? { ...startManual('2h', Date.now()), mode: 'infinite', expiresAt: null, remainingMs: null }
          : startManual(mode, Date.now());
      writeManual(this.manual);
      this.toast('success', 'Screen stays awake', `${safeMinutes} minutes added.`);
    }
    this.recompute(Date.now());
    return this.status;
  }

  async toggle(): Promise<LumomamtoStatus> {
    const on = this.manual.enabled || this.presentation.isActive;
    if (on) {
      if (this.presentation.isActive) await this.stopPresentation();
      if (this.manual.enabled) {
        this.manual = stopManual(this.manual.mode);
        writeManual(this.manual);
      }
      this.recompute(Date.now());
      return this.status;
    }
    this.manual = startManual(
      this.guardInfiniteMode(this.settings.timer.defaultMode),
      Date.now(),
    );
    writeManual(this.manual);
    this.recompute(Date.now());
    return this.status;
  }

  async startPresentation(): Promise<LumomamtoStatus> {
    if (!this.presentation.isActive) {
      const notes = await this.presentation.start(this.settings.presentation);
      this.presentationSince = Date.now();
      this.toast(
        'success',
        'Presentation Mode on',
        'Display sleep and screensaver are blocked.',
      );
      for (const note of notes) this.toast('warning', 'Presentation limitation', note);
      logger.info('presentation', 'started', notes);
    }
    this.recompute(Date.now());
    return this.status;
  }

  async stopPresentation(): Promise<LumomamtoStatus> {
    if (this.presentation.isActive) {
      await this.presentation.stop(this.settings.presentation);
      this.presentationSince = null;
      this.toast('info', 'Presentation Mode off', 'Normal power settings restored.');
      logger.info('presentation', 'stopped');
    }
    this.recompute(Date.now());
    return this.status;
  }

  async shutdown(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;

    if (this.ticker) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
    powerMonitor.off('suspend', this.onSuspend);
    powerMonitor.off('resume', this.onResume);
    powerMonitor.off('on-battery', this.onPowerSourceChange);
    powerMonitor.off('on-ac', this.onPowerSourceChange);

    for (const detector of this.allDetectors()) {
      try {
        detector.stop();
      } catch (error) {
        logger.warn('shutdown', 'detector stop failed', error);
      }
    }
    this.team.stop();

    if (this.presentation.isActive) {
      try {
        await this.presentation.stop(this.settings.presentation);
      } catch (error) {
        logger.warn('shutdown', 'presentation stop failed', error);
      }
    }

    await Promise.race([
      this.lock.releaseAll(),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
    this.lock.killNow();
    this.lastLockAwake = false;
    logger.info('power', 'lock released on shutdown');
  }

  /** Crash/exit path: no awaits, synchronous best effort. */
  killPowerLock(): void {
    this.disposed = true;
    if (this.ticker) clearInterval(this.ticker);
    this.lock.killNow();
  }

  private allDetectors(): Array<
    | MeetingDetector
    | DownloadDetector
    | ProcessDetector
    | ActivityDetector
    | ScheduleDetector
    | BatteryDetector
  > {
    return [
      this.meeting,
      this.download,
      this.process,
      this.activity,
      this.schedule,
      this.battery,
    ];
  }

  private readonly onSuspend = (): void => {
    logger.info('power', 'OS suspend — releasing lock');
    // Never re-acquire between the suspend event and the actual sleep. The
    // flag makes recompute() observe the released state without grabbing the
    // lock again while the machine is on its way down.
    this.suspended = true;
    this.lastLockAwake = false;
    this.lastLockReason = '';
    void this.lock.releaseAll();
    this.recompute(Date.now());
  };

  private readonly onResume = (): void => {
    logger.info('power', 'OS resume — re-evaluating');
    this.suspended = false;
    this.lastLockAwake = false;
    this.lastLockReason = '';
    void this.schedule.refresh();
    void this.battery.refresh();
    this.recompute(Date.now());
  };

  private readonly onPowerSourceChange = (): void => {
    void this.battery.refresh().then(() => this.recompute(Date.now()));
  };

  private tick(): void {
    if (this.disposed) return;
    const now = Date.now();
    if (this.manual.enabled && hasExpired(this.manual.expiresAt, now)) {
      this.manual = stopManual(this.manual.mode);
      writeManual(this.manual);
      this.toast('info', 'Timer finished', 'Your screen can sleep again.');
      logger.info('timer', 'timer expired');
    } else if (this.manual.enabled) {
      this.manual = tickManual(this.manual, now);
    }
    this.recompute(now);
  }

  private recompute(now: number): void {
    if (this.disposed) return;

    const status = this.buildStatus(now);
    const decision = status.decision;

    if (decision.awake) {
      const summary = decision.reasons.map((reason) => reason.label).join(' + ');
      if (!this.suspended && (!this.lastLockAwake || summary !== this.lastLockReason)) {
        this.lastLockAwake = true;
        this.lastLockReason = summary;
        void this.lock.acquire('engine', summary);
        logger.info('power', 'acquiring keep-awake', { reason: summary });
      }
      if (this.awakeSince === null) this.awakeSince = now;
    } else {
      if (this.lastLockAwake) {
        this.lastLockAwake = false;
        this.lastLockReason = '';
        void this.lock.release('engine');
        logger.info('power', 'releasing keep-awake');
      }
      this.awakeSince = null;
    }

    this.handleBatteryTransitions(decision);
    this.handleProofOfWorkTransitions(decision);

    const teamReason = decision.reasons[0]?.label ?? null;
    this.team.setPresence(decision.awake, teamReason);

    this.lastAwake = decision.awake;
    this.hooks.broadcastStatus(status);
    this.hooks.onTrayUpdate(status);
  }

  private buildStatus(now: number): LumomamtoStatus {
    const detectors = this.collectDetectors();
    const decision = evaluateRules({
      now,
      manualEnabled: this.manual.enabled,
      manualExpiresAt: this.manual.expiresAt,
      presentation: this.presentation.isActive,
      settings: this.settings,
      detectors,
      battery: this.battery.battery,
      idleSeconds: this.activity.idleSeconds,
    });

    const mode = this.presentation.isActive
      ? 'presentation'
      : this.manual.enabled
        ? 'manual'
        : decision.awake
          ? 'smart'
          : 'off';

    return {
      awake: decision.awake,
      mode,
      manual: tickManual(this.manual, now),
      presentation: this.presentation.isActive,
      presentationSince: this.presentationSince,
      decision,
      detectors,
      battery: this.battery.battery,
      idleSeconds: this.activity.idleSeconds,
      team: this.team.state,
      hotkeys: this.hotkeys,
      scheduleNext: this.schedule.nextRun,
      platform:
        process.platform === 'darwin' || process.platform === 'win32' || process.platform === 'linux'
          ? process.platform
          : 'other',
      version: app.getVersion(),
      startedAt: this.awakeSince,
    };
  }

  private collectDetectors(): DetectorSnapshot[] {
    const teamState = this.team.state;
    const teamSnapshot: DetectorSnapshot = {
      id: 'team',
      label: 'Team Awake',
      active: teamState.peers.length > 0,
      available: true,
      reason:
        teamState.peers.length > 0
          ? `${teamState.peers.length} teammate${teamState.peers.length === 1 ? '' : 's'} pinned awake`
          : null,
      detail:
        teamState.peers.length > 0
          ? teamState.peers
              .map((peer) => peer.name ?? `Lumomamto (${peer.id.slice(0, 4)})`)
              .slice(0, 4)
              .join(', ')
          : teamState.enabled
            ? `Listening on LAN port ${teamState.port}.`
            : 'Off — opt-in, LAN only.',
      since: null,
      note: teamState.error ?? (teamState.enabled ? 'No internet involved.' : null),
    };

    return sortDetectors([
      this.meeting.current,
      this.download.current,
      this.process.current,
      this.schedule.current,
      this.activity.current,
      this.battery.current,
      teamSnapshot,
    ]);
  }

  private handleDetectorChange(snapshot: DetectorSnapshot): void {
    const wasActive = this.lastActive.get(snapshot.id) === true;
    this.lastActive.set(snapshot.id, snapshot.active);
    if (snapshot.active && !wasActive) {
      this.notifyDetectorStart(snapshot);
    } else if (!snapshot.active && wasActive) {
      this.notifyDetectorEnd(snapshot);
    }
    this.recompute(Date.now());
  }

  private handleTeamChange(_state: TeamState): void {
    this.recompute(Date.now());
  }

  private notifyDetectorStart(snapshot: DetectorSnapshot): void {
    const reason = snapshot.reason ?? snapshot.label;
    switch (snapshot.id) {
      case 'meeting':
        this.toast('success', 'Meeting detected', 'Keeping your screen awake for the call.');
        break;
      case 'download':
        this.toast('success', 'Large transfer detected', reason);
        break;
      case 'process':
        this.toast('success', 'Long-running job detected', `${reason} — keeping your screen awake.`);
        break;
      case 'schedule':
        this.toast('info', 'Awake schedule active', snapshot.detail ?? reason);
        break;
      default:
        break;
    }
  }

  private notifyDetectorEnd(snapshot: DetectorSnapshot): void {
    switch (snapshot.id) {
      case 'meeting':
        this.toast('info', 'Meeting ended', 'Released the automatic keep-awake.');
        break;
      case 'download':
        this.toast('info', 'Transfer finished', 'Download Buddy released the screen.');
        break;
      case 'process':
        this.toast('info', 'Job finished', 'Compile Keeper released the screen.');
        break;
      default:
        break;
    }
  }

  private handleBatteryTransitions(
    decision: ReturnType<typeof evaluateRules>,
  ): void {
    const stage = decision.battery.stage;
    const next = stage;
    if (this.lastBatteryStage === next) return;
    const previous = this.lastBatteryStage;
    this.lastBatteryStage = next;

    const worthTelling =
      this.manual.enabled || this.presentation.isActive || this.lastAwake;

    if (next === 'warning' && worthTelling) {
      this.toast('warning', 'Battery getting low', decision.battery.detail);
    } else if (next === 'release' && worthTelling) {
      this.toast('warning', 'Battery guard paused keep-awake', decision.battery.detail);
      logger.warn('battery', 'forced release', decision.battery.detail);
    } else if ((previous === 'release' || previous === 'warning') && next === 'charging') {
      this.toast('info', 'Power connected', 'Battery guard is no longer holding Lumomamto back.');
    }
  }

  private handleProofOfWorkTransitions(
    decision: ReturnType<typeof evaluateRules>,
  ): void {
    const triggered = decision.proofOfWork.triggered;
    if (triggered === this.lastPowTriggered) return;
    this.lastPowTriggered = triggered;

    if (triggered) {
      if (this.manual.enabled || this.lastAwake) {
        this.toast(
          'warning',
          'You stepped away',
          decision.forcedRelease?.detail ?? 'Keep-awake paused until you return.',
        );
      }
    } else if (decision.proofOfWork.enabled) {
      this.toast('success', 'Welcome back', 'Keep-awake resumed.');
    }
  }

  private guardInfiniteMode(mode: TimerMode): TimerMode {
    if (!this.settings.proofOfWork.enabled || mode !== 'infinite') return mode;
    this.toast(
      'warning',
      'Infinite keep-awake is disabled',
      'Proof-of-Work mode is on, so Lumomamto capped the timer at 2 hours.',
    );
    return '2h';
  }

  private reportHotkeyFailures(): void {
    for (const entry of [this.hotkeys.toggle, this.hotkeys.presentation]) {
      if (!entry.registered && entry.error) {
        this.toast('error', 'Hotkey unavailable', entry.error);
      }
    }
  }

  private toast(kind: ToastKind, title: string, message: string | null): void {
    const toast: Toast = {
      id: randomUUID(),
      kind,
      title,
      message,
      at: Date.now(),
    };
    logger.info('toast', `${title}${message ? ` — ${message}` : ''}`);
    this.hooks.pushToast(toast);
  }

  /** Exposed for diagnostics. */
  describeLock(): string {
    const state = this.lock.state;
    return `${state.backend} ${state.engaged ? 'engaged' : 'released'} (${state.owners
      .map((owner) => owner.reason)
      .join(', ')})`;
  }

  get manualSummary(): string {
    if (!this.manual.enabled) return 'off';
    return this.manual.expiresAt === null
      ? 'until turned off'
      : formatLongDuration(Math.max(0, this.manual.expiresAt - Date.now()));
  }
}
