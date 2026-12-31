/**
 * Media helpers — everything is served straight from snapyt's own servers.
 *
 * HD video downloads (video-only formats) go through snapyt's server-side
 * merge job queue (vd_mux_start / vd_mux_status / vd_mux?job=…): their
 * server combines the video and audio tracks and hands back one playable
 * file. Nothing is processed locally — no ffmpeg, no conversion.
 *
 * Source streams always come from snapyt's server-side download endpoint
 * (via curl, see lib/http.ts).
 */
import fsp from 'fs/promises';
import os from 'os';
import path from 'path';
import type { SnapytFormat, SnapytPreview } from './snapyt';
import { startMux, pollMux, pickAudioFormat, streamUrls } from './snapyt';
import { curlToFile, type CurlFileResult } from './http';

const TMP_DIR = path.join(os.tmpdir(), 'snapgrab');
fsp.mkdir(TMP_DIR, { recursive: true }).catch(() => {});

function tmpPath(ext: string): string {
  return path.join(TMP_DIR, `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`);
}

function cleanupLater(...files: (string | null | undefined)[]) {
  setTimeout(() => {
    for (const f of files) {
      if (f) fsp.unlink(f).catch(() => {});
    }
  }, 10 * 60 * 1000); // 10 min is plenty for a response to finish streaming
}

export interface PreparedFile {
  filePath: string;
  contentType: string;
  sizeBytes: number;
  cleanup: () => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Run (or re-use) a snapyt server-side merge job and resolve the URL of the
 * finished file. Mirrors snapyt's own retry chain: one normal try, then one
 * more with refresh=1 (their server re-fetches fresh YouTube metadata —
 * heals expired googlevideo urls).
 *
 * The returned URL is snapyt's "saved download" endpoint. It is gated by a
 * signed ticket, NOT by IP — it downloads fine from any machine (verified:
 * the job starter and unrelated servers both fetched the same URL).
 */
export async function resolveMergedUrl(
  preview: SnapytPreview,
  videoFormat: SnapytFormat,
): Promise<string> {
  const audio = pickAudioFormat(preview, videoFormat.ext === 'webm' ? 'opus' : 'm4a');
  let lastErr: Error | null = null;

  for (const refresh of [false, true]) {
    try {
      return await runMuxJobUrl(preview, videoFormat, audio, refresh);
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error('merge failed');
      // expired metadata is worth a refreshed retry; other errors usually not
      if (!/merge|prepare|expired|HTTP 4/i.test(lastErr.message)) throw lastErr;
    }
  }
  throw lastErr || new Error('snapyt HD merge failed');
}

async function runMuxJobUrl(
  preview: SnapytPreview,
  videoFormat: SnapytFormat,
  audio: SnapytFormat,
  refresh: boolean,
): Promise<string> {
  const job = await startMux(preview, videoFormat.fmt, audio.fmt, { px: 'auto', refresh });

  // Cached pair: snapyt kept the result of an earlier identical merge.
  let url = job.downloadUrl;

  // Poll until done (their own JS polls every ~2.5 s). The cap keeps the
  // HTTP response inside the platform's gateway window; a timed-out job
  // keeps running on snapyt, so the retry finds it cached and returns fast.
  if (!url) {
    const deadline = Date.now() + 85 * 1000;
    for (;;) {
      await sleep(Math.min(Math.max(job.pollInterval, 1000), 8000));
      const st = await pollMux(job);
      if (st.status === 'done' && st.downloadUrl) {
        url = st.downloadUrl;
        break;
      }
      if (st.status === 'error') {
        throw new Error(st.message || 'snapyt HD merge failed');
      }
      if (Date.now() > deadline) {
        throw new Error(
          'snapyt HD merge is still running — request the same link again in a minute, the finished file is cached and returns instantly',
        );
      }
    }
  }
  return url;
}

/**
 * Merge a video-only format with a matching audio track using snapyt's own
 * server-side HD combine (their ffmpeg, their servers). We start the job,
 * wait for it, and pull the finished file to a temp file.
 */
export async function prepareMerged(
  preview: SnapytPreview,
  videoFormat: SnapytFormat,
): Promise<PreparedFile> {
  const url = await resolveMergedUrl(preview, videoFormat);

  // Pull the finished file through curl (Cloudflare-safe layer).
  const out = tmpPath(videoFormat.ext === 'webm' ? 'webm' : 'mp4');
  const res = await curlToFile(url, out, {
    timeoutSec: 300,
    headers: { Referer: 'https://www.snapyt.app/video-preview/' },
  });
  const container = res.contentType.includes('webm') ? 'webm' : 'mp4';
  return {
    filePath: res.filePath,
    contentType: container === 'webm' ? 'video/webm' : 'video/mp4',
    sizeBytes: res.sizeBytes,
    cleanup: () => cleanupLater(out),
  };
}

// audio pairing uses pickAudioFormat from ./snapyt directly

/**
 * Fetch a format to a temp file and hand back a node read stream — this is
 * the direct passthrough path (formats that need no processing).
 */
export async function fetchToTemp(
  preview: SnapytPreview,
  format: SnapytFormat,
  refresh: boolean,
): Promise<PreparedFile & { ext: string; stream: ReadableStream<Uint8Array> }> {
  const out = tmpPath(format.ext || 'bin');
  let res: CurlFileResult | null = null;
  let lastErr: unknown;
  for (const url of streamUrls(preview, format, refresh)) {
    try {
      res = await curlToFile(url, out, {
        timeoutSec: 300,
        headers: { Referer: 'https://www.snapyt.app/video-preview/' },
      });
      break;
    } catch (e) {
      lastErr = e;
      await fsp.unlink(out).catch(() => {});
    }
  }
  if (!res) throw lastErr;
  const ext = res.contentType.includes('audio/webm') ? 'webm' : format.ext;
  const fs = await import('fs');
  const { Readable } = await import('stream');
  const stream = Readable.toWeb(
    fs.createReadStream(res.filePath),
  ) as unknown as ReadableStream<Uint8Array>;
  return {
    filePath: res.filePath,
    sizeBytes: res.sizeBytes,
    ext,
    contentType: ext === 'webm' && format.kind === 'audio-only' ? 'audio/webm' : guessContentType(format),
    cleanup: () => cleanupLater(res.filePath),
    stream,
  };
}

function guessContentType(format: SnapytFormat): string {
  switch (format.ext) {
    case 'mp4':
      return 'video/mp4';
    case 'webm':
      return format.kind === 'audio-only' ? 'audio/webm' : 'video/webm';
    case 'm4a':
      return 'audio/mp4';
    case 'opus':
      return 'audio/ogg';
    case 'mp3':
      return 'audio/mpeg';
    default:
      return 'application/octet-stream';
  }
}
