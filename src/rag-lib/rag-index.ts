// src/rag-lib/rag-index.ts
import { ref } from 'vue';
import { BaseLLM,
  Document,
  Settings,
  VectorStoreIndex,
  BaseEmbedding,
  getResponseSynthesizer,
  type ChatResponse,
  type ChatResponseChunk,
  type CompletionResponse,
  type LLMChatParamsNonStreaming,
  type LLMChatParamsStreaming,
  type LLMCompletionParamsNonStreaming,
  type LLMCompletionParamsStreaming,
  type LLMMetadata,
  type MessageContent,
  PromptTemplate, } from 'llamaindex';
import { pipeline, env, type TextGenerationPipeline} from '@huggingface/transformers'


env.allowLocalModels = false


function extractText(content: MessageContent): string {
  if (typeof content === "string") return content;
  return content
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

export function cleanAnswer(rawText: string): string {
  return (
    rawText
      // 1. Strip any Qwen3 <think> blocks
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/<think>[\s\S]*/gi, "")
      // 2. Cut immediately at </answer> or any hallucinated follow-up tags
      .split(/<\/answer>/i)[0]
      ?.split(/<question>/i)[0]
      ?.split(/\n\s*Answer:/i)[0]
      ?.replace(/^<answer>\s*/i, "")
      .trim() ?? ""
  );
}




class LocalHuggingFaceLLM extends BaseLLM {
  override metadata: LLMMetadata = {
    model: "onnx-community/Qwen2.5-0.5B-Instruct",
    temperature: 0,
    topP: 1,
    contextWindow: 4096,
    tokenizer: undefined,
    structuredOutput: false,
  };

  constructor(private generator: TextGenerationPipeline) {
    super();
  }

  private async runInference(
    messages: Array<{ role: string; content: string }>
  ): Promise<{ reply: string; raw: object | null }> {
    // Apply chat template with enable_thinking: false and prefill <answer>
    const prompt = this.generator.tokenizer.apply_chat_template(
      [
        {
          role: "system",
          content:
            "Answer in 1-2 short sentences using ONLY the provided context. Wrap your answer in <answer> and </answer> tags.",
        },
        ...messages,
      ],
      {
        tokenize: false,
        add_generation_prompt: true,
        enable_thinking: false,
      } as Record<string, unknown>
    ) as unknown as string;

    const output = await this.generator(`${prompt}<answer>`, {
      max_new_tokens: 64,
      do_sample: false,
      repetition_penalty: 1.15,
      return_full_text: false,
      stop_strings: ["</answer>", "<question>", "\nAnswer:"],
      tokenizer: this.generator.tokenizer,
    });

    const first = Array.isArray(output) ? output[0] : output;
    const rawGenerated =
      typeof first?.generated_text === "string" ? first.generated_text : "";

    return {
      reply: cleanAnswer(rawGenerated),
      raw: output ?? null,
    };
  }

  override chat(
    params: LLMChatParamsStreaming
  ): Promise<AsyncIterable<ChatResponseChunk>>;
  override chat(
    params: LLMChatParamsNonStreaming
  ): Promise<ChatResponse>;
  override async chat(
    params: LLMChatParamsStreaming | LLMChatParamsNonStreaming
  ): Promise<ChatResponse | AsyncIterable<ChatResponseChunk>> {
    const formattedMessages = params.messages.map((msg) => ({
      role: msg.role,
      content: extractText(msg.content),
    }));

    const { reply, raw } = await this.runInference(formattedMessages);

    if (params.stream) {
      return (async function* (): AsyncGenerator<ChatResponseChunk> {
        await Promise.resolve();
        yield { delta: reply, raw };
      })();
    }

    return {
      message: { role: "assistant", content: reply },
      raw,
    };
  }

  override complete(
    params: LLMCompletionParamsStreaming
  ): Promise<AsyncIterable<CompletionResponse>>;
  override complete(
    params: LLMCompletionParamsNonStreaming
  ): Promise<CompletionResponse>;
  override async complete(
    params: LLMCompletionParamsStreaming | LLMCompletionParamsNonStreaming
  ): Promise<CompletionResponse | AsyncIterable<CompletionResponse>> {
    const promptText = extractText(params.prompt);
    const { reply, raw } = await this.runInference([
      { role: "user", content: promptText },
    ]);

    if (params.stream) {
      return (async function* (): AsyncGenerator<CompletionResponse> {
        await Promise.resolve();
        yield { text: reply, raw };
      })();
    }

    return { text: reply, raw };
  }
}



type FeatureExtractor = (
  text: string,
  options: { pooling: 'mean'; normalize: boolean }
) => Promise<{ data: Float32Array }>;

class TransformersEmbedding extends BaseEmbedding {
  constructor(private extractor: FeatureExtractor) {
    super();
  }

  async getTextEmbedding(text: string): Promise<number[]> {
    const output = await this.extractor(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  }
}



export function useBrowserRag() {
  const status = ref<string>('Idle');
  const isReady = ref<boolean>(false);
  const isBusy = ref<boolean>(false);
  let index: VectorStoreIndex | null = null;

  async function initModels() {
    if (isReady.value) return;
    isBusy.value = true;

    try {
      const device = 'gpu' in navigator ? 'webgpu' : 'wasm';
      status.value = `Loading embedding model (${device.toUpperCase()})...`;


      /**
       * load model embedding  
       * load model llm 
       * // skipped // "onnx-community/gemma-3-270m-it-ONNX", 
          // { device, dtype: "q4" } 
       */

      const extractor = (await pipeline(
        'feature-extraction',
        'Xenova/bge-small-en-v1.5',
        { device, dtype: 'q8' }
      )) as unknown as FeatureExtractor;

      Settings.embedModel = new TransformersEmbedding(extractor);
      const generator = await pipeline(
          "text-generation",
          // "onnx-community/Qwen3-0.6B-ONNX",
          "onnx-community/SmolLM2-360M-Instruct-ONNX",
          { device, dtype: "q4" } // Uses 4-bit quantized ONNX weights for fast CPU inference
          
        );

      Settings.llm = new LocalHuggingFaceLLM(generator);
      isReady.value = true;
      status.value = 'Models ready';
    } finally {
      isBusy.value = false;
    }
  }

  async function indexText(rawText: string) {
    if (!isReady.value) await initModels();
    isBusy.value = true;
    status.value = 'Indexing document...';

    try {
      const doc = new Document({ text: rawText });
      index = await VectorStoreIndex.fromDocuments([doc]);
      status.value = 'Index ready';
    } finally {
      isBusy.value = false;
    }
  }

  async function askQuestion(query: string): Promise<string> {
    if (!index) throw new Error('No document indexed yet.');
    isBusy.value = true;
    status.value = 'Generating answer...';
    try {
        const qaTemplate = new PromptTemplate({
              templateVars: ['context', 'query'],
              template: `Answer or summarize using ONLY the facts below in 1-2 sentences. Wrap your response inside <answer> and </answer> tags. /no_think

                    Facts:
                    {context}

                    Question: {query}
                    <answer>`,
                    });
                const responseSynthesizer = getResponseSynthesizer('compact', {
                  textQATemplate: qaTemplate,
                });
        const queryEngine = index.asQueryEngine({
          similarityTopK: 2,
          responseSynthesizer
        });
        const res = await queryEngine.query({ query });
        console.log('Retrieved text',  res);
        //   res.sourceNodes?.forEach((node, i) => {
        //     console.log(`Chunk ${i} (score: ${node.score}):`, node.node.getContent().slice(0, 150));
        // });
        status.value = 'Done';
        return res.toString();
    } finally {
      isBusy.value = false;
    }
  }

  return {
    status,
    isReady,
    isBusy,
    initModels,
    indexText,
    askQuestion,
  };
}
