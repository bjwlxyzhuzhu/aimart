/* core v1.0.0 · 工作台通用流程界面：三步进度、黄色确认弹窗、红色拦截提示、示例输出标记、统计条 */
(function () {
  "use strict";
  const { esc, ask, modal, hitHTML, stats } = window.Core;
  const I = n => window.Icons.icon(n);
  const STAGES = [["check", "本机检查"], ["redact", "本机脱敏"], ["gate", "合规复核"], ["run", "智能体作答"]];

  function stepsHTML(cur) {
    const idx = STAGES.findIndex(s => s[0] === cur);
    return STAGES.map((s, i) => `<i class="${i < idx || cur === "done" ? "done" : i === idx ? "on" : ""}">${s[1]}</i>`).join("<b>›</b>");
  }

  /**
   * 运行一次智能体并处理所有界面分支。
   * ui: { steps: 元素, verdict: 元素（显示拦截/提醒）, button: 主按钮, busyText, onSent(sent) }
   * 返回 ask() 结果；被拦截或用户取消时返回 null。
   */
  async function run(agentId, payload, ui) {
    ui = ui || {};
    const btn = ui.button, label = btn && btn.innerHTML;
    const set = st => { if (ui.steps) ui.steps.innerHTML = stepsHTML(st); };
    if (ui.verdict) { ui.verdict.innerHTML = ""; ui.verdict.hidden = true; }
    if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${esc(ui.busyText || "处理中…")}`; }
    try {
      let r = await ask(agentId, Object.assign({}, payload, { onStage(st, sent) { set(st); if (sent && ui.onSent && st === "gate") ui.onSent(sent); } }));
      if (r.needConfirm) {
        const ys = r.hits.filter(h => h.level === "yellow" && !h.pii);
        const ok = await modal(`<h3 style="display:flex;gap:8px;align-items:center;color:var(--yellow)">${I("alert")}需要你确认</h3>
          <p>以下内容需要本人确认后才能发送：</p><ul class="hits">${ys.map(h => `<li><mark class="hit yellow">${esc(h.text)}</mark><span class="muted">${esc(h.reason)}</span></li>`).join("")}</ul>
          <p class="small muted" style="margin-top:10px">确认后仍会先在本机脱敏再发送。</p>`, { okText: "我已确认，继续", cancelText: "返回修改" });
        if (!ok) { set(""); return null; }
        r = await ask(agentId, Object.assign({}, payload, { confirm: true, onStage(st, sent) { set(st); if (sent && ui.onSent && st === "gate") ui.onSent(sent); } }));
      }
      if (r.blocked) {
        set("");
        if (ui.verdict) {
          const reds = r.hits.filter(h => h.level === "red");
          ui.verdict.hidden = false;
          ui.verdict.innerHTML = `<div class="verdict red">${I("stop")}<span>已拦截，未发送：${esc(reds.map(h => h.reason).filter((x, i, a) => a.indexOf(x) === i).join("；") || "含不得外发的内容")}</span></div>
            ${reds.length ? `<ul class="hits">${reds.map(h => `<li><mark class="hit red">${esc(h.text)}</mark><span class="muted">${esc(h.reason)}</span></li>`).join("")}</ul>` : ""}`;
        }
        return null;
      }
      set("done");
      return r;
    } catch (e) {
      set("");
      if (ui.verdict) { ui.verdict.hidden = false; ui.verdict.innerHTML = `<div class="notice danger">${I("alert")}<span>${esc(e.status === 429 ? "请求太频繁，请稍后再试" : e.message)}</span></div>`; }
      return null;
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = label; }
    }
  }

  function demoBadge(r) {
    if (!r) return "";
    return r.demo ? `<span class="badge demo" title="${esc(r.note || "")}">${I("info")}示例输出（未接入模型）</span>` : `<span class="badge green">${I("check")}${esc(r.model || "已生成")} · ${(r.ms / 1000).toFixed(1)}s</span>`;
  }

  /** 统计条：items = [{k:'calls', label, icon, fmt?, cls?}] */
  function statsBar(el, agentId, items) {
    const draw = () => {
      const s = stats(agentId);
      el.innerHTML = items.map(it => {
        const v = it.value ? it.value(s) : s[it.k] || 0;
        return `<div class="card stat ${it.cls || ""}"><div class="si">${I(it.icon)}</div><div><b>${esc(it.fmt ? it.fmt(v, s) : v)}</b><span>${esc(it.label)}</span></div></div>`;
      }).join("");
    };
    draw();
    const h = e => { if (e.detail.agentId === agentId) draw(); };
    document.addEventListener("stats", h);
    return () => document.removeEventListener("stats", h);
  }
  const avgSec = s => (s.calls ? (s.ms / s.calls / 1000).toFixed(1) : "0.0");

  /** 极简 Markdown（标题、列表、段落），先转义 */
  function md(t) {
    const out = []; let list = false;
    for (const raw of String(t || "").split("\n")) {
      const l = raw.trimEnd();
      if (/^\s*[-*] /.test(l)) { if (!list) { out.push("<ul class='ul'>"); list = true; } out.push("<li>" + esc(l.replace(/^\s*[-*] /, "")) + "</li>"); continue; }
      if (list) { out.push("</ul>"); list = false; }
      const m = l.match(/^(#{1,3}) (.*)/);
      if (m) out.push(`<h${m[1].length + 1}>${esc(m[2])}</h${m[1].length + 1}>`);
      else if (l.trim()) out.push("<p>" + esc(l) + "</p>");
    }
    if (list) out.push("</ul>");
    return out.join("");
  }

  window.Flow = { run, stepsHTML, demoBadge, statsBar, avgSec, md, STAGES };
})();
