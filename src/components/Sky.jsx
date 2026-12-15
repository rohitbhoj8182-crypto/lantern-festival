import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { COLORS } from '../colors.js'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const SKY_HEX = ['#080619', '#0f0a2e', '#1a1145', '#2a1756', '#40205f', '#5e2963', '#863a63', '#b1525e', '#d9705a']
const WATER_HEX = ['#2c1a52', '#1f1342', '#170e34', '#100a28', '#0a061c']
const SKY = SKY_HEX.map(hex)
const WATER = WATER_HEX.map(hex)
const AMBIENT = ['ember', 'ember', 'ember', 'ember', 'gold', 'gold', 'rose', 'moon']
const MAX_TAGS = 2
const MAX_LANTERNS = 45

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647 }

// mode: 'pixel' draws chunky pixel art; 'hd' draws the same scene smooth at full screen resolution.
const Sky = forwardRef(function Sky({ onRelease, mode = 'pixel' }, ref) {
  const wrap = useRef(null)
  const canvas = useRef(null)
  const api = useRef({})
  const cb = useRef(onRelease)
  cb.current = onRelease
  const modeRef = useRef(mode)

  useImperativeHandle(ref, () => ({ release: w => api.current.release?.(w) }))

  useEffect(() => {
    modeRef.current = mode
    api.current.rebuild?.()
  }, [mode])

  useEffect(() => {
    const cv = canvas.current, cx = cv.getContext('2d')
    const bg = document.createElement('canvas'), bx = bg.getContext('2d')
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const speed = reduce ? 0.25 : 1
    let hd = false, S = 1
    let W = 0, H = 0, P = 4, hz = 0, moon = { x: 0, y: 0, r: 8 }
    let stars = [], wins = [], hang = [], garlands = [], boats = [], lan = [], sparks = []
    let clouds = [], flies = [], glints = [], meteors = []
    let raf, last = performance.now(), spawnT = 2, meteorT = 6
    const q = v => (hd ? v : Math.round(v))

    const disc = (ctx, x, y, r, c) => {
      ctx.fillStyle = c
      for (let dy = -r; dy <= r; dy++) {
        const w = Math.floor(Math.sqrt(r * r - dy * dy))
        ctx.fillRect(x - w, y + dy, 2 * w + 1, 1)
      }
    }
    const circle = (ctx, x, y, r, c) => {
      ctx.fillStyle = c
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    }

    function paintSky() {
      if (hd) {
        const g = bx.createLinearGradient(0, 0, 0, hz)
        SKY_HEX.forEach((c, i) => g.addColorStop((i / (SKY_HEX.length - 1)) ** 0.8, c))
        bx.fillStyle = g; bx.fillRect(0, 0, W, hz)
        const w = bx.createLinearGradient(0, hz, 0, H)
        WATER_HEX.forEach((c, i) => w.addColorStop(i / (WATER_HEX.length - 1), c))
        bx.fillStyle = w; bx.fillRect(0, hz, W, H - hz)
        return
      }
      const img = bx.createImageData(W, H), d = img.data
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dith = BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5
        const pal = y < hz ? SKY : WATER
        const f = y < hz ? (y / hz) ** 1.25 : (y - hz) / (H - hz)
        const c = pal[Math.max(0, Math.min(pal.length - 1, Math.round(f * (pal.length - 1) + dith * 0.9)))]
        const i = (y * W + x) * 4
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255
      }
      bx.putImageData(img, 0, 0)
    }

    function build() {
      hd = modeRef.current === 'hd'
      const r = cv.getBoundingClientRect()
      const oW = W, oH = H
      P = r.width > 900 ? 4 : 3
      W = Math.max(80, Math.ceil(r.width / P)); H = Math.max(80, Math.ceil(r.height / P))
      S = hd ? P * Math.min(2, window.devicePixelRatio || 1) : 1
      cv.width = bg.width = Math.round(W * S); cv.height = bg.height = Math.round(H * S)
      bx.setTransform(S, 0, 0, S, 0, 0); cx.setTransform(S, 0, 0, S, 0, 0)
      cx.imageSmoothingEnabled = hd
      cv.classList.toggle('hd', hd)
      hz = Math.round(H * 0.7)
      const rnd = seeded(11)

      paintSky()

      // faint milky way
      for (let i = 0; i < W * 3; i++) {
        const t = rnd()
        const x = t * W, y = hz * (0.05 + 0.45 * t) + (rnd() - 0.5) * hz * 0.18
        bx.fillStyle = `rgba(200,180,255,${0.04 + rnd() * 0.08})`
        bx.fillRect(q(x), q(y), hd ? 0.45 : 1, hd ? 0.45 : 1)
      }

      // moon
      moon = { x: Math.round(W * 0.8), y: Math.round(hz * 0.26), r: Math.max(7, Math.round(H * 0.055)) }
      const craters = [[-3, -2, 2], [2, 2, 3], [-1, 4, 1], [3, -3, 1]]
      const k = moon.r / 9
      if (hd) {
        const halo = bx.createRadialGradient(moon.x, moon.y, moon.r, moon.x, moon.y, moon.r * 5)
        halo.addColorStop(0, 'rgba(255,214,170,0.22)'); halo.addColorStop(1, 'rgba(255,214,170,0)')
        bx.fillStyle = halo; bx.fillRect(moon.x - moon.r * 5, moon.y - moon.r * 5, moon.r * 10, moon.r * 10)
        const body = bx.createRadialGradient(moon.x - moon.r * 0.35, moon.y - moon.r * 0.35, 0, moon.x, moon.y, moon.r)
        body.addColorStop(0, '#fffbe8'); body.addColorStop(1, '#f2dba2')
        circle(bx, moon.x, moon.y, moon.r, body)
        craters.forEach(([dx, dy, s]) => circle(bx, moon.x + dx * k + s * k / 2, moon.y + dy * k + s * k / 2, s * k * 0.6, 'rgba(205,175,120,0.35)'))
      } else {
        for (let i = 6; i >= 1; i--) disc(bx, moon.x, moon.y, moon.r + i * 4, 'rgba(255,214,170,0.03)')
        disc(bx, moon.x, moon.y, moon.r, '#fff1c9')
        disc(bx, moon.x + Math.round(moon.r * 0.25), moon.y + Math.round(moon.r * 0.2), Math.round(moon.r * 0.8), '#fbe8b8')
        bx.fillStyle = '#e6d09c'
        craters.forEach(([dx, dy, s]) =>
          bx.fillRect(Math.round(moon.x + dx * k), Math.round(moon.y + dy * k), Math.ceil(s * k), Math.ceil(s * k)))
      }

      // mountains with moonlit ridges
      const ridge = (base, amp, f, ph, col, rim) => {
        const yAt = x => base - amp * (0.55 + 0.25 * Math.sin(x * f + ph) + 0.15 * Math.sin(x * f * 2.7 + ph * 2) + 0.05 * Math.sin(x * f * 7.1))
        if (hd) {
          bx.beginPath(); bx.moveTo(0, hz)
          for (let x = 0; x <= W; x += 0.5) bx.lineTo(x, yAt(x))
          bx.lineTo(W, hz); bx.closePath(); bx.fillStyle = col; bx.fill()
          if (rim) {
            bx.beginPath()
            for (let x = 0; x <= W; x += 0.5) x ? bx.lineTo(x, yAt(x)) : bx.moveTo(x, yAt(x))
            bx.strokeStyle = rim; bx.lineWidth = 0.3; bx.stroke()
          }
          return
        }
        let prev = null
        for (let x = 0; x < W; x++) {
          const y = Math.round(yAt(x))
          bx.fillStyle = col; bx.fillRect(x, y, 1, hz - y)
          if (rim && prev !== null && y <= prev) { bx.fillStyle = rim; bx.fillRect(x, y, 1, 1) }
          prev = y
        }
      }
      ridge(hz - 6, H * 0.26, 0.012, 2.3, '#3a2468', 'rgba(255,200,220,0.25)')
      ridge(hz - 4, H * 0.2, 0.018, 1.3, '#2b1b58', 'rgba(255,190,200,0.18)')
      ridge(hz, H * 0.11, 0.031, 4.1, '#1d1344')

      // roofs: stepped pixels, or smooth upturned eaves
      const roof = (x, y, w) => {
        if (hd) {
          bx.beginPath()
          bx.moveTo(x - 3.6, y - 3.2)
          bx.quadraticCurveTo(x - 1.2, y - 1.6, x + 1.5, y - 3.3)
          bx.lineTo(x + 3, y - 4.6); bx.lineTo(x + w - 3, y - 4.6)
          bx.lineTo(x + w - 1.5, y - 3.3)
          bx.quadraticCurveTo(x + w + 1.2, y - 1.6, x + w + 3.6, y - 3.2)
          bx.lineTo(x + w + 1, y + 0.3); bx.lineTo(x - 1, y + 0.3); bx.closePath(); bx.fill()
          return
        }
        bx.fillRect(x - 1, y - 1, w + 2, 1)
        bx.fillRect(x - 2, y - 2, w + 4, 1)
        bx.fillRect(x - 3, y - 3, 1, 1); bx.fillRect(x + w + 2, y - 3, 1, 1)
        bx.fillRect(x + 1, y - 3, w - 2, 1)
        bx.fillRect(x + 3, y - 4, Math.max(1, w - 6), 1)
      }

      wins = []
      const house = (x, w, h) => {
        const y = hz - h
        bx.fillStyle = '#110a2a'
        bx.fillRect(x, y, w, h)
        roof(x, y, w)
        for (let wy = y + 2; wy < hz - 2; wy += 4)
          for (let wx = x + 2; wx < x + w - 2; wx += 4)
            if (rnd() < 0.55) wins.push({ x: wx, y: wy, s: rnd() < 0.3 ? 2 : 1, ph: rnd() * 9 })
      }
      const pagoda = cxp => {
        let w = 18, y = hz
        for (let tier = 0; tier < 5; tier++) {
          const h = 6 - Math.floor(tier / 2)
          y -= h
          bx.fillStyle = '#100926'
          bx.fillRect(cxp - w / 2, y, w, h)
          if (hd) roof(cxp - w / 2, y + 1, w)
          else {
            bx.fillRect(cxp - w / 2 - 3, y - 1, w + 6, 1)
            bx.fillRect(cxp - w / 2 - 4, y - 2, 1, 1); bx.fillRect(cxp + w / 2 + 3, y - 2, 1, 1)
            bx.fillRect(cxp - w / 2 - 1, y - 2, w + 2, 1)
          }
          wins.push({ x: cxp - 1, y: y + 2, s: 2, ph: rnd() * 9 })
          y -= 2; w -= 3
        }
        bx.fillStyle = '#100926'
        if (hd) { bx.fillRect(cxp - 0.25, y - 7, 0.5, 7); circle(bx, cxp, y - 4, 0.8, '#100926') }
        else { bx.fillRect(cxp, y - 7, 1, 7); bx.fillRect(cxp - 1, y - 4, 3, 1) }
      }
      const px = Math.round(W * 0.2)
      for (let x = 2; x < W; ) {
        const w = 8 + Math.floor(rnd() * 10)
        if (Math.abs(x + w / 2 - px) > 18) house(x, w, 6 + Math.floor(rnd() * 9))
        x += w + 3 + Math.floor(rnd() * 8)
      }
      pagoda(px)
      bx.fillStyle = hd ? 'rgba(120,90,170,0.6)' : '#4a2f78'
      bx.fillRect(0, hz, W, hd ? 0.4 : 1)

      // garlands of hanging lanterns
      hang = []; garlands = []
      for (let g = 0; g < 3; g++) {
        const x0 = Math.round(W * (0.3 + g * 0.22)), len = Math.round(W * 0.14), y0 = hz - 16
        if (hd) {
          bx.beginPath(); bx.moveTo(x0, y0); bx.quadraticCurveTo(x0 + len / 2, y0 + 10, x0 + len, y0)
          bx.strokeStyle = '#2a1a4a'; bx.lineWidth = 0.3; bx.stroke()
        } else bx.fillStyle = '#2a1a4a'
        for (let i = 0; i <= len; i++) {
          const sag = Math.sin((i / len) * Math.PI) * 5
          if (!hd) bx.fillRect(x0 + i, y0 + Math.round(sag), 1, 1)
          if (i % 5 === 2) hang.push({ x: x0 + i, y: y0 + q(sag) + 1, ph: rnd() * 9 })
        }
      }

      stars = Array.from({ length: Math.round(W * H / 200) }, () => ({
        x: Math.floor(rnd() * W), y: Math.floor(rnd() * hz * 0.78),
        ph: rnd() * 9, sp: 0.6 + rnd() * 2, b: rnd() < 0.08,
        c: rnd() < 0.2 ? '200,210,255' : rnd() < 0.2 ? '255,210,170' : '255,244,228',
      })).filter(s => Math.hypot(s.x - moon.x, s.y - moon.y) > moon.r + 10)

      clouds = Array.from({ length: Math.max(2, Math.round(W / 130)) }, () => {
        const w = 30 + Math.floor(rnd() * 50)
        const rows = Array.from({ length: 4 }, (_, i) => {
          const rw = Math.round(w * (0.4 + 0.6 * Math.sin(((i + 0.5) / 4) * Math.PI)) * (0.8 + rnd() * 0.3))
          return [Math.round((w - rw) / 2 + (rnd() - 0.5) * 6), rw]
        })
        return { x: rnd() * W, y: Math.round(hz * (0.12 + rnd() * 0.5)), v: 0.5 + rnd(), rows, w }
      })

      flies = Array.from({ length: Math.max(8, Math.round(W / 26)) }, () => ({
        x: rnd() * W, y: hz - 4 - rnd() * 26, ph: rnd() * 9, sp: 0.3 + rnd() * 0.6, bl: rnd() * 9,
      }))

      if (!boats.length) boats = Array.from({ length: Math.max(5, Math.round(W / 55)) }, () => newBoat(rnd))
      else if (oW && (oW !== W || oH !== H)) boats.forEach(b => { b.x *= W / oW; b.y = Math.min(H - 4, Math.max(hz + 4, b.y * (H / oH))) })
      if (oW && (oW !== W || oH !== H)) lan.forEach(l => { l.x0 *= W / oW; l.y *= H / oH })
      if (!lan.length) for (let i = 0; i < 18; i++) lan.push({ ...newLantern(Math.random() * W, Math.random() * hz), age: 3 })
    }

    function newBoat(rnd = Math.random) {
      return {
        x: rnd() * W, y: hz + 4 + Math.round(rnd() * (H - hz - 10)),
        v: (rnd() < 0.5 ? -1 : 1) * (1 + rnd() * 2), ph: rnd() * 9,
        color: AMBIENT[Math.floor(rnd() * AMBIENT.length)],
      }
    }
    function newLantern(x, y, s, color) {
      s = s || (Math.random() < 0.5 ? 1 : Math.random() < 0.7 ? 2 : 3)
      const c = COLORS[color] || COLORS[AMBIENT[Math.floor(Math.random() * AMBIENT.length)]]
      return {
        x0: x, x, y, s, vy: 2 + s * 2.2 + Math.random() * 2, ph: Math.random() * 9,
        amp: 2 + Math.random() * 4, hue: c.sky, glow: c.glow, age: 0,
      }
    }

    function glow(x, y, r, a, c = '255,150,60') {
      const g = cx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`)
      cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2)
    }

    function drawLantern(l, t, a) {
      const s = l.s, w = 2 * s + 2, h = hd ? w * 1.35 : Math.round(w * 1.35)
      const x = q(l.x), y = q(l.y)
      const f = 0.8 + 0.2 * Math.sin(t * 7 + l.ph) * Math.sin(t * 3.1 + l.ph)
      cx.globalCompositeOperation = 'lighter'
      glow(x, y, w * (l.tag ? 3.6 : 2.6), (l.tag ? 0.55 : 0.42) * a * f, l.glow)
      cx.globalCompositeOperation = 'source-over'
      cx.globalAlpha = a
      const [dark, mid, core] = l.hue
      if (hd) {
        const top = y - h / 2, bot = y + h / 2
        cx.beginPath()
        cx.moveTo(x - w * 0.55, top); cx.lineTo(x + w * 0.55, top)
        cx.quadraticCurveTo(x + w * 0.52, y, x + w * 0.4, bot)
        cx.lineTo(x - w * 0.4, bot)
        cx.quadraticCurveTo(x - w * 0.52, y, x - w * 0.55, top)
        cx.closePath()
        const g = cx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
        g.addColorStop(0, dark); g.addColorStop(0.28, mid); g.addColorStop(0.5, core)
        g.addColorStop(0.72, mid); g.addColorStop(1, dark)
        cx.fillStyle = g; cx.fill()
        const v = cx.createLinearGradient(0, top, 0, bot)
        v.addColorStop(0, 'rgba(60,10,5,0.35)'); v.addColorStop(0.6, 'rgba(255,240,200,0)'); v.addColorStop(1, 'rgba(255,240,200,0.25)')
        cx.fillStyle = v; cx.fill()
        cx.fillStyle = '#3a140c'; cx.fillRect(x - w * 0.5, top - 0.3, w, 0.45)
        cx.globalCompositeOperation = 'lighter'
        glow(x, bot + 0.1, 0.9 + s * 0.2, 0.9 * f, '255,240,190')
        cx.globalCompositeOperation = 'source-over'
      } else {
        const L = x - Math.floor(w / 2), T = y - Math.floor(h / 2)
        cx.fillStyle = dark; cx.fillRect(L, T, w, h)
        cx.fillStyle = mid; cx.fillRect(L + 1, T + 1, w - 2, h - 1)
        cx.fillStyle = core
        if (s === 1) cx.fillRect(L + 1, T + 2, 2, 2)
        else cx.fillRect(L + 2, T + 2, w - 4, h - 3)
        if (s > 1) { cx.fillStyle = 'rgba(255,255,255,0.35)'; cx.fillRect(L + 1, T + 1, 1, h - 3) }
        cx.fillStyle = '#3a140c'; cx.fillRect(L + 1, T - 1, w - 2, 1)
        cx.fillStyle = '#fff4c0'; cx.fillRect(x - (s > 1 ? 1 : 0), T + h, s > 1 ? 2 : 1, 1)
      }
      cx.globalAlpha = 1
    }

    function drawBoat(b, t) {
      const x = q(b.x), y = q(b.y + Math.sin(t * 1.4 + b.ph) * 0.8)
      const c = COLORS[b.color]
      cx.globalCompositeOperation = 'lighter'
      glow(x, y - 2, 10, 0.38, c.glow)
      for (let i = 1; i < 7; i++) {
        cx.fillStyle = `rgba(${c.glow},${0.24 - i * 0.032})`
        cx.fillRect(x - 1 + q(Math.sin(t * 3 + i + b.ph)), y + i * 2, 3, hd ? 0.5 : 1)
      }
      cx.globalCompositeOperation = 'source-over'
      if (hd) {
        cx.fillStyle = '#5a1e34'
        cx.beginPath(); cx.ellipse(x, y, 3.6, 0.7, 0, 0, Math.PI * 2); cx.fill()
        ;[-2.4, -1.2, 1.2, 2.4, 0].forEach(o => {
          cx.fillStyle = o === 0 ? c.sky[2] : c.sky[1]
          cx.beginPath(); cx.ellipse(x + o, y - 1.1 - (2.4 - Math.abs(o)) * 0.25, 0.75, 1.5, o * 0.28, 0, Math.PI * 2); cx.fill()
        })
        cx.globalCompositeOperation = 'lighter'
        glow(x, y - 3, 1.2, 0.9, '255,240,190')
        cx.globalCompositeOperation = 'source-over'
        return
      }
      cx.fillStyle = '#5a1e34'; cx.fillRect(x - 3, y, 7, 1)
      cx.fillStyle = c.sky[1]; cx.fillRect(x - 3, y - 1, 7, 1); cx.fillRect(x - 3, y - 2, 1, 1); cx.fillRect(x + 3, y - 2, 1, 1)
      cx.fillStyle = c.sky[2]; cx.fillRect(x - 1, y - 2, 3, 1)
      cx.fillStyle = '#fff6c8'; cx.fillRect(x, y - 3, 1, 1)
    }

    function softEllipse(x, y, rx, ry, rgba) {
      cx.save(); cx.translate(x, y); cx.scale(rx, ry)
      const g = cx.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, rgba); g.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)'))
      cx.fillStyle = g; cx.fillRect(-1, -1, 2, 2)
      cx.restore()
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000) * speed
      last = now
      const t = now / 1000
      cx.drawImage(bg, 0, 0, W, H)

      for (const s of stars) {
        const a = 0.45 + 0.55 * Math.sin(t * s.sp + s.ph)
        if (a < 0.15) continue
        if (hd) {
          circle(cx, s.x + 0.5, s.y + 0.5, s.b ? 0.32 : 0.2, `rgba(${s.c},${a})`)
          if (s.b && a > 0.8) {
            cx.fillStyle = `rgba(${s.c},${(a - 0.8) * 2})`
            cx.fillRect(s.x - 1, s.y + 0.42, 3, 0.16); cx.fillRect(s.x + 0.42, s.y - 1, 0.16, 3)
          }
          continue
        }
        cx.fillStyle = `rgba(${s.c},${a})`
        cx.fillRect(s.x, s.y, 1, 1)
        if (s.b && a > 0.8) {
          cx.fillStyle = `rgba(${s.c},${(a - 0.8) * 2})`
          cx.fillRect(s.x - 1, s.y, 3, 1); cx.fillRect(s.x, s.y - 1, 1, 3)
        }
      }

      // shooting stars
      meteorT -= dt
      if (meteorT <= 0 && !reduce) {
        meteors.push({ x: Math.random() * W * 0.7, y: Math.random() * hz * 0.3, vx: 70 + Math.random() * 50, vy: 28 + Math.random() * 20, life: 0.9 })
        meteorT = 8 + Math.random() * 12
      }
      for (const m of meteors) {
        m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt
        if (hd) {
          const tx = m.x - m.vx / 5, ty = m.y - m.vy / 5
          const g = cx.createLinearGradient(m.x, m.y, tx, ty)
          g.addColorStop(0, `rgba(255,245,225,${Math.max(0, m.life)})`); g.addColorStop(1, 'rgba(255,245,225,0)')
          cx.strokeStyle = g; cx.lineWidth = 0.35; cx.lineCap = 'round'
          cx.beginPath(); cx.moveTo(m.x, m.y); cx.lineTo(tx, ty); cx.stroke()
          continue
        }
        for (let i = 0; i < 12; i++) {
          cx.fillStyle = `rgba(255,245,225,${Math.max(0, m.life) * (1 - i / 12)})`
          cx.fillRect(Math.round(m.x - (m.vx / 60) * i), Math.round(m.y - (m.vy / 60) * i), 1, 1)
        }
      }
      meteors = meteors.filter(m => m.life > 0)

      // clouds
      for (const c of clouds) {
        c.x += c.v * dt
        if (c.x > W + 10) c.x = -c.w - 10
        c.rows.forEach(([ox, rw], i) => {
          if (hd) softEllipse(c.x + ox + rw / 2, c.y + i, rw / 2, 2.2, i === 0 ? 'rgba(255,200,220,0.1)' : 'rgba(110,70,150,0.16)')
          else {
            cx.fillStyle = i === 0 ? 'rgba(255,200,220,0.16)' : `rgba(110,70,150,${0.22 - i * 0.03})`
            cx.fillRect(Math.round(c.x + ox), c.y + i, rw, 1)
          }
        })
      }

      for (const w of wins) {
        const a = 0.75 + 0.25 * Math.sin(t * 2 + w.ph) * Math.sin(t * 5.3 + w.ph)
        cx.fillStyle = `rgba(255,205,110,${a})`
        if (hd) cx.fillRect(w.x + 0.15, w.y + 0.15, w.s - 0.3, w.s - 0.3)
        else cx.fillRect(w.x, w.y, w.s, w.s)
      }

      cx.globalCompositeOperation = 'lighter'
      for (const h of hang) glow(h.x, h.y + 1, 4, 0.5 + 0.15 * Math.sin(t * 4 + h.ph), '255,90,50')
      cx.globalCompositeOperation = 'source-over'
      for (const h of hang) {
        if (hd) circle(cx, h.x, h.y + 1, 0.95, '#ff4a2a')
        else { cx.fillStyle = '#ff4a2a'; cx.fillRect(h.x - 1, h.y, 2, 2) }
      }

      // moon path on water
      const N = Math.min(16, Math.floor((H - hz) / 2) - 1)
      for (let i = 0; i < N; i++) {
        const k = 1 - i / N
        const w = q(moon.r * 1.8 * k * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 1.3)))
        cx.fillStyle = `rgba(255,232,180,${0.5 * k})`
        cx.fillRect(q(moon.x - w / 2 + Math.sin(t + i) * 2), hz + 2 + i * 2, w, hd ? 0.6 : 1)
      }

      // water glints
      if (Math.random() < 0.35) glints.push({ x: Math.random() * W, y: hz + 3 + Math.random() * (H - hz - 4), life: 1, w: 2 + Math.floor(Math.random() * 4) })
      for (const g of glints) {
        g.life -= dt * 0.9
        cx.fillStyle = `rgba(220,190,255,${0.3 * Math.sin(g.life * Math.PI)})`
        cx.fillRect(q(g.x), q(g.y), g.w, hd ? 0.35 : 1)
      }
      glints = glints.filter(g => g.life > 0)

      // sky lanterns
      if (!reduce) {
        spawnT -= dt
        if (spawnT <= 0 && lan.length < MAX_LANTERNS) {
          lan.push(newLantern(Math.random() * W, hz - 2 - Math.random() * 6))
          spawnT = 1.4 + Math.random() * 1.6
        }
      }
      lan.sort((a, b) => a.s - b.s)
      for (const l of lan) {
        l.age += dt
        l.y -= l.vy * dt
        l.x = l.x0 + Math.sin(t * 0.5 + l.ph) * l.amp + l.age * 0.6
        const a = Math.min(1, l.age * 1.5, Math.max(0, (l.y + 10) / (hz * 0.25)))
        if (l.y > hz * 0.35) {
          const ry = q(hz + (hz - l.y) * 0.45)
          if (ry < H - 1) {
            cx.globalCompositeOperation = 'lighter'
            for (let i = 0; i < 3; i++) {
              cx.fillStyle = `rgba(${l.glow},${0.2 * a * (1 - i / 3)})`
              cx.fillRect(q(l.x - 1 + Math.sin(t * 3 + i + l.ph)), ry + i * 2, l.s + 1, hd ? 0.5 : 1)
            }
            cx.globalCompositeOperation = 'source-over'
          }
        }
        drawLantern(l, t, a)
      }
      lan = lan.filter(l => {
        if (l.y > -20) return true
        l.tag?.remove()
        return false
      })

      for (const b of boats) {
        b.x += b.v * dt
        if (b.x < -8) b.x = W + 8
        if (b.x > W + 8) b.x = -8
        drawBoat(b, t)
      }

      // fireflies + sparks
      cx.globalCompositeOperation = 'lighter'
      for (const f of flies) {
        f.ph += dt * f.sp
        const x = f.x + Math.sin(f.ph * 1.3) * 6, y = f.y + Math.sin(f.ph * 2.1) * 3
        const a = Math.max(0, Math.sin(t * 1.5 + f.bl))
        if (a < 0.05) continue
        glow(x, y, 3, 0.35 * a, '255,230,120')
        if (hd) circle(cx, x, y, 0.28, `rgba(255,245,170,${a})`)
        else { cx.fillStyle = `rgba(255,245,170,${a})`; cx.fillRect(Math.round(x), Math.round(y), 1, 1) }
      }
      for (const p of sparks) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 6 * dt
        const c = `rgba(${p.c},${Math.max(0, p.life)})`
        if (hd) circle(cx, p.x, p.y, 0.25, c)
        else { cx.fillStyle = c; cx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1) }
      }
      cx.globalCompositeOperation = 'source-over'
      sparks = sparks.filter(p => p.life > 0)

      // wish tags follow their lantern
      for (const l of lan) if (l.tag) {
        const op = l.age < 0.6 ? l.age / 0.6 : Math.max(0, 1 - (l.age - l.hold) / 2)
        l.tag.style.opacity = op
        l.tag.style.transform = `translate(${l.x * P}px, ${(l.y - l.s * 3) * P - 40}px) translateX(-50%)`
        if (op <= 0 && l.age > l.hold) { l.tag.remove(); l.tag = null }
      }

      raf = requestAnimationFrame(frame)
    }

    function burst(x, y, c) {
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2, v = 8 + Math.random() * 20
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: 0.8 + Math.random() * 0.7, c })
      }
    }

    // wish: { text, name, color, mine } or null for a plain lantern
    function release(wish, x, y) {
      const color = wish?.color
      x = x ?? (wish && !wish.mine ? Math.random() * W * 0.9 + W * 0.05 : W / 2 + (Math.random() - 0.5) * W * 0.3)
      y = y ?? hz - 4
      const l = newLantern(x, y, 3, color)
      l.vy *= 0.8
      if (wish?.text && lan.filter(o => o.tag).length < MAX_TAGS + (wish.mine ? 1 : 0)) {
        const el = document.createElement('div')
        el.className = 'wish-tag' + (wish.mine ? ' mine' : '')
        el.style.setProperty('--c', COLORS[color]?.swatch || '#ffc94a')
        const who = document.createElement('small')
        who.textContent = wish.mine ? 'your wish' : wish.name || 'someone wished'
        const txt = document.createElement('span')
        txt.textContent = wish.text
        el.append(who, txt)
        wrap.current.appendChild(el)
        l.tag = el
        l.hold = wish.mine ? 7 : 5
      }
      lan.push(l)
      burst(x, y, COLORS[color]?.glow || '255,210,120')
      if (!wish || wish.mine) cb.current?.(wish)
    }
    api.current.release = w => release(w)
    api.current.rebuild = build

    const onClick = e => {
      const r = cv.getBoundingClientRect()
      release(null, (e.clientX - r.left) / P, (e.clientY - r.top) / P)
    }
    cv.addEventListener('pointerdown', onClick)

    build()
    const ro = new ResizeObserver(build)
    ro.observe(cv)
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      cv.removeEventListener('pointerdown', onClick)
      lan.forEach(l => l.tag?.remove())
      api.current.rebuild = null
    }
  }, [])

  return (
    <div className="sky" ref={wrap}>
      <canvas ref={canvas} aria-label="Night sky full of lanterns over a river town. Click to release a lantern." />
    </div>
  )
})

export default Sky
