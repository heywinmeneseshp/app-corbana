// Service worker de la PWA: modo consulta sin internet.
// - Archivos de la app (/_next/static, íconos): se guardan la primera vez y se sirven del celular (tienen nombre único por versión).
// - Páginas: siempre se piden a la red; si no hay señal se muestra la última copia guardada de esa página (o un aviso).
// - Datos del API (solo consultas GET con respuesta JSON): red primero y, sin señal, lo último que se consultó.
// Guardar/editar sin conexión NO se encola: la pantalla muestra «Sin conexión» (los registros en campo van por la app móvil).
// Al cerrar o iniciar sesión se borran los datos guardados del API (la web los borra con caches.delete).
const ESTATICOS = "banarica-estaticos-v1";
const PAGINAS = "banarica-paginas-v1";
const DATOS = "banarica-api-v1";
const MAX_DATOS = 400;
const MAX_PAGINAS = 80;

const SIN_CONEXION = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title><body style="font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f4f6f5;color:#166534;text-align:center"><div><h2>Sin conexión</h2><p>Esta página todavía no está guardada en el equipo.<br>Ábrela una vez con internet para poder verla sin conexión.</p><button onclick="location.reload()" style="background:#166534;color:#fff;border:0;border-radius:6px;padding:8px 16px">Reintentar</button></div>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const validos = [ESTATICOS, PAGINAS, DATOS];
      for (const k of await caches.keys()) if (k.startsWith("banarica-") && !validos.includes(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);

async function recortar(nombre, max) {
  const cache = await caches.open(nombre);
  const claves = await cache.keys();
  for (let i = 0; i < claves.length - max; i++) await cache.delete(claves[i]);
}

async function guardar(nombre, req, res, max) {
  const cache = await caches.open(nombre);
  await cache.put(req, res);
  if (max) recortar(nombre, max);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Archivos versionados de la app: del celular si ya están.
  if (url.origin === self.location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pwa/"))) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) guardar(ESTATICOS, req, res.clone());
            return res;
          }),
      ),
    );
    return;
  }

  // Páginas (navegación): red primero; sin señal, la copia guardada.
  if (req.mode === "navigate") {
    const clave = url.origin + url.pathname;
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) guardar(PAGINAS, clave, res.clone(), MAX_PAGINAS);
          return res;
        })
        .catch(async () => (await caches.match(clave)) || new Response(SIN_CONEXION, { headers: { "Content-Type": "text/html; charset=utf-8" } })),
    );
    return;
  }

  // Consultas al API: red primero; sin señal, la última respuesta guardada. No se guardan sesión ni archivos.
  if (url.pathname.includes("/api/v1/") && !url.pathname.includes("/api/v1/auth/")) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && (res.headers.get("content-type") || "").includes("application/json")) guardar(DATOS, req.url, res.clone(), MAX_DATOS);
          return res;
        })
        .catch(async () => {
          const hit = await caches.match(req.url);
          if (hit) return hit;
          throw new TypeError("Sin conexión");
        }),
    );
  }
});
