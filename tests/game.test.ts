import { describe, expect, it } from 'vitest';
import { Level } from '../src/game/Level';
import { Player, type InputState } from '../src/game/Player';
import { createDeliveryZones, createPackages } from '../src/game/Package';

const NO_INPUT: InputState = { left: false, right: false, jump: false };

describe('Player movement & collision', () => {
  it('moves right and updates facing direction', () => {
    const player = new Player(50, 348);
    const level = new Level();
    const solids = [...level.buildings, ...level.getSolidObstacles()];

    player.update(0.1, { ...NO_INPUT, right: true }, solids, level.platforms);
    expect(player.x).toBeGreaterThan(50);
    expect(player.facing).toBe(1);
  });

  it('lands on a building and prevents falling through', () => {
    const player = new Player(50, 340);
    const level = new Level();
    const solids = [...level.buildings, ...level.getSolidObstacles()];

    for (let i = 0; i < 30; i++) {
      player.update(1 / 60, NO_INPUT, solids, level.platforms);
    }

    expect(player.grounded).toBe(true);
    expect(player.y + player.height).toBe(level.buildings[0].y);
  });

  it('jumps when grounded and applies gravity', () => {
    const player = new Player(50, 348);
    const level = new Level();
    const solids = [...level.buildings, ...level.getSolidObstacles()];

    // Settle on ground
    player.update(1 / 60, NO_INPUT, solids, level.platforms);
    expect(player.grounded).toBe(true);

    // Jump
    player.update(1 / 60, { ...NO_INPUT, jump: true }, solids, level.platforms);
    expect(player.grounded).toBe(false);
    expect(player.vy).toBeLessThan(0);
  });

  it('blocks horizontal movement through solid obstacles', () => {
    const level = new Level();
    const pipe = level.obstacles[0]; // x: 155, y: 376
    const player = new Player(pipe.x - 30, 348);
    const solids = [...level.buildings, ...level.getSolidObstacles()];

    for (let i = 0; i < 20; i++) {
      player.update(1 / 60, { ...NO_INPUT, right: true }, solids, level.platforms);
    }

    expect(player.x + player.width).toBeLessThanOrEqual(pipe.x);
  });
});

describe('Package collection & delivery', () => {
  it('spawns 3 uncollected packages and 1 delivery zone for Level 1', () => {
    const packages = createPackages();
    const zones = createDeliveryZones();

    expect(packages).toHaveLength(3);
    expect(packages.every((p) => !p.collected)).toBe(true);
    expect(zones).toHaveLength(1);
  });
});
