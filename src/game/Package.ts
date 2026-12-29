export interface DeliveryPackage {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  collected: boolean;
  pickupCooldown?: number;
}

export function createPackages(): DeliveryPackage[] {
  return [
    { id: 1, x: 140, y: 348, width: 22, height: 22, collected: false },
    { id: 2, x: 350, y: 308, width: 22, height: 22, collected: false },
    { id: 3, x: 590, y: 368, width: 22, height: 22, collected: false },
    { id: 4, x: 840, y: 278, width: 22, height: 22, collected: false },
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
