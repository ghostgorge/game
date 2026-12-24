/** 全部声音都是现场合成的：海浪、风、雨、虫鸣、篝火，外加一把稀疏的拇指琴。没有音频文件。 */
type Noise = { src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode }
export interface Mix { wave: number; rain: number; wind: number; night: number; fire: number; mood: number; storm: boolean; playing: boolean }

export class Sound {
  private ac: AudioContext | null = null
  private master!: GainNode; private music!: GainNode; private sfx!: GainNode
  private beds: Record<string, Noise> = {}
  private nextNote = 0; private nextCricket = 0; private nextGull = 0; private step = 0
  muted = false; musicOn = true

  /** 必须在一次点击之后调用，浏览器才允许出声 */
  start() {
    if (this.ac) { void this.ac.resume(); return }
    try {
      const ac = (this.ac = new AudioContext())
      this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : 0.8
      const comp = ac.createDynamicsCompressor(); this.master.connect(comp); comp.connect(ac.destination)
      this.sfx = ac.createGain(); this.sfx.gain.value = 0.7; this.sfx.connect(this.master)
      this.music = ac.createGain(); this.music.gain.value = this.musicOn ? 0.5 : 0
      const echo = ac.createDelay(1); echo.delayTime.value = 0.42; const fb = ac.createGain(); fb.gain.value = 0.34
      this.music.connect(this.master); this.music.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(this.master)
      const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = buf.getChannelData(0)
      let b0 = 0, b1 = 0, b2 = 0
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16 }
      for (const [k, type, freq, q] of [['wave', 'lowpass', 520, 0.4], ['rain', 'highpass', 1500, 0.3], ['wind', 'bandpass', 380, 0.9], ['fire', 'bandpass', 1900, 0.8]] as const) {
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = Math.random()
        const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q
        const g = ac.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.master); src.start(0, Math.random() * 3)
        this.beds[k] = { src, g, f }
      }
    } catch { this.ac = null }
  }
  setMuted(m: boolean) { this.muted = m; if (this.ac) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.05) }
  setMusic(on: boolean) { this.musicOn = on; if (this.ac) this.music.gain.setTargetAtTime(on ? 0.5 : 0, this.ac.currentTime, 0.2) }
  suspend(yes: boolean) { if (this.ac) void (yes ? this.ac.suspend() : this.ac.resume()) }

  private tone(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number, out: AudioNode = this.sfx) {
    const ac = this.ac!, o = ac.createOscillator(), g = ac.createGain()
    o.type = type; o.frequency.setValueAtTime(freq, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur)
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.03)
  }
  private hiss(at: number, dur: number, vol: number, freq: number, q = 1, to?: number) {
    const ac = this.ac!, s = ac.createBufferSource(); s.buffer = this.beds.wave.src.buffer
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, at); if (to) f.frequency.exponentialRampToValueAtTime(to, at + dur); f.Q.value = q
    const g = ac.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(at, Math.random() * 3, dur + 0.05)
  }
  play(id: string) {
    const ac = this.ac; if (!ac || this.muted) return
    const t = ac.currentTime + 0.005
    const seq = (n: number[], gap: number, dur: number, vol: number, type: OscillatorType = 'triangle') => n.forEach((f, i) => this.tone(f, t + i * gap, dur, vol, type))
    switch (id) {
      case 'tap': this.tone(620, t, 0.05, 0.12, 'triangle', 480); break
      case 'place': this.hiss(t, 0.16, 0.8, 300, 1.2); this.tone(150, t, 0.16, 0.4, 'sine', 80); break
      case 'built': [0, 0.13, 0.26].forEach(d => { this.hiss(t + d, 0.06, 0.7, 900, 2); this.tone(210, t + d, 0.07, 0.3, 'triangle', 150) }); this.tone(523, t + 0.42, 0.5, 0.22, 'triangle'); this.tone(784, t + 0.5, 0.6, 0.2, 'triangle'); break
      case 'good': seq([523, 659, 784], 0.08, 0.35, 0.18); break
      case 'tech': seq([440, 554, 659, 880], 0.09, 0.5, 0.17); break
      case 'eureka': seq([659, 988, 1319], 0.06, 0.5, 0.14, 'sine'); break
      case 'goal': seq([392, 523, 659, 784, 1047], 0.1, 0.6, 0.18); break
      case 'discover': seq([330, 440, 494, 659, 880], 0.14, 0.9, 0.17, 'sine'); break
      case 'event': seq([392, 330], 0.18, 0.7, 0.2, 'sine'); break
      case 'bad': seq([220, 185], 0.14, 0.4, 0.2); break
      case 'hurt': this.tone(240, t, 0.2, 0.2, 'sawtooth', 120); break
      case 'crash': this.hiss(t, 0.8, 1.6, 500, 0.5, 90); this.tone(90, t, 0.6, 0.6, 'sine', 40); break
      case 'raid': this.tone(130, t, 0.35, 0.3, 'sawtooth', 70); this.tone(110, t + 0.3, 0.45, 0.3, 'sawtooth', 60); break
      case 'alarm': [0, 0.25, 0.5].forEach(d => this.tone(740, t + d, 0.16, 0.16, 'square')); break
      case 'death': [220, 208, 165].forEach((f, i) => this.tone(f, t + i * 0.5, 1.6, 0.22, 'sine')); break
      case 'thunder': this.hiss(t + 0.15, 2.6, 2.4, 160, 0.4, 45); this.tone(55, t + 0.15, 1.8, 0.7, 'sine', 32); break
      case 'era': seq([262, 330, 392, 523], 0.16, 1.1, 0.2); for (const f of [523, 659, 784]) this.tone(f, t + 0.75, 1.8, 0.14, 'triangle'); this.tone(131, t + 0.75, 2, 0.3, 'sine'); break
      case 'horn1': for (const f of [165, 208]) this.tone(f, t, 1.3, 0.13, 'sawtooth', f * 0.985); break
      // 灾害过场：各自从远处滚过来，在画面最狠的那一下炸开
      case 'quake': this.hiss(t, 8, 2.2, 90, 0.5, 60); this.tone(38, t, 7.5, 0.7, 'sine', 30); for (let i = 0; i < 9; i++) { this.hiss(t + 0.9 + i * 0.62 + Math.random() * 0.3, 0.45, 1.1, 260 + Math.random() * 500, 0.8, 90); this.tone(70 + Math.random() * 30, t + 0.9 + i * 0.62, 0.4, 0.35, 'sine', 36) } this.hiss(t + 4, 1.6, 2.2, 420, 0.5, 80); break
      case 'tsunami': this.hiss(t, 4, 0.5, 300, 0.4, 700); for (let i = 0; i < 6; i++) this.tone(740, t + 0.6 + i * 0.5, 0.3, 0.1, 'square'); this.hiss(t + 3.2, 5.2, 1.5, 180, 0.4, 420); this.tone(48, t + 3.4, 5.5, 0.6, 'sine', 34); this.hiss(t + 7.4, 3.6, 3, 900, 0.3, 160); break
      case 'eruption': this.tone(42, t, 5, 0.5, 'sine', 34); this.hiss(t, 5, 0.9, 80, 0.5, 120); for (const d of [2.4, 4.1, 7]) { this.hiss(t + d, 2.4, 3, 340, 0.4, 55); this.tone(62, t + d, 1.8, 0.8, 'sine', 28) } for (let i = 0; i < 8; i++) this.hiss(t + 7.4 + i * 0.4, 0.3, 0.8, 600, 0.9, 140); break
      case 'beasts': for (let i = 0; i < 26; i++) this.tone(64 + Math.random() * 20, t + 0.4 + i * 0.24 + Math.random() * 0.08, 0.13, 0.3 + Math.min(0.3, i * 0.02), 'sine', 40); for (let i = 0; i < 5; i++) this.tone(150 + Math.random() * 60, t + 2 + i * 1.1, 0.55, 0.16, 'sawtooth', 80); this.hiss(t + 4.2, 1.2, 1.6, 700, 0.6, 120); break
      case 'horn': for (const d of [0, 2.5, 5]) for (const f of [98, 123.5, 147]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.17, t + d + 0.25); g.gain.setValueAtTime(0.17, t + d + 1.5); g.gain.linearRampToValueAtTime(0, t + d + 2.1); o.connect(lp); lp.connect(g); g.connect(this.sfx); o.start(t + d); o.stop(t + d + 2.2) } break
    }
  }
  /** 每帧调用：按场景把各层环境音推过去 */
  update(m: Mix) {
    const ac = this.ac; if (!ac) return
    const t = ac.currentTime, set = (k: string, v: number) => this.beds[k].g.gain.setTargetAtTime(v, t, 0.6)
    set('wave', (0.34 + Math.sin(t * 0.55) * 0.14 + Math.sin(t * 0.21) * 0.08) * (0.6 + m.wave * 0.5)); set('rain', m.rain * 0.55); set('wind', m.wind * m.wind * 0.35 * (0.8 + Math.sin(t * 0.7) * 0.3)); set('fire', m.fire * (0.05 + Math.random() * 0.07))
    this.beds.wind.f.frequency.setTargetAtTime(320 + m.wind * 260 + Math.sin(t * 0.43) * 90, t, 0.4)
    if (!m.playing) return
    if (m.night > 0.6 && m.rain < 0.2 && t > this.nextCricket) { for (let i = 0; i < 4; i++) this.tone(4300 + Math.random() * 160, t + i * 0.055, 0.035, 0.022, 'sine'); this.nextCricket = t + 0.7 + Math.random() * 1.6 }
    if (m.night < 0.3 && m.rain < 0.2 && t > this.nextGull) { if (this.nextGull) for (let i = 0; i < 3; i++) this.tone(1350 - i * 60, t + i * 0.22, 0.2, 0.02, 'triangle', 900); this.nextGull = t + 14 + Math.random() * 26 }
    // 五声音阶拇指琴：心情好用宫调，低落时换到羽调、更慢更疏
    if (this.musicOn && t > this.nextNote) {
      const low = m.mood < 42 || m.storm, sc = low ? [220, 261.6, 293.7, 329.6, 392, 440] : [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3]
      this.step = (this.step + [1, 2, -1, 3, -2, 1][Math.floor(Math.random() * 6)] + sc.length) % sc.length
      const f = sc[this.step], v = m.night > 0.5 ? 0.09 : 0.13
      this.tone(f, t + 0.02, 1.7, v, 'sine', undefined, this.music); this.tone(f * 3.01, t + 0.02, 0.25, v * 0.22, 'sine', undefined, this.music)
      if (Math.random() < 0.3) this.tone(f / 2, t + 0.03, 2.4, v * 0.7, 'sine', undefined, this.music)
      const beat = low ? 0.84 : 0.56
      this.nextNote = t + beat * (Math.random() < 0.22 ? 6 : Math.random() < 0.4 ? 2 : 1)
    }
  }
}
export const sound = new Sound()
