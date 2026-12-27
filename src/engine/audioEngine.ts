function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Clean minor pentatonic intervals for crisp shockwave chimes */
const SHATTER_INTERVALS = [0, 3, 7, 10, 12, 15];

export class ArenaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.78;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Gentle transparent safety limiter -> masterGain -> speakers (zero distortion/buzz)
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -6;
      comp.knee.value = 12;
      comp.ratio.value = 3;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;

      comp.connect(master);
      master.connect(ctx.destination);

      const musicBus = ctx.createGain();
      musicBus.gain.value = 0.85;
      musicBus.connect(comp);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.92;
      sfxBus.connect(comp);

      this.masterGain = master;
      this.musicBus = musicBus;
      this.sfxBus = sfxBus;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.25);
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
   * 16th-note Pure Studio Basic Drum Beat with Clean 8-Bar Variations.
   * ZERO melody, ZERO sawtooth/square synth, ZERO distortion, ZERO echo/reverb.
   * Only 3 crystal-clean drum voices: Kick (DUG), Rim-Snare (TAK), and Closed Tick (tik).
   */
  public playGrooveStep(
    stepIndex: number,
    dangerRatio: number,
    stageLevel: number,
    pitchShift: number,
    _rootMidi: number,
    stepDurationSec: number,
    scheduleOffsetSec = 0.012
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;

    const when = ctx.currentTime + Math.max(0.004, scheduleOffsetSec);
    const barIndex = Math.floor(stepIndex / 16) % 8;
    const stepInBar = stepIndex % 16;
    const isBar7Fill = barIndex === 7 && stepInBar >= 12;

    // Gentle drum tuning lift across EASY (1.00) -> NORMAL (~1.06) -> HARDCORE (~1.15)
    const pitchRatio = Math.pow(2, pitchShift / 24);

    // ================= BAR 7 CLEAN 4-STEP TURNAROUND FILL (steps 12..15) =================
    if (isBar7Fill) {
      if (stepInBar === 12) {
        this.triggerCleanSnare(ctx, when, 0.78, pitchRatio);
      } else if (stepInBar === 13 && stageLevel >= 2) {
        this.triggerCleanSnare(ctx, when, 0.44, pitchRatio * 1.03);
      } else if (stepInBar === 14) {
        this.triggerCleanKick(ctx, when, 0.86, pitchRatio);
        this.triggerCleanTick(ctx, when, 0.75, false);
      } else if (stepInBar === 15) {
        this.triggerCleanSnare(ctx, when, 0.96, pitchRatio * 1.08);
      }
      return;
    }

    // ================= 1. CORE CLEAN KICK (DUG) =================
    if (stepInBar % 4 === 0) {
      const accent = stepInBar === 0 ? 1.0 : 0.92;
      this.triggerCleanKick(ctx, when, accent, pitchRatio);
    } else if ((barIndex === 1 || barIndex === 5) && stepInBar === 14) {
      // Variation: bouncy double-kick pickup before next bar
      this.triggerCleanKick(ctx, when, stageLevel >= 2 ? 0.78 : 0.62, pitchRatio);
    } else if (barIndex === 3 && stepInBar === 14) {
      // Mid-phrase turnaround pickup kick
      this.triggerCleanKick(ctx, when, 0.74, pitchRatio);
    }

    // ================= 2. CORE CLEAN RIM-SNARE (TAK) =================
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerCleanSnare(ctx, when, 0.96, pitchRatio);
    } else if (barIndex === 3 && stepInBar === 7 && stageLevel >= 2) {
      // Subtle ghost rim variation on Bar 3
      this.triggerCleanSnare(ctx, when, 0.36, pitchRatio * 1.04);
    } else if (barIndex === 3 && stepInBar === 15) {
      // Crisp turnaround pickup tap into Bar 4
      this.triggerCleanSnare(ctx, when, 0.52, pitchRatio * 1.05);
    }

    // ================= 3. CLEAN SUBTLE TICK (tik) =================
    if (stepInBar % 4 === 2) {
      // Classic clean offbeat tick
      this.triggerCleanTick(ctx, when, 1.0, true);
      if (dangerRatio > 0.72) {
        // Subtle urgent double-tick only when bricks are very close to the desk
        this.triggerCleanTick(ctx, when + stepDurationSec * 0.5, 0.65, false);
      }
    } else if (stageLevel >= 2 && stepInBar % 4 === 0) {
      // Light 8th-note closed tick motion in NORMAL & HARDCORE
      this.triggerCleanTick(ctx, when, 0.55, false);
    } else if (stageLevel >= 3 && stepInBar % 2 === 1) {
      // Crisp 16th-note light motion in HARDCORE
      this.triggerCleanTick(ctx, when, 0.45, false);
    }
  }

  /** Pure sine studio kick — warm, tight, zero distortion or buzz */
  private triggerCleanKick(
    ctx: AudioContext,
    when: number,
    velocity: number,
    pitchRatio: number
  ): void {
    if (!this.musicBus) return;
    const dur = 0.125;

    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(142 * pitchRatio, when);
    body.frequency.exponentialRampToValueAtTime(52 * pitchRatio, when + 0.025);
    body.frequency.exponentialRampToValueAtTime(42 * pitchRatio, when + dur);

    bodyGain.gain.setValueAtTime(0.001, when);
    bodyGain.gain.linearRampToValueAtTime(0.62 * velocity, when + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, when + dur);

    body.connect(bodyGain);
    bodyGain.connect(this.musicBus);
    body.start(when);
    body.stop(when + dur + 0.01);

    // Subtle clean sine beater punch for laptop speaker clarity
    const tap = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(270 * pitchRatio, when);
    tap.frequency.exponentialRampToValueAtTime(88 * pitchRatio, when + 0.014);

    tapGain.gain.setValueAtTime(0.001, when);
    tapGain.gain.linearRampToValueAtTime(0.16 * velocity, when + 0.002);
    tapGain.gain.exponentialRampToValueAtTime(0.001, when + 0.02);

    tap.connect(tapGain);
    tapGain.connect(this.musicBus);
    tap.start(when);
    tap.stop(when + 0.025);
  }

  /** Ultra-clean tight rim-snare — crisp triangle body + silky brushed snap */
  private triggerCleanSnare(
    ctx: AudioContext,
    when: number,
    velocity: number,
    pitchRatio: number
  ): void {
    if (!this.musicBus) return;

    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(310 * pitchRatio, when);
    body.frequency.exponentialRampToValueAtTime(152 * pitchRatio, when + 0.02);

    bodyGain.gain.setValueAtTime(0.001, when);
    bodyGain.gain.linearRampToValueAtTime(0.25 * velocity, when + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, when + 0.042);

    body.connect(bodyGain);
    bodyGain.connect(this.musicBus);
    body.start(when);
    body.stop(when + 0.048);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1800, when);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(6200, when);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.17 * velocity, when + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.044);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.musicBus);
      src.start(when);
      src.stop(when + 0.05);
    }
  }

  /** Feather-light silky closed hi-hat tick — zero static hiss */
  private triggerCleanTick(
    ctx: AudioContext,
    when: number,
    velocity: number,
    isAccent: boolean
  ): void {
    if (!this.musicBus || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6800, when);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(11200, when);

    const dur = isAccent ? 0.034 : 0.022;
    const peak = (isAccent ? 0.11 : 0.06) * velocity;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    src.start(when);
    src.stop(when + dur + 0.008);
  }

  /** Soft clean lock thud when brick wall steps downward */
  public playWallStep(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.055);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Clean "DAR!" Shockwave impact + gentle 75ms duck + crisp triangle shatter pops */
  public playShockwaveBlast(chainCount: number, rootMidi: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.musicBus) return;

    const now = ctx.currentTime;

    // Gentle 75ms music duck so impact sits cleanly over the drum beat
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(0.85, now);
    this.musicBus.gain.linearRampToValueAtTime(0.66, now + 0.008);
    this.musicBus.gain.exponentialRampToValueAtTime(0.85, now + 0.075);

    // 1. Clean sine punch
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(175 + Math.min(40, chainCount * 10), now);
    boomOsc.frequency.exponentialRampToValueAtTime(48, now + 0.14);

    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.3 + Math.min(0.1, chainCount * 0.03), now + 0.003);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    boomOsc.connect(boomGain);
    boomGain.connect(this.sfxBus);
    boomOsc.start(now);
    boomOsc.stop(now + 0.17);

    // 2. Brief crisp air pop
    if (this.noiseBuffer) {
      const burst = ctx.createBufferSource();
      burst.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.075);
      filter.Q.value = 1.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      burst.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBus);
      burst.start(now);
      burst.stop(now + 0.09);
    }

    // 3. Clean staggered triangle shatter chimes
    const chimes = Math.min(5, Math.max(1, chainCount));
    for (let i = 0; i < chimes; i++) {
      const start = now + i * 0.036;
      const freq = midiToFreq(rootMidi + 24 + SHATTER_INTERVALS[i % SHATTER_INTERVALS.length]);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(start);
      osc.stop(start + 0.15);
    }
  }

  /** Clean ascending triangle chord when advancing to NORMAL or HARDCORE */
  public playStageUp(stageLevel: number, rootMidi: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    const lift = stageLevel >= 3 ? 5 : 2;
    const chord = [0, 3, 7, 12];

    chord.forEach((offset, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(rootMidi + 12 + lift + offset), start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /** Soft clean muted low thud on wrong key press */
  public playWrongFizzle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.075);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Clean descending minor triangle notes on game over */
  public playGameOver(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    [55, 51, 48, 43].forEach((midi, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midi), start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }
}

export const audioEngine = new ArenaAudioEngine();
