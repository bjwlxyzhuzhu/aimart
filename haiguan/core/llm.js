/* core v1.0.0 · 大模型通道（OpenAI 兼容 /chat/completions）
 * 环境变量给默认值，管理端可覆盖并写入 /data/config.json；Key 只在服务端，回显只露后 4 位 */
"use strict";
const store = require("./store");

const PROVIDERS = {
  deepseek: { label: "DeepSeek 官方", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  tokenone: { label: "TokenOne 中转站", baseUrl: "https://token.agentone.work/v1", model: "deepseek-chat" },
  custom: { label: "自定义（OpenAI 兼容）", baseUrl: "", model: "" }
};

function env() {
  const p = String(process.env.LLM_PROVIDER || "tokenone").toLowerCase();
  return { provider: PROVIDERS[p] ? p : "custom", baseUrl: process.env.LLM_BASE_URL || "", apiKey: process.env.LLM_API_KEY || "", model: process.env.LLM_MODEL || "" };
}

function effective() {
  const e = env(), o = store.read("config.json", {}).llm || {};
  const provider = PROVIDERS[o.provider] ? o.provider : e.provider;
  const d = PROVIDERS[provider];
  return {
    provider,
    baseUrl: String(o.baseUrl || e.baseUrl || d.baseUrl || "").replace(/\/+$/, ""),
    apiKey: o.apiKey || e.apiKey || "",
    model: o.model || e.model || d.model || "deepseek-chat",
    source: { key: o.apiKey ? "管理端" : (e.apiKey ? "环境变量" : "未配置") }
  };
}

const mask = k => (k ? "••••" + String(k).slice(-4) : "");
function configured() { const c = effective(); return !!(c.apiKey && c.baseUrl); }

function view() {
  const c = effective(), o = store.read("config.json", {}).llm || {};
  return { provider: c.provider, baseUrl: c.baseUrl, model: c.model, apiKeyMasked: mask(c.apiKey), hasKey: !!c.apiKey, keySource: c.source.key, overridden: !!(o.provider || o.baseUrl || o.apiKey || o.model), providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => [k, { label: v.label, baseUrl: v.baseUrl, model: v.model }])) };
}

/** 管理端覆盖；apiKey 传空串表示保留原值，传 null 表示清除覆盖 */
function update(b) {
  const cfg = store.read("config.json", {}); const o = cfg.llm || {};
  if (b.reset) { delete cfg.llm; store.write("config.json", cfg); return view(); }
  if (b.provider && PROVIDERS[b.provider]) o.provider = b.provider;
  if (typeof b.baseUrl === "string") o.baseUrl = b.baseUrl.trim();
  if (typeof b.model === "string") o.model = b.model.trim();
  if (typeof b.apiKey === "string" && b.apiKey.trim()) o.apiKey = b.apiKey.trim();
  if (b.apiKey === null) delete o.apiKey;
  cfg.llm = o; store.write("config.json", cfg);
  return view();
}

async function chat(messages, { timeout = 60000, maxTokens = 1800, temperature = 0.3, json = true, full = false } = {}) {
  const c = effective();
  if (!c.apiKey || !c.baseUrl) { const e = new Error("未配置模型"); e.code = "NO_LLM"; throw e; }
  const body = { model: c.model, temperature, max_tokens: maxTokens, messages };
  if (json) body.response_format = { type: "json_object" };
  let r = await fetch(c.baseUrl + "/chat/completions", { method: "POST", signal: AbortSignal.timeout(timeout), headers: { "Content-Type": "application/json", Authorization: "Bearer " + c.apiKey }, body: JSON.stringify(body) });
  if (!r.ok && json && (r.status === 400 || r.status === 422)) {           // 部分网关不支持 response_format
    delete body.response_format;
    r = await fetch(c.baseUrl + "/chat/completions", { method: "POST", signal: AbortSignal.timeout(timeout), headers: { "Content-Type": "application/json", Authorization: "Bearer " + c.apiKey }, body: JSON.stringify(body) });
  }
  if (!r.ok) { const e = new Error("模型服务返回 " + r.status); e.code = "LLM_HTTP_" + r.status; throw e; }
  const j = await r.json();
  const text = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "");
  const u = j.usage || {};
  return full ? { text, usage: { prompt: Number(u.prompt_tokens) || 0, completion: Number(u.completion_tokens) || 0, total: Number(u.total_tokens) || ((Number(u.prompt_tokens) || 0) + (Number(u.completion_tokens) || 0)) } } : text;
}
/** 同 chat，但带回本次消耗的 tokens：{ text, usage:{prompt, completion, total} } */
const chatFull = (messages, opts) => chat(messages, Object.assign({}, opts, { full: true }));
function addUsage(acc, u) { if (u) { acc.prompt += u.prompt || 0; acc.completion += u.completion || 0; acc.total += u.total || 0; } return acc; }

function parseJSON(t) {
  const s = String(t || "").replace(/```(?:json)?/gi, "");
  const m = s.match(/\{[\s\S]*\}/); if (!m) return null;
  try { return JSON.parse(m[0]); } catch (e) { return null; }
}

async function chatJSON(messages, opts) { return parseJSON(await chat(messages, opts)); }

async function test() {
  const t0 = Date.now();
  const reply = await chat([{ role: "user", content: "只回复：连接正常" }], { timeout: 20000, maxTokens: 20, json: false });
  return { ok: true, ms: Date.now() - t0, reply: reply.slice(0, 40), model: effective().model };
}

module.exports = { PROVIDERS, effective, configured, view, update, chat, chatFull, addUsage, chatJSON, parseJSON, test, mask, VERSION: "1.0.0" };
