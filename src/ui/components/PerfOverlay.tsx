import React from 'react';
import { PerfMetrics } from '../../types/game';

interface PerfOverlayProps {
  perf: PerfMetrics;
}

export const PerfOverlay: React.FC<PerfOverlayProps> = ({ perf }) => {
  const fpsColor = perf.fps >= 90 ? '#4ade80' : perf.fps >= 55 ? '#fde047' : '#f87171';

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 10px',
        borderRadius: 10,
        background: 'rgba(10, 24, 42, 0.78)',
        border: '1.5px solid rgba(255, 255, 255, 0.35)',
        color: '#e2e8f0',
        fontFamily: 'monospace',
        fontSize: 11,
        fontWeight: 700,
        pointerEvents: 'none',
      }}
    >
      <span style={{ color: fpsColor }}>{perf.fps} FPS</span>
      <span>1%: {perf.fps1Low}</span>
      <span>{perf.frameMs}ms</span>
      <span>DC: {perf.drawCalls}</span>
      <span>{perf.effectiveQuality.toUpperCase()}</span>
      {perf.resolutionScale < 0.99 && <span>{Math.round(perf.resolutionScale * 100)}%</span>}
    </div>
  );
};
