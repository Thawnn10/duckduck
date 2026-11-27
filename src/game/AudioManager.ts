export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private sfxVolume = 0.75;
  private rainLevel = 0;
  private lastPaddleTime = 0;
  private lastWarnTime = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.58;
      this.sfxGain.connect(this.ctx.destination);

      this.initRainAmbience();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private initRainAmbience(): void {
    if (!this.ctx || !this.sfxGain || this.rainSource) return;
    const sampleCount = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink-ish rain hiss
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.04;
      b1 = 0.85 * b1 + white * 0.15;
      data[i] = (b0 + b1) * 0.45;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.6;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(0);

    this.rainSource = src;
    this.rainGain = gain;
  }

  public setVolumes(_music: number, sfx: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.58, this.ctx.currentTime, 0.05);
    }
  }

  public setRainAmbience(intensity: number): void {
    this.rainLevel = Math.max(0, Math.min(1, intensity));
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(this.rainLevel * 0.24, this.ctx.currentTime, 0.2);
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    dest: AudioNode,
    startTime: number,
    endFreq?: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(volume, startTime + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playFilteredNoise(duration: number, freq: number, volume: number): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playUiClick(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(720, 'sine', 0.065, 0.2, this.sfxGain, this.ctx.currentTime, 980);
  }

  public playNetWhoosh(): void {
    this.unlock();
    this.playFilteredNoise(0.16, 950, 0.22);
  }

  public playWaterSplash(scale = 1): void {
    this.playFilteredNoise(0.24 * scale, 640, 0.25 * scale);
  }

  public playPaddleRipple(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.lastPaddleTime < 480) return;
    this.lastPaddleTime = now;
    this.playFilteredNoise(0.14, 420, 0.07);
  }

  public playDuckQuack(pitch = 1): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    this.playTone(430 * pitch, 'sawtooth', 0.11, 0.12, this.sfxGain, now, 310 * pitch);
    this.playTone(460 * pitch, 'sawtooth', 0.09, 0.1, this.sfxGain, now + 0.12, 330 * pitch);
  }

  public playCatchSuccess(combo = 1): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const lift = Math.min(1.4, 1 + (combo - 1) * 0.06);
    this.playTone(523.25 * lift, 'triangle', 0.14, 0.28, this.sfxGain, now);
    this.playTone(659.25 * lift, 'triangle', 0.18, 0.28, this.sfxGain, now + 0.07);
    this.playTone(783.99 * lift, 'sine', 0.22, 0.25, this.sfxGain, now + 0.14);
  }

  public playRareCatch(): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.24, 0.3, this.sfxGain!, now + i * 0.07);
    });
  }

  public playOverloadWarning(): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const nowMs = performance.now();
    if (nowMs - this.lastWarnTime < 1400) return;
    this.lastWarnTime = nowMs;
    const now = this.ctx.currentTime;
    this.playTone(390, 'square', 0.09, 0.1, this.sfxGain, now, 310);
    this.playTone(390, 'square', 0.09, 0.1, this.sfxGain, now + 0.14, 310);
  }

  public playDuckDrop(): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    this.playTone(460, 'sine', 0.22, 0.26, this.sfxGain, now, 180);
    this.playWaterSplash(0.8);
  }

  public playDockComplete(): void {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.26, 0.28, this.sfxGain!, now + i * 0.08);
    });
  }

  public playThunderRumble(): void {
    this.playFilteredNoise(0.9, 140, 0.16);
  }

  public dispose(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // ignore
      }
      this.rainSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
