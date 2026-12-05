import type { LocalChatOptions } from './localLlm';

export type { LocalChatOptions };

export async function localChatJson(_modelPath: string, _opts: LocalChatOptions): Promise<string> {
  throw new Error('local model is not available on the web');
}

export async function releaseLocalLlm(): Promise<void> {}
