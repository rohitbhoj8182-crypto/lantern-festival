import { useCallback, useEffect, useRef, useState } from 'react'

const CLIENT_ID = Math.random().toString(36).slice(2) + Date.now().toString(36)

// Loads everyone's wishes from the API, listens for new ones live,
// and calls onRemoteWish for wishes made by other people.
export function useWishes(onRemoteWish) {
  const [wishes, setWishes] = useState([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('loading') // loading | live | offline
  const cb = useRef(onRemoteWish)
  cb.current = onRemoteWish

  const add = useCallback(w => {
    setWishes(list => (list.some(x => x.id === w.id) ? list : [w, ...list].slice(0, 100)))
  }, [])

  useEffect(() => {
    let es, alive = true
    fetch('/api/wishes?limit=60')
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(d => {
        if (!alive) return
        setWishes(d.wishes); setTotal(d.total); setStatus('live')
        es = new EventSource('/api/stream')
        es.onmessage = e => {
          let msg
          try { msg = JSON.parse(e.data) } catch { return }
          if (msg.type !== 'wish') return
          setTotal(msg.total)
          add(msg.wish)
          if (msg.from !== CLIENT_ID) cb.current?.(msg.wish)
        }
        es.onerror = () => setStatus(es.readyState === EventSource.CLOSED ? 'offline' : 'live')
      })
      .catch(() => alive && setStatus('offline'))
    return () => { alive = false; es?.close() }
  }, [add])

  const send = useCallback(async ({ text, name, color }) => {
    const r = await fetch('/api/wishes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, name, color, clientId: CLIENT_ID }),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(d.error || 'Could not save your wish.')
    add(d.wish); setTotal(d.total)
    return d.wish
  }, [add])

  return { wishes, total, status, send }
}

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
