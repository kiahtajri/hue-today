// Versions before the "a little refresh!" notice have no way to ask about an update, and updated
// themselves silently. They are the only ones that cached registerSW.js, so when it is found, carry
// on that way one last time. This never reloads an open page and never touches saved data.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.includes('precache') && n.endsWith(self.registration.scope))
        .map((n) => caches.open(n).then((c) => c.keys()))))
      .then((lists) => {
        const old = new URL('registerSW.js', self.registration.scope).pathname
        if (lists.flat().some((r) => new URL(r.url).pathname === old)) return self.skipWaiting()
      })
      .catch(() => {}),
  )
})
