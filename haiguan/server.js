/* 关员智能体超市 · 入口 */
"use strict";
const express = require("express");
const { start } = require("./core/app");
const kb = require("./agents/kb");
const pkg = require("./package.json");

const P = {
  root: __dirname,
  id: "haiguan",
  name: "关员智能体超市",
  version: pkg.version,
  agents: require("./agents"),
  rules: require("./agents/rules"),
  content: require("./agents/content"),
  systemSuffix: "仅处理公开材料；结果须经本人审核。",
  extend(app, ctx) {
    kb.init();
    const { requireAdmin } = ctx.admin;
    app.get("/api/kb", (req, res) => res.json({ docs: kb.list() }));
    app.get("/api/kb/:id/text", (req, res) => {
      const t = kb.text(req.params.id); if (t == null) return res.status(404).json({ error: "文档不存在", code: "NO_DOC" });
      res.json({ id: req.params.id, text: t, articles: kb.articles(t).map(a => ({ n: a.n, label: a.label })) });
    });
    app.post("/api/admin/kb", requireAdmin, express.raw({ type: () => true, limit: kb.MAX }), async (req, res) => {
      let name = "未命名"; try { name = decodeURIComponent(String(req.headers["x-filename"] || "")); } catch (e) { /* 保持默认 */ }
      const r = await kb.add(req.body, name, ctx.gate);
      if (!r.ok) return res.status(r.status).json({ error: r.error, code: r.code, hits: r.hits });
      res.json(r);
    });
    app.delete("/api/admin/kb/:id", requireAdmin, (req, res) => res.json({ ok: kb.remove(req.params.id) }));
  }
};

// 单独运行：node server.js；被 aimart 挂到子路径时只导出配置
module.exports = P;
if (require.main === module) start(P);
