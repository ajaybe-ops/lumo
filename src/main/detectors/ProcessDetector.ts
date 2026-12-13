import type { DetectorId, Settings } from '@shared/types';
import { findMatchingProcesses } from '@shared/processMatch';
import { BaseDetector, type DetectorSample } from './BaseDetector';
import { listProcesses } from '../util/processes';

/**
 * IDEA 3 — Compile Keeper.
 *
 * Matches an editable allow-list against process names + command lines. The
 * shared matcher handles the two classic false positives: Docker Desktop's
 * background daemon and substring names ("make" inside "makefile-tool").
 */
export class ProcessDetector extends BaseDetector {
  readonly id: DetectorId = 'process';
  readonly label = 'Compile Keeper';

  constructor(settings: Settings, log: (message: string, meta?: unknown) => void) {
    super(settings, { intervalMs: 4000, onSamples: 1, offSamples: 2 }, log);
  }

  protected async sample(): Promise<DetectorSample> {
    const config = this.settings.process;
    if (!config.enabled) {
      return { active: false, reason: null, detail: 'Compile Keeper is off.', note: null };
    }

    const processes = await listProcesses();
    const matches = findMatchingProcesses(processes, config.allowList, [process.pid]);
    if (matches.length === 0) {
      return {
        active: false,
        available: true,
        reason: null,
        detail: 'No build or long-running job detected.',
      };
    }

    const names = [...new Set(matches.map((match) => match.pattern))].slice(0, 4);
    const primary = names[0] ?? 'job';
    return {
      active: true,
      available: true,
      reason: `${primary} is running`,
      detail:
        matches.length > 1
          ? `${names.join(', ')}${matches.length > names.length ? ` · ${matches.length} processes` : ''}`
          : `${matches.length} matching process`,
    };
  }
}
