import { GAME_CONFIG } from '../utils/constants';
import type { MovingPlatform, Platform } from './Level';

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
  public stability = 100;

  private animTime = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private wasJumpPressed = false;
  private prevFacing: 1 | -1 = 1;
  private droppedPackageThisFrame = false;
  private ridingPlatform: MovingPlatform | null = null;

  constructor(startX = 80, startY = 300) {
    this.x = startX;
    this.y = startY;
  }

  public update(
    dt: number,
    input: InputState,
    solids: Platform[],
    oneWayPlatforms: Platform[] = [],
    movingPlatforms: MovingPlatform[] = [],
  ): void {
    // Carry player along with moving platform if riding one
    if (this.ridingPlatform) {
      this.x += this.ridingPlatform.dx;
      this.y += this.ridingPlatform.dy;
    }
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

    // Jostle stability on sharp direction reversal while carrying
    if (this.carriedCount > 0 && this.facing !== this.prevFacing && this.vx !== 0) {
      this.reduceStability(6 + this.carriedCount * 2);
    }
    this.prevFacing = this.facing;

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

    // Variable jump height (cut upward velocity if jump released early)
    if (!input.jump && this.vy < -180) {
      this.vy *= 0.55;
    }

    // Asymmetric gravity: lighter near apex for hang-time, snappier on descent
    const gravityMultiplier =
      Math.abs(this.vy) < 90 ? 0.75 : this.vy > 0 ? 1.15 : 1.0;
    this.vy += GAME_CONFIG.GRAVITY * gravityMultiplier * dt;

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
    const preLandingVy = this.vy;
    const wasGrounded = this.grounded;
    this.y += this.vy * dt;
    this.grounded = false;
    this.ridingPlatform = null;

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

    // One-way platform landing (fair 6px edge tolerance)
    if (!this.grounded && this.vy >= 0) {
      for (const p of oneWayPlatforms) {
        const withinX = this.x + this.width > p.x + 2 && this.x < p.x + p.width - 2;
        const crossedTop = prevBottom <= p.y + 6 && this.y + this.height >= p.y;
        if (withinX && crossedTop) {
          this.y = p.y - this.height;
          this.vy = 0;
          this.grounded = true;
          break;
        }
      }
    }

    // Moving platform landing & riding
    if (!this.grounded && this.vy >= 0) {
      for (const mp of movingPlatforms) {
        const withinX = this.x + this.width > mp.x + 2 && this.x < mp.x + mp.width - 2;
        const crossedTop = prevBottom <= mp.y + 8 + Math.abs(mp.dy) && this.y + this.height >= mp.y;
        if (withinX && crossedTop) {
          this.y = mp.y - this.height;
          this.vy = 0;
          this.grounded = true;
          this.ridingPlatform = mp;
          break;
        }
      }
    }

    // Hard landing stability penalty
    if (!wasGrounded && this.grounded && this.carriedCount > 0 && preLandingVy > 420) {
      const impactPenalty = ((preLandingVy - 420) / 14) * (1 + (this.carriedCount - 1) * 0.25);
      this.reduceStability(impactPenalty);
    }

    // Recover stability slowly when standing still on ground
    if (this.grounded && this.vx === 0 && this.carriedCount > 0) {
      this.stability = Math.min(100, this.stability + 15 * dt);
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

  public consumeDroppedPackage(): boolean {
    if (!this.droppedPackageThisFrame) return false;
    this.droppedPackageThisFrame = false;
    return true;
  }

  private reduceStability(amount: number): void {
    if (this.carriedCount <= 0) return;
    this.stability = Math.max(0, this.stability - amount);
    if (this.stability <= 0) {
      this.carriedCount -= 1;
      this.droppedPackageThisFrame = true;
      this.stability = this.carriedCount > 0 ? 60 : 100;
    }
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

    // Mini stability bar above player when carrying
    if (this.carriedCount > 0 && this.stability < 100) {
      const barW = 32;
      const barH = 4;
      const bx = this.x + this.width / 2 - barW / 2;
      const by = this.y - 12;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle =
        this.stability > 60 ? '#22c55e' : this.stability > 30 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(bx, by, (barW * this.stability) / 100, barH);
    }
  }
}
