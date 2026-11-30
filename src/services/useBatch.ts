import { ref } from 'vue';
import type { BatchSummaryResponse } from '../types/domain';
import { apiClient } from '../api/client';

export function useBatch() {
  const data = ref<BatchSummaryResponse | null>(null);
  const loading = ref<boolean>(false);
  const error = ref<unknown>(null);

  async function fetchBatch(batchId: string): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      data.value = await apiClient.getBatch(batchId);
    } catch (err) {
      error.value = err;
    } finally {
      loading.value = false;
    }
  }

  return {
    data,
    loading,
    error,
    fetchBatch
  };
}