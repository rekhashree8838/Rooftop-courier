import { GAME_CONFIG } from '../utils/constants';
import { Level } from './Level';
import {
  createDeliveryZones,
  createPackages,
  renderDeliveryZones,
  renderPackages,
  type DeliveryPackage,
  type DeliveryZone,
} from './Package';
import { Player, type InputState } from './Player';

interface DeliveryEffect {
  x: number;
  y: number;
  text: string;
  timer: number;
}

export class Game {
  private ctx: CanvasRenderingContext2D;
  private level = new Level();
  private player = new Player(80, 300);
  private packages: DeliveryPackage[] = createPackages();
  private deliveryZones: DeliveryZone[] = createDeliveryZones();
  private deliveryEffects: DeliveryEffect[] = [];
  private deliveredCount = 0;
  private score = 0;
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
    this.level.update(dt);
    const solids = [...this.level.buildings, ...this.level.getSolidObstacles()];
    this.player.update(
      dt,
      this.input,
      solids,
      this.level.platforms,
      this.level.movingPlatforms,
    );

    // Spawn dropped package if stability hit 0
    if (this.player.consumeDroppedPackage()) {
      const dropped = this.packages.find((p) => p.collected);
      if (dropped) {
        dropped.collected = false;
        dropped.x = this.player.x;
        dropped.y = this.player.y + this.player.height - dropped.height;
        dropped.pickupCooldown = 1.0;
      }
    }

    // Package pickup collision
    for (const pkg of this.packages) {
      if (pkg.pickupCooldown && pkg.pickupCooldown > 0) {
        pkg.pickupCooldown = Math.max(0, pkg.pickupCooldown - dt);
        continue;
      }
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
    // Package delivery detection
    if (this.player.carriedCount > 0) {
      for (const zone of this.deliveryZones) {
        const overlaps =
          this.player.x < zone.x + zone.width &&
          this.player.x + this.player.width > zone.x &&
          this.player.y < zone.y + zone.height &&
          this.player.y + this.player.height > zone.y;
        if (overlaps) {
          const count = this.player.carriedCount;
          const basePoints = count * 100;
          const stabilityBonus = Math.round(this.player.stability * 0.5) * count;
          const comboBonus = count > 1 ? (count - 1) * 50 : 0;
          const pointsEarned = basePoints + stabilityBonus + comboBonus;

          this.score += pointsEarned;
          this.deliveredCount += count;
          zone.deliveredCount += count;
          this.player.carriedCount = 0;
          this.player.stability = 100;
          this.deliveryEffects.push({
            x: zone.x + zone.width / 2,
            y: zone.y - 10,
            text: `+${pointsEarned} pts!`,
            timer: 1.2,
          });
        }
      }
    }

    // Update delivery animations
    for (let i = this.deliveryEffects.length - 1; i >= 0; i--) {
      const fx = this.deliveryEffects[i];
      fx.y -= 28 * dt;
      fx.timer -= dt;
      if (fx.timer <= 0) {
        this.deliveryEffects.splice(i, 1);
      }
    }
  }

  private render(): void {
    this.level.render(this.ctx);
    renderDeliveryZones(this.ctx, this.deliveryZones, this.elapsedTime);
    renderPackages(this.ctx, this.packages, this.elapsedTime);
    this.player.render(this.ctx);
    this.renderDeliveryEffects();
    this.renderHud();
  }

  private renderDeliveryEffects(): void {
    for (const fx of this.deliveryEffects) {
      const alpha = Math.min(1, fx.timer / 0.4);
      this.ctx.fillStyle = `rgba(74, 222, 128, ${alpha})`;
      this.ctx.font = '700 14px system-ui, sans-serif';
      this.ctx.fillText(fx.text, fx.x - 40, fx.y);
    }
  }

  private renderHud(): void {
    const total = this.packages.length;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    this.ctx.fillRect(16, 16, 220, 102);
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(16, 16, 220, 102);

    this.ctx.fillStyle = '#38bdf8';
    this.ctx.font = '700 16px system-ui, sans-serif';
    this.ctx.fillText(`Score: ${this.score}`, 28, 24);

    this.ctx.fillStyle = '#4ade80';
    this.ctx.font = '600 14px system-ui, sans-serif';
    this.ctx.fillText(`Delivered: ${this.deliveredCount} / ${total}`, 28, 46);

    this.ctx.fillStyle = '#fbbf24';
    this.ctx.font = '500 13px system-ui, sans-serif';
    this.ctx.fillText(`Carrying: ${this.player.carriedCount}`, 28, 68);

    // Stability bar
    const stab = Math.round(this.player.stability);
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.font = '500 12px system-ui, sans-serif';
    this.ctx.fillText('Stability', 28, 90);

    const barX = 90;
    const barY = 91;
    const barW = 128;
    const barH = 10;
    this.ctx.fillStyle = '#1e293b';
    this.ctx.fillRect(barX, barY, barW, barH);
    this.ctx.fillStyle = stab > 60 ? '#22c55e' : stab > 30 ? '#f59e0b' : '#ef4444';
    this.ctx.fillRect(barX, barY, (barW * stab) / 100, barH);
  }
}
