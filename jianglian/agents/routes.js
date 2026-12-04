/* 匠链专属接口（Skill 提交审批、工单审批、练习题库、师傅点评语音、驾驶舱、角色校验） */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const KB = require("./knowledge");
const QUIZ = require("./quiz");

const SHOPS = ["锻造", "焊接", "机加", "检测"];
const DEFAULT_CFG = { demo: true, weights: { calls: 40, likes: 20, apprentices: 25, skills: 15 } };
const AUDIO_TYPES = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav" };
const now = () => new Date().toISOString();
const rid = p => p + "-" + crypto.randomBytes(8).toString("hex");
const str = (v, n) => String(v == null ? "" : v).trim().slice(0, n);

function extend(app, ctx) {
  const { store, gate, stats, admin, limited } = ctx;
  const need = admin.requireAdmin;
  const cfg = () => { const s = store.read("jl-config.json", {}) || {}; return { demo: typeof s.demo === "boolean" ? s.demo : DEFAULT_CFG.demo, weights: Object.assign({}, DEFAULT_CFG.weights, s.weights || {}) }; };
  const crafts = () => store.read("crafts.json", null) || (store.write("crafts.json", KB.CRAFTSMEN), KB.CRAFTSMEN);
  const quiz = () => store.read("quiz.json", null) || (store.write("quiz.json", QUIZ.SEED), QUIZ.SEED);
  const skills = () => store.read("skills.json", []);
  const approvals = () => store.read("approvals.json", []);
  const AUDIO_DIR = store.file("audio"); fs.mkdirSync(AUDIO_DIR, { recursive: true });

  /** 存到服务器上的文字：红色拒收；客户名、单号等内部信息也不收（Skill 与点评是共享内容） */
  function screen(text, allowMasked) {
    const j = gate.classify(text, gate.rules());
    if (j.level === "red") return { status: 403, error: "含涉密内容，已拦截，未保存", code: "RED", hits: gate.publicHits(j.hits) };
    if (!allowMasked && j.hits.some(h => h.pii || h.mask)) return { status: 422, error: "请去掉客户名、单号、图号、人名电话等内部信息后再提交", code: "HAS_PII", hits: gate.publicHits(j.hits) };
    return null;
  }
  const fail = (res, r) => res.status(r.status).json({ error: r.error, code: r.code, hits: r.hits || [] });

  /* ---------- 公共：货架元数据、工匠档案 ---------- */
  app.get("/api/jl/meta", (req, res) => {
    const list = skills().filter(s => s.status === "approved").map(pubSkill);
    res.json({ shelf: KB.SHELF.map(({ id, kind, chain, family, craft, author, version }) => ({ id, kind, chain, family, craft, author, version })), userSkills: list, crafts: crafts(), route: KB.routeTable(), chains: ["钛及钛合金", "数控机床", "石油装备"], families: ["工艺", "加工", "焊接", "检测", "运维"], shops: SHOPS });
  });

  /* ---------- Skill 提交与审批 ---------- */
  const pubSkill = s => ({ id: s.id, name: s.name, process: s.process, points: s.points, examples: s.examples, author: s.author, version: s.version, chain: s.chain, family: s.family, status: s.status, reason: s.reason || "", submittedAt: s.submittedAt, approvedAt: s.approvedAt || "" });
  app.post("/api/jl/skills", limited("skill", 10, 3600e3), (req, res) => {
    const b = req.body || {};
    const ex = (Array.isArray(b.examples) ? b.examples : []).map(e => ({ q: str(e && e.q, 300), a: str(e && e.a, 600) })).filter(e => e.q && e.a);
    const s = { id: rid("sk"), name: str(b.name, 30), process: str(b.process, 30), points: str(b.points, 2000), examples: ex.slice(0, 3), author: str(b.author, 12) || "匿名工匠", chain: str(b.chain, 12), family: str(b.family, 6), status: "pending", submittedAt: now() };
    if (!s.name || !s.process || s.points.length < 10) return res.status(400).json({ error: "请填写名称、适用工序和至少 10 个字的要点", code: "BAD_SKILL" });
    if (s.examples.length < 3) return res.status(400).json({ error: "请写满 3 个示例问答", code: "BAD_SKILL" });
    const r = screen([s.name, s.process, s.points, ...s.examples.map(e => e.q + "\n" + e.a)].join("\n")); if (r) return fail(res, r);
    const all = skills(); all.push(s); store.write("skills.json", all); stats.bump("skill:submit");
    res.json({ ok: true, skill: pubSkill(s) });
  });
  app.get("/api/jl/skills/status", (req, res) => {
    const ids = new Set(String(req.query.ids || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 50));
    res.json({ skills: skills().filter(s => ids.has(s.id)).map(pubSkill) });
  });
  app.get("/api/jl/admin/skills", need, (req, res) => res.json({ skills: skills().map(pubSkill) }));
  app.post("/api/jl/admin/skills/:id/:act(approve|reject)", need, (req, res) => {
    const all = skills(), s = all.find(x => x.id === req.params.id);
    if (!s) return res.status(404).json({ error: "没有这个 Skill", code: "NOT_FOUND" });
    if (req.params.act === "reject") { s.status = "rejected"; s.reason = str(req.body && req.body.reason, 200) || "未通过审批"; }
    else {
      const prev = all.filter(x => x !== s && x.status === "approved" && x.name === s.name).map(x => parseFloat(String(x.version).slice(1)) || 1).sort((a, b) => b - a)[0];
      s.version = prev ? "v" + (Math.round((prev + 0.1) * 10) / 10).toFixed(1) : "v1.0";
      all.forEach(x => { if (x !== s && x.status === "approved" && x.name === s.name) x.status = "replaced"; });
      s.status = "approved"; s.approvedAt = now(); s.reason = "";
    }
    store.write("skills.json", all); res.json({ ok: true, skill: pubSkill(s) });
  });

  /* ---------- 工单审批（智能体起草的单据，文字已在本机脱敏） ---------- */
  app.get("/api/jl/approvals", (req, res) => res.json({ approvals: approvals().slice(-50).reverse() }));
  app.post("/api/jl/approvals", limited("appr", 30, 3600e3), (req, res) => {
    const b = req.body || {};
    const a = { id: rid("ap"), kind: str(b.kind, 10) || "工单", title: str(b.title, 80), fields: (Array.isArray(b.fields) ? b.fields : []).slice(0, 10).map(f => ({ k: str(f && f.k, 20), v: str(f && f.v, 400) })), from: str(b.from, 20), shop: SHOPS.includes(b.shop) ? b.shop : "", status: "pending", at: now() };
    if (!a.title) return res.status(400).json({ error: "单据缺少标题", code: "BAD_ORDER" });
    const r = screen([a.title, ...a.fields.map(f => f.k + f.v)].join("\n"), true); if (r) return fail(res, r);
    const j = gate.classify([a.title, ...a.fields.map(f => f.v)].join("\n"), gate.rules());
    if (j.hits.some(h => h.pii || h.mask)) return res.status(422).json({ error: "单据里还有未脱敏的内部信息，请从智能体结果直接提交", code: "HAS_PII" });
    const all = approvals(); all.push(a); store.write("approvals.json", all.slice(-500));
    res.json({ ok: true, approval: a });
  });
  app.post("/api/jl/admin/approvals/:id/:act(approve|reject)", need, (req, res) => {
    const all = approvals(), a = all.find(x => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: "没有这张单据", code: "NOT_FOUND" });
    a.status = req.params.act === "approve" ? "approved" : "rejected"; a.doneAt = now();
    store.write("approvals.json", all); res.json({ ok: true, approval: a });
  });

  /* ---------- 练习题库 ---------- */
  app.get("/api/jl/quiz", (req, res) => res.json({ questions: quiz() }));
  app.post("/api/jl/practice/done", limited("prac", 30, 3600e3), (req, res) => {
    const n = Math.max(0, Math.min(5, parseInt(req.body && req.body.correct, 10) || 0));
    stats.bump("practice"); stats.bump("practice:correct", n); res.json({ ok: true });
  });
  app.put("/api/jl/admin/quiz", need, (req, res) => {
    const { list, errors } = QUIZ.fromCSV(str(req.body && req.body.csv, 500000));
    if (!list.length) return res.status(400).json({ error: "没有可导入的题目", errors, code: "BAD_CSV" });
    for (const q of list) { const r = screen([q.stem, ...q.options, q.explain].join("\n")); if (r) return res.status(r.status).json({ error: `题目“${q.stem.slice(0, 20)}…”：${r.error}`, code: r.code, hits: r.hits }); }
    store.write("quiz.json", list); res.json({ ok: true, count: list.length, errors });
  });
  app.post("/api/jl/admin/quiz/reset", need, (req, res) => { store.write("quiz.json", QUIZ.SEED); res.json({ ok: true, count: QUIZ.SEED.length }); });

  /* ---------- 师傅点评（文字 + 不超过 60 秒的语音） ---------- */
  app.post("/api/jl/audio", limited("audio", 20, 3600e3), express.raw({ type: () => true, limit: "20mb" }), (req, res) => {
    const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    const ext = AUDIO_TYPES[type];
    if (!ext) return res.status(415).json({ error: "只支持录音文件（webm、ogg、m4a、mp3、wav）", code: "BAD_TYPE" });
    const sec = Number(req.headers["x-duration"] || 0);
    if (sec > 61) return res.status(400).json({ error: "语音不能超过 60 秒", code: "TOO_LONG" });
    if (!req.body || !req.body.length) return res.status(400).json({ error: "录音是空的", code: "EMPTY" });
    const name = "a-" + crypto.randomBytes(8).toString("hex") + "." + ext;
    fs.writeFileSync(path.join(AUDIO_DIR, name), req.body);
    res.json({ ok: true, id: name, bytes: req.body.length });
  });
  app.get("/api/jl/audio/:id", (req, res) => {
    const id = String(req.params.id);
    if (!/^a-[0-9a-f]{16}\.(webm|ogg|m4a|mp3|wav)$/.test(id)) return res.status(404).json({ error: "没有这段语音", code: "NOT_FOUND" });
    const f = path.join(AUDIO_DIR, id); if (!fs.existsSync(f)) return res.status(404).json({ error: "没有这段语音", code: "NOT_FOUND" });
    const ext = id.split(".").pop();
    res.setHeader("Content-Type", Object.keys(AUDIO_TYPES).find(k => AUDIO_TYPES[k] === ext)); res.setHeader("Cache-Control", "private, max-age=86400");
    fs.createReadStream(f).pipe(res);
  });
  app.get("/api/jl/reviews", (req, res) => res.json({ reviews: store.read("reviews.json", []).slice(-200) }));
  app.post("/api/jl/reviews", limited("review", 30, 3600e3), (req, res) => {
    const b = req.body || {};
    const r0 = { id: rid("rv"), qid: str(b.qid, 20), craft: str(b.craft, 12), text: str(b.text, 500), audio: /^a-[0-9a-f]{16}\.(webm|ogg|m4a|mp3|wav)$/.test(b.audio || "") ? b.audio : "", sec: Math.min(60, Math.max(0, Math.round(Number(b.sec) || 0))), at: now() };
    if (!r0.qid || (!r0.text && !r0.audio)) return res.status(400).json({ error: "请写点评或录一段语音", code: "BAD_REVIEW" });
    const r = screen(r0.text); if (r) return fail(res, r);
    const all = store.read("reviews.json", []); all.push(r0); store.write("reviews.json", all.slice(-1000));
    res.json({ ok: true, review: r0 });
  });
  app.delete("/api/jl/admin/reviews/:id", need, (req, res) => {
    const all = store.read("reviews.json", []), r0 = all.find(x => x.id === req.params.id);
    if (!r0) return res.status(404).json({ error: "没有这条点评", code: "NOT_FOUND" });
    if (r0.audio) { try { fs.unlinkSync(path.join(AUDIO_DIR, r0.audio)); } catch (e) { /* 已删 */ } }
    store.write("reviews.json", all.filter(x => x !== r0)); res.json({ ok: true });
  });

  /* ---------- 角色：企业管理员需校验管理员密码 ---------- */
  app.post("/api/jl/role", (req, res) => {
    const r = admin.checkPassword(ctx.clientIp(req), req.body && req.body.password);
    if (!r.ok) return res.status(r.status).json({ error: r.error, code: r.code });
    admin.startSession(req, res); res.json({ ok: true, role: "企业管理员" });
  });

  /* ---------- 驾驶舱 J5 ---------- */
  function board(c) {
    const S = stats.raw(), w = c.weights;
    const rows = crafts().map(cr => {
      const own = KB.SHELF.filter(s => s.craft === cr.id).reduce((a, s) => a + ((S.agents[s.id] || {}).calls || 0), 0);
      const m = Object.assign({}, cr.metrics, { calls: (cr.metrics.calls || 0) + own });
      return { id: cr.id, name: cr.name, shop: cr.shop, trade: cr.trade, m };
    });
    const max = k => Math.max(1, ...rows.map(r => r.m[k] || 0));
    const tw = Object.values(w).reduce((a, b) => a + b, 0) || 1;
    rows.forEach(r => { r.score = Math.round(Object.keys(w).reduce((a, k) => a + w[k] * (r.m[k] || 0) / max(k), 0) / tw * 1000) / 10; });
    return rows.sort((a, b) => b.score - a.score);
  }
  app.get("/api/jl/cockpit", need, (req, res) => {
    const c = cfg(), S = stats.raw();
    const pending = skills().filter(s => s.status === "pending").map(pubSkill);
    if (c.demo) {
      return res.json({ demo: true, kpi: { today: 248, total: 12860, skills: 243, practice: 672 }, trend: { today: [180, 205, 196, 230, 221, 240, 248], total: [11200, 11480, 11760, 12010, 12300, 12590, 12860], skills: [221, 225, 229, 232, 236, 240, 243], practice: [560, 585, 601, 622, 640, 655, 672] },
        shops: { 锻造: 2230, 焊接: 3680, 机加: 2120, 检测: 1760 }, gate: { green: 726, yellow: 143, red: 131 },
        pending, demoPending: [{ name: "精密加工工艺助手", author: "张工", version: "v1.2.0", at: "2026-05-20" }, { name: "焊接质量检测助手", author: "李工", version: "v1.1.5", at: "2026-05-19" }, { name: "设备维护指南", author: "王工", version: "v1.0.8", at: "2026-05-18" }, { name: "安全巡检助手", author: "赵工", version: "v1.0.3", at: "2026-05-17" }],
        board: [{ name: "赵师傅", shop: "焊接", score: 98.5 }, { name: "李师傅", shop: "锻造", score: 87.2 }, { name: "王师傅", shop: "机加", score: 76.8 }, { name: "陈工", shop: "检测", score: 65.4 }], weights: c.weights });
    }
    const days = Object.keys(S.days).sort().slice(-7);
    const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    const approved = skills().filter(s => s.status === "approved").length;
    res.json({ demo: false, kpi: { today: (S.days[today] || {}).calls || 0, total: S.total, skills: KB.SHELF.length + approved, practice: S.extra.practice || 0 },
      trend: { today: days.map(d => S.days[d].calls || 0) },
      shops: SHOPS.reduce((o, s) => (o[s] = S.extra[s] || 0, o), {}), gate: S.gate, pending, demoPending: [], board: board(c), weights: c.weights });
  });
  app.get("/api/jl/admin/config", need, (req, res) => res.json(cfg()));
  app.put("/api/jl/admin/config", need, (req, res) => {
    const b = req.body || {}, c = cfg();
    if (typeof b.demo === "boolean") c.demo = b.demo;
    if (b.weights && typeof b.weights === "object") for (const k of Object.keys(DEFAULT_CFG.weights)) { const v = Number(b.weights[k]); if (v >= 0 && v <= 100) c.weights[k] = Math.round(v); }
    store.write("jl-config.json", c); res.json(c);
  });
}

module.exports = { extend, SHOPS };
