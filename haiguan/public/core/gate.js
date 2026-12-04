/* core v1.0.0 · 合规门（浏览器与 Node 共用）
 * 三级判定：red 拦截（不得发送）· yellow 提醒（本人确认后脱敏发送）· green 放行
 * rules = { red:[{w,reason}], yellow:[{w,reason,mask?,as?}], regex:[{re,flags?,level,reason,mask?,as?}], pii: true|false }
 * 黄色规则带 mask:true 时，命中内容在发送前自动替换为占位符（as 为类型，如 customer/order/drawing/device），视同个人信息，无需本人确认 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./redact.js"));
  else root.Gate = factory(root.Redact);
})(typeof self !== "undefined" ? self : this, function (Redact) {
  "use strict";
  const ORDER = { green: 0, yellow: 1, red: 2 };
  const INFO = {
    green: { label: "放行", title: "绿色 · 放行", desc: "内容安全，可正常使用。" },
    yellow: { label: "本人确认", title: "黄色 · 本人确认", desc: "内容存在风险，请确认后脱敏使用。" },
    red: { label: "拦截", title: "红色 · 拦截", desc: "内容包含高风险信息，禁止输入。" }
  };

  function compile(rules) {
    const list = [];
    for (const lv of ["red", "yellow"]) for (const r of (rules && rules[lv]) || []) {
      const w = typeof r === "string" ? r : r.w; if (!w) continue;
      list.push({ level: lv, kind: "word", w: String(w), reason: (r && r.reason) || "", mask: lv === "yellow" && !!(r && r.mask) });
    }
    for (const r of (rules && rules.regex) || []) {
      try { list.push({ level: r.level === "red" ? "red" : "yellow", kind: "re", re: new RegExp(r.re, (r.flags || "") + (String(r.flags || "").includes("g") ? "" : "g")), reason: r.reason || "", src: r.re, mask: r.level !== "red" && !!r.mask }); } catch (e) { /* 坏规则忽略 */ }
    }
    return list;
  }

  function hit(r, text, start) { const h = { text, start, end: start + text.length, level: r.level, reason: r.reason }; if (r.mask) { h.pii = true; h.mask = true; h.reason = (r.reason || "内部信息") + "，发送前会被脱敏"; } return h; }

  /** 判定；返回 { level, hits:[{text,start,end,level,reason}] }，hits 已按位置排序、去重叠 */
  function classify(text, rules, opts) {
    const s = String(text || ""); const hits = [];
    for (const r of compile(rules)) {
      if (r.kind === "word") {
        let i = s.indexOf(r.w);
        while (i >= 0) { hits.push(hit(r, r.w, i)); i = s.indexOf(r.w, i + r.w.length); }
      } else {
        r.re.lastIndex = 0; let m, guard = 0;
        while ((m = r.re.exec(s)) && guard++ < 500) { if (!m[0]) { r.re.lastIndex++; continue; } hits.push(hit(r, m[0], m.index)); }
      }
    }
    if ((!rules || rules.pii !== false) && Redact && !(opts && opts.noPii)) {
      for (const d of Redact.detect(s)) hits.push({ text: d.value, start: d.start, end: d.end, level: "yellow", pii: true, reason: (d.label || "个人信息") + "，发送前会被脱敏" });
    }
    hits.sort((a, b) => a.start - b.start || ORDER[b.level] - ORDER[a.level] || (b.end - b.start) - (a.end - a.start));
    const keep = [];
    for (const h of hits) { const l = keep[keep.length - 1]; if (l && h.start < l.end) { if (ORDER[h.level] > ORDER[l.level]) keep[keep.length - 1] = h; continue; } keep.push(h); }
    let level = "green"; for (const h of keep) if (ORDER[h.level] > ORDER[level]) level = h.level;
    return { level, hits: keep };
  }

  function stricter(a, b) { return ORDER[a] >= ORDER[b] ? a : b; }

  return { classify, stricter, INFO, ORDER, VERSION: "1.0.0" };
});
