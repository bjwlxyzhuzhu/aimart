/* 银行智能体超市 · 培训演示版服务
 * - 静态页面：index.html（演示前台）/ admin.html（管理后台）
 * - /api/run：按智能体拼装提示词，转发到 DeepSeek 官方或 TokenOne 中转站（OpenAI 兼容接口），流式返回
 * - /admin：管理后台，设置模型通道与 API Key（Key 只保存在服务器 DATA_DIR/config.json）
 * 零依赖，Node 18+。
 */
"use strict";
const http = require("http");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");
const { AGENTS, KB } = require("./agents");
const { crawl, ruleTags, TAG_SYSTEM, parseTagJSON } = require("./kb");

const PORT = Number(process.env.PORT || 8080);
const ROOT = __dirname;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, "data"));
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- 三个行业完整平台：挂在子路径 /huxi/ /haiguan/ /jianglian/ ----------
   每个平台仍是自己的 Express 应用（子文件夹里的完整代码），数据各放 DATA_DIR/<平台>。
   平台读 DATA_DIR 是在加载时，所以按顺序临时设置环境变量再加载，加载完恢复。 */
/* ---------- 统一管理员登录：银行后台 /admin 与三个平台的 /<平台>/admin 共用一个密码、一个登录状态 ---------- */
const LOCK = new Map(); // ip -> { n, until }
const AUTH = {
  unified: true,
  fromEnv: () => !!process.env.ADMIN_PASSWORD && !config.adminChanged,
  isAdmin: req => isAdmin(req),
  // 与平台 core 的 checkPassword 返回格式一致；连错 5 次锁 15 分钟
  check(ip, pw) {
    const f = LOCK.get(ip) || { n: 0, until: 0 };
    if (f.until > Date.now()) return { ok: false, status: 429, error: "连续输错 5 次，已锁定，请 " + Math.ceil((f.until - Date.now()) / 60000) + " 分钟后再试", code: "LOCKED" };
    if (pw && checkPassword(pw, config.admin)) { LOCK.delete(ip); return { ok: true }; }
    f.n++; if (f.n >= 5) { f.until = Date.now() + 15 * 60e3; f.n = 0; } LOCK.set(ip, f);
    return { ok: false, status: 401, error: f.until > Date.now() ? "连续输错 5 次，已锁定 15 分钟" : "密码不正确", code: "BAD_PASSWORD" };
  },
  login(req, res) {
    const t = crypto.randomBytes(24).toString("base64url"); sessions.set(t, Date.now() + SESSION_MS);
    const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
    res.setHeader("Set-Cookie", `aibank_admin=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${secure}`);
  },
  logout(req, res) { sessions.delete(getCookie(req, "aibank_admin")); res.setHeader("Set-Cookie", "aibank_admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"); },
  change(req, oldPw, newPw) {
    if (!checkPassword(String(oldPw || ""), config.admin)) return { ok: false, status: 400, error: "原密码不正确" };
    const npw = String(newPw || "");
    if (npw.length < 8) return { ok: false, status: 400, error: "新密码至少8位" };
    if (npw.length > 128) return { ok: false, status: 400, error: "新密码太长" };
    config.admin = hashPassword(npw); config.adminChanged = true; saveConfig();
    // 改密后其他设备上的登录全部失效，只保留当前这次
    const cur = getCookie(req, "aibank_admin"); for (const k of [...sessions.keys()]) if (k !== cur) sessions.delete(k);
    fs.rm(path.join(DATA_DIR, "admin-initial-password.txt"), { force: true }, () => {});
    return { ok: true };
  },
  // 后台导航：四个后台互相跳转
  consoles: [
    { id: "bank", name: "金融 · 银行", href: "/admin" },
    { id: "huxi", name: "医疗 · 呼吸科", href: "/huxi/admin" },
    { id: "haiguan", name: "海关", href: "/haiguan/admin" },
    { id: "jianglian", name: "工匠 · 匠链", href: "/jianglian/admin" }
  ]
};

// 全局模型通道：三个行业平台的智能体都从这里取，和金融后台同一套设置（config 在下方加载，取值时才读）
const SHARED_LLM = {
  get() { const p = active(); return { provider: config.provider, label: PROVIDERS[config.provider].label, baseUrl: apiBase(config.provider, p.baseUrl), apiKey: p.apiKey, model: p.model }; }
};

const PLATFORMS = [];
for (const id of ["huxi", "haiguan", "jianglian"]) {
  const dir = path.join(ROOT, id);
  if (!fs.existsSync(path.join(dir, "server.js"))) continue;
  const keep = process.env.DATA_DIR;
  process.env.DATA_DIR = path.join(DATA_DIR, id);
  try {
    const P = require(path.join(dir, "server.js"));
    const { createApp } = require(path.join(dir, "core", "app.js"));
    PLATFORMS.push({ id, base: "/" + id, app: createApp(Object.assign({}, P, { auth: AUTH, llm: SHARED_LLM })) });
  } catch (e) { console.error(`[aimart] 平台 ${id} 加载失败：`, e.message); }
  finally { if (keep === undefined) delete process.env.DATA_DIR; else process.env.DATA_DIR = keep; }
}
function mountPlatform(req, res, url) {
  const m = PLATFORMS.find(p => url.pathname === p.base || url.pathname.startsWith(p.base + "/"));
  if (!m) return false;
  if (url.pathname === m.base) { res.writeHead(301, { Location: m.base + "/" + url.search }); res.end(); return true; }
  req.url = req.url.slice(m.base.length); req.mountBase = m.base;
  m.app(req, res);
  return true;
}

/* ---------- 配置 ---------- */
const PROVIDERS = {
  tokenone: { label: "TokenOne 中转站", baseUrl: "https://token.agentone.work", model: "deepseek-chat" },
  deepseek: { label: "DeepSeek 官方", baseUrl: "https://api.deepseek.com", model: "deepseek-chat" }
};
function hashPassword(pw, salt = crypto.randomBytes(16).toString("hex")) { return { salt, hash: crypto.scryptSync(String(pw), salt, 64).toString("hex") }; }
function checkPassword(pw, rec) { if (!rec || !rec.hash) return false; const h = crypto.scryptSync(String(pw), rec.salt, 64); const ref = Buffer.from(rec.hash, "hex"); return h.length === ref.length && crypto.timingSafeEqual(h, ref); }
const maskKey = k => (k ? k.slice(0, 3) + "••••••" + k.slice(-4) : "");

let config;
function loadConfig() {
  try { config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")); } catch { config = {}; }
  config.provider = PROVIDERS[config.provider] ? config.provider : "tokenone";
  config.profiles = config.profiles || {};
  for (const k of Object.keys(PROVIDERS)) config.profiles[k] = Object.assign({ apiKey: "", baseUrl: PROVIDERS[k].baseUrl, model: PROVIDERS[k].model }, config.profiles[k] || {});
  config.dailyLimit = Number(config.dailyLimit) > 0 ? Number(config.dailyLimit) : 1000;
  if (!config.admin) {
    const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(6).toString("base64url");
    config.admin = hashPassword(pw);
    if (!process.env.ADMIN_PASSWORD) {
      fs.writeFileSync(path.join(DATA_DIR, "admin-initial-password.txt"), pw + "\n", { mode: 0o600 });
      console.log(`[aibank] 管理后台初始密码：${pw}（也保存在 ${path.join(DATA_DIR, "admin-initial-password.txt")}，登录后请修改）`);
    }
  }
  saveConfig();
}
function saveConfig() { const tmp = CONFIG_FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(config, null, 2), { mode: 0o600 }); fs.renameSync(tmp, CONFIG_FILE); }
loadConfig();
const active = () => config.profiles[config.provider];
function apiBase(provider, baseUrl) {
  let b = String(baseUrl || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  if (provider === "tokenone" && b && !/\/v\d+$/.test(b)) b += "/v1";
  return b;
}
/* 解析 TokenOne 连接串 {"_type":"newapi_channel_conn","key":"sk-…","url":"https://…"} */
function parseConn(text) {
  try { const j = JSON.parse(String(text || "").trim()); if (j && j.url) return { baseUrl: String(j.url).trim(), apiKey: String(j.key || "").trim() }; } catch {}
  return null;
}

/* ---------- 工具 ---------- */
const clientIp = req => (String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?";
const hits = new Map();
function limited(key, max, ms) { const n = Date.now(); const a = (hits.get(key) || []).filter(t => n - t < ms); a.push(n); hits.set(key, a); return a.length > max; }
const sessions = new Map(); const SESSION_MS = 8 * 3600e3;
setInterval(() => { const n = Date.now(); for (const [k, a] of hits) if (!a.some(t => n - t < 3600e3)) hits.delete(k); for (const [k, v] of sessions) if (v < n) sessions.delete(k); }, 600e3).unref();
let daily = { day: "", count: 0 };
function getCookie(req, name) { const m = String(req.headers.cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)")); return m ? decodeURIComponent(m[1]) : ""; }
function sendJSON(res, code, obj, headers = {}) { res.writeHead(code, Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, headers)); res.end(JSON.stringify(obj)); }
function readBody(req, limit = 200e3) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(Object.assign(new Error("请求内容过大"), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); } catch { reject(Object.assign(new Error("请求格式错误"), { code: 400 })); } });
    req.on("error", reject);
  });
}
function isAdmin(req) { const t = getCookie(req, "aibank_admin"); const exp = t && sessions.get(t); if (!exp || exp < Date.now()) { if (t) sessions.delete(t); return false; } sessions.set(t, Date.now() + SESSION_MS); return true; }

/* ---------- 静态文件（白名单） ---------- */
const JS = "text/javascript; charset=utf-8";
const STATIC = {
  "/": ["tower/index.html", "text/html; charset=utf-8"],
  "/app": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/admin": ["admin.html", "text/html; charset=utf-8"],
  "/admin.html": ["admin.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", JS],
  "/scene.js": ["scene.js", JS],
  /* 前端依赖由 npm 安装，从 node_modules 提供，不依赖外网 CDN */
  "/vendor/react.js": ["node_modules/react/umd/react.production.min.js", JS],
  "/vendor/react-dom.js": ["node_modules/react-dom/umd/react-dom.production.min.js", JS],
  "/vendor/htm.js": ["node_modules/htm/dist/htm.module.js", JS],
  "/vendor/three.js": ["node_modules/three/build/three.module.min.js", JS],
  "/vendor/pdf.mjs": ["node_modules/pdfjs-dist/build/pdf.min.mjs", JS],
  "/vendor/pdf.worker.mjs": ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", JS],
  "/vendor/mammoth.js": ["node_modules/mammoth/mammoth.browser.min.js", JS]
};

/* 首页塔楼：/tower/ 下的文件按扩展名放行，不允许跳出目录 */
const TOWER_TYPES = { ".html": "text/html; charset=utf-8", ".js": JS, ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
function towerFile(p) {
  if (!p.startsWith("/tower/") || p.includes("..") || p.includes("\\")) return null;
  const type = TOWER_TYPES[path.extname(p).toLowerCase()];
  if (!type) return null;
  const rel = p.slice(1);
  try { if (!fs.statSync(path.join(ROOT, rel)).isFile()) return null; } catch { return null; }
  return [rel, type];
}

/* ---------- 模型调用 ---------- */
async function runAgent(req, res) {
  const ip = clientIp(req);
  if (limited("run:" + ip, 20, 60e3)) return sendJSON(res, 429, { error: "操作太频繁了，请稍等一分钟再试。" });
  const today = new Date().toISOString().slice(0, 10);
  if (daily.day !== today) daily = { day: today, count: 0 };
  if (daily.count >= config.dailyLimit) return sendJSON(res, 429, { error: "今天的演示次数已用完，请联系管理员。" });
  const p = active();
  if (!p.apiKey) return sendJSON(res, 503, { error: "模型还没有配置：请管理员在后台填写 API Key。" });
  let body; try { body = await readBody(req, 200e3); } catch (e) { return sendJSON(res, e.code || 400, { error: e.message }); }
  const agent = AGENTS[body && body.agent];
  if (!agent) return sendJSON(res, 400, { error: "没有这个智能体" });
  let built; try { built = agent.build(body.input || {}); } catch (e) { return sendJSON(res, 400, { error: e.message }); }
  daily.count++;

  res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  const send = o => res.write("data: " + JSON.stringify(o) + "\n\n");
  const ac = new AbortController(); res.on("close", () => ac.abort());
  try {
    const r = await fetch(apiBase(config.provider, p.baseUrl) + "/chat/completions", {
      method: "POST", signal: ac.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + p.apiKey },
      body: JSON.stringify({ model: p.model || "deepseek-chat", stream: true, temperature: 0.4, max_tokens: built.maxTokens || 1000, messages: [{ role: "system", content: built.system }, ...built.messages] })
    });
    if (!r.ok || !r.body) { const t = await r.text().catch(() => ""); console.error("[aibank] model", r.status, t.slice(0, 300)); send({ error: `模型服务暂时不可用（${r.status}），请管理员检查通道和 API Key。` }); return res.end(); }
    const dec = new TextDecoder(); let buf = "";
    for await (const part of r.body) {
      buf += dec.decode(part, { stream: true });
      let i; while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue; const d = line.slice(5).trim(); if (d === "[DONE]") continue;
        try { const j = JSON.parse(d); const t = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content; if (t) send({ t }); } catch {}
      }
    }
    send({ done: true }); res.end();
  } catch (e) { if (!ac.signal.aborted) { console.error("[aibank]", e.message); send({ error: "连接模型服务失败，请稍后再试。" }); } res.end(); }
}

/* ---------- 知识库：抓取网址、自动打标签 ---------- */
async function kbFetch(req, res) {
  if (limited("crawl:" + clientIp(req), 10, 60e3)) return sendJSON(res, 429, { error: "抓取太频繁了，请稍等一分钟。" });
  const b = await readBody(req, 4e3);
  let url = String(b.url || "").trim(); if (!url) return sendJSON(res, 400, { error: "请输入网址" });
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try { new URL(url); } catch { return sendJSON(res, 400, { error: "网址格式不对" }); }
  try { return sendJSON(res, 200, { pages: await crawl(url, b.pages) }); }
  catch (e) { return sendJSON(res, 422, { error: e.message }); }
}
async function kbTag(req, res) {
  const b = await readBody(req, 60e3);
  const title = String(b.title || "").slice(0, 120), text = String(b.text || "").slice(0, 6000);
  if (!text.trim()) return sendJSON(res, 400, { error: "文档没有正文" });
  const rule = ruleTags(title, text);
  const p = active();
  if (!p.apiKey || limited("tag:" + clientIp(req), 30, 60e3)) return sendJSON(res, 200, Object.assign({ source: "rule" }, rule));
  try {
    const r = await fetch(apiBase(config.provider, p.baseUrl) + "/chat/completions", { method: "POST", signal: AbortSignal.timeout(25000), headers: { "Content-Type": "application/json", Authorization: "Bearer " + p.apiKey },
      body: JSON.stringify({ model: p.model || "deepseek-chat", temperature: 0, max_tokens: 200, messages: [{ role: "system", content: TAG_SYSTEM }, { role: "user", content: `文档标题：${title}\n\n正文（节选）：\n${text.slice(0, 3000)}` }] }) });
    const j = await r.json().catch(() => ({}));
    const ai = r.ok && parseTagJSON(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content);
    if (ai) return sendJSON(res, 200, Object.assign({ source: "ai" }, ai));
  } catch (e) { console.error("[aibank] tag", e.message); }
  return sendJSON(res, 200, Object.assign({ source: "rule" }, rule));
}

/* ---------- 管理接口 ---------- */
function publicConfig() {
  return {
    provider: config.provider, dailyLimit: config.dailyLimit, todayCount: daily.day === new Date().toISOString().slice(0, 10) ? daily.count : 0,
    providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => { const p = config.profiles[k]; return [k, { label: v.label, defaultUrl: v.baseUrl, baseUrl: p.baseUrl, model: p.model, hasKey: !!p.apiKey, key: maskKey(p.apiKey) }]; }))
  };
}
async function admin(req, res, url) {
  const route = req.method + " " + url.pathname;
  if (route === "POST /api/admin/login") {
    const b = await readBody(req, 4e3);
    const r = AUTH.check(clientIp(req), b.password || "");
    if (!r.ok) return sendJSON(res, r.status, { error: r.error, code: r.code });
    AUTH.login(req, res); return sendJSON(res, 200, { ok: true });
  }
  if (route === "POST /api/admin/logout") { AUTH.logout(req, res); return sendJSON(res, 200, { ok: true }); }
  if (route === "GET /api/admin/me") return sendJSON(res, 200, { admin: isAdmin(req), unified: true, passwordFromEnv: AUTH.fromEnv(), consoles: AUTH.consoles });
  if (!isAdmin(req)) return sendJSON(res, 401, { error: "请先登录" });
  if (route === "GET /api/admin/config") return sendJSON(res, 200, publicConfig());
  if (route === "PUT /api/admin/config") {
    const b = await readBody(req, 20e3);
    const prov = PROVIDERS[b.provider] ? b.provider : config.provider; const p = config.profiles[prov];
    const conn = parseConn(b.conn || b.connection);
    if (conn) { p.baseUrl = conn.baseUrl; if (conn.apiKey) p.apiKey = conn.apiKey; }
    if (typeof b.baseUrl === "string" && b.baseUrl.trim()) p.baseUrl = b.baseUrl.trim();
    if (typeof b.model === "string" && b.model.trim()) p.model = b.model.trim();
    if (typeof b.apiKey === "string" && b.apiKey.trim()) p.apiKey = b.apiKey.trim();
    if (b.clearKey) p.apiKey = "";
    if (b.activate !== false) config.provider = prov;
    if (Number(b.dailyLimit) > 0) config.dailyLimit = Math.min(100000, Math.floor(Number(b.dailyLimit)));
    saveConfig(); return sendJSON(res, 200, publicConfig());
  }
  if (route === "POST /api/admin/test") {
    const prov = PROVIDERS[url.searchParams.get("provider")] ? url.searchParams.get("provider") : config.provider; const p = config.profiles[prov];
    if (!p.apiKey) return sendJSON(res, 400, { error: "这个通道还没有保存 API Key" });
    try {
      const r = await fetch(apiBase(prov, p.baseUrl) + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + p.apiKey }, body: JSON.stringify({ model: p.model, max_tokens: 30, messages: [{ role: "user", content: "用一句话说明你能为银行员工做什么" }] }), signal: AbortSignal.timeout(30000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return sendJSON(res, 502, { error: `连接失败（${r.status}）：${(j.error && (j.error.message || j.error)) || "请检查地址、模型名和 Key"}` });
      return sendJSON(res, 200, { ok: true, reply: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "" });
    } catch (e) { return sendJSON(res, 502, { error: "连接失败：" + e.message }); }
  }
  if (route === "POST /api/admin/models") {
    const b = await readBody(req, 20e3);
    const prov = PROVIDERS[b.provider] ? b.provider : config.provider; const p = config.profiles[prov];
    const conn = parseConn(b.conn || b.connection);
    const baseUrl = (conn && conn.baseUrl) || String(b.baseUrl || "").trim() || p.baseUrl;
    const apiKey = (conn && conn.apiKey) || String(b.apiKey || "").trim() || p.apiKey;
    if (!baseUrl || !apiKey) return sendJSON(res, 400, { error: "请先填写接口地址和 API Key" });
    try {
      const r = await fetch(apiBase(prov, baseUrl) + "/models", { headers: { Authorization: "Bearer " + apiKey }, signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return sendJSON(res, 502, { error: `拉取失败（${r.status}）：${(j.error && (j.error.message || j.error)) || "请检查地址和 Key"}` });
      const ids = [...new Set((Array.isArray(j.data) ? j.data : []).map(m => String((m && m.id) || "")).filter(Boolean))].sort();
      return sendJSON(res, 200, { models: ids });
    } catch (e) { return sendJSON(res, 502, { error: "拉取失败：" + e.message }); }
  }
  if (route === "POST /api/admin/password") {
    const b = await readBody(req, 4e3);
    const r = AUTH.change(req, b.old, b.password || b.new);
    return r.ok ? sendJSON(res, 200, { ok: true }) : sendJSON(res, r.status, { error: r.error });
  }
  return sendJSON(res, 404, { error: "接口不存在" });
}

/* ---------- 路由 ---------- */
const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  let url; try { url = new URL(req.url, "http://x"); } catch { res.writeHead(400); return res.end(); }
  try {
    if (mountPlatform(req, res, url)) return;
    if (url.pathname === "/healthz") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("ok"); }
    if (url.pathname === "/api/status" && req.method === "GET") { const p = active(); return sendJSON(res, 200, { ready: !!p.apiKey, provider: PROVIDERS[config.provider].label, model: p.model }); }
    if (url.pathname === "/api/kb" && req.method === "GET") return sendJSON(res, 200, { docs: KB });
    if (url.pathname === "/api/run" && req.method === "POST") return await runAgent(req, res);
    if (url.pathname === "/api/kb/fetch" && req.method === "POST") return await kbFetch(req, res);
    if (url.pathname === "/api/kb/tag" && req.method === "POST") return await kbTag(req, res);
    if (url.pathname.startsWith("/api/admin/")) return await admin(req, res, url);
    if (url.pathname.startsWith("/api/")) return sendJSON(res, 404, { error: "接口不存在" });
    const hit = STATIC[url.pathname] || towerFile(url.pathname);
    if (hit && (req.method === "GET" || req.method === "HEAD")) {
      const data = await fsp.readFile(path.join(ROOT, hit[0]));
      res.writeHead(200, { "Content-Type": hit[1], "Cache-Control": hit[0].endsWith(".html") || !/^(node_modules|tower\/(vendor|fonts|img))\//.test(hit[0]) ? "no-cache" : "public, max-age=86400" });
      return res.end(req.method === "HEAD" ? undefined : data);
    }
    res.writeHead(302, { Location: "/" }); res.end();
  } catch (e) {
    console.error("[aibank]", e);
    if (!res.headersSent) sendJSON(res, e.code === 413 ? 413 : 500, { error: e.code === 413 ? "请求内容过大" : "服务器错误" }); else res.end();
  }
});
server.listen(PORT, () => console.log(`[aimart] 行业智能体超市已启动：http://0.0.0.0:${PORT}  完整平台：${PLATFORMS.map(p => p.base + "/").join(" ") || "无"}  管理后台：/admin  当前通道：${PROVIDERS[config.provider].label}${active().apiKey ? "" : "（尚未填写 API Key）"}`));
