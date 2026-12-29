import { GAME_CONFIG } from '../utils/constants';
import type { Platform } from './Level';

export type PlayerAnimState = 'idle' | 'running' | 'jumping' | 'falling';

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export class Player {
  public x: number;
  public y: number;
  public readonly width = 28;
  public readonly height = 42;
  public vx = 0;
  public vy = 0;
  public grounded = false;
  public facing: 1 | -1 = 1;
  public animState: PlayerAnimState = 'idle';
  public carriedCount = 0;

  private animTime = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private wasJumpPressed = false;

  constructor(startX = 80, startY = 300) {
    this.x = startX;
    this.y = startY;
  }

  public update(
    dt: number,
    input: InputState,
    solids: Platform[],
    oneWayPlatforms: Platform[] = [],
  ): void {
    // Horizontal movement & direction
    if (input.left && !input.right) {
      this.vx = -GAME_CONFIG.PLAYER_SPEED;
      this.facing = -1;
    } else if (input.right && !input.left) {
      this.vx = GAME_CONFIG.PLAYER_SPEED;
      this.facing = 1;
    } else {
      this.vx = 0;
    }

    // Coyote time & jump buffering for responsive jumping
    if (this.grounded) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const jumpJustPressed = input.jump && !this.wasJumpPressed;
    this.wasJumpPressed = input.jump;
    if (jumpJustPressed) {
      this.jumpBufferTimer = 0.1;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Jump
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = GAME_CONFIG.JUMP_FORCE;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    }

    // Gravity
    this.vy += GAME_CONFIG.GRAVITY * dt;

    // Horizontal position & solid wall/obstacle collision
    this.x += this.vx * dt;
    this.x = Math.max(0, Math.min(this.x, GAME_CONFIG.WIDTH - this.width));

    for (const s of solids) {
      if (this.overlaps(s)) {
        if (this.vx > 0) {
          this.x = s.x - this.width;
        } else if (this.vx < 0) {
          this.x = s.x + s.width;
        }
        this.vx = 0;
      }
    }

    // Vertical position & landing/ceiling collision
    const prevBottom = this.y + this.height;
    this.y += this.vy * dt;
    this.grounded = false;

    for (const s of solids) {
      if (this.overlaps(s)) {
        if (this.vy >= 0) {
          this.y = s.y - this.height;
          this.vy = 0;
          this.grounded = true;
        } else {
          this.y = s.y + s.height;
          this.vy = 0;
        }
      }
    }

    // One-way platform landing
    if (!this.grounded && this.vy >= 0) {
      for (const p of oneWayPlatforms) {
        const withinX = this.x + this.width > p.x && this.x < p.x + p.width;
        const crossedTop = prevBottom <= p.y + 4 && this.y + this.height >= p.y;
        if (withinX && crossedTop) {
          this.y = p.y - this.height;
          this.vy = 0;
          this.grounded = true;
          break;
        }
      }
    }

    // Respawn if fallen off screen
    if (this.y > GAME_CONFIG.HEIGHT + 80) {
      this.x = 80;
      this.y = 300;
      this.vx = 0;
      this.vy = 0;
    }

    // Update animation state & timer
    if (!this.grounded) {
      this.animState = this.vy < 0 ? 'jumping' : 'falling';
    } else if (Math.abs(this.vx) > 0) {
      this.animState = 'running';
    } else {
      this.animState = 'idle';
    }

    this.animTime += dt;
  }

  private overlaps(rect: Platform): boolean {
    return (
      this.x < rect.x + rect.width &&
      this.x + this.width > rect.x &&
      this.y < rect.y + rect.height &&
      this.y + this.height > rect.y
    );
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    ctx.translate(cx, cy);
    ctx.scale(this.facing, 1);

    const bob =
      this.animState === 'idle'
        ? Math.sin(this.animTime * 4) * 1.5
        : this.animState === 'running'
          ? Math.abs(Math.sin(this.animTime * 14)) * -3
          : 0;

    ctx.translate(0, bob);

    // Courier backpack
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-13, -8, 8, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-13, -8, 8, 4);

    // Carried package indicator on backpack
    if (this.carriedCount > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-15, -16, 10, 8);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-11, -16, 2, 8);
    }

    // Legs
    ctx.fillStyle = '#1e293b';
    if (this.animState === 'running') {
      const stride = Math.sin(this.animTime * 14) * 6;
      ctx.fillRect(-5 + stride, 9, 5, 12);
      ctx.fillRect(1 - stride, 9, 5, 12);
    } else if (this.animState === 'jumping') {
      ctx.fillRect(-6, 8, 5, 10);
      ctx.fillRect(2, 6, 5, 10);
    } else if (this.animState === 'falling') {
      ctx.fillRect(-6, 9, 5, 12);
      ctx.fillRect(2, 8, 5, 11);
    } else {
      ctx.fillRect(-5, 9, 5, 12);
      ctx.fillRect(1, 9, 5, 12);
    }

    // Torso (courier jacket)
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-7, -9, 14, 19);

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-5, -20, 11, 11);

    // Courier cap
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-6, -22, 13, 4);
    ctx.fillRect(2, -20, 7, 2);

    ctx.restore();
  }
}
