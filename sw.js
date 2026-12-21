// Guarda o app no iPhone: abre na hora, mesmo sem internet.
// Atualizações são baixadas em segundo plano e o app avisa quando há versão nova.
const V = 'financas-v5';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'archivo.woff2', 'xlsx.js', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function page(req, ev) {
  const c = await caches.open(V);
  const hit = await c.match('index.html');
  const old = hit ? await hit.clone().text() : null;
  const net = fetch(req, { cache: 'no-cache' }).then(async res => {
    if (res.ok) {
      const txt = await res.clone().text();
      await c.put('index.html', res.clone());
      if (old !== null && txt !== old) {
        // Avisa a tela que acabou de abrir (pode levar um instante para existir).
        for (let i = 0; i < 20; i++) {
          const cl = ev.resultingClientId && await self.clients.get(ev.resultingClientId);
          if (cl) { cl.postMessage('updated'); break; }
          await new Promise(r => setTimeout(r, 250));
        }
      }
    }
    return res;
  });
  if (hit) { ev.waitUntil(net.catch(() => {})); return hit; }
  return net;
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') { e.respondWith(page(r, e)); return; }
  const url = new URL(r.url);
  if (url.origin === location.origin) {
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
      return res;
    })));
  }
});
