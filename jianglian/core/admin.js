/* core v1.2.0 · 管理端：密码登录（HttpOnly Cookie，12 小时）、连错 5 次锁 15 分钟、修改密码、配置/货架/规则/统计/导出
   挂在 aimart 下时由 P.auth 接管登录：四个后台共用一个密码和登录状态 */
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const store = require("./store");
const llm = require("./llm");
const gate = require("./gate");
const stats = require("./stats");

const SESS = new Map();        // token -> exp
const FAILS = new Map();       // ip -> { n, until }
const TTL = 12 * 3600e3;
let EXT = null;                // aimart 提供的统一登录（单独运行时为 null）

function hashPw(pw, salt = crypto.randomBytes(16).toString("hex")) { return { salt, hash: crypto.scryptSync(String(pw), salt, 64).toString("hex") }; }
function matchHash(pw, rec) { if (!rec || !rec.hash) return false; const h = crypto.scryptSync(String(pw), rec.salt, 64), ref = Buffer.from(rec.hash, "hex"); return h.length === ref.length && crypto.timingSafeEqual(h, ref); }
const savedHash = () => store.read("admin-password.json", null);

function password() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const f = store.file("admin-initial-password.txt");
  try { const p = fs.readFileSync(f, "utf8").trim(); if (p) return p; } catch (e) { /* 首次启动 */ }
  const p = crypto.randomBytes(9).toString("base64url");
  fs.writeFileSync(f, p + "\n", { mode: 0o600 });
  console.log("[admin] 未设置 ADMIN_PASSWORD，已生成初始密码，见 " + f);
  return p;
}
const PASSWORD = () => password();

function cookies(req) { const o = {}; String(req.headers.cookie || "").split(";").forEach(p => { const i = p.indexOf("="); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); }); return o; }
function isAdmin(req) { if (EXT) return EXT.isAdmin(req); const t = cookies(req).adm; const e = t && SESS.get(t); if (!e) return false; if (e < Date.now()) { SESS.delete(t); return false; } return true; }
function requireAdmin(req, res, next) { if (isAdmin(req)) return next(); res.status(401).json({ error: "请先登录管理端", code: "NEED_ADMIN" }); }
function safeEq(a, b) { const x = crypto.createHash("sha256").update(String(a)).digest(), y = crypto.createHash("sha256").update(String(b)).digest(); return crypto.timingSafeEqual(x, y); }

/** 校验密码（供“企业管理员”等角色复用），带失败锁定 */
function checkPassword(ip, pw) {
  if (EXT) return EXT.check(ip, pw);
  const f = FAILS.get(ip) || { n: 0, until: 0 };
  if (f.until > Date.now()) return { ok: false, status: 429, error: "连续输错 5 次，已锁定，请 " + Math.ceil((f.until - Date.now()) / 60000) + " 分钟后再试", code: "LOCKED" };
  if (pw && (savedHash() ? matchHash(pw, savedHash()) : safeEq(pw, PASSWORD()))) { FAILS.delete(ip); return { ok: true }; }
  f.n++; if (f.n >= 5) { f.until = Date.now() + 15 * 60e3; f.n = 0; } FAILS.set(ip, f);
  return { ok: false, status: 401, error: f.until > Date.now() ? "连续输错 5 次，已锁定 15 分钟" : "密码不正确", code: "BAD_PASSWORD" };
}
// 挂在 aimart 子路径（如 /huxi）下时，Cookie 只在该子路径生效，三个平台互不顶掉登录
const cookiePath = req => (req.mountBase && /^\/[a-z0-9-]+$/.test(req.mountBase) ? req.mountBase : "/");
function startSession(req, res) {
  if (EXT) return EXT.login(req, res);
  const t = crypto.randomBytes(24).toString("base64url"); SESS.set(t, Date.now() + TTL);
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.setHeader("Set-Cookie", `adm=${t}; HttpOnly; SameSite=Strict; Path=${cookiePath(req)}; Max-Age=${TTL / 1000}${secure ? "; Secure" : ""}`);
}

function stripSecrets(name, obj) {
  if (name === "admin-password.json") return { set: true };
  if (name === "config.json" && obj && obj.llm && obj.llm.apiKey) { obj = JSON.parse(JSON.stringify(obj)); delete obj.llm.apiKey; obj.llm.apiKeySet = true; }
  return obj;
}
function walkJSON(dir, base, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(base, p).replace(/\\/g, "/");
    if (e.isDirectory()) walkJSON(p, base, out);
    else if (/\.json$/i.test(e.name) && !/\.tmp$/.test(e.name)) { try { out[rel] = stripSecrets(rel, JSON.parse(fs.readFileSync(p, "utf8"))); } catch (err) { /* 跳过坏文件 */ } }
  }
}

/** 改密码：统一登录时改 aimart 的密码；单独运行时存成散列，替代环境变量和初始密码 */
function changePassword(req, oldPw, newPw) {
  if (EXT) return EXT.change(req, oldPw, newPw);
  const cur = savedHash();
  if (!(cur ? matchHash(String(oldPw || ""), cur) : safeEq(String(oldPw || ""), PASSWORD()))) return { ok: false, status: 400, error: "原密码不正确" };
  const npw = String(newPw || "");
  if (npw.length < 8) return { ok: false, status: 400, error: "新密码至少8位" };
  if (npw.length > 128) return { ok: false, status: 400, error: "新密码太长" };
  store.write("admin-password.json", hashPw(npw));
  try { fs.rmSync(store.file("admin-initial-password.txt"), { force: true }); } catch (e) { /* 忽略 */ }
  const t = cookies(req).adm; for (const k of [...SESS.keys()]) if (k !== t) SESS.delete(k);
  return { ok: true };
}

function mount(app, ctx) {
  EXT = ctx.auth || null;
  if (!EXT && !savedHash()) password();
  const { agents } = ctx;
  app.post("/api/admin/login", (req, res) => {
    const r = checkPassword(ctx.clientIp(req), req.body && req.body.password);
    if (!r.ok) return res.status(r.status).json({ error: r.error, code: r.code });
    startSession(req, res); res.json({ ok: true });
  });
  app.post("/api/admin/logout", (req, res) => { if (EXT) { EXT.logout(req, res); return res.json({ ok: true }); } const t = cookies(req).adm; if (t) SESS.delete(t); res.setHeader("Set-Cookie", `adm=; HttpOnly; SameSite=Strict; Path=${cookiePath(req)}; Max-Age=0`); res.json({ ok: true }); });
  app.get("/api/admin/me", (req, res) => res.json({
    admin: isAdmin(req), unified: !!EXT,
    passwordFromEnv: EXT ? EXT.fromEnv() : !!process.env.ADMIN_PASSWORD && !savedHash(),
    consoles: EXT && EXT.consoles ? EXT.consoles : []
  }));
  app.post("/api/admin/password", requireAdmin, (req, res) => {
    const b = req.body || {}, r = changePassword(req, b.old, b.password || b.new);
    if (!r.ok) return res.status(r.status).json({ error: r.error, code: "BAD_PASSWORD_CHANGE" });
    res.json({ ok: true });
  });

  app.get("/api/admin/config", requireAdmin, (req, res) => res.json(llm.view()));
  app.put("/api/admin/config", requireAdmin, (req, res) => { try { res.json(llm.update(req.body || {})); } catch (e) { res.status(409).json({ error: e.message, code: e.code || "BAD_CONFIG" }); } });
  app.post("/api/admin/config/models", requireAdmin, async (req, res) => {
    const b = req.body || {};
    try { res.json({ models: await llm.listModels(llm.shared() ? "" : b.baseUrl, llm.shared() ? "" : b.apiKey) }); }
    catch (e) { res.status(e.code === "NO_LLM" ? 400 : 502).json({ error: e.code === "NO_LLM" ? e.message : "拉取失败：" + e.message, code: e.code || "LLM_FAIL" }); }
  });
  app.post("/api/admin/config/test", requireAdmin, async (req, res) => {
    try { res.json(await llm.test()); } catch (e) { res.status(502).json({ ok: false, error: e.code === "NO_LLM" ? "还没有配置模型 Key" : "连接失败：" + e.message, code: e.code || "LLM_FAIL" }); }
  });

  app.get("/api/admin/agents", requireAdmin, (req, res) => res.json({ agents: agents.list(true), builtin: agents.builtinIds() }));
  app.put("/api/admin/agents", requireAdmin, (req, res) => {
    try { res.json({ agents: agents.save((req.body && req.body.agents) || []) }); } catch (e) { res.status(400).json({ error: e.message, code: "BAD_AGENTS" }); }
  });

  app.get("/api/admin/rules", requireAdmin, (req, res) => res.json(gate.rules()));
  app.put("/api/admin/rules", requireAdmin, (req, res) => res.json(gate.setRules(req.body || {})));
  app.post("/api/admin/rules/reset", requireAdmin, (req, res) => res.json(gate.resetRules()));

  app.get("/api/admin/stats", requireAdmin, (req, res) => res.json(stats.summary()));
  app.post("/api/admin/stats/reset", requireAdmin, (req, res) => { stats.reset(); res.json({ ok: true }); });

  app.get("/api/admin/content", requireAdmin, (req, res) => res.json(store.read("content.json", ctx.contentDefault || {})));
  app.put("/api/admin/content", requireAdmin, (req, res) => {
    const cur = store.read("content.json", ctx.contentDefault || {}), b = req.body || {};
    for (const k of Object.keys(b)) if (typeof b[k] === "string" && b[k].length < 200000) cur[k] = b[k];
    store.write("content.json", cur); res.json(cur);
  });

  app.get("/api/admin/export", requireAdmin, (req, res) => {
    const out = {}; walkJSON(store.DATA_DIR, store.DATA_DIR, out);
    res.setHeader("Content-Disposition", `attachment; filename="${ctx.id}-export-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({ platform: ctx.id, exportedAt: new Date().toISOString(), files: out });
  });
}

module.exports = { mount, requireAdmin, isAdmin, checkPassword, startSession, changePassword, VERSION: "1.2.0" };
