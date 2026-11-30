const AMOUNT_REGEX = /^(-)?(\d+)\.(\d{2})$/;
export function parseCents(s: string): number {
  if (typeof s !== 'string') {
    throw new Error(`Invalid amount type: ${typeof s}`);
  }
  const match = AMOUNT_REGEX.exec(s);
  if (!match) {
    throw new Error(`Invalid amount format: "${s}"`);
  }

  const isNegative = match[1] === '-';
  const wholePart = match[2];
  const fracPart = match[3];

  let cents = 0;
  for (let i = 0; i < wholePart.length; i++) {
    const digit = wholePart.charCodeAt(i) - 48;
    cents = cents * 10 + digit;
  }

  const tens = fracPart.charCodeAt(0) - 48;
  const ones = fracPart.charCodeAt(1) - 48;
  cents = cents * 100 + tens * 10 + ones;

  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Amount exceeds safe integer range: "${s}"`);
  }

  if (cents === 0) {
    return 0;
  }
  return isNegative ? -cents : cents;
}
export function formatCents(c: number): string {
  if (!Number.isInteger(c)) {
    throw new Error(`Expected integer cents, got: ${c}`);
  }

  const isNegative = c < 0;
  const abs = Math.abs(c);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;

  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fracFormatted = frac < 10 ? `0${frac}` : `${frac}`;

  return `${isNegative ? '-' : ''}$${wholeFormatted}.${fracFormatted}`;
} 
export function formatApiCents(c: number): string {
  if (!Number.isInteger(c)) {
    throw new Error(`Expected integer cents, got: ${c}`);
  }
  const isNegative = c < 0;
  const abs = Math.abs(c);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const fracFormatted = frac < 10 ? `0${frac}` : `${frac}`;
  return `${isNegative ? '-' : ''}${whole}.${fracFormatted}`;
}