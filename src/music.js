// Calm generative festival music: warm pads, plucked pentatonic melody,
// soft echoes, a big reverb and a quiet river of brown noise.

const mtof = n => 440 * 2 ** ((n - 69) / 12)
const PENT = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86] // D major pentatonic, D4–D6
const CHORDS = [
  [50, 57, 64, 66], // Dadd9
  [47, 54, 57, 62], // Bm7
  [43, 50, 54, 59], // Gmaj7
  [45, 52, 57, 61], // Aadd9
]
const BEAT = 0.42

export function createMusic() {
  let ac = null, out, bus, echo, padBus
  let timer = null, next = 0, step = 0, chord = 0, mel = 5
  let volume = 0.7, playing = false

  function impulse(sec) {
    const len = ac.sampleRate * sec
    const b = ac.createBuffer(2, len, ac.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
    }
    return b
  }

  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)()
    out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination)

    const rv = ac.createConvolver(); rv.buffer = impulse(4.5)
    const rg = ac.createGain(); rg.gain.value = 0.6
    rv.connect(rg).connect(out)

    bus = ac.createGain(); bus.connect(out); bus.connect(rv)

    const dl = ac.createDelay(2); dl.delayTime.value = BEAT * 1.5
    const fb = ac.createGain(); fb.gain.value = 0.38
    const lp = ac.createBiquadFilter(); lp.frequency.value = 2000
    dl.connect(lp).connect(fb).connect(dl)
    lp.connect(out); lp.connect(rv)
    echo = ac.createGain(); echo.gain.value = 0.32; echo.connect(dl)

    padBus = ac.createBiquadFilter(); padBus.type = 'lowpass'; padBus.frequency.value = 850
    padBus.connect(bus)

    // gentle river
    const nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate)
    const nd = nb.getChannelData(0); let last = 0
    for (let i = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.5 }
    const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true
    const nf = ac.createBiquadFilter(); nf.frequency.value = 450
    const ng = ac.createGain(); ng.gain.value = 0.05
    ns.connect(nf).connect(ng).connect(out); ns.start()
  }

  function pad(notes, t, dur) {
    for (const n of notes) for (const dt of [-6, 6]) {
      const o = ac.createOscillator(), g = ac.createGain()
      o.type = 'triangle'; o.frequency.value = mtof(n); o.detune.value = dt
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.03, t + 2.5)
      g.gain.setValueAtTime(0.03, t + dur - 0.5)
      g.gain.linearRampToValueAtTime(0, t + dur + 2.5)
      o.connect(g).connect(padBus); o.start(t); o.stop(t + dur + 2.6)
    }
  }

  function pluck(n, t, v = 0.12, len = 2.2) {
    const o = ac.createOscillator(), o2 = ac.createOscillator()
    const g = ac.createGain(), g2 = ac.createGain()
    o.type = 'triangle'; o.frequency.value = mtof(n)
    o2.type = 'sine'; o2.frequency.value = mtof(n) * 2; g2.gain.value = 0.3
    o2.connect(g2).connect(g); o.connect(g)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    g.connect(bus); g.connect(echo)
    o.start(t); o2.start(t); o.stop(t + len + 0.1); o2.stop(t + len + 0.1)
  }

  function bell(n, t) {
    for (const [r, v] of [[1, 0.06], [2.76, 0.02], [5.4, 0.008]]) {
      const o = ac.createOscillator(), g = ac.createGain()
      o.frequency.value = mtof(n) * r
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(v, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4)
      o.connect(g); g.connect(bus); g.connect(echo)
      o.start(t); o.stop(t + 4.1)
    }
  }

  function play(t) {
    if (step % 16 === 0) {
      const c = CHORDS[chord % CHORDS.length]
      pad(c, t, BEAT * 16)
      pluck(c[0] - 12, t, 0.1, 3.5)
      chord++
    }
    if (step % 64 === 32) bell(PENT[7 + Math.floor(Math.random() * 3)], t)
    const p = step % 4 === 0 ? 0.6 : step % 2 === 0 ? 0.3 : 0.15
    if (Math.random() < p) {
      mel = Math.max(0, Math.min(PENT.length - 1, mel + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]))
      pluck(PENT[mel], t, 0.07 + Math.random() * 0.06)
    }
  }

  function tick() {
    while (next < ac.currentTime + 0.3) { play(next); next += BEAT; step++ }
  }

  return {
    get playing() { return playing },
    async start() {
      if (!ac) init()
      await ac.resume()
      next = ac.currentTime + 0.1
      clearInterval(timer); timer = setInterval(tick, 80)
      out.gain.cancelScheduledValues(ac.currentTime)
      out.gain.setTargetAtTime(volume, ac.currentTime, 0.6)
      playing = true
    },
    stop() {
      if (!ac) return
      playing = false
      clearInterval(timer)
      out.gain.setTargetAtTime(0, ac.currentTime, 0.3)
      setTimeout(() => { if (!playing) ac.suspend() }, 1500)
    },
    setVolume(v) {
      volume = v
      if (ac && playing) out.gain.setTargetAtTime(v, ac.currentTime, 0.15)
    },
    chime() {
      if (!ac || !playing) return
      const t = ac.currentTime + 0.02
      const base = 5 + Math.floor(Math.random() * 3)
      ;[0, 1, 2, 4].forEach((k, i) => pluck(PENT[Math.min(PENT.length - 1, base + k)], t + i * 0.11, 0.1, 2.6))
    },
  }
}
