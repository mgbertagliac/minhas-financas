/* Service worker — guarda os arquivos do app para funcionar offline.
   Ao alterar qualquer arquivo do app, aumente a VERSAO para os aparelhos baixarem a nova versão. */
const VERSAO = 'financas-v3.2.0';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/logos.js',
  './js/db.js',
  './js/app.js',
  './js/acesso.js',
  './js/drive.js',
  './vendor/bootstrap.min.css',
  './vendor/bootstrap.bundle.min.js',
  './vendor/bootstrap-icons.min.css',
  './vendor/fonts/bootstrap-icons.woff2',
  './vendor/fonts/bootstrap-icons.woff',
  './vendor/sql-wasm.js',
  './vendor/sql-wasm.wasm',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // Google Drive e outros sites: direto pela rede
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
      if (resp.ok && new URL(e.request.url).origin === location.origin) {
        const copia = resp.clone();
        caches.open(VERSAO).then(c => c.put(e.request, copia));
      }
      return resp;
    }).catch(() => caches.match('./index.html')))
  );
});
