'use client';

import { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Youtube,
  Download,
  ClipboardPaste,
  Loader2,
  Video,
  Music,
  Clock,
  Link2,
  Zap,
  ShieldCheck,
  Braces,
  TriangleAlert,
  X,
  FileVideo,
  Sparkle,
  Facebook,
  MessageCircle,
  BadgeCheck,
  MousePointerClick,
  ListChecks,
  HardDriveDownload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import {
  BlurFade,
  WordReveal,
  ShinyText,
  GradientText,
  Marquee,
  BorderBeam,
  GlowCard,
  NumberTicker,
} from '@/components/motion-primitives';

interface FormatInfo {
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
  raw_url?: string;
  note?: string;
}

interface InfoResponse {
  ok: boolean;
  error?: string;
  video?: { id: string; title: string; thumbnail: string; duration_sec: number | null };
  formats?: FormatInfo[];
}

function fmtDuration(sec: number | null): string {
  if (!sec || sec <= 0) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function fmtBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

const YT_RE =
  /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com\/(watch\?[^#]*v=[\w-]+|shorts\/[\w-]+|embed\/[\w-]+|live\/[\w-]+|v\/[\w-]+)|youtu\.be\/[\w-]+)/i;

const OWNER = {
  name: 'Mian Amir',
  role: 'Owner & Developer',
  facebook: 'https://www.facebook.com/profile.php?id=61595397904295',
  whatsapp: 'https://wa.me/923114397148',
};

const QUALITY_CHIPS = [
  '4K · 2160p',
  '2K · 1440p',
  '1080p Full HD',
  '720p HD',
  '480p',
  '360p',
  '240p',
  '144p',
  'M4A Audio',
  'Opus Audio',
  'Free JSON API',
  'No Ads',
  'Shorts Ready',
  'Sound Always On',
];

export default function HomeClient() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<InfoResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchInfo = useCallback(
    async (rawUrl: string) => {
      const target = rawUrl.trim();
      if (!target) {
        toast.error('Please paste a YouTube link first');
        return;
      }
      if (!YT_RE.test(target)) {
        toast.error('That does not look like a YouTube video or Shorts link');
        return;
      }
      setLoading(true);
      setError(null);
      setInfo(null);
      try {
        const res = await fetch(`/api/info?url=${encodeURIComponent(target)}`);
        const data: InfoResponse = await res.json();
        if (!data.ok) throw new Error(data.error || 'Could not fetch video info');
        setInfo(data);
        toast.success('Video found — choose a format below');
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Something went wrong';
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        toast.error('Clipboard is empty');
        return;
      }
      setUrl(text.trim());
      if (YT_RE.test(text.trim())) fetchInfo(text.trim());
    } catch {
      toast.error('Clipboard access unavailable — paste manually');
    }
  };

  const formats = info?.formats ?? [];

  const videoFormats = useMemo(
    () =>
      formats
        .filter((f) => f.kind !== 'audio-only')
        .sort((a, b) => (b.height ?? 0) - (a.height ?? 0)),
    [formats],
  );
  const audioFormats = useMemo(
    () =>
      formats
        .filter((f) => f.kind === 'audio-only')
        .sort((a, b) => (b.bitrate_kbps ?? 0) - (a.bitrate_kbps ?? 0)),
    [formats],
  );

  const reset = () => {
    setUrl('');
    setInfo(null);
    setError(null);
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#08070c] text-zinc-100 selection:bg-red-600/30">
      {/* ---------- animated background (CSS only) ---------- */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <div className="animate-aurora aurora-bg absolute inset-x-0 top-0 h-[65vh] opacity-30 blur-[14px]" />
        <div className="absolute -top-28 -left-28 h-72 w-72 animate-float rounded-full bg-red-600/20 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 animate-float-delayed rounded-full bg-violet-600/15 blur-3xl" />
        <div className="bg-grid-fade absolute inset-0" />
      </div>

      {/* ---------- header ---------- */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#08070c]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#" className="flex items-center gap-2.5">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-orange-500 shadow-lg shadow-red-600/30">
              <Youtube className="h-5 w-5 text-white" />
              <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight">SnapGrab</span>
              <span className="block text-[11px] font-medium text-zinc-500">
                by <span className="text-zinc-400">Mian Amir</span>
              </span>
            </div>
          </a>
          <div className="flex items-center gap-2">
            <a
              href="#owner"
              className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white sm:flex"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-orange-400 text-[10px] font-bold text-white">
                MA
              </span>
              Owner
            </a>
            <a
              href="#api"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              <Braces className="h-3.5 w-3.5" />
              API
            </a>
          </div>
        </div>
      </header>

      {/* ---------- main ---------- */}
      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
        {/* hero */}
        <section className="text-center">
          <BlurFade>
            <Badge
              variant="outline"
              className="mb-5 rounded-full border-red-500/30 bg-red-950/20 px-4 py-1.5 text-xs text-red-300"
            >
              <Sparkle className="mr-1.5 h-3.5 w-3.5 text-red-400" />
              <ShinyText baseColor="rgba(252,165,165,0.45)" highlight="#fecaca">
                No ads · No sign-up · Unlimited · 4K ready
              </ShinyText>
            </Badge>
          </BlurFade>

          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-6xl">
            <WordReveal text="Download YouTube" delay={0.1} />{' '}
            <motion.span
              className="animate-gradient-x inline-block bg-gradient-to-r from-red-500 via-orange-400 to-amber-300 bg-[length:200%_auto] bg-clip-text text-transparent will-change-transform"
              initial={{ opacity: 0, y: '0.7em' }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.28, ease: [0.215, 0.61, 0.355, 1] }}
            >
              videos &amp; audio
            </motion.span>
            <br />
            <WordReveal text="in seconds" delay={0.5} className="text-zinc-100" />{' '}
            <WordReveal text="— not minutes." delay={0.62} className="text-zinc-500" />
          </h1>

          <BlurFade delay={0.55} className="mx-auto mt-5 max-w-xl">
            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              Paste a video, Shorts or music link — grab MP4 up to{' '}
              <span className="font-semibold text-zinc-200">2160p</span> with sound merged, or clean{' '}
              <span className="font-semibold text-zinc-200">M4A / Opus</span> audio. Everything
              streams straight through this site.
            </p>
          </BlurFade>

          {/* input card with border beam */}
          <BlurFade delay={0.7} className="mx-auto mt-9 max-w-2xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchInfo(url);
              }}
            >
              <div className="relative rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 shadow-2xl shadow-black/50">
                <BorderBeam size={80} duration={7} colorFrom="#f97316" colorTo="#ef4444" />
                <div className="flex flex-col gap-2 rounded-xl bg-black/30 p-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <Input
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://youtube.com/shorts/… or youtu.be/…"
                      className="h-12 border-white/10 bg-black/40 pl-10 pr-10 text-sm text-white placeholder:text-zinc-600 focus-visible:ring-red-600/60 sm:text-base"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="YouTube link"
                    />
                    {url && (
                      <button
                        type="button"
                        onClick={reset}
                        aria-label="Clear input"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-500 transition hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={pasteFromClipboard}
                      className="h-12 border-white/10 bg-white/[0.05] px-4 text-zinc-300 hover:bg-white/10 hover:text-white"
                    >
                      <ClipboardPaste className="mr-1 h-4 w-4" /> Paste
                    </Button>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="btn-shine h-12 flex-1 bg-gradient-to-r from-red-600 to-orange-500 px-6 font-semibold text-white shadow-lg shadow-red-600/30 transition-transform hover:scale-[1.02] active:scale-95 sm:flex-none"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Fetching…
                        </>
                      ) : (
                        <>
                          <Download className="mr-2 h-4 w-4" /> Get formats
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          </BlurFade>

          {/* quality marquee */}
          <BlurFade delay={0.85} className="mx-auto mt-7 max-w-2xl">
            <Marquee duration="32s" gap="0.6rem">
              {QUALITY_CHIPS.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-zinc-300"
                >
                  {c}
                </span>
              ))}
            </Marquee>
            <div className="pointer-events-none -mt-9 flex justify-between">
              <div className="h-9 w-12 bg-gradient-to-r from-[#08070c] to-transparent" />
              <div className="h-9 w-12 bg-gradient-to-l from-[#08070c] to-transparent" />
            </div>
          </BlurFade>
        </section>

        {/* stats */}
        {!info && !loading && (
          <BlurFade inView delay={0.1} className="mx-auto mt-14 max-w-3xl">
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: 2160, suffix: 'p', label: 'Max quality' },
                { value: 100, suffix: '%', label: 'Free forever' },
                { value: 14, suffix: '+', label: 'Formats per video' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-5 text-center"
                >
                  <NumberTicker
                    value={s.value}
                    suffix={s.suffix}
                    className="bg-gradient-to-r from-red-500 to-orange-400 bg-clip-text text-2xl font-extrabold text-transparent sm:text-3xl"
                  />
                  <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </BlurFade>
        )}

        {/* loading skeleton */}
        {loading && (
          <div className="mx-auto mt-12 max-w-3xl space-y-4">
            <div className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="skeleton-shimmer h-24 w-40 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2.5 py-1">
                <div className="skeleton-shimmer h-5 w-3/4 rounded-md" />
                <div className="skeleton-shimmer h-4 w-1/3 rounded-md" />
                <div className="skeleton-shimmer h-4 w-1/2 rounded-md" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton-shimmer h-16 rounded-xl" />
              ))}
            </div>
          </div>
        )}

        {/* error */}
        {error && !loading && (
          <BlurFade className="mx-auto mt-12 max-w-2xl">
            <div className="flex items-start gap-3 rounded-2xl border border-red-900/50 bg-red-950/25 p-4 text-sm text-red-300">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Could not process this link</p>
                <p className="mt-0.5 text-red-400/90">{error}</p>
              </div>
            </div>
          </BlurFade>
        )}

        {/* result */}
        {info?.video && !loading && (
          <section className="mx-auto mt-12 max-w-3xl">
            <BlurFade>
              {/* video card */}
              <GlowCard className="rounded-2xl">
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                  <div className="relative w-full shrink-0 overflow-hidden rounded-xl sm:w-56">
                    <img
                      src={info.video.thumbnail}
                      alt={info.video.title}
                      className="aspect-video w-full object-cover transition-transform duration-500 hover:scale-105"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                    />
                    {info.video.duration_sec ? (
                      <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        {fmtDuration(info.video.duration_sec)}
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 text-base font-semibold leading-snug text-white sm:text-lg">
                      {info.video.title}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                      <span className="flex items-center gap-1">
                        <Video className="h-3.5 w-3.5 text-red-400" /> {videoFormats.length} video
                        formats
                      </span>
                      <span className="flex items-center gap-1">
                        <Music className="h-3.5 w-3.5 text-fuchsia-400" /> {audioFormats.length}{' '}
                        audio formats
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />{' '}
                        {fmtDuration(info.video.duration_sec) || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </GlowCard>
            </BlurFade>

            {/* formats */}
            <BlurFade delay={0.12} className="mt-6">
              <Tabs defaultValue="video">
                <TabsList className="grid w-full grid-cols-2 rounded-xl border border-white/10 bg-white/[0.04]">
                  <TabsTrigger
                    value="video"
                    className="gap-1.5 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-600 data-[state=active]:to-orange-500 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-red-600/25"
                  >
                    <FileVideo className="h-4 w-4" /> Video
                  </TabsTrigger>
                  <TabsTrigger
                    value="audio"
                    className="gap-1.5 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-fuchsia-600 data-[state=active]:to-purple-500 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-fuchsia-600/25"
                  >
                    <Music className="h-4 w-4" /> Audio (M4A / Opus)
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="video" className="mt-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {videoFormats.map((f, i) => (
                      <BlurFade key={f.id} inView delay={Math.min(i * 0.05, 0.4)} y={10}>
                        <FormatRow f={f} />
                      </BlurFade>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="audio" className="mt-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {audioFormats.map((f, i) => (
                      <BlurFade key={f.id} inView delay={Math.min(i * 0.05, 0.4)} y={10}>
                        <FormatRow f={f} />
                      </BlurFade>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </BlurFade>
          </section>
        )}

        {/* features */}
        {!info && !loading && (
          <section className="mx-auto mt-16 max-w-3xl">
            <BlurFade inView>
              <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">
                Built to feel <GradientText>effortless</GradientText>
              </h2>
            </BlurFade>
            <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {[
                {
                  icon: Zap,
                  title: 'Fast server-side grab',
                  text: 'Files stream through this site at full speed — no pop-ups, no waiting rooms, no redirects into ad farms.',
                },
                {
                  icon: ShieldCheck,
                  title: 'HD with sound',
                  text: 'Every quality — up to 4K — comes merged with audio by the server. Never a silent video, never a re-encode.',
                },
                {
                  icon: Braces,
                  title: 'API included',
                  text: 'The same engine is exposed as a free JSON API. Build bots, apps and tools on top of it.',
                },
              ].map((c, i) => (
                <BlurFade key={c.title} inView delay={0.1 + i * 0.1}>
                  <GlowCard className="h-full rounded-2xl">
                    <div className="h-full p-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-600/25 to-orange-500/15 text-red-400">
                        <c.icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-white">{c.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{c.text}</p>
                    </div>
                  </GlowCard>
                </BlurFade>
              ))}
            </div>
          </section>
        )}

        {/* how it works */}
        {!info && !loading && (
          <section className="mx-auto mt-16 max-w-3xl">
            <BlurFade inView>
              <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">
                Three steps. <ShinyText>Zero friction.</ShinyText>
              </h2>
            </BlurFade>
            <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {[
                {
                  icon: MousePointerClick,
                  step: '01',
                  title: 'Paste the link',
                  text: 'Copy any YouTube video, Shorts or music URL and drop it in the box above.',
                },
                {
                  icon: ListChecks,
                  step: '02',
                  title: 'Pick a quality',
                  text: 'From 4K video with sound to lightweight 360p or pure M4A audio.',
                },
                {
                  icon: HardDriveDownload,
                  step: '03',
                  title: 'Save it',
                  text: 'One tap and the file lands straight in your gallery or downloads folder.',
                },
              ].map((c, i) => (
                <BlurFade key={c.step} inView delay={0.1 + i * 0.1}>
                  <div className="relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                    <span className="absolute -right-1 -top-3 select-none text-6xl font-black text-white/[0.05]">
                      {c.step}
                    </span>
                    <c.icon className="h-5 w-5 text-orange-400" />
                    <h3 className="mt-3 text-sm font-semibold text-white">{c.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{c.text}</p>
                  </div>
                </BlurFade>
              ))}
            </div>
          </section>
        )}

        {/* owner */}
        <section id="owner" className="mx-auto mt-16 max-w-3xl scroll-mt-24">
          <BlurFade inView>
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
              <div
                aria-hidden
                className="animate-border-flow absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,#ef4444,#f97316,transparent)] bg-[length:50%_100%]"
              />
              <div
                aria-hidden
                className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-red-600/10 blur-3xl"
              />
              <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
                {/* avatar with pulse rings */}
                <div className="relative shrink-0">
                  <span className="animate-pulse-ring absolute inset-0 rounded-full border-2 border-red-500/50" />
                  <span
                    className="animate-pulse-ring absolute inset-0 rounded-full border border-orange-400/40"
                    style={{ animationDelay: '1.2s' }}
                  />
                  <div className="animate-glow-pulse flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-red-500 via-orange-500 to-amber-400 p-[3px] shadow-xl shadow-red-600/30">
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#0b0a10] text-xl font-black tracking-tight text-white">
                      MA
                    </div>
                  </div>
                  <span className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-2 border-[#0b0a10] bg-emerald-500" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-red-400">
                    {OWNER.role}
                  </p>
                  <h3 className="mt-1 flex items-center justify-center gap-1.5 text-2xl font-extrabold tracking-tight sm:justify-start">
                    {OWNER.name}
                    <BadgeCheck className="h-5 w-5 text-sky-400" />
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-400 sm:mx-0">
                    Creator of <span className="font-semibold text-zinc-200">SnapGrab</span> — this
                    downloader and its free API. For feedback, ideas or collabs, reach out any time.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                    <a
                      href={OWNER.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-shine inline-flex h-11 items-center gap-2 rounded-xl bg-[#1877F2] px-5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-transform hover:scale-[1.04] active:scale-95"
                    >
                      <Facebook className="h-4 w-4" /> Facebook
                    </a>
                    <a
                      href={OWNER.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-shine inline-flex h-11 items-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-[#04331a] shadow-lg shadow-emerald-500/25 transition-transform hover:scale-[1.04] active:scale-95"
                    >
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </BlurFade>
        </section>

        {/* API docs */}
        <section id="api" className="mx-auto mt-16 max-w-3xl scroll-mt-24">
          <BlurFade inView>
            <Accordion
              type="single"
              collapsible
              className="rounded-2xl border border-white/10 bg-white/[0.03] px-4"
            >
              <AccordionItem value="api-docs" className="border-white/10">
                <AccordionTrigger className="text-sm font-semibold text-zinc-200 hover:text-white hover:no-underline">
                  <span className="flex items-center gap-2">
                    <Braces className="h-4 w-4 text-red-500" />
                    Developer? Use it as a free API
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-5">
                  <div className="space-y-3 text-xs text-zinc-400">
                    <div>
                      <p className="mb-1 font-semibold text-zinc-300">1 · Get formats</p>
                      <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
{`GET /api/info?url=https://youtu.be/NdjtwZ4GSl0

→ { ok: true, video: { title, thumbnail, ... },
    formats: [ { quality: "1080",
                 download_url: "…&1080" },
               { quality: "720",  … },
               { quality: "audio", … } ] }`}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 font-semibold text-zinc-300">2 · Download a format</p>
                      <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
{`GET /api/download?url=<link>&1080    # 1080p MP4 · video + audio
GET /api/download?url=<link>&720     # 720p MP4  · video + audio
GET /api/download?url=<link>&480     # 480p MP4  · video + audio
GET /api/download?url=<link>&360     # 360p MP4  · video + audio
GET /api/download?url=<link>&audio   # M4A audio

quality goes at the END of the link: &1080 &720 &480 &360 &audio
no quality param = best available. Every video has sound (merged
server-side — no ffmpeg anywhere).`}
                      </pre>
                    </div>
                    <p className="leading-relaxed">
                      Every response is plain JSON / binary — call it from curl, your app, or
                      another frontend. CORS is open.
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </BlurFade>
        </section>
      </main>

      {/* sticky footer */}
      <footer className="relative z-10 mt-auto border-t border-white/5 bg-black/40 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-4 text-center text-xs text-zinc-500 sm:flex-row sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()}{' '}
            <span className="font-semibold text-zinc-300">SnapGrab</span> — crafted by{' '}
            <a href="#owner" className="font-semibold text-red-400 hover:text-red-300">
              {OWNER.name}
            </a>
            . Respect creators&apos; rights; download only what you&apos;re allowed to.
          </p>
          <p className="text-zinc-600">Data source: public snapyt.app endpoint</p>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function FormatRow({ f }: { f: FormatInfo }) {
  const [busy, setBusy] = useState(false);

  const isAudio = f.kind === 'audio-only';
  const quality = f.height ? `${f.height}p` : f.bitrate_kbps ? `${f.bitrate_kbps} kbps` : f.label;
  const container = f.ext.toUpperCase();

  const start = () => {
    setBusy(true);
    toast.success(`Download started — ${quality} ${container}`);
    // let the browser handle the attachment download natively
    setTimeout(() => setBusy(false), 2500);
  };

  return (
    <div className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
            isAudio
              ? 'bg-fuchsia-500/15 text-fuchsia-400'
              : 'bg-red-500/15 text-red-400'
          }`}
        >
          {isAudio ? <Music className="h-5 w-5" /> : <FileVideo className="h-5 w-5" />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">
            {quality} <span className="font-normal text-zinc-400">{container}</span>
          </p>
          <p className="truncate text-xs text-zinc-500">
            {!isAudio && <span className="text-emerald-500/90">video + audio · </span>}
            {f.bytes ? fmtBytes(f.bytes) : f.size || 'size on demand'}
            {!isAudio && f.height !== null && f.height >= 720 && (
              <span className="ml-1.5 rounded bg-emerald-600/20 px-1 py-0.5 text-[10px] font-semibold text-emerald-400">
                HD · SOUND
              </span>
            )}
          </p>
        </div>
      </div>
      <a
        href={f.download_url}
        onClick={start}
        aria-label={`Download ${quality} ${container}`}
        className={`btn-shine flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-transform active:scale-90 ${
          busy
            ? 'bg-zinc-700 text-zinc-300'
            : isAudio
              ? 'bg-fuchsia-600 text-white shadow-sm shadow-fuchsia-600/30 hover:scale-105'
              : 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-sm shadow-red-600/30 hover:scale-105'
        }`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">Download</span>
      </a>
    </div>
  );
}
