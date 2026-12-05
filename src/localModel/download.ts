import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { releaseLocalLlm } from './localLlm';
import { LOCAL_MODEL, formatBytes, type LocalModel } from './model';

export type ModelStatus = 'idle' | 'downloading' | 'ready' | 'error';

interface ModelState {
  status: ModelStatus;
  bytes: number;
  /** -1 until the server tells us the size. */
  total: number;
  error?: string;
}

/** Shared, not persisted: the download keeps running when the screen that started it goes away. */
export const useModelDownload = create<ModelState>()(() => ({ status: 'idle', bytes: 0, total: -1 }));

const set = (patch: Partial<ModelState>) => useModelDownload.setState(patch);

/** Local models are mobile-only: the web build has no app storage for a multi-GB file. */
export const localModelSupported = Platform.OS !== 'web';

let controller: AbortController | null = null;

function files(model: LocalModel) {
  const dir = new Directory(Paths.document, 'models');
  return { dir, file: new File(dir, model.fileName), part: new File(dir, `${model.fileName}.part`) };
}

function isComplete(file: File, model: LocalModel): boolean {
  return file.exists && (file.size ?? 0) >= model.minValidBytes;
}

/** The model file on disk, or null if it is not downloaded. */
export function getLocalModelFile(model: LocalModel = LOCAL_MODEL): File | null {
  if (!localModelSupported) return null;
  const { file } = files(model);
  return isComplete(file, model) ? file : null;
}

/** Re-reads the disk; call when a screen that shows the model status appears. */
export function refreshModelStatus(model: LocalModel = LOCAL_MODEL): void {
  if (!localModelSupported || useModelDownload.getState().status === 'downloading') return;
  try {
    const ready = !!getLocalModelFile(model);
    set({ status: ready ? 'ready' : 'idle', error: undefined });
  } catch {
    set({ status: 'idle' });
  }
}

function removeQuietly(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Nothing useful to do; a stale .part file is overwritten by the next download.
  }
}

export async function downloadModel(model: LocalModel = LOCAL_MODEL): Promise<void> {
  if (!localModelSupported || useModelDownload.getState().status === 'downloading') return;
  const { dir, file, part } = files(model);

  try {
    if (Paths.availableDiskSpace < model.approxBytes * 1.1) {
      set({
        status: 'error',
        error: `Telefonda yeterli boş yer yok. En az ${formatBytes(model.approxBytes * 1.1)} gerekiyor.`,
      });
      return;
    }
    dir.create({ idempotent: true, intermediates: true });
    removeQuietly(part);
    controller = new AbortController();
    set({ status: 'downloading', bytes: 0, total: -1, error: undefined });

    await File.downloadFileAsync(model.url, part, {
      idempotent: true,
      signal: controller.signal,
      onProgress: ({ bytesWritten, totalBytes }) => set({ bytes: bytesWritten, total: totalBytes }),
    });

    if (!isComplete(part, model)) throw new Error('invalid-file');
    removeQuietly(file);
    await part.move(file);
    set({ status: 'ready', error: undefined });
  } catch (e) {
    removeQuietly(part);
    if (e instanceof Error && e.name === 'AbortError') {
      set({ status: 'idle', bytes: 0, total: -1, error: undefined });
    } else {
      set({
        status: 'error',
        error:
          e instanceof Error && e.message === 'invalid-file'
            ? 'İndirilen dosya model değil gibi görünüyor. Biraz sonra tekrar dene.'
            : 'İndirme yarıda kaldı. İnternet bağlantını kontrol edip tekrar dene.',
      });
    }
  } finally {
    controller = null;
  }
}

export function cancelModelDownload(): void {
  controller?.abort();
}

export async function deleteModel(model: LocalModel = LOCAL_MODEL): Promise<void> {
  if (!localModelSupported) return;
  await releaseLocalLlm();
  const { file, part } = files(model);
  removeQuietly(file);
  removeQuietly(part);
  set({ status: 'idle', bytes: 0, total: -1, error: undefined });
}

/** Path to hand to the planner, or null when the model is missing, switched off or unsupported. */
export function localModelPathForPlanning(enabled: boolean | undefined, model: LocalModel = LOCAL_MODEL): string | null {
  if (enabled === false) return null;
  try {
    return getLocalModelFile(model)?.uri ?? null;
  } catch {
    return null;
  }
}
