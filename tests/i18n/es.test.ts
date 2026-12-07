import { describe, expect, it } from 'vitest';
import {
  ORDERS,
  PRESTIGE_UPGRADES,
  RESEARCH_NODES,
  STAGES,
  STATIONS,
  UPGRADES,
} from '../../src/data/balance';
import { ES_STRINGS, t, type TranslationKey } from '../../src/i18n';

function expectSpanishText(key: string): void {
  const value = ES_STRINGS[key as TranslationKey];
  expect(typeof value, `missing Spanish string for ${key}`).toBe('string');
  expect(value.trim().length, `empty Spanish string for ${key}`).toBeGreaterThan(0);
}

describe('Spanish string table', () => {
  it('names every stage, station, upgrade, research node, order and prestige upgrade', () => {
    for (const stage of STAGES) {
      expectSpanishText(stage.nameKey);
      expectSpanishText(stage.descriptionKey);
    }
    for (const station of STATIONS) {
      expectSpanishText(station.nameKey);
      expectSpanishText(station.descriptionKey);
    }
    for (const upgrade of UPGRADES) {
      expectSpanishText(upgrade.nameKey);
      expectSpanishText(upgrade.descriptionKey);
    }
    for (const research of RESEARCH_NODES) {
      expectSpanishText(research.nameKey);
      expectSpanishText(research.descriptionKey);
    }
    for (const order of ORDERS) {
      expectSpanishText(order.nameKey);
      expectSpanishText(order.descriptionKey);
    }
    for (const upgrade of PRESTIGE_UPGRADES) {
      expectSpanishText(upgrade.nameKey);
      expectSpanishText(upgrade.descriptionKey);
    }
  });

  it('interpolates parameters without leaving stray placeholders', () => {
    expect(t('hud.money')).toBe('Dinero');

    const rate = t('hud.rate', { value: '42.0/s' });
    expect(rate).toContain('42.0/s');
    expect(rate).not.toMatch(/\{[^}]*\}/);

    const progress = t('order.progress', { produced: '320', target: '500' });
    expect(progress).toContain('320');
    expect(progress).toContain('500');
    expect(progress).not.toMatch(/\{/);
  });
});
