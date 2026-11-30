export interface ChargeInput {
  id: string;
  amountCents: number;
}

export interface AllocationCents {
  chargeId: string;
  amountCents: number;
}

export function allocate(
  paidCents: number,
  charges: ChargeInput[]
): AllocationCents[] {
  if (charges.length === 0) {
    throw new Error('Cannot allocate to empty charges list');
  }

  if (charges.length === 1) {
    return [{ chargeId: charges[0].id, amountCents: paidCents }];
  }

  const sign = paidCents < 0 ? -1 : 1;
  const absPaid = BigInt(Math.abs(paidCents));

  const totalChargeWeight = charges.reduce(
    (sum, c) => sum + BigInt(Math.abs(c.amountCents)),
    0n
  );

  
  const items = charges.map((c, index) => {
    const weight = BigInt(Math.abs(c.amountCents));
    const baseShare =
      totalChargeWeight === 0n ? 0 : Number((absPaid * weight) / totalChargeWeight);
    return {
      chargeId: c.id,
      amountCents: Math.abs(c.amountCents),
      baseShare,
      index
    };
  });

  const allocatedAbsSum = items.reduce((sum, item) => sum + item.baseShare, 0);
  let remainder = Math.abs(paidCents) - allocatedAbsSum;
  const sortedForRemainder = [...items].sort((a, b) => {
    if (b.amountCents !== a.amountCents) {
      return b.amountCents - a.amountCents;
    }
    if (a.chargeId < b.chargeId) return -1;
    if (a.chargeId > b.chargeId) return 1;
    return 0;
  });

  for (let i = 0; i < remainder; i++) {
    sortedForRemainder[i % sortedForRemainder.length].baseShare += 1;
  }

   
  return items.map((item) => {
    const signed = sign * item.baseShare;
    return {
      chargeId: item.chargeId,
      amountCents: signed === 0 ? 0 : signed
    };
  });
}