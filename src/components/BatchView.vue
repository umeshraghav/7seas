<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ApiClientError, type Line } from '../types';
import { apiClient } from '../api/client.ts';
import { useBatch } from '../services/useBatch.ts';
import { useBatchLines } from '../services/useBatchLines.ts';
import { allocate } from '../money/allocate.ts';
import { formatApiCents, parseCents } from '../money/cents.ts';
import { mockServer } from '../api/mockserver.ts';
import MockControls from '../components/MockControls.vue';
import BatchHeader from '../components/BatchHeader.vue';
import LinesTable from '../components/LineTable.vue';
import MatchDialog from '../components/MatchDialog.vue';
import type { RowConflict } from '../components/LineRow.vue';

const route = useRoute();
const batchId = computed(() => String(route.params.id || 'B-104'));

const {
  data: batchSummary,
  loading: batchLoading,
  error: batchError,
  fetchBatch
} = useBatch();

const {
  data: lines,
  loading: linesLoading,
  error: linesError,
  fetchLines,
  replaceLine
} = useBatchLines();

const pendingLineIds = ref<Set<string>>(new Set());
const conflictsByLine = ref<Record<string, RowConflict>>({});
const errorsByLine = ref<Record<string, string[]>>({});
const liveAnnouncement = ref('');

const matchingLine = ref<Line | null>(null);
const matchTriggerEl = ref<HTMLElement | null>(null);

const isReadOnly = computed(() => batchSummary.value?.batch.status === 'Posted');

function announce(message: string): void {
  liveAnnouncement.value = '';
  requestAnimationFrame(() => {
    liveAnnouncement.value = message;
  });
}

async function loadAll(): Promise<void> {
  conflictsByLine.value = {};
  errorsByLine.value = {};
  await Promise.all([fetchBatch(batchId.value), fetchLines(batchId.value)]);
}

onMounted(loadAll);
watch(batchId, loadAll);

function openMatchDialog(line: Line, triggerEl: HTMLElement | null): void {
  matchingLine.value = line;
  matchTriggerEl.value = triggerEl;
}

function clearLineMessages(lineId: string): void {
  const nextConflicts = { ...conflictsByLine.value };
  delete nextConflicts[lineId];
  conflictsByLine.value = nextConflicts;

  const nextErrors = { ...errorsByLine.value };
  delete nextErrors[lineId];
  errorsByLine.value = nextErrors;
}

async function handleApiFailure(
  err: unknown,
  snapshot: Line,
  attemptedLine: Line,
  retryPayload: RowConflict['retryPayload']
): Promise<void> {
  // Roll back optimistic row immediately
  replaceLine(snapshot);

  if (err instanceof ApiClientError) {
    const { problem } = err;

    if (problem.code === 'stale_version' && problem.current) {
      // Update base row to server's current state and display side-by-side diff
      replaceLine(problem.current);
      conflictsByLine.value = {
        ...conflictsByLine.value,
        [snapshot.id]: {
          attemptedLine,
          serverLine: problem.current,
          retryPayload
        }
      };
      announce(
        `Version conflict on line ${snapshot.id}. Choose Keep mine or Take theirs.`
      );
      return;
    }

    if (problem.code === 'batch_posted') {
      await loadAll();
      announce('Batch has been posted. Screen switched to read-only.');
      return;
    }

    if (problem.code === 'validation') {
      const messages = problem.errors
        ? Object.values(problem.errors).flat()
        : [problem.title];
      errorsByLine.value = {
        ...errorsByLine.value,
        [snapshot.id]: messages
      };
      announce(`Validation error on line ${snapshot.id}: ${messages.join(', ')}`);
      return;
    }
  }

  const fallback =
    err instanceof Error ? err.message : 'Unexpected error saving line';
  errorsByLine.value = {
    ...errorsByLine.value,
    [snapshot.id]: [fallback]
  };
  announce(`Error on line ${snapshot.id}: ${fallback}`);
}

async function applyMatch(
  line: Line,
  chargeIds: string[],
  versionOverride?: number
): Promise<void> {
  const snapshot = structuredClone(line);
  const effectiveVersion = versionOverride ?? line.version;
  clearLineMessages(line.id);

  // Build optimistic allocations using R4 allocate() if charges are known
  const optimisticAllocations = chargeIds.map((cid) => ({
    chargeId: cid,
    amount: line.paid
  }));

  // Compute exact optimistic split if charge amounts are available in seed/cache
  const knownCharges = await mockServer.searchCharges(line.claimId, 50).catch(() => []);
  const matchedChargeObjs = chargeIds
    .map((id) => knownCharges.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const resolvedAllocations =
    matchedChargeObjs.length === chargeIds.length
      ? allocate(
          parseCents(line.paid),
          matchedChargeObjs.map((c) => ({
            id: c.id,
            amountCents: parseCents(c.amount)
          }))
        ).map((a) => ({
          chargeId: a.chargeId,
          amount: formatApiCents(a.amountCents)
        }))
      : optimisticAllocations;

  const optimisticLine: Line = {
    ...snapshot,
    state: 'Matched',
    reason: undefined,
    allocations: resolvedAllocations,
    version: effectiveVersion + 1
  };

  replaceLine(optimisticLine);
  pendingLineIds.value = new Set([...pendingLineIds.value, line.id]);

  try {
    const confirmed = await apiClient.matchLine(line.id, {
      version: effectiveVersion,
      chargeIds
    });
    replaceLine(confirmed);
    announce(`Line ${line.id} matched.`);
  } catch (err) {
    await handleApiFailure(err, snapshot, optimisticLine, {
      kind: 'match',
      chargeIds
    });
  } finally {
    const nextPending = new Set(pendingLineIds.value);
    nextPending.delete(line.id);
    pendingLineIds.value = nextPending;
  }
}

async function applyStateChange(
  line: Line,
  nextState: 'Unmatched' | 'Suspense' | 'Excluded',
  reason?: string,
  versionOverride?: number
): Promise<void> {
  const snapshot = structuredClone(line);
  const effectiveVersion = versionOverride ?? line.version;
  clearLineMessages(line.id);

  const optimisticLine: Line = {
    ...snapshot,
    state: nextState,
    reason: nextState === 'Excluded' ? reason : undefined,
    allocations: [],
    version: effectiveVersion + 1
  };

  replaceLine(optimisticLine);
  pendingLineIds.value = new Set([...pendingLineIds.value, line.id]);

  try {
    const confirmed = await apiClient.updateLineState(line.id, {
      version: effectiveVersion,
      state: nextState,
      reason
    });
    replaceLine(confirmed);
    announce(`Line ${line.id} moved to ${nextState}.`);
  } catch (err) {
    await handleApiFailure(err, snapshot, optimisticLine, {
      kind: 'state',
      state: nextState,
      reason
    });
  } finally {
    const nextPending = new Set(pendingLineIds.value);
    nextPending.delete(line.id);
    pendingLineIds.value = nextPending;
  }
}

async function handleKeepMine(lineId: string): Promise<void> {
  const conflict = conflictsByLine.value[lineId];
  if (!conflict) return;

  const currentServerLine = conflict.serverLine;
  clearLineMessages(lineId);

  if (conflict.retryPayload.kind === 'match') {
    await applyMatch(
      currentServerLine,
      conflict.retryPayload.chargeIds,
      currentServerLine.version
    );
  } else {
    await applyStateChange(
      currentServerLine,
      conflict.retryPayload.state,
      conflict.retryPayload.reason,
      currentServerLine.version
    );
  }
}

function handleTakeTheirs(lineId: string): void {
  const conflict = conflictsByLine.value[lineId];
  if (!conflict) return;
  replaceLine(conflict.serverLine);
  clearLineMessages(lineId);
  announce(`Kept server version for line ${lineId}.`);
}
</script>


<template>
  <main class="mx-auto max-w-[1320px] p-5">
    <div
      class="sr-only"
      aria-live="polite"
      role="status"
    >
      {{ liveAnnouncement }}
    </div>

    <MockControls @reload="loadAll" />

    <!-- Loading State -->
    <div
      v-if="batchLoading || linesLoading"
      class="rounded-lg border border-gray-200 bg-white p-8 text-center"
    >
      Loading batch {{ batchId }}...
    </div>

    <!-- Error State -->
    <div
      v-else-if="batchError || linesError"
      class="rounded-lg border border-gray-200 bg-white p-8 text-center text-red-600"
      role="alert"
    >
      Could not load batch {{ batchId }}.
    </div>

    <template v-else-if="batchSummary">
      <BatchHeader
        :batch="batchSummary.batch"
        :lines="lines"
      />

      <LinesTable
        :lines="lines"
        :is-read-only="isReadOnly"
        :pending-line-ids="pendingLineIds"
        :conflicts-by-line="conflictsByLine"
        :errors-by-line="errorsByLine"
        @open-match="openMatchDialog"
        @set-suspense="(l) => applyStateChange(l, 'Suspense')"
        @set-unmatched="(l) => applyStateChange(l, 'Unmatched')"
        @set-excluded="(l, reason) => applyStateChange(l, 'Excluded', reason)"
        @keep-mine="handleKeepMine"
        @take-theirs="handleTakeTheirs"
      />
    </template>

    <MatchDialog
      v-if="matchingLine"
      :line="matchingLine"
      :return-focus-el="matchTriggerEl"
      @close="matchingLine = null"
      @confirm="
        (ids) => {
          const target = matchingLine;
          matchingLine = null;
          if (target) applyMatch(target, ids);
        }
      "
    />
  </main>
</template>


 