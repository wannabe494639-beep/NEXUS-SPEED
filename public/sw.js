self.addEventListener("install", (e) =>
  e.waitUntil(caches.open("nexus1").then((c) => c.addAll(["/", "/n.svg"]))),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    !(u.pathname === "/" || u.pathname.startsWith("/assets/"))
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then(async (r) => {
        if (r.ok) await (await caches.open("nexus1")).put(e.request, r.clone());
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
