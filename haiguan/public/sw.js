/* 离线缓存：培训现场断网时，网关页面仍可打开和使用。静态资源网络优先、失败回退缓存；接口只缓存规则与货架 */
"use strict";
const C = "haiguan-v2";
const B = new URL("./", self.location).pathname; // 部署在子路径（如 /haiguan/）时也能用
const ASSETS = ["./", "index.html", "app.js", "core/ui.css", "core/redact.js", "core/gate.js", "core/icons.js", "core/api.js", "core/flow.js", "core/docx.js", "assets/theme.css", "assets/rules-default.js", "assets/favicon.svg", "api/rules", "api/agents", "api/content"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const rel = u.pathname.startsWith(B) ? u.pathname.slice(B.length) : u.pathname;
  const cacheable = !rel.startsWith("api/") || ["api/rules", "api/agents", "api/content"].includes(rel);
  if (!cacheable || rel.startsWith("admin")) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || (e.request.mode === "navigate" ? caches.match(B + "index.html") : Response.error()))));
});
