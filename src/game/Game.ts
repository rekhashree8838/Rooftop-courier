import { GAME_CONFIG } from '../utils/constants';
import { Level } from './Level';
import { createPackages, renderPackages, type DeliveryPackage } from './Package';
import { Player, type InputState } from './Player';

export class Game {
  private ctx: CanvasRenderingContext2D;
  private level = new Level();
  private player = new Player(80, 300);
  private packages: DeliveryPackage[] = createPackages();
  private elapsedTime = 0;
  private input: InputState = { left: false, right: false, jump: false };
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

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.handleKey(e.code, true);
    });
    window.addEventListener('keyup', (e) => this.handleKey(e.code, false));
    window.addEventListener('blur', () => {
      this.input.left = false;
      this.input.right = false;
      this.input.jump = false;
    });
  }

  private handleKey(code: string, pressed: boolean): void {
    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = pressed;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = pressed;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') this.input.jump = pressed;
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

  private update(dt: number): void {
    this.elapsedTime += dt;
    const solids = [...this.level.buildings, ...this.level.getSolidObstacles()];
    this.player.update(dt, this.input, solids, this.level.platforms);

    // Package pickup collision
    for (const pkg of this.packages) {
      if (pkg.collected) continue;
      const overlaps =
        this.player.x < pkg.x + pkg.width &&
        this.player.x + this.player.width > pkg.x &&
        this.player.y < pkg.y + pkg.height &&
        this.player.y + this.player.height > pkg.y;
      if (overlaps) {
        pkg.collected = true;
        this.player.carriedCount += 1;
      }
    }
  }

  private render(): void {
    this.level.render(this.ctx);
    renderPackages(this.ctx, this.packages, this.elapsedTime);
    this.player.render(this.ctx);
    this.renderHud();
  }

  private renderHud(): void {
    const collected = this.packages.filter((p) => p.collected).length;
    const total = this.packages.length;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    this.ctx.fillRect(16, 16, 220, 56);
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(16, 16, 220, 56);

    this.ctx.fillStyle = '#f8fafc';
    this.ctx.font = '600 15px system-ui, sans-serif';
    this.ctx.fillText(`Packages: ${collected} / ${total}`, 28, 26);

    this.ctx.fillStyle = '#fbbf24';
    this.ctx.font = '500 13px system-ui, sans-serif';
    this.ctx.fillText(`Carrying: ${this.player.carriedCount}`, 28, 48);
  }
}
