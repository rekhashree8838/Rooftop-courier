import { GAME_CONFIG } from '../utils/constants';
import { Level } from './Level';

export class Game {
  private ctx: CanvasRenderingContext2D;
  private level = new Level();
  private running = false;
  private lastTimestamp = 0;
  private rafId: number | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly dpr: number = 1,
  ) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('2D context not supported');
    }
    this.ctx = context;
  }

  /** Configure rendering settings and prepare initial game state. */
  public init(): void {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = GAME_CONFIG.IMAGE_SMOOTHING;
    this.ctx.textBaseline = 'top';
  }

  /** Start the main requestAnimationFrame loop. */
  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  /** Stop the main loop. */
  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private loop(timestamp: number): void {
    if (!this.running) return;

    const dt = Math.min((timestamp - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private update(_dt: number): void {
    // Game state updates will be added in subsequent phases.
  }

  private render(): void {
    this.level.render(this.ctx);
  }
}
