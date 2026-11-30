import React from 'react';
import { GraphicsQuality, PerfMetrics } from '../../types/game';

interface PerfOverlayProps {
  perf: PerfMetrics;
}

const PRESET_SHORT: Record<GraphicsQuality, string> = {
  cinematic_ultra: 'CINE',
  ultra_perf: 'ULTRA120',
  high: 'HIGH',
  medium: 'MED',
  mobile_perf: 'MOBILE',
};

export const PerfOverlay: React.FC<PerfOverlayProps> = ({ perf }) => {
  const fpsColor = perf.avgFps >= 110 ? '#4ade80' : perf.avgFps >= 55 ? '#fde047' : '#f87171';
  const trisK = (perf.triangles / 1000).toFixed(1);

  return (
    <div
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        padding: '4px 9px',
        borderRadius: 10,
        background: 'rgba(10, 24, 42, 0.82)',
        border: '1.5px solid rgba(255, 255, 255, 0.35)',
        color: '#e2e8f0',
        fontFamily: 'monospace',
        fontSize: 10.5,
        fontWeight: 700,
        pointerEvents: 'none',
        maxWidth: '58vw',
      }}
    >
      <span style={{ color: fpsColor }}>
        {perf.avgFps} FPS ({perf.fps})
      </span>
      <span>1%:{perf.fps1Low}</span>
      <span>{perf.frameMs}ms</span>
      <span>DC:{perf.drawCalls}</span>
      <span>{trisK}k△</span>
      <span>
        G/T:{perf.geometries}/{perf.textures}
      </span>
      {perf.memoryMb > 0 && <span>{perf.memoryMb}MB</span>}
      <span style={{ color: '#7dd3fc' }}>{PRESET_SHORT[perf.effectiveQuality] ?? perf.effectiveQuality}</span>
      <span>{perf.rendererBackend}</span>
      {perf.resolutionScale < 0.99 && <span>{Math.round(perf.resolutionScale * 100)}%</span>}
    </div>
  );
};
