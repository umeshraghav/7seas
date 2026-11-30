import { onBeforeUnmount, ref } from 'vue';
import type { Charge } from '../types/domain';
import { apiClient } from '../api/client';

export function useChargeSearch(debounceMs = 300) {
  const data = ref<Charge[]>([]);
  const loading = ref<boolean>(false);
  const error = ref<unknown>(null);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;
  let latestRequestSeq = 0;

  function cancelPending(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (activeController !== null) {
      activeController.abort();
      activeController = null;
    }
  }

  function search(query: string, limit = 20): void {
    cancelPending();
    latestRequestSeq += 1;
    const seq = latestRequestSeq;

    const trimmed = query.trim();
    if (!trimmed) {
      data.value = [];
      loading.value = false;
      error.value = null;
      return;
    }

    loading.value = true;
    error.value = null;

    timer = setTimeout(async () => {
      timer = null;
      const controller = new AbortController();
      activeController = controller;

      try {
        const results = await apiClient.searchCharges(
          trimmed,
          limit,
          controller.signal
        );
        if (seq !== latestRequestSeq) return;
        data.value = results;
        error.value = null;
        loading.value = false;
      } catch (err) {
        if (seq !== latestRequestSeq) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        error.value = err;
        loading.value = false;
      }
    }, debounceMs);
  }

  function reset(): void {
    cancelPending();
    latestRequestSeq += 1;
    data.value = [];
    loading.value = false;
    error.value = null;
  }

  onBeforeUnmount(() => {
    cancelPending();
  });

  return {
    data,
    loading,
    error,
    search,
    reset
  };
}