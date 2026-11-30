<script setup lang="ts">
import { reactive } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { mockServer } from '../api/mockserver';

const emit = defineEmits<{
  (e: 'reload'): void;
}>();

const route = useRoute();
const router = useRouter();
const config = reactive(mockServer.config);

function switchBatch(batchId: string): void {
  router.push(`/batches/${batchId}`);
}

function resetSeed(): void {
  mockServer.reset();
  config.failNextRequest = mockServer.config.failNextRequest;
  emit('reload');
}
</script>

 
<template>
  <aside
    class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-800 px-4 py-3 text-sm text-slate-50"
    aria-label="Mock API Controls"
  >
    <!-- Batch Selection -->
    <div class="flex flex-wrap items-center gap-2">
      <strong>Batch:</strong>

      <button
        type="button"
        :class="[
          'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
          route.params.id === 'B-104'
            ? 'border-blue-500 bg-blue-600 text-white'
            : 'border-slate-500 bg-slate-700 text-slate-200 hover:bg-slate-600'
        ]"
        @click="switchBatch('B-104')"
      >
        B-104 (Reference)
      </button>

      <button
        type="button"
        :class="[
          'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
          route.params.id === 'B-105'
            ? 'border-blue-500 bg-blue-600 text-white'
            : 'border-slate-500 bg-slate-700 text-slate-200 hover:bg-slate-600'
        ]"
        @click="switchBatch('B-105')"
      >
        B-105 (Posted)
      </button>

      <button
        type="button"
        :class="[
          'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
          route.params.id === 'B-500'
            ? 'border-blue-500 bg-blue-600 text-white'
            : 'border-slate-500 bg-slate-700 text-slate-200 hover:bg-slate-600'
        ]"
        @click="switchBatch('B-500')"
      >
        B-500 (500 lines)
      </button>
    </div>

    <!-- Mock API Configuration -->
    <div class="flex flex-wrap items-center gap-2">
      <label for="delay-mode">
        <strong>Delay:</strong>
      </label>

      <select
        id="delay-mode"
        v-model="config.delayMode"
        class="rounded-md border border-slate-500 bg-slate-700 px-2 py-1.5 text-xs text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400"
      >
        <option value="none">0 ms (Instant)</option>
        <option value="fixed">Fixed (250 ms)</option>
        <option value="random">Random (100–1500 ms)</option>
      </select>

      <label class="inline-flex cursor-pointer items-center gap-2">
        <input
          v-model="config.failNextRequest"
          type="checkbox"
          class="h-4 w-4 rounded border-slate-400 text-blue-600 focus:ring-2 focus:ring-blue-400"
        />
        Fail next request
      </label>

      <button
        type="button"
        class="rounded-md border border-slate-500 bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
        @click="resetSeed"
      >
        Reset Seed
      </button>
    </div>
  </aside>
</template>
