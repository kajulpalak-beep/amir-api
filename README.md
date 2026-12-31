# SnapGrab — YouTube Downloader API + Web UI

Premium YouTube video & audio downloader with a free JSON API.
**Owner: Mian Amir**

- Facebook: https://www.facebook.com/profile.php?id=61595397904295
- WhatsApp: https://wa.me/923114397148

## How it works

All YouTube fetching is delegated to snapyt.app's own servers (reverse-engineered
public endpoints), so **YouTube never sees this server's IP** — datacenter hosts
like Render, Railway, Fly or Heroku work fine. Video + audio is merged by
snapyt's server-side combine — **no ffmpeg needed anywhere**.

## API

```
GET /api/info?url=<youtube link>
    -> title, thumbnail, duration, best format + download link

GET /api/download?url=<youtube link>&1080   (also &720 &480 &360 &240 &144)
    -> MP4 video WITH audio, merged server-side by snapyt
    &audio  -> best M4A audio track
    &opus   -> best Opus audio track (in a .webm file)
    &best   -> highest available quality
    &proxy=1 -> force streaming through this server instead of 302 redirect
```

Direct streams (audio, &raw=1) come from snapyt's worker servers, with the main
site as fallback.

Large files (720p/1080p) return a 302 redirect to snapyt's signed download URL
(IP-independent), so the transfer runs at full speed straight from snapyt.

## Environment variables (all optional)

| Variable       | Purpose                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `PROXY_URL`    | Route all upstream snapyt traffic through a proxy, e.g. `http://user:pass@host:port` or `socks5h://host:port`. Use this if the host IP ever gets blocked. |
| `PUBLIC_ORIGIN`| Override the origin used in generated download links (e.g. `https://yourdomain.com`). |
| `NODE_VERSION` | On Render: set to `22` (or any Node >= 20.9).                           |

## Run locally

```bash
npm install
npm run build
npm start        # listens on PORT (default 3000)
```

## Deploy

Any Node 20.9+ host works. The server is a standard Next.js standalone build:
`node .next/standalone/server.js` respects `PORT` and `HOSTNAME`.
