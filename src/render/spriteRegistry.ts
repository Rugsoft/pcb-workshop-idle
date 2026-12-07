/** Stable slots that Phase 2 PNG art can fill without touching game logic. */
export type SpriteSlotId =
  | 'bench'
  | 'board'
  | 'component_tray'
  | 'dual_iron_rig'
  | 'breadboard_jig'
  | 'pcb_etch_tank'
  | 'bench_oscilloscope'
  | 'desktop_cnc'
  | 'paste_stencil'
  | 'pick_and_place'
  | 'reflow_oven';

/** Draws crisp procedural pixel art when no Phase 2 image is registered. */
export type ProceduralDrawer = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) => void;

export class SpriteRegistry {
  private readonly images = new Map<SpriteSlotId, CanvasImageSource>();

  registerImage(slot: SpriteSlotId, image: CanvasImageSource): void {
    this.images.set(slot, image);
  }

  /**
   * Draw the registered sprite for a slot, falling back to procedural art.
   * Bounds are floored so sprites always land on whole pixels.
   */
  drawSlot(
    context: CanvasRenderingContext2D,
    slot: SpriteSlotId,
    x: number,
    y: number,
    width: number,
    height: number,
    fallback: ProceduralDrawer,
  ): void {
    const image = this.images.get(slot);
    if (image) {
      context.drawImage(image, Math.floor(x), Math.floor(y), Math.floor(width), Math.floor(height));
      return;
    }
    fallback(context, x, y, width, height);
  }
}
