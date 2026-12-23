import { describe, expect, it } from 'vitest';
import { cleanAnswer } from './rag-index';

describe('cleanAnswer', () => {
  it('extracts the answer and removes thinking and follow-up sections', () => {
    expect(
      cleanAnswer(
        '<think>internal reasoning</think><answer>Project Helios deploys solar microgrids.</answer><question>Ignored'
      )
    ).toBe('Project Helios deploys solar microgrids.');
  });

  it('removes an unterminated thinking block', () => {
    expect(cleanAnswer('<think>internal reasoning')).toBe('');
  });
});
