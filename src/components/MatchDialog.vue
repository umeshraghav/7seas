<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { Charge, Line } from '../types';
import { useChargeSearch } from '../services/useChargeSearch';
import { allocate } from '../money/allocate';
import { formatCents, parseCents } from '../money/cents';

const props = defineProps<{
  line: Line;
  returnFocusEl: HTMLElement | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'confirm', chargeIds: string[]): void;
}>();

const dialogRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const query = ref(props.line.claimId);
const selectedCharges = ref<Charge[]>([]);

const { data: results, loading, error, search, reset } = useChargeSearch(300);

watch(
  query,
  (val) => {
    search(val, 20);
  },
  { immediate: true }
);

function isSelected(chargeId: string): boolean {
  return selectedCharges.value.some((c) => c.id === chargeId);
}

function toggleCharge(charge: Charge): void {
  if (charge.claimId !== props.line.claimId) return;
  if (isSelected(charge.id)) {
    selectedCharges.value = selectedCharges.value.filter(
      (c) => c.id !== charge.id
    );
  } else {
    selectedCharges.value = [...selectedCharges.value, charge];
  }
}

const splitPreview = computed(() => {
  if (selectedCharges.value.length === 0) return [];
  const paidCents = parseCents(props.line.paid);
  return allocate(
    paidCents,
    selectedCharges.value.map((c) => ({
      id: c.id,
      amountCents: parseCents(c.amount)
    }))
  );
});

function closeDialog(): void {
  reset();
  emit('close');
  nextTick(() => {
    props.returnFocusEl?.focus();
  });
}

function submitMatch(): void {
  if (selectedCharges.value.length === 0) return;
  const ids = selectedCharges.value.map((c) => c.id);
  reset();
  emit('confirm', ids);
  nextTick(() => {
    props.returnFocusEl?.focus();
  });
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeDialog();
    return;
  }

  if (e.key === 'Tab' && dialogRef.value) {
    const focusables = Array.from(
      dialogRef.value.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

onMounted(() => {
  nextTick(() => {
    searchInputRef.value?.focus();
  });
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>


<template>
  <!-- Modal Backdrop -->
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    @click.self="closeDialog"
  >
    <!-- Dialog -->
    <div
      ref="dialogRef"
      class="max-h-[90vh] w-full max-w-[600px] overflow-y-auto rounded-xl bg-white p-5 shadow-2xl"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="`match-dialog-title-${line.id}`"
    >
      <!-- Header -->
      <div class="mb-4">
        <h2
          :id="`match-dialog-title-${line.id}`"
          class="mb-1 text-xl font-semibold text-gray-900"
        >
          Match Line {{ line.id }} (Claim {{ line.claimId }})
        </h2>

        <p class="mb-4 text-sm text-gray-500">
          Paid to allocate:
          <strong class="text-gray-800">
            {{ formatCents(parseCents(line.paid)) }}
          </strong>
          · Code: {{ line.code }} · DOS: {{ line.dateOfService }}
        </p>
      </div>

      <!-- Search -->
      <div class="mb-3 flex flex-col gap-2">
        <label
          :for="`charge-search-${line.id}`"
          class="text-sm font-medium text-gray-700"
        >
          Search charges by claim ID or code:
        </label>

        <input
          :id="`charge-search-${line.id}`"
          ref="searchInputRef"
          v-model="query"
          type="text"
          placeholder="e.g. C-504 or 88305"
          data-testid="charge-search-input"
          class="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        />
      </div>

      <!-- Search Results -->
      <div
        class="mb-4 max-h-[220px] min-h-[120px] overflow-y-auto rounded-md border border-gray-200 p-2"
      >
        <div
          v-if="loading"
          class="p-3 text-sm text-gray-500"
        >
          Searching charges...
        </div>

        <div
          v-else-if="error"
          class="p-3 text-sm text-red-600"
          role="alert"
        >
          Failed to search charges. Please refine your query.
        </div>

        <div
          v-else-if="results.length === 0"
          class="p-3 text-sm text-gray-500"
        >
          No matching charges found.
        </div>

        <ul v-else class="flex flex-col gap-2">
          <li
            v-for="charge in results"
            :key="charge.id"
            class="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-3 py-2"
            :class="{
              'border-blue-500 bg-blue-50': isSelected(charge.id),
              'opacity-55': charge.claimId !== line.claimId
            }"
          >
            <label
              class="flex min-w-0 items-center gap-2"
              :class="charge.claimId === line.claimId ? 'cursor-pointer' : 'cursor-not-allowed'"
            >
              <input
                type="checkbox"
                :checked="isSelected(charge.id)"
                :disabled="charge.claimId !== line.claimId"
                class="h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed"
                @change="toggleCharge(charge)"
              />

              <span class="text-sm text-gray-700">
                <strong class="text-gray-900">{{ charge.id }}</strong>
                · Claim {{ charge.claimId }}
                · Code {{ charge.code }}
                · DOS {{ charge.dateOfService }}
                ·
                <strong class="text-gray-900">
                  {{ formatCents(parseCents(charge.amount)) }}
                </strong>
              </span>
            </label>

            <span
              v-if="charge.claimId !== line.claimId"
              class="shrink-0 text-xs text-gray-500"
            >
              Different claim
            </span>
          </li>
        </ul>
      </div>

      <!-- Live Split / Match Preview -->
      <div
        v-if="selectedCharges.length > 0"
        class="mb-4 rounded-md border border-green-300 bg-green-50 px-4 py-3"
        data-testid="split-preview"
      >
        <h3 class="mb-2 text-base font-semibold text-green-800">
          {{
            selectedCharges.length === 1
              ? 'Simple Match Preview'
              : `Split Allocation Preview (${selectedCharges.length} charges)`
          }}
        </h3>

        <ul class="list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li v-for="item in splitPreview" :key="item.chargeId">
            <strong class="text-gray-900">{{ item.chargeId }}</strong>:
            {{ formatCents(item.amountCents) }}
          </li>
        </ul>
      </div>

      <!-- Footer Actions -->
      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-300"
          @click="closeDialog"
        >
          Cancel
        </button>

        <button
          type="button"
          class="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="selectedCharges.length === 0"
          data-testid="confirm-match-btn"
          @click="submitMatch"
        >
          Confirm Match
        </button>
      </div>
    </div>
  </div>
</template>
