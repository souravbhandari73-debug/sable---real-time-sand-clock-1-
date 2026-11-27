class SoundEngine {
  private ctx: AudioContext | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientActive = false;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureAmbientPipeline(ctx: AudioContext) {
    if (this.ambientSource && this.ambientGain && this.ambientFilter) return;

    // Synthesize 3-second seamless granular sand whisper buffer
    const duration = 3.0;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let last = 0;
    for (let i = 0; i < length; i++) {
      // Soft white + subtle fine granular micro-impulses (dry quartz falling)
      const white = Math.random() * 2 - 1;
      const grainSpike = Math.random() < 0.035 ? (Math.random() * 2 - 1) * 1.45 : 0;
      const filtered = (last + 0.35 * white) / 1.35 + grainSpike * 0.45;
      last = filtered * 0.72;
      data[i] = Math.max(-1, Math.min(1, filtered * 0.38));
    }

    // Crossfade start & end 1200 samples for seamless looping
    const fade = Math.min(1200, Math.floor(length * 0.05));
    for (let i = 0; i < fade; i++) {
      const w = i / fade;
      data[i] = data[i] * w + data[length - fade + i] * (1 - w);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 1150;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 3100;
    bandpass.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    source.connect(highpass);
    highpass.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);

    this.ambientSource = source;
    this.ambientFilter = bandpass;
    this.ambientGain = gain;
  }

  /**
   * Dynamically adjusts persistent falling sand ambient noise volume and brightness
   * based on whether sound is enabled, sand is flowing, and normalized flowRate (0..1).
   */
  updateAmbientSandFlow(enabled: boolean, isFlowing: boolean, flowRateNormalized: number) {
    if (!enabled) {
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      this.ambientActive = false;
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;
    this.ensureAmbientPipeline(ctx);

    if (!this.ambientGain || !this.ambientFilter) return;
    this.ambientActive = true;

    const clampedRate = Math.max(0, Math.min(1, flowRateNormalized));
    const targetGain = isFlowing
      ? 0.005 + 0.062 * Math.pow(clampedRate, 1.2)
      : 0;
    const targetFreq = 2400 + clampedRate * 1700;

    const now = ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(targetGain, now, 0.14);
    this.ambientFilter.frequency.setTargetAtTime(targetFreq, now, 0.18);
  }

  stopAmbient() {
    if (this.ambientGain && this.ctx && this.ambientActive) {
      this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      this.ambientActive = false;
    }
  }

  playSandFlip() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.52;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.18;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + duration);
    filter.Q.value = 1.3;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  playCycleChime() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [587.33, 880];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.08 : 0.045, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 1.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 1.2);
    });
  }
}

export const soundEngine = new SoundEngine();
