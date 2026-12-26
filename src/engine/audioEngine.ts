function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PENTATONIC = [0, 3, 5, 7, 10, 12, 15, 17, 19];
const BASS_BARS = [0, 0, -2, 3];

export class ArenaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.72;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.3);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  /**
   * Steady rhythmic tempo clock: "tik · tik · tik · TAK"
   * Gradually builds energy with level and danger proximity.
   */
  public playSteadyTick(
    beatIndex: number,
    dangerRatio: number,
    level: number,
    rootMidi: number
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const beatInBar = beatIndex % 4;
    const isAccent = beatInBar === 0;
    const barIndex = Math.floor(beatIndex / 4) % BASS_BARS.length;

    // 1. Crisp tactile studio woodblock / metronome tick ("tik · tik · tik · TAK")
    const tickOsc = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tickOsc.type = 'triangle';
    const startFreq = isAccent ? 1240 : 880;
    const endFreq = isAccent ? 760 : 580;
    tickOsc.frequency.setValueAtTime(startFreq, now);
    tickOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.036);

    tickGain.gain.setValueAtTime(0.001, now);
    tickGain.gain.linearRampToValueAtTime(isAccent ? 0.24 : 0.16, now + 0.004);
    tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    tickOsc.connect(tickGain);
    tickGain.connect(this.masterGain);
    tickOsc.start(now);
    tickOsc.stop(now + 0.052);

    // Subtle crisp transient click on every tick
    if (this.noiseBuffer) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isAccent ? 3600 : 2800, now);
      bp.Q.value = 3.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(isAccent ? 0.14 : 0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      click.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      click.start(now);
      click.stop(now + 0.02);
    }

    // 2. Heartbeat sub-bass pulse on beats 1 & 3 (builds authentic arcade drive)
    if (beatInBar === 0 || beatInBar === 2) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      const bassFilter = ctx.createBiquadFilter();

      const bassMidi = rootMidi + BASS_BARS[barIndex] + (beatInBar === 2 ? 7 : 0);
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(beatInBar === 0 ? 115 : midiToFreq(bassMidi), now);
      if (beatInBar === 0) {
        bassOsc.frequency.exponentialRampToValueAtTime(44, now + 0.13);
      }

      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(280 + level * 25, now);

      const peak = beatInBar === 0 ? 0.28 : 0.14 + Math.min(0.1, level * 0.018);
      bassGain.gain.setValueAtTime(peak, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.masterGain);
      bassOsc.start(now);
      bassOsc.stop(now + 0.18);
    }

    // 3. Urgent warning high-tick when bricks enter the Danger Zone
    if (dangerRatio > 0.62) {
      const warnOsc = ctx.createOscillator();
      const warnGain = ctx.createGain();
      warnOsc.type = 'sine';
      warnOsc.frequency.setValueAtTime(1760, now + 0.06);
      warnGain.gain.setValueAtTime(0.001, now + 0.06);
      warnGain.gain.linearRampToValueAtTime(0.07 + dangerRatio * 0.05, now + 0.065);
      warnGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      warnOsc.connect(warnGain);
      warnGain.connect(this.masterGain);
      warnOsc.start(now + 0.06);
      warnOsc.stop(now + 0.12);
    }
  }

  /** Subtle heavy masonry drop thud when the brick wall steps downward */
  public playWallStep(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.1);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /**
   * "DAR!" Shockwave explosion + staggered crystalline brick shatter chimes
   */
  public playShockwaveBlast(chainCount: number, rootMidi: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    // 1. Punchy "DAR!" low-end shockwave boom
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(165 + Math.min(40, chainCount * 10), now);
    boomOsc.frequency.exponentialRampToValueAtTime(36, now + 0.22);

    boomGain.gain.setValueAtTime(0.36 + Math.min(0.14, chainCount * 0.04), now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    boomOsc.connect(boomGain);
    boomGain.connect(this.masterGain);
    boomOsc.start(now);
    boomOsc.stop(now + 0.26);

    // 2. Filtered noise shatter crackle
    if (this.noiseBuffer) {
      const burst = ctx.createBufferSource();
      burst.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      filter.Q.value = 1.1;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      burst.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      burst.start(now);
      burst.stop(now + 0.16);
    }

    // 3. Staggered musical shatter pops for each brick caught in the shockwave
    const chimes = Math.min(5, Math.max(1, chainCount));
    for (let i = 0; i < chimes; i++) {
      const start = now + i * 0.045;
      const freq = midiToFreq(rootMidi + 24 + PENTATONIC[i % PENTATONIC.length]);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    }
  }

  public playLevelUp(rootMidi: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    [0, 4, 7, 12].forEach((offset, idx) => {
      const start = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(rootMidi + 12 + offset), start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playWrongFizzle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(102, now + 0.09);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playGameOver(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    [55, 51, 46, 41].forEach((midi, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midi), start);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, start);

      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }
}

export const audioEngine = new ArenaAudioEngine();
