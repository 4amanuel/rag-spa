import { beforeEach, describe, expect, it, vi } from 'vitest';

const llamaMocks = vi.hoisted(() => ({
  documentTexts: [] as string[],
  fromDocuments: vi.fn(),
  query: vi.fn(),
}));

vi.mock('@huggingface/transformers', () => {
  const extractor = vi.fn(() =>
    Promise.resolve({ data: new Float32Array([0.1, 0.2]) })
  );

  const generator = Object.assign(
    vi.fn(() =>
      Promise.resolve([{ generated_text: '<answer>Test answer</answer>' }])
    ),
    {
      tokenizer: {
        apply_chat_template: vi.fn(() => 'formatted prompt'),
      },
    }
  );

  return {
    env: { allowLocalModels: true },
    pipeline: vi.fn((task: string) =>
      Promise.resolve(task === 'feature-extraction' ? extractor : generator)
    ),
  };
});

vi.mock('llamaindex', () => {
  class BaseLLM {}
  class BaseEmbedding {}

  class Document {
    constructor({ text }: { text: string }) {
      llamaMocks.documentTexts.push(text);
    }
  }

  class PromptTemplate {}

  class VectorStoreIndex {
    static fromDocuments = llamaMocks.fromDocuments;

    asQueryEngine(options: unknown) {
      void options;
      return { query: llamaMocks.query };
    }
  }

  return {
    BaseLLM,
    BaseEmbedding,
    Document,
    PromptTemplate,
    Settings: {},
    VectorStoreIndex,
    getResponseSynthesizer: vi.fn(() => ({})),
  };
});

import { useBrowserRag } from './rag-index';

describe('useBrowserRag integration', () => {
  beforeEach(() => {
    llamaMocks.documentTexts.length = 0;
    llamaMocks.fromDocuments.mockReset();
    llamaMocks.query.mockReset();
  });

  it('loads models, indexes text, and answers a question', async () => {
    llamaMocks.fromDocuments.mockResolvedValue(
      new (class {
        asQueryEngine() {
          return { query: llamaMocks.query };
        }
      })()
    );
    llamaMocks.query.mockResolvedValue({
      toString: () => 'Project Helios deploys solar microgrids.',
    });

    const rag = useBrowserRag();
    await rag.initModels();
    await rag.indexText('Project Helios deploys solar microgrids.');
    const answer = await rag.askQuestion('What does Project Helios do?');

    expect(rag.isReady.value).toBe(true);
    expect(rag.status.value).toBe('Done');
    expect(llamaMocks.documentTexts).toEqual([
      'Project Helios deploys solar microgrids.',
    ]);
    expect(llamaMocks.fromDocuments).toHaveBeenCalledOnce();
    expect(llamaMocks.query).toHaveBeenCalledWith({
      query: 'What does Project Helios do?',
    });
    expect(answer).toBe('Project Helios deploys solar microgrids.');
  });
});
