'use strict';

const root = new URL('./', self.registration.scope);
const cachePrefix = 'maqalid-shell:' + root.pathname + ':';
const cacheName = cachePrefix + 'v3.0.0-learning-ux-6cb3bb42296b';

const shell = new URL('index.html', root).href;
const assets = new Map([
  ['index.html', /^text\/html(?:\s*;|$)/i],
  ['manifest.json', /^application\/(?:manifest\+json|json)(?:\s*;|$)/i],
  ['css/style.css', /^text\/css(?:\s*;|$)/i],
  ['css/learning-ux.css', /^text\/css(?:\s*;|$)/i],
  ['js/app.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i],
  ['js/learning-ux.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i],
  ['js/ai-methods.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i],
  ['js/visual-stage.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i],
  ['js/cpp-runner.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i],
  ['js/dashboard.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i],
  ['js/classroom.js', /^(?:text|application)\/(?:javascript|ecmascript)(?:\s*;|$)/i]
].map(([path, type]) => [new URL(path, root).href, type]));

async function installShell() {
  // Validate every response before publishing the cache. A host may return
  // its HTML page for a missing script, or redirect to an access screen.
  const entries = await Promise.all([...assets].map(async ([url, type]) => {
    const response = await fetch(url, {
      cache: 'reload',
      credentials: 'same-origin',
      redirect: 'error'
    });
    if (!response.ok || !type.test(response.headers.get('Content-Type') || '')) {
      throw new Error('Maqalid shell resource unavailable: ' + url);
    }
    return [url, response];
  }));

  const cache = await caches.open(cacheName);
  try {
    for (const [url, response] of entries) {
      await cache.put(url, response);
    }
  } catch (error) {
    await caches.delete(cacheName).catch(() => {});
    throw error;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(installShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Clean up only this application's versioned caches for the current scope.
    const keys = await caches.keys().catch(() => []);
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key).catch(() => false)));
    await self.clients.claim();
  })());
});

async function readShell(key, request) {
  const response = await caches.match(key, { cacheName }).catch(() => undefined);
  return response || fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  if (url.origin !== root.origin) return;

  if (request.mode === 'navigate') {
    if (url.pathname === root.pathname || url.pathname === new URL(shell).pathname) {
      event.respondWith(readShell(shell, request));
    }
    return;
  }

  // API requests, external resources and any paths outside the shell use
  // the browser's normal network handling.
  if (assets.has(url.href)) event.respondWith(readShell(url.href, request));
});
