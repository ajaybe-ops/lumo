/**
 * Typed IPC channel names. Every channel is also listed in the LumomamtoApi
 * contract (shared/types.ts) so the preload bridge and renderer stay in sync.
 */
export const IPC = {
  statusGet: 'lumomamto:status:get',
  settingsGet: 'lumomamto:settings:get',
  settingsUpdate: 'lumomamto:settings:update',
  settingsReset: 'lumomamto:settings:reset',

  manualSet: 'lumomamto:manual:set',
  timerSet: 'lumomamto:timer:set',
  toggle: 'lumomamto:toggle',
  presentationStart: 'lumomamto:presentation:start',
  presentationStop: 'lumomamto:presentation:stop',

  windowMinimize: 'lumomamto:window:minimize',
  windowClose: 'lumomamto:window:close',
  openSettings: 'lumomamto:window:settings:open',
  closeSettings: 'lumomamto:window:settings:close',
  openMain: 'lumomamto:window:main:open',
  quit: 'lumomamto:app:quit',

  platformInfo: 'lumomamto:app:platform-info',
  revealLogs: 'lumomamto:app:logs',
  copyDiagnostics: 'lumomamto:app:diagnostics',

  eventsStatus: 'lumomamto:evt:status',
  eventsSettings: 'lumomamto:evt:settings',
  eventsToast: 'lumomamto:evt:toast',
  eventsNavigate: 'lumomamto:evt:navigate',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];
