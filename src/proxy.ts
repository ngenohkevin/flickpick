import { NextResponse, type NextRequest } from 'next/server';
import { SITE_URL } from '@/lib/site';

/**
 * Hosts that permanently redirect to SITE_URL. flickpick.site expires in
 * November 2026 and still carries most visitors, so send them (and search
 * engines) to the same page on the canonical domain while it lasts.
 */
export const LEGACY_HOSTS = ['flickpick.site', 'www.flickpick.site'];

export function legacyRedirect(request: NextRequest): NextResponse | null {
  const header = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '';
  const host = (header.split(',')[0] ?? '').split(':')[0]?.trim().toLowerCase() ?? '';
  if (!LEGACY_HOSTS.includes(host)) {
    return null;
  }
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(`${SITE_URL}${pathname}${search}`, 301);
}

/**
 * Images load straight from TMDB (custom loader), so Next's optimizer is
 * off. A scraper on ~57k IPs still floods /_next/image in bursts of ~30
 * requests a second; rendering the not-found page for each hit cost ~40 ms
 * and queued bursts for up to a minute. A bare 404 here costs next to
 * nothing.
 */
export const IMAGE_OPTIMIZER_PATH = '/_next/image';

export default function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === IMAGE_OPTIMIZER_PATH) {
    return new NextResponse(null, { status: 404 });
  }
  return legacyRedirect(request) ?? NextResponse.next();
}

// The legacy hosts, plus /_next/image on any host. Other pages on the
// canonical domain never enter the proxy. (Literal strings only: Next reads
// the matcher at build time and ignores variables.)
export const config = {
  matcher: [
    '/_next/image',
    { source: '/:path*', has: [{ type: 'host', value: '(www\\.)?flickpick\\.site' }] },
  ],
};
