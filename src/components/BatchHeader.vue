
<script setup lang="ts">
import { computed } from 'vue';
import type { Batch, Line, LineState } from '../types';
import { formatCents, parseCents } from '../money/cents';
import { readiness } from '../batch/readiness';

const props = defineProps<{
  batch: Batch;
  lines: Line[];
}>();

const stateTotals = computed(() => {
  const sums: Record<LineState, number> = {
    Matched: 0,
    Unmatched: 0,
    Suspense: 0,
    Excluded: 0
  };

  for (const line of props.lines) {
    sums[line.state] += parseCents(line.paid);
  }

  return sums;
});

const expectedCents = computed(() => parseCents(props.batch.expectedAmount));

const accountedCents = computed(
  () =>
    stateTotals.value.Matched +
    stateTotals.value.Suspense +
    stateTotals.value.Excluded
);

const differenceCents = computed(
  () => expectedCents.value - accountedCents.value
);

const statusSummary = computed(() => readiness(props.batch, props.lines));
</script>

<template>
  <header class="mb-4 rounded-lg border border-border bg-surface p-5">
    <!-- Header top -->
    <div class="mb-4 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="mb-1 text-2xl font-semibold text-text">
          Batch {{ batch.id }}
        </h1>

        <p class="m-0 text-sm text-muted">
          Lab: <strong class="font-semibold text-text">{{ batch.labId }}</strong>
          · Status:
          <span
            class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold"
            :class="
              batch.status === 'Posted'
                ? 'bg-slate-200 text-slate-700'
                : 'bg-sky-100 text-sky-700'
            "
          >
            {{ batch.status }}
          </span>
        </p>
      </div>

      <!-- Readiness status -->
      <div
        class="min-w-60 rounded-lg border p-3"
        :class="
          statusSummary.ready
            ? 'border-green-300 bg-success-bg text-success'
            : 'border-amber-300 bg-warning-bg text-warning'
        "
        data-testid="readiness-status"
      >
        <div class="font-bold">
          {{ statusSummary.ready ? 'Ready to post' : 'Not ready' }}
        </div>

        <ul
          v-if="!statusSummary.ready"
          class="mt-1 list-disc pl-5 text-sm"
        >
          <li v-for="reason in statusSummary.reasons" :key="reason">
            {{ reason }}
          </li>
        </ul>
      </div>
    </div>

    <!-- Metrics -->
    <div class="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3">
      <div class="rounded-md border border-border bg-bg px-3 py-2.5">
        <span class="block text-xs text-muted">Expected Amount</span>
        <span
          class="mt-1 block text-lg font-bold tabular-nums text-text"
          data-testid="expected-amount"
        >
          {{ formatCents(expectedCents) }}
        </span>
      </div>

      <div class="rounded-md border border-border bg-bg px-3 py-2.5">
        <span class="block text-xs text-muted">Matched</span>
        <span
          class="mt-1 block text-lg font-bold tabular-nums text-success"
          data-testid="total-matched"
        >
          {{ formatCents(stateTotals.Matched) }}
        </span>
      </div>

      <div class="rounded-md border border-border bg-bg px-3 py-2.5">
        <span class="block text-xs text-muted">Unmatched</span>
        <span
          class="mt-1 block text-lg font-bold tabular-nums text-danger"
          data-testid="total-unmatched"
        >
          {{ formatCents(stateTotals.Unmatched) }}
        </span>
      </div>

      <div class="rounded-md border border-border bg-bg px-3 py-2.5">
        <span class="block text-xs text-muted">Suspense</span>
        <span
          class="mt-1 block text-lg font-bold tabular-nums text-warning"
          data-testid="total-suspense"
        >
          {{ formatCents(stateTotals.Suspense) }}
        </span>
      </div>

      <div class="rounded-md border border-border bg-bg px-3 py-2.5">
        <span class="block text-xs text-muted">Excluded</span>
        <span
          class="mt-1 block text-lg font-bold tabular-nums text-muted"
          data-testid="total-excluded"
        >
          {{ formatCents(stateTotals.Excluded) }}
        </span>
      </div>

      <div class="rounded-md border border-border bg-bg px-3 py-2.5">
        <span class="block text-xs text-muted">Difference from Expected</span>
        <span
          class="mt-1 block text-lg font-bold tabular-nums text-text"
          data-testid="difference-amount"
        >
          {{ formatCents(differenceCents) }}
        </span>
      </div>
    </div>
  </header>
</template>
