/**
 * HTTP layer that shells out to curl.
 *
 * Why: snapyt sits behind Cloudflare, which challenges Node/undici's TLS
 * fingerprint ("Just a moment...", HTTP 403) while curl passes cleanly.
 * All upstream snapyt calls therefore go through curl subprocesses.
 */
import { spawn } from 'child_process';
import fs from 'fs';
import fsp from 'fs/promises';

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const META_MARK = '@@SNAPGRAB_META@@';

export interface CurlTextResult {
  status: number;
  text: string;
  contentType: string;
}

export interface CurlFileResult {
  status: number;
  contentType: string;
  sizeBytes: number;
  filePath: string;
}

interface CurlOpts {
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
  timeoutSec?: number;
}

function baseArgs(url: string, opts: CurlOpts): string[] {
  const args = [
    '-s',
    '-L',
    '--compressed',
    '--max-time', String(opts.timeoutSec ?? 90),
  ];
  // Optional upstream proxy: set PROXY_URL to route ALL snapyt traffic through
  // it (http://user:pass@host:port, socks5://host:port, socks5h://host:port —
  // socks5h resolves DNS through the proxy too). Useful on hosts whose
  // datacenter IP range gets blocked (Render / Heroku / VPS in banned ranges).
  const proxy = process.env.PROXY_URL?.trim();
  if (proxy) args.push('--proxy', proxy);
  if (opts.body !== undefined) args.push('--data-raw', opts.body);
  const merged: Record<string, string> = {
    'User-Agent': BROWSER_UA,
    'Accept-Language': 'en-US,en;q=0.9',
    Referer: 'https://www.snapyt.app/',
    ...(opts.headers ?? {}),
  };
  for (const [k, v] of Object.entries(merged)) args.push('-H', `${k}: ${v}`);
  args.push(url);
  return args;
}

function spawnCurl(args: string[], timeoutSec: number): Promise<{ code: number; stdout: Buffer; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn('curl', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = [];
    let stderr = '';
    let size = 0;
    const timer = setTimeout(() => {
      p.kill('SIGKILL');
      reject(new Error('curl timed out'));
    }, timeoutSec * 1000 + 5000);
    p.stdout.on('data', (d: Buffer) => {
      size += d.length;
      if (size > 64 * 1024 * 1024) {
        p.kill('SIGKILL');
        clearTimeout(timer);
        reject(new Error('curl response too large'));
        return;
      }
      chunks.push(d);
    });
    p.stderr.on('data', (d) => {
      if (stderr.length < 1000) stderr += String(d);
    });
    p.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 0, stdout: Buffer.concat(chunks), stderr });
    });
    p.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

function spawnCurlToFile(args: string[], timeoutSec: number): Promise<{ code: number; meta: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn('curl', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let meta = '';
    const timer = setTimeout(() => {
      p.kill('SIGKILL');
      reject(new Error('curl timed out'));
    }, timeoutSec * 1000 + 5000);
    p.stdout.on('data', (d) => {
      meta += String(d); // with -o file, -w output comes on stdout
    });
    p.stderr.on('data', () => {});
    p.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 0, meta: meta.trim() });
    });
    p.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

function parseMetaLine(meta: string): { status: number; contentType: string } {
  // format: "<code> <type>" — type may be empty
  const m = /^(\d{3})(?:\s+(\S*))?/.exec(meta.trim());
  if (!m) return { status: 0, contentType: '' };
  return { status: parseInt(m[1], 10), contentType: m[2] || '' };
}

/** Fetch a URL and return status + body text (for JSON / HTML endpoints). */
export async function curlText(url: string, opts: CurlOpts = {}): Promise<CurlTextResult> {
  const args = [
    ...baseArgs(url, opts).slice(0, -1), // everything except the url
    '-w', `\n${META_MARK}%{http_code} %{content_type}`,
    url,
  ];
  const { code, stdout } = await spawnCurl(args, opts.timeoutSec ?? 90);
  const raw = stdout.toString('utf8');
  const markerIdx = raw.lastIndexOf(META_MARK);
  let text = raw;
  let metaLine = '';
  if (markerIdx !== -1) {
    text = raw.slice(0, markerIdx);
    metaLine = raw.slice(markerIdx + META_MARK.length).trim();
  }
  const { status, contentType } = parseMetaLine(metaLine);
  if (status === 0 && code !== 0) throw new Error(`curl failed (exit ${code})`);
  if (status === 0) throw new Error('curl returned no status');
  return { status, text, contentType };
}

/**
 * Download a URL to a file. Detects Cloudflare challenge / HTML error pages
 * and reports a proper error instead of silently saving junk.
 */
export async function curlToFile(
  url: string,
  outPath: string,
  opts: CurlOpts = {},
): Promise<CurlFileResult> {
  const args = [
    ...baseArgs(url, opts).slice(0, -1),
    '-o', outPath,
    '-w', '%{http_code} %{content_type}',
    url,
  ];
  const { code, meta } = await spawnCurlToFile(args, opts.timeoutSec ?? 300);
  const { status, contentType } = parseMetaLine(meta);
  const stat = await fsp.stat(outPath).catch(() => null);
  const sizeBytes = stat ? stat.size : 0;

  // any error status means the body is an error page, never the media file
  if (status >= 400) {
    throw new Error(`snapyt stream HTTP ${status || code}`);
  }
  if (sizeBytes === 0) throw new Error(`snapyt stream empty (curl exit ${code})`);

  // sniff tiny bodies — challenge pages are HTML under ~100KB
  if (sizeBytes < 128 * 1024) {
    const fd = fs.openSync(outPath, 'r');
    const head = Buffer.alloc(Math.min(sizeBytes, 400));
    fs.readSync(fd, head, 0, head.length, 0);
    fs.closeSync(fd);
    const s = head.toString('utf8');
    if (s.includes('Just a moment')) {
      await fsp.unlink(outPath).catch(() => {});
      throw new Error('snapyt stream blocked by Cloudflare (HTTP 403)');
    }
    if (s.trimStart().startsWith('<!DOCTYPE') || s.trimStart().startsWith('<html')) {
      await fsp.unlink(outPath).catch(() => {});
      throw new Error('snapyt stream returned an HTML error page');
    }
  }
  return {
    status: status || 200,
    contentType: contentType || 'application/octet-stream',
    sizeBytes,
    filePath: outPath,
  };
}
