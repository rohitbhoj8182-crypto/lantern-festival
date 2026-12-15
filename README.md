# Lantern Night

A pixel-art lantern festival site. Visitors write a wish, pick a lantern colour and release it into the sky; everyone's wishes are stored in MongoDB and rise live in every open page. Music is generated in the browser with Web Audio.

## Run

Needs Node 20+ and a MongoDB server (local default: `mongodb://127.0.0.1:27017`).

```
npm install
npm run dev      # API on :3001 + Vite on :5173 (proxies /api)
```

Production: `npm run build && npm start` serves the site and API together on `PORT` (default 3001).

## Config (.env)

| Variable      | Default                       |
|---------------|-------------------------------|
| `MONGO_URI` (or `MONGODB_URI`) | `mongodb://127.0.0.1:27017` |
| `DB_NAME`     | `lantern_night`               |
| `PORT`        | `3001`                        |

## API

- `GET /api/wishes?limit=60`: latest wishes and total count
- `POST /api/wishes` `{ text, name?, color? }`: text 1–80 chars, name up to 24, color one of `ember gold rose moon`; 6 per minute per IP
- `GET /api/stream`: Server-Sent Events, one message per new wish

## Deploy on Render

1. In MongoDB Atlas → **Network Access**, allow `0.0.0.0/0` (Render's IPs change).
2. Render Dashboard → **New → Blueprint** → pick this repo (uses `render.yaml`).
3. Paste your Atlas connection string as `MONGO_URI` when asked.

Render builds with `npm ci --include=dev && npm run build` and starts with `npm start`, which serves the site and the API on one port. Health check: `/healthz`.

Author: rohit bhoj
