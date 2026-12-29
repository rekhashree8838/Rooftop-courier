export interface DeliveryPackage {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  collected: boolean;
  pickupCooldown?: number;
}

export interface DeliveryZone {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  deliveredCount: number;
}

export function createDeliveryZones(levelNumber = 1): DeliveryZone[] {
  if (levelNumber === 1) {
    return [{ id: 1, x: 890, y: 296, width: 44, height: 44, deliveredCount: 0 }];
  }
  return [{ id: 1, x: 895, y: 266, width: 44, height: 44, deliveredCount: 0 }];
}

export function createPackages(levelNumber = 1): DeliveryPackage[] {
  if (levelNumber === 1) {
    return [
      { id: 1, x: 110, y: 358, width: 22, height: 22, collected: false },
      { id: 2, x: 340, y: 333, width: 22, height: 22, collected: false },
      { id: 3, x: 635, y: 348, width: 22, height: 22, collected: false },
    ];
  }
  return [
    { id: 1, x: 237, y: 278, width: 22, height: 22, collected: false },
    { id: 2, x: 322, y: 262, width: 22, height: 22, collected: false },
    { id: 3, x: 605, y: 368, width: 22, height: 22, collected: false },
    { id: 4, x: 746, y: 215, width: 22, height: 22, collected: false },
  ];
}

export function renderPackages(
  ctx: CanvasRenderingContext2D,
  packages: DeliveryPackage[],
  time: number,
): void {
  for (const pkg of packages) {
    if (pkg.collected) continue;

    const bob = Math.sin(time * 4 + pkg.id) * 3;
    const px = pkg.x;
    const py = pkg.y + bob;

    // Box body
    ctx.fillStyle = '#d97706';
    ctx.fillRect(px, py, pkg.width, pkg.height);

    // Box top highlight
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(px, py, pkg.width, 6);

    // Packing tape / ribbon
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(px + pkg.width / 2 - 2, py, 4, pkg.height);
    ctx.fillRect(px, py + pkg.height / 2 - 2, pkg.width, 4);
  }
}

export function renderDeliveryZones(
  ctx: CanvasRenderingContext2D,
  zones: DeliveryZone[],
  time: number,
): void {
  for (const z of zones) {
    const pulse = 0.35 + Math.sin(time * 5) * 0.15;

    // Glowing beacon column
    ctx.fillStyle = `rgba(34, 197, 94, ${pulse * 0.35})`;
    ctx.fillRect(z.x + 4, z.y - 24, z.width - 8, z.height + 24);

    // Drop-off pad base
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(z.x, z.y + z.height - 8, z.width, 8);

    // Pad border
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.strokeRect(z.x, z.y, z.width, z.height);

    // Label
    ctx.fillStyle = '#bbf7d0';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText('DROP', z.x + 8, z.y + 6);
  }
}
