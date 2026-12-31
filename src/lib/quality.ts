/**
 * Quality-name resolution for the public API.
 *
 * The API speaks in plain quality tokens appended to the link:
 *   &1080 &720 &480 &360 &240 &144  -> that video quality (always with audio)
 *   &audio / &m4a                   -> best M4A audio
 *   &opus                           -> best Opus audio
 *   &best / &hd                     -> highest available quality
 *   &mp3                            -> recognised, but not possible server-side
 *
 * snapyt's numeric fmt indexes change from video to video, so they are only
 * accepted as a legacy fallback (&fmt=N / &fmr=N) and always mapped back to
 * a quality token. The default (no quality param) is the best quality.
 */
import type { SnapytFormat, SnapytPreview } from './snapyt';
import { pickAudioFormat } from './snapyt';

export interface QualityChoice {
  /** resolved snapyt format (null when the request is impossible, e.g. MP3) */
  format: SnapytFormat | null;
  /** canonical quality token for links: "1080" | "720" | … | "audio" | "opus" | "mp3" */
  quality: string;
  /** caller asked for the untouched video-only stream (&raw=1) */
  raw: boolean;
  /** request explicitly asked for MP3 (snapyt has no server-side MP3) */
  mp3Requested: boolean;
}

const RESERVED_KEYS = new Set(['url', 'raw', 'fmt', 'fmr', 'q']);
const HEIGHT_RE = /^(\d{3,4})p?$/;

export function availableHeights(preview: SnapytPreview): number[] {
  const set = new Set<number>();
  for (const f of preview.formats) if (f.height) set.add(f.height);
  return [...set].sort((a, b) => b - a);
}

/** best video-only format for a height (prefer MP4 over WEBM) */
export function pickVideoByHeight(preview: SnapytPreview, height: number): SnapytFormat | null {
  const pool = preview.formats.filter((f) => f.kind === 'video-only' && f.height === height);
  if (!pool.length) return null;
  pool.sort((a, b) => (a.ext === 'mp4' ? 0 : 1) - (b.ext === 'mp4' ? 0 : 1));
  return pool[0];
}

/** the native combined stream (video+audio in one file, snapyt's top option) */
export function pickCombined(preview: SnapytPreview): SnapytFormat | null {
  const pool = preview.formats.filter((f) => f.kind === 'video+audio');
  if (!pool.length) return null;
  pool.sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
  return pool[0];
}

/** highest available video quality (prefer MP4) */
export function pickBestVideo(preview: SnapytPreview): { format: SnapytFormat; quality: string } | null {
  for (const h of availableHeights(preview)) {
    const f = pickVideoByHeight(preview, h);
    if (f) return { format: f, quality: String(h) };
  }
  const combined = pickCombined(preview);
  return combined ? { format: combined, quality: String(combined.height ?? 360) } : null;
}

function chooseVideo(preview: SnapytPreview, height: number): SnapytFormat | null {
  return pickVideoByHeight(preview, height) ?? (height === 360 ? pickCombined(preview) : null);
}

function chooseAudio(preview: SnapytPreview, key: string): QualityChoice | null {
  if (key === 'opus') {
    const f = pickAudioFormat(preview, 'opus');
    return f ? { format: f, quality: 'opus', raw: false, mp3Requested: false } : null;
  }
  const f = pickAudioFormat(preview, 'm4a');
  return f ? { format: f, quality: 'audio', raw: false, mp3Requested: false } : null;
}

function matchToken(preview: SnapytPreview, key: string, raw: boolean): QualityChoice | null {
  const k = key.toLowerCase();
  if (k === 'mp3') return { format: null, quality: 'mp3', raw: false, mp3Requested: true };
  if (k === 'audio' || k === 'm4a' || k === 'opus') return chooseAudio(preview, k);
  if (k === 'best' || k === 'hd') {
    const best = pickBestVideo(preview);
    return best ? { format: best.format, quality: best.quality, raw, mp3Requested: false } : null;
  }
  const m = HEIGHT_RE.exec(k);
  if (m) {
    const h = parseInt(m[1], 10);
    const f = chooseVideo(preview, h);
    if (f) return { format: f, quality: String(h), raw, mp3Requested: false };
  }
  return null;
}

/**
 * Work out which format a request wants.
 * Priority: explicit quality keys (&1080…) > &q= > legacy &fmt/&fmr > best.
 */
export function resolveQuality(preview: SnapytPreview, sp: URLSearchParams): QualityChoice | null {
  const raw = sp.get('raw') === '1';

  // 1) named quality keys directly in the query string
  for (const key of sp.keys()) {
    if (RESERVED_KEYS.has(key)) continue;
    const hit = matchToken(preview, key, raw);
    if (hit) return hit;
  }

  // 2) &q=<token>
  const q = (sp.get('q') || '').trim();
  if (q) {
    const hit = matchToken(preview, q, raw);
    if (hit) return hit;
  }

  // 3) legacy: snapyt's own per-video option index (&fmt=N, typo &fmr=N)
  const legacy = sp.get('fmt') ?? sp.get('fmr');
  if (legacy !== null && /^\d+$/.test(legacy.trim())) {
    const f = preview.formats.find((x) => x.fmt === parseInt(legacy.trim(), 10));
    if (f) {
      if (f.ext === 'mp3') return { format: null, quality: 'mp3', raw: false, mp3Requested: true };
      if (f.kind === 'audio-only') {
        return { format: f, quality: f.ext === 'opus' ? 'opus' : 'audio', raw: false, mp3Requested: false };
      }
      return { format: f, quality: String(f.height ?? 360), raw, mp3Requested: false };
    }
  }

  // 4) default: best available quality (always delivered with audio)
  const best = pickBestVideo(preview);
  return best ? { format: best.format, quality: best.quality, raw: false, mp3Requested: false } : null;
}

/** "102.4 MB" style label from a byte count */
export function humanBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}
