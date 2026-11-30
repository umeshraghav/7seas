import type { Batch, Charge, Line } from '../types';
import { isLineValid } from '../batch/readiness';
import { allocate } from '../money/allocate';
import { formatApiCents, parseCents } from '../money/cents';

export function runAutoMatch(lines: Line[], charges: Charge[], labId: string): Line[] {
  const labCharges = charges.filter((c) => c.labId === labId);

  return lines.map((line) => {
    const baseLine: Line = {
      ...line,
      state: 'Unmatched',
      allocations: [],
      version: 1
    };

    if (!isLineValid(baseLine)) {
      return baseLine;
    }

    const matchCode = baseLine.originalCode ?? baseLine.code;
    const candidates = labCharges.filter(
      (c) =>
        c.claimId === baseLine.claimId &&
        c.dateOfService === baseLine.dateOfService &&
        c.code === matchCode
    );

    if (candidates.length === 1) {
      const paidCents = parseCents(baseLine.paid);
      const allocs = allocate(paidCents, [
        { id: candidates[0].id, amountCents: parseCents(candidates[0].amount) }
      ]);
      return {
        ...baseLine,
        state: 'Matched',
        allocations: allocs.map((a) => ({
          chargeId: a.chargeId,
          amount: formatApiCents(a.amountCents)
        }))
      };
    }

    return baseLine;
  });
}

export function createInitialSeed(): {
  callerLabId: string;
  batches: Batch[];
  charges: Charge[];
  lines: Line[];
} {
  const callerLabId = 'LAB-A';

  const charges: Charge[] = [
    { id: 'CH-11', labId: 'LAB-A', claimId: 'C-501', code: '88305', dateOfService: '2026-10-01', amount: '250.00' },
    { id: 'CH-12', labId: 'LAB-A', claimId: 'C-501', code: '88342', dateOfService: '2026-10-01', amount: '150.00' },
    { id: 'CH-21', labId: 'LAB-A', claimId: 'C-502', code: '88305', dateOfService: '2026-10-01', amount: '300.00' },
    { id: 'CH-31', labId: 'LAB-A', claimId: 'C-503', code: '88307', dateOfService: '2026-10-01', amount: '250.00' },
    { id: 'CH-41', labId: 'LAB-A', claimId: 'C-504', code: '88305', dateOfService: '2026-10-02', amount: '250.00' },
    { id: 'CH-42', labId: 'LAB-A', claimId: 'C-504', code: '88305', dateOfService: '2026-10-02', amount: '250.00' },
    { id: 'CH-51', labId: 'LAB-A', claimId: 'C-505', code: '88312', dateOfService: '2026-10-02', amount: '95.00' },
    { id: 'CH-61', labId: 'LAB-A', claimId: 'C-506', code: '88300', dateOfService: '2026-10-03', amount: '40.00' },
    { id: 'CH-701', labId: 'LAB-A', claimId: 'C-700', code: '80053', dateOfService: '2026-10-05', amount: '100.00' },
    { id: 'CH-702', labId: 'LAB-A', claimId: 'C-700', code: '80053', dateOfService: '2026-10-05', amount: '100.00' }
  ];

  const batches: Batch[] = [
    { id: 'B-104', labId: 'LAB-A', expectedAmount: '505.00', status: 'Open' },
    { id: 'B-105', labId: 'LAB-A', expectedAmount: '150.00', status: 'Posted' },
    { id: 'B-500', labId: 'LAB-A', expectedAmount: '25000.00', status: 'Open' }
  ];

  const rawB104: Line[] = [
    {
      id: 'L-1', batchId: 'B-104', claimId: 'C-501', code: '88305',
      dateOfService: '2026-10-01', billed: '250.00', paid: '120.00', adjustments: '130.00',
      state: 'Unmatched', allocations: [], remark: 'CO-45 Charge exceeds fee schedule', version: 1
    },
    {
      id: 'L-2', batchId: 'B-104', claimId: 'C-501', code: '88342',
      dateOfService: '2026-10-01', billed: '150.00', paid: '30.00', adjustments: '120.00',
      state: 'Unmatched', allocations: [], remark: 'PR-2 Coinsurance amount', version: 1
    },
    {
      id: 'L-3', batchId: 'B-104', claimId: 'C-502', code: '88305',
      dateOfService: '2026-10-01', billed: '-300.00', paid: '-200.00', adjustments: '-100.00',
      state: 'Unmatched', allocations: [], remark: 'Reversal of prior claim payment', version: 1
    },
    {
      id: 'L-4', batchId: 'B-104', claimId: 'C-502', code: '88305',
      dateOfService: '2026-10-01', billed: '300.00', paid: '180.00', adjustments: '120.00',
      state: 'Unmatched', allocations: [], remark: 'Corrected adjudication', version: 1
    },
    {
      id: 'L-5', batchId: 'B-104', claimId: 'C-503', code: '88305', originalCode: '88307',
      dateOfService: '2026-10-01', billed: '250.00', paid: '100.00', adjustments: '150.00',
      state: 'Unmatched', allocations: [], remark: 'Bundled code remapped from 88307', version: 1
    },
    {
      id: 'L-6', batchId: 'B-104', claimId: 'C-504', code: '88305',
      dateOfService: '2026-10-02', billed: '500.00', paid: '200.00', adjustments: '300.00',
      state: 'Unmatched', allocations: [], remark: 'Split across two units on claim C-504', version: 1
    },
    {
      id: 'L-7', batchId: 'B-104', claimId: 'C-999', code: '88104',
      dateOfService: '2026-10-02', billed: '80.00', paid: '50.00', adjustments: '30.00',
      state: 'Unmatched', allocations: [], remark: '<img src=x onerror=alert(1)> Unknown claim ref', version: 1
    },
    {
      id: 'L-8', batchId: 'B-104', claimId: 'C-505', code: '88312',
      dateOfService: '2026-10-02', billed: '95.00', paid: '0.00', adjustments: '95.00',
      state: 'Unmatched', allocations: [], remark: 'Zero-pay contractual write-off', version: 1
    },
    {
      id: 'L-9', batchId: 'B-104', claimId: 'C-506', code: '88300',
      dateOfService: '2026-10-03', billed: '40.00', paid: '25.00', adjustments: '10.00',
      state: 'Unmatched', allocations: [], remark: 'Math mismatch from payer ERA', version: 1
    }
  ];

  const rawB105: Line[] = [
    {
      id: 'L-201', batchId: 'B-105', claimId: 'C-501', code: '88305',
      dateOfService: '2026-10-01', billed: '250.00', paid: '120.00', adjustments: '130.00',
      state: 'Unmatched', allocations: [], remark: 'Posted batch line 1', version: 1
    },
    {
      id: 'L-202', batchId: 'B-105', claimId: 'C-501', code: '88342',
      dateOfService: '2026-10-01', billed: '150.00', paid: '30.00', adjustments: '120.00',
      state: 'Unmatched', allocations: [], remark: 'Posted batch line 2', version: 1
    }
  ];

  const rawB500: Line[] = Array.from({ length: 500 }, (_, idx) => {
    const num = idx + 1;
    const id = `L-5${String(num).padStart(3, '0')}`;
    const day = String((idx % 28) + 1).padStart(2, '0');
    const isInvalid = num % 25 === 0;
    const isAutoMatchable = num % 3 === 0 && !isInvalid;

    return {
      id,
      batchId: 'B-500',
      claimId: isAutoMatchable ? 'C-501' : 'C-700',
      code: isAutoMatchable ? '88305' : '80053',
      dateOfService: isAutoMatchable ? '2026-10-01' : `2026-10-${day}`,
      billed: '100.00',
      paid: '50.00',
      adjustments: isInvalid ? '40.00' : '50.00',
      state: 'Unmatched',
      allocations: [],
      remark:
        num === 1
          ? 'Stress batch remark'
          : `Remark #${num}`,
      version: 1
    };
  });

  const lines = [
    ...runAutoMatch(rawB104, charges, callerLabId),
    ...runAutoMatch(rawB105, charges, callerLabId),
    ...runAutoMatch(rawB500, charges, callerLabId)
  ];

  return { callerLabId, batches, charges, lines };
}