import { describe, expect, it } from 'vitest';
import { D, formatNumber, formatPercent, formatRate } from '../../src/core/decimal';

describe('decimal helpers', () => {
  it('formats small, suffixed, and scientific numbers cleanly', () => {
    expect(formatNumber(D(0))).toBe('0');
    expect(formatNumber(D(42.4))).toBe('42');
    expect(formatNumber(D(1240))).toBe('1.24K');
    expect(formatNumber(D(3_500_000))).toBe('3.50M');
    expect(formatNumber(D('1.2e15'))).toBe('1.20e15');
  });

  it('formats rates and clamped percentages', () => {
    expect(formatRate(D(0.5))).toBe('0.5/s');
    expect(formatRate(D(42))).toBe('42.0/s');
    expect(formatPercent(0.942)).toBe('94%');
  });
});
