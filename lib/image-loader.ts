import type { ImageLoaderProps } from 'next/image';

const ALLOWED_PROXY_HOSTS = new Set([
  'ypvuxujhtvckryvzvdaw.supabase.co',
  'images.unsplash.com',
]);

export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (!src) return '';

  // Keep local assets, data URLs, and blob URLs direct
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }

  try {
    const parsed = new URL(src);
    if (parsed.protocol === 'https:' && ALLOWED_PROXY_HOSTS.has(parsed.hostname)) {
      const params = new URLSearchParams({
        url: src,
        w: String(width || 800),
        q: String(quality || 75),
      });
      return `/api/image-proxy?${params.toString()}`;
    }
  } catch {
    // Fall through and return raw src
  }

  return src;
}
