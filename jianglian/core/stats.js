/* core v1.0.0 · 使用统计：只记次数、耗时、分类，不记原文 */
"use strict";
const store = require("./store");

let S = store.read("stats.json", null) || blank();
let timer = null;
function blank() { return { since: new Date().toISOString(), total: 0, ms: 0, chars: 0, days: {}, agents: {}, verdicts: { green: 0, yellow: 0, red: 0 }, gate: { green: 0, yellow: 0, red: 0 }, extra: {} }; }
const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);   // 按北京时间分天
function save() { clearTimeout(timer); timer = setTimeout(() => { try { store.write("stats.json", S); } catch (e) { console.error("stats save failed", e.code || e.message); } }, 800); }

/** 记录一次智能体调用 */
function record({ agent, ms = 0, chars = 0, verdict = "green", demo = false, cat = "" }) {
  const d = (S.days[today()] = S.days[today()] || { calls: 0, ms: 0, red: 0, yellow: 0, green: 0 });
  const a = (S.agents[agent] = S.agents[agent] || { calls: 0, ms: 0, chars: 0, demo: 0 });
  S.total++; S.ms += ms; S.chars += chars; d.calls++; d.ms += ms; a.calls++; a.ms += ms; a.chars += chars; if (demo) a.demo++;
  if (S.verdicts[verdict] != null) S.verdicts[verdict]++;
  if (cat) { S.extra[cat] = (S.extra[cat] || 0) + 1; }
  save();
}

/** 记录一次合规判定（包括被拦截、未调用智能体的） */
function gate(level, cat) {
  const d = (S.days[today()] = S.days[today()] || { calls: 0, ms: 0, red: 0, yellow: 0, green: 0 });
  if (S.gate[level] != null) S.gate[level]++; if (d[level] != null) d[level]++;
  if (cat) S.extra["gate:" + cat] = (S.extra["gate:" + cat] || 0) + 1;
  save();
}

function bump(key, n = 1) { S.extra[key] = (S.extra[key] || 0) + n; save(); }

function summary() {
  const days = Object.keys(S.days).sort().slice(-30).map(k => Object.assign({ day: k }, S.days[k]));
  return { since: S.since, total: S.total, avgMs: S.total ? Math.round(S.ms / S.total) : 0, chars: S.chars, agents: S.agents, verdicts: S.verdicts, gate: S.gate, days, extra: S.extra };
}

function reset() { S = blank(); store.write("stats.json", S); }

module.exports = { record, gate, bump, summary, reset, raw: () => S, VERSION: "1.0.0" };
