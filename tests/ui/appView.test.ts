// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { D, formatNumber, formatPercent, formatRate } from '../../src/core/decimal';
import { computeDerivedStats } from '../../src/core/formulas';
import { decodeSaveBase64 } from '../../src/core/save';
import { createInitialState, dispatchAction } from '../../src/core/state';
import type { GameAction, GameState } from '../../src/core/types';
import { t } from '../../src/i18n';
import { AppView, type AppViewOptions } from '../../src/ui/appView';

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createInitialState(0), ...overrides };
}

function mountApp(initialState: GameState) {
  const root = document.createElement('div');
  document.body.append(root);

  let state = initialState;
  let view: AppView;

  const options: AppViewOptions = {
    dispatch: (action: GameAction) => {
      state = dispatchAction(state, action);
      view.render(state, computeDerivedStats(state));
    },
    onSave: () => undefined,
    onExport: () => '',
    onImport: (payload: string) => {
      const result = decodeSaveBase64(payload);
      if (!result.ok) return false;
      state = result.state;
      view.render(state, computeDerivedStats(state));
      return true;
    },
    onReset: () => undefined,
    onMuteChange: () => undefined,
    onVolumeChange: () => undefined,
  };

  view = new AppView(root, options);
  view.render(state, computeDerivedStats(state));

  const element = (role: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-role="${role}"]`);
    if (!found) throw new Error(`missing data-role="${role}"`);
    return found;
  };

  const click = (selector: string): void => {
    const found = root.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`missing ${selector}`);
    found.click();
  };

  return { root, view, getState: () => state, element, click };
}

describe('AppView', () => {
  it('renders the Spanish HUD with formatted values', () => {
    const app = mountApp(stateWith({ money: D(1240), rdPoints: D(18), stations: { component_tray: 1 } }));
    const derived = computeDerivedStats(app.getState());

    expect(app.element('money-label').textContent).toBe(t('hud.money'));
    expect(app.element('money').textContent).toBe(formatNumber(D(1240)));
    expect(app.element('rate').textContent).toBe(
      t('hud.rate', { value: formatRate(derived.effectiveBoardsPerSecond) }),
    );
    expect(app.element('rd').textContent).toBe('18');
    expect(app.element('stability').textContent).toBe(formatPercent(derived.stability));

    expect(app.element('tab-workshop').textContent).toBe(t('tab.workshop'));
    expect(app.element('tab-upgrades').textContent).toBe(t('tab.upgrades'));
    expect(app.element('tab-research').textContent).toBe(t('tab.research'));
  });

  it('solders when the diorama is clicked', () => {
    const app = mountApp(createInitialState(0));
    expect(app.element('money').textContent).toBe('0');

    app.click('[data-role="diorama"]');

    expect(app.getState().boardsThisRun.eq(1)).toBe(true);
    expect(app.element('money').textContent).toBe('1');
  });

  it('switches panels per tab and keeps other tabs out of the DOM', () => {
    const app = mountApp(stateWith({ stage: 2, money: D(1_000_000) }));
    const panel = app.element('panel');

    expect(panel.querySelector('[data-action="buy-station"]')).not.toBeNull();

    app.click('[data-role="tab-upgrades"]');
    expect(panel.querySelector('[data-action="buy-upgrade"]')).not.toBeNull();
    expect(panel.querySelector('[data-action="buy-station"]')).toBeNull();

    app.click('[data-role="tab-research"]');
    expect(panel.querySelector('[data-action="buy-research"]')).not.toBeNull();
    expect(panel.querySelector('[data-action="buy-upgrade"]')).toBeNull();

    expect(app.element('tab-prestige').hidden).toBe(true);
  });

  it('reveals the prestige tab once stage 3 is reached', () => {
    const app = mountApp(stateWith({ stage: 3, lifetimeBoards: D(4_000_000) }));
    expect(app.element('tab-prestige').hidden).toBe(false);

    app.click('[data-role="tab-prestige"]');
    const panel = app.element('panel');
    expect(panel.querySelector('[data-action="buy-prestige"]')).not.toBeNull();
    expect(panel.querySelector('[data-action="trigger-prestige"]')).not.toBeNull();
  });

  it('buys an affordable station and refreshes owned count, cost and money', () => {
    const app = mountApp(stateWith({ money: D(30) }));
    const buttonSelector = '[data-action="buy-station"][data-id="component_tray"]';

    app.click(buttonSelector);

    expect(app.getState().stations['component_tray']).toBe(1);
    expect(app.element('money').textContent).toBe('0');

    const button = app.root.querySelector<HTMLButtonElement>(buttonSelector);
    expect(button).not.toBeNull();
    expect(button?.disabled).toBe(true);
    expect(
      button?.closest('[data-item-type="station"]')?.querySelector('[data-role="owned"]')
        ?.textContent,
    ).toBe(t('workshop.owned', { count: 1 }));
  });

  it('shows a Spanish error for invalid imports without touching the run', () => {
    const app = mountApp(stateWith({ money: D(50) }));

    app.click('[data-role="open-settings"]');
    const input = app.element('import-input') as HTMLTextAreaElement;
    input.value = 'definitely-not-base64';
    app.click('[data-role="import"]');

    const error = app.element('import-error');
    expect(error.hidden).toBe(false);
    expect(error.textContent).toBe(t('error.invalidSave'));
    expect(app.getState().money.eq(50)).toBe(true);
  });

  it('shows offline gains and closes the modal on confirm', () => {
    const app = mountApp(createInitialState(0));

    app.view.showOfflineSummary({
      elapsedSeconds: 300,
      wasCapped: false,
      boardsSold: D(1234),
      moneyEarned: D(5678),
      rdEarned: D(9),
    });

    const modal = app.element('offline-modal');
    expect(modal.hidden).toBe(false);
    expect(app.element('offline-elapsed').textContent).toContain('5 min');
    expect(app.element('offline-money').textContent).toContain(formatNumber(D(5678)));

    app.click('[data-role="offline-confirm"]');
    expect(modal.hidden).toBe(true);
  });
});
