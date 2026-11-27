import React, { useEffect, useRef, useState } from 'react';

export interface BackgroundMusicProps {
  readonly url: string;
  readonly isPlaying: boolean;
  readonly isMuted?: boolean;
  readonly volume?: number;
}

export interface AudioBoundaries {
  readonly startSample: number;
  readonly endSample: number;
}

export interface SeamlessLoopResult {
  readonly buffer: AudioBuffer;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
}

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const DEFAULT_VOLUME = 0.25;
const SILENCE_THRESHOLD_AMPLITUDE = 0.003;
const SAFETY_MARGIN_SEC = 0.002;
const DECLICK_RAMP_SEC = 0.025;
const VOLUME_TIME_CONSTANT_SEC = 0.015;
const DEFAULT_CROSSFADE_SEC = 0.6;
const MAX_END_SCAN_SEC = 8.0;
const MIN_SAMPLES = 128;

export function scanAudioBoundaries(buffer: AudioBuffer): AudioBoundaries {
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const totalSamples = buffer.length;
  if (totalSamples === 0) {
    return { startSample: 0, endSample: 0 };
  }

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let startIndex = 0;
  const maxStartScan = Math.min(totalSamples, sampleRate);
  for (let i = 0; i < maxStartScan; i++) {
    let peak = 0;
    for (let c = 0; c < numChannels; c++) {
      const amp = Math.abs(channels[c][i]);
      if (amp > peak) peak = amp;
    }
    if (peak > SILENCE_THRESHOLD_AMPLITUDE) {
      const marginSamples = Math.floor(sampleRate * SAFETY_MARGIN_SEC);
      let targetIndex = Math.max(0, i - marginSamples);
      while (targetIndex > 0 && targetIndex > i - marginSamples - 256) {
        if (channels[0][targetIndex] >= 0 && channels[0][targetIndex - 1] < 0) {
          break;
        }
        targetIndex--;
      }
      startIndex = targetIndex;
      break;
    }
  }

  let endIndex = totalSamples;
  const maxEndScanSamples = Math.min(
    Math.floor(totalSamples * 0.5),
    Math.floor(sampleRate * MAX_END_SCAN_SEC),
  );
  const minEndScan = Math.max(0, totalSamples - maxEndScanSamples);
  for (let i = totalSamples - 1; i >= minEndScan; i--) {
    let peak = 0;
    for (let c = 0; c < numChannels; c++) {
      const amp = Math.abs(channels[c][i]);
      if (amp > peak) peak = amp;
    }
    if (peak > SILENCE_THRESHOLD_AMPLITUDE) {
      const marginSamples = Math.floor(sampleRate * SAFETY_MARGIN_SEC);
      let targetIndex = Math.min(totalSamples, i + 1 + marginSamples);
      while (targetIndex < totalSamples && targetIndex < i + marginSamples + 256) {
        if (channels[0][targetIndex] >= 0 && channels[0][targetIndex - 1] < 0) {
          break;
        }
        targetIndex++;
      }
      endIndex = targetIndex;
      break;
    }
  }

  return {
    startSample: startIndex,
    endSample: Math.max(startIndex + MIN_SAMPLES, endIndex),
  };
}

export function createSeamlessLoopBuffer(
  ctx: BaseAudioContext,
  rawBuffer: AudioBuffer,
  boundaries: AudioBoundaries,
  crossfadeDurationSec = DEFAULT_CROSSFADE_SEC,
): SeamlessLoopResult {
  const sampleRate = rawBuffer.sampleRate;
  const numChannels = rawBuffer.numberOfChannels;
  const startSample = Math.max(0, boundaries.startSample);
  const endSample = Math.min(rawBuffer.length, boundaries.endSample);
  const trimmedLength = endSample - startSample;

  if (trimmedLength <= 0) {
    return { buffer: rawBuffer, loopStartSec: 0, loopEndSec: rawBuffer.duration };
  }

  const maxCrossfade = Math.floor(trimmedLength * 0.25);
  const targetCrossfade = Math.floor(crossfadeDurationSec * sampleRate);
  const crossfadeSamples = Math.min(targetCrossfade, maxCrossfade);

  if (crossfadeSamples < MIN_SAMPLES) {
    const sliced = ctx.createBuffer(numChannels, trimmedLength, sampleRate);
    for (let c = 0; c < numChannels; c++) {
      sliced.getChannelData(c).set(rawBuffer.getChannelData(c).subarray(startSample, endSample));
    }
    return { buffer: sliced, loopStartSec: 0, loopEndSec: sliced.duration };
  }

  const loopedBuffer = ctx.createBuffer(numChannels, trimmedLength, sampleRate);
  const halfPi = Math.PI / 2;
  const fadeInWeights = new Float32Array(crossfadeSamples);
  const fadeOutWeights = new Float32Array(crossfadeSamples);
  for (let i = 0; i < crossfadeSamples; i++) {
    const progress = i / crossfadeSamples;
    fadeInWeights[i] = Math.sin(progress * halfPi);
    fadeOutWeights[i] = Math.cos(progress * halfPi);
  }

  const bodyLength = trimmedLength - crossfadeSamples;
  const tailStart = endSample - crossfadeSamples;

  for (let c = 0; c < numChannels; c++) {
    const src = rawBuffer.getChannelData(c);
    const dst = loopedBuffer.getChannelData(c);
    dst.set(src.subarray(startSample, startSample + bodyLength), 0);
    for (let i = 0; i < crossfadeSamples; i++) {
      const mixed = src[startSample + i] * fadeInWeights[i] + src[tailStart + i] * fadeOutWeights[i];
      dst[bodyLength + i] = Math.max(-1, Math.min(1, mixed));
    }
  }

  return {
    buffer: loopedBuffer,
    loopStartSec: crossfadeSamples / sampleRate,
    loopEndSec: loopedBuffer.duration,
  };
}

/**
 * Sample-accurate Web Audio MP3 loop player ported from D:\code\project-files\utils\BackgroundMusic.tsx.
 */
export function BackgroundMusic({
  url,
  isPlaying,
  isMuted = false,
  volume = DEFAULT_VOLUME,
}: BackgroundMusicProps): React.ReactElement | null {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const trackGainRef = useRef<GainNode | null>(null);
  const loopResultRef = useRef<SeamlessLoopResult | null>(null);
  const unlockCleanupRef = useRef<(() => void) | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);

  const isPlayingRef = useRef(isPlaying);
  const [useFallback, setUseFallback] = useState(false);
  const useFallbackRef = useRef(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const getOrCreateContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      return audioCtxRef.current;
    }

    const AudioContextClass =
      window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!AudioContextClass) {
      setUseFallback(true);
      useFallbackRef.current = true;
      return null;
    }

    try {
      const ctx = new AudioContextClass();
      const masterGain = ctx.createGain();
      const targetGain = isMuted ? 0 : Math.max(0, Math.min(1, volume));
      masterGain.gain.setValueAtTime(targetGain, ctx.currentTime);
      masterGain.connect(ctx.destination);

      audioCtxRef.current = ctx;
      masterGainRef.current = masterGain;

      const cleanupUnlock = () => {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('click', unlock);
      };

      const unlock = () => {
        if (ctx.state === 'suspended') {
          void ctx
            .resume()
            .then(() => {
              try {
                const buf = ctx.createBuffer(1, 1, 22050);
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(ctx.destination);
                src.start(0);
              } catch {
                // ignore
              }
            })
            .catch(() => {});
        }
        if (ctx.state === 'running') {
          cleanupUnlock();
        }
      };

      unlockCleanupRef.current = cleanupUnlock;
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
      window.addEventListener('click', unlock, { passive: true });

      return ctx;
    } catch {
      setUseFallback(true);
      useFallbackRef.current = true;
      return null;
    }
  };

  const stopWebAudioSource = (): void => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (trackGainRef.current) {
      try {
        trackGainRef.current.disconnect();
      } catch {
        // ignore
      }
      trackGainRef.current = null;
    }
  };

  const startWebAudioLoop = (): void => {
    if (useFallbackRef.current) return;
    const ctx = getOrCreateContext();
    const loopResult = loopResultRef.current;
    const masterGain = masterGainRef.current;
    if (!ctx || !loopResult || !masterGain) return;

    stopWebAudioSource();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const source = ctx.createBufferSource();
    source.buffer = loopResult.buffer;
    source.loop = true;
    source.loopStart = loopResult.loopStartSec;
    source.loopEnd = loopResult.loopEndSec;

    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0, ctx.currentTime);
    trackGain.gain.linearRampToValueAtTime(1, ctx.currentTime + DECLICK_RAMP_SEC);

    source.connect(trackGain);
    trackGain.connect(masterGain);

    source.onended = () => {
      try {
        source.disconnect();
        trackGain.disconnect();
      } catch {
        // ignore
      }
    };

    source.start(0);
    sourceNodeRef.current = source;
    trackGainRef.current = trackGain;
  };

  useEffect(() => {
    setUseFallback(false);
    useFallbackRef.current = false;
    stopWebAudioSource();
    loopResultRef.current = null;

    if (!url) return;

    let isCancelled = false;
    const abortController = new AbortController();

    fetch(url, { signal: abortController.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arrayBuffer) => {
        const ctx = getOrCreateContext();
        if (!ctx) throw new Error('AudioContext unavailable');
        return ctx.decodeAudioData(arrayBuffer);
      })
      .then((decodedBuffer) => {
        if (isCancelled || abortController.signal.aborted) return;
        const ctx = getOrCreateContext();
        if (!ctx) return;
        const boundaries = scanAudioBoundaries(decodedBuffer);
        loopResultRef.current = createSeamlessLoopBuffer(
          ctx,
          decodedBuffer,
          boundaries,
          DEFAULT_CROSSFADE_SEC,
        );
        if (isPlayingRef.current) {
          startWebAudioLoop();
        }
      })
      .catch(() => {
        if (isCancelled || abortController.signal.aborted) return;
        setUseFallback(true);
        useFallbackRef.current = true;
      });

    return () => {
      isCancelled = true;
      abortController.abort();
      stopWebAudioSource();
      loopResultRef.current = null;
    };
  }, [url]);

  useEffect(() => {
    if (useFallback) {
      const audio = fallbackAudioRef.current;
      if (!audio) return;
      if (isPlaying) {
        void audio.play().catch(() => {});
      } else {
        audio.pause();
      }
      return;
    }

    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (isPlaying) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      if (!sourceNodeRef.current && loopResultRef.current) startWebAudioLoop();
    } else if (ctx.state === 'running') {
      void ctx.suspend().catch(() => {});
    }
  }, [isPlaying, useFallback]);

  useEffect(() => {
    const handleVisibility = () => {
      const ctx = audioCtxRef.current;
      if (!ctx || useFallback) return;
      if (document.hidden) {
        if (ctx.state === 'running') void ctx.suspend().catch(() => {});
      } else if (isPlayingRef.current && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [useFallback]);

  useEffect(() => {
    const targetGain = isMuted ? 0 : Math.max(0, Math.min(1, volume));
    if (useFallback) {
      if (fallbackAudioRef.current) {
        fallbackAudioRef.current.muted = isMuted;
        fallbackAudioRef.current.volume = targetGain;
      }
      return;
    }

    const ctx = audioCtxRef.current;
    const masterGain = masterGainRef.current;
    if (ctx && masterGain && ctx.state !== 'closed') {
      masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, VOLUME_TIME_CONSTANT_SEC);
    }
  }, [isMuted, volume, useFallback]);

  useEffect(() => {
    return () => {
      stopWebAudioSource();
      if (unlockCleanupRef.current) {
        unlockCleanupRef.current();
        unlockCleanupRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        masterGainRef.current = null;
      }
      loopResultRef.current = null;
    };
  }, []);

  if (useFallback && url) {
    return <audio ref={fallbackAudioRef} src={url} loop autoPlay={isPlaying} style={{ display: 'none' }} />;
  }
  return null;
}

export default BackgroundMusic;
