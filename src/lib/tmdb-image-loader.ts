// ==========================================================================
// TMDB image loader (next.config images.loaderFile)
//
// Every <Image> on FlickPick is a TMDB URL that already names a size
// (e.g. /t/p/w342/abc.jpg). TMDB's CDN serves fixed widths for any image,
// so instead of running Next's optimizer (/_next/image: sharp + a TMDB
// fetch per request, uncached at Cloudflare) the browser loads the TMDB
// size closest to the width it needs. With a custom loader Next also turns
// /_next/image off, which a scraper on ~57k IPs was flooding in Dec 2026
// until the container's health check failed and Docker killed it.
// ==========================================================================

// Widths TMDB documents (configuration API). w640 etc. return 400.
const TMDB_WIDTHS = [45, 92, 154, 185, 300, 342, 500, 780, 1280] as const;

// An "original" backdrop is often 3840 px and ~2 MB; w1280 is ~240 KB.
const ORIGINAL_CAP = 1280;

const TMDB_URL = /^https:\/\/image\.tmdb\.org\/t\/p\/([a-z0-9]+)(\/.+)$/;

interface LoaderProps {
  src: string;
  width: number;
  quality?: number;
}

export default function tmdbImageLoader({ src, width }: LoaderProps): string {
  const match = TMDB_URL.exec(src);
  const size = match?.[1];
  const path = match?.[2];
  if (!size || !path) return src;

  let pageMax: number;
  if (size === 'original') {
    pageMax = ORIGINAL_CAP;
  } else if (/^w\d+$/.test(size)) {
    pageMax = Number(size.slice(1));
  } else {
    // Height-based sizes (h632) don't map onto widths
    return src;
  }

  const fits = TMDB_WIDTHS.find((w) => w >= width) ?? ORIGINAL_CAP;
  // Never load more than the page asked for: the old optimizer could only
  // shrink the source it was given, never enlarge it
  if (fits >= pageMax) {
    return size === 'original' ? `https://image.tmdb.org/t/p/w${ORIGINAL_CAP}${path}` : src;
  }
  return `https://image.tmdb.org/t/p/w${fits}${path}`;
}
