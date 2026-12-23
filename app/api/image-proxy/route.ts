import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

export const runtime = 'nodejs';

const ALLOWED_HOSTS = new Set([
  'ypvuxujhtvckryvzvdaw.supabase.co',
  'images.unsplash.com',
]);

const CACHE_DIR = path.join(os.tmpdir(), 'hijibiji-image-cache');
const MAX_MEMORY_CACHE_ENTRIES = 60;
const UPSTREAM_TIMEOUT_MS = 25000;

const memoryCache = new Map<string, Buffer>();
const inFlight = new Map<string, Promise<Buffer>>();

function setMemoryCache(key: string, buf: Buffer) {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  }
  memoryCache.set(key, buf);
  if (memoryCache.size > MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
}

async function ensureCacheDir() {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
  } catch {
    // Ignore mkdir race errors
  }
}

function getCacheKey(url: string, width: number, quality: number): string {
  return crypto.createHash('sha256').update(`${url}|${width}|${quality}`).digest('hex');
}

function validateImageUrl(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_HOSTS.has(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function respondWithWebp(buffer: Buffer): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

async function fetchAndOptimize(
  targetUrl: string,
  width: number,
  quality: number
): Promise<Buffer> {
  const response = await fetch(targetUrl, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: {
      Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
    },
  });

  if (!response.ok) {
    throw new Error(`Upstream image fetch failed: ${response.status}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new Error(`Unexpected content-type: ${contentType}`);
  }

  const inputBuffer = Buffer.from(await response.arrayBuffer());

  return sharp(inputBuffer)
    .rotate()
    .resize({ width, withoutEnlargement: true, fit: 'inside' })
    .webp({ quality })
    .toBuffer();
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsedUrl = validateImageUrl(searchParams.get('url'));

  if (!parsedUrl) {
    return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
  }

  const rawWidth = parseInt(searchParams.get('w') || '800', 10);
  const rawQuality = parseInt(searchParams.get('q') || '75', 10);
  const width = Number.isFinite(rawWidth) ? Math.min(Math.max(rawWidth, 32), 1920) : 800;
  const quality = Number.isFinite(rawQuality) ? Math.min(Math.max(rawQuality, 40), 90) : 75;

  const targetUrl = parsedUrl.toString();
  const cacheKey = getCacheKey(targetUrl, width, quality);

  // 1. In-memory cache hit
  const memHit = memoryCache.get(cacheKey);
  if (memHit) {
    setMemoryCache(cacheKey, memHit);
    return respondWithWebp(memHit);
  }

  // 2. Disk cache hit
  const diskPath = path.join(CACHE_DIR, `${cacheKey}.webp`);
  try {
    const diskBuf = await fs.readFile(diskPath);
    setMemoryCache(cacheKey, diskBuf);
    return respondWithWebp(diskBuf);
  } catch {
    // Cache miss
  }

  // 3. Deduplicated fetch + sharp WebP optimization
  let pending = inFlight.get(cacheKey);
  if (!pending) {
    pending = fetchAndOptimize(targetUrl, width, quality)
      .then(async (optimized) => {
        setMemoryCache(cacheKey, optimized);
        await ensureCacheDir();
        await fs.writeFile(diskPath, optimized).catch(() => {});
        return optimized;
      })
      .finally(() => {
        inFlight.delete(cacheKey);
      });
    inFlight.set(cacheKey, pending);
  }

  try {
    const optimized = await pending;
    return respondWithWebp(optimized);
  } catch (err: any) {
    console.warn('Image proxy fallback redirect:', targetUrl, err?.message || err);
    // Safe fallback: redirect directly to the validated Supabase/Unsplash HTTPS URL instead of 500
    return NextResponse.redirect(targetUrl, { status: 302 });
  }
}
