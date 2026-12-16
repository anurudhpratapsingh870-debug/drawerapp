/**
 * Procedural Web Audio API Haptics and Generative Lo-Fi Focus Soundscape Engine.
 * 100% synthesized in the browser without external .mp3/.wav files or network requests.
 * Works seamlessly offline with zero broken asset risks.
 */

export type CanvasSoundEffect = 'thud' | 'snap' | 'crumple' | 'bell' | 'clap' | 'pop';

class CanvasAudioEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private lofiPlaying = false;
  private lofiIntervalId: any = null;
  private lofiGainNode: GainNode | null = null;
  private masterVolume = 0.5;

  constructor() {
    if (typeof window !== 'undefined') {
      const storedMute = localStorage.getItem('velum_audio_muted');
      if (storedMute === 'true') {
        this.soundEnabled = false;
      }
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return !this.soundEnabled;
  }

  public toggleMute(): boolean {
    this.soundEnabled = !this.soundEnabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('velum_audio_muted', (!this.soundEnabled).toString());
    }
    if (!this.soundEnabled && this.lofiPlaying) {
      this.stopLoFi();
    }
    return this.soundEnabled;
  }

  public setMuted(muted: boolean): void {
    this.soundEnabled = !muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('velum_audio_muted', muted.toString());
    }
    if (!this.soundEnabled && this.lofiPlaying) {
      this.stopLoFi();
    }
  }

  /**
   * Synthesizes mechanical tactile sound effects on demand.
   */
  public play(effect: CanvasSoundEffect, volumeMultiplier = 1.0): void {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const gain = ctx.createGain();
    const finalVolume = this.masterVolume * volumeMultiplier;
    gain.connect(ctx.destination);

    switch (effect) {
      case 'thud': {
        // Soft wooden acoustic drop (sticky note placement)
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(120, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.12);

        gain.gain.setValueAtTime(finalVolume * 0.45, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.12);
        break;
      }

      case 'snap': {
        // High crisp tactile snap (grid alignment & duplicate)
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(680, t);
        osc.frequency.exponentialRampToValueAtTime(140, t + 0.06);

        gain.gain.setValueAtTime(finalVolume * 0.35, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.06);
        break;
      }

      case 'pop': {
        // Cheerful bubble pop (dot-voting and reaction burst)
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, t);
        osc.frequency.exponentialRampToValueAtTime(780, t + 0.07);

        gain.gain.setValueAtTime(finalVolume * 0.4, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.08);
        break;
      }

      case 'clap': {
        // High Five acoustic clap transient with filtered burst
        const bufferSize = ctx.sampleRate * 0.09;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.02));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1100, t);
        filter.Q.setValueAtTime(2.5, t);

        gain.gain.setValueAtTime(finalVolume * 0.5, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

        noise.connect(filter);
        filter.connect(gain);
        noise.start(t);
        noise.stop(t + 0.09);
        break;
      }

      case 'crumple': {
        // Soft textured crumple (delete card / trash action)
        const bufferSize = ctx.sampleRate * 0.14;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(650, t);
        filter.frequency.exponentialRampToValueAtTime(200, t + 0.14);

        gain.gain.setValueAtTime(finalVolume * 0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

        noise.connect(filter);
        filter.connect(gain);
        noise.start(t);
        noise.stop(t + 0.14);
        break;
      }

      case 'bell': {
        // Dual-tone harmonic chime (timer expiration / podium reveal)
        [523.25, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);

          const subGain = ctx.createGain();
          subGain.gain.setValueAtTime((finalVolume * 0.3) / (idx + 1), t);
          subGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);

          osc.connect(subGain);
          subGain.connect(gain);
          osc.start(t);
          osc.stop(t + 1.2);
        });
        break;
      }
    }
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.lofiGainNode && this.ctx) {
      this.lofiGainNode.gain.setValueAtTime(this.masterVolume * 0.28, this.ctx.currentTime);
    }
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  private currentFocusMode: 'lofi' | 'rain' | 'chimes' | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;

  public getFocusSoundMode(): 'lofi' | 'rain' | 'chimes' | null {
    return this.currentFocusMode;
  }

  /**
   * Starts a procedural focus soundscape: 'lofi' (smooth chords), 'rain' (soft pink noise), or 'chimes' (ambient bells)
   */
  public startFocusSound(mode: 'lofi' | 'rain' | 'chimes'): void {
    if (this.currentFocusMode === mode && this.lofiPlaying) return;
    this.stopFocusSound();

    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    this.currentFocusMode = mode;
    this.lofiPlaying = true;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(this.masterVolume * 0.28, ctx.currentTime + 1.2);
    masterGain.connect(ctx.destination);
    this.lofiGainNode = masterGain;

    if (mode === 'lofi') {
      const chordVoicings = [
        [155.56, 185.0, 233.08, 277.18], // Ebm7
        [185.0, 233.08, 277.18, 349.23], // Gbmaj7
        [138.59, 185.0, 207.65, 277.18], // Dbadd9
        [164.81, 207.65, 246.94, 329.63], // Emaj7
      ];
      let chordIdx = 0;
      const playNextChord = () => {
        if (!this.lofiPlaying || !ctx) return;
        const t = ctx.currentTime;
        const notes = chordVoicings[chordIdx % chordVoicings.length];
        chordIdx++;

        notes.forEach((freq) => {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(520, t);

          const noteGain = ctx.createGain();
          noteGain.gain.setValueAtTime(0.001, t);
          noteGain.gain.linearRampToValueAtTime(0.12, t + 0.6);
          noteGain.gain.exponentialRampToValueAtTime(0.001, t + 4.8);

          osc.connect(filter);
          filter.connect(noteGain);
          noteGain.connect(this.lofiGainNode!);

          osc.start(t);
          osc.stop(t + 5.0);
        });
      };
      playNextChord();
      this.lofiIntervalId = setInterval(playNextChord, 4600);
    } else if (mode === 'rain') {
      // Procedural soft pink-noise rain loop
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        data[i] = (b0 + b1 + b2) * 0.12;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, ctx.currentTime);

      noise.connect(filter);
      filter.connect(masterGain);
      noise.start();
      this.noiseSource = noise;
    } else if (mode === 'chimes') {
      // Procedural harmonic wind-chimes
      const chimeFreqs = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const playChime = () => {
        if (!this.lofiPlaying || !ctx) return;
        const t = ctx.currentTime;
        const freq = chimeFreqs[Math.floor(Math.random() * chimeFreqs.length)];

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.08, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);

        osc.connect(gain);
        gain.connect(this.lofiGainNode!);

        osc.start(t);
        osc.stop(t + 3.2);
      };
      playChime();
      this.lofiIntervalId = setInterval(playChime, 2200);
    }
  }

  public stopFocusSound(): void {
    this.lofiPlaying = false;
    this.currentFocusMode = null;
    if (this.lofiIntervalId) {
      clearInterval(this.lofiIntervalId);
      this.lofiIntervalId = null;
    }
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // ignore
      }
      this.noiseSource = null;
    }
    if (this.lofiGainNode && this.ctx) {
      const t = this.ctx.currentTime;
      this.lofiGainNode.gain.linearRampToValueAtTime(0.0001, t + 0.8);
      setTimeout(() => {
        try {
          this.lofiGainNode?.disconnect();
          this.lofiGainNode = null;
        } catch {
          // ignore
        }
      }, 900);
    }
  }

  public startLoFi(): void {
    this.startFocusSound('lofi');
  }

  public stopLoFi(): void {
    this.stopFocusSound();
  }

  public isLoFiPlaying(): boolean {
    return this.lofiPlaying;
  }

  public toggleLoFi(): boolean {
    if (this.lofiPlaying) {
      this.stopLoFi();
    } else {
      this.startLoFi();
    }
    return this.lofiPlaying;
  }
}

export const canvasAudio = new CanvasAudioEngine();
