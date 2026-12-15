import { useCallback, useEffect, useRef, useState } from 'react'
import Sky from './components/Sky.jsx'
import Sprite from './components/Sprite.jsx'
import { createMusic } from './music.js'
import { useWishes, timeAgo } from './useWishes.js'
import { COLORS, COLOR_KEYS } from './colors.js'

const LANTERNS = [
  { id: 'sky', name: 'Sky lantern', text: 'Paper and bamboo, lifted by a small flame. Each one carries a wish up past the rooftops.' },
  { id: 'round', name: 'Red round lantern', text: 'Hung in long garlands over the streets, glowing red for luck and warmth.' },
  { id: 'lotus', name: 'Lotus river lantern', text: 'Set gently on the water to drift downstream, a light for those we remember.' },
  { id: 'rabbit', name: 'Moon rabbit lantern', text: 'Carried by children through the market, a little friend for the moon.' },
]

const PROGRAMME = [
  ['18:00', 'Market opens', 'Lantern makers, sweet rice cakes and tea along the riverbank.'],
  ['19:00', 'Lighting the streets', 'Every garland in town is lit, one street at a time.'],
  ['19:45', 'River lanterns', 'Lotus lanterns are set on the water at the old stone steps.'],
  ['20:30', 'Music on the water', 'Zither, flute and drums from the boats.'],
  ['21:15', 'The great release', 'Thousands of sky lanterns rise together.'],
  ['22:30', 'Moon viewing', 'Quiet hour by the river, warm drinks, wishes shared.'],
]

const STEPS = [
  ['Write your wish', 'Keep it short and true. It only needs to make sense to you.'],
  ['Hold it a moment', 'Let the lantern fill with warm air until it tugs at your hands.'],
  ['Let it go', 'Open your hands and watch it climb. Breathe out with it.'],
]

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage off */ } }

export default function App() {
  const sky = useRef(null)
  const music = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(0.7)
  const [text, setText] = useState('')
  const [name, setName] = useState(() => load('ln-name', ''))
  const [color, setColor] = useState(() => load('ln-color', 'ember'))
  const [mode, setMode] = useState(() =>
    location.hash === '#hd' ? 'hd' : location.hash === '#pixel' ? 'pixel' : load('ln-mode', 'pixel'))
  const [mine, setMine] = useState(() => load('ln-mine', []))
  const [notice, setNotice] = useState('')
  const [shown, setShown] = useState(24)
  const [, tick] = useState(0)

  useEffect(() => { save('ln-mode', mode); document.documentElement.dataset.mode = mode }, [mode])
  useEffect(() => save('ln-mine', mine), [mine])
  useEffect(() => save('ln-name', name), [name])
  useEffect(() => save('ln-color', color), [color])
  useEffect(() => { const id = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(id) }, [])

  const getMusic = () => (music.current ??= createMusic())

  // someone else's wish arrives live: it rises in our sky too
  const onRemote = useCallback(w => {
    sky.current?.release({ ...w, mine: false })
    music.current?.chime()
  }, [])
  const { wishes, total, status, send } = useWishes(onRemote)

  // now and then, an earlier wish from someone else drifts up again
  const pool = useRef([])
  pool.current = wishes.filter(w => !mine.includes(w.id))
  useEffect(() => {
    const id = setInterval(() => {
      const p = pool.current
      if (p.length && !document.hidden) sky.current?.release({ ...p[Math.floor(Math.random() * Math.min(p.length, 60))], mine: false })
    }, 7000)
    return () => clearInterval(id)
  }, [])

  const toggleMusic = async () => {
    const m = getMusic()
    if (m.playing) { m.stop(); setPlaying(false) }
    else {
      try { await m.start(); m.setVolume(volume); setPlaying(true) } catch { setPlaying(false) }
    }
  }

  const onRelease = useCallback(() => { music.current?.chime() }, [])

  const submit = async e => {
    e.preventDefault()
    const t = text.trim().slice(0, 80)
    if (!music.current?.playing) toggleMusic()
    if (!t) { sky.current?.release(null); return }
    sky.current?.release({ text: t, name: name.trim(), color, mine: true })
    setText('')
    setNotice('')
    try {
      const w = await send({ text: t, name: name.trim(), color })
      setMine(m => [w.id, ...m].slice(0, 200))
    } catch (err) {
      setNotice(status === 'offline'
        ? 'Your lantern is in the sky, but the wish server is not reachable, so it was not saved.'
        : err.message)
    }
  }

  const changeVolume = e => {
    const v = +e.target.value
    setVolume(v); music.current?.setVolume(v)
  }

  const resend = w => {
    sky.current?.release({ ...w, mine: false })
    music.current?.chime()
    document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <header className="top">
        <a href="#top" className="logo"><Sprite name="sky" scale={2} color={color} /> Lantern Night</a>
        <nav className="scroll">
          <a href="#wishes">Wishes</a>
          <a href="#lanterns">Lanterns</a>
          <a href="#programme">Programme</a>
          <a href="#how">How to</a>
        </nav>
        <div className="mode" role="group" aria-label="Graphics style">
          {[['pixel', 'Pixel'], ['hd', 'HD']].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}>{label}</button>
          ))}
        </div>
        {playing && (
          <label className="vol">
            <span className="sr">Volume</span>
            <input type="range" min="0" max="1" step="0.05" value={volume} onChange={changeVolume} />
          </label>
        )}
        <button className="music" onClick={toggleMusic} aria-pressed={playing} aria-label={playing ? 'Pause music' : 'Play music'}>
          <span className={`eq ${playing ? 'on' : ''}`}><i /><i /><i /></span>
          <span className="label">{playing ? 'Pause music' : 'Play music'}</span>
        </button>
      </header>

      <main id="top">
        <section className="hero">
          <Sky ref={sky} onRelease={onRelease} mode={mode} />
          <div className="hero-copy">
            <h1>Send a wish into the sky</h1>
            <p>Everyone here watches it rise.</p>
            <form onSubmit={submit} className={`wish-form ${text ? 'open' : ''}`}>
              <div className="bar">
                <label htmlFor="wish" className="sr">Your wish</label>
                <input id="wish" value={text} onChange={e => setText(e.target.value)}
                  placeholder="Write a wish…" maxLength={80} autoComplete="off" />
                <button type="submit" className="go">Release</button>
              </div>
              <div className="extra" aria-hidden={!text}>
                <div className="extra-in">
                  <label htmlFor="name" className="sr">Your name, optional</label>
                  <input id="name" value={name} onChange={e => setName(e.target.value)} tabIndex={text ? 0 : -1}
                    placeholder="Your name (optional)" maxLength={24} autoComplete="nickname" />
                  <div className="swatches" role="radiogroup" aria-label="Lantern colour">
                    {COLOR_KEYS.map(k => (
                      <button type="button" key={k} role="radio" aria-checked={color === k} aria-label={COLORS[k].label}
                        title={COLORS[k].label} className="swatch" style={{ '--c': COLORS[k].swatch }}
                        tabIndex={text ? 0 : -1} onClick={() => setColor(k)} />
                    ))}
                  </div>
                </div>
              </div>
            </form>
            {notice && <p className="notice" role="status">{notice}</p>}
          </div>
        </section>

        <section id="wishes" className="band wishes">
          <div className="inner">
            <div className="wall-head">
              <div>
                <h2>Wishes from everyone</h2>
                <p>Every lantern here was sent by someone visiting tonight. Tap one to send it up into the sky again.</p>
              </div>
              <div className="big-count">
                <b>{status === 'loading' ? '…' : total.toLocaleString()}</b>
                <span className={`live ${status}`}><i />{status === 'offline' ? 'server offline' : 'lanterns released'}</span>
              </div>
            </div>

            {status === 'offline' && (
              <p className="empty">The wish server is not reachable right now, so only lanterns sent from this screen will rise. Start it with <code>npm run dev</code>.</p>
            )}
            {status === 'live' && !wishes.length && (
              <p className="empty">No wishes yet. Yours can be the first light in the sky.</p>
            )}

            <ul className="wall">
              {wishes.slice(0, shown).map((w, i) => (
                <li key={w.id} style={{ '--c': COLORS[w.color]?.swatch, '--d': `${(i % 6) * -0.7}s` }}
                  className={mine.includes(w.id) ? 'mine' : ''}>
                  <button type="button" onClick={() => resend(w)} aria-label={`Send up again: ${w.text}`}>
                    <Sprite name="sky" scale={3} color={w.color} />
                    <span className="wt">{w.text}</span>
                    <span className="wm">
                      {mine.includes(w.id) ? 'You' : w.name || 'Someone'} · {timeAgo(w.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {wishes.length > shown && (
              <button className="more" onClick={() => setShown(s => s + 24)}>Show more wishes</button>
            )}
          </div>
        </section>

        <section id="lanterns" className="band lanterns">
          <div className="inner">
            <h2>Four lanterns of the night</h2>
            <div className="grid">
              {LANTERNS.map(l => (
                <article key={l.id} className="card">
                  <div className="stage"><Sprite name={l.id} scale={7} /></div>
                  <h3>{l.name}</h3>
                  <p>{l.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="programme" className="band programme">
          <div className="inner">
            <h2>The evening, hour by hour</h2>
            <ol className="timeline">
              {PROGRAMME.map(([time, title, body]) => (
                <li key={time}>
                  <span className="time">{time}</span>
                  <span className="dot" />
                  <div><h3>{title}</h3><p>{body}</p></div>
                </li>
              ))}
            </ol>
            <p className="note">Sample programme.</p>
          </div>
        </section>

        <section id="how" className="band how">
          <div className="inner">
            <h2>How to let a lantern go</h2>
            <div className="steps">
              {STEPS.map(([t, d], i) => (
                <div key={t} className="step">
                  <span className="num">{i + 1}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              ))}
            </div>
            <a href="#top" className="cta" onClick={() => setTimeout(() => document.getElementById('wish')?.focus(), 400)}>
              Send a lantern now
            </a>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="inner">
          <span className="logo"><Sprite name="round" scale={2} /> Lantern Night</span>
          <p>A pixel festival of light. The music is composed live in your browser, so no two evenings sound the same.</p>
        </div>
      </footer>
    </>
  )
}
