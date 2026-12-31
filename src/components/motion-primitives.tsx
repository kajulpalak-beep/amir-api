'use client';

/**
 * Motion-Primitives kit — adapted from
 * github.com/itsjwill/motion-primitives-website
 *
 * Everything is tuned for a mobile-heavy audience:
 *  - entrance animations run ONCE (framer-motion, opacity/y/blur only)
 *  - ambient loops are pure CSS (background-position / transform)
 *  - mouse-follow effects are disabled on touch (pointer: fine only)
 *  - every ambient loop is frozen under prefers-reduced-motion
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
} from 'framer-motion';
import { cn } from '@/lib/utils';

const EASE_OUT = [0.215, 0.61, 0.355, 1] as const;

/* ------------------------------------------------------------------ */
/* BlurFade — one-shot blurred entrance (repo: blur-fade)              */
/* ------------------------------------------------------------------ */

interface BlurFadeProps {
  children: ReactNode;
  className?: string;
  /** seconds */
  delay?: number;
  duration?: number;
  /** px offset */
  y?: number;
  /** animate when scrolled into view instead of on mount */
  inView?: boolean;
  once?: boolean;
}

export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.55,
  y = 16,
  inView = false,
  once = true,
}: BlurFadeProps) {
  const reduce = useReducedMotion();
  const hidden = reduce ? false : { opacity: 0, y, filter: 'blur(8px)' };
  const shown = { opacity: 1, y: 0, filter: 'blur(0px)' };

  return (
    <motion.div
      className={className}
      initial={hidden}
      {...(inView && !reduce
        ? { whileInView: shown, viewport: { once, margin: '-8% 0px' } }
        : { animate: shown })}
      transition={{ duration, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* WordReveal — word-by-word rise (repo: text-reveal, framer variant)  */
/* ------------------------------------------------------------------ */

interface WordRevealProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
}

export function WordReveal({ text, className, delay = 0, stagger = 0.06 }: WordRevealProps) {
  const reduce = useReducedMotion();
  const words = text.split(' ');

  if (reduce) return <span className={className}>{text}</span>;

  return (
    <span className={cn('inline-block', className)} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          aria-hidden
          className="inline-block will-change-transform"
          initial={{ opacity: 0, y: '0.7em' }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: delay + i * stagger, ease: EASE_OUT }}
        >
          {w}
          {i < words.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* ShinyText — sweeping highlight (repo: shiny-text, CSS powered)      */
/* ------------------------------------------------------------------ */

export function ShinyText({
  children,
  className,
  baseColor = 'rgba(255,255,255,0.4)',
  highlight = '#ffffff',
}: {
  children: ReactNode;
  className?: string;
  baseColor?: string;
  highlight?: string;
}) {
  return (
    <span
      className={cn(
        'animate-shimmer inline-block bg-clip-text text-transparent',
        className,
      )}
      style={{
        backgroundImage: `linear-gradient(110deg, ${baseColor} 45%, ${highlight} 50%, ${baseColor} 55%)`,
        backgroundSize: '200% 100%',
        WebkitBackgroundClip: 'text',
      }}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* GradientText — flowing gradient (repo: gradient-text animate)       */
/* ------------------------------------------------------------------ */

export function GradientText({
  children,
  className,
  gradient = 'from-red-500 via-orange-400 to-amber-300',
}: {
  children: ReactNode;
  className?: string;
  gradient?: string;
}) {
  return (
    <span
      className={cn(
        'animate-gradient-x inline-block bg-gradient-to-r bg-[length:200%_auto] bg-clip-text text-transparent',
        gradient,
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Marquee — infinite loop (repo: marquee), pauses on hover            */
/* ------------------------------------------------------------------ */

interface MarqueeProps {
  children: ReactNode;
  className?: string;
  reverse?: boolean;
  /** css duration, e.g. "40s" */
  duration?: string;
  gap?: string;
  pauseOnHover?: boolean;
}

export function Marquee({
  children,
  className,
  reverse = false,
  duration = '40s',
  gap = '1rem',
  pauseOnHover = true,
}: MarqueeProps) {
  return (
    <div
      className={cn('group flex overflow-hidden select-none', className)}
      style={{ '--gap': gap, '--duration': duration } as CSSProperties}
      aria-label="Highlights"
    >
      {[0, 1].map((copy) => (
        <div
          key={copy}
          aria-hidden={copy === 1}
          className={cn(
            'animate-marquee flex shrink-0 items-center justify-around gap-[var(--gap)] pr-[var(--gap)] will-change-transform',
            reverse && '[animation-direction:reverse]',
            pauseOnHover && 'group-hover:[animation-play-state:paused]',
          )}
        >
          {children}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* BorderBeam — light running along the card border (repo style,       */
/* offset-path based; hidden where unsupported)                        */
/* ------------------------------------------------------------------ */

interface BorderBeamProps {
  className?: string;
  /** beam length in px */
  size?: number;
  /** one lap in seconds */
  duration?: number;
  colorFrom?: string;
  colorTo?: string;
  delay?: number;
}

export function BorderBeam({
  className,
  size = 130,
  duration = 7,
  colorFrom = '#f97316',
  colorTo = '#ef4444',
  delay = 0,
}: BorderBeamProps) {
  return (
    <div
      aria-hidden
      style={
        {
          '--size': `${size}px`,
          '--duration': `${duration}s`,
          '--color-from': colorFrom,
          '--color-to': colorTo,
          '--delay': `-${delay}s`,
        } as CSSProperties
      }
      className={cn(
        'beam-host pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent',
        '[mask-clip:padding-box,border-box] [mask-composite:intersect] [mask:linear-gradient(transparent,transparent),linear-gradient(white,white)]',
        'after:absolute after:aspect-square after:w-[var(--size)] after:animate-border-beam after:[animation-delay:var(--delay)]',
        'after:[background:linear-gradient(to_left,transparent,var(--color-from),var(--color-to),transparent)]',
        'after:[offset-anchor:calc(var(--size))_50%] after:[offset-path:rect(0_auto_auto_0_round_var(--size))]',
        className,
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* GlowCard — cursor-follow radial glow (repo: glow-card).             */
/* Touch devices skip the listeners entirely — zero cost on mobile.    */
/* ------------------------------------------------------------------ */

interface GlowCardProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  glowColor?: string;
}

export function GlowCard({
  children,
  className,
  innerClassName,
  glowColor = 'rgba(239, 68, 68, 0.28)',
}: GlowCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: -600, y: -600 });
  const [opacity, setOpacity] = useState(0);
  const finePointer = useRef(false);

  useEffect(() => {
    finePointer.current = window.matchMedia('(pointer: fine)').matches;
  }, []);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!finePointer.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseEnter={() => finePointer.current && setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]',
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(520px circle at ${pos.x}px ${pos.y}px, ${glowColor}, transparent 45%)`,
        }}
      />
      <div className={cn('relative z-10 h-full', innerClassName)}>{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* NumberTicker — spring count-up when scrolled into view              */
/* ------------------------------------------------------------------ */

export function NumberTicker({
  value,
  prefix = '',
  suffix = '',
  duration = 1.6,
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-10% 0px' });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || reduce) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - p, 4);
      setDisplay(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, reduce, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {reduce ? value : display}
      {suffix}
    </span>
  );
}
