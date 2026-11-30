import { ref } from 'vue';
import type { Line } from '../types/domain';
import { apiClient } from '../api/client';

export function useBatchLines() {
  const data = ref<Line[]>([]);
  const loading = ref<boolean>(false);
  const error = ref<unknown>(null);

  async function fetchLines(batchId: string): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      data.value = await apiClient.getBatchLines(batchId);
    } catch (err) {
      error.value = err;
    } finally {
      loading.value = false;
    }
  }

  function replaceLine(updated: Line): void {
    const idx = data.value.findIndex((l) => l.id === updated.id);
    if (idx !== -1) {
      data.value[idx] = updated;
    }
  }

  return {
    data,
    loading,
    error,
    fetchLines,
    replaceLine
  };
}