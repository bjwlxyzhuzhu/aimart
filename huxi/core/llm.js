/* core v1.1.0 · 大模型通道（OpenAI 兼容 /chat/completions）
 * 环境变量给默认值，管理端可覆盖并写入 /data/config.json；Key 只在服务端，回显只露后 4 位
 * 挂在 aimart 下时由 setShared() 接入总后台的全局设置：所有平台、所有智能体共用一套通道 */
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

let SHARED = null;            // aimart 提供：{ get() -> {provider,label,baseUrl,apiKey,model} }
function setShared(x) { SHARED = x && typeof x.get === "function" ? x : null; }
const shared = () => !!SHARED;

function effective() {
  if (SHARED) {
    const g = SHARED.get() || {};
    return { provider: g.provider || "custom", label: g.label || "", baseUrl: String(g.baseUrl || "").replace(/\/+$/, ""), apiKey: g.apiKey || "", model: g.model || "deepseek-chat", source: { key: g.apiKey ? "总后台" : "未配置" } };
  }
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
  if (SHARED) return { shared: true, provider: c.provider, providerLabel: c.label || (PROVIDERS[c.provider] || {}).label || c.provider, baseUrl: c.baseUrl, model: c.model, apiKeyMasked: mask(c.apiKey), hasKey: !!c.apiKey, keySource: c.source.key };
  return { shared: false, provider: c.provider, baseUrl: c.baseUrl, model: c.model, apiKeyMasked: mask(c.apiKey), hasKey: !!c.apiKey, keySource: c.source.key, overridden: !!(o.provider || o.baseUrl || o.apiKey || o.model), providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => [k, { label: v.label, baseUrl: v.baseUrl, model: v.model }])) };
}

/** 管理端覆盖；apiKey 传空串表示保留原值，传 null 表示清除覆盖 */
function update(b) {
  if (SHARED) { const e = new Error("模型通道由总后台统一设置，请到 /admin 修改"); e.code = "SHARED_LLM"; throw e; }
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

/** 拉取通道可用模型（OpenAI 兼容 GET /models）；可传入尚未保存的地址和 Key，缺省用当前设置 */
async function listModels(baseUrl, apiKey) {
  const c = effective(); const b = String(baseUrl || c.baseUrl || "").trim().replace(/\/+$/, ""), k = String(apiKey || "").trim() || c.apiKey;
  if (!b || !k) { const e = new Error("请先填写接口地址和 API Key"); e.code = "NO_LLM"; throw e; }
  const r = await fetch(b + "/models", { signal: AbortSignal.timeout(20000), headers: { Authorization: "Bearer " + k } });
  if (!r.ok) { const e = new Error("模型列表返回 " + r.status); e.code = "LLM_HTTP_" + r.status; throw e; }
  const j = await r.json().catch(() => ({}));
  const ids = (Array.isArray(j.data) ? j.data : Array.isArray(j) ? j : []).map(m => String((m && (m.id || m.name)) || m || "")).filter(Boolean);
  return [...new Set(ids)].sort();
}

async function test() {
  const t0 = Date.now();
  const reply = await chat([{ role: "user", content: "只回复：连接正常" }], { timeout: 20000, maxTokens: 20, json: false });
  return { ok: true, ms: Date.now() - t0, reply: reply.slice(0, 40), model: effective().model };
}

module.exports = { PROVIDERS, setShared, shared, listModels, effective, configured, view, update, chat, chatFull, addUsage, chatJSON, parseJSON, test, mask, VERSION: "1.1.0" };
