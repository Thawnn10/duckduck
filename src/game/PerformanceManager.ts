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
  private cooldownTimer = 0;

  public physicsMs = 0;
  public renderMs = 0;

  public shouldRenderFrame(now: number, targetFps: TargetFPS): boolean {
    if (targetFps === 0) return true;
    const minInterval = 1000 / targetFps;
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
    targetFps: TargetFPS = 0,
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
    const instantFps = Math.round(1000 / dtMs);
    const avgFps = Math.round(1000 / avgMs);

    const slice = this.sortedScratch.subarray(0, this.filled);
    slice.sort();
    const p95Ms = slice[Math.min(this.filled - 1, Math.floor(this.filled * 0.95))] || avgMs;
    const fps1Low = Math.round(1000 / Math.max(1, p95Ms));

    const dtSec = dtMs / 1000;
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dtSec);
    }

    // Hysteresis thresholds keyed to desired target FPS budget
    const budgetMs = targetFps === 120 || targetFps === 0 ? 11.5 : 1000 / Math.max(30, targetFps);
    const slowThresh = Math.max(20, budgetMs * 1.45);
    const fastThresh = Math.min(10.5, budgetMs * 0.82);

    if (this.cooldownTimer <= 0) {
      if (avgMs > slowThresh) {
        this.slowDuration += dtSec;
        this.fastDuration = 0;
      } else if (avgMs < fastThresh) {
        this.fastDuration += dtSec;
        this.slowDuration = 0;
      } else {
        this.slowDuration = Math.max(0, this.slowDuration - dtSec * 0.6);
        this.fastDuration = Math.max(0, this.fastDuration - dtSec * 0.4);
      }
    }

    const downgradeHint = this.cooldownTimer <= 0 && this.slowDuration >= 3.0;
    const upgradeHint = this.cooldownTimer <= 0 && this.fastDuration >= 6.5;
    if (downgradeHint || upgradeHint) {
      this.slowDuration = 0;
      this.fastDuration = 0;
      this.cooldownTimer = 4.0;
    }

    const perfWithMem = performance as unknown as {
      memory?: { usedJSHeapSize: number };
    };
    const memoryMb = perfWithMem.memory
      ? Math.round(perfWithMem.memory.usedJSHeapSize / (1024 * 1024))
      : 0;

    const info = renderer.info;
    return {
      metrics: {
        fps: instantFps,
        avgFps,
        fps1Low,
        frameMs: Number(avgMs.toFixed(2)),
        physicsMs: Number(this.physicsMs.toFixed(2)),
        renderMs: Number(this.renderMs.toFixed(2)),
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        activeObjects: scene.children.length,
        particleCount,
        textures: info.memory.textures,
        memoryMb,
        effectiveQuality,
        resolutionScale: Number(resolutionScale.toFixed(2)),
        rendererBackend: renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1',
      },
      downgradeHint,
      upgradeHint,
    };
  }
}
