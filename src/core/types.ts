import type { Decimal } from './decimal';

export type WorkshopStageId = 1 | 2 | 3;

/**
 * Effect kinds shared by upgrades, research nodes and prestige upgrades.
 * Multipliers are applied once per owned definition; `cooling` is additive capacity.
 */
export type EffectKind =
  | 'click_multiplier'
  | 'station_multiplier'
  | 'board_value_multiplier'
  | 'rd_multiplier'
  | 'cooling'
  | 'patent_multiplier'
  | 'auto_claim'
  | 'starting_money';

export interface EffectDef {
  readonly kind: EffectKind;
  readonly value: number;
}

export interface StageDef {
  readonly id: WorkshopStageId;
  readonly nameKey: string;
  readonly descriptionKey: string;
  /** Permanent cooling capacity granted by reaching this workshop stage. */
  readonly coolingBonus: number;
  /** Payout multiplier applied to every board sold during this stage. */
  readonly boardValueMultiplier: number;
}

export interface StationDef {
  readonly id: string;
  readonly stage: WorkshopStageId;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly baseCost: Decimal;
  /** Cost multiplier applied per already owned unit (`baseCost * costGrowth^owned`). */
  readonly costGrowth: number;
  readonly boardsPerSecond: Decimal;
  readonly thermalLoad: number;
  readonly rdPerSecond: Decimal;
}

export interface UpgradeDef {
  readonly id: string;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly cost: Decimal;
  readonly stage: WorkshopStageId;
  /** When set, the upgrade only boosts this station instead of every station. */
  readonly targetStationId?: string;
  readonly effect: EffectDef;
}

export interface ResearchDef {
  readonly id: string;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly cost: Decimal;
  readonly currency: 'money' | 'rd';
  readonly requires: readonly string[];
  readonly unlocksStage?: WorkshopStageId;
  readonly effect?: EffectDef;
}

export interface OrderDef {
  readonly id: string;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly targetBoards: Decimal;
  /** Minimum stability ratio required to claim the completed contract. */
  readonly minStability: number;
  readonly rewardMoney: Decimal;
  readonly rewardRd: Decimal;
}

export interface PrestigeUpgradeDef {
  readonly id: string;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly costPatents: Decimal;
  readonly effect: EffectDef;
}

export interface GameSettings {
  muted: boolean;
  volume: number;
}

export interface OrderProgress {
  /** Index into the sequential `ORDERS` contract chain. */
  orderIndex: number;
  /** Boards counted toward the active contract. */
  produced: Decimal;
}

export interface GameState {
  money: Decimal;
  lifetimeBoards: Decimal;
  boardsThisRun: Decimal;
  rdPoints: Decimal;
  patents: Decimal;
  stage: WorkshopStageId;
  stations: Record<string, number>;
  upgrades: string[];
  research: string[];
  prestigeUpgrades: string[];
  activeOrder: OrderProgress;
  prestigeCount: number;
  /** Accumulated burst-click thermal strain; decays every tick. */
  clickHeat: number;
  lastSavedAt: number;
  settings: GameSettings;
}

export interface DerivedStats {
  boardsPerClick: Decimal;
  rawBoardsPerSecond: Decimal;
  effectiveBoardsPerSecond: Decimal;
  boardUnitValue: Decimal;
  moneyPerSecond: Decimal;
  rdPerSecond: Decimal;
  stability: number;
  thermalLoad: number;
  coolingCapacity: number;
  patentMultiplier: Decimal;
}

export type GameAction =
  | { readonly type: 'CLICK_SOLDER' }
  | { readonly type: 'BUY_STATION'; readonly stationId: string }
  | { readonly type: 'BUY_UPGRADE'; readonly upgradeId: string }
  | { readonly type: 'BUY_RESEARCH'; readonly researchId: string }
  | { readonly type: 'CLAIM_ORDER' }
  | { readonly type: 'TRIGGER_PRESTIGE' }
  | { readonly type: 'BUY_PRESTIGE_UPGRADE'; readonly upgradeId: string }
  | { readonly type: 'UPDATE_SETTINGS'; readonly settings: Partial<GameSettings> };

export interface OfflineSummary {
  elapsedSeconds: number;
  wasCapped: boolean;
  boardsSold: Decimal;
  moneyEarned: Decimal;
  rdEarned: Decimal;
}

export type SaveLoadFailureReason = 'invalid_json' | 'unsupported_version' | 'invalid_schema';

export type SaveLoadResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly reason: SaveLoadFailureReason };
