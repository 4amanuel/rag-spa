<template>
  <q-page class="q-pa-md" style="max-width: 720px; margin: 0 auto">
<q-card
    class="my-card text-white"
    style="background: radial-gradient(circle, #35a2ff 0%, #014a88 100%)"
  >
    <q-card-section>
      <div class="text-h6">RAG sample porfolio</div>
      <div class="text-subtitle2">by 4amanuel</div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      This RAG demo app is a single-page application (SPA) built with Quasar and Vue 3. It allows users to load a text document, index its content, and ask questions about the text using a language model. The app demonstrates how to implement a retrieval-augmented generation (RAG) system in a web application.
      All the model and index are done on the client side, no server is needed. Models will be loaded from hugging face and it uses a webgpu as its choice of compute hardware on the users browser, future quality of life improvements will be added and will be listed in README.md of the project repository.
     </q-card-section>
  </q-card>

    <q-banner rounded class="bg-grey-2 q-mb-md">
      <template #avatar>
        <q-spinner v-if="isBusy" color="primary" size="2em" />
        <q-icon v-else name="smart_toy" color="primary" size="2em" />
      </template>
      Status: {{ status }}
    </q-banner>

    <q-input
      v-model="sourceText"
      type="textarea"
       outlined
      label="Knowledge Base Text"
      rows="4"
      class="q-mb-sm"
    />

    <DocumentLoader
      class="q-mb-md"
      @update:model-value="sourceText = $event"
    />

    <q-btn
      label="Index Text"
      color="secondary"
      :loading="isBusy"
      no-caps
      class="q-mb-lg"
      @click="handleIndex"
    />

    <q-input
      v-model="question"
      outlined
      no-caps
      label="Ask a question about the text"
      class="q-mb-sm"
      @keyup.enter="handleAsk"
    />

    <q-btn
      label="Ask LLM"
      color="primary"
      no-caps
      :disable="!isReady || isBusy"
      @click="handleAsk"
    />

    <q-card v-if="answer" flat bordered class="q-mt-md">
      <q-card-section>
        <div class="text-subtitle2 text-grey-7">Answer</div>
        <div class="q-mt-xs">{{ answer }}</div>
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import DocumentLoader from '@/components/DocumentLoader.vue';
import { useBrowserRag } from '../../rag-lib/rag-index';

const { status, isReady, isBusy, indexText, askQuestion } = useBrowserRag();

const sourceText = ref(
  'Sample demo document text. You can load a document using the "Load a text document" button or Using the load demo document button. After loading the document, click "Index Text" to index the content. Then, you can ask questions about the text using the input field below.'
);
const question = ref('Summarize the document.');
const answer = ref('');

async function handleIndex() {
  await indexText(sourceText.value);
}

async function handleAsk() {
  if (!question.value.trim()) return;
  answer.value = await askQuestion(question.value);
}
</script>
