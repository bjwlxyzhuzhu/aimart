/* core v1.0.0 · 前端公共：请求、三步守门流程（本机判定 → 本机脱敏 → 服务端复判取票 → 调用）、统计条、复制、提示 */
(function () {
  "use strict";
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 隐私模式等 */ } }
  };
  const sstore = {
    get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  async function api(path, opts) {
    opts = opts || {};
    const init = { method: opts.method || (opts.body !== undefined ? "POST" : "GET"), headers: {}, credentials: "same-origin" };
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || opts.body instanceof Blob) init.body = opts.body;
      else { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(opts.body); }
    }
    let r;
    try { r = await fetch(path, init); } catch (e) { const err = new Error("网络不可用"); err.code = "OFFLINE"; err.status = 0; throw err; }
    let j = null; try { j = await r.json(); } catch (e) { /* 非 JSON */ }
    if (!r.ok) { const err = new Error((j && j.error) || ("请求失败 " + r.status)); err.status = r.status; err.code = j && j.code; err.data = j; throw err; }
    return j;
  }

  /* ---------- 规则与脱敏会话（对照表只在内存） ---------- */
  let RULES = null;
  async function rules() {
    if (RULES) return RULES;
    try { RULES = await api("api/rules"); } catch (e) { RULES = window.DEFAULT_RULES || { pii: true, red: [], yellow: [], regex: [] }; }
    return RULES;
  }
  let SESSION = window.Redact.createSession();
  window.addEventListener("pagehide", () => window.Redact.clear(SESSION));
  const map = {
    session: () => SESSION,
    items: () => SESSION.items.slice(),
    clear() { window.Redact.clear(SESSION); SESSION = window.Redact.createSession(); },
    restore: t => window.Redact.restore(t, SESSION)
  };

  function textOf(input, fields) {
    const parts = [String(input || "")];
    const walk = v => { if (v == null) return; if (typeof v === "string") parts.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === "object") Object.values(v).forEach(walk); };
    walk(fields); return parts.join("\n");
  }
  /** 规则里标了 mask 的黄色词条/正则（客户名、单号、图号等），命中后也替换成占位符 */
  function maskRules(s) {
    const r = RULES || {}; let out = s;
    for (const x of r.yellow || []) if (x && x.mask && x.w) out = window.Redact.redactExtra(out, x.w, x.as || "info", SESSION);
    for (const x of r.regex || []) {
      if (!x || !x.mask || x.level === "red") continue;
      let re; try { re = new RegExp(x.re, String(x.flags || "").replace(/g/g, "") + "g"); } catch (e) { continue; }
      const vals = [...new Set(out.match(re) || [])].filter(v => v && !/^\[[^\]]+\]$/.test(v)).sort((a, b) => b.length - a.length);
      for (const v of vals) out = window.Redact.redactExtra(out, v, x.as || "info", SESSION);
    }
    return out;
  }
  function redactDeep(v) {
    if (typeof v === "string") return maskRules(window.Redact.redact(v, SESSION).text);
    if (Array.isArray(v)) return v.map(redactDeep);
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) o[k] = redactDeep(v[k]); return o; }
    return v;
  }

  /** 本机判定（不发任何请求） */
  async function check(input, fields) { return window.Gate.classify(textOf(input, fields), await rules()); }

  /**
   * 调用智能体。返回：
   *  { blocked:true, level:'red', hits }            —— 红色，本机拦截，未发请求
   *  { needConfirm:true, level:'yellow', hits }     —— 黄色（非个人信息），需要本人确认
   *  { ok:true, data, demo, note, ms, chars, sent:{input,fields}, items, level }
   * onStage(stage)：'check' | 'redact' | 'gate' | 'run' | 'done'
   */
  async function ask(agentId, o) {
    o = o || {}; const stage = o.onStage || function () {};
    stage("check");
    const local = await check(o.input, o.fields);
    if (local.level === "red") { bump(agentId, { red: 1 }); return { blocked: true, level: "red", hits: local.hits }; }
    const needs = local.hits.filter(h => h.level === "yellow" && !h.pii);
    if (needs.length && !o.confirm) return { needConfirm: true, level: "yellow", hits: local.hits };
    stage("redact");
    const sent = { input: redactDeep(o.input || ""), fields: redactDeep(o.fields || {}) };
    const items = window.Redact.placeholdersIn(textOf(sent.input, sent.fields)).map(ph => SESSION.items.find(i => i.ph === ph)).filter(Boolean)
      .filter((x, i, a) => a.indexOf(x) === i);
    stage("gate", sent);
    const t0 = performance.now();
    let g;
    try { g = await api("api/gate", { body: { input: sent.input, fields: sent.fields, confirm: true, agent: agentId } }); }
    catch (e) {
      if (e.status === 403) return { blocked: true, level: "red", hits: (e.data && e.data.hits) || [], server: true };
      if (e.code === "OFFLINE" && o.offline) return finish(agentId, o.offline(sent), t0, sent, items, local.level, true);
      throw e;
    }
    stage("run", sent);
    let r;
    try { r = await api("api/run/" + encodeURIComponent(agentId), { body: { ticket: g.ticket, input: sent.input, fields: sent.fields, cat: o.cat } }); }
    catch (e) { if (e.code === "OFFLINE" && o.offline) return finish(agentId, o.offline(sent), t0, sent, items, local.level, true); throw e; }
    return finish(agentId, r, t0, sent, items, g.level);
  }
  function finish(agentId, r, t0, sent, items, level, offline) {
    const ms = Math.round(performance.now() - t0);
    const data = offline ? r : r.data;
    const chars = offline ? JSON.stringify(data).replace(/[{}\[\]",:]/g, "").length : r.chars;
    bump(agentId, { calls: 1, ms, chars, sens: items.length });
    return { ok: true, data, demo: offline ? true : r.demo, note: offline ? "网络不可用，已使用本机示例输出" : r.note, ms, chars, sent, items, level, model: offline ? "" : r.model, usage: offline ? null : (r.usage || null) };
  }

  /* ---------- 本次会话统计（统计条） ---------- */
  function stats(agentId) { return sstore.get("st." + agentId, { calls: 0, ms: 0, chars: 0, sens: 0, red: 0, extra: 0 }); }
  function bump(agentId, d) { const s = stats(agentId); for (const k in d) s[k] = (s[k] || 0) + d[k]; sstore.set("st." + agentId, s); document.dispatchEvent(new CustomEvent("stats", { detail: { agentId, s } })); return s; }

  /* ---------- 界面小件 ---------- */
  function toast(msg, ms) {
    const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.classList.add("out"), ms || 2200); setTimeout(() => t.remove(), (ms || 2200) + 400);
  }
  function modal(html, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const m = document.createElement("div"); m.className = "modal-mask";
      m.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}<div class="modal-act">${opts.cancel === false ? "" : `<button class="btn ghost" data-v="0">${esc(opts.cancelText || "取消")}</button>`}<button class="btn pri" data-v="1">${esc(opts.okText || "确定")}</button></div></div>`;
      document.body.appendChild(m);
      const done = v => { m.remove(); document.removeEventListener("keydown", key); resolve(v); };
      const key = e => { if (e.key === "Escape") done(false); };
      document.addEventListener("keydown", key);
      m.addEventListener("click", e => { if (e.target === m) done(false); const b = e.target.closest("[data-v]"); if (b) done(b.dataset.v === "1" ? (opts.collect ? opts.collect(m) : true) : false); });
      const f = m.querySelector("input,textarea,select,.btn.pri"); if (f) f.focus();
    });
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("已复制"); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast("已复制"); } catch (x) { toast("复制失败，请手动选择"); } ta.remove(); }
  }
  function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

  /** 把带占位符的文字渲染成高亮 HTML（先转义再包裹） */
  function phHTML(text, cls) { return esc(text).replace(/\[[一-龥A-Za-z]{1,4}\d{1,3}\]/g, m => `<mark class="${cls || "ph"}">${m}</mark>`); }
  /** 命中词高亮 */
  function hitHTML(text, hits) {
    const s = String(text || ""); let out = "", pos = 0;
    for (const h of hits || []) { if (h.start == null || h.start < pos) continue; out += esc(s.slice(pos, h.start)) + `<mark class="hit ${h.level}" title="${esc(h.reason || "")}">${esc(s.slice(h.start, h.end))}</mark>`; pos = h.end; }
    return out + esc(s.slice(pos));
  }

  function clock(n) { return n < 10000 ? String(n) : (n / 10000).toFixed(1) + "万"; }

  window.Core = { $, $$, esc, store, sstore, api, rules, check, ask, map, stats, bump, toast, modal, copy, download, phHTML, hitHTML, textOf, clock, VERSION: "1.0.0" };
})();
