import { SAFETY_WORKER } from './safety-worker.mjs';

/** Where Lavrel lives now. */
export const TARGET = 'https://lavrel.app';

/**
 * The Worker on the old address, lavrel.hectorvalverde.dev. Every request goes to the same path on lavrel.app, query
 * included, except /ngsw-worker.js: people who opened Lavrel there have its service worker, which answers from its
 * cache and would never reach a redirect (a browser can't update a service worker through one). They get Angular's
 * safety worker instead, which removes the old one.
 */
export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/ngsw-worker.js') {
      return new Response(SAFETY_WORKER, {
        headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' },
      });
    }
    return Response.redirect(`${TARGET}${url.pathname}${url.search}`, 307);
  },
};
