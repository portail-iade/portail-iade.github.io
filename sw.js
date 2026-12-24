// Portail IADE : garde l'appli sur le téléphone pour qu'elle s'ouvre même sans réseau.
// Les données (annuaire, planning…) ne passent PAS ici : elles sont gardées par l'appli et effacées à la déconnexion.
const V = 'portail-coque-2026-12-24-199';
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
  if(page && !/[?&]v=/.test(url.search)){
    // 22/12/2026 : ouverture INSTANTANÉE — la copie gardée d'abord, la nouvelle version téléchargée en arrière-plan.
    // Quand une version plus récente existe, le portail se recharge tout seul avec « ?v= » (cas ci-dessous : réseau d'abord).
    e.respondWith(caches.match('./').then(r => {
      const reseau = fetch(req).then(n => { if(n.ok){ const c = n.clone(); caches.open(V).then(x => x.put('./', c)); } return n; });
      if(r){ e.waitUntil(reseau.catch(() => {})); return r; }
      return reseau;
    }));
    return;
  }
  if(page){
    // rechargement pour mise à jour (?v=) : réseau d'abord, copie gardée si le réseau ne répond pas en 4 s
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

// ===== Notifications (Firebase, 23/12/2026) : planning changé, réponse à une annonce, échange accepté =====
self.addEventListener('push', e => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch (x) {}
  const d = p.data || p, n = p.notification || {};
  const titre = d.titre || n.title || 'Portail IADE', texte = d.texte || n.body || '';
  e.waitUntil(self.registration.showNotification(titre, { body: texte, icon: './icone2-192.png', data: { lien: d.lien || '#accueil' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const lien = (e.notification.data && e.notification.data.lien) || '#accueil';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => new URL(x.url).pathname.startsWith(new URL(self.registration.scope).pathname));
    if (c) { c.postMessage({ lien }); return c.focus(); }
    return clients.openWindow(new URL('./' + lien, self.registration.scope).href);
  }));
});
