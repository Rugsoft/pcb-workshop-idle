import { describe, expect, it, vi } from 'vitest';
import { computeDerivedStats } from '../../src/core/formulas';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';
import {
  DIORAMA_HEIGHT,
  DIORAMA_WIDTH,
  DioramaRenderer,
  MAX_PARTICLES,
  MAX_POPUPS,
} from '../../src/render/dioramaRenderer';
import { SpriteRegistry } from '../../src/render/spriteRegistry';

function createContextMock() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    imageSmoothingEnabled: true,
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  };
}

function createCanvasMock(context = createContextMock()) {
  const canvas = {
    width: 300,
    height: 150,
    style: { imageRendering: '' },
    getContext: vi.fn(() => context),
  };
  return { canvas, context };
}

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createInitialState(0), ...overrides };
}

describe('DioramaRenderer', () => {
  it('locks the internal buffer to 320x180 and disables smoothing', () => {
    const { canvas, context } = createCanvasMock();
    new DioramaRenderer(canvas as unknown as HTMLCanvasElement);

    expect(DIORAMA_WIDTH).toBe(320);
    expect(DIORAMA_HEIGHT).toBe(180);
    expect(canvas.width).toBe(DIORAMA_WIDTH);
    expect(canvas.height).toBe(DIORAMA_HEIGHT);
    expect(context.imageSmoothingEnabled).toBe(false);
    expect(canvas.style.imageRendering).toBe('pixelated');
  });

  it('renders every stage with varying ownership without throwing', () => {
    const { canvas } = createCanvasMock();
    const renderer = new DioramaRenderer(canvas as unknown as HTMLCanvasElement);

    for (const stage of [1, 2, 3] as const) {
      const state = stateWith({
        stage,
        stations: {
          component_tray: 2,
          dual_iron_rig: 1,
          breadboard_jig: 3,
          pcb_etch_tank: 1,
          bench_oscilloscope: 2,
          desktop_cnc: 1,
          paste_stencil: 2,
          pick_and_place: 1,
          reflow_oven: 1,
        },
      });
      const derived = computeDerivedStats(state);

      expect(() => {
        renderer.update(1 / 60, state, derived);
        renderer.render(state, derived);
      }).not.toThrow();
    }
  });

  it('actually paints many pixels in every stage', () => {
    for (const stage of [1, 2, 3] as const) {
      const { canvas, context } = createCanvasMock();
      const renderer = new DioramaRenderer(canvas as unknown as HTMLCanvasElement);
      const state = stateWith({
        stage,
        stations: {
          component_tray: 1,
          dual_iron_rig: 1,
          breadboard_jig: 1,
          pcb_etch_tank: 1,
          bench_oscilloscope: 1,
          desktop_cnc: 1,
          paste_stencil: 1,
          pick_and_place: 1,
          reflow_oven: 1,
        },
      });
      const derived = computeDerivedStats(state);

      renderer.update(1 / 60, state, derived);
      renderer.render(state, derived);

      expect(
        context.fillRect.mock.calls.length,
        `stage ${stage} should paint a full scene`,
      ).toBeGreaterThan(20);
    }
  });

  it('draws a registered sprite image instead of the procedural fallback', () => {
    const state = stateWith({ stations: { component_tray: 2 } });
    const derived = computeDerivedStats(state);

    const procedural = createCanvasMock();
    const plainRenderer = new DioramaRenderer(procedural.canvas as unknown as HTMLCanvasElement);
    plainRenderer.render(state, derived);

    const registry = new SpriteRegistry();
    const image = { src: 'phase2-component-tray.png' } as unknown as CanvasImageSource;
    registry.registerImage('component_tray', image);

    const sprited = createCanvasMock();
    const spriteRenderer = new DioramaRenderer(
      sprited.canvas as unknown as HTMLCanvasElement,
      registry,
    );
    spriteRenderer.render(state, derived);

    expect(sprited.context.drawImage).toHaveBeenCalledTimes(1);
    expect(sprited.context.drawImage.mock.calls[0]?.[0]).toBe(image);
    expect(sprited.context.fillRect.mock.calls.length).toBeLessThan(
      procedural.context.fillRect.mock.calls.length,
    );
  });

  it('caps active effects and expires them after a huge frame spike', () => {
    const { canvas, context } = createCanvasMock();
    const renderer = new DioramaRenderer(canvas as unknown as HTMLCanvasElement);
    const state = stateWith({ stations: { component_tray: 1 } });
    const derived = computeDerivedStats(state);

    for (let burst = 0; burst < 200; burst += 1) {
      renderer.spawnSolderBurst(40 + burst, 80 + burst, '+1');
    }
    expect(renderer.particleCount).toBe(MAX_PARTICLES);
    expect(renderer.popupCount).toBe(MAX_POPUPS);

    expect(() => renderer.update(30, state, derived)).not.toThrow();
    expect(renderer.particleCount).toBe(0);
    expect(renderer.popupCount).toBe(0);

    renderer.spawnSolderBurst(Number.NaN, Number.NaN, '+1');
    renderer.update(1 / 60, state, derived);
    renderer.render(state, derived);

    for (const call of context.fillRect.mock.calls) {
      for (const argument of call) {
        expect(Number.isFinite(argument)).toBe(true);
      }
    }
    for (const call of context.fillText.mock.calls) {
      expect(typeof call[0]).toBe('string');
      expect(Number.isFinite(call[1])).toBe(true);
      expect(Number.isFinite(call[2])).toBe(true);
    }
  });
});
