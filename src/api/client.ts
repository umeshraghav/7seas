import type {
  BatchSummaryResponse,
  Charge,
  Line
} from '../types';
import { mockServer } from './mockserver';

export const apiClient = {
  getBatch(batchId: string, signal?: AbortSignal): Promise<BatchSummaryResponse> {
    return mockServer.getBatch(batchId, signal);
  },

  getBatchLines(batchId: string, signal?: AbortSignal): Promise<Line[]> {
    return mockServer.getBatchLines(batchId, signal);
  },

  searchCharges(
    q: string,
    limit = 20,
    signal?: AbortSignal
  ): Promise<Charge[]> {
    return mockServer.searchCharges(q, limit, signal);
  },

  matchLine(
    lineId: string,
    payload: { version: number; chargeIds: string[] },
    signal?: AbortSignal
  ): Promise<Line> {
    return mockServer.matchLine(lineId, payload, signal);
  },

  updateLineState(
    lineId: string,
    payload: {
      version: number;
      state: 'Unmatched' | 'Suspense' | 'Excluded';
      reason?: string;
    },
    signal?: AbortSignal
  ): Promise<Line> {
    return mockServer.updateLineState(lineId, payload, signal);
  }
};