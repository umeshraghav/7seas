<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Line, LineState } from '../types';
import { parseCents } from '../money/cents';
import LineRow, { type RowConflict } from './LineRow.vue';

const props = defineProps<{
  lines: Line[];
  isReadOnly: boolean;
  pendingLineIds: Set<string>;
  conflictsByLine: Record<string, RowConflict>;
  errorsByLine: Record<string, string[]>;
}>();

const emit = defineEmits<{
  (e: 'open-match', line: Line, triggerEl: HTMLElement | null): void;
  (e: 'set-suspense', line: Line): void;
  (e: 'set-unmatched', line: Line): void;
  (e: 'set-excluded', line: Line, reason: string): void;
  (e: 'keep-mine', lineId: string): void;
  (e: 'take-theirs', lineId: string): void;
}>();

const stateFilter = ref<'ALL' | LineState>('ALL');
const sortBy = ref<'dateOfService' | 'paid'>('dateOfService');
const sortDir = ref<'asc' | 'desc'>('asc');

const filteredAndSortedLines = computed(() => {
  const filtered =
    stateFilter.value === 'ALL'
      ? props.lines
      : props.lines.filter((l) => l.state === stateFilter.value);

  return [...filtered].sort((a, b) => {
    let cmp = 0;
    if (sortBy.value === 'dateOfService') {
      cmp =
        a.dateOfService < b.dateOfService
          ? -1
          : a.dateOfService > b.dateOfService
            ? 1
            : a.id.localeCompare(b.id);
    } else {
      cmp = parseCents(a.paid) - parseCents(b.paid);
      if (cmp === 0) cmp = a.id.localeCompare(b.id);
    }
    return sortDir.value === 'asc' ? cmp : -cmp;
  });
});
</script>


<template>
  <section class="overflow-hidden rounded-lg border border-gray-200 bg-white">

    <div
      class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3"
    >
      <div class="flex items-center gap-2">
        <label
          for="state-filter"
          class="text-sm font-medium text-gray-700"
        >
          Filter by state:
        </label>

        <select
          id="state-filter"
          v-model="stateFilter"
          class="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        >
          <option value="ALL">All ({{ lines.length }})</option>
          <option value="Unmatched">Unmatched</option>
          <option value="Matched">Matched</option>
          <option value="Suspense">Suspense</option>
          <option value="Excluded">Excluded</option>
        </select>
      </div>

      <div class="flex items-center gap-2">
        <label
          for="sort-by"
          class="text-sm font-medium text-gray-700"
        >
          Sort by:
        </label>

        <select
          id="sort-by"
          v-model="sortBy"
          class="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        >
          <option value="dateOfService">Date of Service</option>
          <option value="paid">Paid Amount</option>
        </select>

        <button
          type="button"
          class="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-200"
          @click="sortDir = sortDir === 'asc' ? 'desc' : 'asc'"
        >
          {{ sortDir === 'asc' ? '↑ Asc' : '↓ Desc' }}
        </button>
      </div>
    </div>

   
    <div class="overflow-x-auto">
      <table class="w-full border-collapse">
        <thead>
          <tr>
            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Line
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Claim
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Code
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Date of Service
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-gray-600">
              Billed
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-gray-600">
              Paid
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-gray-600">
              Adjustments
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Validity
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              State
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Remark
            </th>

            <th class="border-b border-gray-200 bg-slate-100 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Actions
            </th>
          </tr>
        </thead>

        <tbody>
          <LineRow
            v-for="line in filteredAndSortedLines"
            :key="line.id"
            :line="line"
            :is-read-only="isReadOnly"
            :is-pending="pendingLineIds.has(line.id)"
            :conflict="conflictsByLine[line.id]"
            :validation-errors="errorsByLine[line.id]"
            @open-match="(l, el) => emit('open-match', l, el)"
            @set-suspense="(l) => emit('set-suspense', l)"
            @set-unmatched="(l) => emit('set-unmatched', l)"
            @set-excluded="(l, reason) => emit('set-excluded', l, reason)"
            @keep-mine="(id) => emit('keep-mine', id)"
            @take-theirs="(id) => emit('take-theirs', id)"
          />

          <tr v-if="filteredAndSortedLines.length === 0">
            <td
              colspan="11"
              class="px-4 py-6 text-center text-sm text-gray-500"
            >
              No lines match the active filter.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

  </section>
</template>
