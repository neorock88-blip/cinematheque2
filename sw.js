const SHELL = 'cine-shell-v25';
const IMGS  = 'cine-img-v1';

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(SHELL)
      .then(c => c.addAll(['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png']))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== IMGS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // jamais de cache sur la base, l'authentification ou l'API : il faut du temps reel
  if (/firebasedatabase|firebaseio|googleapis|gstatic|identitytoolkit|themoviedb\.org/.test(url.hostname)) return;

  // affiches et photos : cache d'abord, c'est immuable
  if (url.hostname === 'image.tmdb.org') {
    e.respondWith(
      caches.open(IMGS).then(c =>
        c.match(req).then(hit => hit || fetch(req).then(res => {
          if (res && res.status === 200) c.put(req, res.clone());
          return res;
        }).catch(() => hit))
      )
    );
    return;
  }

  // version.json : jamais de cache, c'est lui qui declenche les mises a jour
  if (url.origin === location.origin && /version\.json/.test(url.pathname)) return;

  // le reste (la page elle-meme) : reseau d'abord, en contournant le cache HTTP
  if (url.origin === location.origin) {
    const frais = (req.mode === 'navigate' || /\.(html|js|json)$/.test(url.pathname) || url.pathname.endsWith('/'))
      ? new Request(req, { cache: 'reload' }) : req;
    e.respondWith(
      fetch(frais).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(SHELL).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
  }
});
