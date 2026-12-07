import { describe, expect, it, vi } from 'vitest';
import { SpriteRegistry, type ProceduralDrawer } from '../../src/render/spriteRegistry';

function createContextMock() {
  return {
    fillStyle: '',
    drawImage: vi.fn(),
    fillRect: vi.fn(),
  };
}

describe('SpriteRegistry', () => {
  it('falls back to procedural art when no image is registered', () => {
    const registry = new SpriteRegistry();
    const context = createContextMock();
    const fallback = vi.fn<ProceduralDrawer>();

    registry.drawSlot(
      context as unknown as CanvasRenderingContext2D,
      'bench',
      4,
      6,
      20,
      10,
      fallback,
    );

    expect(fallback).toHaveBeenCalledTimes(1);
    expect(fallback).toHaveBeenCalledWith(context, 4, 6, 20, 10);
    expect(context.drawImage).not.toHaveBeenCalled();
  });

  it('draws the registered image with integer bounds and skips the fallback', () => {
    const registry = new SpriteRegistry();
    const context = createContextMock();
    const fallback = vi.fn<ProceduralDrawer>();
    const image = { src: 'phase2-bench.png' } as unknown as CanvasImageSource;

    registry.registerImage('bench', image);
    registry.drawSlot(
      context as unknown as CanvasRenderingContext2D,
      'bench',
      4.7,
      6.2,
      20.9,
      10.1,
      fallback,
    );

    expect(context.drawImage).toHaveBeenCalledWith(image, 4, 6, 20, 10);
    expect(fallback).not.toHaveBeenCalled();
  });
});
