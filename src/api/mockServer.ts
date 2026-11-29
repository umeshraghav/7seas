import type {
  Batch,
  BatchSummaryResponse,
  Charge,
  Line,
  LineState,
  ProblemDetails
} from '../types';
import { ApiClientError } from '../types';
import { createInitialSeed } from './seed';
import { isLineValid, readiness } from '../batch/readiness';
import { allocate } from '../money/allocate';
import { formatApiCents, parseCents } from '../money/cents';

export type DelayMode = 'none' | 'fixed' | 'random';

export interface MockServerConfig {
  delayMode: DelayMode;
  fixedDelayMs: number;
  failNextRequest: boolean;
}

class MockApiServer {
  private callerLabId = 'LAB-A';
  private batches: Batch[] = [];
  private charges: Charge[] = [];
  private lines: Line[] = [];

  public config: MockServerConfig = {
    delayMode: 'none',
    fixedDelayMs: 250,
    failNextRequest: false
  };

  constructor() {
    this.reset();
  }

  public reset(): void {
    const seed = createInitialSeed();
    this.callerLabId = seed.callerLabId;
    this.batches = seed.batches;
    this.charges = seed.charges;
    this.lines = seed.lines;
    this.config.failNextRequest = false;
  }

  /**
   * Helper for tests/demos to simulate a concurrent user modifying a line on the server.
   */
  public simulateExternalLineMutation(
    lineId: string,
    mutator: (line: Line) => Line
  ): Line {
    const idx = this.lines.findIndex((l) => l.id === lineId);

    if (idx === -1) {
      throw new Error(`Line ${lineId} not found`);
    }
    const currentLine = this.lines[idx];

    if (!currentLine) {
      throw new Error(`Line ${lineId} not found`);
    }

    const updated = mutator(structuredClone(currentLine));

    this.lines[idx] = updated;

    return structuredClone(updated);
  }

  public simulateBatchPosted(batchId: string): void {
    const batch = this.batches.find((b) => b.id === batchId);
    if (batch) {
      batch.status = 'Posted';
    }
  }

  private async waitAndCheckAbort(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    let ms = 0;
    if (this.config.delayMode === 'fixed') {
      ms = this.config.fixedDelayMs;
    } else if (this.config.delayMode === 'random') {
      ms = Math.floor(Math.random() * 1401) + 100; // 100-1500 ms
    }

    if (ms > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        }, ms);

        const onAbort = () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };

        signal?.addEventListener('abort', onAbort, { once: true });
      });
    }

    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (this.config.failNextRequest) {
      this.config.failNextRequest = false;
      throw new ApiClientError({
        type: 'https://sevenseasstrategies.com/problems/injected-failure',
        title: 'Simulated server failure',
        status: 500,
        code: 'validation',
        errors: { _general: ['Simulated failure triggered via Mock Controls'] }
      });
    }
  }

  private problemError(problem: ProblemDetails): never {
    throw new ApiClientError(problem);
  }

  public async getBatch(
    batchId: string,
    signal?: AbortSignal
  ): Promise<BatchSummaryResponse> {
    await this.waitAndCheckAbort(signal);

    const batch = this.batches.find(
      (b) => b.id === batchId && b.labId === this.callerLabId
    );
    if (!batch) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/not-found',
        title: 'Batch not found',
        status: 404,
        code: 'not_found'
      });
    }

    const batchLines = this.lines.filter((l) => l.batchId === batch.id);
    const sums: Record<LineState, number> = {
      Unmatched: 0,
      Matched: 0,
      Suspense: 0,
      Excluded: 0
    };

    for (const line of batchLines) {
      sums[line.state] += parseCents(line.paid);
    }

    const { ready } = readiness(batch, batchLines);

    return {
      batch: structuredClone(batch),
      totals: {
        Unmatched: formatApiCents(sums.Unmatched),
        Matched: formatApiCents(sums.Matched),
        Suspense: formatApiCents(sums.Suspense),
        Excluded: formatApiCents(sums.Excluded)
      },
      canPost: ready
    };
  }

  public async getBatchLines(
    batchId: string,
    signal?: AbortSignal
  ): Promise<Line[]> {
    await this.waitAndCheckAbort(signal);

    const batch = this.batches.find(
      (b) => b.id === batchId && b.labId === this.callerLabId
    );
    if (!batch) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/not-found',
        title: 'Batch not found',
        status: 404,
        code: 'not_found'
      });
    }

    const batchLines = this.lines
      .filter((l) => l.batchId === batch.id)
      .sort((a, b) => {
        if (a.dateOfService !== b.dateOfService) {
          return a.dateOfService < b.dateOfService ? -1 : 1;
        }
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });

    return structuredClone(batchLines);
  }

  public async searchCharges(
    q: string,
    limit = 20,
    signal?: AbortSignal
  ): Promise<Charge[]> {
    await this.waitAndCheckAbort(signal);

    const trimmed = q.trim();
    if (!trimmed) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/validation',
        title: 'Validation failed',
        status: 422,
        code: 'validation',
        errors: { q: ['Search query must not be empty'] }
      });
    }

    const effectiveLimit = Math.min(Math.max(1, limit), 50);
    const needle = trimmed.toLowerCase();

    const matches = this.charges
      .filter(
        (c) =>
          c.labId === this.callerLabId &&
          (c.claimId.toLowerCase().startsWith(needle) ||
            c.code.toLowerCase().startsWith(needle))
      )
      .sort((a, b) => {
        if (a.claimId !== b.claimId) {
          return a.claimId < b.claimId ? -1 : 1;
        }
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      })
      .slice(0, effectiveLimit);

    return structuredClone(matches);
  }

  public async matchLine(
    lineId: string,
    payload: { version: number; chargeIds: string[] },
    signal?: AbortSignal
  ): Promise<Line> {
    await this.waitAndCheckAbort(signal);

    const lineIdx = this.lines.findIndex((l) => l.id === lineId);
    const currentLine = this.lines[lineIdx];
    if (!currentLine) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/not-found',
        title: 'Line not found',
        status: 404,
        code: 'not_found'
      });
    }

    const batch = this.batches.find(
      (b) => b.id === currentLine.batchId && b.labId === this.callerLabId
    );
    if (!batch) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/not-found',
        title: 'Batch not found',
        status: 404,
        code: 'not_found'
      });
    }

    // R8: Posted batch check
    if (batch.status === 'Posted') {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/batch-posted',
        title: 'Batch is posted and read-only',
        status: 409,
        code: 'batch_posted'
      });
    }

    // R6: Stale version check
    if (payload.version !== currentLine.version) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/stale-version',
        title: 'Line version conflict',
        status: 409,
        code: 'stale_version',
        current: structuredClone(currentLine)
      });
    }

    // R1: Line validity check
    if (!isLineValid(currentLine)) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/validation',
        title: 'Invalid line cannot be matched',
        status: 422,
        code: 'validation',
        errors: {
          state: ['Invalid line (billed != paid + adjustments) may only move to Excluded']
        }
      });
    }

    // R4: chargeIds validation
    const { chargeIds } = payload;
    if (!Array.isArray(chargeIds) || chargeIds.length === 0) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/validation',
        title: 'Validation failed',
        status: 422,
        code: 'validation',
        errors: { chargeIds: ['At least one chargeId is required'] }
      });
    }

    if (new Set(chargeIds).size !== chargeIds.length) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/validation',
        title: 'Validation failed',
        status: 422,
        code: 'validation',
        errors: { chargeIds: ['Duplicate chargeIds are not allowed'] }
      });
    }

    const resolvedCharges: Charge[] = [];
    for (const cid of chargeIds) {
      const ch = this.charges.find(
        (c) => c.id === cid && c.labId === this.callerLabId
      );
      if (!ch || ch.claimId !== currentLine.claimId) {
        this.problemError({
          type: 'https://sevenseasstrategies.com/problems/validation',
          title: 'Validation failed',
          status: 422,
          code: 'validation',
          errors: {
            chargeIds: [`Charge ${cid} does not belong to claim ${currentLine.claimId}`]
          }
        });
      }
      resolvedCharges.push(ch);
    }

    const allocCents = allocate(
      parseCents(currentLine.paid),
      resolvedCharges.map((c) => ({
        id: c.id,
        amountCents: parseCents(c.amount)
      }))
    );

    const updated: Line = {
      ...currentLine,
      state: 'Matched',
      reasons: undefined,
      allocations: allocCents.map((a) => ({
        chargeId: a.chargeId,
        amount: formatApiCents(a.amountCents)
      })),
      version: currentLine.version + 1
    };

    this.lines[lineIdx] = updated;
    return structuredClone(updated);
  }

  public async updateLineState(
    lineId: string,
    payload: {
      version: number;
      state: 'Unmatched' | 'Suspense' | 'Excluded';
      reason?: string;
    },
    signal?: AbortSignal
  ): Promise<Line> {
    await this.waitAndCheckAbort(signal);

    const lineIdx = this.lines.findIndex((l) => l.id === lineId);
    const currentLine = this.lines[lineIdx];
    if (!currentLine) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/not-found',
        title: 'Line not found',
        status: 404,
        code: 'not_found'
      });
    }

    const batch = this.batches.find(
      (b) => b.id === currentLine.batchId && b.labId === this.callerLabId
    );
    if (!batch) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/not-found',
        title: 'Batch not found',
        status: 404,
        code: 'not_found'
      });
    }

    if (batch.status === 'Posted') {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/batch-posted',
        title: 'Batch is posted and read-only',
        status: 409,
        code: 'batch_posted'
      });
    }

    if (payload.version !== currentLine.version) {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/stale-version',
        title: 'Line version conflict',
        status: 409,
        code: 'stale_version',
        current: structuredClone(currentLine)
      });
    }

    // R1: Invalid line may ONLY move to Excluded
    if (!isLineValid(currentLine) && payload.state !== 'Excluded') {
      this.problemError({
        type: 'https://sevenseasstrategies.com/problems/validation',
        title: 'Validation failed',
        status: 422,
        code: 'validation',
        errors: {
          state: ['Invalid line (billed != paid + adjustments) may only move to Excluded']
        }
      });
    }

    if (payload.state === 'Excluded') {
      const trimmedReason = (payload.reason ?? '').trim();
      if (trimmedReason.length < 1 || trimmedReason.length > 200) {
        this.problemError({
          type: 'https://sevenseasstrategies.com/problems/validation',
          title: 'Validation failed',
          status: 422,
          code: 'validation',
          errors: {
            reason: ['Reason is required (1-200 characters) when excluding a line']
          }
        });
      }
    }

    const updated: Line = {
      ...currentLine,
      state: payload.state,
      reasons: payload.state === 'Excluded' ? payload.reason?.trim() : undefined,
      allocations: [],
      version: currentLine.version + 1
    };

    this.lines[lineIdx] = updated;
    return structuredClone(updated);
  }
}

export const mockServer = new MockApiServer();