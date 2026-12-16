import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '@shared/ipc';
import type {
  DeepPartial,
  LumomamtoApi,
  LumomamtoStatus,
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

const api: LumomamtoApi = {
  getStatus: () => ipcRenderer.invoke(IPC.statusGet) as Promise<LumomamtoStatus>,
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet) as Promise<Settings>,
  updateSettings: (patch: DeepPartial<Settings>) =>
    ipcRenderer.invoke(IPC.settingsUpdate, patch) as Promise<Settings>,
  resetSettings: () => ipcRenderer.invoke(IPC.settingsReset) as Promise<Settings>,

  setManualEnabled: (enabled: boolean) =>
    ipcRenderer.invoke(IPC.manualSet, enabled) as Promise<LumomamtoStatus>,
  setTimer: (mode: TimerMode) => ipcRenderer.invoke(IPC.timerSet, mode) as Promise<LumomamtoStatus>,
  startPresentation: () => ipcRenderer.invoke(IPC.presentationStart) as Promise<LumomamtoStatus>,
  stopPresentation: () => ipcRenderer.invoke(IPC.presentationStop) as Promise<LumomamtoStatus>,
  toggle: () => ipcRenderer.invoke(IPC.toggle) as Promise<LumomamtoStatus>,

  openSettings: (section?: SettingsSection) =>
    ipcRenderer.invoke(IPC.openSettings, section) as Promise<void>,
  closeSettings: () => ipcRenderer.invoke(IPC.closeSettings) as Promise<void>,
  openMain: () => ipcRenderer.invoke(IPC.openMain) as Promise<void>,
  minimizeWindow: () => ipcRenderer.invoke(IPC.windowMinimize) as Promise<void>,
  closeWindow: () => ipcRenderer.invoke(IPC.windowClose) as Promise<void>,
  quit: () => ipcRenderer.invoke(IPC.quit) as Promise<void>,
  getPlatformInfo: () => ipcRenderer.invoke(IPC.platformInfo) as Promise<PlatformInfo>,
  revealLogs: () => ipcRenderer.invoke(IPC.revealLogs) as Promise<void>,
  copyDiagnostics: () => ipcRenderer.invoke(IPC.copyDiagnostics) as Promise<void>,

  onStatus: (listener) => subscribe<LumomamtoStatus>(IPC.eventsStatus, listener),
  onSettings: (listener) => subscribe<Settings>(IPC.eventsSettings, listener),
  onToast: (listener) => subscribe<Toast>(IPC.eventsToast, listener),
  onNavigate: (listener) =>
    subscribe<SettingsSection>(IPC.eventsNavigate, listener),
};

contextBridge.exposeInMainWorld('lumomamto', api);
