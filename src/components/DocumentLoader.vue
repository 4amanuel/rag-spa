<template>
  <div class="document-loader">
    <q-file
      :model-value="selectedFile"
      accept=".txt,text/plain"
      outlined
      label="Load a text document"
      clearable
      no-caps
      @update:model-value="handleFile"
    >
      <template #prepend>
        <q-icon name="attach_file" />
      </template>
    </q-file>
    <q-btn
      flat
      color="primary"
      label="Load demo document From https://www.rfc-editor.org/rfc/rfc1149.txt"
      :loading="isLoadingDemo"
      outlined
      no-caps
      class="q-mt-sm"
      @click="loadDemoDocument"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { readDocumentFile } from '@/utils/readDocumentFile';

const emit = defineEmits<{
  'update:modelValue': [value: string];
  loaded: [fileName: string, text: string];
}>();

const selectedFile = ref<File | null>(null);
const isLoadingDemo = ref(false);

async function handleFile(file: File | null) {
  selectedFile.value = file;
  if (!file) return;

  const text = await readDocumentFile(file);
  emit('update:modelValue', text);
  emit('loaded', file.name, text);
}

async function loadDemoDocument() {
  isLoadingDemo.value = true;
  try {
    const response = await fetch('https://www.rfc-editor.org/rfc/rfc1149.txt');
    if (!response.ok) throw new Error(`Unable to load demo document (${response.status})`);

    const text = await response.text();
    selectedFile.value = null;
    emit('update:modelValue', text);
    emit('loaded', 'demo-document.txt', text);
  } finally {
    isLoadingDemo.value = false;
  }
}
</script>
