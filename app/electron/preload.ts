import { contextBridge, ipcRenderer } from 'electron';
import type {
  AnalyzeResponse,
  IpcChannel,
  PackErrorPayload,
  PackProgress,
  PackRequest,
  PackResult,
  PackStatusEvent,
  TestDataResponse,
  UserPrefsAddRecent,
  UserPrefsGet,
  UserPrefsResponse,
  UserPrefsSet
} from '../common/ipc';
import type { IPC_CHANNELS as MainIpcChannels } from '../common/ipc';
import type { RuntimeConfig } from '../common/runtime';
import type { EstimateRequest, EstimateResponse } from '../common/packing/estimator';
import type { PackingPlanRequest, PackingPlanResponse } from '../common/ipc/contracts';

// Mirror IPC channel strings without runtime require() so the preload works with sandbox: true.
const IPC_CHANNELS = {
  SELECT_FOLDER: 'dialog:select-folder',
  ANALYZE_FOLDER: 'analyze-folder',
  PACK_FOLDER: 'pack-folder',
  PACK_PROGRESS: 'pack-progress',
  PACK_STATUS: 'pack-status',
  PACK_DONE: 'pack-done',
  PACK_ERROR: 'pack-error',
  CREATE_TESTDATA: 'create-testdata',
  OPEN_EXTERNAL: 'open-external',
  OPEN_PATH: 'open-path',
  CHECK_EXISTING_ZIPS: 'check-existing-zips',
  ESTIMATE: 'estimator:estimate',
  ESTIMATE_PLAN: 'estimator:plan',
  PREFS_GET: 'prefs:get',
  PREFS_SET: 'prefs:set',
  PREFS_ADD_RECENT: 'prefs:addRecent'
} as const satisfies Record<keyof typeof MainIpcChannels, IpcChannel>;

type ProgressListener = (progress: PackProgress) => void;
type ResultListener = (result: PackResult) => void;
type ErrorListener = (error: PackErrorPayload) => void;

const CONFIG_ARG_PREFIX = '--stem-zipper-config=';

function readRuntimeConfigFromArgs(): RuntimeConfig {
  const arg = process.argv.find((entry) => entry.startsWith(CONFIG_ARG_PREFIX));
  if (arg) {
    try {
      const parsed = JSON.parse(arg.slice(CONFIG_ARG_PREFIX.length)) as Partial<RuntimeConfig>;
      if (parsed && typeof parsed.locale === 'string' && typeof parsed.devMode === 'boolean') {
        return { locale: parsed.locale, devMode: parsed.devMode };
      }
    } catch {
      // Fall back to safe defaults below when argument parsing fails.
    }
  }
  return { locale: 'en', devMode: false };
}

const runtimeConfig: RuntimeConfig = readRuntimeConfigFromArgs();

contextBridge.exposeInMainWorld('runtimeConfig', runtimeConfig);

contextBridge.exposeInMainWorld('electronAPI', {
  async selectFolder(): Promise<string | null> {
    const result = await ipcRenderer.invoke(IPC_CHANNELS.SELECT_FOLDER);
    if (!result || result.canceled || !Array.isArray(result.filePaths) || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0];
  },
  analyzeFolder(folderPath: string, maxSizeMb: number, locale: string): Promise<AnalyzeResponse> {
    return ipcRenderer.invoke(IPC_CHANNELS.ANALYZE_FOLDER, {
      folderPath,
      maxSizeMb,
      locale
    });
  },
  startPack(request: PackRequest): Promise<void> {
    return ipcRenderer.invoke(IPC_CHANNELS.PACK_FOLDER, request);
  },
  onPackProgress(callback: ProgressListener): () => void {
    const listener = (_event: Electron.IpcRendererEvent, progress: PackProgress) => callback(progress);
    ipcRenderer.on(IPC_CHANNELS.PACK_PROGRESS, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PACK_PROGRESS, listener);
  },
  onPackStatus(callback: (status: PackStatusEvent) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, status: PackStatusEvent) => callback(status);
    ipcRenderer.on(IPC_CHANNELS.PACK_STATUS, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PACK_STATUS, listener);
  },
  onPackDone(callback: ResultListener): () => void {
    const listener = (_event: Electron.IpcRendererEvent, result: PackResult) => callback(result);
    ipcRenderer.on(IPC_CHANNELS.PACK_DONE, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PACK_DONE, listener);
  },
  onPackError(callback: ErrorListener): () => void {
    const listener = (_event: Electron.IpcRendererEvent, error: PackErrorPayload) => callback(error);
    ipcRenderer.on(IPC_CHANNELS.PACK_ERROR, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PACK_ERROR, listener);
  },
  createTestData(folderPath: string, locale: string): Promise<TestDataResponse> {
    return ipcRenderer.invoke(IPC_CHANNELS.CREATE_TESTDATA, {
      folderPath,
      locale
    });
  },
  openExternal(url: string): Promise<void> {
    return ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL, url);
  },
  openPath(path: string): Promise<void> {
    return ipcRenderer.invoke(IPC_CHANNELS.OPEN_PATH, path);
  },
  checkExistingZips(folderPath: string) {
    return ipcRenderer.invoke(IPC_CHANNELS.CHECK_EXISTING_ZIPS, folderPath);
  },
  estimateZipCount(request: EstimateRequest): Promise<EstimateResponse> {
    return ipcRenderer.invoke(IPC_CHANNELS.ESTIMATE, request);
  },
  estimatePackingPlan(request: PackingPlanRequest): Promise<PackingPlanResponse> {
    return ipcRenderer.invoke(IPC_CHANNELS.ESTIMATE_PLAN, request);
  },
  getUserPrefs(request: UserPrefsGet = {}): Promise<UserPrefsResponse> {
    return ipcRenderer.invoke(IPC_CHANNELS.PREFS_GET, request);
  },
  setUserPrefs(request: UserPrefsSet): Promise<void> {
    return ipcRenderer.invoke(IPC_CHANNELS.PREFS_SET, request);
  },
  addRecentArtist(request: UserPrefsAddRecent): Promise<void> {
    return ipcRenderer.invoke(IPC_CHANNELS.PREFS_ADD_RECENT, request);
  }
});
