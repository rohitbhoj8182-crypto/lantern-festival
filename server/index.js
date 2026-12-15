// Lantern Night API: stores wishes in MongoDB and streams new ones to every open page.
import express from 'express'
import { MongoClient } from 'mongodb'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const PORT = Number(process.env.PORT) || 3001
const MONGODB_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017'
const DB_NAME = process.env.DB_NAME || 'lantern_night'
const COLORS = ['ember', 'gold', 'rose', 'moon']

const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
try {
  await client.connect()
} catch (err) {
  console.error(`Could not connect to MongoDB (${MONGODB_URI.replace(/\/\/[^@]*@/, '//***@')}): ${err.message}`)
  console.error('If this is MongoDB Atlas, check Network Access allows your IP, and the user/password are right.')
  process.exit(1)
}
const wishes = client.db(DB_NAME).collection('wishes')
await wishes.createIndex({ createdAt: -1 })
console.log(`MongoDB connected: ${MONGODB_URI.includes('mongodb+srv') ? 'Atlas' : 'local'} → ${DB_NAME}.wishes`)

const app = express()
app.set('trust proxy', 1) // one proxy in front (Vite in dev, Render in production)
app.use(express.json({ limit: '4kb' }))

const clean = (s, max) =>
  String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)

const toPublic = d => ({
  id: d._id.toString(), text: d.text, name: d.name, color: d.color, createdAt: d.createdAt,
})

const wrap = fn => (req, res, next) => fn(req, res).catch(next)

// --- live stream of new wishes (Server-Sent Events) ---
const listeners = new Set()
function broadcast(payload) {
  const msg = `data: ${JSON.stringify(payload)}\n\n`
  for (const res of listeners) res.write(msg)
}
app.get('/api/stream', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  res.flushHeaders()
  res.write('retry: 3000\n\n')
  listeners.add(res)
  const ping = setInterval(() => res.write(': ping\n\n'), 25000)
  req.on('close', () => { clearInterval(ping); listeners.delete(res) })
})

app.get('/healthz', (req, res) => res.json({ ok: true }))

// --- simple per-IP rate limit: 6 wishes a minute ---
const hits = new Map()
function limited(ip) {
  const now = Date.now()
  const list = (hits.get(ip) || []).filter(t => now - t < 60000)
  list.push(now)
  hits.set(ip, list)
  return list.length > 6
}
setInterval(() => {
  const now = Date.now()
  for (const [ip, list] of hits) if (list.every(t => now - t > 60000)) hits.delete(ip)
}, 60000).unref()

app.get('/api/wishes', wrap(async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 60))
  const [docs, total] = await Promise.all([
    wishes.find().sort({ createdAt: -1 }).limit(limit).toArray(),
    wishes.countDocuments(),
  ])
  res.json({ wishes: docs.map(toPublic), total })
}))

app.post('/api/wishes', wrap(async (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ error: 'Too many lanterns at once. Take a breath and try again in a minute.' })
  const text = clean(req.body?.text, 80)
  const name = clean(req.body?.name, 24)
  const color = COLORS.includes(req.body?.color) ? req.body.color : 'ember'
  const clientId = clean(req.body?.clientId, 40)
  if (!text) return res.status(400).json({ error: 'A wish needs a few words.' })

  const doc = { text, name, color, createdAt: new Date() }
  const { insertedId } = await wishes.insertOne(doc)
  const wish = toPublic({ ...doc, _id: insertedId })
  const total = await wishes.countDocuments()
  broadcast({ type: 'wish', wish, total, from: clientId })
  res.status(201).json({ wish, total })
}))

// --- serve the built site in production (npm start) ---
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')))
}

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'The wish server stumbled. Please try again.' })
})

const server = app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`))

const shutdown = async () => {
  for (const res of listeners) res.end()
  server.close()
  await client.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
