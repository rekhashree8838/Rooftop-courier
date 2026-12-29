export class Game {
  private ctx: CanvasRenderingContext2D;
  private running = false;

  constructor(private canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D context not supported');
    }
    this.ctx = context;
  }

  public start(): void {
    this.running = true;
    requestAnimationFrame((t) => this.loop(t));
  }

  private loop(_timestamp: number): void {
    if (!this.running) return;
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  private render(): void {
    this.ctx.fillStyle = '#1a1a2e';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
