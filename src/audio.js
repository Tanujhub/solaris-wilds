// Spatial 3D synthesized Web Audio engine (no external audio files required).
// Features Master Gain + Dynamics Compressor (zero clipping during fireworks!),
// safe autoplay/suspended guards, distance-attenuated ocean surf, waterfall roar,
// campfire crackle, temple wind chimes, rain patter, footsteps, jump, splash & music!
import { WATERFALL_POS, CAMPFIRE_POS, TEMPLE_POS, getTerrainHeight } from "./noise.js";

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.masterGain = null;
    this.compressor = null;
    this.oceanGain = null;
    this.waterfallGain = null;
    this.rainGain = null;
    this.stepTimer = 0;
    this.chimeTimer = 3.5;
    this.crackleTimer = 0.2;
  }

  _canPlay() {
    return Boolean(this.enabled && this.ctx && this.masterGain && this.ctx.state === "running");
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
    } catch {
      this.ctx = null;
      return;
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});

    // Master Gain -> Dynamics Compressor -> Destination (prevents clipping & enables instant mute!)
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.92 : 0;
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.14;
    this.masterGain.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);

    // Shared brown/white noise buffer for organic water, waterfall & rain beds
    const bufSize = this.ctx.sampleRate * 3;
    const brownBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const whiteBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const bd = brownBuf.getChannelData(0);
    const wd = whiteBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const w = Math.random() * 2 - 1;
      wd[i] = w;
      bd[i] = (last + 0.02 * w) / 1.02;
      last = bd[i];
      bd[i] = Math.max(-1, Math.min(1, bd[i] * 2.5));
    }

    // 1. Ocean surf bed with slow wave swell LFO
    const oceanSrc = this.ctx.createBufferSource();
    oceanSrc.buffer = brownBuf;
    oceanSrc.loop = true;
    const oceanFilt = this.ctx.createBiquadFilter();
    oceanFilt.type = "lowpass";
    oceanFilt.frequency.value = 340;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(oceanFilt.frequency);
    lfo.start();
    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = 0.09;
    oceanSrc.connect(oceanFilt);
    oceanFilt.connect(this.oceanGain);
    this.oceanGain.connect(this.masterGain);
    oceanSrc.start();

    // 2. Waterfall roar bed
    const wfSrc = this.ctx.createBufferSource();
    wfSrc.buffer = brownBuf;
    wfSrc.loop = true;
    const wfFilt = this.ctx.createBiquadFilter();
    wfFilt.type = "bandpass";
    wfFilt.frequency.value = 520;
    wfFilt.Q.value = 0.5;
    this.waterfallGain = this.ctx.createGain();
    this.waterfallGain.gain.value = 0;
    wfSrc.connect(wfFilt);
    wfFilt.connect(this.waterfallGain);
    this.waterfallGain.connect(this.masterGain);
    wfSrc.start();

    // 3. Rain patter bed
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = whiteBuf;
    rainSrc.loop = true;
    const rainFilt = this.ctx.createBiquadFilter();
    rainFilt.type = "bandpass";
    rainFilt.frequency.value = 1850;
    rainFilt.Q.value = 0.65;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilt);
    rainFilt.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.ctx) {
      if (this.enabled && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.enabled ? 0.92 : 0, this.ctx.currentTime, 0.04);
      }
    }
    return this.enabled;
  }

  updateSpatial(dt, playerPos, isRaining) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;

    const elev = Math.max(0, getTerrainHeight(playerPos.x, playerPos.z));
    const oceanVol = 0.03 + 0.09 * Math.max(0, 1 - elev / 24);
    this.oceanGain.gain.setTargetAtTime(oceanVol, now, 0.2);

    const wfDist = Math.hypot(playerPos.x - WATERFALL_POS.x, playerPos.z - WATERFALL_POS.z);
    const wfVol = Math.max(0, 1 - wfDist / 92) * 0.2;
    this.waterfallGain.gain.setTargetAtTime(wfVol, now, 0.15);

    this.rainGain.gain.setTargetAtTime(isRaining ? 0.08 : 0, now, 0.4);

    const fireDist = Math.hypot(playerPos.x - CAMPFIRE_POS.x, playerPos.z - CAMPFIRE_POS.z);
    if (fireDist < 26) {
      this.crackleTimer -= dt;
      if (this.crackleTimer <= 0) {
        this.crackleTimer = 0.18 + Math.random() * 0.45;
        this._playNoisePop(1600 + Math.random() * 1400, (1 - fireDist / 26) * 0.05);
      }
    }

    const tmpDist = Math.hypot(playerPos.x - TEMPLE_POS.x, playerPos.z - TEMPLE_POS.z);
    if (tmpDist < 38) {
      this.chimeTimer -= dt;
      if (this.chimeTimer <= 0) {
        this.chimeTimer = 4.2 + Math.random() * 3.8;
        this._playBellTone(440 + Math.random() * 220, (1 - tmpDist / 38) * 0.05);
      }
    }
  }

  _playNoisePop(freq, vol) {
    if (!this._canPlay()) return;
    const safeVol = Math.max(0.002, vol);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
    gain.gain.setValueAtTime(safeVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  _playBellTone(freq, vol) {
    if (!this._canPlay()) return;
    const safeVol = Math.max(0.002, vol);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(safeVol, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.3);
  }

  playFootstep(dt, moving, sprinting, grounded, onSand = false) {
    if (!this._canPlay() || !moving || !grounded) {
      this.stepTimer = 0.08;
      return;
    }
    this.stepTimer -= dt;
    if (this.stepTimer > 0) return;
    this.stepTimer = sprinting ? 0.27 : 0.42;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime((onSand ? 120 : 88) + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.065);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playJump() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playSplash() {
    if (!this._canPlay()) return;
    this._playNoisePop(680, 0.11);
    this._playNoisePop(360, 0.09);
  }

  playRelicPickup() {
    if (!this._canPlay()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      gain.gain.setValueAtTime(0.001, now + i * 0.075);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.6);
    });
  }

  playRomanticMelody() {
    if (!this._canPlay()) return;
    const seq = [349.23, 440.0, 523.25, 659.25, 587.33, 783.99, 659.25, 1046.5];
    const now = this.ctx.currentTime;
    seq.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.17);
      gain.gain.setValueAtTime(0.001, now + i * 0.17);
      gain.gain.linearRampToValueAtTime(0.085, now + i * 0.17 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.17 + 1.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.17);
      osc.stop(now + i * 0.17 + 1.5);
    });
  }

  playHeartChime() {
    if (!this._canPlay()) return;
    const notes = [659.25, 783.99, 987.77];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.068, now + i * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.7);
    });
  }

  playCoinPickup(combo = 0) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const base = 720 * Math.pow(1.06, Math.min(8, combo));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playTreasureOpen() {
    if (!this._canPlay()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    const now = this.ctx.currentTime;
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.095, now + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.055 + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.9);
    });
  }

  playFireworkBoom() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
    this.playHeartChime();
  }
}
