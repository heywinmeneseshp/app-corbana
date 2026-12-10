// Service worker mínimo de la PWA: hace que la web se pueda instalar. No guarda páginas ni datos en caché (todo va a la red),
// para que al subir una versión nueva se vea de inmediato. Sin conexión muestra un aviso sencillo.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    fetch(e.request).catch(
      () =>
        new Response(
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title><body style="font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f4f6f5;color:#166534;text-align:center"><div><h2>Sin conexión</h2><p>Revisa el internet y vuelve a intentarlo.</p><button onclick="location.reload()" style="background:#166534;color:#fff;border:0;border-radius:6px;padding:8px 16px">Reintentar</button></div>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        ),
    ),
  );
});
