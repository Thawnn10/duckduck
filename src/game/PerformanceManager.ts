import * as THREE from 'three';
import { GraphicsQuality, PerfMetrics, TargetFPS } from '../types/game';

export class PerformanceManager {
  private readonly sampleCount = 60;
  private frameTimes = new Float32Array(this.sampleCount);
  private sortedScratch = new Float32Array(this.sampleCount);
  private sampleIdx = 0;
  private filled = 0;
  private lastTickTime = performance.now();
  private lastRenderSlot = performance.now();
  private slowDuration = 0;
  private fastDuration = 0;

  public physicsMs = 0;
  public renderMs = 0;

  public shouldRenderFrame(now: number, targetFps: TargetFPS): boolean {
    if (targetFps === 0) return true; // Unlimited
    const minInterval = 1000 / targetFps;
    // Allow 1.5ms jitter tolerance so vsync 60/120Hz never misses a beat
    if (now - this.lastRenderSlot + 1.5 < minInterval) {
      return false;
    }
    this.lastRenderSlot = now;
    return true;
  }

  public recordFrame(
    now: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    particleCount: number,
    effectiveQuality: GraphicsQuality,
    resolutionScale: number,
  ): { metrics: PerfMetrics; downgradeHint: boolean; upgradeHint: boolean } {
    const dtMs = Math.max(1, Math.min(200, now - this.lastTickTime));
    this.lastTickTime = now;

    this.frameTimes[this.sampleIdx] = dtMs;
    this.sampleIdx = (this.sampleIdx + 1) % this.sampleCount;
    if (this.filled < this.sampleCount) this.filled++;

    let sum = 0;
    for (let i = 0; i < this.filled; i++) {
      sum += this.frameTimes[i];
      this.sortedScratch[i] = this.frameTimes[i];
    }
    const avgMs = sum / Math.max(1, this.filled);
    const fps = Math.round(1000 / avgMs);

    // 1% low FPS (95th percentile frame time to filter one-off OS spikes)
    const slice = this.sortedScratch.subarray(0, this.filled);
    slice.sort();
    const p95Ms = slice[Math.min(this.filled - 1, Math.floor(this.filled * 0.95))] || avgMs;
    const fps1Low = Math.round(1000 / Math.max(1, p95Ms));

    const dtSec = dtMs / 1000;
    if (avgMs > 22) {
      this.slowDuration += dtSec;
      this.fastDuration = 0;
    } else if (avgMs < 9.5) {
      this.fastDuration += dtSec;
      this.slowDuration = 0;
    } else {
      this.slowDuration = Math.max(0, this.slowDuration - dtSec * 0.5);
    }

    const downgradeHint = this.slowDuration >= 2.8;
    const upgradeHint = this.fastDuration >= 6.0;
    if (downgradeHint) this.slowDuration = 0;
    if (upgradeHint) this.fastDuration = 0;

    const perfWithMem = performance as unknown as {
      memory?: { usedJSHeapSize: number };
    };
    const memoryMb = perfWithMem.memory
      ? Math.round(perfWithMem.memory.usedJSHeapSize / (1024 * 1024))
      : 0;

    const info = renderer.info;
    return {
      metrics: {
        fps,
        fps1Low,
        frameMs: Number(avgMs.toFixed(2)),
        physicsMs: Number(this.physicsMs.toFixed(2)),
        renderMs: Number(this.renderMs.toFixed(2)),
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        activeObjects: scene.children.length,
        particleCount,
        textures: info.memory.textures,
        memoryMb,
        effectiveQuality,
        resolutionScale: Number(resolutionScale.toFixed(2)),
      },
      downgradeHint,
      upgradeHint,
    };
  }
}
