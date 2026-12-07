import type { DerivedStats, GameState, WorkshopStageId } from '../core/types';
import { PALETTE } from '../data/palette';
import { SpriteRegistry, type ProceduralDrawer, type SpriteSlotId } from './spriteRegistry';

export const DIORAMA_WIDTH = 320;
export const DIORAMA_HEIGHT = 180;
export const MAX_PARTICLES = 60;
export const MAX_POPUPS = 16;

/** Largest simulation step the renderer will animate in one frame (tab resume spikes). */
const MAX_FRAME_DT = 0.1;
const PARTICLE_LIFETIME_SECONDS = 0.7;
const POPUP_LIFETIME_SECONDS = 1;
const PARTICLES_PER_BURST = 6;
const POPUP_RISE_PX_PER_SECOND = 18;
const ANIMATION_CYCLE_SECONDS = 600;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class DioramaRenderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly registry: SpriteRegistry;
  private animationTime = 0;
  private stationCount = 0;
  private particles: Particle[] = [];
  private popups: Popup[] = [];

  constructor(canvas: HTMLCanvasElement, registry: SpriteRegistry = new SpriteRegistry()) {
    this.registry = registry;

    canvas.width = DIORAMA_WIDTH;
    canvas.height = DIORAMA_HEIGHT;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('A 2D canvas context is required to render the diorama');
    this.context = context;
    context.imageSmoothingEnabled = false;

    if (canvas.style) canvas.style.imageRendering = 'pixelated';
  }

  get particleCount(): number {
    return this.particles.length;
  }

  get popupCount(): number {
    return this.popups.length;
  }

  /** Spawn solder sparks and a floating label at an internal 320x180 coordinate. */
  spawnSolderBurst(canvasX: number, canvasY: number, label: string): void {
    const originX = Number.isFinite(canvasX)
      ? clamp(Math.floor(canvasX), 0, DIORAMA_WIDTH - 1)
      : Math.floor(DIORAMA_WIDTH / 2);
    const originY = Number.isFinite(canvasY)
      ? clamp(Math.floor(canvasY), 0, DIORAMA_HEIGHT - 1)
      : Math.floor(DIORAMA_HEIGHT / 2);

    for (let index = 0; index < PARTICLES_PER_BURST; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 18;
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        life: PARTICLE_LIFETIME_SECONDS * (0.6 + Math.random() * 0.4),
        size: index % 2 === 0 ? 1 : 2,
        color: index % 3 === 0 ? PALETTE.ledAmber : PALETTE.gold,
      });
    }
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }

    this.popups.push({
      x: originX,
      y: originY - 4,
      text: label,
      life: POPUP_LIFETIME_SECONDS,
    });
    if (this.popups.length > MAX_POPUPS) {
      this.popups.splice(0, this.popups.length - MAX_POPUPS);
    }
  }

  update(dtSeconds: number, state: GameState, derived: DerivedStats): void {
    const elapsed = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
    const motion = Math.min(elapsed, MAX_FRAME_DT);
    const stability = Number.isFinite(derived.stability) ? clamp(derived.stability, 0.5, 1) : 0.5;

    this.animationTime = (this.animationTime + motion * (0.5 + stability)) % ANIMATION_CYCLE_SECONDS;
    this.stationCount = Object.values(state.stations).reduce(
      (total, owned) => total + (Number.isFinite(owned) ? Math.max(0, owned) : 0),
      0,
    );

    for (const particle of this.particles) {
      particle.x += particle.vx * motion;
      particle.y += particle.vy * motion;
      particle.life -= elapsed;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    for (const popup of this.popups) {
      popup.y -= POPUP_RISE_PX_PER_SECOND * motion;
      popup.life -= elapsed;
    }
    this.popups = this.popups.filter((popup) => popup.life > 0);
  }

  render(state: GameState, derived: DerivedStats): void {
    this.drawBackground(state.stage);

    switch (state.stage) {
      case 1:
        this.drawStageOne(state);
        break;
      case 2:
        this.drawStageTwo(state, derived);
        break;
      case 3:
        this.drawStageThree(state);
        break;
    }

    this.drawEffects();
  }

  private rect(x: number, y: number, width: number, height: number, color: string): void {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const pixelWidth = Math.max(1, Math.floor(width));
    const pixelHeight = Math.max(1, Math.floor(height));

    if (
      !Number.isFinite(left) ||
      !Number.isFinite(top) ||
      !Number.isFinite(pixelWidth) ||
      !Number.isFinite(pixelHeight)
    ) {
      return;
    }

    this.context.fillStyle = color;
    this.context.fillRect(left, top, pixelWidth, pixelHeight);
  }

  private drawOwnedStation(
    state: GameState,
    slot: SpriteSlotId,
    x: number,
    y: number,
    width: number,
    height: number,
    fallback: ProceduralDrawer,
  ): void {
    const owned = state.stations[slot] ?? 0;
    if (!Number.isFinite(owned) || owned <= 0) return;
    this.registry.drawSlot(this.context, slot, x, y, width, height, fallback);
  }

  private drawBackground(stage: WorkshopStageId): void {
    this.rect(0, 0, DIORAMA_WIDTH, DIORAMA_HEIGHT, PALETTE.ink);
    this.rect(0, 0, DIORAMA_WIDTH, 118, stage === 1 ? PALETTE.slateDark : PALETTE.slateMid);
    this.rect(0, 118, DIORAMA_WIDTH, 62, PALETTE.ink);
    this.rect(10, 100, 300, 18, PALETTE.copperDark);
    this.rect(10, 100, 300, 4, PALETTE.copper);
    this.rect(24, 118, 8, 44, PALETTE.slateMid);
    this.rect(288, 118, 8, 44, PALETTE.slateMid);
  }

  private drawStageOne(state: GameState): void {
    // Warm desk lamp.
    this.rect(20, 96, 24, 4, PALETTE.slateMid);
    this.rect(30, 64, 2, 32, PALETTE.solderTin);
    this.rect(18, 52, 26, 12, PALETTE.gold);
    this.rect(24, 64, 14, 3, PALETTE.paperBeige);

    // Green cutting mat.
    this.rect(60, 70, 190, 30, PALETTE.pcbDarkGreen);
    this.rect(64, 74, 182, 2, PALETTE.pcbLightGreen);
    this.rect(64, 94, 182, 2, PALETTE.pcbLightGreen);

    // Component reels on the wall.
    this.rect(258, 46, 18, 18, PALETTE.paperBeige);
    this.rect(262, 50, 10, 10, PALETTE.copperDark);
    this.rect(280, 52, 14, 12, PALETTE.paperBeige);
    this.rect(298, 44, 10, 20, PALETTE.paperBeige);

    this.drawOwnedStation(
      state,
      'component_tray',
      68,
      80,
      32,
      16,
      (_context, x, y, width, height) => {
        this.rect(x, y, width, height, PALETTE.slateMid);
        this.rect(x + 2, y + 2, width - 4, height - 4, PALETTE.ink);
        this.rect(x + 4, y + 5, 4, 4, PALETTE.ledRed);
        this.rect(x + 10, y + 5, 4, 4, PALETTE.ledAmber);
        this.rect(x + 16, y + 5, 4, 4, PALETTE.ledCyan);
        this.rect(x + 22, y + 5, 4, 4, PALETTE.solderTin);
      },
    );

    this.drawOwnedStation(
      state,
      'dual_iron_rig',
      118,
      74,
      36,
      22,
      (_context, x, y, width, height) => {
        this.rect(x, y + height - 5, width, 5, PALETTE.slateMid);
        this.rect(x + 4, y + height - 18, 2, 13, PALETTE.solderTin);
        this.rect(x + 2, y + height - 22, 6, 5, PALETTE.ledRed);
        this.rect(x + width - 8, y + height - 18, 2, 13, PALETTE.solderTin);
        this.rect(x + width - 10, y + height - 22, 6, 5, PALETTE.ledAmber);
      },
    );

    const blinkRate = 2 + Math.min(6, Math.floor(this.stationCount));
    const blinkOn = Math.floor(this.animationTime * blinkRate) % 2 === 0;
    this.drawOwnedStation(
      state,
      'breadboard_jig',
      172,
      74,
      50,
      22,
      (_context, x, y, width, height) => {
        this.rect(x, y, width, height, PALETTE.pcbGreen);
        this.rect(x + 2, y + 2, width - 4, height - 4, PALETTE.pcbDarkGreen);
        for (let led = 0; led < 4; led += 1) {
          const lit = blinkOn && led % 2 === 0;
          this.rect(x + 5 + led * 10, y + 8, 3, 3, lit ? PALETTE.ledAmber : PALETTE.ledRed);
        }
        this.rect(x + 4, y + height - 6, width - 8, 1, PALETTE.silkWhite);
      },
    );
  }

  private drawStageTwo(state: GameState, derived: DerivedStats): void {
    // Shelved stock.
    this.rect(16, 42, 138, 4, PALETTE.steelLight);
    for (let index = 0; index < 7; index += 1) {
      this.rect(20 + index * 19, 30, 12, 12, index % 2 === 0 ? PALETTE.paperBeige : PALETTE.copperDark);
    }

    // Regulated bench PSU with voltage bars.
    this.rect(282, 54, 26, 42, PALETTE.slateMid);
    this.rect(285, 57, 20, 12, PALETTE.pcbDarkGreen);
    for (let bar = 0; bar < 3; bar += 1) {
      this.rect(286, 86 - bar * 6, 18, 3, bar === 2 ? PALETTE.ledAmber : PALETTE.ledCyan);
    }

    this.drawOwnedStation(
      state,
      'pcb_etch_tank',
      28,
      70,
      60,
      30,
      (_context, x, y, width, height) => {
        this.rect(x, y, width, height, PALETTE.slateMid);
        this.rect(x + 4, y + 6, width - 8, height - 10, PALETTE.ledCyan);
        const bubble = Math.floor(this.animationTime * 6) % 8;
        this.rect(x + 8, y + 10 + bubble, width - 16, 2, PALETTE.silkWhite);
      },
    );

    this.drawOwnedStation(
      state,
      'bench_oscilloscope',
      106,
      56,
      66,
      44,
      (_context, x, y, width, height) => {
        this.drawOscilloscope(derived, x, y, width, height);
      },
    );

    this.drawOwnedStation(
      state,
      'desktop_cnc',
      190,
      52,
      76,
      48,
      (_context, x, y, width, height) => {
        this.rect(x, y, width, height, PALETTE.slateMid);
        this.rect(x + 4, y + 6, width - 8, 3, PALETTE.steelLight);
        const headX = x + 8 + Math.floor(((Math.sin(this.animationTime * 2) + 1) / 2) * (width - 22));
        this.rect(headX, y + 9, 5, 18, PALETTE.copper);
        this.rect(headX + 1, y + 27, 3, 5, PALETTE.solderTin);
        this.rect(x + 8, y + height - 8, width - 16, 5, PALETTE.pcbDarkGreen);
      },
    );
  }

  private drawOscilloscope(
    derived: DerivedStats,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    this.rect(x, y, width, height, PALETTE.slateMid);
    this.rect(x + 3, y + 3, width - 6, height - 12, PALETTE.pcbDarkGreen);
    this.rect(x + 3, y + height - 7, width - 6, 3, PALETTE.steelLight);

    const stability = Number.isFinite(derived.stability) ? clamp(derived.stability, 0.5, 1) : 0.5;
    this.context.strokeStyle =
      stability >= 0.9 ? PALETTE.ledCyan : stability >= 0.7 ? PALETTE.ledAmber : PALETTE.ledRed;
    this.context.lineWidth = 1;
    this.context.beginPath();

    const innerWidth = Math.max(2, width - 8);
    const midY = y + 3 + (height - 12) / 2;
    const amplitude = 4 + (1 - stability) * 8;

    for (let step = 0; step <= innerWidth; step += 2) {
      const phase = (step / innerWidth) * Math.PI * 4 + this.animationTime * 5;
      const jitter = stability >= 0.9 ? 0 : (Math.random() - 0.5) * (1 - stability) * 5;
      const pixelX = Math.floor(x + 4 + step);
      const pixelY = Math.floor(midY + Math.sin(phase) * amplitude + jitter);

      if (step === 0) this.context.moveTo(pixelX, pixelY);
      else this.context.lineTo(pixelX, pixelY);
    }
    this.context.stroke();
  }

  private drawStageThree(state: GameState): void {
    // Conveyor with moving boards.
    this.rect(16, 92, 288, 6, PALETTE.slateMid);
    this.rect(16, 98, 288, 3, PALETTE.steelLight);
    const offset = Math.floor((this.animationTime * 26) % 64);
    for (let index = 0; index < 5; index += 1) {
      const boardX = 24 + index * 64 + offset;
      if (boardX < 296) {
        this.rect(boardX, 86, 24, 6, PALETTE.pcbGreen);
        this.rect(boardX + 2, 88, 20, 1, PALETTE.gold);
      }
    }

    this.drawOwnedStation(
      state,
      'paste_stencil',
      28,
      58,
      66,
      28,
      (_context, x, y, width, height) => {
        this.rect(x, y, width, height, PALETTE.slateMid);
        this.rect(x + 4, y + 4, width - 8, height - 8, PALETTE.copperDark);
        this.rect(x + 8, y + 8, width - 16, height - 16, PALETTE.pcbGreen);
        this.rect(x + 10, y + 10, width - 20, 2, PALETTE.silkWhite);
      },
    );

    this.drawOwnedStation(
      state,
      'pick_and_place',
      118,
      46,
      86,
      42,
      (_context, x, y, width, height) => {
        this.rect(x, y, width, height, PALETTE.slateMid);
        this.rect(x + 4, y + 8, width - 8, 2, PALETTE.steelLight);
        const headX = x + 8 + Math.floor(Math.abs(Math.sin(this.animationTime * 1.4)) * (width - 26));
        this.rect(headX, y + 10, 6, 14, PALETTE.ledAmber);
        this.rect(headX + 1, y + 24, 4, 5, PALETTE.solderTin);
        this.rect(x + 8, y + height - 10, width - 16, 6, PALETTE.pcbDarkGreen);
        this.rect(x + 10, y + height - 8, width - 20, 1, PALETTE.gold);
      },
    );

    this.drawOwnedStation(
      state,
      'reflow_oven',
      226,
      58,
      66,
      28,
      (_context, x, y, width, height) => {
        const glowOn = Math.floor(this.animationTime * 4) % 2 === 0;
        this.rect(x, y, width, height, PALETTE.slateMid);
        this.rect(x + 4, y + 4, width - 8, height - 8, PALETTE.slateDark);
        this.rect(x + 8, y + 8, width - 16, 8, glowOn ? PALETTE.ledRed : PALETTE.copperDark);
        this.rect(x + 8, y + height - 10, width - 16, 3, PALETTE.ledAmber);
      },
    );
  }

  private drawEffects(): void {
    for (const particle of this.particles) {
      this.rect(particle.x, particle.y, particle.size, particle.size, particle.color);
    }

    if (this.popups.length === 0) return;
    this.context.font = '6px monospace';
    this.context.fillStyle = PALETTE.silkWhite;
    for (const popup of this.popups) {
      this.context.fillText(popup.text, Math.floor(popup.x), Math.floor(popup.y));
    }
  }
}
