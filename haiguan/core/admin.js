/* core v1.0.0 · 管理端：密码登录（HttpOnly Cookie，12 小时）、连错 5 次锁 15 分钟、配置/货架/规则/统计/导出 */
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
function isAdmin(req) { const t = cookies(req).adm; const e = t && SESS.get(t); if (!e) return false; if (e < Date.now()) { SESS.delete(t); return false; } return true; }
function requireAdmin(req, res, next) { if (isAdmin(req)) return next(); res.status(401).json({ error: "请先登录管理端", code: "NEED_ADMIN" }); }
function safeEq(a, b) { const x = crypto.createHash("sha256").update(String(a)).digest(), y = crypto.createHash("sha256").update(String(b)).digest(); return crypto.timingSafeEqual(x, y); }

/** 校验密码（供“企业管理员”等角色复用），带失败锁定 */
function checkPassword(ip, pw) {
  const f = FAILS.get(ip) || { n: 0, until: 0 };
  if (f.until > Date.now()) return { ok: false, status: 429, error: "连续输错 5 次，已锁定，请 " + Math.ceil((f.until - Date.now()) / 60000) + " 分钟后再试", code: "LOCKED" };
  if (pw && safeEq(pw, PASSWORD())) { FAILS.delete(ip); return { ok: true }; }
  f.n++; if (f.n >= 5) { f.until = Date.now() + 15 * 60e3; f.n = 0; } FAILS.set(ip, f);
  return { ok: false, status: 401, error: f.until > Date.now() ? "连续输错 5 次，已锁定 15 分钟" : "密码不正确", code: "BAD_PASSWORD" };
}
// 挂在 aimart 子路径（如 /huxi）下时，Cookie 只在该子路径生效，三个平台互不顶掉登录
const cookiePath = req => (req.mountBase && /^\/[a-z0-9-]+$/.test(req.mountBase) ? req.mountBase : "/");
function startSession(req, res) {
  const t = crypto.randomBytes(24).toString("base64url"); SESS.set(t, Date.now() + TTL);
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.setHeader("Set-Cookie", `adm=${t}; HttpOnly; SameSite=Strict; Path=${cookiePath(req)}; Max-Age=${TTL / 1000}${secure ? "; Secure" : ""}`);
}

function stripSecrets(name, obj) {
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

function mount(app, ctx) {
  password();
  const { agents } = ctx;
  app.post("/api/admin/login", (req, res) => {
    const r = checkPassword(ctx.clientIp(req), req.body && req.body.password);
    if (!r.ok) return res.status(r.status).json({ error: r.error, code: r.code });
    startSession(req, res); res.json({ ok: true });
  });
  app.post("/api/admin/logout", (req, res) => { const t = cookies(req).adm; if (t) SESS.delete(t); res.setHeader("Set-Cookie", `adm=; HttpOnly; SameSite=Strict; Path=${cookiePath(req)}; Max-Age=0`); res.json({ ok: true }); });
  app.get("/api/admin/me", (req, res) => res.json({ admin: isAdmin(req), passwordFromEnv: !!process.env.ADMIN_PASSWORD }));

  app.get("/api/admin/config", requireAdmin, (req, res) => res.json(llm.view()));
  app.put("/api/admin/config", requireAdmin, (req, res) => res.json(llm.update(req.body || {})));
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

module.exports = { mount, requireAdmin, isAdmin, checkPassword, startSession, VERSION: "1.0.0" };
