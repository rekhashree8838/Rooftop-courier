import { GAME_CONFIG } from './utils/constants';
import { Game } from './game/Game';

function init(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Could not find #game-canvas element');
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = GAME_CONFIG.WIDTH * dpr;
  canvas.height = GAME_CONFIG.HEIGHT * dpr;
  canvas.style.width = `${GAME_CONFIG.WIDTH}px`;
  canvas.style.height = `${GAME_CONFIG.HEIGHT}px`;

  const game = new Game(canvas, dpr);
  game.init();
  game.start();
}

window.addEventListener('DOMContentLoaded', init);
