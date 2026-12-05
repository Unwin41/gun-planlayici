import { expect, it } from '@jest/globals';

import { LOCAL_MODEL, formatBytes } from '@/localModel/model';

it('formats sizes in Turkish style', () => {
  expect(formatBytes(3.1e9)).toBe('3,1 GB');
  expect(formatBytes(420e6)).toBe('420 MB');
});

it('points at a direct, ungated GGUF file', () => {
  expect(LOCAL_MODEL.url).toMatch(/^https:\/\/huggingface\.co\/.+\/resolve\/main\/.+\.gguf$/);
  expect(LOCAL_MODEL.minValidBytes).toBeLessThan(LOCAL_MODEL.approxBytes);
});
