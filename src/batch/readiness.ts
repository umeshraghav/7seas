import type { Batch, Line } from '../types';
import { formatCents, parseCents } from '../money/cents';

export function isLineValid(line: Line): boolean {
  const billed = parseCents(line.billed);
  const paid = parseCents(line.paid);
  const adjustments = parseCents(line.adjustments);
  return billed === paid + adjustments;
}
export function readiness(
  batch: Batch,
  lines: Line[]
): { ready: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (batch.status === 'Posted') {
    reasons.push('Batch is already posted');
  }

  const unmatchedCount = lines.filter((l) => l.state === 'Unmatched').length;
  if (unmatchedCount > 0) {
    reasons.push(
      unmatchedCount === 1
        ? '1 line unmatched'
        : `${unmatchedCount} lines unmatched`
    );
  }

  const expectedCents = parseCents(batch.expectedAmount);
  const nonUnmatchedPaidCents = lines
    .filter(
      (l) =>
        l.state === 'Matched' ||
        l.state === 'Suspense' ||
        l.state === 'Excluded'
    )
    .reduce((sum, l) => sum + parseCents(l.paid), 0);

  const diffCents = expectedCents - nonUnmatchedPaidCents;
  if (diffCents !== 0) {
    reasons.push(`Totals differ by ${formatCents(Math.abs(diffCents))}`);
  }

  return {
    ready: reasons.length === 0,
    reasons
  };
}