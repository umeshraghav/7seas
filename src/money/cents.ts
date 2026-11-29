const REGEX = /^(-)?(\d+)\.(\d{2})$/;


export function parseCents(s: string): number {
    if (typeof s !== 'string') {
        throw new Error('Inavalid amount type')
    }

    const match = REGEX.exec(s);
    if (!match) {
        throw new Error('Invalid amount format')
    }

    const isNegative = match[1] === '-';
    const wholePart = match[2];
    const fracPart = match[3];


    let cents = 0;
    for (let i = 0; i < wholePart!.length; i++) {
        const digit = wholePart?.charAt(i) - 48;
        cents = cents * 10 + digit;

    }

    if (!Number.isSafeInteger(cents)) {
        throw new Error('Inavlid Amount')
    }
    if (cents === 0) {
        return 0;
    }
    return isNegative ? -cents : cents;

}

//formats 

export function formatCents(c: number): string {
    if (!Number.isInteger(c)) {
        throw new Error('Expected integer cents')
    }

    const isNegative = c < 0;
    const abs = Math.abs(c);
    const whole = Math.floor(abs / 100);
    const frac = abs % 100;

    const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const fracFormatted = frac < 10 ? `0${frac}` : `${frac}`;
    return `${isNegative ? '-' : ''}$${wholeFormatted}.${fracFormatted}`;
}


//formate integer cents as two-decimal string

export function formatApiCents(c: number): string {
    if (!Number.isInteger(c)) {
        throw new Error('Expected integer cents')
    }
    const isNegative = c < 0;
    const abs = Math.abs(c);
    const whole = Math.floor(abs / 100);
    const frac = abs % 100;
    const fracFormatted = frac < 10 ? `0${frac}` : `${frac}`;
    return `${isNegative ? '-' : ''}${whole}.${fracFormatted}`;

}