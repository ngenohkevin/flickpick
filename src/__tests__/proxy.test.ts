import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import proxy, { legacyRedirect, config } from '@/proxy';
import { SITE_URL, SITE_HOST } from '@/lib/site';

function request(url: string, host: string, forwardedHost?: string) {
  const headers: Record<string, string> = { host };
  if (forwardedHost) headers['x-forwarded-host'] = forwardedHost;
  return new NextRequest(url, { headers });
}

describe('legacy domain redirect', () => {
  it('sends flickpick.site to the same page on the canonical domain', () => {
    const res = legacyRedirect(request('https://flickpick.site/movie/27205?ref=x', 'flickpick.site'));
    expect(res?.status).toBe(301);
    expect(res?.headers.get('location')).toBe(`${SITE_URL}/movie/27205?ref=x`);
  });

  it('handles www and a forwarded host with a port', () => {
    const res = legacyRedirect(request('http://internal:3000/', 'prod-apps-flickpick:3000', 'www.flickpick.site:443'));
    expect(res?.headers.get('location')).toBe(`${SITE_URL}/`);
  });

  it('leaves the canonical domain alone', () => {
    expect(legacyRedirect(request(`${SITE_URL}/discover`, SITE_HOST))).toBeNull();
  });
});

describe('site URL', () => {
  it('has no trailing slash and defaults off the expiring domain', () => {
    expect(SITE_URL.endsWith('/')).toBe(false);
    expect(SITE_HOST).not.toBe('flickpick.site');
  });
});

describe('/_next/image', () => {
  // Images load straight from TMDB (custom loader), so the optimizer is
  // off. A scraper still floods this path; rendering Next's not-found page
  // for each hit cost ~40 ms and queued bursts for up to a minute.
  const image = '/_next/image?url=https%3A%2F%2Fimage.tmdb.org%2Ft%2Fp%2Fw342%2Fa.jpg&w=640&q=75';

  it('answers with a bare 404 before any page renders', async () => {
    const res = proxy(request(`${SITE_URL}${image}`, SITE_HOST));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe('');
  });

  it('answers the legacy domain the same way, without a redirect hop', () => {
    const res = proxy(request(`https://flickpick.site${image}`, 'flickpick.site'));
    expect(res.status).toBe(404);
    expect(res.headers.get('location')).toBeNull();
  });

  it('lets other pages on the canonical domain through', () => {
    const res = proxy(request(`${SITE_URL}/discover`, SITE_HOST));
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('runs the proxy for /_next/image on every host', () => {
    expect(config.matcher).toContain('/_next/image');
  });
});
