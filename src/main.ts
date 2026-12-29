import { GAME_CONFIG } from '../utils/constants';
import { Game } from './game/Game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Could not find #game-canvas element');
}

canvas.width = GAME_CONFIG.WIDTH;
canvas.height = GAME_CONFIG.HEIGHT;

const game = new Game(canvas);
game.start();
