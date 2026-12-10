// Peoples – service worker for the in-app VivaScore scan only.
//
// Base44 hosting only serves the app's built files under /static/ (hashed names) and can't send
// custom headers. VivaScore's <viva-scan> needs (a) its files in one folder with their original
// relative names, and (b) a cross-origin isolated page (COOP/COEP) for its threaded WebAssembly.
//
// This worker is registered by VivaScoreStep with scope "<this file's folder>/viva/" and a map
// (query parameter "m") from each original file name to its built URL. Inside that scope it serves:
//   viva/scan.html, viva/scan.js, viva/scan.css      (Peoples scan screen)
//   viva/viva-scan.js, viva/wmea/...                  (VivaScore pack 1.0.0, unchanged)
// with the right content type and the isolation headers. Nothing outside that folder is touched.
//
// Why this file has a long comment: the build folds files smaller than 4 KB into the main code as
// inline data, and a service worker must be a real file on this site to be registered. This
// explanation keeps the file above that limit, so it is always published as its own file.
//
// How the scan flow fits together:
// 1. The member fills in the short form on /scan and taps "Start face scan".
// 2. The server function "vivascore" (action "session") asks VivaScore for a one-time scan session
//    with the app's own credentials, which never reach the browser. It returns the scan request.
// 3. VivaScoreStep registers this worker with the list of built file addresses, waits until it is
//    active, keeps the scan request in sessionStorage for this tab only, and opens viva/scan.html.
// 4. This worker answers every request inside viva/ from that list, adding the isolation headers,
//    so the scan screen is cross-origin isolated and VivaScore's component finds its files
//    (viva-scan.js imports ./wmea/lib/index.mjs, which loads the rest relative to itself).
// 5. When the scan finishes, the scan screen marks the scan as done and returns to /scan, where the
//    server reads the results from VivaScore and saves the pulse and blood pressure.
// If any step fails on a device, the member is sent to VivaScore's own scan page instead.
//
// Requests outside viva/ and to other sites (VivaScore's API, the measurement service) are not
// touched. The worker keeps no data of its own and stores nothing.

let MAP = {};
try { MAP = JSON.parse(new URL(self.location.href).searchParams.get("m") || "{}"); } catch { MAP = {}; }

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".css": "text/css", ".md": "text/plain; charset=utf-8",
};
const typeFor = (name) => TYPES[(name.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase()] || "application/octet-stream";
const headers = (type) => ({
  "Content-Type": type,
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cache-Control": "no-cache",
});

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  let url;
  try { url = new URL(event.request.url); } catch { return; }
  if (url.origin !== self.location.origin) return; // VivaScore / measurement calls pass straight through
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  let name = decodeURIComponent(url.pathname.slice(scope.length));
  if (name === "") name = "scan.html";

  event.respondWith((async () => {
    const src = MAP[name];
    if (!src) return new Response("Not found", { status: 404, headers: headers("text/plain") });
    try {
      const res = await fetch(src); // a built /static/ file, or a data: URL for small files
      if (!res.ok) return new Response("Not available", { status: 502, headers: headers("text/plain") });
      return new Response(await res.arrayBuffer(), { status: 200, headers: headers(typeFor(name)) });
    } catch {
      return new Response("Not available", { status: 502, headers: headers("text/plain") });
    }
  })());
});
