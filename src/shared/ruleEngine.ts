import { evaluateBatteryRule } from './batteryRules';
import type {
  ActiveReason,
  BatteryState,
  Decision,
  DetectorId,
  DetectorSnapshot,
  ForcedRelease,
  ProofOfWorkReport,
  Settings,
} from './types';

/** Detectors allowed to *add* a reason to stay awake. */
const WAKING_DETECTORS: ReadonlySet<DetectorId> = new Set<DetectorId>([
  'meeting',
  'download',
  'process',
  'schedule',
]);

export interface RuleEngineInput {
  now: number;
  manualEnabled: boolean;
  manualExpiresAt: number | null;
  presentation: boolean;
  settings: Settings;
  detectors: DetectorSnapshot[];
  battery: BatteryState;
  idleSeconds: number | null;
}

/**
 * The single decision point for Lumomamto.
 *
 *   keep awake  = manual OR presentation OR any enabled smart detector
 *                 OR any active schedule rule
 *   force sleep = battery rule OR proof-of-work idle rule
 *
 * Both overrides win. They are reported separately so the UI can explain
 * exactly why the app refused to stay awake.
 */
export function evaluateRules(input: RuleEngineInput): Decision {
  const reasons: ActiveReason[] = [];
  const { now, settings } = input;

  const manualTimerValid =
    input.manualEnabled &&
    (input.manualExpiresAt === null || input.manualExpiresAt > now);

  if (manualTimerValid) {
    reasons.push({
      id: 'manual',
      label: 'You turned it on',
      detail:
        input.manualExpiresAt === null
          ? 'Until you turn it off'
          : 'Timer is running',
    });
  }

  if (input.presentation) {
    reasons.push({
      id: 'presentation',
      label: 'Presentation Mode',
      detail: 'Display lock and screensaver suppression are active',
    });
  }

  const detectorById = new Map(input.detectors.map((detector) => [detector.id, detector]));

  for (const detector of input.detectors) {
    if (!WAKING_DETECTORS.has(detector.id)) continue;
    if (!detector.active || !detector.available) continue;
    reasons.push({
      id: detector.id,
      label: detector.reason ?? detector.label,
      detail: detector.detail,
    });
  }

  const batteryResult = evaluateBatteryRule(input.battery, settings.battery);

  const processActive = detectorById.get('process')?.active === true;
  const downloadActive = detectorById.get('download')?.active === true;

  const powSettings = settings.proofOfWork;
  const thresholdSeconds = Math.max(1, powSettings.idleMinutes) * 60;
  const idleSeconds = input.idleSeconds;
  const idle = idleSeconds !== null && idleSeconds >= thresholdSeconds;
  const overriddenBy: ProofOfWorkReport['overriddenBy'] = processActive
    ? 'process'
    : downloadActive
      ? 'download'
      : null;

  const powTriggered =
    powSettings.enabled &&
    idle &&
    !input.presentation &&
    !(powSettings.allowDetectorOverride && overriddenBy !== null);

  const proofOfWork: ProofOfWorkReport = {
    enabled: powSettings.enabled,
    triggered: powTriggered,
    idleSeconds,
    thresholdSeconds,
    overriddenBy,
  };

  let forcedRelease: ForcedRelease | null = null;
  if (batteryResult.forceRelease) {
    forcedRelease = {
      id: 'battery',
      label: 'Battery guard',
      detail: batteryResult.report.detail,
    };
  } else if (powTriggered) {
    forcedRelease = {
      id: 'proof-of-work',
      label: 'You stepped away',
      detail: `No input for ${Math.round((idleSeconds ?? 0) / 60)} min — released until you return.`,
    };
  }

  return {
    awake: reasons.length > 0 && forcedRelease === null,
    reasons,
    forcedRelease,
    battery: batteryResult.report,
    proofOfWork,
    computedAt: now,
  };
}

/** Normalise any snapshot list into a stable UI order. */
export function sortDetectors(detectors: DetectorSnapshot[]): DetectorSnapshot[] {
  const order: DetectorId[] = [
    'meeting',
    'download',
    'process',
    'schedule',
    'activity',
    'battery',
    'team',
  ];
  return [...detectors].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
