// Portail IADE : garde l'appli sur le téléphone pour qu'elle s'ouvre même sans réseau.
// Les données (annuaire, planning…) ne passent PAS ici : elles sont gardées par l'appli et effacées à la déconnexion.
const V = 'portail-coque-2026-12-22-139';
const COQUE = ['./', './manifest.json', './icone2.svg', './icone2-192.png', './icone2-512.png',
  './raccourci-antibio.png', './raccourci-planning.png', './raccourci-annuaire.png', './raccourci-doses.png',
  './pdfjs/pdf.min.mjs', './pdfjs/pdf.worker.min.mjs'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(COQUE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== location.origin) return;   // Google (connexion, données) : jamais intercepté
  if(url.pathname.endsWith('/version.txt') || url.pathname.endsWith('/manifest.json')) return;   // toujours en direct (nom de l'appli, 20/12/2026)
  const page = req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('/index.html');
  if(page){
    // la page : réseau d'abord (mises à jour), copie gardée si le réseau ne répond pas en 4 s
    e.respondWith(new Promise(resoudre => {
      let fini = false;
      const copie = () => caches.match('./').then(r => r || caches.match(req, { ignoreSearch:true }));
      const minu = setTimeout(() => copie().then(r => { if(r && !fini){ fini = true; resoudre(r); } }), 4000);
      fetch(req).then(r => {
        if(r.ok){ const c = r.clone(); caches.open(V).then(x => x.put('./', c)); }
        clearTimeout(minu); if(!fini){ fini = true; resoudre(r); }
      }).catch(() => { clearTimeout(minu); copie().then(r => { if(!fini){ fini = true; resoudre(r || Response.error()); } }); });
    }));
    return;
  }
  // le reste (icônes, lecteur PDF) : copie gardée d'abord
  e.respondWith(caches.match(req, { ignoreSearch:true }).then(r => r || fetch(req).then(n => {
    if(n.ok){ const c = n.clone(); caches.open(V).then(x => x.put(req, c)); } return n;
  })));
});
