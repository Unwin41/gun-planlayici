import type { PlanInput, PlanResult } from '@/types';

import { AiPlannerError, createAiPlan } from './aiPlanner';
import { createLocalPlan } from './localPlanner';
import { createRulePlan } from './rulePlanner';

export interface PlannerOptions {
  aiEnabled: boolean;
  apiKey: string | null;
  /** File path of the downloaded on-device model; null = not available or switched off. */
  localModelPath?: string | null;
}

export interface PlanOutcome extends PlanResult {
  /** Set when AI was wanted but the offline planner had to step in. */
  fallbackReason?: string;
}

function reasonOf(error: unknown): string {
  return error instanceof AiPlannerError ? error.message : 'Yapay zekaya ulaşılamadı.';
}

/**
 * Hybrid planner, best-available first: the model on the phone, then Claude (when AI is
 * on and a key exists), then the deterministic offline planner. Never throws.
 */
export async function makePlan(input: PlanInput, opts: PlannerOptions): Promise<PlanOutcome> {
  let fallbackReason: string | undefined;

  if (opts.localModelPath) {
    try {
      return await createLocalPlan(input, opts.localModelPath);
    } catch (error) {
      fallbackReason = reasonOf(error);
    }
  }
  if (opts.aiEnabled && opts.apiKey) {
    try {
      return await createAiPlan(input, opts.apiKey);
    } catch (error) {
      fallbackReason = reasonOf(error);
    }
  }
  return fallbackReason ? { ...createRulePlan(input), fallbackReason } : createRulePlan(input);
}
