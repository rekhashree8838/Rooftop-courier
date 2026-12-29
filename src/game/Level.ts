import { GAME_CONFIG } from '../utils/constants';

export interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Building extends Platform {
  color: string;
  trimColor: string;
  hasAntenna?: boolean;
}

export interface Obstacle extends Platform {
  kind: 'vent' | 'tank' | 'pipe';
}

export interface MovingPlatform extends Platform {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  progress: number;
  direction: 1 | -1;
  dx: number;
  dy: number;
}

interface BgBuilding {
  x: number;
  width: number;
  height: number;
  layer: 'far' | 'mid';
}

interface Star {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export class Level {
  public readonly buildings: Building[];
  public readonly obstacles: Obstacle[];
  public readonly platforms: Platform[];
  public readonly movingPlatforms: MovingPlatform[];

  constructor(public readonly levelNumber: number = 1) {
    if (levelNumber === 1) {
      this.buildings = [
        { x: 0, y: 390, width: 250, height: 150, color: '#242942', trimColor: '#3a4166' },
        { x: 300, y: 365, width: 210, height: 175, color: '#20243b', trimColor: '#353c5e', hasAntenna: true },
        { x: 565, y: 380, width: 170, height: 160, color: '#272c47', trimColor: '#3f4770' },
        { x: 785, y: 340, width: 175, height: 200, color: '#1e2238', trimColor: '#343b5c', hasAntenna: true },
      ];
      this.obstacles = [
        { kind: 'pipe', x: 155, y: 376, width: 24, height: 14 },
        { kind: 'vent', x: 395, y: 343, width: 32, height: 22 },
      ];
      this.platforms = [
        { x: 255, y: 345, width: 42, height: 10 },
        { x: 518, y: 335, width: 44, height: 10 },
        { x: 740, y: 320, width: 42, height: 10 },
      ];
      this.movingPlatforms = [];
    } else {
      // Level 2: Challenging rooftop environment with wide gaps & moving platforms
      this.buildings = [
        { x: 0, y: 380, width: 195, height: 160, color: '#242942', trimColor: '#3a4166' },
        { x: 295, y: 340, width: 155, height: 200, color: '#20243b', trimColor: '#353c5e', hasAntenna: true },
        { x: 550, y: 400, width: 165, height: 140, color: '#272c47', trimColor: '#3f4770' },
        { x: 805, y: 310, width: 155, height: 230, color: '#1e2238', trimColor: '#343b5c', hasAntenna: true },
      ];
      this.obstacles = [
        { kind: 'vent', x: 105, y: 358, width: 32, height: 22 },
        { kind: 'pipe', x: 155, y: 366, width: 24, height: 14 },
        { kind: 'tank', x: 315, y: 294, width: 36, height: 46 },
        { kind: 'vent', x: 395, y: 318, width: 30, height: 22 },
        { kind: 'pipe', x: 575, y: 386, width: 24, height: 14 },
        { kind: 'vent', x: 635, y: 374, width: 32, height: 26 },
      ];
      this.platforms = [{ x: 225, y: 310, width: 46, height: 10 }];
      this.movingPlatforms = [
        {
          x: 465,
          y: 285,
          width: 56,
          height: 12,
          startX: 460,
          startY: 285,
          endX: 525,
          endY: 285,
          speed: 0.85,
          progress: 0,
          direction: 1,
          dx: 0,
          dy: 0,
        },
        {
          x: 730,
          y: 310,
          width: 54,
          height: 12,
          startX: 730,
          startY: 335,
          endX: 730,
          endY: 245,
          speed: 0.75,
          progress: 0.5,
          direction: 1,
          dx: 0,
          dy: 0,
        },
      ];
    }
  }

  private readonly bgBuildings: BgBuilding[] = [
    { x: 20, width: 70, height: 220, layer: 'far' },
    { x: 110, width: 90, height: 280, layer: 'far' },
    { x: 230, width: 65, height: 190, layer: 'far' },
    { x: 340, width: 100, height: 310, layer: 'far' },
    { x: 480, width: 80, height: 240, layer: 'far' },
    { x: 600, width: 110, height: 295, layer: 'far' },
    { x: 740, width: 75, height: 210, layer: 'far' },
    { x: 840, width: 95, height: 265, layer: 'far' },

    { x: 60, width: 85, height: 180, layer: 'mid' },
    { x: 190, width: 105, height: 230, layer: 'mid' },
    { x: 390, width: 95, height: 200, layer: 'mid' },
    { x: 540, width: 85, height: 245, layer: 'mid' },
    { x: 670, width: 100, height: 195, layer: 'mid' },
    { x: 810, width: 90, height: 225, layer: 'mid' },
  ];

  private readonly stars: Star[] = Array.from({ length: 36 }, (_, i) => ({
    x: (i * 97 + 23) % GAME_CONFIG.WIDTH,
    y: (i * 53 + 17) % (GAME_CONFIG.HEIGHT * 0.55),
    radius: (i % 3 === 0 ? 1.5 : 1),
    alpha: 0.35 + (i % 5) * 0.12,
  }));

  private skyGradient: CanvasGradient | null = null;

  public getSolidObstacles(): Platform[] {
    return this.obstacles;
  }

  public update(dt: number): void {
    for (const mp of this.movingPlatforms) {
      const prevX = mp.x;
      const prevY = mp.y;

      mp.progress += mp.speed * mp.direction * dt;
      if (mp.progress >= 1) {
        mp.progress = 1;
        mp.direction = -1;
      } else if (mp.progress <= 0) {
        mp.progress = 0;
        mp.direction = 1;
      }

      mp.x = mp.startX + (mp.endX - mp.startX) * mp.progress;
      mp.y = mp.startY + (mp.endY - mp.startY) * mp.progress;
      mp.dx = mp.x - prevX;
      mp.dy = mp.y - prevY;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    this.renderSky(ctx);
    this.renderBackgroundSkyline(ctx);
    this.renderBuildings(ctx);
    this.renderObstacles(ctx);
    this.renderPlatforms(ctx);
    this.renderMovingPlatforms(ctx);
  }

  private renderSky(ctx: CanvasRenderingContext2D): void {
    if (!this.skyGradient) {
      const gradient = ctx.createLinearGradient(0, 0, 0, GAME_CONFIG.HEIGHT);
      gradient.addColorStop(0, '#0b0d1a');
      gradient.addColorStop(0.55, '#191d36');
      gradient.addColorStop(1, '#2b2f54');
      this.skyGradient = gradient;
    }
    ctx.fillStyle = this.skyGradient;
    ctx.fillRect(0, 0, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);

    // Stars
    for (const star of this.stars) {
      ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon
    ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
    ctx.beginPath();
    ctx.arc(820, 90, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(820, 90, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderBackgroundSkyline(ctx: CanvasRenderingContext2D): void {
    for (const layer of ['far', 'mid'] as const) {
      ctx.fillStyle = layer === 'far' ? '#13162b' : '#181c36';
      for (const b of this.bgBuildings) {
        if (b.layer !== layer) continue;
        const y = GAME_CONFIG.HEIGHT - b.height;
        ctx.fillRect(b.x, y, b.width, b.height);
      }
    }
  }

  private renderBuildings(ctx: CanvasRenderingContext2D): void {
    for (const b of this.buildings) {
      // Main building body
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.width, b.height);

      // Rooftop ledge/trim
      ctx.fillStyle = b.trimColor;
      ctx.fillRect(b.x - 3, b.y, b.width + 6, 8);

      // Windows grid
      const cols = Math.floor((b.width - 24) / 26);
      const rows = Math.floor((b.height - 28) / 28);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = (r + c + b.x) % 3 !== 0;
          ctx.fillStyle = lit ? 'rgba(251, 191, 36, 0.65)' : 'rgba(15, 23, 42, 0.6)';
          ctx.fillRect(b.x + 14 + c * 26, b.y + 20 + r * 28, 12, 16);
        }
      }

      if (b.hasAntenna) {
        const ax = b.x + b.width - 30;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(ax, b.y - 42, 3, 42);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ax + 1.5, b.y - 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderObstacles(ctx: CanvasRenderingContext2D): void {
    for (const obs of this.obstacles) {
      if (obs.kind === 'vent') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(obs.x, obs.y, obs.width, 4);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(obs.x + 5, obs.y + 7, obs.width - 10, obs.height - 11);
      } else if (obs.kind === 'tank') {
        // Support legs
        ctx.fillStyle = '#334155';
        ctx.fillRect(obs.x + 4, obs.y + obs.height - 12, 5, 12);
        ctx.fillRect(obs.x + obs.width - 9, obs.y + obs.height - 12, 5, 12);
        // Tank body
        ctx.fillStyle = '#64748b';
        ctx.fillRect(obs.x, obs.y + 6, obs.width, obs.height - 16);
        // Tank cap
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(obs.x + 4, obs.y, obs.width - 8, 6);
      } else {
        // Pipe
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(obs.x, obs.y + 2, obs.width, 4);
      }
    }
  }

  private renderPlatforms(ctx: CanvasRenderingContext2D): void {
    for (const p of this.platforms) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(p.x, p.y, p.width, 3);
    }
  }

  private renderMovingPlatforms(ctx: CanvasRenderingContext2D): void {
    for (const mp of this.movingPlatforms) {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(mp.x, mp.y, mp.width, mp.height);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(mp.x, mp.y, mp.width, 4);
    }
  }
}
