import { formatNumber, formatPercent, formatRate } from '../core/decimal';
import {
  canClaimActiveOrder,
  canTriggerPrestige,
  computePendingPatents,
  getPrestigeUpgradeDef,
  getResearchDef,
  getStationCost,
  getUpgradeDef,
} from '../core/formulas';
import type { DerivedStats, GameAction, GameState, OfflineSummary } from '../core/types';
import {
  ORDERS,
  PRESTIGE_UPGRADES,
  RESEARCH_NODES,
  STAGES,
  STATIONS,
  UPGRADES,
} from '../data/balance';
import { t, type TranslationKey } from '../i18n';
import { DIORAMA_HEIGHT, DIORAMA_WIDTH } from '../render/dioramaRenderer';

export interface AppViewOptions {
  dispatch(action: GameAction): void;
  onSave(): void;
  onExport(): string;
  onImport(payload: string): boolean;
  onReset(): void;
  onMuteChange(muted: boolean): void;
  onVolumeChange(volume: number): void;
  onDioramaClick?(x: number, y: number): void;
}

type TabId = 'workshop' | 'upgrades' | 'research' | 'prestige';

const TAB_IDS: readonly TabId[] = ['workshop', 'upgrades', 'research', 'prestige'];

const APP_MARKUP = `
<div class="game">
  <header class="hud">
    <div class="hud-stat"><span class="hud-label" data-role="money-label"></span><span class="hud-value" data-role="money"></span></div>
    <div class="hud-stat"><span class="hud-value hud-rate" data-role="rate"></span></div>
    <div class="hud-stat"><span class="hud-label" data-role="rd-label"></span><span class="hud-value" data-role="rd"></span></div>
    <div class="hud-stat"><span class="hud-label" data-role="stability-label"></span><span class="hud-value" data-role="stability"></span></div>
  </header>

  <main class="layout">
    <section class="diorama-panel">
      <canvas class="diorama" data-role="diorama"></canvas>
      <p class="stage-caption" data-role="stage-caption"></p>
    </section>

    <section class="management">
      <nav class="tabs" data-role="tabs">
        <button type="button" data-tab="workshop" data-role="tab-workshop"></button>
        <button type="button" data-tab="upgrades" data-role="tab-upgrades"></button>
        <button type="button" data-tab="research" data-role="tab-research"></button>
        <button type="button" data-tab="prestige" data-role="tab-prestige" hidden></button>
      </nav>
      <div class="panel" data-role="panel"></div>
    </section>
  </main>

  <footer class="order-bar">
    <div class="order-info">
      <strong data-role="order-title"></strong>
      <span data-role="order-progress"></span>
      <span data-role="order-stability"></span>
    </div>
    <div class="order-actions">
      <button type="button" data-role="claim-order"></button>
      <button type="button" data-role="save"></button>
      <button type="button" data-role="open-settings"></button>
    </div>
  </footer>

  <div class="modal" data-role="offline-modal" hidden>
    <div class="modal-box">
      <h2 data-role="offline-title"></h2>
      <p data-role="offline-elapsed"></p>
      <p data-role="offline-money"></p>
      <p data-role="offline-boards"></p>
      <p data-role="offline-rd"></p>
      <p class="error" data-role="offline-capped" hidden></p>
      <button type="button" data-role="offline-confirm"></button>
    </div>
  </div>

  <div class="modal" data-role="settings-modal" hidden>
    <div class="modal-box">
      <h2 data-role="settings-title"></h2>
      <label class="field">
        <span data-role="volume-label"></span>
        <input type="range" min="0" max="1" step="0.05" data-role="volume" />
      </label>
      <label class="field check">
        <input type="checkbox" data-role="mute" />
        <span data-role="mute-label"></span>
      </label>
      <button type="button" data-role="settings-save"></button>
      <button type="button" data-role="export"></button>
      <textarea rows="3" spellcheck="false" data-role="import-input"></textarea>
      <button type="button" data-role="import"></button>
      <p class="error" data-role="import-error" hidden></p>
      <button type="button" class="danger" data-role="reset"></button>
      <button type="button" data-role="close-settings"></button>
    </div>
  </div>
</div>`;

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;

  if (hours > 0) return `${hours} h ${minutes} min`;
  if (minutes > 0) return `${minutes} min ${remaining} s`;
  return `${remaining} s`;
}

export class AppView {
  private readonly root: HTMLElement;
  private readonly options: AppViewOptions;
  private readonly panel: HTMLElement;
  private activeTab: TabId = 'workshop';
  private currentState: GameState | null = null;
  private panelSignature = '';

  constructor(root: HTMLElement, options: AppViewOptions) {
    this.root = root;
    this.options = options;

    root.innerHTML = APP_MARKUP;
    this.panel = this.element('panel');
    this.labelStaticText();
    this.bindEvents();
  }

  get dioramaCanvas(): HTMLCanvasElement {
    return this.element<HTMLCanvasElement>('diorama');
  }

  render(state: GameState, derived: DerivedStats): void {
    this.currentState = state;
    if (this.activeTab === 'prestige' && state.stage < 3) this.activeTab = 'workshop';

    this.element('money').textContent = formatNumber(state.money);
    this.element('rate').textContent = t('hud.rate', {
      value: formatRate(derived.effectiveBoardsPerSecond),
    });
    this.element('rd').textContent = formatNumber(state.rdPoints);
    this.element('stability').textContent = formatPercent(derived.stability);

    const stage = STAGES.find((candidate) => candidate.id === state.stage);
    this.element('stage-caption').textContent = stage
      ? `${t('hud.stage')} ${state.stage}: ${t(stage.nameKey as TranslationKey)} — ${t(
          stage.descriptionKey as TranslationKey,
        )}`
      : '';

    this.applyTabState(state);
    this.syncPanel(state);
    this.refreshOrderBar(state);
  }

  showOfflineSummary(summary: OfflineSummary): void {
    this.element('offline-elapsed').textContent = t('offline.elapsed', {
      value: formatDuration(summary.elapsedSeconds),
    });
    this.element('offline-money').textContent = t('offline.money', {
      value: formatNumber(summary.moneyEarned),
    });
    this.element('offline-boards').textContent = t('offline.boards', {
      value: formatNumber(summary.boardsSold),
    });
    this.element('offline-rd').textContent = t('offline.rd', {
      value: formatNumber(summary.rdEarned),
    });

    const capped = this.element('offline-capped');
    capped.hidden = !summary.wasCapped;
    capped.textContent = summary.wasCapped ? t('offline.capped') : '';

    this.element('offline-modal').hidden = false;
  }

  hideOfflineSummary(): void {
    this.element('offline-modal').hidden = true;
  }

  private element<T extends HTMLElement = HTMLElement>(role: string): T {
    const element = this.root.querySelector<T>(`[data-role="${role}"]`);
    if (!element) throw new Error(`Missing UI element with data-role="${role}"`);
    return element;
  }

  private labelStaticText(): void {
    this.element('money-label').textContent = t('hud.money');
    this.element('rd-label').textContent = t('hud.rd');
    this.element('stability-label').textContent = t('hud.stability');

    this.element('tab-workshop').textContent = t('tab.workshop');
    this.element('tab-upgrades').textContent = t('tab.upgrades');
    this.element('tab-research').textContent = t('tab.research');
    this.element('tab-prestige').textContent = t('tab.prestige');

    this.element('claim-order').textContent = t('order.claim');
    this.element('order-title').textContent = t('order.title');
    this.element('save').textContent = t('settings.save');
    this.element('open-settings').textContent = t('settings.title');

    this.element('offline-title').textContent = t('offline.title');
    this.element('offline-confirm').textContent = t('offline.confirm');

    this.element('settings-title').textContent = t('settings.title');
    this.element('volume-label').textContent = t('settings.volume');
    this.element('mute-label').textContent = t('settings.muted');
    this.element('settings-save').textContent = t('settings.save');
    this.element('export').textContent = t('settings.export');
    this.element('import').textContent = t('settings.import');
    this.element('reset').textContent = t('settings.reset');
    this.element('close-settings').textContent = t('common.close');

    this.element<HTMLTextAreaElement>('import-input').placeholder = t(
      'settings.importPlaceholder',
    );
  }

  private bindEvents(): void {
    const canvas = this.element<HTMLCanvasElement>('diorama');
    canvas.addEventListener('click', (event) => {
      this.options.dispatch({ type: 'CLICK_SOLDER' });

      const bounds = canvas.getBoundingClientRect();
      if (bounds.width > 0 && bounds.height > 0) {
        const x = ((event.clientX - bounds.left) / bounds.width) * DIORAMA_WIDTH;
        const y = ((event.clientY - bounds.top) / bounds.height) * DIORAMA_HEIGHT;
        this.options.onDioramaClick?.(x, y);
      } else {
        this.options.onDioramaClick?.(DIORAMA_WIDTH / 2, DIORAMA_HEIGHT / 2);
      }
    });

    this.element('tabs').addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;

      const tabButton = target.closest<HTMLElement>('[data-tab]');
      const tab = tabButton?.dataset['tab'];
      if (tab !== 'workshop' && tab !== 'upgrades' && tab !== 'research' && tab !== 'prestige') {
        return;
      }

      this.activeTab = tab;
      if (this.currentState) {
        this.applyTabState(this.currentState);
        this.syncPanel(this.currentState);
      }
    });

    this.panel.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;

      const actionButton = target.closest<HTMLElement>('[data-action]');
      if (!actionButton) return;

      const id = actionButton.dataset['id'];
      switch (actionButton.dataset['action']) {
        case 'buy-station':
          if (id) this.options.dispatch({ type: 'BUY_STATION', stationId: id });
          break;
        case 'buy-upgrade':
          if (id) this.options.dispatch({ type: 'BUY_UPGRADE', upgradeId: id });
          break;
        case 'buy-research':
          if (id) this.options.dispatch({ type: 'BUY_RESEARCH', researchId: id });
          break;
        case 'buy-prestige':
          if (id) this.options.dispatch({ type: 'BUY_PRESTIGE_UPGRADE', upgradeId: id });
          break;
        case 'trigger-prestige':
          this.options.dispatch({ type: 'TRIGGER_PRESTIGE' });
          break;
        default:
          break;
      }
    });

    this.element('claim-order').addEventListener('click', () => {
      this.options.dispatch({ type: 'CLAIM_ORDER' });
    });
    this.element('save').addEventListener('click', () => this.options.onSave());
    this.element('settings-save').addEventListener('click', () => this.options.onSave());
    this.element('open-settings').addEventListener('click', () => this.openSettings());
    this.element('close-settings').addEventListener('click', () => {
      this.element('settings-modal').hidden = true;
    });
    this.element('offline-confirm').addEventListener('click', () => this.hideOfflineSummary());
    this.element('export').addEventListener('click', () => this.exportSave());
    this.element('import').addEventListener('click', () => this.importSave());
    this.element('reset').addEventListener('click', () => this.resetGame());

    const volume = this.element<HTMLInputElement>('volume');
    volume.addEventListener('input', () => this.options.onVolumeChange(Number(volume.value)));

    const mute = this.element<HTMLInputElement>('mute');
    mute.addEventListener('change', () => this.options.onMuteChange(mute.checked));
  }

  private openSettings(): void {
    if (this.currentState) {
      this.element<HTMLInputElement>('volume').value = String(this.currentState.settings.volume);
      this.element<HTMLInputElement>('mute').checked = this.currentState.settings.muted;
    }
    this.element('import-error').hidden = true;
    this.element('settings-modal').hidden = false;
  }

  private exportSave(): void {
    const payload = this.options.onExport();
    this.element<HTMLTextAreaElement>('import-input').value = payload;
    this.element('import-error').hidden = true;

    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (clipboard) void clipboard.writeText(payload).catch(() => undefined);
  }

  private importSave(): void {
    const payload = this.element<HTMLTextAreaElement>('import-input').value.trim();
    const imported = this.options.onImport(payload);

    const error = this.element('import-error');
    error.textContent = imported ? '' : t('error.invalidSave');
    error.hidden = imported;
  }

  private resetGame(): void {
    if (typeof globalThis.confirm === 'function' && !globalThis.confirm(t('settings.resetConfirm'))) {
      return;
    }
    this.options.onReset();
    this.element('settings-modal').hidden = true;
  }

  private applyTabState(state: GameState): void {
    for (const tab of TAB_IDS) {
      this.element(`tab-${tab}`).setAttribute('aria-selected', String(this.activeTab === tab));
    }
    this.element<HTMLButtonElement>('tab-prestige').hidden = state.stage < 3;
  }

  private computeSignature(state: GameState): string {
    return [
      this.activeTab,
      state.stage,
      state.upgrades.join(','),
      state.research.join(','),
      state.prestigeUpgrades.join(','),
    ].join('|');
  }

  private syncPanel(state: GameState): void {
    const signature = this.computeSignature(state);
    if (signature !== this.panelSignature) {
      this.panelSignature = signature;
      this.rebuildPanel(state);
    }
    this.refreshPanel(state);
  }

  private rebuildPanel(state: GameState): void {
    this.panel.replaceChildren();

    switch (this.activeTab) {
      case 'workshop':
        this.buildWorkshop(state);
        break;
      case 'upgrades':
        this.buildUpgrades(state);
        break;
      case 'research':
        this.buildResearch(state);
        break;
      case 'prestige':
        this.buildPrestige(state);
        break;
    }
  }

  private createItem(
    nameKey: string,
    descriptionKey: string,
    itemType: string,
  ): { item: HTMLElement } {
    const item = document.createElement('article');
    item.className = 'item';
    item.dataset['itemType'] = itemType;

    const info = document.createElement('div');
    info.className = 'item-info';

    const name = document.createElement('strong');
    name.textContent = t(nameKey as TranslationKey);

    const description = document.createElement('p');
    description.textContent = t(descriptionKey as TranslationKey);

    const owned = document.createElement('span');
    owned.dataset['role'] = 'owned';

    info.append(name, description, owned);
    item.append(info);
    return { item };
  }

  private createCostButton(action: string, id: string, label: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset['action'] = action;
    button.dataset['id'] = id;

    const cost = document.createElement('span');
    cost.dataset['role'] = 'cost';
    cost.textContent = label;
    button.append(cost);
    return button;
  }

  private buildWorkshop(state: GameState): void {
    for (const station of STATIONS) {
      if (station.stage > state.stage) continue;

      const { item } = this.createItem(station.nameKey, station.descriptionKey, 'station');
      item.append(this.createCostButton('buy-station', station.id, ''));
      this.panel.append(item);
    }
  }

  private buildUpgrades(state: GameState): void {
    for (const upgrade of UPGRADES) {
      if (upgrade.stage > state.stage || state.upgrades.includes(upgrade.id)) continue;

      const { item } = this.createItem(upgrade.nameKey, upgrade.descriptionKey, 'upgrade');
      item.append(
        this.createCostButton(
          'buy-upgrade',
          upgrade.id,
          t('workshop.cost', { value: formatNumber(upgrade.cost) }),
        ),
      );
      this.panel.append(item);
    }
  }

  private buildResearch(state: GameState): void {
    for (const node of RESEARCH_NODES) {
      if (state.research.includes(node.id)) continue;

      const { item } = this.createItem(node.nameKey, node.descriptionKey, 'research');
      const currency = node.currency === 'rd' ? ` · ${t('hud.rd')}` : '';
      item.append(
        this.createCostButton(
          'buy-research',
          node.id,
          `${t('workshop.cost', { value: formatNumber(node.cost) })}${currency}`,
        ),
      );
      this.panel.append(item);
    }
  }

  private buildPrestige(state: GameState): void {
    const pending = document.createElement('p');
    pending.dataset['role'] = 'prestige-pending';
    pending.textContent = t('prestige.pending', {
      value: formatNumber(computePendingPatents(state)),
    });

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.dataset['action'] = 'trigger-prestige';
    trigger.textContent = t('prestige.trigger');
    this.panel.append(pending, trigger);

    if (state.prestigeCount > 0) {
      const count = document.createElement('p');
      count.className = 'muted';
      count.textContent = t('prestige.count', { count: state.prestigeCount });
      this.panel.append(count);
    }

    for (const upgrade of PRESTIGE_UPGRADES) {
      if (state.prestigeUpgrades.includes(upgrade.id)) continue;

      const { item } = this.createItem(upgrade.nameKey, upgrade.descriptionKey, 'prestige');
      item.append(
        this.createCostButton(
          'buy-prestige',
          upgrade.id,
          `${t('workshop.cost', { value: formatNumber(upgrade.costPatents) })} · ${t('hud.patents')}`,
        ),
      );
      this.panel.append(item);
    }
  }

  private refreshPanel(state: GameState): void {
    for (const button of this.panel.querySelectorAll<HTMLButtonElement>(
      '[data-action="buy-station"]',
    )) {
      const id = button.dataset['id'];
      if (!id) continue;

      const owned = state.stations[id] ?? 0;
      const cost = getStationCost(id, owned);
      const item = button.closest('[data-item-type="station"]');
      const ownedLabel = item?.querySelector('[data-role="owned"]');
      if (ownedLabel) ownedLabel.textContent = t('workshop.owned', { count: owned });

      const costLabel = button.querySelector('[data-role="cost"]');
      if (costLabel) costLabel.textContent = t('workshop.cost', { value: formatNumber(cost) });

      button.disabled = state.money.lt(cost);
    }

    for (const button of this.panel.querySelectorAll<HTMLButtonElement>(
      '[data-action="buy-upgrade"]',
    )) {
      const id = button.dataset['id'];
      const upgrade = id ? getUpgradeDef(id) : undefined;
      button.disabled = !upgrade || state.money.lt(upgrade.cost);
    }

    for (const button of this.panel.querySelectorAll<HTMLButtonElement>(
      '[data-action="buy-research"]',
    )) {
      const id = button.dataset['id'];
      const node = id ? getResearchDef(id) : undefined;
      if (!node) {
        button.disabled = true;
        continue;
      }

      const prerequisitesMet = node.requires.every((required) => state.research.includes(required));
      const affordable =
        node.currency === 'money' ? state.money.gte(node.cost) : state.rdPoints.gte(node.cost);
      button.disabled = !prerequisitesMet || !affordable;
    }

    for (const button of this.panel.querySelectorAll<HTMLButtonElement>(
      '[data-action="buy-prestige"]',
    )) {
      const id = button.dataset['id'];
      const upgrade = id ? getPrestigeUpgradeDef(id) : undefined;
      button.disabled = !upgrade || state.patents.lt(upgrade.costPatents);
    }

    const trigger = this.panel.querySelector<HTMLButtonElement>('[data-action="trigger-prestige"]');
    if (trigger) trigger.disabled = !canTriggerPrestige(state);

    const pending = this.panel.querySelector('[data-role="prestige-pending"]');
    if (pending) {
      pending.textContent = t('prestige.pending', {
        value: formatNumber(computePendingPatents(state)),
      });
    }
  }

  private refreshOrderBar(state: GameState): void {
    const order = ORDERS[state.activeOrder.orderIndex];
    const title = this.element('order-title');
    const progress = this.element('order-progress');
    const minimum = this.element('order-stability');
    const claim = this.element<HTMLButtonElement>('claim-order');

    if (!order) {
      title.textContent = t('order.title');
      progress.textContent = t('order.none');
      minimum.textContent = '';
      claim.disabled = true;
      return;
    }

    title.textContent = t(order.nameKey as TranslationKey);
    progress.textContent = t('order.progress', {
      produced: formatNumber(state.activeOrder.produced),
      target: formatNumber(order.targetBoards),
    });
    minimum.textContent = t('order.minStability', { value: formatPercent(order.minStability) });
    claim.disabled = !canClaimActiveOrder(state);
  }
}
