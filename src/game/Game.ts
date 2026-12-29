import { GAME_CONFIG } from '../utils/constants';
import { SoundManager } from './Audio';
import { Level } from './Level';
import { ParticleSystem } from './Particles';
import {
  createDeliveryZones,
  createPackages,
  renderDeliveryZones,
  renderPackages,
  type DeliveryPackage,
  type DeliveryZone,
} from './Package';
import { Player, type InputState } from './Player';

export type GameState =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'level_complete'
  | 'victory'
  | 'game_over';

type MenuScreen = 'main' | 'levels' | 'instructions' | 'settings';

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
  private sound = new SoundManager();
  private particles = new ParticleSystem();
  private transitionAlpha = 0;
  private packages: DeliveryPackage[] = createPackages();
  private deliveryZones: DeliveryZone[] = createDeliveryZones();
  private deliveryEffects: DeliveryEffect[] = [];
  private deliveredCount = 0;
  private score = 0;
  private currentLevel = 1;
  private timeRemaining: number = GAME_CONFIG.ROUND_DURATION;
  private state: GameState = 'menu';
  private menuScreen: MenuScreen = 'main';
  private menuIndex = 0;
  private menuButtonBounds: { x: number; y: number; width: number; height: number }[] = [];
  private relaxedTimer = false;
  private imageSmoothing = false;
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

    this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.canvas.addEventListener('click', (e) => this.handleMouseClick(e));
  }

  private getCanvasCoords(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * GAME_CONFIG.WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * GAME_CONFIG.HEIGHT,
    };
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.state !== 'menu') {
      this.canvas.style.cursor = 'default';
      return;
    }
    const { x, y } = this.getCanvasCoords(e);
    const hoveredIdx = this.menuButtonBounds.findIndex(
      (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height,
    );
    if (hoveredIdx !== -1) {
      this.menuIndex = hoveredIdx;
      this.canvas.style.cursor = 'pointer';
    } else {
      this.canvas.style.cursor = 'default';
    }
  }

  private handleMouseClick(e: MouseEvent): void {
    if (this.state !== 'menu') return;
    const { x, y } = this.getCanvasCoords(e);
    const clickedIdx = this.menuButtonBounds.findIndex(
      (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height,
    );
    if (clickedIdx !== -1) {
      this.menuIndex = clickedIdx;
      this.activateMenuOption();
    }
  }

  private handleKey(code: string, pressed: boolean): void {
    if (pressed) {
      if (code === 'KeyM') {
        this.sound.toggleMute();
        if (!this.sound.muted && this.state === 'playing') {
          this.sound.startMusic();
        }
        return;
      }
      if (this.state === 'menu') {
        this.handleMenuKey(code);
        return;
      }
      if (this.state === 'level_complete' && (code === 'Enter' || code === 'Space')) {
        this.startLevel(this.currentLevel + 1, false);
        return;
      }
      if ((this.state === 'victory' || this.state === 'game_over') && (code === 'KeyR' || code === 'Enter')) {
        this.state = 'menu';
        this.menuScreen = 'main';
        this.menuIndex = 0;
        return;
      }
      if ((code === 'KeyP' || code === 'Escape') && (this.state === 'playing' || this.state === 'paused')) {
        this.state = this.state === 'playing' ? 'paused' : 'playing';
        if (this.state === 'paused') this.sound.stopMusic();
        else this.sound.startMusic();
        return;
      }
      if (this.state === 'paused' && code === 'KeyR') {
        this.startLevel(this.currentLevel, this.currentLevel === 1);
        return;
      }
    }
    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = pressed;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = pressed;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') this.input.jump = pressed;
  }

  private handleMenuKey(code: string): void {
    const optionCounts: Record<MenuScreen, number> = {
      main: 4,
      levels: 3,
      instructions: 1,
      settings: 5,
    };
    const count = optionCounts[this.menuScreen];

    if (code === 'ArrowUp' || code === 'KeyW') {
      this.menuIndex = (this.menuIndex - 1 + count) % count;
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.menuIndex = (this.menuIndex + 1) % count;
    } else if (code === 'Escape' && this.menuScreen !== 'main') {
      this.menuScreen = 'main';
      this.menuIndex = 0;
    } else if (code === 'Enter' || code === 'Space') {
      this.activateMenuOption();
    }
  }

  private activateMenuOption(): void {
    if (this.menuScreen === 'main') {
      if (this.menuIndex === 0) this.startLevel(1, true);
      else if (this.menuIndex === 1) {
        this.menuScreen = 'levels';
        this.menuIndex = 0;
      } else if (this.menuIndex === 2) {
        this.menuScreen = 'instructions';
        this.menuIndex = 0;
      } else if (this.menuIndex === 3) {
        this.menuScreen = 'settings';
        this.menuIndex = 0;
      }
    } else if (this.menuScreen === 'levels') {
      if (this.menuIndex === 0) this.startLevel(1, true);
      else if (this.menuIndex === 1) this.startLevel(2, true);
      else {
        this.menuScreen = 'main';
        this.menuIndex = 1;
      }
    } else if (this.menuScreen === 'instructions') {
      this.menuScreen = 'main';
      this.menuIndex = 2;
    } else if (this.menuScreen === 'settings') {
      if (this.menuIndex === 0) {
        this.sound.toggleMute();
      } else if (this.menuIndex === 1) {
        const nextVol = this.sound.volume >= 1 ? 0.25 : Math.round((this.sound.volume + 0.25) * 100) / 100;
        this.sound.setVolume(nextVol);
      } else if (this.menuIndex === 2) {
        this.imageSmoothing = !this.imageSmoothing;
        this.ctx.imageSmoothingEnabled = this.imageSmoothing;
      } else if (this.menuIndex === 3) {
        this.relaxedTimer = !this.relaxedTimer;
      } else {
        this.menuScreen = 'main';
        this.menuIndex = 3;
      }
    }
  }

  private startLevel(levelNumber: number, resetScore: boolean): void {
    this.currentLevel = levelNumber;
    this.level = new Level(levelNumber);
    this.player = new Player(80, 300);
    this.packages = createPackages(levelNumber);
    this.deliveryZones = createDeliveryZones(levelNumber);
    this.deliveryEffects = [];
    this.deliveredCount = 0;
    if (resetScore) {
      this.score = 0;
    }
    const baseTime = levelNumber === 1 ? GAME_CONFIG.ROUND_DURATION : 45;
    this.timeRemaining = baseTime + (this.relaxedTimer ? 20 : 0);
    this.transitionAlpha = 1;
    this.canvas.style.cursor = 'default';
    this.state = 'playing';
    this.sound.startMusic();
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
    if (this.state !== 'playing') return;

    this.elapsedTime += dt;
    this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.5);
    this.particles.update(dt);
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.state = 'game_over';
      this.sound.stopMusic();
      return;
    }

    this.level.update(dt);
    const solids = [...this.level.buildings, ...this.level.getSolidObstacles()];
    const wasGrounded = this.player.grounded;
    this.player.update(
      dt,
      this.input,
      solids,
      this.level.platforms,
      this.level.movingPlatforms,
    );
    if (wasGrounded && !this.player.grounded && this.player.vy < 0) {
      this.sound.playJump();
      this.particles.emitDust(this.player.x + this.player.width / 2, this.player.y + this.player.height);
    } else if (!wasGrounded && this.player.grounded) {
      this.particles.emitDust(this.player.x + this.player.width / 2, this.player.y + this.player.height, 8);
    }

    // Spawn dropped package if stability hit 0
    if (this.player.consumeDroppedPackage()) {
      this.sound.playDrop();
      this.particles.emitSparkles(this.player.x + this.player.width / 2, this.player.y + 10, '#ef4444', 8);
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
        this.sound.playCollect();
        this.particles.emitSparkles(pkg.x + pkg.width / 2, pkg.y + pkg.height / 2, '#fbbf24', 10);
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
          this.sound.playDelivery();
          this.particles.emitSparkles(zone.x + zone.width / 2, zone.y + zone.height / 2, '#4ade80', 14);
          this.deliveryEffects.push({
            x: zone.x + zone.width / 2,
            y: zone.y - 10,
            text: `+${pointsEarned} pts!`,
            timer: 1.2,
          });

          // Check level completion / victory
          if (this.deliveredCount >= this.packages.length) {
            this.state = this.currentLevel === 1 ? 'level_complete' : 'victory';
            this.sound.stopMusic();
          }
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
    this.particles.render(this.ctx);
    this.renderDeliveryEffects();
    this.renderHud();

    if (this.transitionAlpha > 0) {
      this.ctx.fillStyle = `rgba(11, 13, 26, ${this.transitionAlpha})`;
      this.ctx.fillRect(0, 0, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);
    }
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
    const progress = total > 0 ? this.deliveredCount / total : 0;

    // Top-left: Level, Score, Package & Stability panel
    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    this.ctx.fillRect(16, 16, 240, 126);
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(16, 16, 240, 126);

    // Level & Score row
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.font = '600 12px system-ui, sans-serif';
    this.ctx.fillText(`LEVEL ${this.currentLevel}`, 28, 24);

    this.ctx.fillStyle = '#38bdf8';
    this.ctx.font = '700 16px system-ui, sans-serif';
    this.ctx.fillText(`Score: ${this.score}`, 110, 22);

    // Delivery progress & bar
    this.ctx.fillStyle = '#4ade80';
    this.ctx.font = '600 13px system-ui, sans-serif';
    this.ctx.fillText(`Delivered: ${this.deliveredCount} / ${total}`, 28, 48);

    this.ctx.fillStyle = '#1e293b';
    this.ctx.fillRect(28, 68, 216, 8);
    this.ctx.fillStyle = '#22c55e';
    this.ctx.fillRect(28, 68, 216 * progress, 8);

    // Carrying count
    this.ctx.fillStyle = '#fbbf24';
    this.ctx.font = '500 13px system-ui, sans-serif';
    this.ctx.fillText(`Carrying: ${this.player.carriedCount}`, 28, 86);

    // Stability bar
    const stab = Math.round(this.player.stability);
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.font = '500 12px system-ui, sans-serif';
    this.ctx.fillText('Stability', 28, 112);

    const barX = 90;
    const barY = 113;
    const barW = 154;
    const barH = 10;
    this.ctx.fillStyle = '#1e293b';
    this.ctx.fillRect(barX, barY, barW, barH);
    this.ctx.fillStyle = stab > 60 ? '#22c55e' : stab > 30 ? '#f59e0b' : '#ef4444';
    this.ctx.fillRect(barX, barY, (barW * stab) / 100, barH);

    // Top-right: Countdown timer
    const secs = Math.ceil(this.timeRemaining);
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    const timeText = `${mins}:${remSecs.toString().padStart(2, '0')}`;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    this.ctx.fillRect(GAME_CONFIG.WIDTH - 136, 16, 120, 44);
    this.ctx.strokeStyle = '#334155';
    this.ctx.strokeRect(GAME_CONFIG.WIDTH - 136, 16, 120, 44);

    this.ctx.fillStyle = secs > 15 ? '#f8fafc' : secs > 5 ? '#f59e0b' : '#ef4444';
    this.ctx.font = '700 20px system-ui, sans-serif';
    this.ctx.fillText(timeText, GAME_CONFIG.WIDTH - 100, 27);

    // Bottom-left: Subtle controls hint
    this.ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    this.ctx.font = '500 11px system-ui, sans-serif';
    this.ctx.fillText(
      'Move: A/D or ←/→   •   Jump: Space/W/↑   •   Pause: P/Esc',
      16,
      GAME_CONFIG.HEIGHT - 22,
    );

    // State overlays
    if (this.state === 'menu') {
      this.renderTitleScreen();
    } else if (this.state === 'paused') {
      this.renderOverlay('PAUSED', 'Press P / Esc to Resume   •   Press R to Restart Level');
    } else if (this.state === 'level_complete') {
      this.renderOverlay(
        `LEVEL ${this.currentLevel} COMPLETE!`,
        `Score: ${this.score}  —  Press Enter or Space for Level 2`,
      );
    } else if (this.state === 'victory') {
      this.renderOverlay(
        'VICTORY!',
        `All Deliveries Complete! Final Score: ${this.score}  —  Press R or Enter to Play Again`,
      );
    } else if (this.state === 'game_over') {
      this.renderOverlay(
        "TIME'S UP!",
        `Score: ${this.score}  |  Delivered: ${this.deliveredCount}/${total}  —  Press R or Enter to Retry`,
      );
    }
  }

  private renderOverlay(title: string, subtitle: string): void {
    this.ctx.fillStyle = 'rgba(11, 13, 26, 0.75)';
    this.ctx.fillRect(0, 0, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);

    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.font = '700 36px system-ui, sans-serif';
    this.ctx.fillText(title, GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 36);

    this.ctx.fillStyle = '#cbd5e1';
    this.ctx.font = '500 16px system-ui, sans-serif';
    this.ctx.fillText(subtitle, GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 14);
    this.ctx.textAlign = 'left';
  }

  private renderTitleScreen(): void {
    this.ctx.fillStyle = 'rgba(11, 13, 26, 0.82)';
    this.ctx.fillRect(0, 0, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);

    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#38bdf8';
    this.ctx.font = '800 44px system-ui, sans-serif';
    this.ctx.fillText('ROOFTOP COURIER', GAME_CONFIG.WIDTH / 2, 72);

    this.ctx.fillStyle = '#94a3b8';
    this.ctx.font = '500 15px system-ui, sans-serif';
    this.ctx.fillText('Deliver fast. Keep your balance.', GAME_CONFIG.WIDTH / 2, 126);

    const drawOptions = (items: string[], startY: number) => {
      this.menuButtonBounds = [];
      items.forEach((label, idx) => {
        const y = startY + idx * 46;
        const bx = GAME_CONFIG.WIDTH / 2 - 150;
        const by = y - 8;
        const bw = 300;
        const bh = 36;
        this.menuButtonBounds.push({ x: bx, y: by, width: bw, height: bh });

        const selected = idx === this.menuIndex;
        if (selected) {
          this.ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          this.ctx.fillRect(bx, by, bw, bh);
          this.ctx.strokeStyle = '#38bdf8';
          this.ctx.strokeRect(bx, by, bw, bh);
        }
        this.ctx.fillStyle = selected ? '#f8fafc' : '#94a3b8';
        this.ctx.font = selected ? '700 18px system-ui, sans-serif' : '500 17px system-ui, sans-serif';
        this.ctx.fillText(label, GAME_CONFIG.WIDTH / 2, y);
      });
    };

    if (this.menuScreen === 'main') {
      drawOptions(['Play', 'Level Select', 'Instructions', 'Settings'], 190);
    } else if (this.menuScreen === 'levels') {
      drawOptions(['Level 1: First Shift', 'Level 2: Skyline Rush', 'Back'], 200);
    } else if (this.menuScreen === 'instructions') {
      const lines = [
        'Move: A / D or Arrow Keys   •   Jump: Space / W / Up',
        'Collect packages and reach the green DROP zone.',
        'Hard landings & sharp turns reduce Stability — don’t drop your cargo!',
      ];
      this.ctx.fillStyle = '#e2e8f0';
      this.ctx.font = '500 15px system-ui, sans-serif';
      lines.forEach((line, i) => this.ctx.fillText(line, GAME_CONFIG.WIDTH / 2, 195 + i * 32));
      drawOptions(['Back'], 330);
    } else if (this.menuScreen === 'settings') {
      drawOptions(
        [
          `Sound: ${this.sound.muted ? 'Muted' : 'On'}`,
          `Volume: ${Math.round(this.sound.volume * 100)}%`,
          `Image Smoothing: ${this.imageSmoothing ? 'On' : 'Off'}`,
          `Timer Mode: ${this.relaxedTimer ? 'Relaxed (+20s)' : 'Standard'}`,
          'Back',
        ],
        175,
      );
    }

    this.ctx.fillStyle = '#64748b';
    this.ctx.font = '500 12px system-ui, sans-serif';
    this.ctx.fillText(
      'Navigate: ↑/↓ or W/S   •   Select: Enter/Space   •   Back: Esc',
      GAME_CONFIG.WIDTH / 2,
      GAME_CONFIG.HEIGHT - 34,
    );
    this.ctx.textAlign = 'left';
  }
}
