/**
 * The on-device model the coach can use. Only the download lives here for now;
 * running it needs a native inference runtime (see README).
 */
export interface LocalModel {
  id: string;
  name: string;
  /** Short description shown to the student. */
  blurb: string;
  fileName: string;
  /** Direct download URL (GGUF, 4-bit). Not gated, so no login or token is needed. */
  url: string;
  /** Approximate size, used for the warning and the free-space check. */
  approxBytes: number;
  /** A finished download below this size is an error page, not a model. */
  minValidBytes: number;
}

/** Gemma 4 "E2B" is the ~2B-parameter (effective) Gemma 4 model. */
export const GEMMA_4_E2B: LocalModel = {
  id: 'gemma-4-e2b',
  name: 'Gemma 4 E2B',
  blurb: 'Google’in küçük modeli. İndirildikten sonra internet olmadan çalışır.',
  fileName: 'gemma-4-E2B-it-Q4_K_M.gguf',
  url: 'https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/resolve/main/gemma-4-E2B-it-Q4_K_M.gguf',
  approxBytes: 3.1e9,
  minValidBytes: 5e8,
};

export const LOCAL_MODEL = GEMMA_4_E2B;

export function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1).replace('.', ',')} GB`;
  return `${Math.round(bytes / 1e6)} MB`;
}
