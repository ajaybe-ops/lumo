import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@shared/defaults';
import { evaluateRules, sortDetectors, type RuleEngineInput } from '@shared/ruleEngine';
import type {
  BatteryState,
  DetectorId,
  DetectorSnapshot,
  Settings,
} from '@shared/types';

const NOW = Date.UTC(2026, 0, 5, 10, 0, 0);

function settings(patch: (draft: Settings) => void = () => undefined): Settings {
  const draft = structuredClone(DEFAULT_SETTINGS);
  draft.battery.enabled = false;
  draft.proofOfWork.enabled = false;
  patch(draft);
  return draft;
}

function battery(patch: Partial<BatteryState> = {}): BatteryState {
  return {
    available: true,
    percent: 80,
    charging: false,
    source: 'battery',
    updatedAt: NOW,
    note: null,
    ...patch,
  };
}

function detector(
  id: DetectorId,
  patch: Partial<DetectorSnapshot> = {},
): DetectorSnapshot {
  return {
    id,
    label: id,
    active: true,
    available: true,
    reason: `${id} reason`,
    detail: null,
    since: NOW,
    note: null,
    ...patch,
  };
}

function input(patch: Partial<RuleEngineInput> = {}): RuleEngineInput {
  return {
    now: NOW,
    manualEnabled: false,
    manualExpiresAt: null,
    presentation: false,
    settings: settings(),
    detectors: [],
    battery: battery(),
    idleSeconds: 0,
    ...patch,
  };
}

describe('evaluateRules', () => {
  it('stays asleep when nothing is active', () => {
    const decision = evaluateRules(input());
    expect(decision.awake).toBe(false);
    expect(decision.reasons).toHaveLength(0);
    expect(decision.forcedRelease).toBeNull();
  });

  it('wakes for a running manual timer', () => {
    const decision = evaluateRules(
      input({ manualEnabled: true, manualExpiresAt: NOW + 60_000 }),
    );
    expect(decision.awake).toBe(true);
    expect(decision.reasons[0]?.id).toBe('manual');
  });

  it('ignores an expired manual timer', () => {
    const decision = evaluateRules(
      input({ manualEnabled: true, manualExpiresAt: NOW - 1 }),
    );
    expect(decision.awake).toBe(false);
  });

  it('treats a null expiry as unlimited', () => {
    const decision = evaluateRules(
      input({ manualEnabled: true, manualExpiresAt: null }),
    );
    expect(decision.awake).toBe(true);
    expect(decision.reasons[0]?.detail).toBe('Until you turn it off');
  });

  it('wakes for smart detectors in the waking set', () => {
    const decision = evaluateRules(
      input({ detectors: [detector('meeting'), detector('schedule')] }),
    );
    expect(decision.awake).toBe(true);
    expect(decision.reasons.map((reason) => reason.id)).toEqual([
      'meeting',
      'schedule',
    ]);
  });

  it('does not let informational detectors wake the machine', () => {
    const decision = evaluateRules(
      input({ detectors: [detector('activity'), detector('battery'), detector('team')] }),
    );
    expect(decision.awake).toBe(false);
    expect(decision.reasons).toHaveLength(0);
  });

  it('ignores unavailable or inactive detectors', () => {
    const decision = evaluateRules(
      input({
        detectors: [
          detector('meeting', { available: false }),
          detector('download', { active: false }),
        ],
      }),
    );
    expect(decision.awake).toBe(false);
  });

  it('battery guard forces release even while a meeting is active', () => {
    const decision = evaluateRules(
      input({
        detectors: [detector('meeting')],
        settings: settings((draft) => {
          draft.battery.enabled = true;
          draft.battery.thresholdPercent = 20;
        }),
        battery: battery({ percent: 12 }),
      }),
    );
    expect(decision.awake).toBe(false);
    expect(decision.forcedRelease?.id).toBe('battery');
    expect(decision.reasons).toHaveLength(1);
  });

  it('never forces a battery release while charging', () => {
    const decision = evaluateRules(
      input({
        manualEnabled: true,
        settings: settings((draft) => {
          draft.battery.enabled = true;
        }),
        battery: battery({ percent: 5, charging: true, source: 'ac' }),
      }),
    );
    expect(decision.awake).toBe(true);
    expect(decision.forcedRelease).toBeNull();
    expect(decision.battery.stage).toBe('charging');
  });

  it('proof-of-work releases an idle machine', () => {
    const decision = evaluateRules(
      input({
        manualEnabled: true,
        idleSeconds: 10 * 60,
        settings: settings((draft) => {
          draft.proofOfWork.enabled = true;
          draft.proofOfWork.idleMinutes = 5;
        }),
      }),
    );
    expect(decision.awake).toBe(false);
    expect(decision.proofOfWork.triggered).toBe(true);
    expect(decision.forcedRelease?.id).toBe('proof-of-work');
  });

  it('proof-of-work is exempt during presentation mode', () => {
    const decision = evaluateRules(
      input({
        presentation: true,
        idleSeconds: 60 * 60,
        settings: settings((draft) => {
          draft.proofOfWork.enabled = true;
        }),
      }),
    );
    expect(decision.awake).toBe(true);
    expect(decision.proofOfWork.triggered).toBe(false);
  });

  it('lets a running build override proof-of-work when allowed', () => {
    const decision = evaluateRules(
      input({
        detectors: [detector('process')],
        idleSeconds: 30 * 60,
        settings: settings((draft) => {
          draft.proofOfWork.enabled = true;
          draft.proofOfWork.idleMinutes = 5;
          draft.proofOfWork.allowDetectorOverride = true;
        }),
      }),
    );
    expect(decision.proofOfWork.overriddenBy).toBe('process');
    expect(decision.proofOfWork.triggered).toBe(false);
    expect(decision.awake).toBe(true);
  });

  it('releases when the override is disabled, even with a running build', () => {
    const decision = evaluateRules(
      input({
        detectors: [detector('process')],
        idleSeconds: 30 * 60,
        settings: settings((draft) => {
          draft.proofOfWork.enabled = true;
          draft.proofOfWork.idleMinutes = 5;
          draft.proofOfWork.allowDetectorOverride = false;
        }),
      }),
    );
    expect(decision.proofOfWork.triggered).toBe(true);
    expect(decision.awake).toBe(false);
  });

  it('treats an unreadable idle clock as present', () => {
    const decision = evaluateRules(
      input({
        manualEnabled: true,
        idleSeconds: null,
        settings: settings((draft) => {
          draft.proofOfWork.enabled = true;
        }),
      }),
    );
    expect(decision.awake).toBe(true);
    expect(decision.proofOfWork.triggered).toBe(false);
  });

  it('battery keeps priority over proof-of-work in the release label', () => {
    const decision = evaluateRules(
      input({
        manualEnabled: true,
        idleSeconds: 60 * 60,
        settings: settings((draft) => {
          draft.battery.enabled = true;
          draft.proofOfWork.enabled = true;
        }),
        battery: battery({ percent: 10 }),
      }),
    );
    expect(decision.forcedRelease?.id).toBe('battery');
  });
});

describe('sortDetectors', () => {
  it('orders snapshots for stable UI presentation', () => {
    const sorted = sortDetectors([
      detector('team'),
      detector('battery'),
      detector('meeting'),
      detector('download'),
    ]);
    expect(sorted.map((entry) => entry.id)).toEqual([
      'meeting',
      'download',
      'battery',
      'team',
    ]);
  });
});
