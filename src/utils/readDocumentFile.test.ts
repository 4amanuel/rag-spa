import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { readDocumentFile } from './readDocumentFile';

describe('readDocumentFile', () => {
  it('loads the demo text document', async () => {
    const demoText = await readFile('public/demo-document.txt', 'utf8');
    const file = {
      text: () => Promise.resolve(demoText),
    };

    await expect(readDocumentFile(file)).resolves.toBe(demoText);
  });
});
