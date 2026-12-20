// 離線快取：頁面用「網路優先、斷線用快取」，其餘同站檔案用「快取優先」
// 20261220161732 由 publish.sh 換成發佈時間，每次發佈都會換新快取
const CACHE = "trip-20261220161732";
const FILES = ["./", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png", "./trip.ics", "./places-vie.csv", "./places-bud.csv", "./places-prg.csv"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("trip-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // Google Maps 等外部連結不處理

  if (req.mode === "navigate") {
    // 網路慢（地鐵、剛落地）時 4 秒就改用快取，不讓畫面卡住。
    // 只有確定是我們的行程頁（有 trip-app 標記）才更新快取；
    // 網站被暫停、出錯時回的是別的頁面，那時繼續用上次存的行程。
    e.respondWith((async () => {
      try {
        const res = await Promise.race([fetch(req), timeout(4000)]);
        if (res.ok && (await res.clone().text()).includes('name="trip-app"')) {
          const c = await caches.open(CACHE); await c.put("./", res.clone());
          return res;
        }
        return (await caches.match("./")) || res;
      } catch (err) {
        return (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
