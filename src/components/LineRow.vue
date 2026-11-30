<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Line } from '../types';
import { formatCents, parseCents } from '../money/cents';
import { isLineValid } from '../batch/readiness';

export interface RowConflict {
  attemptedLine: Line;
  serverLine: Line;
  retryPayload:
    | { kind: 'match'; chargeIds: string[] }
    | { kind: 'state'; state: 'Unmatched' | 'Suspense' | 'Excluded'; reason?: string };
}

const props = defineProps<{
  line: Line;
  isReadOnly: boolean;
  isPending: boolean;
  conflict?: RowConflict;
  validationErrors?: string[];
}>();

const emit = defineEmits<{
  (e: 'open-match', line: Line, triggerEl: HTMLElement | null): void;
  (e: 'set-suspense', line: Line): void;
  (e: 'set-unmatched', line: Line): void;
  (e: 'set-excluded', line: Line, reason: string): void;
  (e: 'keep-mine', lineId: string): void;
  (e: 'take-theirs', lineId: string): void;
}>();

const showExcludeForm = ref(false);
const excludeReason = ref('');
const localExcludeError = ref('');
const matchBtnRef = ref<HTMLButtonElement | null>(null);

const valid = computed(() => isLineValid(props.line));

const disabledR1Reason = computed(() =>
  valid.value
    ? ''
    : 'Disabled: invalid line (billed != paid + adjustments) can only be excluded'
);

function submitExclude(): void {
  const trimmed = excludeReason.value.trim();
  if (trimmed.length < 1 || trimmed.length > 200) {
    localExcludeError.value = 'Reason must be between 1 and 200 characters.';
    return;
  }
  localExcludeError.value = '';
  showExcludeForm.value = false;
  emit('set-excluded', props.line, trimmed);
  excludeReason.value = '';
}
</script>


<template>
  <tr
    :data-testid="`line-row-${line.id}`"
    :class="[
      !valid ? 'bg-red-50' : '',
      conflict ? 'bg-amber-50' : ''
    ]"
    v-memo="[line, isReadOnly, isPending, conflict, validationErrors, showExcludeForm, excludeReason, localExcludeError]"
  >
    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      <strong>{{ line.id }}</strong>
      <div class="text-xs text-gray-500">v{{ line.version }}</div>
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      {{ line.claimId }}
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      {{ line.code }}
      <div v-if="line.originalCode" class="text-xs text-gray-500">
        orig: {{ line.originalCode }}
      </div>
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      {{ line.dateOfService }}
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-right text-sm tabular-nums whitespace-nowrap">
      {{ formatCents(parseCents(line.billed)) }}
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-right text-sm tabular-nums whitespace-nowrap">
      {{ formatCents(parseCents(line.paid)) }}
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-right text-sm tabular-nums whitespace-nowrap">
      {{ formatCents(parseCents(line.adjustments)) }}
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      <span
        v-if="valid"
        class="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-green-700 bg-green-100"
      >
        ✓ Valid
      </span>

      <span
        v-else
        class="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 bg-red-100"
        role="status"
      >
        <span aria-hidden="true">⚠</span>
        Invalid (Math mismatch)
      </span>
    </td>

    <td class="px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      <span
        class="inline-block rounded-full px-2 py-1 text-xs font-semibold"
        :class="{
          'bg-green-100 text-green-700': line.state === 'Matched',
          'bg-yellow-100 text-yellow-700': line.state === 'Unmatched',
          'bg-indigo-100 text-indigo-800': line.state === 'Suspense',
          'bg-slate-100 text-slate-600': line.state === 'Excluded'
        }"
      >
        {{ line.state }}
      </span>

      <div v-if="line.allocations.length > 0" class="mt-1 text-xs text-gray-500">
        <div v-for="a in line.allocations" :key="a.chargeId">
          {{ a.chargeId }}: {{ formatCents(parseCents(a.amount)) }}
        </div>
      </div>

      <div v-if="line.reason" class="mt-1 text-xs text-gray-500">
        Reason: {{ line.reason }}
      </div>
    </td>

    <td class="max-w-[220px] break-words px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      {{ line.remark ?? '' }}
    </td>

    <td class="min-w-[270px] px-3 py-2.5 border-b border-gray-200 align-top text-sm">
      <div v-if="!isReadOnly" class="flex flex-wrap gap-1.5">
        <button
          ref="matchBtnRef"
          type="button"
          :disabled="!valid || isPending"
          :title="disabledR1Reason || 'Match line to charge(s)'"
          class="rounded border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          @click="emit('open-match', line, matchBtnRef)"
        >
          Match...
        </button>

        <button
          type="button"
          :disabled="!valid || isPending || line.state === 'Suspense'"
          :title="disabledR1Reason || 'Move to Suspense'"
          class="rounded border border-indigo-600 bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          @click="emit('set-suspense', line)"
        >
          Suspense
        </button>

        <button
          type="button"
          :disabled="isPending || line.state === 'Excluded'"
          class="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          @click="showExcludeForm = !showExcludeForm"
        >
          Exclude
        </button>

        <button
          type="button"
          :disabled="!valid || isPending || line.state === 'Unmatched'"
          :title="disabledR1Reason || 'Reset to Unmatched'"
          class="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          @click="emit('set-unmatched', line)"
        >
          Unmatch
        </button>
      </div>

      <span v-else class="text-xs text-gray-500">
        Read-only (Posted)
      </span>

      <div
        v-if="!valid && !isReadOnly"
        class="mt-1 text-xs text-red-600"
      >
        Only Exclude is permitted for invalid lines.
      </div>

      <!-- Inline Exclude Reason Prompt -->
      <div
        v-if="showExcludeForm && !isReadOnly"
        class="mt-2 rounded-md border border-gray-200 bg-gray-50 p-2"
      >
        <label :for="`exclude-reason-${line.id}`" class="sr-only">
          Exclusion reason for {{ line.id }}
        </label>

        <input
          :id="`exclude-reason-${line.id}`"
          v-model="excludeReason"
          type="text"
          maxlength="200"
          placeholder="Exclusion reason (1-200 chars)"
          class="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
          @keydown.enter.prevent="submitExclude"
        />

        <div class="mt-2 flex gap-2">
          <button
            type="button"
            class="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            @click="submitExclude"
          >
            Confirm
          </button>

          <button
            type="button"
            class="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
            @click="showExcludeForm = false"
          >
            Cancel
          </button>
        </div>

        <div v-if="localExcludeError" class="mt-1 text-xs text-red-600">
          {{ localExcludeError }}
        </div>
      </div>

      <!-- 422 Validation Errors -->
      <div
        v-if="validationErrors && validationErrors.length > 0"
        class="mt-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700"
        :data-testid="`row-error-${line.id}`"
      >
        <div v-for="(err, i) in validationErrors" :key="i">
          {{ err }}
        </div>
      </div>

      <!-- 409 Stale Version Conflict -->
      <div
        v-if="conflict"
        class="mt-2 rounded-md border border-amber-400 bg-amber-50 p-2 text-sm"
        :data-testid="`row-conflict-${line.id}`"
      >
        <div class="mb-1 font-bold text-amber-800">
          Version conflict (server is v{{ conflict.serverLine.version }})
        </div>

        <div class="mb-2 flex flex-col gap-1">
          <div>
            <strong>Your change:</strong>
            {{ conflict.attemptedLine.state }}

            <span v-if="conflict.attemptedLine.allocations.length">
              ({{
                conflict.attemptedLine.allocations
                  .map((a) => `${a.chargeId} ${formatCents(parseCents(a.amount))}`)
                  .join(', ')
              }})
            </span>

            <span v-if="conflict.attemptedLine.reason">
              — "{{ conflict.attemptedLine.reason }}"
            </span>
          </div>

          <div>
            <strong>Server current:</strong>
            {{ conflict.serverLine.state }}

            <span v-if="conflict.serverLine.allocations.length">
              ({{
                conflict.serverLine.allocations
                  .map((a) => `${a.chargeId} ${formatCents(parseCents(a.amount))}`)
                  .join(', ')
              }})
            </span>

            <span v-if="conflict.serverLine.reason">
              — "{{ conflict.serverLine.reason }}"
            </span>
          </div>
        </div>

        <div class="mt-2 flex gap-2">
          <button
            type="button"
            class="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            @click="emit('keep-mine', line.id)"
          >
            Keep mine
          </button>

          <button
            type="button"
            class="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
            @click="emit('take-theirs', line.id)"
          >
            Take theirs
          </button>
        </div>
      </div>
    </td>
  </tr>
</template>
