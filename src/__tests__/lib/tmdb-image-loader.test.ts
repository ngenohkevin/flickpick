import { describe, it, expect } from 'vitest';
import tmdbImageLoader from '@/lib/tmdb-image-loader';
import nextConfig from '../../../next.config';

const tmdb = (size: string, path = '/abc123.jpg') => `https://image.tmdb.org/t/p/${size}${path}`;

describe('tmdbImageLoader', () => {
  it('serves the smallest TMDB size that covers the requested width', () => {
    expect(tmdbImageLoader({ src: tmdb('w342'), width: 128 })).toBe(tmdb('w154'));
    expect(tmdbImageLoader({ src: tmdb('w500'), width: 300 })).toBe(tmdb('w300'));
    expect(tmdbImageLoader({ src: tmdb('w780'), width: 640 })).toBe(tmdb('w780'));
  });

  it('serves the smallest size for tiny icons', () => {
    expect(tmdbImageLoader({ src: tmdb('w92'), width: 16 })).toBe(tmdb('w45'));
  });

  it('never serves more than the size the page asked for', () => {
    expect(tmdbImageLoader({ src: tmdb('w342'), width: 342 })).toBe(tmdb('w342'));
    expect(tmdbImageLoader({ src: tmdb('w342'), width: 384 })).toBe(tmdb('w342'));
    expect(tmdbImageLoader({ src: tmdb('w342'), width: 1920 })).toBe(tmdb('w342'));
    expect(tmdbImageLoader({ src: tmdb('w45'), width: 640 })).toBe(tmdb('w45'));
  });

  it('caps "original" at w1280 (an original backdrop is ~2 MB)', () => {
    expect(tmdbImageLoader({ src: tmdb('original'), width: 640 })).toBe(tmdb('w780'));
    expect(tmdbImageLoader({ src: tmdb('original'), width: 1200 })).toBe(tmdb('w1280'));
    expect(tmdbImageLoader({ src: tmdb('original'), width: 1920 })).toBe(tmdb('w1280'));
    expect(tmdbImageLoader({ src: tmdb('original'), width: 20 })).toBe(tmdb('w45'));
  });

  it('ignores quality (TMDB has no quality setting)', () => {
    expect(tmdbImageLoader({ src: tmdb('w500'), width: 185, quality: 90 })).toBe(tmdb('w185'));
  });

  it('leaves height-based TMDB sizes alone', () => {
    expect(tmdbImageLoader({ src: tmdb('h632'), width: 128 })).toBe(tmdb('h632'));
  });

  it('leaves local and other-host images alone', () => {
    expect(tmdbImageLoader({ src: '/placeholder-poster.svg', width: 256 })).toBe('/placeholder-poster.svg');
    expect(tmdbImageLoader({ src: '/_next/static/media/logo.abc.png', width: 64 })).toBe(
      '/_next/static/media/logo.abc.png'
    );
    expect(tmdbImageLoader({ src: 'https://example.com/t/p/w500/x.jpg', width: 92 })).toBe(
      'https://example.com/t/p/w500/x.jpg'
    );
  });

  it('keeps nested TMDB paths intact', () => {
    expect(tmdbImageLoader({ src: tmdb('w500', '/a/b.png'), width: 90 })).toBe(tmdb('w92', '/a/b.png'));
  });
});

describe('next.config images', () => {
  // The scraper flood hit /_next/image. With a custom loader, Next turns
  // that endpoint off (404) and every <Image> loads straight from TMDB.
  it('uses the TMDB loader instead of the built-in optimizer', () => {
    expect(nextConfig.images?.loader).toBe('custom');
    expect(nextConfig.images?.loaderFile).toBe('./src/lib/tmdb-image-loader.ts');
    expect(nextConfig.images?.unoptimized).not.toBe(true);
  });
});
