/**
 * Runs the downloaded GGUF model on the phone through llama.rn (native; needs a
 * development build, not Expo Go). `localLlm.web.ts` is the no-op web stub, so the
 * web bundle never pulls llama.rn in.
 */
import { Platform } from 'react-native';

type LlamaModule = typeof import('llama.rn');
type Context = Awaited<ReturnType<LlamaModule['initLlama']>>;

let loaded: { path: string; context: Promise<Context> } | null = null;

export interface LocalChatOptions {
  system: string;
  user: string;
  /** JSON schema the output must follow (enforced with a grammar). */
  schema: object;
  maxTokens?: number;
  timeoutMs?: number;
}

function load(modelPath: string): Promise<Context> {
  if (loaded?.path === modelPath) return loaded.context;
  const context = (async () => {
    const { initLlama } = await import('llama.rn');
    return initLlama({
      model: modelPath,
      n_ctx: 4096,
      // Metal on iOS; Android runs on CPU, which is the most compatible.
      n_gpu_layers: Platform.OS === 'ios' ? 99 : 0,
    });
  })();
  loaded = { path: modelPath, context };
  // A failed load must not stay cached.
  context.catch(() => {
    if (loaded?.context === context) loaded = null;
  });
  return context;
}

/** One JSON answer from the model. Rejects on load failure, timeout or empty output. */
export async function localChatJson(modelPath: string, opts: LocalChatOptions): Promise<string> {
  const context = await load(modelPath);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      void context.stopCompletion();
      reject(new Error('timeout'));
    }, opts.timeoutMs ?? 180_000);
  });
  try {
    const run = context.completion({
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
      response_format: { type: 'json_schema', json_schema: { strict: true, schema: opts.schema } },
      n_predict: opts.maxTokens ?? 2048,
      temperature: 0.3,
      enable_thinking: false,
    });
    const result = await Promise.race([run, timeout]);
    if (!result.text.trim()) throw new Error('empty');
    return result.text;
  } finally {
    clearTimeout(timer);
  }
}

/** Frees the model's memory (e.g. before the file is deleted). */
export async function releaseLocalLlm(): Promise<void> {
  const current = loaded;
  loaded = null;
  try {
    await (await current?.context)?.release();
  } catch {
    // Already gone or never loaded.
  }
}
