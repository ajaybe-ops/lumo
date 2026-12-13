/**
 * Typed IPC channel names. Every channel is also listed in the LumoApi
 * contract (shared/types.ts) so the preload bridge and renderer stay in sync.
 */
export const IPC = {
  statusGet: 'lumo:status:get',
  settingsGet: 'lumo:settings:get',
  settingsUpdate: 'lumo:settings:update',
  settingsReset: 'lumo:settings:reset',

  manualSet: 'lumo:manual:set',
  timerSet: 'lumo:timer:set',
  toggle: 'lumo:toggle',
  presentationStart: 'lumo:presentation:start',
  presentationStop: 'lumo:presentation:stop',

  openSettings: 'lumo:window:settings:open',
  closeSettings: 'lumo:window:settings:close',
  openMain: 'lumo:window:main:open',
  quit: 'lumo:app:quit',

  platformInfo: 'lumo:app:platform-info',
  revealLogs: 'lumo:app:logs',
  copyDiagnostics: 'lumo:app:diagnostics',

  eventsStatus: 'lumo:evt:status',
  eventsSettings: 'lumo:evt:settings',
  eventsToast: 'lumo:evt:toast',
  eventsNavigate: 'lumo:evt:navigate',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];
