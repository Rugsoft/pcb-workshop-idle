import { describe, expect, it } from 'vitest';
import {
  BALANCE_CONSTANTS,
  ORDERS,
  PRESTIGE_UPGRADES,
  RESEARCH_NODES,
  STAGES,
  STATIONS,
  UPGRADES,
} from '../../src/data/balance';

describe('balance catalog integrity', () => {
  it('defines 3 stages with at least 3 stations per stage and unique IDs', () => {
    expect(STAGES.map((s) => s.id)).toEqual([1, 2, 3]);
    for (const stage of STAGES) {
      expect(STATIONS.filter((st) => st.stage === stage.id).length).toBeGreaterThanOrEqual(3);
    }
    const allIds = [
      ...STATIONS.map((x) => x.id),
      ...UPGRADES.map((x) => x.id),
      ...RESEARCH_NODES.map((x) => x.id),
      ...ORDERS.map((x) => x.id),
      ...PRESTIGE_UPGRADES.map((x) => x.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('pins stability floor and offline cap from spec', () => {
    expect(BALANCE_CONSTANTS.MIN_STABILITY).toBe(0.5);
    expect(BALANCE_CONSTANTS.MAX_STABILITY).toBe(1.0);
    expect(BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS).toBe(14400);
  });

  it('ensures every prerequisite and target station reference exists', () => {
    const stationIds = new Set(STATIONS.map((s) => s.id));
    const researchIds = new Set(RESEARCH_NODES.map((r) => r.id));
    for (const u of UPGRADES) {
      if (u.targetStationId) expect(stationIds.has(u.targetStationId)).toBe(true);
    }
    for (const r of RESEARCH_NODES) {
      for (const req of r.requires) expect(researchIds.has(req)).toBe(true);
    }
  });
});
