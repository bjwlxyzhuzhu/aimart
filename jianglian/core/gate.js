/* core v1.0.0 · 服务端合规门：复判 + HMAC 合规票据（绑定文本哈希，24 小时有效） */
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const store = require("./store");
const Gate = require("../public/core/gate.js");

let DEFAULT_RULES = { red: [], yellow: [], regex: [], pii: true };
function init(defaults) {
  DEFAULT_RULES = defaults || DEFAULT_RULES;
  if (!store.read("rules.json", null)) store.write("rules.json", DEFAULT_RULES);
}
function rules() { return store.read("rules.json", DEFAULT_RULES); }
function setRules(r) {
  const clean = { pii: r.pii !== false, red: [], yellow: [], regex: [] };
  for (const lv of ["red", "yellow"]) for (const x of r[lv] || []) { const w = String((x && x.w) || x || "").trim(); if (w) { const o = { w: w.slice(0, 60), reason: String((x && x.reason) || "").slice(0, 120) }; if (lv === "yellow" && x && x.mask) { o.mask = true; o.as = String(x.as || "info").replace(/[^a-z]/g, "").slice(0, 12) || "info"; } clean[lv].push(o); } }
  for (const x of r.regex || []) { try { new RegExp(x.re); clean.regex.push({ re: String(x.re).slice(0, 300), flags: String(x.flags || "").replace(/[^imsu]/g, ""), level: x.level === "red" ? "red" : "yellow", reason: String(x.reason || "").slice(0, 120) }); const last = clean.regex[clean.regex.length - 1]; if (last.level === "yellow" && x.mask) { last.mask = true; last.as = String(x.as || "info").replace(/[^a-z]/g, "").slice(0, 12) || "info"; } } catch (e) { /* 跳过非法正则 */ } }
  store.write("rules.json", clean); return clean;
}
function resetRules() { store.write("rules.json", DEFAULT_RULES); return DEFAULT_RULES; }

/* ---------- 票据 ---------- */
let KEY = null;
function key() {
  if (KEY) return KEY;
  const f = store.file("ticket.key");
  try { KEY = fs.readFileSync(f); if (KEY.length < 32) throw 0; }
  catch (e) { KEY = crypto.randomBytes(48); fs.writeFileSync(f, KEY, { mode: 0o600 }); }
  return KEY;
}
const b64 = s => Buffer.from(s).toString("base64url");
/** 请求内容的规范化哈希：input + fields（按键排序） */
function hashOf(input, fields) {
  const f = fields && typeof fields === "object" ? Object.keys(fields).sort().reduce((o, k) => (o[k] = fields[k], o), {}) : {};
  return crypto.createHash("sha256").update(JSON.stringify({ i: String(input || ""), f })).digest("hex");
}
/** 被判定的全部文字：主输入 + 所有字段里的文字 */
function textOf(input, fields) {
  const parts = [String(input || "")];
  const walk = v => { if (v == null) return; if (typeof v === "string") parts.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === "object") Object.values(v).forEach(walk); };
  walk(fields); return parts.join("\n");
}
function sign(payload) { const p = b64(JSON.stringify(payload)); const s = crypto.createHmac("sha256", key()).update(p).digest("base64url"); return p + "." + s; }
function verify(ticket) {
  if (!ticket || typeof ticket !== "string" || ticket.indexOf(".") < 0) return null;
  const [p, s] = ticket.split(".");
  const want = crypto.createHmac("sha256", key()).update(p).digest("base64url");
  if (!s || s.length !== want.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want))) return null;
  try { const o = JSON.parse(Buffer.from(p, "base64url").toString()); return o.exp > Date.now() ? o : null; } catch (e) { return null; }
}

/** 复判：返回 { level, hits, status, code } */
function judge(input, fields, confirm) {
  const r = Gate.classify(textOf(input, fields), rules());
  if (r.level === "red") return Object.assign(r, { status: 403, code: "RED", error: "内容含禁止输入的信息，已拦截" });
  if (r.level === "yellow" && !confirm) return Object.assign(r, { status: 409, code: "NEED_CONFIRM", error: "内容需本人确认后才能发送" });
  return Object.assign(r, { status: 200 });
}

function issue(input, fields, level, sid) {
  return sign({ h: hashOf(input, fields), lv: level, sid: String(sid || "").slice(0, 40), exp: Date.now() + 24 * 3600e3 });
}

/** 调用智能体前的校验：无票据 401；票据与文本不一致则重新判定 */
function check(body) {
  const t = verify(body && body.ticket);
  if (!t) return { status: 401, code: "NO_TICKET", error: "缺少或无效的合规票据，请先通过合规检查" };
  const h = hashOf(body.input, body.fields);
  if (t.h === h) return { status: 200, level: t.lv };
  const j = judge(body.input, body.fields, !!body.confirm);
  if (j.status !== 200) return j;
  return { status: 200, level: j.level, rejudged: true };
}

function publicHits(hits) { return hits.map(h => ({ text: h.pii ? "" : h.text, level: h.level, reason: h.reason, pii: !!h.pii })); }

module.exports = { init, rules, setRules, resetRules, judge, issue, check, verify, hashOf, textOf, publicHits, classify: Gate.classify, VERSION: "1.0.0" };
