import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '@shared/ipc';
import type {
  DeepPartial,
  LumoApi,
  LumoStatus,
  PlatformInfo,
  Settings,
  SettingsSection,
  TimerMode,
  Toast,
} from '@shared/types';

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const wrapped = (_event: Electron.IpcRendererEvent, payload: T): void => {
    listener(payload);
  };
  ipcRenderer.on(channel, wrapped);
  return () => {
    ipcRenderer.removeListener(channel, wrapped);
  };
}

const api: LumoApi = {
  getStatus: () => ipcRenderer.invoke(IPC.statusGet) as Promise<LumoStatus>,
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet) as Promise<Settings>,
  updateSettings: (patch: DeepPartial<Settings>) =>
    ipcRenderer.invoke(IPC.settingsUpdate, patch) as Promise<Settings>,
  resetSettings: () => ipcRenderer.invoke(IPC.settingsReset) as Promise<Settings>,

  setManualEnabled: (enabled: boolean) =>
    ipcRenderer.invoke(IPC.manualSet, enabled) as Promise<LumoStatus>,
  setTimer: (mode: TimerMode) => ipcRenderer.invoke(IPC.timerSet, mode) as Promise<LumoStatus>,
  startPresentation: () => ipcRenderer.invoke(IPC.presentationStart) as Promise<LumoStatus>,
  stopPresentation: () => ipcRenderer.invoke(IPC.presentationStop) as Promise<LumoStatus>,
  toggle: () => ipcRenderer.invoke(IPC.toggle) as Promise<LumoStatus>,

  openSettings: (section?: SettingsSection) =>
    ipcRenderer.invoke(IPC.openSettings, section) as Promise<void>,
  closeSettings: () => ipcRenderer.invoke(IPC.closeSettings) as Promise<void>,
  openMain: () => ipcRenderer.invoke(IPC.openMain) as Promise<void>,
  quit: () => ipcRenderer.invoke(IPC.quit) as Promise<void>,
  getPlatformInfo: () => ipcRenderer.invoke(IPC.platformInfo) as Promise<PlatformInfo>,
  revealLogs: () => ipcRenderer.invoke(IPC.revealLogs) as Promise<void>,
  copyDiagnostics: () => ipcRenderer.invoke(IPC.copyDiagnostics) as Promise<void>,

  onStatus: (listener) => subscribe<LumoStatus>(IPC.eventsStatus, listener),
  onSettings: (listener) => subscribe<Settings>(IPC.eventsSettings, listener),
  onToast: (listener) => subscribe<Toast>(IPC.eventsToast, listener),
  onNavigate: (listener) =>
    subscribe<SettingsSection>(IPC.eventsNavigate, listener),
};

contextBridge.exposeInMainWorld('lumo', api);
