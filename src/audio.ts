export type CueName = 'tick' | 'go' | 'boost' | 'crash' | 'pass' | 'finish' | 'takedown'

const TEMPO = 144
const STEP = 60 / TEMPO / 4
const LOOKAHEAD = 0.14
const SCHED_MS = 25
const MASTER_LEVEL = 0.85
const MUSIC_LEVEL = 0.51

// Gang Kecil: D minor pentatonic call and response, two bars per phrase.
const ROOTS = [38,34,41,36,38,34,31,36]
const VOICINGS = [[62,65,69],[58,62,65],[60,65,69],[60,64,67],[62,65,69],[58,62,65],[58,62,67],[60,64,67]]
const HOOK = [
 [74,0,81,84,0,81,0,77,0,74,0,0,72,0,74,0],
 [77,0,0,74,0,72,0,0,69,0,72,0,74,0,0,0],
 [77,0,81,84,0,86,0,84,0,81,0,77,0,0,72,0],
 [79,0,0,0,77,0,74,0,72,0,0,0,0,69,72,0],
 [86,0,0,81,0,84,0,81,0,77,0,74,0,77,0,0],
 [74,0,77,0,0,81,0,77,0,74,0,72,0,0,0,0],
 [67,0,74,0,77,0,79,0,0,77,0,74,0,72,0,0],
 [72,0,0,79,0,77,0,74,0,0,69,72,74,77,79,81],
]
const GROOVE = [0,-1,-1,12,-1,-1,7,-1,0,-1,12,-1,-1,7,-1,12]

// Environment (V5 living house): bounded voice pool, zone crossfades and station beats keyed to race distance.
const ENV_LEVEL = 0.92
const MAX_VOICES = 160
const SLAPS = [{ d: 127, x: 2.1 }, { d: 460, x: -2.6 }, { d: 708, x: 2 }, { d: 1142, x: 2 }]
const GUSTS = [{ d: 270, x: -3.6 }, { d: 352, x: 1 }, { d: 517, x: 3.9 }, { d: 1090, x: -3.9 }]
const CLOTHS = [{ d: 66, x: -1.8 }, { d: 635, x: 2.8 }, { d: 1008, x: -3.4 }]
const BIRDS = [{ d: 205, x: 0 }, { d: 785, x: 0 }, { d: 902, x: 0 }]
const CAT = { d: 395, x: 2 }
const GECKO = { d: 962, x: -2 }
const SINK = { d: 672 }

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12)
const sstep = (v: number, a: number, b: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
// 0 outside [a..e], ramps up across a..b and back down across c..e.
const band = (v: number, a: number, b: number, c: number, e: number): number => sstep(v, a, b) * (1 - sstep(v, c, e))

export interface SoundSnapshot {
  active: boolean
  off: boolean
  muted: boolean
  envGain: number
  indoor: number
  outdoorCutoff: number
  outdoorGain: number
  rivalVoice: 'bee' | 'mosquito' | null
  rivalGain: number
  rivalPan: number
  rivalHz: number
  rivalDoppler: number
  mount: { heartRate: number; heartLevel: number; breath: number; breathFreq: number; chitin: number; gut: number; gutFreq: number }
  layers: { room: number; fan: number; nap: number; kitchen: number; laundry: number; sink: number; creek: number; market: number }
  voices: number
  peakVoices: number
  dropped: number
  events: Record<string, number>
  sampleRate: number
  state: string
}

interface Graph {
  ctx: AudioContext
  master: GainNode
  sfxBus: GainNode
  musicBus: GainNode
  reverbIn: GainNode
  echoIn: GainNode
  noise: AudioBuffer
  air: AudioBuffer
  mosqFreq: [AudioParam, AudioParam]
  mosqFlutterFreq: AudioParam
  mosqFlutterDepth: GainNode
  mosqVibDepth: GainNode
  mosqFilter: BiquadFilterNode
  mosqHigh: BiquadFilterNode
  mosqLevel: GainNode
  beeFreq: [AudioParam, AudioParam, AudioParam]
  beeThrobFreq: AudioParam
  beeThrobDepth: GainNode
  beeWobbleDepth: GainNode
  beeFilter: BiquadFilterNode
  beeLevel: GainNode
  windSrc: AudioBufferSourceNode
  windFilter: BiquadFilterNode
  windReso: BiquadFilterNode
  windGain: GainNode
  windHissGain: GainNode
  windLowGain: GainNode
  windResoGain: GainNode
  boostFilter: BiquadFilterNode
  boostGain: GainNode
  boostOsc: OscillatorNode
  boostOscGain: GainNode
  sources: AudioScheduledSourceNode[]
  envBus: GainNode
  outBus: GainNode
  outLP: BiquadFilterNode
  outGain: GainNode
  roomGain: GainNode
  fanGain: GainNode
  fanPan: StereoPannerNode
  napGain: GainNode
  napPan: StereoPannerNode
  kitchenGain: GainNode
  laundryGain: GainNode
  sinkGain: GainNode
  creekBP: BiquadFilterNode
  creekGain: GainNode
  marketGain: GainNode
  rivalOsc: [OscillatorNode, OscillatorNode]
  rivalSub: OscillatorNode
  rivalSubGain: GainNode
  rivalWave: PeriodicWave
  rivalLP: BiquadFilterNode
  rivalGain: GainNode
  rivalPan: StereoPannerNode
  breathBP: BiquadFilterNode
  breathGain: GainNode
  chitinBP: BiquadFilterNode
  chitinGain: GainNode
  gutOsc: OscillatorNode
  gutGain: GainNode
}

interface ToneOpts {
  type?: OscillatorType
  freq: number
  to?: number
  t: number
  dur: number
  peak: number
  attack?: number
  ramp?: number
  dest?: AudioNode
  pan?: number
  panTo?: number
  reverb?: number
  filter?: { type: BiquadFilterType; freq: number; q?: number }
}

interface NoiseOpts {
  t: number
  dur: number
  peak: number
  attack?: number
  filter?: BiquadFilterType
  freq: number
  to?: number
  q?: number
  dest?: AudioNode
  pan?: number
  panTo?: number
  reverb?: number
  rate?: number
  offset?: number
  // Uses the whiter air buffer instead of the brown-ish noise bed, for hiss, cracks and splashes.
  bright?: boolean
}

function makeNoise(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sr = ctx.sampleRate
  const len = Math.max(1, Math.floor(sr * seconds))
  const buf = ctx.createBuffer(2, len, sr)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      b0 = 0.99765 * b0 + w * 0.099046
      b1 = 0.963 * b1 + w * 0.2965164
      b2 = 0.57 * b2 + w * 1.0526913
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22
    }
    const fade = Math.min(len >> 2, Math.floor(sr * 0.06))
    for (let i = 0; i < fade; i++) {
      const a = i / fade
      d[len - fade + i] = d[len - fade + i] * (1 - a) + d[i] * a
    }
  }
  return buf
}

// Brighter bed for hiss, cicadas, chitin and wet transients; the brown noise bed has almost no top octave.
function makeAir(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sr = ctx.sampleRate
  const len = Math.max(1, Math.floor(sr * seconds))
  const buf = ctx.createBuffer(2, len, sr)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      lp = 0.8 * lp + 0.2 * w
      d[i] = (w * 0.55 + lp * 0.75) * 0.5
    }
    const fade = Math.min(len >> 2, Math.floor(sr * 0.05))
    for (let i = 0; i < fade; i++) {
      const a = i / fade
      d[len - fade + i] = d[len - fade + i] * (1 - a) + d[i] * a
    }
  }
  return buf
}

function makeReverbIR(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const sr = ctx.sampleRate
  const len = Math.max(1, Math.floor(sr * seconds))
  const buf = ctx.createBuffer(2, len, sr)
  const pre = Math.floor(sr * 0.012)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      if (i < pre) {
        d[i] = 0
        continue
      }
      const x = (i - pre) / (len - pre)
      const n = Math.random() * 2 - 1
      lp += (n - lp) * 0.42
      d[i] = lp * Math.pow(1 - x, decay)
    }
  }
  return buf
}

// Band-limited harmonic stack with a nasal formant around the 5th harmonic: thin and whiny, not piercing.
function makeMosquitoWave(ctx: BaseAudioContext): PeriodicWave {
  const n = 16
  const real = new Float32Array(n)
  const imag = new Float32Array(n)
  for (let i = 1; i < n; i++) {
    const whine = 1 + 1.8 * Math.exp(-Math.pow((i - 5) / 2, 2)) + 0.6 * Math.exp(-Math.pow((i - 9) / 2.4, 2))
    imag[i] = whine / Math.pow(i, 0.9)
  }
  return ctx.createPeriodicWave(real, imag)
}

export class RaceAudio {
  private g: Graph | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private disposed = false
  private muted = false
  private speed = 0
  private boosting = false
  private bee = false
  private unlockedOnce = false
  private noteTime = 0
  private step = 0
  private cycle = 0
  private passCount = 0
  private lastS = -1
  private lastBoost = false
  private lastMount = false
  private lastT = -1
  private lastAct = -1
  // Bounded one-shot pool + heartbeat + environment tracking.
  private chains = new Set<AudioNode[]>()
  private voices = 0
  private peakVoices = 0
  private dropped = 0
  private heartRate = 1.8
  private heartLevel = 0
  private heartNext = -1
  private envOff = false
  private envOpen = false
  private prevD = Number.NaN
  private envLastT = Number.NaN
  private envLastGap = 999
  private envCallAt = -1
  private envApplyT = -1
  private envApplyD = Number.NaN
  private rivalApplyT = -1
  private rivalV = 0
  private rivalBee = false
  private envNext: Record<string, number> = {}
  private events: Record<string, number> = {}
  private clockAlt = false
  private dbg = {
    envGain: 0,
    indoor: 0,
    outdoorCutoff: 5200,
    outdoorGain: 0,
    rivalVoice: null as 'bee' | 'mosquito' | null,
    rivalGain: 0,
    rivalPan: 0,
    rivalHz: 0,
    rivalDoppler: 1,
    mount: { heartRate: 0, heartLevel: 0, breath: 0, breathFreq: 0, chitin: 0, gut: 0, gutFreq: 0 },
    layers: { room: 0, fan: 0, nap: 0, kitchen: 0, laundry: 0, sink: 0, creek: 0, market: 0 },
  }

  unlock(): void {
    if (this.disposed) return
    if (!this.g) this.build()
    const g = this.g
    if (!g) return
    // Every start is a clean run: no stale station crossings, rival Doppler history or ambience timers.
    this.resetEnvironment()
    const ctx = g.ctx
    try {
      if (ctx.state !== 'closed' && ctx.state !== 'running') {
        const p = ctx.resume()
        if (p && typeof p.catch === 'function') p.catch(() => undefined)
      }
      if (!this.unlockedOnce) {
        this.unlockedOnce = true
        const b = ctx.createBuffer(1, 1, ctx.sampleRate)
        const s = ctx.createBufferSource()
        s.buffer = b
        s.connect(ctx.destination)
        s.start(0)
      }
    } catch {
      return
    }
  }

  // Selects the rider's insect voice. Safe before unlock/build; the voices crossfade smoothly.
  private species=''
  setMount(bee: boolean,species=''): void {
    this.species=species
    this.bee = !!bee
    if (this.disposed) return
    this.apply(true)
  }

  update(speed: number, boosting: boolean): void {
    this.speed = Number.isFinite(speed) && speed > 0 ? speed : 0
    this.boosting = boosting
    this.apply(false)
    // At the finish line (and during the countdown) update(0,false) fades the house layer out; the next moving update re-arms it.
    const run = this.speed > 0 || boosting
    if (!run) {
      if (!this.envOff) {
        this.envOff = true
        const g = this.g
        if (g && g.ctx.state !== 'closed') this.closeEnv(g.ctx.currentTime, 0.1)
        else this.dbg.envGain = 0
      }
    } else if (this.envOff) {
      this.envOff = false
    }
  }

  mute(muted: boolean): void {
    this.muted = muted
    const g = this.g
    if (!g) return
    const ctx = g.ctx
    if (ctx.state === 'closed') return
    const now = ctx.currentTime
    const p = g.master.gain
    try {
      if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now)
      else p.cancelScheduledValues(now)
      p.setTargetAtTime(muted ? 0 : MASTER_LEVEL, now, muted ? 0.012 : 0.025)
    } catch {
      return
    }
    if (!muted) this.noteTime = Math.max(this.noteTime, now + 0.08)
    this.heartNext = now + 0.14
  }

  cue(name: CueName): void {
    const g = this.g
    if (!g || this.disposed || this.muted) return
    if (g.ctx.state === 'closed') return
    const t = g.ctx.currentTime + 0.012
    switch (name) {
      case 'tick':
        this.tone({ type: 'sine', freq: 784, t, dur: 0.12, peak: 0.26, attack: 0.003, reverb: 0.25 })
        this.tone({ type: 'triangle', freq: 1568, t, dur: 0.05, peak: 0.07, attack: 0.002 })
        this.noise({ t, dur: 0.025, peak: 0.05, filter: 'bandpass', freq: 2800, q: 1.4, attack: 0.002, reverb: 0.15 })
        break
      case 'go':
        this.duck(0.45, 0.55)
        this.tone({ type: 'sine', freq: 110, to: 52, t, dur: 0.42, peak: 0.42, attack: 0.004, ramp: 0.12 })
        this.tone({ type: 'triangle', freq: 880, t: t + 0.015, dur: 0.45, peak: 0.18, attack: 0.004, reverb: 0.45 })
        this.tone({ type: 'triangle', freq: 1318.5, t: t + 0.1, dur: 0.6, peak: 0.15, attack: 0.004, reverb: 0.45 })
        this.noise({ t: t + 0.02, dur: 0.55, peak: 0.05, filter: 'highpass', freq: 3200, to: 9000, q: 0.5, attack: 0.14, reverb: 0.4 })
        this.pluck(74, t + 0.1, 0.8, 0.075, -0.2, 0.4)
        this.pluck(81, t + 0.14, 0.8, 0.075, 0.25, 0.4)
        this.pluck(86, t + 0.18, 0.8, 0.075, -0.2, 0.4)
        break
      case 'boost':
        this.tone({ type: 'sine', freq: 68, to: 122, t, dur: 0.32, peak: 0.3, attack: 0.008, ramp: 0.16 })
        this.noise({ t, dur: 0.55, peak: 0.28, filter: 'bandpass', freq: 320, to: 3400, q: 0.9, attack: 0.06, pan: 0.2, panTo: -0.2, reverb: 0.35 })
        this.noise({ t: t + 0.16, dur: 0.5, peak: 0.16, filter: 'bandpass', freq: 2600, to: 520, q: 1, attack: 0.05, pan: -0.45, panTo: 0.55, reverb: 0.3 })
        this.tone({ type: 'triangle', freq: 196, to: 587, t: t + 0.04, dur: 0.36, peak: 0.09, attack: 0.03, reverb: 0.3 })
        this.tone({ type: 'sine', freq: 1174.7, t: t + 0.12, dur: 0.3, peak: 0.045, attack: 0.004, pan: -0.35, reverb: 0.5 })
        this.tone({ type: 'sine', freq: 1480, t: t + 0.165, dur: 0.3, peak: 0.045, attack: 0.004, pan: 0.35, reverb: 0.5 })
        this.tone({ type: 'sine', freq: 1760, t: t + 0.21, dur: 0.3, peak: 0.045, attack: 0.004, pan: -0.35, reverb: 0.5 })
        this.tone({ type: 'sine', freq: 2349.3, t: t + 0.255, dur: 0.3, peak: 0.045, attack: 0.004, pan: 0.35, reverb: 0.5 })
        break
      case 'crash':
        this.duck(0.3, 0.3)
        this.tone({ type: 'sine', freq: 175, to: 33, t, dur: 0.48, peak: 0.82, attack: 0.003, ramp: 0.15, reverb: 0.12 })
        this.tone({ type: 'sine', freq: 100, to: 40, t: t + 0.008, dur: 0.34, peak: 0.34, attack: 0.003, ramp: 0.12 })
        this.tone({ type: 'triangle', freq: 92, to: 58, t: t + 0.02, dur: 0.26, peak: 0.22, attack: 0.004 })
        this.noise({ t, dur: 0.42, peak: 0.42, filter: 'lowpass', freq: 2600, to: 240, q: 0.9, attack: 0.004, pan: -0.12, panTo: 0.12, reverb: 0.3 })
        this.noise({ t, dur: 0.22, peak: 0.07, filter: 'highpass', freq: 4200, q: 0.6, attack: 0.004, pan: 0.2, reverb: 0.25 })
        this.tone({ type: 'square', freq: 330, to: 190, t, dur: 0.24, peak: 0.14, attack: 0.002, filter: { type: 'bandpass', freq: 860, q: 2.2 }, reverb: 0.3 })
        this.tone({ type: 'triangle', freq: 520, to: 280, t: t + 0.03, dur: 0.2, peak: 0.07, attack: 0.002, filter: { type: 'bandpass', freq: 1400, q: 3 }, pan: -0.3, reverb: 0.3 })
        this.noise({ t: t + 0.07, dur: 0.07, peak: 0.11, filter: 'bandpass', freq: 3600, q: 2.4, attack: 0.003, pan: 0.3, reverb: 0.2 })
        this.noise({ t: t + 0.17, dur: 0.09, peak: 0.08, filter: 'bandpass', freq: 2200, q: 2.2, attack: 0.003, pan: -0.35, reverb: 0.2 })
        break
      case 'pass': {
        const dir = this.passCount++ % 2 === 0 ? 1 : -1
        this.noise({ t, dur: 0.38, peak: 0.22, filter: 'bandpass', freq: 1750, to: 400, q: 1.1, attack: 0.05, pan: -0.85 * dir, panTo: 0.85 * dir, reverb: 0.3 })
        this.tone({ type: 'sine', freq: 987.8, to: 659.3, t: t + 0.02, dur: 0.24, peak: 0.06, attack: 0.008, pan: 0.45 * dir, reverb: 0.5 })
        this.tone({ type: 'sine', freq: 1318.5, to: 987.8, t: t + 0.1, dur: 0.26, peak: 0.045, attack: 0.008, pan: 0.65 * dir, reverb: 0.5 })
        break
      }
      case 'takedown': {
        // 0.85 s comic combo: rising whip + crack, then an oversized falling-pitch kick.
        this.duck(0.28, 0.6)
        this.noise({ t, dur: 0.24, peak: 0.3, filter: 'bandpass', freq: 420, to: 3600, q: 1.2, attack: 0.07, pan: -0.7, panTo: 0.5, reverb: 0.22 })
        this.tone({ type: 'triangle', freq: 240, to: 1280, t: t + 0.02, dur: 0.2, peak: 0.11, attack: 0.05, ramp: 0.17, pan: -0.45, panTo: 0.4, filter: { type: 'bandpass', freq: 1100, q: 1.6 }, reverb: 0.2 })
        this.noise({ t: t + 0.2, dur: 0.07, peak: 0.3, filter: 'bandpass', freq: 3000, to: 1800, q: 1.6, attack: 0.002, pan: 0.35, reverb: 0.25 })
        this.tone({ type: 'triangle', freq: 1900, to: 360, t: t + 0.2, dur: 0.08, peak: 0.12, attack: 0.002, ramp: 0.06, pan: 0.3, reverb: 0.2 })
        const k = t + 0.29
        this.tone({ type: 'sine', freq: 190, to: 31, t: k, dur: 0.5, peak: 0.92, attack: 0.003, ramp: 0.15, reverb: 0.12 })
        this.tone({ type: 'sine', freq: 96, to: 38, t: k, dur: 0.36, peak: 0.4, attack: 0.003, ramp: 0.12 })
        this.tone({ type: 'triangle', freq: 260, to: 48, t: k, dur: 0.14, peak: 0.34, attack: 0.002, ramp: 0.06 })
        this.tone({ type: 'sawtooth', freq: 118, to: 42, t: k, dur: 0.2, peak: 0.16, attack: 0.002, ramp: 0.1, filter: { type: 'lowpass', freq: 420, q: 0.8 } })
        this.noise({ t: k, dur: 0.3, peak: 0.42, filter: 'lowpass', freq: 2200, to: 130, q: 0.7, attack: 0.003, reverb: 0.15 })
        this.tone({ type: 'triangle', freq: 640, to: 68, t: k + 0.035, dur: 0.5, peak: 0.23, attack: 0.012, ramp: 0.47, pan: 0.3, panTo: -0.3, filter: { type: 'lowpass', freq: 1500, q: 0.7 }, reverb: 0.4 })
        this.tone({ type: 'sine', freq: 648, to: 72, t: k + 0.035, dur: 0.5, peak: 0.12, attack: 0.012, ramp: 0.47, pan: -0.3, panTo: 0.3, reverb: 0.35 })
        break
      }
      case 'finish': {
        this.duck(0.32, 1.7)
        this.tone({ type: 'sine', freq: 73.4, t, dur: 1.3, peak: 0.28, attack: 0.006, reverb: 0.2 })
        this.tone({ type: 'sine', freq: 110, to: 55, t: t + 0.34, dur: 0.5, peak: 0.22, attack: 0.004, ramp: 0.12 })
        const arp = [74, 78, 81, 83, 86, 90, 93]
        for (let i = 0; i < arp.length; i++) {
          this.pluck(arp[i], t + i * 0.085, 1.0, 0.085 + i * 0.004, i % 2 ? 0.28 : -0.28, 0.45)
        }
        const pad = [50, 57, 62, 66, 69]
        for (let i = 0; i < pad.length; i++) {
          this.tone({ type: 'triangle', freq: hz(pad[i]), t: t + 0.08, dur: 2.1, peak: 0.04, attack: 0.28, pan: (i - 2) * 0.25, reverb: 0.5 })
        }
        this.noise({ t: t + 0.05, dur: 1.5, peak: 0.06, filter: 'highpass', freq: 5200, to: 8000, q: 0.4, attack: 0.5, reverb: 0.5 })
        this.pluck(81, t + 0.62, 1.5, 0.08, -0.2, 0.45)
        this.pluck(86, t + 0.65, 1.5, 0.08, 0.2, 0.45)
        this.pluck(90, t + 0.68, 1.5, 0.08, -0.2, 0.45)
        break
      }
    }
  }

  // Per-frame house layer for active play only. d = player progress, t = race time, x = player lateral offset,
  // otherX = rival lateral offset, gap = rival.d - player.d (999 when alone), otherBee = rival mount.
  environment(d: number, t: number, x: number, otherX: number, gap: number, otherBee: boolean): void {
    const g = this.g
    if (!g || this.disposed) return
    const ctx = g.ctx
    if (ctx.state === 'closed') return
    const dd = Number.isFinite(d) ? clamp(d, -40, 1400) : 0
    const tt = Number.isFinite(t) ? t : 0
    const px = Number.isFinite(x) ? clamp(x, -8, 8) : 0
    const ox = Number.isFinite(otherX) ? clamp(otherX, -8, 8) : px
    const gp = Number.isFinite(gap) ? gap : 999
    const prevD = this.prevD
    const prevT = this.envLastT
    const now = ctx.currentTime

    // A backwards jump in time or distance is a restart/scrub: drop transient history instead of replaying stations.
    if ((Number.isFinite(prevT) && tt < prevT - 0.05) || (Number.isFinite(prevD) && dd < prevD - 12)) this.clearEnvRun()
    const base = this.prevD
    const prevGap = this.envLastGap
    this.prevD = dd
    this.envLastT = tt
    this.envCallAt = now

    // While muted or after the finish fade, keep bookkeeping current so no queued station fires later.
    if (this.muted || this.envOff) {
      this.envLastGap = gp
      this.rivalV *= 0.8
      return
    }
    if (!this.envOpen) this.openEnv(now)

    // --- spatial rival: exaggerated Doppler from the gap rate, pan from the lateral offset ---
    const rivalNear = Math.abs(gp) < 45
    const wasNear = Math.abs(prevGap) < 45
    let rv = this.rivalV
    if (rivalNear && wasNear && Number.isFinite(prevT)) {
      const dtT = tt - prevT
      if (dtT > 0.002 && dtT < 0.4) {
        // Radial velocity of the rival away from the player: decaying |gap| (closing from ahead or behind) is negative = approaching.
        const dir = gp > 0 ? 1 : gp < 0 ? -1 : prevGap >= 0 ? 1 : -1
        const vRad = ((gp - prevGap) / dtT) * dir
        rv += (clamp(vRad, -45, 45) - rv) * 0.35
      }
    } else rv *= 0.8
    this.rivalV = rv
    const rpan = clamp((ox - px) / 6, -0.95, 0.95)
    if (rivalNear && wasNear && ((prevGap < 0 && gp >= 0) || (prevGap > 0 && gp <= 0)) && Math.abs(gp) < 9) {
      this.mark('flyby')
      this.flyby(rpan, now)
    }
    if (this.rivalApplyT < 0 || tt - this.rivalApplyT > 0.045 || tt < this.rivalApplyT) {
      this.rivalApplyT = tt
      this.applyRival(rpan, !!otherBee, rivalNear ? gp : 999, now)
    }
    this.envLastGap = gp

    // --- zone weights along the 1200 m route (garden, house, laundry grove, wash house, creek, market) ---
    const inside = band(dd, 286, 300, 560, 574)
    const outdoor = 1 - inside
    const creekW = band(dd, 828, 862, 1042, 1072)
    const laundryW = band(dd, 576, 598, 842, 862)
    const kitchenW = band(dd, 444, 460, 540, 558)
    const napW = band(dd, 300, 318, 368, 390)
    const mealW = band(dd, 1068, 1108, 1200, 1230)
    const runW = band(dd, 100, 130, 195, 232)
    const sinkW = band(dd, 658, 668, 686, 694)
    const fanHumW = Math.max(band(dd, 326, 338, 368, 384), band(dd, 492, 502, 532, 544))

    if (this.envApplyT < 0 || tt - this.envApplyT > 0.055 || tt < this.envApplyT || Math.abs(dd - this.envApplyD) > 3) {
      this.envApplyT = tt
      this.envApplyD = dd
      this.applyEnv(now, inside, creekW, laundryW, kitchenW, napW, mealW, sinkW, fanHumW, px)
    }

    // --- station beats keyed to race distance (race.ts hazards + V5 wildlife/sink beats) ---
    if (Number.isFinite(base) && dd > base && dd - base < 40) {
      for (const s of SLAPS) if (base < s.d && dd >= s.d) { this.mark('slap'); this.slap(s.x, px, now) }
      if (base < CAT.d && dd >= CAT.d) { this.mark('cat'); this.cat(CAT.x, px, now) }
      if (base < GECKO.d && dd >= GECKO.d) { this.mark('gecko'); this.gecko(GECKO.x, px, now) }
      if (base < SINK.d && dd >= SINK.d) { this.mark('sink'); this.sinkSplash(px, now) }
      for (const s of GUSTS) if (base < s.d && dd >= s.d) { this.mark('wind'); this.gust(s.x, px, now) }
      for (const s of CLOTHS) if (base < s.d && dd >= s.d) { this.mark('cloth'); this.clothSnap(s.x, px, now) }
      for (const s of BIRDS) if (base < s.d && dd >= s.d) { this.mark('wing'); this.wingFlap(s.x, px, now) }
    }

    // --- recurring domestic one-shots, gated by race time so they pause/restart with the run ---
    if (this.arm('bird', tt, 1.5, 4.1, 0.7) && outdoor > 0.45 && mealW < 0.6) { this.mark('bird'); this.chirp(now, outdoor) }
    if (this.arm('foot', tt, 0.3, 0.335, 0.05) && runW > 0.2) { this.mark('foot'); this.footstep(runW, px, now) }
    if (this.arm('clock', tt, 1, 1, 0.25) && inside > 0.35) { this.mark('clock'); this.clock(inside, now) }
    if (this.arm('bubble', tt, 0.3, 0.66, 0.1) && kitchenW > 0.2) { this.mark('bubble'); this.bubble(kitchenW, px, now) }
    if (this.arm('clink', tt, 0.85, 1.8, 0.4) && kitchenW > 0.18) { this.mark('clink'); this.clink(kitchenW * 0.85, px, now, -0.32) }
    if (this.arm('slosh', tt, 0.55, 0.95, 0.08) && laundryW > 0.2) { this.mark('slosh'); this.slosh(laundryW, px, now) }
    if (this.arm('wring', tt, 1.6, 2.8, 0.6) && laundryW > 0.25) { this.mark('wring'); this.wring(laundryW, px, now) }
    if (this.arm('slurp', tt, 1.25, 2.3, 0.5) && mealW > 0.3) { this.mark('slurp'); this.slurp(mealW, px, now) }
    if (this.arm('cutlery', tt, 0.8, 1.6, 0.25) && mealW > 0.25) { this.mark('cutlery'); this.clink(mealW * 0.5, px, now, 0.35) }
    if (this.arm('gurgle', tt, 0.6, 1.35, 0.3) && creekW > 0.3) { this.mark('gurgle'); this.gurgle(creekW, px, now) }
    if (this.arm('drip', tt, 0.4, 0.66, 0.1) && sinkW > 0.25) { this.mark('drip'); this.drip(sinkW, now) }
  }

  // Read-only snapshot of the intended layer targets, rival geometry and trigger counters (QA hook; no side effects).
  inspect(): SoundSnapshot | null {
    const g = this.g
    if (!g) return null
    return {
      active: this.envOpen,
      off: this.envOff,
      muted: this.muted,
      envGain: this.dbg.envGain,
      indoor: this.dbg.indoor,
      outdoorCutoff: this.dbg.outdoorCutoff,
      outdoorGain: this.dbg.outdoorGain,
      rivalVoice: this.dbg.rivalVoice,
      rivalGain: this.dbg.rivalGain,
      rivalPan: this.dbg.rivalPan,
      rivalHz: this.dbg.rivalHz,
      rivalDoppler: this.dbg.rivalDoppler,
      mount: { ...this.dbg.mount },
      layers: { ...this.dbg.layers },
      voices: this.voices,
      peakVoices: this.peakVoices,
      dropped: this.dropped,
      events: { ...this.events },
      sampleRate: g.ctx.sampleRate,
      state: g.ctx.state,
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
    const g = this.g
    this.g = null
    // Release every in-flight one-shot chain immediately: closing a context can swallow pending `ended` events.
    for (const chain of this.chains) {
      for (const n of chain) {
        try {
          n.disconnect()
        } catch {
          // already disconnected
        }
      }
    }
    this.chains.clear()
    this.voices = 0
    if (!g) return
    const ctx = g.ctx
    for (const src of g.sources) {
      try {
        src.stop()
      } catch {
        // already stopped
      }
    }
    try {
      if (ctx.state !== 'closed') {
        const now = ctx.currentTime
        const p = g.master.gain
        if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now)
        else p.cancelScheduledValues(now)
        p.setTargetAtTime(0, now, 0.015)
      }
    } catch {
      // context already gone
    }
    setTimeout(() => {
      try {
        const p = ctx.close()
        if (p && typeof p.catch === 'function') p.catch(() => undefined)
      } catch {
        // already closed
      }
    }, 90)
  }

  private mark(name: string): void {
    this.events[name] = (this.events[name] || 0) + 1
  }

  // Advances a one-shot timer; deadlines missed by more than 0.35 s (pause, mute, tab sleep) are skipped rather than replayed.
  private arm(key: string, t: number, lo: number, hi: number, lead = 0): boolean {
    const cur = this.envNext[key]
    if (cur === undefined || !Number.isFinite(cur)) {
      this.envNext[key] = t + lead + lo + Math.random() * (hi - lo)
      return false
    }
    if (t < cur) return false
    this.envNext[key] = t + lo + Math.random() * (hi - lo)
    return t - cur < 0.35
  }

  private clearEnvRun(): void {
    this.prevD = Number.NaN
    this.envLastT = Number.NaN
    this.envLastGap = 999
    this.envApplyT = -1
    this.envApplyD = Number.NaN
    this.rivalApplyT = -1
    this.rivalV = 0
    this.envNext = {}
    this.clockAlt = false
  }

  private resetEnvironment(): void {
    this.envOff = false
    this.envOpen = false
    this.clearEnvRun()
    this.envCallAt = -1
    this.rivalBee = false
    this.events = {}
    this.dropped = 0
    this.peakVoices = this.voices
    this.dbg = {
      envGain: 0,
      indoor: 0,
      outdoorCutoff: 5200,
      outdoorGain: 0,
      rivalVoice: null,
      rivalGain: 0,
      rivalPan: 0,
      rivalHz: 0,
      rivalDoppler: 1,
      mount: { heartRate: 0, heartLevel: 0, breath: 0, breathFreq: 0, chitin: 0, gut: 0, gutFreq: 0 },
      layers: { room: 0, fan: 0, nap: 0, kitchen: 0, laundry: 0, sink: 0, creek: 0, market: 0 },
    }
    const g = this.g
    if (!g) return
    const ctx = g.ctx
    if (ctx.state === 'closed') return
    try {
      const now = ctx.currentTime
      const p = g.envBus.gain
      if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now)
      else p.cancelScheduledValues(now)
      p.setValueAtTime(0, now)
      g.rivalGain.gain.cancelScheduledValues(now)
      g.rivalGain.gain.setValueAtTime(0.0001, now)
      g.rivalOsc[0].setPeriodicWave(g.rivalWave)
      g.rivalOsc[1].setPeriodicWave(g.rivalWave)
      g.rivalSubGain.gain.setValueAtTime(0.0001, now)
      this.heartNext = now + 0.15
    } catch {
      // context already closing
    }
  }

  private openEnv(now: number): void {
    const g = this.g
    if (!g || g.ctx.state === 'closed') return
    this.envOpen = true
    this.dbg.envGain = ENV_LEVEL
    try {
      const p = g.envBus.gain
      if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now)
      else p.cancelScheduledValues(now)
      p.setTargetAtTime(ENV_LEVEL, now, 0.18)
    } catch {
      // context already closing
    }
  }

  private closeEnv(now: number, tau: number): void {
    const g = this.g
    this.envOpen = false
    this.dbg.envGain = 0
    this.dbg.rivalGain = 0
    this.dbg.rivalVoice = null
    if (!g || g.ctx.state === 'closed') return
    try {
      const p = g.envBus.gain
      if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now)
      else p.cancelScheduledValues(now)
      p.setTargetAtTime(0, now, tau)
      g.rivalGain.gain.setTargetAtTime(0.0001, now, tau)
    } catch {
      // context already closing
    }
  }

  private applyEnv(
    now: number,
    inside: number,
    creekW: number,
    laundryW: number,
    kitchenW: number,
    napW: number,
    mealW: number,
    sinkW: number,
    fanHumW: number,
    px: number,
  ): void {
    const g = this.g
    if (!g) return
    // Outdoors muffled inside: the whole outdoor bus closes from a bright 5.2 kHz down to a 430 Hz house-seal lowpass.
    const cut = 5200 * Math.pow(430 / 5200, inside)
    const outG = 0.23 * (1 - 0.74 * inside)
    const room = inside * 0.06
    const fan = inside * 0.05 + fanHumW * 0.11
    const nap = napW * 0.27
    const kitchen = kitchenW * 0.024
    const laundry = laundryW * 0.08
    const sink = sinkW * 0.12
    const creek = creekW * 0.21
    const market = mealW * 0.08
    try {
      g.outLP.frequency.setTargetAtTime(cut, now, 0.1)
      g.outGain.gain.setTargetAtTime(outG, now, 0.1)
      g.roomGain.gain.setTargetAtTime(Math.max(0.0001, room), now, 0.2)
      g.fanGain.gain.setTargetAtTime(Math.max(0.0001, fan), now, 0.25)
      g.fanPan.pan.setTargetAtTime(clamp(-0.12 - px * 0.04, -0.6, 0.6), now, 0.2)
      g.napGain.gain.setTargetAtTime(Math.max(0.0001, nap), now, 0.3)
      g.napPan.pan.setTargetAtTime(clamp(-0.42 - px * 0.045, -0.85, 0.2), now, 0.25)
      g.kitchenGain.gain.setTargetAtTime(Math.max(0.0001, kitchen), now, 0.3)
      g.laundryGain.gain.setTargetAtTime(Math.max(0.0001, laundry), now, 0.3)
      g.sinkGain.gain.setTargetAtTime(Math.max(0.0001, sink), now, 0.12)
      g.creekGain.gain.setTargetAtTime(Math.max(0.0001, creek), now, 0.35)
      g.marketGain.gain.setTargetAtTime(Math.max(0.0001, market), now, 0.45)
    } catch {
      // context already closing
    }
    this.dbg.indoor = inside
    this.dbg.outdoorCutoff = cut
    this.dbg.outdoorGain = outG
    this.dbg.layers = { room, fan, nap, kitchen, laundry, sink, creek, market }
  }

  private applyRival(rpan: number, bee: boolean, gap: number, now: number): void {
    const g = this.g
    if (!g) return
    const dist = Math.abs(gap)
    const prox = dist >= 45 ? 0 : clamp(1 - (dist - 2.5) / 30, 0, 1)
    const doppler = clamp(1 - 0.0105 * this.rivalV, 0.66, 1.42)
    const base = bee ? 138 : 392
    if (bee !== this.rivalBee) {
      this.rivalBee = bee
      try {
        if (bee) {
          g.rivalOsc[0].type = 'sawtooth'
          g.rivalOsc[1].type = 'sawtooth'
          g.rivalSubGain.gain.setTargetAtTime(0.5, now, 0.05)
        } else {
          g.rivalOsc[0].setPeriodicWave(g.rivalWave)
          g.rivalOsc[1].setPeriodicWave(g.rivalWave)
          g.rivalSubGain.gain.setTargetAtTime(0.0001, now, 0.05)
        }
      } catch {
        // context already closing
      }
    }
    const hzNow = base * doppler
    const gain = prox <= 0 ? 0.0001 : Math.max(0.0001, prox * (0.11 + 0.1 * prox))
    try {
      g.rivalOsc[0].frequency.setTargetAtTime(hzNow * 0.997, now, 0.045)
      g.rivalOsc[1].frequency.setTargetAtTime(hzNow * 1.007, now, 0.045)
      g.rivalSub.frequency.setTargetAtTime(hzNow * 0.5, now, 0.045)
      g.rivalLP.frequency.setTargetAtTime(bee ? 700 + 1000 * prox : 2300 + 1900 * prox, now, 0.08)
      g.rivalGain.gain.setTargetAtTime(gain, now, 0.06)
      g.rivalPan.pan.setTargetAtTime(rpan, now, 0.05)
    } catch {
      // context already closing
    }
    this.dbg.rivalVoice = dist < 45 ? (bee ? 'bee' : 'mosquito') : null
    this.dbg.rivalGain = gain
    this.dbg.rivalPan = rpan
    this.dbg.rivalHz = hzNow
    this.dbg.rivalDoppler = doppler
  }

  private heartbeat(t: number, level: number): void {
    const g = this.g
    if (!g) return
    const bee = this.bee
    this.tone({ type: 'sine', freq: bee ? 64 : 74, to: bee ? 36 : 42, t, dur: 0.16, peak: level, attack: 0.007, ramp: 0.06, dest: g.sfxBus })
    this.tone({ type: 'sine', freq: bee ? 52 : 61, to: bee ? 31 : 37, t: t + 0.125, dur: 0.19, peak: level * 0.6, attack: 0.008, ramp: 0.07, dest: g.sfxBus })
  }

  // --- station beats ---

  private slap(x: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((x - px) * 0.14, -0.85, 0.85)
    const near = clamp(1 - Math.max(0, Math.abs(x - px) - 1.6) / 7, 0.35, 1)
    this.noise({ t, dur: 0.12, peak: 0.44 * near, filter: 'bandpass', freq: 1600, to: 420, q: 0.9, attack: 0.002, pan, dest: g.envBus, bright: true })
    this.noise({ t: t + 0.012, dur: 0.035, peak: 0.28 * near, filter: 'highpass', freq: 3200, q: 0.6, attack: 0.001, pan, dest: g.envBus, bright: true })
    this.tone({ type: 'sine', freq: 172, to: 60, t, dur: 0.17, peak: 0.32 * near, attack: 0.003, ramp: 0.07, pan, dest: g.envBus })
    this.noise({ t: t + 0.055, dur: 0.1, peak: 0.09 * near, filter: 'bandpass', freq: 760, to: 300, q: 1.2, attack: 0.012, pan, dest: g.envBus })
  }

  wingtip(pan:number){
    const g=this.g;if(!g)return
    this.noise({t:g.ctx.currentTime,dur:.24,peak:.43,filter:'bandpass',freq:4500,to:380,q:.76,attack:.036,pan,panTo:pan*.58,dest:g.envBus,bright:true})
  }
  incoming(kind:string,x:number,px:number){
    const g=this.g;if(!g)return
    const t=g.ctx.currentTime,pan=clamp((x-px)*.22,-.85,.85)
    if(kind==='paw')this.cat(x,px,t)
    if(kind==='spray')this.noise({t,dur:.91,peak:.31,filter:'bandpass',freq:6500,to:2250,q:.68,attack:.026,pan,panTo:-pan*.33,bright:true,dest:g.envBus})
  }
  private cat(x: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((x - px) * 0.12, -0.8, 0.8)
    // Rising mrrrow, falling ow, then the paw swipe lands slightly after the wildlife windup.
    this.tone({ type: 'sawtooth', freq: 520, to: 870, t, dur: 0.24, peak: 0.11, attack: 0.04, ramp: 0.17, filter: { type: 'bandpass', freq: 940, q: 5 }, pan, dest: g.envBus, reverb: 0.1 })
    this.tone({ type: 'triangle', freq: 790, to: 430, t: t + 0.21, dur: 0.34, peak: 0.13, attack: 0.02, ramp: 0.25, filter: { type: 'bandpass', freq: 1250, q: 4 }, pan, dest: g.envBus, reverb: 0.1 })
    this.noise({ t: t + 0.44, dur: 0.24, peak: 0.2, filter: 'bandpass', freq: 560, to: 2500, q: 1.3, attack: 0.06, pan, panTo: clamp(-pan * 0.6, -0.8, 0.8), dest: g.envBus })
    this.tone({ type: 'sine', freq: 150, to: 55, t: t + 0.53, dur: 0.19, peak: 0.25, attack: 0.004, ramp: 0.08, pan, dest: g.envBus })
  }

  private gecko(x: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((x - px) * 0.12, -0.8, 0.8)
    // "to-kek-kek": throaty chirps, then the tongue snap.
    const calls: [number, number, number, number][] = [[0, 760, 690, 0.075], [0.13, 1020, 780, 0.1], [0.29, 900, 620, 0.12]]
    for (const [dt, f0, f1, dur] of calls) {
      this.tone({ type: 'triangle', freq: f0, to: f1, t: t + dt, dur, peak: 0.15, attack: 0.006, ramp: dur * 0.8, filter: { type: 'bandpass', freq: 1400, q: 3.5 }, pan, dest: g.envBus })
      this.tone({ type: 'square', freq: f0 * 0.5, to: f1 * 0.5, t: t + dt, dur: dur * 0.8, peak: 0.045, attack: 0.004, filter: { type: 'lowpass', freq: 900, q: 0.7 }, pan, dest: g.envBus })
    }
    this.noise({ t: t + 0.5, dur: 0.05, peak: 0.2, filter: 'bandpass', freq: 2400, to: 1200, q: 2.2, attack: 0.002, pan, dest: g.envBus, bright: true })
  }

  private sinkSplash(px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.02
    const pan = clamp(0.2 - px * 0.04, -0.5, 0.7)
    this.noise({ t, dur: 0.44, peak: 0.2, filter: 'bandpass', freq: 1300, to: 420, q: 0.8, attack: 0.022, pan, dest: g.envBus, bright: true })
    this.noise({ t: t + 0.03, dur: 0.3, peak: 0.075, filter: 'highpass', freq: 3600, q: 0.6, attack: 0.03, pan, dest: g.envBus, bright: true })
    this.tone({ type: 'sine', freq: 180, to: 90, t, dur: 0.25, peak: 0.15, attack: 0.006, ramp: 0.1, pan, dest: g.envBus })
    this.tone({ type: 'sine', freq: 720, to: 1450, t: t + 0.06, dur: 0.07, peak: 0.09, attack: 0.004, ramp: 0.05, pan, dest: g.envBus })
    this.tone({ type: 'sine', freq: 980, to: 1900, t: t + 0.19, dur: 0.06, peak: 0.065, attack: 0.004, ramp: 0.045, pan: pan - 0.1, dest: g.envBus })
    this.tone({ type: 'sine', freq: 560, to: 1300, t: t + 0.33, dur: 0.06, peak: 0.045, attack: 0.004, ramp: 0.04, pan: pan + 0.08, dest: g.envBus })
  }

  private gust(x: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((x - px) * 0.12, -0.8, 0.8)
    this.noise({ t, dur: 0.72, peak: 0.28, filter: 'bandpass', freq: 240, to: 1500, q: 0.75, attack: 0.16, pan, panTo: clamp(pan * 0.3, -0.5, 0.5), reverb: 0.1, dest: g.envBus })
    this.noise({ t: t + 0.12, dur: 0.5, peak: 0.12, filter: 'bandpass', freq: 1900, to: 1600, q: 2.2, attack: 0.14, pan: -pan, dest: g.envBus, bright: true })
    this.tone({ type: 'sawtooth', freq: 46, to: 58, t, dur: 0.62, peak: 0.08, attack: 0.1, filter: { type: 'lowpass', freq: 240, q: 0.8 }, pan, dest: g.envBus })
  }

  private clothSnap(x: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((x - px) * 0.12, -0.8, 0.8)
    this.noise({ t, dur: 0.26, peak: 0.18, filter: 'bandpass', freq: 520, to: 190, q: 0.8, attack: 0.02, pan, dest: g.envBus })
    this.noise({ t: t + 0.09, dur: 0.16, peak: 0.11, filter: 'bandpass', freq: 1200, to: 420, q: 1.1, attack: 0.03, pan, dest: g.envBus, bright: true })
    this.noise({ t: t + 0.22, dur: 0.09, peak: 0.075, filter: 'highpass', freq: 2400, q: 0.7, attack: 0.002, pan, dest: g.envBus, bright: true })
  }

  private wingFlap(x: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((x - px) * 0.12, -0.8, 0.8)
    for (let i = 0; i < 4; i++) {
      this.noise({ t: t + i * 0.085, dur: 0.07, peak: 0.11 - i * 0.018, filter: 'bandpass', freq: 420, to: 240, q: 1.1, attack: 0.012, pan, dest: g.envBus })
    }
  }

  // --- recurring domestic voices ---

  private chirp(now: number, w: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.01
    const pan = (Math.random() * 2 - 1) * 0.7
    const f = 2300 + Math.random() * 900
    const n = 2 + (Math.random() < 0.45 ? 1 : 0)
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.13
      this.tone({ type: 'sine', freq: f * (0.92 + 0.1 * i), to: f * (1.28 + 0.08 * i), t: tt, dur: i === n - 1 ? 0.11 : 0.06, peak: 0.06 * w, attack: 0.008, ramp: 0.045, pan, dest: g.outBus })
      if (i === n - 1) this.tone({ type: 'sine', freq: f * 1.52, to: f * 0.98, t: tt + 0.09, dur: 0.09, peak: 0.036 * w, attack: 0.006, ramp: 0.06, pan, dest: g.outBus })
    }
  }

  private footstep(w: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.01
    const pan = clamp(-0.5 - px * 0.04, -0.85, 0.1)
    const sk = 0.9 + Math.random() * 0.2
    this.tone({ type: 'sine', freq: 108 * sk, to: 46, t, dur: 0.1, peak: 0.13 * w, attack: 0.004, ramp: 0.05, pan, dest: g.outBus })
    this.noise({ t, dur: 0.07, peak: 0.06 * w, filter: 'bandpass', freq: 540 * sk, to: 240, q: 0.9, attack: 0.004, pan, dest: g.outBus })
    this.noise({ t: t + 0.03, dur: 0.05, peak: 0.03 * w, filter: 'bandpass', freq: 1700, q: 1.4, attack: 0.012, pan, dest: g.outBus, bright: true })
  }

  private clock(w: number, now: number): void {
    const g = this.g
    if (!g) return
    this.clockAlt = !this.clockAlt
    const f = this.clockAlt ? 1900 : 1500
    const t = now + 0.01
    const lvl = Math.max(0.25, w)
    this.tone({ type: 'square', freq: f, t, dur: 0.02, peak: 0.04 * lvl, attack: 0.001, filter: { type: 'bandpass', freq: f, q: 7 }, pan: 0.32, dest: g.envBus, reverb: 0.1 })
    this.noise({ t, dur: 0.012, peak: 0.035 * lvl, filter: 'bandpass', freq: 3000, q: 2.5, attack: 0.001, pan: 0.32, dest: g.envBus, bright: true })
    this.tone({ type: 'sine', freq: f * 0.42, t, dur: 0.035, peak: 0.022 * lvl, attack: 0.002, pan: 0.32, dest: g.envBus })
  }

  private bubble(w: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.01
    const pan = clamp(-0.34 - px * 0.05, -0.85, 0.15)
    const k = 0.85 + Math.random() * 0.3
    this.tone({ type: 'sine', freq: 150 * k, to: 68 * k, t, dur: 0.09, peak: 0.055 * w, attack: 0.006, ramp: 0.05, pan, dest: g.envBus })
    if (Math.random() < 0.5) this.tone({ type: 'sine', freq: 190 * k, to: 84 * k, t: t + 0.07, dur: 0.08, peak: 0.035 * w, attack: 0.006, ramp: 0.04, pan, dest: g.envBus })
  }

  private clink(w: number, px: number, now: number, side: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.01
    const pan = clamp(side - px * 0.05, -0.85, 0.85)
    const ceramic = Math.random() < 0.6
    const k = 0.94 + Math.random() * 0.14
    const f1 = ceramic ? 1850 : 1280
    const f2 = ceramic ? 2790 : 2460
    const f3 = ceramic ? 4120 : 3610
    this.tone({ type: 'sine', freq: f1 * k, t, dur: 0.14, peak: 0.055 * w, attack: 0.001, pan, dest: g.envBus, reverb: 0.14 })
    this.tone({ type: 'sine', freq: f2 * k, t, dur: 0.09, peak: 0.036 * w, attack: 0.001, pan, dest: g.envBus, reverb: 0.12 })
    this.tone({ type: 'sine', freq: f3 * k, t, dur: 0.06, peak: 0.02 * w, attack: 0.001, pan, dest: g.envBus, reverb: 0.1 })
    this.noise({ t, dur: 0.03, peak: 0.03 * w, filter: 'highpass', freq: 3800, q: 0.6, attack: 0.001, pan, dest: g.envBus, bright: true })
    if (Math.random() < 0.45) this.tone({ type: 'sine', freq: f1 * k * 1.5, t: t + 0.07, dur: 0.08, peak: 0.026 * w, attack: 0.001, pan: clamp(pan + 0.1, -0.9, 0.9), dest: g.envBus, reverb: 0.12 })
  }

  private slosh(w: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((Math.random() < 0.5 ? -0.4 : 0.4) - px * 0.05, -0.85, 0.85)
    const up = Math.random() < 0.5
    this.noise({ t, dur: 0.3, peak: 0.1 * w, filter: 'bandpass', freq: up ? 420 : 1050, to: up ? 1050 : 420, q: 1.1, attack: 0.05, pan, dest: g.envBus })
    this.noise({ t: t + 0.03, dur: 0.2, peak: 0.04 * w, filter: 'bandpass', freq: 1900, to: 1300, q: 2.2, attack: 0.04, pan, dest: g.envBus, bright: true })
    this.tone({ type: 'sine', freq: 360, to: 740, t: t + 0.08, dur: 0.07, peak: 0.028 * w, attack: 0.01, ramp: 0.05, pan, dest: g.envBus })
  }

  private wring(w: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp(0.36 - px * 0.05, -0.6, 0.85)
    this.noise({ t, dur: 0.4, peak: 0.07 * w, filter: 'bandpass', freq: 720, to: 260, q: 0.8, attack: 0.09, pan, dest: g.envBus })
    this.tone({ type: 'sine', freq: 620, to: 1250, t: t + 0.34, dur: 0.06, peak: 0.04 * w, attack: 0.004, ramp: 0.035, pan, dest: g.envBus })
    this.tone({ type: 'sine', freq: 760, to: 1500, t: t + 0.47, dur: 0.055, peak: 0.026 * w, attack: 0.004, ramp: 0.03, pan: pan - 0.08, dest: g.envBus })
  }

  private slurp(w: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.012
    const pan = clamp((Math.random() < 0.5 ? -0.3 : 0.3) - px * 0.05, -0.8, 0.8)
    const dur = 0.24 + Math.random() * 0.12
    this.noise({ t, dur, peak: 0.09 * w, filter: 'bandpass', freq: 820, to: 2900, q: 3.4, attack: 0.07, pan, dest: g.envBus, bright: true, reverb: 0.08 })
    this.noise({ t: t + 0.01, dur: dur * 0.85, peak: 0.055 * w, filter: 'bandpass', freq: 480, to: 1500, q: 1.5, attack: 0.05, pan, dest: g.envBus })
    this.tone({ type: 'sine', freq: 310, to: 700, t: t + 0.03, dur: 0.14, peak: 0.028 * w, attack: 0.03, ramp: 0.1, pan, dest: g.envBus })
    this.noise({ t: t + dur + 0.02, dur: 0.03, peak: 0.05 * w, filter: 'bandpass', freq: 1400, q: 2.5, attack: 0.002, pan, dest: g.envBus, bright: true })
  }

  private gurgle(w: number, px: number, now: number): void {
    const g = this.g
    if (!g) return
    const t = now + 0.01
    const pan = clamp(-px * 0.05 + (Math.random() - 0.5) * 0.4, -0.6, 0.6)
    this.tone({ type: 'sine', freq: 230, to: 540, t, dur: 0.09, peak: 0.034 * w, attack: 0.012, ramp: 0.06, pan, dest: g.envBus })
    this.tone({ type: 'sine', freq: 420, to: 205, t: t + 0.1, dur: 0.08, peak: 0.024 * w, attack: 0.012, ramp: 0.05, pan: clamp(pan + 0.12, -0.7, 0.7), dest: g.envBus })
  }

  private drip(w: number, now: number): void {
    const g = this.g
    if (!g) return
    this.tone({ type: 'sine', freq: 860, to: 1600, t: now + 0.01, dur: 0.055, peak: 0.05 * w, attack: 0.003, ramp: 0.035, pan: 0.26, dest: g.envBus, reverb: 0.12 })
  }

  private flyby(pan: number, now: number): void {
    const g = this.g
    if (!g) return
    const dir = pan >= 0 ? -1 : 1
    this.noise({ t: now + 0.012, dur: 0.34, peak: 0.12, filter: 'bandpass', freq: 520, to: 2200, q: 1.1, attack: 0.07, pan: clamp(pan, -0.9, 0.9), panTo: clamp(dir * 0.85, -0.9, 0.9), dest: g.envBus })
  }

  private build(): void {
    if (typeof AudioContext === 'undefined') return
    let ctx: AudioContext
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' })
    } catch {
      return
    }
    const now = ctx.currentTime

    const master = ctx.createGain()
    master.gain.setValueAtTime(0, now)
    master.gain.linearRampToValueAtTime(this.muted ? 0 : MASTER_LEVEL, now + 0.35)
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -10
    comp.knee.value = 12
    comp.ratio.value = 3.5
    comp.attack.value = 0.005
    comp.release.value = 0.24
    master.connect(comp)
    comp.connect(ctx.destination)

    const sfxBus = ctx.createGain()
    sfxBus.gain.value = 0.9
    sfxBus.connect(master)
    // Music sits low and passes through its own limiter so the insect voices and cues stay on top.
    const musicBus = ctx.createGain()
    musicBus.gain.value = MUSIC_LEVEL
    const musicLimit = ctx.createDynamicsCompressor()
    musicLimit.threshold.value = -16
    musicLimit.knee.value = 10
    musicLimit.ratio.value = 5
    musicLimit.attack.value = 0.004
    musicLimit.release.value = 0.2
    musicBus.connect(musicLimit)
    musicLimit.connect(master)

    const reverbIn = ctx.createGain()
    reverbIn.gain.value = 1
    const conv = ctx.createConvolver()
    conv.buffer = makeReverbIR(ctx, 1.7, 2.4)
    const reverbOut = ctx.createGain()
    reverbOut.gain.value = 0.35
    reverbIn.connect(conv)
    conv.connect(reverbOut)
    reverbOut.connect(master)
    const sfxSend = ctx.createGain()
    sfxSend.gain.value = 0.25
    sfxBus.connect(sfxSend)
    sfxSend.connect(reverbIn)
    const musicSend = ctx.createGain()
    musicSend.gain.value = 0.2
    musicBus.connect(musicSend)
    musicSend.connect(reverbIn)

    const echoIn = ctx.createGain()
    echoIn.gain.value = 1
    echoIn.connect(musicBus)
    const echo = ctx.createDelay(1)
    echo.delayTime.value = STEP * 3
    const echoTone = ctx.createBiquadFilter()
    echoTone.type = 'lowpass'
    echoTone.frequency.value = 2400
    const echoFb = ctx.createGain()
    echoFb.gain.value = 0.26
    const echoOut = ctx.createGain()
    echoOut.gain.value = 0.32
    echoIn.connect(echo)
    echo.connect(echoTone)
    echoTone.connect(echoFb)
    echoFb.connect(echo)
    echoTone.connect(echoOut)
    echoOut.connect(musicBus)

    const noise = makeNoise(ctx, 3)
    const air = makeAir(ctx, 2)
    const sources: AudioScheduledSourceNode[] = []

    const buzzSum = ctx.createGain()
    buzzSum.gain.value = 0.9
    const buzzPan = ctx.createStereoPanner()
    buzzSum.connect(buzzPan)
    buzzPan.connect(sfxBus)
    const panLfo = ctx.createOscillator()
    panLfo.type = 'sine'
    panLfo.frequency.value = 0.11
    const panDepth = ctx.createGain()
    panDepth.gain.value = 0.28
    panLfo.connect(panDepth)
    panDepth.connect(buzzPan.pan)

    // Mosquito: high, thin, nasal whine with fast wing flutter and a light jittery vibrato.
    const mWave = makeMosquitoWave(ctx)
    const m1 = ctx.createOscillator()
    m1.setPeriodicWave(mWave)
    m1.frequency.value = 392
    m1.detune.value = -5
    const m2 = ctx.createOscillator()
    m2.setPeriodicWave(mWave)
    m2.frequency.value = 395
    m2.detune.value = 6
    const m2g = ctx.createGain()
    m2g.gain.value = 0.65
    m2.connect(m2g)
    const mMix = ctx.createGain()
    mMix.gain.value = 0.45
    m1.connect(mMix)
    m2g.connect(mMix)
    const mHigh = ctx.createBiquadFilter()
    mHigh.type = 'highpass'
    mHigh.frequency.value = 330
    mHigh.Q.value = 0.7
    const mPeak = ctx.createBiquadFilter()
    mPeak.type = 'peaking'
    mPeak.frequency.value = 1900
    mPeak.Q.value = 1.1
    mPeak.gain.value = 6
    const mFilter = ctx.createBiquadFilter()
    mFilter.type = 'lowpass'
    mFilter.frequency.value = 3400
    mFilter.Q.value = 0.8
    mMix.connect(mHigh)
    mHigh.connect(mPeak)
    mPeak.connect(mFilter)
    const mAm = ctx.createGain()
    mAm.gain.value = 0.64
    mFilter.connect(mAm)
    const mFlutter = ctx.createOscillator()
    mFlutter.type = 'sine'
    mFlutter.frequency.value = 20
    const mFlutterDepth = ctx.createGain()
    mFlutterDepth.gain.value = 0.28
    mFlutter.connect(mFlutterDepth)
    mFlutterDepth.connect(mAm.gain)
    const mFlutWob = ctx.createOscillator()
    mFlutWob.type = 'sine'
    mFlutWob.frequency.value = 0.7
    const mFlutWobDepth = ctx.createGain()
    mFlutWobDepth.gain.value = 2.5
    mFlutWob.connect(mFlutWobDepth)
    mFlutWobDepth.connect(mFlutter.frequency)
    const mVib = ctx.createOscillator()
    mVib.type = 'sine'
    mVib.frequency.value = 5.3
    const mVibDepth = ctx.createGain()
    mVibDepth.gain.value = 3
    mVib.connect(mVibDepth)
    mVibDepth.connect(m1.frequency)
    mVibDepth.connect(m2.frequency)
    const mLevel = ctx.createGain()
    mLevel.gain.value = 0.0001
    mAm.connect(mLevel)
    mLevel.connect(buzzSum)

    // Bee: low saw pair plus sub octave through a warm lowpass and throat formant, slow heavy throb.
    const b1 = ctx.createOscillator()
    b1.type = 'sawtooth'
    b1.frequency.value = 138
    b1.detune.value = -4
    const b2 = ctx.createOscillator()
    b2.type = 'sawtooth'
    b2.frequency.value = 139.5
    b2.detune.value = 7
    const b2g = ctx.createGain()
    b2g.gain.value = 0.6
    b2.connect(b2g)
    const bSub = ctx.createOscillator()
    bSub.type = 'triangle'
    bSub.frequency.value = 69
    const bSubG = ctx.createGain()
    bSubG.gain.value = 0.55
    bSub.connect(bSubG)
    const bMix = ctx.createGain()
    bMix.gain.value = 0.5
    b1.connect(bMix)
    b2g.connect(bMix)
    bSubG.connect(bMix)
    const bBody = ctx.createBiquadFilter()
    bBody.type = 'peaking'
    bBody.frequency.value = 390
    bBody.Q.value = 0.9
    bBody.gain.value = 6
    const bFilter = ctx.createBiquadFilter()
    bFilter.type = 'lowpass'
    bFilter.frequency.value = 800
    bFilter.Q.value = 0.9
    bMix.connect(bBody)
    bBody.connect(bFilter)
    const bAm = ctx.createGain()
    bAm.gain.value = 0.68
    bFilter.connect(bAm)
    const bThrob = ctx.createOscillator()
    bThrob.type = 'sine'
    bThrob.frequency.value = 6.4
    const bThrobDepth = ctx.createGain()
    bThrobDepth.gain.value = 0.28
    bThrob.connect(bThrobDepth)
    bThrobDepth.connect(bAm.gain)
    const bWob = ctx.createOscillator()
    bWob.type = 'sine'
    bWob.frequency.value = 2.1
    const bWobbleDepth = ctx.createGain()
    bWobbleDepth.gain.value = 1.8
    bWob.connect(bWobbleDepth)
    bWobbleDepth.connect(b1.frequency)
    bWobbleDepth.connect(b2.frequency)
    bWobbleDepth.connect(bSub.frequency)
    const bBreath = ctx.createOscillator()
    bBreath.type = 'sine'
    bBreath.frequency.value = 0.8
    const bBreathDepth = ctx.createGain()
    bBreathDepth.gain.value = 90
    bBreath.connect(bBreathDepth)
    bBreathDepth.connect(bFilter.frequency)
    const bLevel = ctx.createGain()
    bLevel.gain.value = 0.0001
    bAm.connect(bLevel)
    bLevel.connect(buzzSum)

    // Wind: band-limited rush, low rumble and airy hiss whose pitch rises with speed (doppler colour).
    const windPan = ctx.createStereoPanner()
    windPan.connect(sfxBus)
    const windPanLfo = ctx.createOscillator()
    windPanLfo.type = 'sine'
    windPanLfo.frequency.value = 0.17
    const windPanDepth = ctx.createGain()
    windPanDepth.gain.value = 0.24
    windPanLfo.connect(windPanDepth)
    windPanDepth.connect(windPan.pan)
    const windSrc = ctx.createBufferSource()
    windSrc.buffer = noise
    windSrc.loop = true
    windSrc.playbackRate.value = 0.72
    const windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 240
    windFilter.Q.value = 0.55
    const windGain = ctx.createGain()
    windGain.gain.value = 0.0001
    windSrc.connect(windFilter)
    windFilter.connect(windGain)
    windGain.connect(windPan)
    const windHiss = ctx.createBiquadFilter()
    windHiss.type = 'highpass'
    windHiss.frequency.value = 3000
    windHiss.Q.value = 0.5
    const windHissGain = ctx.createGain()
    windHissGain.gain.value = 0.0001
    windSrc.connect(windHiss)
    windHiss.connect(windHissGain)
    windHissGain.connect(windPan)
    const windLow = ctx.createBiquadFilter()
    windLow.type = 'lowpass'
    windLow.frequency.value = 170
    windLow.Q.value = 0.6
    const windLowGain = ctx.createGain()
    windLowGain.gain.value = 0.0001
    windSrc.connect(windLow)
    windLow.connect(windLowGain)
    windLowGain.connect(windPan)
    const windReso = ctx.createBiquadFilter()
    windReso.type = 'bandpass'
    windReso.frequency.value = 340
    windReso.Q.value = 2.2
    const windResoGain = ctx.createGain()
    windResoGain.gain.value = 0.0001
    windSrc.connect(windReso)
    windReso.connect(windResoGain)
    windResoGain.connect(windPan)

    // Boost: band-limited noise whoosh plus a soft rising whir.
    const boostSrc = ctx.createBufferSource()
    boostSrc.buffer = noise
    boostSrc.loop = true
    boostSrc.playbackRate.value = 1.25
    const boostFilter = ctx.createBiquadFilter()
    boostFilter.type = 'bandpass'
    boostFilter.frequency.value = 600
    boostFilter.Q.value = 0.9
    const boostGain = ctx.createGain()
    boostGain.gain.value = 0.0001
    boostSrc.connect(boostFilter)
    boostFilter.connect(boostGain)
    boostGain.connect(sfxBus)
    const boostOsc = ctx.createOscillator()
    boostOsc.type = 'triangle'
    boostOsc.frequency.value = 85
    const boostOscFilter = ctx.createBiquadFilter()
    boostOscFilter.type = 'lowpass'
    boostOscFilter.frequency.value = 480
    const boostOscGain = ctx.createGain()
    boostOscGain.gain.value = 0.0001
    boostOsc.connect(boostOscFilter)
    boostOscFilter.connect(boostOscGain)
    boostOscGain.connect(sfxBus)

    // --- Environment layer: one faded bus, persistent zone beds and one rival voice. All nodes are fixed at build. ---
    const envBus = ctx.createGain()
    envBus.gain.value = 0
    envBus.connect(master)

    // Outdoor air (breeze, leaf rustle, cicada shimmer) is summed BEFORE outLP so the house seal muffles every outdoor source together.
    const outBus = ctx.createGain()
    outBus.gain.value = 1
    const outLP = ctx.createBiquadFilter()
    outLP.type = 'lowpass'
    outLP.frequency.value = 5200
    outLP.Q.value = 0.45
    const outGain = ctx.createGain()
    outGain.gain.value = 0.23
    outBus.connect(outLP)
    outLP.connect(outGain)
    outGain.connect(envBus)

    const outSrc = ctx.createBufferSource()
    outSrc.buffer = noise
    outSrc.loop = true
    outSrc.playbackRate.value = 0.8
    const breeze = ctx.createBiquadFilter()
    breeze.type = 'bandpass'
    breeze.frequency.value = 380
    breeze.Q.value = 0.55
    const breezeGain = ctx.createGain()
    breezeGain.gain.value = 0.75
    outSrc.connect(breeze)
    breeze.connect(breezeGain)
    breezeGain.connect(outBus)
    const rustle = ctx.createBiquadFilter()
    rustle.type = 'bandpass'
    rustle.frequency.value = 2600
    rustle.Q.value = 0.9
    const rustleGain = ctx.createGain()
    rustleGain.gain.value = 0.3
    outSrc.connect(rustle)
    rustle.connect(rustleGain)
    rustleGain.connect(outBus)

    const cicadaSrc = ctx.createBufferSource()
    cicadaSrc.buffer = air
    cicadaSrc.loop = true
    cicadaSrc.playbackRate.value = 1
    const cicadaBP = ctx.createBiquadFilter()
    cicadaBP.type = 'bandpass'
    cicadaBP.frequency.value = 4800
    cicadaBP.Q.value = 4.5
    const cicadaGain = ctx.createGain()
    cicadaGain.gain.value = 0.42
    cicadaSrc.connect(cicadaBP)
    cicadaBP.connect(cicadaGain)
    cicadaGain.connect(outBus)
    const cicadaLfo = ctx.createOscillator()
    cicadaLfo.type = 'sine'
    cicadaLfo.frequency.value = 52
    const cicadaDepth = ctx.createGain()
    cicadaDepth.gain.value = 0.18
    cicadaLfo.connect(cicadaDepth)
    cicadaDepth.connect(cicadaGain.gain)

    // Indoor room tone, ceiling fan and the napping resident's slow breathing swell.
    const roomSrc = ctx.createBufferSource()
    roomSrc.buffer = noise
    roomSrc.loop = true
    roomSrc.playbackRate.value = 0.55
    const roomLP = ctx.createBiquadFilter()
    roomLP.type = 'lowpass'
    roomLP.frequency.value = 320
    roomLP.Q.value = 0.5
    const roomGain = ctx.createGain()
    roomGain.gain.value = 0.0001
    roomSrc.connect(roomLP)
    roomLP.connect(roomGain)
    roomGain.connect(envBus)

    const fanOsc = ctx.createOscillator()
    fanOsc.type = 'sawtooth'
    fanOsc.frequency.value = 47
    const fanLP = ctx.createBiquadFilter()
    fanLP.type = 'lowpass'
    fanLP.frequency.value = 210
    fanLP.Q.value = 0.7
    const fanPan = ctx.createStereoPanner()
    fanPan.pan.value = -0.12
    const fanGain = ctx.createGain()
    fanGain.gain.value = 0.0001
    fanOsc.connect(fanLP)
    fanLP.connect(fanGain)
    fanGain.connect(fanPan)
    fanPan.connect(envBus)

    const napSrc = ctx.createBufferSource()
    napSrc.buffer = noise
    napSrc.loop = true
    napSrc.playbackRate.value = 0.5
    const napBP = ctx.createBiquadFilter()
    napBP.type = 'bandpass'
    napBP.frequency.value = 300
    napBP.Q.value = 1.6
    const napMod = ctx.createGain()
    napMod.gain.value = 0.42
    const napLfo = ctx.createOscillator()
    napLfo.type = 'sine'
    napLfo.frequency.value = 0.235
    const napLfoDepth = ctx.createGain()
    napLfoDepth.gain.value = 0.3
    napLfo.connect(napLfoDepth)
    napLfoDepth.connect(napMod.gain)
    const napPan = ctx.createStereoPanner()
    napPan.pan.value = -0.42
    const napGain = ctx.createGain()
    napGain.gain.value = 0.0001
    napSrc.connect(napBP)
    napBP.connect(napMod)
    napMod.connect(napGain)
    napGain.connect(napPan)
    napPan.connect(envBus)

    // Kitchen simmer hiss, laundry tub bed, wash-house water, creek and market murmur.
    const kitchenSrc = ctx.createBufferSource()
    kitchenSrc.buffer = air
    kitchenSrc.loop = true
    kitchenSrc.playbackRate.value = 0.9
    const kitchenHP = ctx.createBiquadFilter()
    kitchenHP.type = 'highpass'
    kitchenHP.frequency.value = 2800
    kitchenHP.Q.value = 0.5
    const kitchenGain = ctx.createGain()
    kitchenGain.gain.value = 0.0001
    kitchenSrc.connect(kitchenHP)
    kitchenHP.connect(kitchenGain)
    kitchenGain.connect(envBus)

    const laundrySrc = ctx.createBufferSource()
    laundrySrc.buffer = noise
    laundrySrc.loop = true
    laundrySrc.playbackRate.value = 0.85
    const laundryBP = ctx.createBiquadFilter()
    laundryBP.type = 'bandpass'
    laundryBP.frequency.value = 760
    laundryBP.Q.value = 0.65
    const laundryGain = ctx.createGain()
    laundryGain.gain.value = 0.0001
    laundrySrc.connect(laundryBP)
    laundryBP.connect(laundryGain)
    laundryGain.connect(envBus)

    const sinkSrc = ctx.createBufferSource()
    sinkSrc.buffer = noise
    sinkSrc.loop = true
    sinkSrc.playbackRate.value = 1
    const sinkBP = ctx.createBiquadFilter()
    sinkBP.type = 'bandpass'
    sinkBP.frequency.value = 1500
    sinkBP.Q.value = 0.8
    const sinkGain = ctx.createGain()
    sinkGain.gain.value = 0.0001
    sinkSrc.connect(sinkBP)
    sinkBP.connect(sinkGain)
    sinkGain.connect(envBus)

    const creekSrc = ctx.createBufferSource()
    creekSrc.buffer = noise
    creekSrc.loop = true
    creekSrc.playbackRate.value = 1.1
    const creekBP = ctx.createBiquadFilter()
    creekBP.type = 'bandpass'
    creekBP.frequency.value = 860
    creekBP.Q.value = 0.8
    const creekHi = ctx.createBiquadFilter()
    creekHi.type = 'bandpass'
    creekHi.frequency.value = 2500
    creekHi.Q.value = 1.3
    const creekHiMix = ctx.createGain()
    creekHiMix.gain.value = 0.35
    const creekGain = ctx.createGain()
    creekGain.gain.value = 0.0001
    creekSrc.connect(creekBP)
    creekBP.connect(creekGain)
    creekSrc.connect(creekHi)
    creekHi.connect(creekHiMix)
    creekHiMix.connect(creekGain)
    creekGain.connect(envBus)
    const creekLfo = ctx.createOscillator()
    creekLfo.type = 'sine'
    creekLfo.frequency.value = 0.41
    const creekLfoDepth = ctx.createGain()
    creekLfoDepth.gain.value = 240
    creekLfo.connect(creekLfoDepth)
    creekLfoDepth.connect(creekBP.frequency)
    const creekLfo2 = ctx.createOscillator()
    creekLfo2.type = 'sine'
    creekLfo2.frequency.value = 0.63
    const creekLfo2Depth = ctx.createGain()
    creekLfo2Depth.gain.value = 260
    creekLfo2.connect(creekLfo2Depth)
    creekLfo2Depth.connect(creekHi.frequency)

    const marketSrc = ctx.createBufferSource()
    marketSrc.buffer = noise
    marketSrc.loop = true
    marketSrc.playbackRate.value = 0.6
    const marketBP = ctx.createBiquadFilter()
    marketBP.type = 'bandpass'
    marketBP.frequency.value = 330
    marketBP.Q.value = 0.45
    const marketMod = ctx.createGain()
    marketMod.gain.value = 0.45
    const marketLfo = ctx.createOscillator()
    marketLfo.type = 'sine'
    marketLfo.frequency.value = 0.17
    const marketLfoDepth = ctx.createGain()
    marketLfoDepth.gain.value = 0.28
    marketLfo.connect(marketLfoDepth)
    marketLfoDepth.connect(marketMod.gain)
    const marketGain = ctx.createGain()
    marketGain.gain.value = 0.0001
    marketSrc.connect(marketBP)
    marketBP.connect(marketMod)
    marketMod.connect(marketGain)
    marketGain.connect(envBus)

    // Rival insect voice: same two timbres as the player mount, pan + Doppler driven per frame by environment().
    const rivalWave = makeMosquitoWave(ctx)
    const rivalOscA = ctx.createOscillator()
    rivalOscA.type = 'sawtooth'
    rivalOscA.frequency.value = 138
    const rivalOscB = ctx.createOscillator()
    rivalOscB.type = 'sawtooth'
    rivalOscB.frequency.value = 139.5
    const rivalOscBG = ctx.createGain()
    rivalOscBG.gain.value = 0.6
    rivalOscB.connect(rivalOscBG)
    const rivalSub = ctx.createOscillator()
    rivalSub.type = 'triangle'
    rivalSub.frequency.value = 69
    // Fresh graphs start in the mosquito timbre so a mosquito rival never needs a first-frame switch.
    rivalOscA.setPeriodicWave(rivalWave)
    rivalOscB.setPeriodicWave(rivalWave)
    const rivalSubGain = ctx.createGain()
    rivalSubGain.gain.value = 0.0001
    rivalSub.connect(rivalSubGain)
    const rivalMix = ctx.createGain()
    rivalMix.gain.value = 0.5
    rivalOscA.connect(rivalMix)
    rivalOscBG.connect(rivalMix)
    rivalSubGain.connect(rivalMix)
    const rivalLP = ctx.createBiquadFilter()
    rivalLP.type = 'lowpass'
    rivalLP.frequency.value = 900
    rivalLP.Q.value = 0.8
    const rivalGain = ctx.createGain()
    rivalGain.gain.value = 0.0001
    const rivalPan = ctx.createStereoPanner()
    rivalPan.pan.value = 0
    rivalMix.connect(rivalLP)
    rivalLP.connect(rivalGain)
    rivalGain.connect(rivalPan)
    rivalPan.connect(envBus)

    // Biological mount layer: tracheal breath hiss, chitin rustle and a gut resonance that thicken with speed; heartbeat is scheduled in tick().
    const bioSrc = ctx.createBufferSource()
    bioSrc.buffer = air
    bioSrc.loop = true
    bioSrc.playbackRate.value = 0.7
    const breathBP = ctx.createBiquadFilter()
    breathBP.type = 'bandpass'
    breathBP.frequency.value = 500
    breathBP.Q.value = 1.1
    const breathGain = ctx.createGain()
    breathGain.gain.value = 0.0001
    bioSrc.connect(breathBP)
    breathBP.connect(breathGain)
    breathGain.connect(sfxBus)
    const chitinBP = ctx.createBiquadFilter()
    chitinBP.type = 'bandpass'
    chitinBP.frequency.value = 1750
    chitinBP.Q.value = 2.2
    const chitinGain = ctx.createGain()
    chitinGain.gain.value = 0.0001
    bioSrc.connect(chitinBP)
    chitinBP.connect(chitinGain)
    chitinGain.connect(sfxBus)
    const gutOsc = ctx.createOscillator()
    gutOsc.type = 'triangle'
    gutOsc.frequency.value = 60
    const gutGain = ctx.createGain()
    gutGain.gain.value = 0.0001
    gutOsc.connect(gutGain)
    gutGain.connect(sfxBus)

    m1.start(now)
    m2.start(now)
    mFlutter.start(now)
    mFlutWob.start(now)
    mVib.start(now)
    b1.start(now)
    b2.start(now)
    bSub.start(now)
    bThrob.start(now)
    bWob.start(now)
    bBreath.start(now)
    panLfo.start(now)
    windPanLfo.start(now)
    windSrc.start(now, Math.random() * 2)
    boostSrc.start(now, Math.random() * 2)
    boostOsc.start(now)
    outSrc.start(now, Math.random())
    cicadaSrc.start(now, Math.random())
    cicadaLfo.start(now)
    roomSrc.start(now, Math.random())
    fanOsc.start(now)
    napSrc.start(now, Math.random())
    napLfo.start(now)
    kitchenSrc.start(now, Math.random())
    laundrySrc.start(now, Math.random())
    sinkSrc.start(now, Math.random())
    creekSrc.start(now, Math.random())
    creekLfo.start(now)
    creekLfo2.start(now)
    marketSrc.start(now, Math.random())
    marketLfo.start(now)
    rivalOscA.start(now)
    rivalOscB.start(now)
    rivalSub.start(now)
    bioSrc.start(now, Math.random())
    gutOsc.start(now)
    sources.push(
      m1, m2, mFlutter, mFlutWob, mVib, b1, b2, bSub, bThrob, bWob, bBreath, panLfo, windPanLfo, windSrc, boostSrc, boostOsc,
      outSrc, cicadaSrc, cicadaLfo, roomSrc, fanOsc, napSrc, napLfo, kitchenSrc, laundrySrc, sinkSrc, creekSrc, creekLfo, creekLfo2,
      marketSrc, marketLfo, rivalOscA, rivalOscB, rivalSub, bioSrc, gutOsc,
    )

    this.g = {
      ctx,
      master,
      sfxBus,
      musicBus,
      reverbIn,
      echoIn,
      noise,
      air,
      mosqFreq: [m1.frequency, m2.frequency],
      mosqFlutterFreq: mFlutter.frequency,
      mosqFlutterDepth: mFlutterDepth,
      mosqVibDepth: mVibDepth,
      mosqFilter: mFilter,
      mosqHigh: mHigh,
      mosqLevel: mLevel,
      beeFreq: [b1.frequency, b2.frequency, bSub.frequency],
      beeThrobFreq: bThrob.frequency,
      beeThrobDepth: bThrobDepth,
      beeWobbleDepth: bWobbleDepth,
      beeFilter: bFilter,
      beeLevel: bLevel,
      windSrc,
      windFilter,
      windReso,
      windGain,
      windHissGain,
      windLowGain,
      windResoGain,
      boostFilter,
      boostGain,
      boostOsc,
      boostOscGain,
      sources,
      envBus,
      outBus,
      outLP,
      outGain,
      roomGain,
      fanGain,
      fanPan,
      napGain,
      napPan,
      kitchenGain,
      laundryGain,
      sinkGain,
      creekBP,
      creekGain,
      marketGain,
      rivalOsc: [rivalOscA, rivalOscB],
      rivalSub,
      rivalSubGain,
      rivalWave,
      rivalLP,
      rivalGain,
      rivalPan,
      breathBP,
      breathGain,
      chitinBP,
      chitinGain,
      gutOsc,
      gutGain,
    }
    this.noteTime = now + 0.12
    this.step = 0
    this.cycle = 0
    this.lastS = -1
    this.lastT = -1
    this.lastAct = -1
    this.heartNext = now + 0.3
    this.apply(true)
    this.timer = setInterval(() => this.tick(), SCHED_MS)
  }

  private apply(force: boolean): void {
    const g = this.g
    if (!g) return
    const ctx = g.ctx
    if (ctx.state === 'closed') return
    const s = clamp((this.speed - 22) / 23, 0, 1)
    const w = Math.pow(s, 1.5)
    const boostK = this.boosting ? 1 : 0
    const bee = this.bee
    const act = this.speed > 0 ? 1 : 0
    const now = ctx.currentTime
    if (
      !force &&
      Math.abs(s - this.lastS) < 0.006 &&
      this.boosting === this.lastBoost &&
      bee === this.lastMount &&
      act === this.lastAct &&
      now - this.lastT < 0.3
    ) {
      return
    }
    this.lastS = s
    this.lastBoost = this.boosting
    this.lastMount = bee
    this.lastAct = act
    this.lastT = now

    // Mosquito: speed lifts pitch, flutter rate and brightness; boost adds a short upward kick.
    const mf = this.species==='dragonfly'?218+105*s+27*boostK:392 + 132 * s + 38 * boostK
    g.mosqFreq[0].setTargetAtTime(mf * 0.997, now, 0.13)
    g.mosqFreq[1].setTargetAtTime(mf * 1.006, now, 0.13)
    g.mosqFlutterFreq.setTargetAtTime(19 + 10 * s + 3 * boostK, now, 0.16)
    g.mosqFlutterDepth.gain.setTargetAtTime(0.26 + 0.13 * s + 0.04 * boostK, now, 0.14)
    g.mosqVibDepth.gain.setTargetAtTime(2.5 + 4.5 * s + 1.5 * boostK, now, 0.16)
    g.mosqFilter.frequency.setTargetAtTime(3200 + 1700 * s + 600 * boostK, now, 0.14)
    g.mosqHigh.frequency.setTargetAtTime(300 + 180 * s, now, 0.16)
    g.mosqLevel.gain.setTargetAtTime(bee ? 0.0001 : 0.115 + 0.095 * s + 0.045 * boostK, now, 0.085)

    // Bee: lower and slower, with the throb deepening and the filter opening as it accelerates.
    const bf = this.species==='hornet'?93+65*s+24*boostK:136 + 44 * s + 11 * boostK
    g.beeFreq[0].setTargetAtTime(bf * 0.998, now, 0.16)
    g.beeFreq[1].setTargetAtTime(bf * 1.006, now, 0.16)
    g.beeFreq[2].setTargetAtTime(bf * 0.5, now, 0.16)
    g.beeThrobFreq.setTargetAtTime(6.2 + 2.6 * s + 0.8 * boostK, now, 0.18)
    g.beeThrobDepth.gain.setTargetAtTime(0.24 + 0.08 * s + 0.04 * boostK, now, 0.16)
    g.beeWobbleDepth.gain.setTargetAtTime(1.6 + 2.6 * s + 0.8 * boostK, now, 0.2)
    g.beeFilter.frequency.setTargetAtTime(760 + 760 * s + 260 * boostK, now, 0.16)
    g.beeLevel.gain.setTargetAtTime(bee ? 0.17 + 0.095 * s + 0.04 * boostK : 0.0001, now, 0.085)

    // Wind rush grows with speed and boost; noise playback rate rises for a doppler-like brightening.
    g.windSrc.playbackRate.setTargetAtTime(0.72 + 0.62 * s + 0.22 * boostK, now, 0.12)
    g.windFilter.frequency.setTargetAtTime(230 + 1500 * s + 420 * boostK, now, 0.13)
    g.windGain.gain.setTargetAtTime(0.03 + 0.34 * w + 0.09 * boostK, now, 0.09)
    g.windHissGain.gain.setTargetAtTime(0.004 + 0.06 * s * s + 0.022 * boostK, now, 0.09)
    g.windLowGain.gain.setTargetAtTime(0.025 + 0.28 * w + 0.1 * boostK, now, 0.1)
    g.windReso.frequency.setTargetAtTime(330 + 880 * s + 280 * boostK, now, 0.12)
    g.windResoGain.gain.setTargetAtTime(0.008 + 0.06 * w + 0.04 * boostK, now, 0.1)

    g.boostFilter.frequency.setTargetAtTime(600 + 1100 * s + 500 * boostK, now, 0.08)
    g.boostGain.gain.setTargetAtTime(this.boosting ? 0.17 + 0.1 * s : 0.0001, now, this.boosting ? 0.05 : 0.12)
    g.boostOsc.frequency.setTargetAtTime(80 + 58 * s + 46 * boostK, now, 0.1)
    g.boostOscGain.gain.setTargetAtTime(this.boosting ? 0.035 + 0.022 * s : 0.0001, now, this.boosting ? 0.06 : 0.12)

    // Biological mount layer: breath hiss, chitin rustle, gut body tone and the heartbeat cadence all follow speed and mount.
    this.heartRate = (bee ? 1.5 : 1.65) + 0.8 * s + 0.3 * boostK
    this.heartLevel = act ? 0.07 + 0.045 * s + 0.03 * boostK : 0
    const breath = act ? 0.014 + 0.03 * s + 0.012 * boostK : 0.0001
    const chitin = act ? 0.006 + 0.02 * s * s + 0.012 * boostK : 0.0001
    const gut = act ? 0.026 + 0.024 * s + 0.012 * boostK : 0.0001
    const breathFreq = (bee ? 330 : 470) + (bee ? 130 : 190) * s + 25 * boostK
    const gutFreq = (bee ? 46 : 62) + 8 * s + 3 * boostK
    g.breathBP.frequency.setTargetAtTime(breathFreq, now, 0.22)
    g.breathGain.gain.setTargetAtTime(breath, now, 0.18)
    g.chitinBP.frequency.setTargetAtTime(1450 + 900 * s + 350 * boostK, now, 0.18)
    g.chitinGain.gain.setTargetAtTime(chitin, now, 0.14)
    g.gutOsc.frequency.setTargetAtTime(gutFreq, now, 0.28)
    g.gutGain.gain.setTargetAtTime(gut, now, 0.2)
    this.dbg.mount = { heartRate: this.heartRate, heartLevel: this.heartLevel, breath, breathFreq, chitin, gut, gutFreq }
  }

  private tick(): void {
    const g = this.g
    if (!g || this.disposed) return
    const ctx = g.ctx
    if (ctx.state !== 'running') return
    const now = ctx.currentTime
    // If the parent stops driving environment() (pause, hidden tab without mute), fade the layer bus so nothing hangs.
    if (this.envOpen && this.envCallAt >= 0 && now - this.envCallAt > 0.4) this.closeEnv(now, 0.08)
    if (this.muted) {
      this.noteTime = now + 0.06
      this.heartNext = now + 0.12
      return
    }
    // Heartbeat rides its own clock, independent of the music step grid.
    if (this.heartLevel > 0.001) {
      if (!(this.heartNext > now)) this.heartNext = now + 0.08
      let guard = 0
      while (this.heartNext < now + LOOKAHEAD && guard++ < 8) {
        this.heartbeat(this.heartNext, this.heartLevel)
        this.heartNext += 1 / Math.max(1.2, this.heartRate)
      }
    } else {
      this.heartNext = now + 0.08
    }
    if (this.noteTime < now) this.noteTime = now + 0.05
    const horizon = now + LOOKAHEAD
    while (this.noteTime < horizon) {
      this.scheduleStep(this.step, this.noteTime)
      this.noteTime += STEP
      this.step++
      if (this.step >= 64) {
        this.step = 0
        this.cycle = (this.cycle + 1) % 65536
      }
    }
  }

  private scheduleStep(step: number, t: number): void {
    const g = this.g
    if (!g) return
    const bus = g.musicBus, i = step % 16, bar = (this.cycle % 2)*4 + (step >> 4)
    const phrase = this.cycle % 8, half = phrase === 3 || phrase === 6
    const drive = this.boosting || phrase === 2 || phrase === 5 || phrase === 7
    const fill = bar % 4 === 3 && i >= 12
    if (i % 2) t += .009
    if (i === 0 || i === 8 || (!half && (i === 6 || i === 14 || drive && i === 11)))
      this.kick(t, i % 8 ? .34 : .56, bus)
    if (i === 4 || i === 12) {
      this.clap(t,.16,bus)
      this.tone({type:'triangle',freq:310,to:164,ramp:.032,t,dur:.22,peak:.16,dest:bus})
    }
    if (!(i%2) || drive || fill) this.noise({t,dur:i%4===2?.14:.045,peak:i%4===2?.068:.03,filter:'highpass',freq:6700,pan:i%2?.38:-.32,dest:bus})
    if (i===3 || i===9 || i===11 || fill) {
      const f=fill?330-(i-12)*51:i===9?165:275
      this.logDrum(f,t,.13,.21,bus)
      this.rim(t,.052,i%3?-.38:.38,bus)
    }
    const offset=GROOVE[i]
    if (offset>=0 && (!half || i%2===0)) {
      const freq=hz(ROOTS[bar]+offset)
      this.tone({type:'triangle',freq,t:t+.017,dur:.49,peak:.29,attack:.009,dest:bus})
      this.tone({type:'sawtooth',freq:freq*2,t:t+.02,dur:.28,peak:.085,filter:{type:'lowpass',freq:540},dest:bus})
    }
    if (i===2 || i===10 || (drive && i===6)) {
      for(const note of VOICINGS[bar])this.tone({type:'triangle',freq:hz(note),t,dur:.45,peak:.068,pan:-.34,dest:bus})
    }
    if (step===0) {
      this.tone({type:'sine',freq:146.83,to:73.41,ramp:.19,t,dur:1.8,peak:.19,dest:bus})
      this.noise({t,dur:1.4,peak:.093,filter:'highpass',freq:4200,pan:.28,dest:bus})
    }
    const note=HOOK[bar][i]
    if (!note || (half && i%2)) return
    const freq=hz(note-(half?12:0)),pan=bar%2?.24:-.21
    const length=HOOK[bar][i+1]?.36:HOOK[bar][i+2]?.65:.98
    this.tone({type:'triangle',freq,t,dur:length,peak:.178,pan,dest:g.echoIn})
    this.tone({type:'sine',freq:freq*2.76,t,dur:.145,peak:.056,pan:-pan,dest:bus})
    this.tone({type:'sine',freq:freq*1.006,t:t+.008,dur:length*.84,peak:.074,pan:-pan,dest:bus})
    if (drive) this.tone({type:'square',freq:freq/2,t,dur:.33,peak:.055,pan:.15,filter:{type:'lowpass',freq:1350},dest:bus})
  }

  private duck(amount: number, hold: number): void {
    const g = this.g
    if (!g) return
    const ctx = g.ctx
    if (ctx.state === 'closed') return
    const now = ctx.currentTime
    const p = g.musicBus.gain
    try {
      if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now)
      else p.cancelScheduledValues(now)
      p.setTargetAtTime(MUSIC_LEVEL * amount, now, 0.04)
      p.setTargetAtTime(MUSIC_LEVEL, now + hold, 0.3)
    } catch {
      // ignore automation failures on a closing context
    }
  }

  private logDrum(freq: number, t: number, peak: number, dur: number, dest: AudioNode): void {
    this.tone({ type: 'sine', freq: freq * 1.9, to: freq, t, dur, peak, attack: 0.004, ramp: 0.05, dest })
    this.tone({ type: 'triangle', freq: freq * 2.2, to: freq, t, dur: 0.07, peak: peak * 0.22, attack: 0.002, ramp: 0.04, dest })
  }

  private kick(t: number, peak: number, dest: AudioNode): void {
    this.tone({ type: 'sine', freq: 130, to: 46, t, dur: 0.26, peak, attack: 0.003, ramp: 0.09, dest })
    this.noise({ t, dur: 0.018, peak: peak * 0.18, filter: 'lowpass', freq: 1400, q: 0.7, attack: 0.001, dest })
  }

  private rim(t: number, peak: number, pan: number, dest: AudioNode): void {
    this.tone({ type: 'sine', freq: 1180, t, dur: 0.055, peak, attack: 0.002, pan, dest })
    this.tone({ type: 'sine', freq: 1770, t, dur: 0.03, peak: peak * 0.4, attack: 0.001, pan, dest })
    this.noise({ t, dur: 0.025, peak: peak * 0.5, filter: 'bandpass', freq: 2800, q: 1.5, attack: 0.001, pan, dest })
  }

  private clap(t: number, peak: number, dest: AudioNode): void {
    for (let i = 0; i < 3; i++) {
      this.noise({
        t: t + i * 0.012,
        dur: i === 2 ? 0.13 : 0.03,
        peak: peak * (i === 2 ? 1 : 0.7),
        filter: 'bandpass',
        freq: 1700,
        q: 1.3,
        attack: 0.002,
        pan: 0.15,
        dest,
      })
    }
  }

  private pluck(midi: number, t: number, dur: number, peak: number, pan: number, reverb: number, dest?: AudioNode): void {
    const g = this.g
    if (!g) return
    const d = dest ?? g.sfxBus
    const f = hz(midi)
    this.tone({ type: 'sine', freq: f, t, dur, peak, attack: 0.004, pan, reverb, dest: d })
    this.tone({ type: 'sine', freq: f * 4, t, dur: Math.min(0.12, dur * 0.5), peak: peak * 0.26, attack: 0.002, pan, reverb: reverb * 0.5, dest: d })
    this.tone({ type: 'sine', freq: f * 2, t, dur: dur * 0.55, peak: peak * 0.16, attack: 0.003, pan, reverb: reverb * 0.5, dest: d })
  }

  // Played from a single voice pool: every one-shot tone/noise takes one slot and frees it from source.onended.
  private claimVoice(g: Graph): boolean {
    if (g.ctx.state === 'closed') return false
    if (this.voices >= MAX_VOICES) {
      this.dropped++
      return false
    }
    this.voices++
    if (this.voices > this.peakVoices) this.peakVoices = this.voices
    return true
  }

  private tone(o: ToneOpts): void {
    const g = this.g
    if (!g) return
    if (!this.claimVoice(g)) return
    const ctx = g.ctx
    const osc = ctx.createOscillator()
    osc.type = o.type ?? 'sine'
    const f0 = Math.max(20, o.freq)
    osc.frequency.setValueAtTime(f0, o.t)
    if (o.to !== undefined && o.to !== o.freq) {
      const f1 = Math.max(20, o.to)
      const end = o.t + Math.max(0.01, Math.min(o.ramp ?? o.dur, o.dur))
      osc.frequency.exponentialRampToValueAtTime(f1, end)
    }
    const env = ctx.createGain()
    const a = Math.max(0.001, Math.min(o.attack ?? 0.004, o.dur * 0.6))
    const p = Math.max(0.0002, o.peak)
    env.gain.setValueAtTime(0.0001, o.t)
    env.gain.exponentialRampToValueAtTime(p, o.t + a)
    env.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur)
    const chain: AudioNode[] = [osc, env]
    osc.connect(env)
    let last: AudioNode = env
    if (o.filter) {
      const flt = ctx.createBiquadFilter()
      flt.type = o.filter.type
      flt.frequency.setValueAtTime(Math.max(20, o.filter.freq), o.t)
      if (o.filter.q !== undefined) flt.Q.value = o.filter.q
      last.connect(flt)
      last = flt
      chain.push(flt)
    }
    this.connectOut(last, o.dest ?? g.sfxBus, o.pan, o.panTo, o.reverb, o.t, o.dur, chain)
    this.chains.add(chain)
    osc.onended = () => this.release(chain)
    let started = false
    try {
      osc.start(o.t)
      started = true
      osc.stop(o.t + o.dur + 0.04)
    } catch {
      if (!started) {
        osc.onended = null
        this.release(chain)
      }
    }
  }

  private noise(o: NoiseOpts): void {
    const g = this.g
    if (!g) return
    if (!this.claimVoice(g)) return
    const ctx = g.ctx
    const src = ctx.createBufferSource()
    const buf = o.bright ? g.air : g.noise
    src.buffer = buf
    src.loop = true
    if (o.rate !== undefined) src.playbackRate.value = o.rate
    const flt = ctx.createBiquadFilter()
    flt.type = o.filter ?? 'bandpass'
    flt.frequency.setValueAtTime(Math.max(20, o.freq), o.t)
    if (o.to !== undefined && o.to !== o.freq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), o.t + Math.max(0.01, o.dur))
    }
    flt.Q.value = o.q ?? 0.8
    const env = ctx.createGain()
    const a = Math.max(0.001, Math.min(o.attack ?? 0.004, o.dur * 0.6))
    const p = Math.max(0.0002, o.peak)
    env.gain.setValueAtTime(0.0001, o.t)
    env.gain.exponentialRampToValueAtTime(p, o.t + a)
    env.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur)
    src.connect(flt)
    flt.connect(env)
    const chain: AudioNode[] = [src, flt, env]
    this.connectOut(env, o.dest ?? g.sfxBus, o.pan, o.panTo, o.reverb, o.t, o.dur, chain)
    this.chains.add(chain)
    src.onended = () => this.release(chain)
    const dur = buf.duration > 0 ? buf.duration : 1
    const offset = o.offset !== undefined ? o.offset : Math.random() * Math.min(2.2, dur)
    let started = false
    try {
      src.start(o.t, offset % dur)
      started = true
      src.stop(o.t + o.dur + 0.03)
    } catch {
      if (!started) {
        src.onended = null
        this.release(chain)
      }
    }
  }

  private connectOut(
    last: AudioNode,
    dest: AudioNode,
    pan: number | undefined,
    panTo: number | undefined,
    reverb: number | undefined,
    t: number,
    dur: number,
    chain: AudioNode[],
  ): void {
    const g = this.g
    if (!g) return
    const ctx = g.ctx
    let out: AudioNode = last
    if ((pan !== undefined && pan !== 0) || panTo !== undefined) {
      const p = ctx.createStereoPanner()
      p.pan.setValueAtTime(clamp(pan ?? 0, -1, 1), t)
      if (panTo !== undefined) p.pan.linearRampToValueAtTime(clamp(panTo, -1, 1), t + Math.max(0.01, dur))
      out.connect(p)
      out = p
      chain.push(p)
    }
    out.connect(dest)
    if (reverb !== undefined && reverb > 0) {
      const send = ctx.createGain()
      send.gain.value = reverb
      out.connect(send)
      send.connect(g.reverbIn)
      chain.push(send)
    }
  }

  private release(chain: AudioNode[]): void {
    if (!this.chains.delete(chain)) return
    this.voices = Math.max(0, this.voices - 1)
    for (const n of chain) {
      try {
        n.disconnect()
      } catch {
        // already disconnected
      }
    }
  }
}