/* 我的智能体（#/wb/me）：医生个人智能体 —— 长期记忆、辅助诊断、AI 外呼 + 公众号提醒、tokens 账本。
   每次分析都走“本机脱敏 → 合规票据 → 调用大模型 → 医生核对”，接入模型后按真实返回计 tokens；
   未接入模型时用规则版示例，不计 tokens。外呼与公众号推送在演示版里是模拟，正式版对接呼叫中心与医院服务号。 */
(function () {
  "use strict";
  const C = window.Chronic;
  const { $, $$, esc, api, ask, toast, modal } = window.Core;
  const I = n => window.Icons.icon(n);
  const W = () => window.WBX;
  let HEALTH = null, BUSY = false, VIEW = { rm: null, dx: null };

  const TAGS = { pref: ["偏好", ""], rule: ["规则", "yellow"], pt: ["患者", "red"], norm: ["规范", "green"], auto: ["智能体学习", "blue"] };
  const fmt = n => (n || 0).toLocaleString("zh-CN");
  const pad = n => String(n).padStart(2, "0");
  const now = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  const hhmm = () => now().slice(11, 16);

  function A() {
    const D = W().data();
    if (!D.agent) {
      const over = D.patients.filter(x => C.status(x).overdue);
      const pid = (over[0] || D.patients[0]).id, pid2 = (over[1] || D.patients[1]).id;
      D.agent = {
        memory: [
          { tag: "pref", text: "外呼时段：工作日下午 3–5 点，老人午休后接听率高", src: "手动" },
          { tag: "rule", text: "E 组患者逾期超过 7 天：先 AI 外呼，未接通再推公众号", src: "手动" },
          { tag: "pt", text: `${pid} 由女儿代接电话，提醒内容请家属转告`, src: "手动" },
          { tag: "pt", text: `${pid2} 吸入装置用法不熟练，复诊时重新演示`, src: "智能体学习" },
          { tag: "norm", text: "慢阻肺急性加重出院后第 7 天必访（科室规定）", src: "手动" },
          { tag: "pref", text: "辅助诊断结论注明 GOLD 2025 / GINA 依据", src: "手动" }
        ],
        log: [], sent: {}
      };
      W().save();
    }
    return D.agent;
  }
  async function health() {
    if (HEALTH) return HEALTH;
    try { HEALTH = await api("api/health"); } catch (e) { HEALTH = { llm: false, model: "" }; }
    return HEALTH;
  }
  const tokens = () => {
    const a = A(), today = C.today();
    const sum = l => l.reduce((n, x) => n + ((x.usage && x.usage.total) || 0), 0);
    return { today: sum(a.log.filter(x => x.t.slice(0, 10) === today)), all: sum(a.log), calls: a.log.length, live: a.log.filter(x => !x.demo).length };
  };

  /** 发给智能体的患者摘要：只有虚构编号和临床数值 */
  function brief(x) {
    const s = C.status(x), a = s.assess || {}, sp = s.spiro || {};
    const hist = (x.spiro || []).slice(-3);
    const trend = hist.length > 1 ? `近 ${hist.length} 次 FEV1%：${hist.map(h => h.fev1pct).join(" → ")}` : "";
    return {
      id: x.id, dx: W().DX[x.dx], sex: x.sex, age: x.age, smoke: x.smoke,
      gold: s.grade, group: s.group, level: s.level, fev1pct: sp.fev1pct, ratio: sp.ratio,
      cat: a.cat, mmrc: a.mmrc, exac: a.mod, hosp: a.hosp, act: a.act,
      next: s.next, overdue: s.overdue, overdueDays: s.overdue ? C.daysBetween(s.next, C.today()) : 0,
      spiroOk: s.spiroOk, assessOk: s.assessOk, trend
    };
  }
  const memList = () => A().memory.map(m => ({ text: m.text }));
  function logCall(task, pid, r) {
    const a = A();
    a.log.unshift({ t: now(), task, pid, model: r.model || "", demo: !!r.demo && !(r.usage && r.usage.total), usage: r.usage || null, ms: r.ms });
    a.log = a.log.slice(0, 200); W().save();
  }

  /* ---------- 页面 ---------- */
  async function render(p) {
    A(); const h = await health();
    const x = W().pById(W().cur().pid), tk = tokens();
    p.innerHTML = `
      <section class="card da-hero">
        <div class="da-me">${doctorSVG()}<div><p class="wb-eyebrow">${I("spark")}医生个人智能体</p><h3>我的智能体</h3>
          <p class="muted small">记住您的习惯与患者特点 · 辅助诊断 · AI 外呼 + 公众号提醒</p>
          <div class="da-chips"><span class="badge ${h.llm ? "green" : "yellow"}">${h.llm ? "已接入模型 · " + esc(h.model) : "未接入模型 · 规则版示例"}</span><span class="badge">记忆 ${A().memory.length} 条</span></div></div></div>
        <dl class="da-kpi">
          <div><dt>今日消耗</dt><dd>${fmt(tk.today)}<small>tokens</small></dd></div>
          <div><dt>累计消耗</dt><dd>${fmt(tk.all)}<small>tokens</small></dd></div>
          <div><dt>调用次数</dt><dd>${tk.calls}<small>次</small></dd></div>
        </dl>
        <ol class="da-flow">${[["lock", "本机脱敏"], ["shield", "合规票据"], ["spark", "调用大模型"], ["check", "医生核对"]].map(([ic, t], i) => `<li data-st="${i}">${I(ic)}<span>${t}</span></li>`).join("")}</ol>
        ${h.llm ? "" : `<p class="da-note">${I("info")}当前未配置大模型 Key，返回的是规则版示例，不消耗 tokens。管理员在后台“模型配置”填入 API Key 后，每次分析都会调用模型并按实际返回计 tokens。</p>`}
      </section>
      <div class="da-grid">
        <section class="card da-dx"><div class="card-h"><h3>${I("ecg")}辅助诊断</h3>
          <div class="wb-acts"><select class="input sm" id="daPt" aria-label="选择患者">${W().data().patients.map(y => `<option value="${y.id}"${x && y.id === x.id ? " selected" : ""}>${y.id} · ${W().DX[y.dx]}</option>`).join("")}</select>
          <button class="btn pri sm" id="daGo">${I("spark")}智能体分析</button></div></div>
          <div class="card-b" id="daOut">${VIEW.dx && x && VIEW.dx.pid === x.id ? dxHTML(VIEW.dx) : dxEmpty(x)}</div></section>
        <section class="card da-mem"><div class="card-h"><h3>${I("book")}记忆库</h3><span class="muted small">每次调用都会带上</span></div>
          <ul class="da-ml" id="daMem">${memHTML()}</ul>
          <form class="da-add" id="daAdd"><select class="input sm" name="tag">${Object.entries(TAGS).filter(([k]) => k !== "auto").map(([k, [t]]) => `<option value="${k}">${t}</option>`).join("")}</select><input class="input sm" name="text" maxlength="80" placeholder="让智能体记住…（不写姓名电话）" aria-label="新记忆"><button class="btn ghost sm">${I("plus")}记住</button></form></section>
      </div>
      <section class="card da-rm"><div class="card-h"><h3>${I("phone")}随访提醒 · AI 外呼 + 公众号</h3>
        <div class="wb-acts"><span class="muted small">逾期与 7 天内到期</span><button class="btn pri sm" id="daRm">${I("send")}一键生成并提醒</button></div></div>
        <div class="da-rm-b"><div class="wb-scroll">${remindTable()}</div><div class="da-phone-wrap" id="daPhone">${phoneHTML()}</div></div></section>
      <section class="card"><div class="card-h"><h3>${I("chart")}tokens 账本</h3><span class="muted small">按模型实际返回记录，规则版示例记 0</span></div>${ledgerHTML()}</section>`;
    wire(p);
  }
  const dxEmpty = x => `<div class="empty">${I("ecg")}<p>${x ? `选中 <b>${x.id}</b>，点“智能体分析”` : "先在右侧选择患者"}</p><p class="small muted">智能体会结合档案、趋势和您的记忆给出参考，结论由医生核对。</p></div>`;
  function memHTML() {
    return A().memory.map((m, i) => `<li><span class="badge ${TAGS[m.tag] ? TAGS[m.tag][1] : ""}">${TAGS[m.tag] ? TAGS[m.tag][0] : "记忆"}</span><p>${esc(m.text)}<small>${esc(m.src || "")}</small></p><button class="iconbtn sm" data-del="${i}" aria-label="删除这条记忆">${I("trash")}</button></li>`).join("") || `<li class="muted small">还没有记忆</li>`;
  }
  function dxHTML(v) {
    const d = v.data, risk = { 高: "red", 中: "yellow", 低: "green" }[d.risk] || "";
    const list = (t, ic, a) => a && a.length ? `<div class="da-sec"><h4>${I(ic)}${t}</h4><ul>${a.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>` : "";
    return `<div class="da-res">
      <div class="da-imp"><span class="badge ${risk}">风险 ${esc(d.risk || "—")}</span><b>${esc(d.impression || "")}</b></div>
      <div class="da-cols">${list("判断依据", "check", d.basis)}${list("需鉴别 / 排除", "alert", d.differential)}${list("建议检查", "flask", d.tests)}${list("管理方向", "pill", d.plan)}</div>
      ${d.followup ? `<p class="da-fu">${I("calendar")}随访建议：${esc(d.followup)}</p>` : ""}
      ${(d.remember || []).length ? `<div class="da-learn"><b>${I("book")}智能体建议记住</b>${d.remember.map((s, i) => `<button class="chip" data-learn="${i}">${I("plus")}${esc(s)}</button>`).join("")}</div>` : ""}
      <div class="da-foot"><span class="muted small">${v.demo ? "规则版示例 · 未消耗 tokens" : `${esc(v.model)} · 消耗 <b>${fmt(v.usage && v.usage.total)}</b> tokens（输入 ${fmt(v.usage && v.usage.prompt)} / 输出 ${fmt(v.usage && v.usage.completion)}）`} · ${(v.ms / 1000).toFixed(1)} 秒</span>
        ${v.adopted ? `<span class="badge green">${I("check")}医生已核对采纳</span>` : `<span><button class="btn ghost sm" data-adopt="0">不采纳</button><button class="btn pri sm" data-adopt="1">${I("check")}核对并采纳</button></span>`}</div></div>`;
  }
  function queue() {
    const t = C.today();
    return W().data().patients.map(x => ({ x, s: C.status(x) })).filter(({ s }) => s.next && (s.overdue || C.daysBetween(t, s.next) <= 7))
      .sort((a, b) => (a.s.next < b.s.next ? -1 : 1)).slice(0, 8);
  }
  function remindTable() {
    const sent = A().sent;
    return W().table(["编号", "分组 / 控制", "随访日", "AI 外呼", "公众号"], queue().map(({ x, s }) => {
      const r = sent[x.id] || {};
      return `<tr class="wb-click${VIEW.rm === x.id ? " on" : ""}" data-rm="${x.id}" tabindex="0"><td><b>${x.id}</b></td><td>${W().groupBadge(s)}</td><td>${s.next}${s.overdue ? " " + W().badge("逾期 " + C.daysBetween(s.next, C.today()) + " 天", "red") : ""}</td>
        <td data-call="${x.id}">${callBadge(r.call)}</td><td data-wx="${x.id}">${r.wx ? W().badge("已推送 " + r.wx, "green") : W().badge("待推送")}</td></tr>`;
    }));
  }
  const callBadge = c => !c ? W().badge("待外呼") : c === "dial" ? `<span class="badge blue da-pulse">${I("phone")}拨号中…</span>` : c === "ok" ? W().badge("已接通 · 同意复诊", "green") : W().badge("未接通 · 转公众号", "yellow");
  function phoneHTML() {
    const pid = VIEW.rm, r = pid && A().sent[pid];
    const w = r && r.data && r.data.wechat, call = r && r.data && r.data.call;
    return `<div class="da-phone" aria-label="患者手机上的公众号消息预览">
        <div class="da-ph-top"><span>${hhmm()}</span><b>医院服务号</b><span>${I("user")}</span></div>
        <div class="da-ph-body">${w ? `<p class="da-ph-time">刚刚</p><div class="da-wx"><h5>${esc(w.title)}</h5><p class="da-wx-f">${esc(w.first)}</p>
          <dl><div><dt>就诊科室</dt><dd>${esc(w.dept)}</dd></div><div><dt>提醒事项</dt><dd>${esc(w.item)}</dd></div><div><dt>时间建议</dt><dd>${esc(w.when)}</dd></div></dl>
          <p class="da-wx-r">${esc(w.remark)}</p><a>查看详情 ${I("right")}</a></div>` : `<div class="empty">${I("send")}<p class="small">点“一键生成并提醒”，或选中一行查看推送给患者的消息</p></div>`}</div>
        <div class="da-ph-bar"></div></div>
      ${call ? `<div class="da-script"><h4>${I("phone")}AI 外呼话术 · ${esc(pid)}<small>${esc(call.time || "")}</small></h4><p>${esc(call.opening)}</p><ol>${(call.points || []).map(s => `<li>${esc(s)}</li>`).join("")}</ol><p>${esc(call.closing)}</p>
        <p class="small muted">${r.demo ? "规则版示例 · 未消耗 tokens" : `${esc(r.model)} · ${fmt(r.usage && r.usage.total)} tokens`} · 演示版为模拟外呼与推送</p></div>` : ""}`;
  }
  function ledgerHTML() {
    const l = A().log.slice(0, 12);
    return W().table(["时间", "任务", "患者", "模型", "输入", "输出", "合计"], l.map(e => `<tr><td>${esc(e.t.slice(5, 16))}</td><td>${esc(e.task)}</td><td><b>${esc(e.pid)}</b></td><td>${e.demo ? '<span class="muted">规则版示例</span>' : esc(e.model)}</td><td class="num">${fmt(e.usage && e.usage.prompt)}</td><td class="num">${fmt(e.usage && e.usage.completion)}</td><td class="num"><b>${fmt(e.usage && e.usage.total)}</b></td></tr>`));
  }

  /* ---------- 交互 ---------- */
  function stage(p, i) { $$(".da-flow li", p).forEach(li => { const k = Number(li.dataset.st); li.className = k < i ? "done" : k === i ? "on" : ""; }); }
  async function call(p, agent, x, task) {
    const b = brief(x);
    const input = `${task}：${b.id}，${b.dx}，${b.sex}，${b.age} 岁。`;
    let r = await ask(agent, { input, fields: { patient: b, memory: memList() }, cat: "wb-" + agent, confirm: true, onStage: s => stage(p, { check: 0, redact: 0, gate: 1, run: 2, done: 3 }[s] ?? 0) });
    if (r.blocked) { toast("内容被合规规则拦截"); return null; }
    logCall(task, x.id, r); return r;
  }
  function wire(p) {
    $("#daPt", p).addEventListener("change", e => { W().select(e.target.value); VIEW.dx = null; render(p); });
    $("#daGo", p).addEventListener("click", async () => {
      if (BUSY) return; const x = W().pById($("#daPt", p).value); if (!x) return;
      BUSY = true; const out = $("#daOut", p); out.innerHTML = `<div class="da-think">${I("spark")}<p>智能体正在结合档案与 ${A().memory.length} 条记忆分析 ${x.id}…</p><i></i></div>`;
      try { const r = await call(p, "med-doctor", x, "辅助诊断"); if (r) { VIEW.dx = { pid: x.id, data: r.data, demo: r.demo && !(r.usage && r.usage.total), model: r.model, usage: r.usage, ms: r.ms }; stage(p, 3); } }
      catch (e) { toast(e.message || "分析失败"); }
      BUSY = false; render(p).then(() => stage(p, VIEW.dx ? 3 : -1));
    });
    $("#daAdd", p).addEventListener("submit", e => {
      e.preventDefault(); const t = e.target.text.value.trim(); if (!t) return;
      if (/1[3-9]\d{9}|\d{17}[\dXx]/.test(t)) { toast("记忆里不要写电话或身份证号"); return; }
      A().memory.unshift({ tag: e.target.tag.value, text: t.slice(0, 80), src: "手动" }); W().save(); render(p);
    });
    $$("[data-del]", p).forEach(b => b.addEventListener("click", () => { A().memory.splice(Number(b.dataset.del), 1); W().save(); render(p); }));
    $$("[data-learn]", p).forEach(b => b.addEventListener("click", () => {
      const s = VIEW.dx.data.remember[Number(b.dataset.learn)]; if (!A().memory.some(m => m.text === s)) A().memory.unshift({ tag: "auto", text: s, src: "智能体学习" });
      VIEW.dx.data.remember.splice(Number(b.dataset.learn), 1); W().save(); toast("已写入记忆，下次分析会用到"); render(p);
    }));
    $$("[data-adopt]", p).forEach(b => b.addEventListener("click", () => { if (b.dataset.adopt === "1") { VIEW.dx.adopted = true; toast("已核对采纳"); } else { VIEW.dx = null; toast("已舍弃本次结果"); } render(p); }));
    $$("tr[data-rm]", p).forEach(tr => tr.addEventListener("click", () => { VIEW.rm = tr.dataset.rm; W().select(VIEW.rm); render(p); }));
    $("#daRm", p).addEventListener("click", () => remindAll(p));
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function remindAll(p) {
    if (BUSY) return; BUSY = true;
    const list = queue().filter(({ x }) => !(A().sent[x.id] && A().sent[x.id].wx)).slice(0, 4);
    if (!list.length) { toast("队列里的患者都已提醒"); BUSY = false; return; }
    for (const { x } of list) {
      VIEW.rm = x.id;
      const row = $(`tr[data-rm="${x.id}"]`, p); if (row) { $$("tr[data-rm]", p).forEach(r => r.classList.toggle("on", r === row)); }
      const cell = $(`[data-call="${x.id}"]`, p); if (cell) cell.innerHTML = `<span class="badge blue da-pulse">${I("spark")}生成话术…</span>`;
      let r; try { r = await call(p, "med-remind", x, "随访提醒"); } catch (e) { toast(e.message || "生成失败"); break; }
      if (!r) continue;
      const rec = A().sent[x.id] = { data: r.data, demo: r.demo && !(r.usage && r.usage.total), model: r.model, usage: r.usage, call: "dial" };
      $("#daPhone", p).innerHTML = phoneHTML();
      if (cell) cell.innerHTML = callBadge("dial");
      await wait(1400);
      const n = Number(x.id.replace(/\D/g, "")); rec.call = n % 3 === 0 ? "miss" : "ok";
      if (cell) cell.innerHTML = callBadge(rec.call);
      await wait(500);
      rec.wx = hhmm();
      const wx = $(`[data-wx="${x.id}"]`, p); if (wx) wx.innerHTML = W().badge("已推送 " + rec.wx, "green");
      $("#daPhone", p).innerHTML = phoneHTML(); $(".da-wx", p) && $(".da-wx", p).classList.add("in");
      W().save(); await wait(600);
    }
    BUSY = false; render(p).then(() => stage(p, 3));
    toast("已完成外呼与公众号提醒（演示版为模拟）");
  }

  function doctorSVG() {
    return `<svg class="da-ava" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="58" fill="var(--brand-soft)"/>
      <path d="M22 118c4-26 18-36 38-36s34 10 38 36" fill="#FFFFFF" stroke="var(--line)" stroke-width="2"/><path d="M52 84l8 14 8-14" fill="none" stroke="var(--brand)" stroke-width="4"/>
      <path d="M40 90c-2 10 0 18 6 22" fill="none" stroke="#2C3A40" stroke-width="3"/><circle cx="47" cy="112" r="4" fill="#2C3A40"/>
      <circle cx="60" cy="54" r="22" fill="#F2C9A5"/><circle cx="52" cy="54" r="2.6" fill="#2C3A40"/><circle cx="68" cy="54" r="2.6" fill="#2C3A40"/><path d="M53 63q7 5 14 0" fill="none" stroke="#9A4D3B" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M36 44q0-22 24-22t24 22q-6-6-24-6t-24 6z" fill="#FFFFFF" stroke="var(--line)" stroke-width="2"/><rect x="55" y="25" width="10" height="10" rx="1.5" fill="#E2483D"/><rect x="58.5" y="26.5" width="3" height="7" fill="#fff"/><rect x="56.5" y="28.5" width="7" height="3" fill="#fff"/></svg>`;
  }

  window.DocAgent = { render };
})();
