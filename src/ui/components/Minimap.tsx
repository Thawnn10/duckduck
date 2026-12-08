import React, { useEffect, useRef } from 'react';
import { HUDState } from '../../types/game';
import { LAKE_PLAY_RADIUS } from '../../game/LakeEnvironment';

interface MinimapProps {
  hud: HUDState;
  size?: number;
  remotePlayers?: Array<{ x: number; z: number; displayName: string }>;
}

export const Minimap: React.FC<MinimapProps> = ({ hud, size = 108, remotePlayers = [] }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 4;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    grad.addColorStop(0, 'rgba(36, 108, 138, 0.8)');
    grad.addColorStop(1, 'rgba(15, 52, 78, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    const mapScale = (r - 4) / LAKE_PLAY_RADIUS;

    // Waterway gates (north forward gate + south return gate)
    for (const g of hud.minimapGates) {
      const gx = cx + g.x * mapScale;
      const gy = cy + g.z * mapScale;
      ctx.fillStyle = g.isReturn ? '#38bdf8' : g.unlocked ? '#4ade80' : '#ef4444';
      ctx.fillRect(gx - 6, gy - 2.5, 12, 5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx - 6, gy - 2.5, 12, 5);
    }

    // 3D Shop & NPC locations
    for (const sh of hud.minimapShops) {
      const sx = cx + sh.x * mapScale;
      const sy = cy + sh.z * mapScale;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fillStyle =
        sh.id === 'boat_builder' ? '#60a5fa' : sh.id === 'net_maker' ? '#2dd4bf' : '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Quest exploration checkpoints
    for (const cp of hud.minimapCheckpoints) {
      const qx = cx + cp.x * mapScale;
      const qy = cy + cp.z * mapScale;
      ctx.beginPath();
      ctx.arc(qx, qy, 4.2, 0, Math.PI * 2);
      if (cp.visited) {
        ctx.fillStyle = '#4ade80';
        ctx.fill();
      } else {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Dock pier marker
    const dx = cx + hud.dockX * mapScale;
    const dy = cy + hud.dockZ * mapScale;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(dx - 5, dy - 3, 10, 6);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(dx - 5, dy - 3, 10, 6);

    // Dock Delivery active buoy waypoint
    const deliv = hud.mission.activeDeliveryZone;
    if (deliv) {
      const bx = cx + deliv.x * mapScale;
      const by = cy + deliv.z * mapScale;
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Swimming duck blips (4-point sparkles)
    for (const d of hud.minimapDucks) {
      const mx = cx + d.x * mapScale;
      const my = cy + d.z * mapScale;
      ctx.fillStyle = d.rare ? '#fff066' : '#facc15';
      const s = d.rare ? 4.0 : 2.5;
      ctx.beginPath();
      ctx.moveTo(mx, my - s);
      ctx.lineTo(mx + s * 0.45, my - s * 0.45);
      ctx.lineTo(mx + s, my);
      ctx.lineTo(mx + s * 0.45, my + s * 0.45);
      ctx.lineTo(mx, my + s);
      ctx.lineTo(mx - s * 0.45, my + s * 0.45);
      ctx.lineTo(mx - s, my);
      ctx.lineTo(mx - s * 0.45, my - s * 0.45);
      ctx.closePath();
      ctx.fill();
    }

    // Remote multiplayer opponent dots
    for (const rp of remotePlayers) {
      const rx = cx + rp.x * mapScale;
      const ry = cy + rp.z * mapScale;
      ctx.beginPath();
      ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fb7185';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Player boat triangle
    const px = cx + hud.playerX * mapScale;
    const py = cy + hud.playerZ * mapScale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0e3c62';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud, size, remotePlayers]);

  return (
    <div
      style={{
        width: size + 4,
        height: size + 4,
        borderRadius: '50%',
        border: '3px solid rgba(255, 255, 255, 0.88)',
        boxShadow: '0 6px 18px rgba(8, 30, 54, 0.42), inset 0 2px 6px rgba(255,255,255,0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        background: 'rgba(15, 52, 78, 0.4)',
      }}
    >
      <canvas ref={canvasRef} width={size} height={size} style={{ display: 'block' }} />
    </div>
  );
};
