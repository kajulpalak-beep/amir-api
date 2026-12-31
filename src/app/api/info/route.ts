import { NextRequest, NextResponse } from 'next/server';
import { extractVideoId, resolvePreview, pickAudioFormat } from '@/lib/snapyt';
import { availableHeights, pickVideoByHeight, pickCombined, resolveQuality, humanBytes, type QualityChoice } from '@/lib/quality';

export const dynamic = 'force-dynamic';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

interface FormatEntry {
  quality: string;
  id: string;
  label: string;
  ext: string;
  kind: 'video+audio' | 'video-only' | 'audio-only';
  bytes: number | null;
  size: string;
  bitrate_kbps: number | null;
  height: number | null;
  download_url: string;
  raw_url: string;
  note: string;
}

/**
 * GET /api/info?url=<youtube link>[&1080|&720|&480|&360|&audio|…]
 *
 * Returns video metadata + every downloadable quality. Download links carry
 * the quality token at the end of the URL (&1080, &720, &480, &360, &audio…)
 * — every video link delivers the file WITH audio (snapyt's server-side
 * combine does the merging; this project ships no ffmpeg).
 *
 * If a quality token is passed, the matching format is also echoed back in
 * the top-level "selected" field.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawSearch = req.nextUrl.search.replace(/^\?/, '');

  // Tolerate un-encoded links: …?si=… splits the url param, so find the
  // video id anywhere in the raw query string as a fallback.
  let url = sp.get('url')?.trim() || '';
  let videoId = extractVideoId(url);
  if (!videoId && rawSearch) {
    try {
      videoId = extractVideoId(decodeURIComponent(rawSearch));
    } catch {
      videoId = extractVideoId(rawSearch);
    }
    if (videoId) url = `https://www.youtube.com/watch?v=${videoId}`;
  }
  if (!videoId) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Missing "url" query parameter — use /api/info?url=<youtube link>',
      },
      { status: 400, headers: CORS },
    );
  }

  try {
    const preview = await resolvePreview(url);

    // Behind the platform proxy the app may see an internal host
    // (0.0.0.0:3000, *.fcapp.run VPC host, localhost). Resolve the real
    // public origin: PUBLIC_ORIGIN env > public-looking Host header >
    // the deployment's own public domain.
    const fwdHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
      .replace(/:\d+$/, '');
    const looksPublic =
      !!fwdHost &&
      !/^(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(fwdHost) &&
      !/\.fcapp\.run$/i.test(fwdHost);
    const origin =
      process.env.PUBLIC_ORIGIN ||
      (looksPublic ? `https://${fwdHost}` : 'https://amir-api.space-z.ai');

    const canonical = `https://www.youtube.com/watch?v=${preview.videoId}`;
    const dl = (quality: string, raw = false) =>
      `/api/download?url=${encodeURIComponent(canonical)}&${quality}${raw ? '&raw=1' : ''}`;
    const abs = (p: string) => `${origin}${p}`;

    const bestAudio = pickAudioFormat(preview, 'm4a');
    const entries: FormatEntry[] = [];

    /* one entry per available video height, highest first — every one is
     * delivered merged with audio (snapyt server-side combine) */
    for (const h of availableHeights(preview)) {
      let format = pickVideoByHeight(preview, h);
      if (!format && h === 360) format = pickCombined(preview);
      if (!format) continue;
      const audioBytes = format.kind === 'video-only' && bestAudio?.bytes ? bestAudio.bytes : 0;
      const bytes = format.bytes ? format.bytes + audioBytes : null;
      entries.push({
        quality: String(h),
        id: format.id,
        label: `${h}p ${format.ext.toUpperCase()}`,
        ext: format.ext,
        kind: 'video+audio',
        bytes,
        size: bytes ? `≈ ${humanBytes(bytes)}` : format.sizeLabel || '',
        bitrate_kbps: null,
        height: h,
        download_url: abs(dl(String(h))),
        raw_url: abs(dl(String(h), true)),
        note: 'video + audio merged (snapyt server)',
      });
    }

    /* audio entries */
    const pushAudio = (f: typeof bestAudio, quality: string) => {
      if (!f) return;
      entries.push({
        quality,
        id: f.id,
        label: f.label,
        ext: f.ext,
        kind: 'audio-only',
        bytes: f.bytes,
        size: f.sizeLabel || humanBytes(f.bytes),
        bitrate_kbps: f.bitrate ?? null,
        height: null,
        download_url: abs(dl(quality)),
        raw_url: abs(dl(quality)),
        note: 'audio only',
      });
    };
    const m4a = pickAudioFormat(preview, 'm4a');
    pushAudio(m4a, 'audio');
    const opus = pickAudioFormat(preview, 'opus');
    if (opus && opus.id !== m4a?.id) pushAudio(opus, 'opus');

    /* optional: echo the requested quality back (&1080 etc.) */
    const choice: QualityChoice | null = resolveQuality(preview, sp);
    const selected: QualityChoice | FormatEntry | undefined =
      choice && !choice.mp3Requested
        ? entries.find((e) => e.quality === choice.quality) ?? {
        quality: choice.quality,
        id: choice.format?.id ?? '',
        label: choice.format?.label ?? choice.quality,
        ext: choice.format?.ext ?? 'mp4',
        kind: 'video+audio',
        bytes: choice.format?.bytes ?? null,
        size: humanBytes(choice.format?.bytes ?? null),
        bitrate_kbps: choice.format?.bitrate ?? null,
        height: choice.format?.height ?? null,
        download_url: abs(dl(choice.quality)),
        raw_url: abs(dl(choice.quality, true)),
        note: 'video + audio merged (snapyt server)',
      }
        : undefined;

    return NextResponse.json(
      {
        ok: true,
        video: {
          id: preview.videoId,
          title: preview.title,
          thumbnail: preview.thumbnail,
          duration_sec: preview.durationSec,
        },
        ...(selected ? { selected } : {}),
        formats: entries,
      },
      { headers: CORS },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to resolve video';
    return NextResponse.json({ ok: false, error: msg }, { status: 502, headers: CORS });
  }
}
