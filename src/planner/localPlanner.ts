import { z } from 'zod';

import { localChatJson } from '@/localModel/localLlm';
import type { PlanInput, PlanResult } from '@/types';

import { AiPlannerError, planFromAi } from './aiPlanner';
import { buildUserMessage, SYSTEM_PROMPT } from './prompts';
import { PlanSchema } from './schema';

/** Local models drift more than Claude does, so the output rules are spelled out once more. */
const LOCAL_SUFFIX = `

Cevabını yalnızca şemaya uyan JSON olarak ver. Saatler 24 saat "HH:mm" biçiminde olsun.`;

/** Plans the day with the on-device model. Same output checks as the Claude planner. */
export async function createLocalPlan(input: PlanInput, modelPath: string): Promise<PlanResult> {
  let text: string;
  try {
    text = await localChatJson(modelPath, {
      system: SYSTEM_PROMPT + LOCAL_SUFFIX,
      user: buildUserMessage(input),
      schema: z.toJSONSchema(PlanSchema),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.message === 'timeout';
    throw new AiPlannerError(
      timedOut ? 'network' : 'unknown',
      timedOut ? 'Telefondaki model zamanında cevap veremedi.' : 'Telefondaki model çalışmadı.',
    );
  }

  let parsed: ReturnType<typeof PlanSchema.safeParse>;
  try {
    parsed = PlanSchema.safeParse(JSON.parse(text));
  } catch {
    throw new AiPlannerError('bad_output', 'Telefondaki modelin cevabı okunamadı.');
  }
  if (!parsed.success) throw new AiPlannerError('bad_output', 'Telefondaki modelin cevabı okunamadı.');
  return planFromAi(parsed.data, input);
}
