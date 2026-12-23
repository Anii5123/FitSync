// Minimal installable PWA service worker (network-first; never caches sensitive APIs)
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>FitSync — Offline</title>
    <style>
      body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07111a;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
      .card{max-width:360px;background:#0d1a26;border:1px solid #1e3346;border-radius:16px;padding:28px}
      h1{margin:0 0 8px;font-size:20px;color:#fff}
      p{margin:0 0 18px;font-size:13px;color:#94a3b8;line-height:1.5}
      button{background:#10b981;color:#052e16;border:0;border-radius:10px;padding:10px 20px;font-weight:700;cursor:pointer}
    </style>
  </head>
  <body>
    <div class="card">
      <h1>You're offline</h1>
      <p>FitSync needs an internet connection to sync your latest meals, workouts, and progress.</p>
      <button onclick="location.reload()">Try again</button>
    </div>
  </body>
</html>`;

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          })
      )
    );
    return;
  }

  event.respondWith(fetch(event.request));
});
