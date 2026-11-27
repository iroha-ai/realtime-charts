// リアルタイムチャートのサービスワーカー。
// 画面の枠（HTML・アイコン・マニフェスト）だけを保存し、アプリとして起動できるようにする。
// チャート本体（TradingView）は常にネットから読むので、ここでは保存しない。
// 画面を直したら CACHE の番号を上げる（古い保存分が消え、新しい版に入れ替わる）。
const CACHE = "realtime-charts-v1";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // TradingView などの外部はブラウザに任せる

  // HTML はネット優先（更新をすぐ反映）。つながらないときだけ保存分を出す
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          // 正常に返ったトップ画面だけ保存する（404などで保存分を上書きしない）
          const path = url.pathname.replace(/index\.html$/, "");
          const scopePath = new URL("./", self.registration.scope).pathname;
          if (res.ok && path === scopePath) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // アイコンなどは保存分を優先
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
