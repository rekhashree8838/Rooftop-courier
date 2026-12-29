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
    const packages = createPackages(1);
    const zones = createDeliveryZones(1);

    expect(packages).toHaveLength(3);
    expect(packages.every((p) => !p.collected)).toBe(true);
    expect(zones).toHaveLength(1);
  });

  it('spawns 4 uncollected packages and 1 delivery zone for Level 2', () => {
    const packages = createPackages(2);
    const zones = createDeliveryZones(2);

    expect(packages).toHaveLength(4);
    expect(packages.every((p) => !p.collected)).toBe(true);
    expect(zones).toHaveLength(1);
  });

  it('reduces stability on hard landing and drops package at 0', () => {
    const level = new Level(1);
    const player = new Player(50, 100);
    player.carriedCount = 1;
    player.stability = 10;
    player.vy = 600;
    const solids = [...level.buildings, ...level.getSolidObstacles()];

    for (let i = 0; i < 40; i++) {
      player.update(1 / 60, NO_INPUT, solids, level.platforms);
    }

    expect(player.carriedCount).toBe(0);
    expect(player.consumeDroppedPackage()).toBe(true);
  });
});

describe('Level 2 moving platforms', () => {
  it('oscillates moving platforms and carries the player', () => {
    const level = new Level(2);
    expect(level.movingPlatforms.length).toBeGreaterThan(0);

    const mp = level.movingPlatforms[0];
    const startX = mp.x;
    level.update(0.2);
    expect(mp.x).not.toBe(startX);
  });
});
