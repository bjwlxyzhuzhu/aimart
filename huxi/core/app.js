/* core v1.0.0 · 通用服务骨架：安全响应头、限流、/api/health|agents|rules|gate|run、管理端、静态资源 */
"use strict";
const path = require("path");
const express = require("express");
const store = require("./store");
const llm = require("./llm");
const gate = require("./gate");
const stats = require("./stats");
const admin = require("./admin");

const CORE_VERSION = "1.2.0";
const PUB_FIELDS = ["id", "name", "sub", "desc", "roles", "icon", "layout", "order", "online", "featured", "author", "version", "tags", "custom", "shelf"];

/** 智能体登记表：代码里的定义（含规则版兜底）+ /data/agents.json 里的上架状态、排序、提示词覆盖 */
function registry(defs) {
  const byId = new Map(defs.map(d => [d.id, d]));
  const seed = defs.map((d, i) => ({ id: d.id, name: d.name, sub: d.sub || "", desc: d.desc || "", roles: d.roles || [], icon: d.icon || "", layout: d.layout || "generic", order: d.order != null ? d.order : i + 1, online: d.online !== false, featured: !!d.featured, author: d.author || "", version: d.version || "", tags: d.tags || [], shelf: d.shelf !== false, system: "" }));
  store.seedMerge("agents.json", seed);
  const all = () => store.read("agents.json", seed);
  return {
    def: id => byId.get(id),
    get(id) { const a = all().find(x => x.id === id); if (!a) return null; return Object.assign({}, a, { def: byId.get(id) || null }); },
    list(includeOffline) {
      return all().filter(a => includeOffline || a.online).sort((a, b) => (a.order || 0) - (b.order || 0)).map(a => {
        const o = {}; for (const k of PUB_FIELDS) if (a[k] !== undefined) o[k] = a[k];
        if (includeOffline) o.system = a.system || ""; if (!byId.has(a.id)) o.custom = true; return o;
      });
    },
    builtinIds: () => defs.map(d => d.id),
    save(list) {
      if (!Array.isArray(list)) throw new Error("格式错误");
      const cur = all(), out = [];
      for (const x of list) {
        const id = String(x.id || "").trim().replace(/[^\w-]/g, "").slice(0, 40); if (!id) continue;
        const old = cur.find(c => c.id === id) || { id, layout: "generic", custom: true };
        out.push(Object.assign({}, old, {
          name: String(x.name || old.name || id).slice(0, 40), sub: String(x.sub != null ? x.sub : old.sub || "").slice(0, 60), desc: String(x.desc != null ? x.desc : old.desc || "").slice(0, 300),
          roles: Array.isArray(x.roles) ? x.roles.map(String).slice(0, 10) : (old.roles || []), online: x.online !== false, order: Number(x.order) || 0, featured: !!x.featured,
          system: String(x.system != null ? x.system : old.system || "").slice(0, 8000), icon: String(x.icon || old.icon || "").slice(0, 40), shelf: old.shelf !== false, layout: byId.has(id) ? old.layout : "generic"
        }));
      }
      store.write("agents.json", out); return this.list(true);
    }
  };
}

/** 自定义（后台新增）智能体的通用输出 */
const GENERIC_SCHEMA = '{"title":"一句话结论","sections":[{"h":"小标题","items":["要点"]}]}';
function genericFallback(a, input) {
  return { title: "示例输出：" + a.name, sections: [{ h: "你提交的内容（已脱敏）", items: [String(input || "（空）").slice(0, 300)] }, { h: "说明", items: ["当前未接入大模型，这是规则版示例。管理员在“模型配置”里填好 Key 后会返回真实结果。"] }] };
}

function createApp(P) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  const PUBLIC_DIR = path.join(P.root, "public");
  const clientIp = req => String(req.ip || req.socket.remoteAddress || "").replace(/^::ffff:/, "");

  gate.init(P.rules);
  const agents = registry(P.agents);

  app.use((req, res, next) => {
    res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
    next();
  });
  app.use(express.json({ limit: "1mb" }));

  const HITS = new Map();
  function limited(name, max, windowMs) {
    return (req, res, next) => {
      const k = name + "|" + clientIp(req), now = Date.now();
      const arr = (HITS.get(k) || []).filter(t => now - t < windowMs);
      if (arr.length >= max) return res.status(429).json({ error: "请求太频繁，请稍后再试", code: "RATE_LIMIT" });
      arr.push(now); HITS.set(k, arr); next();
    };
  }
  setInterval(() => { const now = Date.now(); for (const [k, v] of HITS) if (!v.some(t => now - t < 3600e3)) HITS.delete(k); }, 600e3).unref();

  llm.setShared(P.llm || null);
  const ctx = { id: P.id, name: P.name, agents, clientIp, limited, store, llm, gate, stats, admin, contentDefault: P.content || {}, publicDir: PUBLIC_DIR, auth: P.auth || null };

  app.get("/api/health", (req, res) => res.json({ ok: true, platform: P.id, name: P.name, version: P.version, core: CORE_VERSION, llm: llm.configured(), model: llm.configured() ? llm.effective().model : "", time: new Date().toISOString() }));
  app.get("/api/agents", (req, res) => res.json({ agents: agents.list(false) }));
  app.get("/api/rules", (req, res) => res.json(gate.rules()));
  app.get("/api/content", (req, res) => res.json(store.read("content.json", P.content || {})));

  app.post("/api/gate", limited("gate", 60, 600e3), (req, res) => {
    const b = req.body || {};
    const j = gate.judge(b.input, b.fields, !!b.confirm);
    stats.gate(j.level, b.agent && agents.get(b.agent) ? b.agent : "");
    const hits = gate.publicHits(j.hits);
    if (j.status !== 200) return res.status(j.status).json({ error: j.error, code: j.code, level: j.level, hits });
    res.json({ ok: true, level: j.level, hits, ticket: gate.issue(b.input, b.fields, j.level, clientIp(req)) });
  });

  async function runAgent(a, input, fields) {
    const def = a.def;
    const schema = def ? def.schema : GENERIC_SCHEMA;
    const fallback = () => (def && def.fallback ? def.fallback(input, fields || {}, ctx) : genericFallback(a, input));
    const valid = o => o && typeof o === "object" && (!def || !def.required || def.required.every(k => o[k] != null));
    if (!llm.configured()) return { data: fallback(), demo: true, note: "示例输出（未接入模型）" };
    const sys = [(a.system && a.system.trim()) || (def && def.system) || ("你是“" + a.name + "”。" + (a.desc || "")),
      "只输出一个 JSON 对象，不要任何解释或 Markdown。JSON 结构：" + schema,
      "输入里形如 [姓名1]、[电话1]、[企业1] 的占位符是脱敏标记，原样保留，不要猜测或补全真实信息。",
      P.systemSuffix || ""].join("\n");
    const user = JSON.stringify({ input: String(input || ""), fields: fields || {} });
    const extra = def && def.context ? await def.context(input, fields || {}, ctx) : "";
    const msgs = [{ role: "system", content: sys }, { role: "user", content: (extra ? extra + "\n\n" : "") + user }];
    const usage = { prompt: 0, completion: 0, total: 0 };
    for (let i = 0; i < 2; i++) {
      try {
        const r = await llm.chatFull(msgs, { timeout: 60000, maxTokens: def && def.maxTokens || 1800 });
        llm.addUsage(usage, r.usage);
        let o = llm.parseJSON(r.text);
        if (o && def && def.post) o = def.post(o, input, fields || {}, ctx);
        if (valid(o)) return { data: o, demo: false, usage };
      } catch (e) { if (e.name === "TimeoutError" || /abort/i.test(e.message)) break; }
    }
    return { data: fallback(), demo: true, usage, note: "模型暂不可用或返回格式不对，已切换为示例输出" };
  }

  app.post("/api/run/:id", limited("run", 30, 600e3), async (req, res) => {
    const t0 = Date.now(), b = req.body || {}, id = String(req.params.id);
    const a = agents.get(id);
    if (!a || !a.online) return res.status(404).json({ error: "智能体不存在或已下架", code: "NO_AGENT" });
    const c = gate.check(b);
    if (c.status !== 200) { if (c.status === 403) stats.gate("red", id); return res.status(c.status).json({ error: c.error, code: c.code, level: c.level }); }
    try {
      const r = await runAgent(a, b.input, b.fields);
      const ms = Date.now() - t0, chars = JSON.stringify(r.data).replace(/[{}\[\]",:]/g, "").length;
      stats.record({ agent: id, ms, chars, verdict: c.level, demo: r.demo, cat: b.cat && String(b.cat).slice(0, 20) });
      if (r.usage && r.usage.total) { stats.bump("tokens", r.usage.total); stats.bump("tokens:" + id, r.usage.total); }
      res.json({ ok: true, agent: id, data: r.data, demo: r.demo, note: r.note || "", ms, chars, model: r.demo && !(r.usage && r.usage.total) ? "" : llm.effective().model, usage: r.usage || null });
    } catch (e) {
      console.error(`[run] agent=${id} len=${String(b.input || "").length} ms=${Date.now() - t0} code=${e.code || e.name}`);
      res.status(500).json({ error: "生成失败，请稍后再试", code: "RUN_FAIL" });
    }
  });

  admin.mount(app, ctx);
  if (P.extend) P.extend(app, ctx);

  app.use("/api", (req, res) => res.status(404).json({ error: "接口不存在", code: "NOT_FOUND" }));
  // 出错日志只记路径和错误码，不记请求体
  app.use((err, req, res, next) => {
    const st = err.status || err.statusCode || 500;
    if (st >= 500) console.error(`[err] ${req.method} ${req.path} code=${err.code || err.type || err.name}`);
    res.status(st).json({ error: st === 413 ? "内容太大" : st === 400 ? "请求格式错误" : "服务器错误", code: err.code || err.type || "ERROR" });
  });

  app.get("/admin", (req, res) => res.sendFile(path.join(PUBLIC_DIR, "admin.html")));
  app.use(express.static(PUBLIC_DIR, {
    extensions: ["html"], index: "index.html",
    setHeaders(res, file) {
      if (/\.(html|js|css|json|webmanifest)$/i.test(file)) res.setHeader("Cache-Control", "no-cache");
      else res.setHeader("Cache-Control", "public, max-age=604800");
      if (/admin\.html$/.test(file)) res.setHeader("X-Robots-Tag", "noindex, nofollow");
    }
  }));
  app.use((req, res) => res.status(404).type("html").send("<!doctype html><meta charset=utf-8><title>404</title><p style='font:16px system-ui;padding:40px'>页面不存在。<a href='/'>返回首页</a></p>"));

  return app;
}

function start(P) {
  const app = createApp(P);
  const port = Number(process.env.PORT || 8080);
  app.listen(port, () => console.log(`${P.name} (${P.id} v${P.version}, core ${CORE_VERSION}) on :${port}  data=${store.DATA_DIR}  llm=${llm.configured() ? "on" : "off"}`));
  return app;
}

module.exports = { createApp, start, CORE_VERSION };
