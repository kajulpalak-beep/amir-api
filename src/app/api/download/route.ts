import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { Readable } from 'stream';
import { extractVideoId, resolvePreview, pickAudioFormat, type SnapytPreview } from '@/lib/snapyt';
import { fetchToTemp, prepareMerged, resolveMergedUrl } from '@/lib/media';
import { resolveQuality, type QualityChoice } from '@/lib/quality';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

function sanitizeName(name: string): string {
  return (
    name
      .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90) || 'video'
  );
}

function fileHeaders(contentType: string, filename: string, sizeBytes: number | null) {
  const h: Record<string, string> = {
    'Content-Type': contentType,
    'Content-Disposition': `attachment; filename="download.${filename.split('.').pop()}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    'Cache-Control': 'no-store',
    ...CORS,
  };
  if (sizeBytes && sizeBytes > 0) h['Content-Length'] = String(sizeBytes);
  return h;
}

function streamFile(p: string): ReadableStream<Uint8Array> {
  return Readable.toWeb(fs.createReadStream(p)) as unknown as ReadableStream<Uint8Array>;
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ ok: false, error: message }, { status, headers: CORS });
}

/**
 * GET /api/download?url=<youtube link>&<quality>
 *
 *   &1080 &720 &480 &360 &240 &144 …  -> that video quality, ALWAYS merged
 *                                        with audio by snapyt's own server-side
 *                                        combine — never a silent file
 *   &audio                            -> best M4A audio
 *   &opus                             -> best Opus audio
 *   &best                             -> highest available quality
 *   &raw=1                            -> untouched video-only stream (advanced)
 *   &fmt=N / &fmr=N                   -> legacy snapyt per-video option index
 *   &proxy=1                          -> force proxying instead of redirect
 *   (no quality param)                -> best available quality
 *
 * Delivery: small files (<= ~35 MB) stream through this server with a proper
 * filename and Content-Length. Larger files (720p/1080p merges) return a
 * 302 redirect to snapyt's finished-file URL, so the big transfer runs
 * directly between snapyt and the downloader at full speed — the platform
 * gateway kills long-running proxied responses. snapyt's file URL is gated
 * by a signed ticket, not by IP, so any client can follow it.
 *
 * Nothing is processed locally: no ffmpeg exists in this project. snapyt has
 * no server-side MP3, so &audio (M4A) is the audio format.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawSearch = req.nextUrl.search.replace(/^\?/, '');

  // The caller may paste the YouTube link un-encoded (…?si=…&fmr=1 splits the
  // url parameter). Fall back to finding the video id anywhere in the query.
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
    return jsonError('Missing or invalid "url" — use /api/download?url=<youtube link>&1080', 400);
  }

  try {
    let preview = await resolvePreview(url);
    let choice: QualityChoice | null;
    try {
      choice = resolveQuality(preview, sp);
    } catch {
      choice = null;
    }
    if (!choice) return jsonError('No downloadable quality found for this video', 404);

    if (choice.mp3Requested) {
      return jsonError(
        'MP3 is not available server-side (snapyt converts MP3 only inside the browser). Use &audio — the M4A track, it plays everywhere.',
        400,
      );
    }
    if (!choice.format) return jsonError('Requested quality is not available', 404);

    try {
      return await deliver(preview, choice, sp.get('proxy') === '1');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Download failed';
      // expired upstream metadata -> force re-resolve once and retry
      if (!/stream HTTP [45]\d\d|HTTP 4\d\d|expired|no longer/i.test(msg)) throw e;
      preview = await resolvePreview(url, { force: true });
      choice = resolveQuality(preview, sp);
      if (!choice?.format || choice.mp3Requested) throw e;
      return await deliver(preview, choice, sp.get('proxy') === '1');
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Download failed';
    return jsonError(msg, 502);
  }
}

/** Build the response for a quality choice. HD videos come out of snapyt's
 * server-side combine (video + audio in one playable file). There is
 * deliberately NO fallback to a raw video-only stream: if the merge cannot
 * be done we return an error instead of a silent video.
 *
 * Files estimated above PROXY_LIMIT are delivered as a 302 redirect to
 * snapyt's finished-file URL (signed ticket, no IP lock) — the platform
 * gateway cuts long proxied transfers, and this way the client downloads
 * at snapyt's full speed. */
const PROXY_LIMIT = 35 * 1024 * 1024;

async function deliver(preview: SnapytPreview, choice: QualityChoice, forceProxy: boolean): Promise<NextResponse> {
  const format = choice.format!;
  const base = sanitizeName(preview.title);
  const videoOnly = format.kind === 'video-only';

  if (videoOnly && !choice.raw) {
    const audio = pickAudioFormat(preview, format.ext === 'webm' ? 'opus' : 'm4a');
    const estimated = (format.bytes ?? 0) + (audio?.bytes ?? 0);

    if (!forceProxy && estimated > PROXY_LIMIT) {
      const mergedUrl = await resolveMergedUrl(preview, format);
      return new NextResponse(null, {
        status: 302,
        headers: {
          Location: mergedUrl,
          'Cache-Control': 'no-store',
          ...CORS,
        },
      });
    }

    const file = await prepareMerged(preview, format);
    const container = file.contentType.includes('webm') ? 'webm' : 'mp4';
    const stream = streamFile(file.filePath);
    file.cleanup();
    return new NextResponse(stream, {
      headers: fileHeaders(file.contentType, `${base} ${choice.quality}p.${container}`, file.sizeBytes),
    });
  }

  const file = await fetchToTemp(preview, format, false);
  const stream = streamFile(file.filePath);
  file.cleanup();
  const name =
    format.kind === 'audio-only'
      ? `${base} audio.${file.ext}`
      : videoOnly
        ? `${base} ${choice.quality}p video-only.${format.ext}`
        : `${base} ${choice.quality}p.${format.ext}`;
  return new NextResponse(stream, {
    headers: fileHeaders(file.contentType, name, file.sizeBytes),
  });
}
