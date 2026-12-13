import type { DetectorId, Settings } from '@shared/types';
import { findMatchingProcesses } from '@shared/processMatch';
import { BaseDetector, type DetectorSample } from './BaseDetector';
import { listProcesses } from '../util/processes';
import { probeAudio, type AudioProbeResult } from './audio';

const BROWSERS = new Set([
  'chrome',
  'google chrome',
  'msedge',
  'microsoft edge',
  'firefox',
  'safari',
  'brave',
  'brave browser',
  'arc',
  'opera',
  'vivaldi',
  'chromium',
]);

/**
 * IDEA 1 — Meeting Guardian.
 *
 * Two independent signals, OR'ed:
 *  1. A known conferencing process is running (Zoom, Teams, Webex, …).
 *  2. The OS reports the camera in use, or the microphone in use while a
 *     browser is open (Google Meet / Teams web).
 *
 * Signal 2 is best effort. If the OS probe is unavailable we fall back to
 * signal 1 and surface the limitation in the UI.
 */
export class MeetingDetector extends BaseDetector {
  readonly id: DetectorId = 'meeting';
  readonly label = 'Meeting Guardian';

  constructor(settings: Settings, log: (message: string, meta?: unknown) => void) {
    super(settings, { intervalMs: 5000, onSamples: 2, offSamples: 2 }, log);
  }

  protected async sample(): Promise<DetectorSample> {
    const config = this.settings.meeting;
    if (!config.enabled) {
      return { active: false, reason: null, detail: 'Meeting Guardian is off.', note: null };
    }

    const processes = await listProcesses();
    const matched = findMatchingProcesses(processes, config.processNames, [process.pid]);
    const browserRunning = processes.some((proc) => BROWSERS.has(proc.name.toLowerCase()));

    let audio: AudioProbeResult | null = null;
    if (config.audioSignals) audio = await probeAudio();

    const micInUse = audio?.available === true && audio.micInUse;
    const cameraInUse = audio?.available === true && audio.cameraInUse;
    const browserCall = micInUse && browserRunning;
    const active = matched.length > 0 || cameraInUse || browserCall;

    const names = unique(matched.map((match) => prettyName(match.process.name))).slice(0, 3);
    const audioApps = audio?.apps.filter((app) => app.trim().length > 0).slice(0, 3) ?? [];

    let reason: string | null = null;
    if (active) {
      if (names.length > 0) reason = `${names[0]} meeting detected`;
      else if (cameraInUse) reason = 'Camera is in use';
      else reason = 'Microphone is in use in a browser';
    }

    const details: string[] = [];
    if (names.length > 0) details.push(`Running: ${names.join(', ')}`);
    if (audioApps.length > 0) details.push(`Audio: ${audioApps.join(', ')}`);
    if (browserCall && names.length === 0) details.push('Browser call with microphone active');

    return {
      active,
      available: true,
      reason,
      detail: details.length > 0 ? details.join(' · ') : active ? null : 'No meeting process or mic activity.',
      note:
        config.audioSignals && audio && !audio.available
          ? audio.note ?? 'Microphone/camera signals are unavailable on this system.'
          : null,
    };
  }
}

function prettyName(name: string): string {
  return name
    .replace(/\.exe$/i, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
