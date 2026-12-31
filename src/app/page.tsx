import HomeClient from '@/components/home-client';

/**
 * Served dynamically (not prerendered) so every deploy ships fresh HTML
 * immediately — a static prerender here would be cached by the platform
 * CDN with s-maxage=31536000 and users would keep seeing the old page.
 */
export const dynamic = 'force-dynamic';

export default function Home() {
  return <HomeClient />;
}
