// Service worker: guarda la "closca" de l'app perquè s'obri ràpid i sense connexió.
// Les dades (Supabase) i els preus sempre es demanen a la xarxa.
const VERSIO='cartera-v19';
const CLOSCA = ['./', './index.html', './config.js', './manifest.webmanifest', './strive.json', './lib/supabase.js', './lib/chart.umd.js',
  './icones/icona-192.png', './icones/icona-512.png', './icones/apple-touch-icon.png'];
const FONTS = ['fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install', e => {
  // cache:'reload' = directament del servidor, mai una còpia antiga del navegador
  e.waitUntil(caches.open(VERSIO).then(c => c.addAll(CLOSCA.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// només es guarden respostes bones: una pàgina d'error no pot substituir l'app
const desa = (req, res) => { if (res.ok || res.type === 'opaque') { const copia = res.clone(); caches.open(VERSIO).then(c => c.put(req, copia)).catch(() => {}); } return res; };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (FONTS.includes(url.hostname)) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => desa(e.request, res)))); return; }
  if (url.origin !== location.origin) return;
  // xarxa primer (sempre l'última versió); si falla o triga més de 4 segons, la còpia guardada
  e.respondWith((async () => {
    const copia = () => caches.match(e.request, {ignoreSearch:true}).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
    const xarxa = fetch(e.request.url, {cache:'no-cache', credentials:'same-origin'}).then(res => desa(e.request, res));
    xarxa.catch(() => {});
    const primer = await Promise.race([xarxa.catch(() => null), new Promise(r => setTimeout(r, 4000, null))]);
    if (primer && primer.ok) return primer;
    return (await copia()) || primer || xarxa;
  })());
});
