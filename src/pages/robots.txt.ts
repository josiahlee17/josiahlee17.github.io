import type { APIRoute } from 'astro';

/** Lets every search engine in, and points to the sitemap at whatever address the site is built for. */
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`);
