import { beforeEach, expect, it, jest } from '@jest/globals';

const mockChat = jest.fn<(path: string, opts: { schema: object }) => Promise<string>>();
jest.mock('@/localModel/localLlm', () => ({ localChatJson: (...a: [string, { schema: object }]) => mockChat(...a) }));

import { makePlan } from '@/planner';
import type { PlanInput } from '@/types';

const input: PlanInput = {
  date: '2026-11-17',
  userText: 'matematik ödevi',
  wakeTime: '08:00',
  sleepTime: '23:00',
  startFrom: '08:00',
  carryOver: [],
};
const good = JSON.stringify({
  tasks: [{ title: 'Matematik ödevi', start: '09:00', end: '09:45', category: 'odev', fixed: false }],
  unscheduled: [],
  coachNote: 'Hadi başlayalım.',
});

beforeEach(() => {
  mockChat.mockReset();
});

it('uses the on-device model when a path is given', async () => {
  mockChat.mockResolvedValue(good);
  const plan = await makePlan(input, { aiEnabled: false, apiKey: null, localModelPath: 'file:///m.gguf' });
  expect(plan.source).toBe('ai');
  expect(plan.tasks.map((t) => t.title)).toEqual(['Matematik ödevi']);
  expect(plan.fallbackReason).toBeUndefined();
  expect(mockChat.mock.calls[0][0]).toBe('file:///m.gguf');
  expect(mockChat.mock.calls[0][1].schema).toHaveProperty('properties.tasks');
});

it('falls back to the rule planner with a reason when the model fails or rambles', async () => {
  mockChat.mockRejectedValueOnce(new Error('boom'));
  const crashed = await makePlan(input, { aiEnabled: false, apiKey: null, localModelPath: 'file:///m.gguf' });
  expect(crashed.source).toBe('rules');
  expect(crashed.fallbackReason).toMatch(/model/i);

  mockChat.mockResolvedValueOnce('not json at all');
  const junk = await makePlan(input, { aiEnabled: false, apiKey: null, localModelPath: 'file:///m.gguf' });
  expect(junk.source).toBe('rules');
  expect(junk.fallbackReason).toBeDefined();
});

it('does not touch the model without a path', async () => {
  const plan = await makePlan(input, { aiEnabled: false, apiKey: null, localModelPath: null });
  expect(plan.source).toBe('rules');
  expect(mockChat).not.toHaveBeenCalled();
});
