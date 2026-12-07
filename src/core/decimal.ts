import Decimal, { type DecimalSource } from 'break_infinity.js';

export { Decimal };
export type { DecimalSource };

/** Ordered magnitude suffixes used before switching to scientific notation. */
const SUFFIX_TIERS: readonly { readonly threshold: number; readonly suffix: string }[] = [
  { threshold: 1e3, suffix: 'K' },
  { threshold: 1e6, suffix: 'M' },
  { threshold: 1e9, suffix: 'B' },
  { threshold: 1e12, suffix: 'T' },
];

/** At and above this value the formatter switches to `X.XXeN` notation. */
const SCIENTIFIC_THRESHOLD = 1e15;

/** Create a `Decimal` from any supported source (number, string or existing Decimal). */
export function D(value: DecimalSource): Decimal {
  return Decimal.fromValue(value);
}

function trimTrailingZeros(text: string): string {
  if (!text.includes('.')) return text;
  const trimmed = text.replace(/0+$/, '').replace(/\.$/, '');
  return trimmed === '' || trimmed === '-' ? '0' : trimmed;
}

function isUsable(value: Decimal): boolean {
  return Number.isFinite(value.mantissa) && Number.isFinite(value.exponent);
}

/** Format a quantity as `0`, `42`, `1.24K`, `3.50M`, `1.20e15`. */
export function formatNumber(value: Decimal): string {
  if (!isUsable(value)) return '0';

  const abs = value.abs();
  if (abs.eq(0)) return '0';

  const sign = value.sign() < 0 ? '-' : '';
  if (abs.lt(1)) {
    return `${sign}${trimTrailingZeros(abs.toFixed(2))}`;
  }
  if (abs.lt(1e3)) {
    return `${sign}${Math.floor(abs.toNumber()).toString()}`;
  }
  if (abs.lt(SCIENTIFIC_THRESHOLD)) {
    const magnitude = abs.toNumber();
    const tier = SUFFIX_TIERS[SUFFIX_TIERS.length - 1];
    if (!tier) return `${sign}${magnitude.toString()}`;

    let chosen = SUFFIX_TIERS[0] ?? tier;
    for (const candidate of SUFFIX_TIERS) {
      if (magnitude >= candidate.threshold) chosen = candidate;
    }
    return `${sign}${(magnitude / chosen.threshold).toFixed(2)}${chosen.suffix}`;
  }
  return `${sign}${abs.mantissa.toFixed(2)}e${abs.exponent}`;
}

/** Format a per-second flow such as `0.5/s` or `1.24K/s`. */
export function formatRate(value: Decimal): string {
  if (!isUsable(value)) return '0.0/s';

  const abs = value.abs();
  if (abs.lt(1e3)) {
    const rounded = abs.toNumber().toFixed(1);
    if (Number(rounded) < 1e3) {
      const sign = value.sign() < 0 ? '-' : '';
      return `${sign}${rounded}/s`;
    }
  }
  return `${formatNumber(value)}/s`;
}

/** Format a `[0, 1]` ratio as a whole percentage, e.g. `0.942` -> `94%`. */
export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return '0%';
  const clamped = Math.min(1, Math.max(0, ratio));
  return `${Math.round(clamped * 100)}%`;
}
