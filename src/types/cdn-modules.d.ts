// src/types/cdn-modules.d.ts
declare module 'https://esm.sh' {
  export class Document {
    constructor(options: { text: string; id_?: string; metadata?: Record<string, unknown> });
  }

  export class VectorStoreIndex {
    static fromDocuments(documents: Document[]): Promise<VectorStoreIndex>;
    asQueryEngine(): {
      query(params: { query: string }): Promise<{ toString(): string }>;
    };
  }

  export abstract class BaseLLM {
    abstract metadata: {
      model: string;
      temperature: number;
      topP: number;
      contextWindow: number;
      tokenizer?: unknown;
    };
    abstract chat(params: {
      messages: Array<{ role: string; content: unknown }>;
    }): Promise<{ message: { role: string; content: string } }>;
    abstract complete(params: { prompt: string }): Promise<{ text: string }>;
  }

  export abstract class BaseEmbedding {
    abstract getTextEmbedding(text: string): Promise<number[]>;
    abstract getQueryEmbedding(query: string): Promise<number[]>;
  }

  export const Settings: {
    llm?: BaseLLM;
    embedModel?: BaseEmbedding;
  };
}

declare module 'https://esm.sh' {
  export function pipeline(
    task: 'feature-extraction' | 'text-generation',
    model: string,
    options?: {
      device?: 'webgpu' | 'wasm';
      dtype?: 'fp32' | 'fp16' | 'q8' | 'q4';
      progress_callback?: (progress: { status: string; progress?: number; file?: string }) => void;
    }
  ): Promise<(...args: unknown[]) => Promise<unknown>>;
}
