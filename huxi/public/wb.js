/* 气道慢病全程管理工作台（#/wb/...）：驾驶舱、专病库、随访台账、肺康复、肺功能质控、戒烟门诊、睡眠初筛、科研统计、创建台账
   演示版数据全部虚构，只存在本机浏览器（localStorage），不上传服务器。 */
(function () {
  "use strict";
  const C = window.Chronic;
  const { $, $$, esc, store, toast, modal, copy, download } = window.Core;
  const I = n => window.Icons.icon(n);
  const KEY = "huxi.wb.v1";
  const pct = x => (isFinite(x) ? Math.round(x * 100) + "%" : "—");
  const DX = { copd: "慢阻肺", asthma: "哮喘" };
  let D = null, CUR = { sub: "", pane: null, q: null, pid: null, month: null, day: null, rec: "spiro", trend: "fev" };
  const { sstore } = window.Core;

  function load() { D = store.get(KEY, null); if (!D || D.v !== 3 || !Array.isArray(D.patients)) { D = C.demo(); save(); } return D; }
  function save() { store.set(KEY, D); }
  const pById = id => D.patients.find(p => p.id === id);
  const refresh = () => { VIEWS[CUR.sub](CUR.pane, CUR.q); rail(); navBadges(); const h = $("#wbHello"); if (h) h.innerHTML = headline(); };

  const TABS = [["", "驾驶舱", "chart"], ["db", "专病库", "users"], ["fu", "随访台账", "calendar"], ["rehab", "肺康复", "walk"], ["pf", "肺功能质控", "wind"], ["smoke", "戒烟门诊", "smoke"], ["sleep", "睡眠初筛", "moon"], ["sci", "科研统计", "flask"], ["ledger", "创建台账", "trophy"], ["me", "我的智能体", "spark"]];

  /** 默认选中：第一个逾期的，否则第一个 */
  function defaultPid() { const o = D.patients.find(x => C.status(x).overdue); return (o || D.patients[0] || {}).id || null; }
  function select(pid, toRecord) {
    if (!pById(pid)) return;
    CUR.pid = pid; sstore.set("huxi.wb.pid", pid);
    if (toRecord && CUR.sub !== "db") { location.hash = "#/wb/db"; return; }
    if (CUR.sub === "db") VIEWS.db(CUR.pane, CUR.q);
    rail();
    if (toRecord) { const s = $("#ptSec"); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  const hello = () => { const h = new Date().getHours(); return h < 11 ? "早上好" : h < 13 ? "中午好" : h < 18 ? "下午好" : "晚上好"; };
  const WEEK = "日一二三四五六";
  const dateText = () => { const d = new Date(); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 星期${WEEK[d.getDay()]}`; };
  const dueOn = day => D.patients.filter(x => (x.fus || []).some(f => !f.done && !f.missed && f.due === day));

  function headline() {
    const today = C.today(), todayN = dueOn(today).length, weekN = D.patients.filter(x => (x.fus || []).some(f => !f.done && !f.missed && f.due >= today && C.daysBetween(today, f.due) <= 7)).length, over = D.patients.filter(x => C.status(x).overdue).length;
    return `${hello()}，${todayN ? `今天待随访 ${todayN} 人` : `今天没有到期随访，7 天内 ${weekN} 人`}${over ? `，逾期 <a href="#/wb/fu">${over} 人</a>` : ""}`;
  }
  function render(app, path, q) {
    load();
    const sub = path.split("/")[2] || "";
    CUR.sub = VIEWS[sub] ? sub : ""; CUR.q = q;
    if (!CUR.pid || !pById(CUR.pid)) CUR.pid = pById(sstore.get("huxi.wb.pid", "")) ? sstore.get("huxi.wb.pid", "") : defaultPid();
    app.innerHTML = `<div class="wb wb-shell">
      <aside class="wb-side" aria-label="工作台导航">
        <a class="wb-brand" href="#/wb"><span class="si">${I("lungs")}</span><span><b>气道慢病</b><small>全程管理工作台</small></span></a>
        <nav class="wb-nav">${TABS.map(([id, n, ic]) => `<a href="#/wb${id ? "/" + id : ""}" data-tab="${id}" aria-current="${id === CUR.sub ? "page" : "false"}">${I(ic)}<span>${n}</span><em></em></a>`).join("")}</nav>
        <div class="wb-demo"><p><b>${I("shield")}演示版</b></p><p>患者均为虚构编号，数据只存在本机浏览器，不上传。正式版部署在院内网，数据不出院；HIS 只读导入或经厂家接口对接。</p><button class="btn ghost sm" id="wbReset">${I("refresh")}重置演示数据</button></div>
      </aside>
      <section class="wb-main">
        <header class="wb-head"><div><p class="wb-eyebrow">${I("lungs")}对标国家临床重点专科 · 筛—评—诊—治—康—管</p>
          <h2 id="wbHello">${headline()}</h2><p class="muted small">${dateText()}</p></div>
          <form class="wb-search" id="wbFind" role="search"><span aria-hidden="true">${I("search")}</span><input class="input" name="k" placeholder="输入患者编号，如 QD-012" aria-label="按编号查找患者" autocomplete="off"></form></header>
        <div id="wbPane"></div>
      </section>
      <aside class="wb-rail" id="wbRail" aria-label="当前患者与随访日历"></aside>
    </div>`;
    $("#wbReset").addEventListener("click", async () => {
      if (!(await modal(`<h3>重置演示数据？</h3><p class="muted">您在本机录入的演示记录会被清空，恢复成初始的虚构数据。</p>`, { okText: "重置" }))) return;
      D = C.demo(); save(); CUR.pid = defaultPid(); toast("已恢复初始演示数据"); refresh();
    });
    $("#wbFind").addEventListener("submit", e => {
      e.preventDefault(); let k = e.target.k.value.trim().toUpperCase(); if (/^\d+$/.test(k)) k = "QD-" + k.padStart(3, "0");
      if (pById(k)) { e.target.k.value = ""; select(k, true); } else toast("没有找到 " + (k || "该编号"));
    });
    CUR.pane = $("#wbPane");
    VIEWS[CUR.sub](CUR.pane, q);
    rail(); navBadges();
    const cur = $(".wb-nav a[aria-current='page']"); if (cur && matchMedia("(max-width: 767px)").matches) cur.scrollIntoView({ block: "nearest", inline: "center" });
  }
  function navBadges() {
    const over = D.patients.filter(x => C.status(x).overdue).length, gaps = D.patients.filter(x => !C.status(x).standard).length;
    const set = (id, t, tone) => { const e = $(`.wb-nav [data-tab="${id}"] em`); if (e) { e.textContent = t || ""; e.className = t ? tone : ""; } };
    set("fu", over || "", "red"); set("db", gaps || "", "yellow"); set("rehab", rehabWindow().length + "/10", "");
  }

  /* ---------- 右侧栏：当前患者、随访日历、今日待办 ---------- */
  function rail() {
    const el = $("#wbRail"); if (!el) return;
    const x = pById(CUR.pid), t = C.today();
    if (!CUR.month) CUR.month = t.slice(0, 7);
    if (!CUR.day) CUR.day = t;
    el.innerHTML = (x ? profile(x) : "") + calendar() + todo();
    const on = (sel, f) => $$(sel, el).forEach(b => b.addEventListener("click", f));
    on("[data-rail-assess]", () => patientModal(CUR.pid));
    on("[data-rail-fu]", () => recordFollowup(CUR.pid));
    on("[data-rail-open]", () => select(CUR.pid, true));
    on("[data-mon]", e => { CUR.month = C.addMonths(CUR.month + "-01", Number(e.currentTarget.dataset.mon)).slice(0, 7); rail(); });
    on("[data-day]", e => { CUR.day = e.currentTarget.dataset.day; rail(); });
    on("[data-pick]", e => select(e.currentTarget.dataset.pick));
  }
  function profile(x) {
    const s = C.status(x), a = s.assess || {}, sp = s.spiro || {};
    const kv = x.dx === "copd"
      ? [["FEV1 % 预计值", sp.fev1pct ?? "—"], ["FEV1/FVC", sp.ratio ?? "—"], ["CAT", a.cat ?? "—"], ["mMRC", a.mmrc ?? "—"]]
      : [["FEV1 % 预计值", sp.fev1pct ?? "—"], ["FEV1/FVC", sp.ratio ?? "—"], ["ACT", a.act ?? "—"], ["控制", s.level || "—"]];
    return `<section class="card wb-prof"><div class="wb-prof-h"><span class="wb-ava ${x.dx}">${I("lungs")}</span><div><b>${x.id}</b><span>${DX[x.dx]} · ${x.sex} · ${x.age} 岁</span></div>${groupBadge(s)}</div>
      <dl class="wb-prof-kv">${kv.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <ul class="wb-prof-l"><li><span>吸烟</span>${esc(x.smoke)}</li><li><span>来源</span>${esc(x.source)}</li><li><span>建档</span>${x.start}</li>
        <li><span>下次随访</span>${s.next ? s.next + (s.overdue ? " " + badge("逾期 " + C.daysBetween(s.next, C.today()) + " 天", "red") : "") : badge("无计划", "red")}</li>
        ${x.dx === "copd" && s.grade ? `<li><span>肺功能分级</span>GOLD ${s.grade}</li>` : ""}</ul>
      ${s.standard ? `<p class="wb-ok">${I("check")}已达规范管理</p>` : `<p class="wb-gap">${I("alert")}${esc(s.gaps.join("；"))}</p>`}
      <div class="wb-prof-b"><button class="btn pri sm" data-rail-fu>${I("phone")}记录随访</button><button class="btn ghost sm" data-rail-assess>${I("pen")}录入评估</button></div>
      ${CUR.sub === "db" ? "" : `<button class="linkbtn small wb-prof-more" data-rail-open>查看完整档案与趋势 ${I("right")}</button>`}</section>`;
  }
  function calendar() {
    const [y, m] = CUR.month.split("-").map(Number), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7, t = C.today(), cells = [];
    for (let i = 0; i < lead; i++) cells.push("<i></i>");
    for (let d = 1; d <= days; d++) {
      const day = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, n = dueOn(day).length;
      cells.push(`<button data-day="${day}" class="${day === t ? "today" : ""}${day === CUR.day ? " on" : ""}${n ? (day < t ? " late" : " has") : ""}" aria-label="${m} 月 ${d} 日${n ? "，" + n + " 人待随访" : ""}">${d}${n ? `<small>${n}</small>` : ""}</button>`);
    }
    const list = dueOn(CUR.day);
    return `<section class="card wb-cal"><div class="wb-cal-h"><b>随访日历</b><span>${y} 年 ${m} 月</span><button class="iconbtn" data-mon="-1" aria-label="上个月">${I("left")}</button><button class="iconbtn" data-mon="1" aria-label="下个月">${I("right")}</button></div>
      <div class="wb-cal-g">${"一二三四五六日".split("").map(w => `<em>${w}</em>`).join("")}${cells.join("")}</div>
      <div class="wb-cal-l"><p class="small muted">${CUR.day.slice(5).replace("-", " 月 ")} 日 · ${list.length ? list.length + " 人待随访" : "没有待随访"}</p>
        ${list.map(x => `<button class="wb-pick${x.id === CUR.pid ? " on" : ""}" data-pick="${x.id}"><b>${x.id}</b><span>${DX[x.dx]}</span>${groupBadge(C.status(x))}</button>`).join("")}</div></section>`;
  }
  function todo() {
    const t = C.today(), over = D.patients.filter(x => C.status(x).overdue).length;
    const reDue = D.rehab.filter(r => !r.re && C.daysBetween(r.start, t) >= 21).length;
    const ef = D.qc.filter(q => C.daysBetween(q.date, t) <= 7 && "EF".includes(C.qcGrade(q.acc, q.diff))).length;
    const sm = D.smoke.reduce((n, x) => n + x.fus.filter(f => !f.done && f.due <= t).length, 0);
    const items = [["alert", "逾期随访", over, "fu", "red"], ["walk", "肺康复待复评", reDue, "rehab", "yellow"], ["wind", "近 7 天 E/F 级肺功能", ef, "pf", "yellow"], ["smoke", "戒烟随访待记录", sm, "smoke", "yellow"]];
    return `<section class="card wb-todo"><div class="wb-cal-h"><b>今日待办</b></div><ul>${items.map(([ic, n, k, href, tone]) => `<li><a href="#/wb/${href}"><span class="si">${I(ic)}</span><span>${n}</span>${badge(k, k ? tone : "green")}</a></li>`).join("")}</ul></section>`;
  }

  /* ---------- 公共小件 ---------- */
  const stat = (ic, val, label, tone) => `<div class="card stat ${tone || ""}"><div class="si">${I(ic)}</div><div><b>${val}</b><span>${label}</span></div></div>`;
  const badge = (t, tone) => `<span class="badge ${tone || ""}">${esc(t)}</span>`;
  const groupBadge = s => s.group ? badge(s.group + " 组", s.group === "E" ? "red" : s.group === "B" ? "yellow" : "green") : s.level ? badge(s.level, s.level === "未控制" ? "red" : s.level === "部分控制" ? "yellow" : "green") : badge("未评估");
  const progress = (k, n) => `<div class="wb-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${k}"><i style="width:${Math.min(100, k / n * 100)}%"></i></div>`;
  const table = (head, rows, cls) => `<div class="tbl-wrap"><table class="tbl ${cls || ""}"><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.join("") : `<tr><td colspan="${head.length}" class="muted">暂无记录</td></tr>`}</tbody></table></div>`;
  const opt = (v, cur) => `<option${String(v) === String(cur) ? " selected" : ""}>${esc(v)}</option>`;
  const num = (m, name) => { const v = m.querySelector(`[name="${name}"]`); return v && v.value !== "" ? Number(v.value) : null; };
  const val = (m, name) => { const v = m.querySelector(`[name="${name}"]`); return v ? v.value.trim() : ""; };
  const field = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`;
  const inp = (name, attrs) => `<input class="input" name="${name}" ${attrs || ""}>`;
  const sel = (name, list, cur) => `<select class="input" name="${name}">${list.map(v => opt(v, cur)).join("")}</select>`;
  const NOPII = `<p class="small muted">${I("lock")} 只填编号和临床数值，不要写姓名、电话、身份证号、住院号。</p>`;
  const rehabWindow = () => D.rehab.filter(r => C.daysBetween(r.start, C.today()) <= 28);

  /* ---------- 驾驶舱 ---------- */
  /* ---------- 图表 ---------- */
  function gauge(v, target) {
    const pt = (f, r) => { const a = Math.PI * Math.min(1, Math.max(0, f)); return [100 - r * Math.cos(a), 100 - r * Math.sin(a)]; };
    const [x, y] = pt(v, 80), [t1x, t1y] = pt(target, 68), [t2x, t2y] = pt(target, 92);
    return `<svg viewBox="0 0 200 112" class="wb-gauge" role="img" aria-label="规范管理率 ${pct(v)}，目标 ${pct(target)}">
      <path d="M20 100 A80 80 0 0 1 180 100" class="tr"/>${v > 0 ? `<path d="M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" class="fg"/>` : ""}
      <line x1="${t1x.toFixed(1)}" y1="${t1y.toFixed(1)}" x2="${t2x.toFixed(1)}" y2="${t2y.toFixed(1)}" class="tg"/>
      <text x="100" y="86" class="big">${pct(v)}</text><text x="100" y="106" class="lab">规范管理率</text></svg>`;
  }
  const lastMonths = n => { const m0 = C.today().slice(0, 7) + "-01", out = []; for (let i = n - 1; i >= 0; i--) out.push(C.addMonths(m0, -i).slice(0, 7)); return out; };
  function series(kind) {
    const t = C.today();
    return lastMonths(6).map(m => {
      if (kind === "rate") {
        let due = 0, ok = 0;
        for (const p of D.patients) for (const f of p.fus) if (f.due.slice(0, 7) === m && f.due <= t) { due++; if (f.done && Math.abs(C.daysBetween(f.due, f.done)) <= 14) ok++; }
        return { m, v: due ? ok / due : null, label: due ? pct(ok / due) : "—", tip: due ? `应随访 ${due} 人次，按期完成 ${ok}` : "本月暂无到期随访" };
      }
      const n = kind === "done" ? D.patients.reduce((s, p) => s + p.fus.filter(f => f.done && f.done.slice(0, 7) === m).length, 0) : D.patients.filter(p => p.start.slice(0, 7) === m).length;
      return { m, v: n, label: String(n), tip: (kind === "done" ? "完成随访 " : "新建档 ") + n + (kind === "done" ? " 人次" : " 人") };
    });
  }
  function bars(data, isRate) {
    const max = isRate ? 1 : Math.max(1, ...data.map(d => d.v || 0));
    return `<div class="wb-bars" role="img" aria-label="${data.map(d => Number(d.m.slice(5)) + "月 " + d.label).join("，")}">${data.map((d, i) => `<div class="${i === data.length - 1 ? "cur" : ""}" title="${esc(d.tip)}"><i style="height:${d.v == null ? 0 : Math.max(3, d.v / max * 100)}%"><span class="v">${d.label}</span></i><span class="m">${Number(d.m.slice(5))} 月${i === data.length - 1 ? "<small>至今</small>" : ""}</span></div>`).join("")}</div>`;
  }
  /** 单个患者的趋势折线：pts [{d, v}]，o {min, max, lines:[[值, 说明]], unit} */
  function lineChart(pts, o) {
    const W = 600, H = 220, L = 40, R = 70, T = 22, B = 30;
    if (!pts.length) return `<div class="empty">${I("chart")}<p>还没有记录</p></div>`;
    const X = i => (pts.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (pts.length - 1));
    const Y = v => T + (H - T - B) * (1 - (Math.min(o.max, Math.max(o.min, v)) - o.min) / (o.max - o.min));
    const ticks = o.ticks || [o.min, (o.min + o.max) / 2, o.max];
    const d = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1)).join(" ");
    const area = d + ` L${X(pts.length - 1).toFixed(1)} ${H - B} L${X(0).toFixed(1)} ${H - B} Z`;
    return `<svg viewBox="0 0 ${W} ${H}" class="wb-line" role="img" aria-label="${esc(o.name)}：${pts.map(p => p.d + " " + p.v + (o.unit || "")).join("，")}">
      ${ticks.map(t => `<g class="tk"><line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L - 8}" y="${Y(t) + 4}">${t}</text></g>`).join("")}
      ${(o.lines || []).map(([v, lab]) => `<g class="gd"><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${W - R + 6}" y="${Y(v) + 4}">${esc(lab)}</text></g>`).join("")}
      ${pts.length > 1 ? `<path d="${area}" class="ar"/><path d="${d}" class="ln"/>` : ""}
      ${pts.map((p, i) => `<g class="pt${i === pts.length - 1 ? " last" : ""}"><circle cx="${X(i)}" cy="${Y(p.v)}" r="${i === pts.length - 1 ? 6 : 4}"/><text x="${X(i)}" y="${Y(p.v) - 12}">${p.v}</text><text class="dt" x="${X(i)}" y="${H - 8}">${p.d.slice(2, 7)}</text></g>`).join("")}</svg>`;
  }
  const seg = (name, list, cur) => `<div class="wb-seg" role="tablist" aria-label="${name}">${list.map(([k, t]) => `<button role="tab" data-seg="${name}" data-k="${k}" aria-selected="${k === cur}">${t}</button>`).join("")}</div>`;

  /* ---------- 驾驶舱 ---------- */
  function cockpit(p) {
    const m = C.metrics(D.patients), qc = C.qcSummary(D.qc), rw = rehabWindow();
    const sts = D.patients.map(x => C.status(x));
    const g = k => sts.filter(s => s.group === k).length;
    const in30 = sts.filter(s => s.next && C.daysBetween(C.today(), s.next) >= 0 && C.daysBetween(C.today(), s.next) <= 30).length;
    const re = D.rehab.filter(r => r.re), d6 = C.mean(re.map(r => r.re.d6 - r.base.d6));
    const sm = smokeStats(), sl = sleepStats();
    const ev = C.INDICATORS.map(ind => { const l = D.evidence.filter(e => e.ind === ind.id); return { ind, have: l.filter(e => e.status === "已有").length, doing: l.filter(e => e.status === "进行中").length, todo: l.filter(e => e.status === "待补").length }; });
    const chain = [["筛", "睡眠初筛 " + D.sleep.screens.length + " 人 · 义诊建档 " + D.patients.filter(x => x.source === "慢阻肺日义诊").length + " 人", "sleep"],
      ["评", sts.filter(s => s.assessOk).length + " 人 6 个月内完成症状评估", "db"],
      ["诊", sts.filter(s => s.spiroOk).length + " 人 12 个月内有肺功能", "pf"],
      ["治", "慢阻肺 A/B/E：" + g("A") + " / " + g("B") + " / " + g("E"), "db"],
      ["康", "肺康复入组 " + D.rehab.length + " 人，复评 " + re.length + " 人", "rehab"],
      ["管", "30 天内待随访 " + in30 + " 人，逾期 " + m.overdue + " 人", "fu"]];
    const ana = CUR.ana || "rate", ANA = [["rate", "随访完成率"], ["done", "随访人次"], ["new", "新建档"]];
    const task = CUR.task || "over";
    const T = {
      over: D.patients.filter(x => C.status(x).overdue),
      gap: D.patients.filter(x => !C.status(x).standard),
      re: D.rehab.filter(r => !r.re && C.daysBetween(r.start, C.today()) >= 21),
      qc: D.qc.filter(q => C.daysBetween(q.date, C.today()) <= 30 && "DEF".includes(C.qcGrade(q.acc, q.diff)))
    };
    const TASKS = [["over", "逾期随访 " + T.over.length], ["gap", "未规范管理 " + T.gap.length], ["re", "康复待复评 " + T.re.length], ["qc", "质控 D–F " + T.qc.length]];
    const prow = x => { const s = C.status(x); return `<tr class="wb-click${x.id === CUR.pid ? " on" : ""}" data-pid="${x.id}" tabindex="0"><td><b>${x.id}</b></td><td>${DX[x.dx]} · ${x.sex} · ${x.age}</td><td>${groupBadge(s)}</td><td>${s.next ? s.next + (s.overdue ? " " + badge("逾期 " + C.daysBetween(s.next, C.today()) + " 天", "red") : "") : badge("无计划", "red")}</td><td class="small">${s.standard ? badge("规范", "green") : `<span style="color:var(--red)">${esc(s.gaps.join("；"))}</span>`}</td></tr>`; };
    const taskTable = task === "qc"
      ? table(["日期", "检查", "可接受次数", "最佳两次差（mL）", "分级", "问题"], T.qc.map(q => { const gr = C.qcGrade(q.acc, q.diff); return `<tr><td>${q.date}</td><td>${q.type}</td><td class="num">${q.acc}</td><td class="num">${q.acc >= 2 ? q.diff : "—"}</td><td>${badge(gr, "red")}</td><td class="small">${esc((q.issues || []).join("、") || "—")}</td></tr>`; }))
      : task === "re"
        ? table(["编号", "入组日期", "已入组", "基线 6MWD", "训练次数"], T.re.map(r => `<tr class="wb-click${r.pid === CUR.pid ? " on" : ""}" data-pid="${r.pid}" tabindex="0"><td><b>${r.pid}</b></td><td>${r.start}</td><td>${C.daysBetween(r.start, C.today())} 天</td><td>${r.base.d6} m</td><td>${r.sessions.length} 次</td></tr>`))
        : table(["编号", "病种 / 性别 / 年龄", "分组 / 控制", "下次随访", "规范管理"], T[task].map(prow));
    p.innerHTML = `
      <div class="wb-row2">
        <section class="card wb-perf"><div class="card-h"><h3>${I("check")}整体管理表现</h3><a class="linkbtn small" href="#/wb/db?f=${encodeURIComponent("未规范")}">查看未规范 ${I("right")}</a></div>
          <div class="card-b">${gauge(m.standardRate, .8)}<p class="wb-perf-t">${m.n} 人中 <b>${m.standard}</b> 人达规范管理，目标 80%</p>
          <dl class="wb-perf-k"><div><dt>随访完成率</dt><dd>${pct(m.followRate)}</dd><small>近 90 天</small></div><div><dt>逾期未随访</dt><dd class="${m.overdue ? "red" : ""}">${m.overdue}</dd><small>人</small></div><div><dt>肺康复入组</dt><dd>${rw.length}<small>/10</small></dd><small>近 4 周</small></div></dl></div></section>
        <section class="card wb-ana"><div class="card-h"><h3>${I("chart")}趋势分析</h3>${seg("ana", ANA, ana)}</div><div class="card-b">${bars(series(ana), ana === "rate")}
          <p class="small muted">${ana === "rate" ? "每月到期随访中按期（±14 天）完成的比例；考核口径“随访完成率”。" : ana === "done" ? "每月实际完成的随访人次。" : "每月新建专病档案人数。"}</p></div></section>
      </div>
      <section class="card wb-tasks"><div class="card-h"><h3>${I("clipboard")}待处理</h3>${seg("task", TASKS, task)}</div>${taskTable}</section>
      <section class="card"><div class="card-h"><h3>${I("layers")}全程管理链</h3><span class="muted small">点击进入对应栏目</span></div>
        <div class="wb-chain">${chain.map(([k, t, href]) => `<a href="#/wb/${href}"><b>${k}</b><span>${esc(t)}</span></a>`).join("")}</div></section>
      <h3 class="wb-sec">五个方向</h3>
      <div class="wb-dirs">
        ${dir("气道慢病", "users", "db", [["在管", m.n + " 人"], ["规范管理率", pct(m.standardRate)], ["随访完成率", pct(m.followRate)]], m.standardRate >= .8 ? ["较实", "green"] : ["专病库建设中", "yellow"])}
        ${dir("睡眠疾病", "moon", "sleep", [["PSG", sl.psg + " 例"], ["便携过筛", sl.hst + " 例"], ["压力滴定", sl.titr + " 例"]], ["较实", "green"])}
        ${dir("烟草依赖", "smoke", "smoke", [["建档", sm.n + " 人"], ["3 个月随访完成", pct(sm.m3Rate)], ["自报持续戒断", pct(sm.abstRate)]], ["向院外延伸", "yellow"])}
        ${dir("肺功能", "wind", "pf", [["近 30 天检查", qc.n + " 例"], ["A+B 级率", pct(qc.abRate)], ["A–C 可用率", pct(qc.usableRate)]], ["质控常态化", "green"])}
        ${dir("肺康复", "walk", "rehab", [["近 4 周入组", rw.length + " / 10"], ["已复评", re.length + " 人"], ["6MWD 平均变化", isFinite(d6) ? (d6 >= 0 ? "+" : "") + d6.toFixed(0) + " m" : "—"]], ["起步", "yellow"])}
      </div>
      <section class="card"><div class="card-h"><h3>${I("trophy")}对照国家临床重点专科六项一级指标</h3><a class="btn ghost sm" href="#/wb/ledger">打开创建台账 ${I("right")}</a></div>
        ${table(["一级指标", "看什么", "已有", "进行中", "待补"], ev.map(e => `<tr><td><b>${esc(e.ind.name)}</b></td><td class="muted">${esc(e.ind.hint)}</td><td>${badge(e.have, "green")}</td><td>${badge(e.doing, e.doing ? "yellow" : "")}</td><td>${badge(e.todo, e.todo ? "red" : "")}</td></tr>`))}</section>`;
    $$("[data-seg]", p).forEach(b => b.addEventListener("click", () => { CUR[b.dataset.seg] = b.dataset.k; cockpit(p); }));
    wireRows(p);
  }
  /** 表格行点一下选中患者（右侧栏同步），回车同样 */
  function wireRows(p) {
    $$("tr[data-pid]", p).forEach(tr => { const go = () => { CUR.pid = tr.dataset.pid; sstore.set("huxi.wb.pid", CUR.pid); $$("tr[data-pid]", p).forEach(r => r.classList.toggle("on", r === tr)); rail(); if (matchMedia("(max-width: 1279px)").matches) { const r = $("#wbRail"); if (r) r.scrollIntoView({ behavior: "smooth", block: "start" }); } }; tr.addEventListener("click", go); tr.addEventListener("keydown", e => { if (e.key === "Enter") go(); }); });
  }
  const dir = (name, ic, href, kv, tag) => `<a class="card wb-dir" href="#/wb/${href}"><div class="wb-dir-h"><span class="si">${I(ic)}</span><b>${name}</b>${badge(tag[0], tag[1])}</div><dl>${kv.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl></a>`;

  /* ---------- 专病库 ---------- */
  function db(p, q) {
    const f = (q && q.get("f")) || "全部";
    const FILTERS = ["全部", "慢阻肺", "哮喘", "未规范", "逾期"];
    const list = D.patients.map(x => ({ x, s: C.status(x) })).filter(({ x, s }) => f === "全部" || (f === "慢阻肺" && x.dx === "copd") || (f === "哮喘" && x.dx === "asthma") || (f === "未规范" && !s.standard) || (f === "逾期" && s.overdue));
    const x = pById(CUR.pid);
    p.innerHTML = `${x ? patientSec(x) : ""}
      <section class="card wb-list"><div class="card-h"><h3>${I("users")}患者列表 ${badge(list.length)}</h3><div class="wb-acts"><div class="chips" role="group" aria-label="筛选">${FILTERS.map(k => `<a class="chip wb-mini" href="#/wb/db?f=${encodeURIComponent(k)}" aria-pressed="${k === f}">${k}</a>`).join("")}</div><button class="btn pri sm" id="dbNew">${I("plus")}新建档案</button></div></div>
        <div class="wb-scroll">${table(["编号", "病种", "性别 / 年龄", "肺功能（FEV1% · FEV1/FVC）", "症状评估", "分组 / 控制", "下次随访", "规范管理"], list.map(({ x: y, s }) => `<tr class="wb-click${y.id === CUR.pid ? " on" : ""}" data-pid="${y.id}" tabindex="0">
          <td><b>${y.id}</b></td><td>${DX[y.dx]}</td><td>${y.sex} · ${y.age}</td>
          <td>${s.spiro ? `${s.spiro.fev1pct}% · ${s.spiro.ratio}${s.grade ? " " + badge("GOLD " + s.grade) : ""}` : '<span class="muted">无</span>'}</td>
          <td>${s.assess ? (y.dx === "copd" ? `CAT ${s.assess.cat} · mMRC ${s.assess.mmrc}` : `ACT ${s.assess.act}`) : '<span class="muted">无</span>'}</td>
          <td>${groupBadge(s)}</td><td>${s.next ? s.next + (s.overdue ? " " + badge("逾期", "red") : "") : badge("无计划", "red")}</td>
          <td>${s.standard ? badge("规范", "green") : `<span class="small" style="color:var(--red)">${esc(s.gaps.join("；"))}</span>`}</td></tr>`))}</div></section>
      <p class="small muted">规范管理 = 12 个月内有肺功能 + 6 个月内有症状评估 + 有随访计划。随访间隔按病情自动排：慢阻肺 E 组 / 哮喘未控制每月一次，B 组 / 部分控制每 3 个月，A 组 / 良好控制每 6 个月。</p>`;
    $("#dbNew").addEventListener("click", newPatient);
    $$("tr[data-pid]", p).forEach(tr => { const go = () => select(tr.dataset.pid, true); tr.addEventListener("click", go); tr.addEventListener("keydown", e => { if (e.key === "Enter") go(); }); });
    $$("[data-seg]", p).forEach(b => b.addEventListener("click", () => { CUR[b.dataset.seg] = b.dataset.k; db(p, q); }));
    $$("[data-db-assess]", p).forEach(b => b.addEventListener("click", () => patientModal(CUR.pid)));
    $$("[data-db-fu]", p).forEach(b => b.addEventListener("click", () => recordFollowup(CUR.pid)));
  }
  const TREND = {
    fev: { name: "FEV1 占预计值 %", unit: "%", min: 0, max: 120, ticks: [0, 40, 80, 120], lines: [[80, "GOLD 1 ≥80"], [50, "GOLD 2 ≥50"], [30, "GOLD 3 ≥30"]], get: x => x.spiro.map(a => ({ d: a.date, v: a.fev1pct })) },
    cat: { name: "CAT 评分", min: 0, max: 40, ticks: [0, 10, 20, 30, 40], lines: [[10, "≥10 症状多"]], get: x => x.assess.map(a => ({ d: a.date, v: a.cat })) },
    mmrc: { name: "mMRC 分级", min: 0, max: 4, ticks: [0, 1, 2, 3, 4], lines: [[2, "≥2 气促明显"]], get: x => x.assess.map(a => ({ d: a.date, v: a.mmrc })) },
    act: { name: "ACT 评分", min: 5, max: 25, ticks: [5, 10, 15, 20, 25], lines: [[20, "≥20 良好控制"], [16, "≥16 部分控制"]], get: x => x.assess.map(a => ({ d: a.date, v: a.act })) }
  };
  function patientSec(x) {
    const keys = x.dx === "copd" ? [["fev", "FEV1%"], ["cat", "CAT"], ["mmrc", "mMRC"]] : [["fev", "FEV1%"], ["act", "ACT"]];
    if (!keys.some(k => k[0] === CUR.trend)) CUR.trend = "fev";
    const tr = TREND[CUR.trend], pts = tr.get(x), s = C.status(x);
    const first = pts[0], last = pts[pts.length - 1], diff = pts.length > 1 ? last.v - first.v : null;
    const better = diff == null ? null : (CUR.trend === "act" || CUR.trend === "fev") ? diff > 0 : diff < 0;
    const rh = D.rehab.find(r => r.pid === x.id);
    const RECS = [["spiro", "肺功能 " + x.spiro.length], ["assess", "症状评估 " + x.assess.length], ["fu", "随访 " + x.fus.length], ["rehab", "肺康复" + (rh ? " 1" : "")]];
    if (!RECS.some(r => r[0] === CUR.rec)) CUR.rec = "spiro";
    const recTable = {
      spiro: () => table(["日期", "FEV1 占预计值", "FEV1/FVC", "GOLD 分级"], x.spiro.slice().reverse().map(a => { const g = C.goldGrade(a.fev1pct, a.ratio); return `<tr><td>${a.date}${a.date < x.start ? " " + badge("既往导入") : ""}</td><td class="num">${a.fev1pct}%</td><td class="num">${a.ratio}</td><td>${g ? badge("GOLD " + g) : '<span class="muted">未达气流受限</span>'}</td></tr>`; })),
      assess: () => x.dx === "copd"
        ? table(["日期", "CAT", "mMRC", "中度加重", "住院加重", "分组"], x.assess.slice().reverse().map(a => { const g = C.goldGroup(a); return `<tr><td>${a.date}</td><td class="num">${a.cat}</td><td class="num">${a.mmrc}</td><td class="num">${a.mod}</td><td class="num">${a.hosp}</td><td>${badge(g + " 组", g === "E" ? "red" : g === "B" ? "yellow" : "green")}</td></tr>`; }))
        : table(["日期", "ACT", "控制水平"], x.assess.slice().reverse().map(a => { const l = C.actLevel(a.act); return `<tr><td>${a.date}</td><td class="num">${a.act}</td><td>${badge(l, l === "未控制" ? "red" : l === "部分控制" ? "yellow" : "green")}</td></tr>`; })),
      fu: () => table(["应随访", "状态", "完成日期", "方式", "记录"], x.fus.slice().reverse().map(f => `<tr><td>${f.due}</td><td>${f.done ? badge("已完成", "green") : f.missed ? badge("失访") : f.due < C.today() ? badge("逾期", "red") : badge("待随访", "brand")}</td><td>${f.done || "—"}</td><td>${esc(f.way || "—")}</td><td class="small">${esc(f.note || "")}</td></tr>`)),
      rehab: () => rh ? table(["入组", "基线 6MWD · mMRC · CAT · Borg", "训练", "复评"], [`<tr><td>${rh.start}</td><td>${rh.base.d6} m · ${rh.base.mmrc} · ${rh.base.cat} · ${rh.base.borg}</td><td>${rh.sessions.length} 次</td><td>${rh.re ? `${rh.re.date}：${rh.re.d6} m（${rh.re.d6 - rh.base.d6 >= 0 ? "+" : ""}${rh.re.d6 - rh.base.d6} m）` : "未复评"}</td></tr>`]) : `<div class="empty">${I("walk")}<p>未入组肺康复</p>${x.dx === "copd" ? '<a class="btn ghost sm" href="#/wb/rehab">去肺康复入组</a>' : ""}</div>`
    }[CUR.rec]();
    return `<div class="wb-row2 pt" id="ptSec">
      <section class="card wb-trend"><div class="card-h"><h3>${I("ecg")}健康趋势 · ${x.id}</h3>${seg("trend", keys, CUR.trend)}</div>
        <div class="card-b">${lineChart(pts, tr)}
        <p class="small muted">${pts.length > 1 ? `${first.d} 至 ${last.d}，${tr.name}${diff === 0 ? "没有变化" : `${diff > 0 ? "上升" : "下降"} ${Math.abs(Math.round(diff * 10) / 10)}`}${better == null || diff === 0 ? "" : better ? "，<b style=\"color:var(--green)\">好转</b>" : "，<b style=\"color:var(--red)\">需关注</b>"}。` : "只有 1 次记录，再录入一次就能看到趋势。"}</p></div></section>
      <section class="card wb-sum"><div class="card-h"><h3>${I("filetext")}本次管理要点</h3></div><div class="card-b">
        <ul class="wb-pts">${[
          s.standard ? ["check", "已达规范管理", "green"] : ["alert", "缺：" + s.gaps.join("；"), "red"],
          s.overdue ? ["phone", `随访已逾期 ${C.daysBetween(s.next, C.today())} 天，今天联系`, "red"] : s.next ? ["calendar", `下次随访 ${s.next}（每 ${C.planMonths(x)} 个月）`, ""] : ["calendar", "没有随访计划", "red"],
          x.dx === "copd" && s.group === "E" ? ["alert", "E 组：近 1 年加重频繁，核对吸入装置与用药，评估肺康复", "yellow"] : x.dx === "asthma" && s.level === "未控制" ? ["alert", "哮喘未控制：复核吸入技术与依从性，考虑升级治疗", "yellow"] : null,
          x.smoke === "现吸" ? ["smoke", "现吸烟：转戒烟门诊（FTND 评估）", "yellow"] : null,
          x.dx === "copd" && !rh && s.group && s.group !== "A" ? ["walk", "症状较重，可纳入肺康复", ""] : null
        ].filter(Boolean).map(([ic, t, tone]) => `<li class="${tone}">${I(ic)}<span>${esc(t)}</span></li>`).join("")}</ul>
        <div class="wb-prof-b"><button class="btn pri sm" data-db-fu>${I("phone")}记录随访</button><button class="btn ghost sm" data-db-assess>${I("pen")}录入评估</button><a class="btn ghost sm" href="#/a/med-followup">${I("spark")}生成随访话术</a></div></div></section>
    </div>
    <section class="card"><div class="card-h"><h3>${I("clipboard")}档案记录 · ${x.id}</h3>${seg("rec", RECS, CUR.rec)}</div>${recTable}</section>`;
  }

  function assessFields(dx, a) {
    a = a || {};
    return dx === "copd"
      ? `<div class="grid2">${field("CAT 评分（0–40）", inp("cat", `type="number" min="0" max="40" value="${a.cat ?? ""}"`))}${field("mMRC 分级（0–4）", inp("mmrc", `type="number" min="0" max="4" value="${a.mmrc ?? ""}"`))}${field("近 1 年中度加重次数", inp("mod", `type="number" min="0" max="20" value="${a.mod ?? 0}"`))}${field("近 1 年住院加重次数", inp("hosp", `type="number" min="0" max="20" value="${a.hosp ?? 0}"`))}</div>`
      : `${field("ACT 评分（5–25）", inp("act", `type="number" min="5" max="25" value="${a.act ?? ""}"`))}`;
  }
  const spiroFields = sp => `<div class="grid2">${field("FEV1 占预计值 %", inp("fev", `type="number" min="10" max="150" value="${sp ? sp.fev1pct : ""}"`))}${field("FEV1/FVC（如 0.62）", inp("ratio", `type="number" step="0.01" min="0.2" max="1" value="${sp ? sp.ratio : ""}"`))}</div>`;
  function readAssess(m, dx) {
    if (dx === "copd") { const cat = num(m, "cat"), mmrc = num(m, "mmrc"); if (cat == null || mmrc == null) return null; return { date: C.today(), cat: clamp(cat, 0, 40), mmrc: clamp(mmrc, 0, 4), mod: clamp(num(m, "mod") || 0, 0, 20), hosp: clamp(num(m, "hosp") || 0, 0, 20) }; }
    const act = num(m, "act"); return act == null ? null : { date: C.today(), act: clamp(act, 5, 25) };
  }
  const readSpiro = m => { const fev = num(m, "fev"), ratio = num(m, "ratio"); return fev == null || ratio == null ? null : { date: C.today(), fev1pct: clamp(fev, 10, 150), ratio: clamp(ratio, .2, 1) }; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, Math.round(x * 100) / 100));
  async function newPatient() {
    const id = "QD-" + String(Math.max(0, ...D.patients.map(x => Number(x.id.slice(3)) || 0)) + 1).padStart(3, "0");
    const r = await modal(`<h3>新建档案 · ${id}</h3>${NOPII}
      <div class="grid2">${field("病种", sel("dx", ["慢阻肺", "哮喘"]))}${field("来源", sel("source", ["门诊", "住院", "慢阻肺日义诊", "基层转诊"]))}${field("性别", sel("sex", ["男", "女"]))}${field("年龄", inp("age", 'type="number" min="14" max="110" required'))}${field("吸烟", sel("smoke", ["从不", "已戒", "现吸"]))}</div>
      <p class="small muted">首次评估（可先空着，之后在档案里补）</p>${spiroFields()}<div id="npA">${assessFields("copd")}</div>`, {
      okText: "建档", collect: m => ({ dx: val(m, "dx") === "哮喘" ? "asthma" : "copd", source: val(m, "source"), sex: val(m, "sex"), age: num(m, "age"), smoke: val(m, "smoke"), sp: readSpiro(m), as: null, m })
    });
    if (!r) return;
    if (!r.age) return toast("请填写年龄");
    const p = { id, dx: r.dx, sex: r.sex, age: clamp(r.age, 14, 110), smoke: r.smoke, source: r.source, start: C.today(), spiro: r.sp ? [r.sp] : [], assess: [], fus: [] };
    const as = readAssess(r.m, r.dx); if (as) p.assess.push(as);
    p.fus.push({ due: C.addMonths(C.today(), C.planMonths(p)), done: null });
    D.patients.unshift(p); save(); toast("已建档 " + id); refresh();
  }
  document.addEventListener("change", e => { if (e.target.name === "dx" && $("#npA")) $("#npA").innerHTML = assessFields(e.target.value === "哮喘" ? "asthma" : "copd"); });
  async function patientModal(id) {
    const x = pById(id); if (!x) return;
    const s = C.status(x);
    const ok = await modal(`<h3>${x.id} · ${DX[x.dx]} ${groupBadge(s)}</h3>
      <p class="muted small">${x.sex} · ${x.age} 岁 · 吸烟：${x.smoke} · 来源：${esc(x.source)} · 建档 ${x.start}</p>
      ${s.standard ? "" : `<div class="notice warn">${I("alert")}<span>未达规范管理：${esc(s.gaps.join("；"))}</span></div>`}
      <h4 class="wb-h4">本次评估（保存后自动重新分组、重排随访）</h4>${spiroFields(null)}${assessFields(x.dx, s.assess && { mod: s.assess.mod, hosp: s.assess.hosp })}
      <h4 class="wb-h4">历史</h4>
      <ul class="small wb-hist">${x.spiro.slice().reverse().map(a => `<li>${a.date} 肺功能 FEV1 ${a.fev1pct}%，FEV1/FVC ${a.ratio}</li>`).join("")}
        ${x.assess.slice().reverse().map(a => `<li>${a.date} ${x.dx === "copd" ? `CAT ${a.cat}，mMRC ${a.mmrc}，中度加重 ${a.mod} 次，住院 ${a.hosp} 次` : `ACT ${a.act}`}</li>`).join("")}
        ${x.fus.slice().reverse().map(f => `<li>${f.due} 随访${f.done ? `：${f.done} 已完成（${esc(f.way || "—")}）${f.note ? "，" + esc(f.note) : ""}` : f.missed ? "：失访" : "：待完成"}</li>`).join("")}</ul>`, {
      okText: "保存评估", collect: m => ({ sp: readSpiro(m), as: readAssess(m, x.dx) })
    });
    if (!ok || (!ok.sp && !ok.as)) return;
    if (ok.sp) x.spiro.push(ok.sp);
    if (ok.as) x.assess.push(ok.as);
    const next = x.fus.find(f => !f.done && !f.missed), plan = C.addMonths(C.today(), C.planMonths(x));
    if (!next) x.fus.push({ due: plan, done: null }); else if (plan < next.due) next.due = plan;
    save(); toast("已保存，分组：" + (C.status(x).group || C.status(x).level || "—")); refresh();
  }

  /* ---------- 随访台账 ---------- */
  function fu(p) {
    const t = C.today(), m = C.metrics(D.patients);
    const rows = D.patients.map(x => ({ x, s: C.status(x) })).filter(r => r.s.next);
    const over = rows.filter(r => r.s.next < t).sort((a, b) => (a.s.next < b.s.next ? -1 : 1));
    const week = rows.filter(r => r.s.next >= t && C.daysBetween(t, r.s.next) <= 7).sort((a, b) => (a.s.next < b.s.next ? -1 : 1));
    const month = rows.filter(r => C.daysBetween(t, r.s.next) > 7 && C.daysBetween(t, r.s.next) <= 30).sort((a, b) => (a.s.next < b.s.next ? -1 : 1));
    const noPlan = D.patients.filter(x => !C.status(x).planOk);
    const block = (title, tone, list) => `<section class="card"><div class="card-h"><h3>${title} ${badge(list.length, tone)}</h3></div>${table(["编号", "病种", "分组 / 控制", "应随访日期", "", ""], list.map(({ x, s }) => `<tr><td><b>${x.id}</b></td><td>${DX[x.dx]}</td><td>${groupBadge(s)}</td><td>${s.next}${s.next < t ? ` <span class="small" style="color:var(--red)">逾期 ${C.daysBetween(s.next, t)} 天</span>` : ""}</td><td><button class="btn pri sm" data-fu="${x.id}">${I("check")}记录随访</button></td><td><button class="linkbtn small" data-open="${x.id}">档案</button></td></tr>`))}</section>`;
    p.innerHTML = `<div class="wb-kpis">${stat("calendar", pct(m.followRate), `随访完成率（近 90 天应随访 ${m.due} 人次，按期完成 ${m.ontime}）`, m.followRate >= .85 ? "green" : "yellow")}${stat("alert", over.length, "逾期未随访", over.length ? "red" : "green")}${stat("clock", week.length, "7 天内到期")}${stat("note", noPlan.length, "没有随访计划", noPlan.length ? "red" : "green")}</div>
      <div class="notice">${I("phone")}<span>电话随访时可以先打开 <a href="#/a/med-followup">出院随访助手</a> 生成随访话术和要点清单，再回到这里记一笔；系统按最新分组自动排下一次随访。</span></div>
      ${block("逾期未随访", "red", over)}${block("7 天内到期", "yellow", week)}${block("8–30 天内到期", "", month)}
      ${noPlan.length ? `<section class="card"><div class="card-h"><h3>没有随访计划 ${badge(noPlan.length, "red")}</h3></div><div class="card-b chips">${noPlan.map(x => `<button class="chip" data-plan="${x.id}">${x.id} 补排随访</button>`).join("")}</div></section>` : ""}`;
    $$("[data-fu]", p).forEach(b => b.addEventListener("click", () => recordFollowup(b.dataset.fu)));
    $$("[data-open]", p).forEach(b => b.addEventListener("click", () => patientModal(b.dataset.open)));
    $$("[data-plan]", p).forEach(b => b.addEventListener("click", () => { const x = pById(b.dataset.plan); x.fus.push({ due: C.addMonths(C.today(), C.planMonths(x)), done: null }); save(); toast("已排下一次随访"); refresh(); }));
  }
  async function recordFollowup(id) {
    const x = pById(id);
    const r = await modal(`<h3>记录随访 · ${x.id}</h3>${NOPII}
      <div class="grid2">${field("随访方式", sel("way", ["电话", "门诊", "微信", "家访"]))}${field("随访日期", inp("date", `type="date" value="${C.today()}" max="${C.today()}"`))}</div>
      ${field("病情", sel("cond", ["稳定", "症状加重但未就诊", "急性加重已就诊", "急性加重住院"]))}
      ${field("用药依从", sel("adh", ["规律用药", "偶有漏用", "自行停药"]))}
      ${field("备注（可选）", '<textarea class="textarea" name="note" rows="2" maxlength="200"></textarea>')}`, {
      okText: "保存", collect: m => ({ way: val(m, "way"), date: val(m, "date") || C.today(), cond: val(m, "cond"), adh: val(m, "adh"), note: val(m, "note") })
    });
    if (!r) return;
    if (r.cond.startsWith("急性加重") && x.dx === "copd") { const a = Object.assign({}, x.assess[x.assess.length - 1] || { cat: 10, mmrc: 1, mod: 0, hosp: 0 }, { date: r.date }); if (r.cond.endsWith("住院")) a.hosp = (a.hosp || 0) + 1; else a.mod = (a.mod || 0) + 1; x.assess.push(a); }
    C.completeFollowup(x, { date: r.date > C.today() ? C.today() : r.date, way: r.way, note: [r.cond, r.adh, r.note].filter(Boolean).join("；") });
    save(); toast("已记录，下次随访 " + C.status(x).next); refresh();
  }

  /* ---------- 肺康复三张表 ---------- */
  function rehab(p) {
    const rw = rehabWindow(), cmp = C.rehabCompare(D.rehab);
    const sessions = D.rehab.reduce((s, r) => s + r.sessions.length, 0);
    p.innerHTML = `<section class="card card-b wb-goal"><div><b>阶段目标：4 周入组 ≥ 10 例，各有基线与复评</b><p class="muted small">首期只做床旁 3 个动作（${C.REHAB_ACTS.join("、")}），不建康复室、不购设备；先跑通三张表，再谈扩展。</p></div>
        <div class="wb-goal-n"><b>${rw.length}</b><span>/ 10 例（近 28 天）</span></div>${progress(rw.length, 10)}</section>
      <div class="wb-kpis">${stat("filetext", D.rehab.length, "表一 · 基线评估表")}${stat("walk", sessions, "表二 · 床旁训练记录（次）")}${stat("check", D.rehab.filter(r => r.re).length, "表三 · 复评表")}
        <div class="card stat"><div class="si">${I("download")}</div><div><button class="linkbtn" id="rhTpl">下载三张空白表（Word）</button><span>打印后床旁填写</span></div></div></div>
      <section class="card"><div class="card-h"><h3>${I("users")}入组患者</h3><button class="btn pri sm" id="rhNew">${I("plus")}入组新患者</button></div>
        ${table(["编号", "入组日期", "基线（6MWD · mMRC · CAT · Borg）", "训练", "复评（6MWD 变化）", ""], D.rehab.slice().sort((a, b) => (a.start < b.start ? 1 : -1)).map(r => {
          const d = r.re ? r.re.d6 - r.base.d6 : null, last = r.sessions[r.sessions.length - 1];
          return `<tr><td><b>${r.pid}</b></td><td>${r.start}</td><td>${r.base.d6} m · ${r.base.mmrc} · ${r.base.cat} · ${r.base.borg}</td><td>${r.sessions.length} 次${last ? `<div class="small muted">最近 ${last.date}</div>` : ""}</td>
            <td>${r.re ? `${r.re.d6} m ${badge((d >= 0 ? "+" : "") + d + " m", d >= 30 ? "green" : d >= 0 ? "yellow" : "red")}` : `<span class="muted">${C.daysBetween(r.start, C.today()) >= 21 ? "该复评了" : "未到复评"}</span>`}</td>
            <td class="wb-btns"><button class="btn ghost sm" data-log="${r.pid}">记训练</button>${r.re ? "" : `<button class="btn ghost sm" data-re="${r.pid}">复评</button>`}</td></tr>`;
        }))}</section>
      <section class="card"><div class="card-h"><h3>${I("chart")}康复前后对比（已复评 ${cmp.n} 例）</h3><a class="btn ghost sm" href="#/wb/sci?c=rehab">在科研统计中打开 ${I("right")}</a></div>
        ${table(cmp.head, cmp.rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ""}>${esc(c)}</td>`).join("")}</tr>`))}
        <p class="small muted card-b">6 分钟步行距离提高 ≥ 30 m 通常视为有临床意义（绿色）。例数少时 p 值仅供参考。</p></section>`;
    $("#rhNew").addEventListener("click", rehabEnroll);
    $("#rhTpl").addEventListener("click", rehabTemplates);
    $$("[data-log]", p).forEach(b => b.addEventListener("click", () => rehabLog(b.dataset.log)));
    $$("[data-re]", p).forEach(b => b.addEventListener("click", () => rehabRe(b.dataset.re)));
  }
  const rehabNums = (b) => `<div class="grid2">${field("6 分钟步行距离（m）", inp("d6", `type="number" min="0" max="900" value="${b ? b.d6 : ""}"`))}${field("mMRC（0–4）", inp("mmrc", `type="number" min="0" max="4" value="${b ? b.mmrc : ""}"`))}${field("CAT（0–40）", inp("cat", `type="number" min="0" max="40" value="${b ? b.cat : ""}"`))}${field("运动后 Borg（0–10）", inp("borg", `type="number" min="0" max="10" value="${b ? b.borg : ""}"`))}</div>`;
  const readRehab = m => { const o = { d6: num(m, "d6"), mmrc: num(m, "mmrc"), cat: num(m, "cat"), borg: num(m, "borg") }; return Object.values(o).some(v => v == null) ? null : { d6: clamp(o.d6, 0, 900), mmrc: clamp(o.mmrc, 0, 4), cat: clamp(o.cat, 0, 40), borg: clamp(o.borg, 0, 10) }; };
  async function rehabEnroll() {
    const ids = D.patients.filter(x => x.dx === "copd" && !D.rehab.some(r => r.pid === x.id)).map(x => x.id);
    if (!ids.length) return toast("专病库里的慢阻肺患者都已入组");
    const r = await modal(`<h3>入组 · 表一 基线评估</h3>${field("患者编号（来自专病库）", sel("pid", ids))}${rehabNums()}`, { okText: "入组", collect: m => ({ pid: val(m, "pid"), base: readRehab(m) }) });
    if (!r) return; if (!r.base) return toast("基线四项都要填写");
    D.rehab.push({ pid: r.pid, start: C.today(), base: r.base, sessions: [], re: null }); save(); toast("已入组 " + r.pid); refresh();
  }
  async function rehabLog(pid) {
    const rec = D.rehab.find(r => r.pid === pid);
    const r = await modal(`<h3>表二 床旁训练 · ${pid}</h3><div class="wb-checks">${C.REHAB_ACTS.map((a, i) => `<label><input type="checkbox" name="a${i}" checked> ${a}</label>`).join("")}</div>
      <div class="grid2">${field("时长（分钟）", inp("min", 'type="number" min="1" max="120" value="20"'))}${field("训练后 Borg（0–10）", inp("borg", 'type="number" min="0" max="10" value="3"'))}</div>`, {
      okText: "保存", collect: m => ({ acts: C.REHAB_ACTS.map((_, i) => m.querySelector(`[name="a${i}"]`).checked), min: num(m, "min"), borg: num(m, "borg") })
    });
    if (!r) return;
    rec.sessions.push({ date: C.today(), acts: r.acts, min: clamp(r.min || 0, 0, 120), borg: clamp(r.borg || 0, 0, 10) }); save(); toast("已记录第 " + rec.sessions.length + " 次训练"); refresh();
  }
  async function rehabRe(pid) {
    const rec = D.rehab.find(r => r.pid === pid);
    const r = await modal(`<h3>表三 复评 · ${pid}</h3><p class="small muted">基线：6MWD ${rec.base.d6} m · mMRC ${rec.base.mmrc} · CAT ${rec.base.cat} · Borg ${rec.base.borg}</p>${rehabNums()}`, { okText: "保存复评", collect: m => readRehab(m) || "bad" });
    if (!r) return; if (r === "bad") return toast("复评四项都要填写");
    rec.re = Object.assign({ date: C.today() }, r); save(); toast("复评已保存"); refresh();
  }
  function rehabTemplates() {
    const blank = n => Array.from({ length: n }, () => "");
    window.Docx.save("肺康复三张表", [
      { h: "肺康复三张表（床旁起步版）" },
      { p: "说明：首期床旁 3 个动作（" + C.REHAB_ACTS.join("、") + "）。表内只填患者编号，不写姓名。" },
      { h2: "表一  基线评估表" },
      { table: [["患者编号", "入组日期", "6 分钟步行距离（m）", "mMRC", "CAT", "运动后 Borg", "评估人"], ...Array.from({ length: 10 }, () => blank(7))], head: true },
      { h2: "表二  床旁训练记录表" },
      { table: [["患者编号", "日期", ...C.REHAB_ACTS, "时长（分）", "训练后 Borg", "执行人"], ...Array.from({ length: 14 }, () => blank(5 + C.REHAB_ACTS.length))], head: true },
      { h2: "表三  复评表（入组后第 3–4 周）" },
      { table: [["患者编号", "复评日期", "6 分钟步行距离（m）", "mMRC", "CAT", "运动后 Borg", "与基线比较"], ...Array.from({ length: 10 }, () => blank(7))], head: true }
    ], "肺康复三张表");
  }

  /* ---------- 肺功能质控 ---------- */
  function pf(p) {
    const s = C.qcSummary(D.qc), max = Math.max(1, ...Object.values(s.grades));
    const issues = Object.entries(s.issues).sort((a, b) => b[1] - a[1]);
    p.innerHTML = `<div class="wb-kpis">${stat("wind", s.n, "近 30 天检查例数")}${stat("check", pct(s.abRate), "A+B 级率", s.abRate >= .8 ? "green" : "yellow")}${stat("filetext", pct(s.usableRate), "A–C 可用率", s.usableRate >= .9 ? "green" : "yellow")}${stat("alert", s.grades.E + s.grades.F, "E/F 级（需重做）", s.grades.E + s.grades.F ? "red" : "green")}</div>
      <div class="grid2">
        <section class="card"><div class="card-h"><h3>${I("chart")}质量分级分布（近 30 天）</h3></div><div class="card-b wb-gbars">${"ABCDEF".split("").map(k => `<div><span>${k}</span><i style="width:${s.grades[k] / max * 100}%" class="g${k}"></i><b>${s.grades[k]}</b></div>`).join("")}</div>
          <p class="small muted card-b">分级参照 ATS/ERS 2019：A ≥3 次可接受且最佳两次 FEV1 差 ≤150 mL；B 2 次 ≤150 mL；C ≤200 mL；D ≤250 mL；E >250 mL 或仅 1 次可接受；F 无可接受。</p></section>
        <section class="card"><div class="card-h"><h3>${I("alert")}常见问题（用于月度质控会）</h3></div><div class="card-b">${issues.length ? `<ol class="wb-rank">${issues.map(([k, n]) => `<li><span>${esc(k)}</span><b>${n}</b></li>`).join("")}</ol>` : '<p class="muted">近 30 天没有记录问题</p>'}</div></section>
      </div>
      <section class="card"><div class="card-h"><h3>${I("filetext")}质控台账</h3><div class="wb-btns"><button class="btn ghost sm" id="pfDoc">${I("download")}导出月报（Word）</button><button class="btn pri sm" id="pfNew">${I("plus")}登记一例</button></div></div>
        ${table(["日期", "检查", "可接受次数", "最佳两次差（mL）", "分级", "问题", "技师"], D.qc.slice(0, 20).map(x => { const g = C.qcGrade(x.acc, x.diff); return `<tr><td>${x.date}</td><td>${x.type}</td><td class="num">${x.acc}</td><td class="num">${x.acc >= 2 ? x.diff : "—"}</td><td>${badge(g, g <= "B" ? "green" : g === "C" ? "yellow" : "red")}</td><td class="small">${esc((x.issues || []).join("、") || "—")}</td><td>${esc(x.tech)}</td></tr>`; }))}
        <p class="small muted card-b">共 ${D.qc.length} 条，显示最近 20 条。</p></section>`;
    $("#pfNew").addEventListener("click", pfNew);
    $("#pfDoc").addEventListener("click", () => {
      window.Docx.save("肺功能质控月报", [
        { h: "肺功能检查质控月报" }, { p: "统计区间：近 30 天（截至 " + C.today() + "）" },
        { table: [["检查例数", "A+B 级率", "A–C 可用率", "E/F 级"], [String(s.n), pct(s.abRate), pct(s.usableRate), String(s.grades.E + s.grades.F)]], head: true },
        { h2: "质量分级分布" }, { table: [["A", "B", "C", "D", "E", "F"], "ABCDEF".split("").map(k => String(s.grades[k]))], head: true },
        { h2: "常见问题" }, { list: issues.length ? issues.map(([k, n]) => k + "：" + n + " 例") : ["无"] },
        { h2: "整改措施（请填写）" }, { list: ["", "", ""] }
      ], "肺功能质控月报-" + C.today());
    });
  }
  async function pfNew() {
    const r = await modal(`<h3>登记肺功能质控</h3>
      <div class="grid2">${field("日期", inp("date", `type="date" value="${C.today()}" max="${C.today()}"`))}${field("检查", sel("type", ["常规通气", "舒张试验", "激发试验"]))}${field("可接受次数", inp("acc", 'type="number" min="0" max="8" value="3"'))}${field("最佳两次 FEV1 差（mL）", inp("diff", 'type="number" min="0" max="2000" value="100"'))}${field("技师", inp("tech", 'value="技师甲" maxlength="12"'))}</div>
      <div class="wb-checks">${C.QC_ISSUES.map((k, i) => `<label><input type="checkbox" name="i${i}"> ${k}</label>`).join("")}</div><p class="small muted" id="pfG"></p>`, {
      okText: "保存", collect: m => ({ date: val(m, "date") || C.today(), type: val(m, "type"), acc: num(m, "acc") || 0, diff: num(m, "diff") || 0, tech: val(m, "tech") || "—", issues: C.QC_ISSUES.filter((_, i) => m.querySelector(`[name="i${i}"]`).checked) })
    });
    if (!r) return;
    r.acc = clamp(r.acc, 0, 8); r.diff = clamp(r.diff, 0, 2000);
    D.qc.unshift(r); D.qc.sort((a, b) => (a.date < b.date ? 1 : -1)); save(); toast("已登记，质量分级 " + C.qcGrade(r.acc, r.diff)); refresh();
  }

  /* ---------- 戒烟门诊 ---------- */
  function smokeStats() {
    const n = D.smoke.length, m3 = D.smoke.map(x => x.fus[2]).filter(f => f.due <= C.today());
    const lastDone = D.smoke.map(x => x.fus.filter(f => f.done).pop()).filter(Boolean);
    return { n, m3Rate: m3.length ? m3.filter(f => f.done).length / m3.length : NaN, abstRate: lastDone.length ? lastDone.filter(f => f.abst).length / lastDone.length : NaN };
  }
  function smoke(p) {
    const s = smokeStats();
    p.innerHTML = `<div class="wb-kpis">${stat("smoke", s.n, "戒烟门诊建档")}${stat("calendar", pct(s.m3Rate), "3 个月随访完成率")}${stat("heart", pct(s.abstRate), "最近一次随访自报戒断")}${stat("megaphone", D.outreach.length, "院外干预活动（场）")}</div>
      <div class="grid2">
        <section class="card"><div class="card-h"><h3>${I("filetext")}FTND 尼古丁依赖评估</h3><b id="ftS" class="wb-score">0 分</b></div>
          <form class="card-b wb-ftnd" id="ftF">${C.FTND.map((q, i) => `<fieldset><legend>${i + 1}. ${q.q}</legend>${q.o.map(([t, v]) => `<label><input type="radio" name="q${i}" value="${v}"${v === 0 ? " checked" : ""}> ${t}</label>`).join("")}</fieldset>`).join("")}
            <div class="grid2">${field("性别", sel("sex", ["男", "女"]))}${field("年龄", inp("age", 'type="number" min="14" max="100"'))}</div>
            <p id="ftL" class="muted"></p><button class="btn pri" type="submit">${I("plus")}建档并排随访（1 周 / 1 月 / 3 月 / 6 月）</button></form></section>
        <section class="card"><div class="card-h"><h3>${I("megaphone")}院外干预（单位、学校、社区）</h3><button class="btn ghost sm" id="orNew">${I("plus")}登记活动</button></div>
          ${table(["日期", "单位", "形式", "人数"], D.outreach.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map(o => `<tr><td>${o.date}</td><td>${esc(o.unit)}</td><td>${esc(o.kind)}</td><td class="num">${o.people}</td></tr>`))}
          <p class="small muted card-b">对应建设举措「戒烟向院外延伸、单位干预」。宣讲材料可用 <a href="#/a/med-edu">健康宣教助手</a> 生成。</p></section>
      </div>
      <section class="card"><div class="card-h"><h3>${I("calendar")}随访节点</h3><span class="small muted">点节点记录随访结果</span></div>
        ${table(["编号", "性别 / 年龄", "FTND", "建档", "1 周", "1 个月", "3 个月", "6 个月"], D.smoke.slice().sort((a, b) => (a.start < b.start ? 1 : -1)).map(x => `<tr><td><b>${x.id}</b></td><td>${x.sex} · ${x.age}</td><td>${x.ftnd} ${badge(C.ftndLevel(x.ftnd), x.ftnd >= 7 ? "red" : x.ftnd >= 4 ? "yellow" : "green")}</td><td>${x.start}</td>
          ${x.fus.map((f, i) => `<td>${f.done ? badge(f.abst ? "戒断" : "复吸", f.abst ? "green" : "red") : f.due <= C.today() ? `<button class="chip wb-mini" data-sm="${x.id}" data-k="${i}">待记录</button>` : `<span class="small muted">${f.due}</span>`}</td>`).join("")}</tr>`))}</section>`;
    const form = $("#ftF");
    const score = () => C.FTND.reduce((t, _, i) => t + Number((form.querySelector(`[name="q${i}"]:checked`) || { value: 0 }).value), 0);
    const upd = () => { const v = score(); $("#ftS").textContent = v + " 分"; $("#ftL").textContent = C.ftndLevel(v) + (v >= 4 ? "：建议药物辅助 + 行为干预，加强随访。" : "：以行为干预为主。"); };
    form.addEventListener("change", upd); upd();
    form.addEventListener("submit", e => {
      e.preventDefault(); const age = Number(form.age.value); if (!age) return toast("请填写年龄");
      const id = "JY-" + String(Math.max(0, ...D.smoke.map(x => Number(x.id.slice(3)) || 0)) + 1).padStart(3, "0"), s0 = C.today();
      D.smoke.push({ id, sex: form.sex.value, age: clamp(age, 14, 100), ftnd: score(), cpd: null, start: s0, fus: [["1 周", 7], ["1 个月", 30], ["3 个月", 90], ["6 个月", 180]].map(([k, d]) => ({ k, due: C.addDays(s0, d), done: null, abst: null })) });
      save(); toast("已建档 " + id); refresh();
    });
    $("#orNew").addEventListener("click", async () => {
      const r = await modal(`<h3>登记院外干预活动</h3>${field("日期", inp("date", `type="date" value="${C.today()}"`))}${field("单位（可写类别，如“某企业职工”）", inp("unit", 'maxlength="30"'))}${field("形式", sel("kind", ["戒烟讲座", "现场 FTND 评估", "无烟单位宣讲", "基层医生培训"]))}${field("人数", inp("people", 'type="number" min="1" max="10000"'))}`, { okText: "保存", collect: m => ({ date: val(m, "date") || C.today(), unit: val(m, "unit") || "未填写", kind: val(m, "kind"), people: num(m, "people") || 0 }) });
      if (!r) return; D.outreach.push(r); save(); toast("已登记"); refresh();
    });
    $$("[data-sm]", p).forEach(b => b.addEventListener("click", async () => {
      const x = D.smoke.find(y => y.id === b.dataset.sm), f = x.fus[Number(b.dataset.k)];
      const r = await modal(`<h3>${x.id} · ${f.k}随访</h3>${field("结果", sel("abst", ["仍在戒断（近 7 天未吸）", "已复吸", "失访"]))}`, { okText: "保存", collect: m => val(m, "abst") });
      if (!r) return; if (r !== "失访") { f.done = C.today(); f.abst = r.startsWith("仍在"); } else { f.done = C.today(); f.abst = false; }
      save(); refresh();
    }));
  }

  /* ---------- 睡眠初筛 ---------- */
  function sleepStats() {
    const sc = D.sleep.screens.map(x => C.stopBangRisk(x.sb.filter(Boolean).length));
    return { psg: D.sleep.psg, hst: D.sleep.hst, titr: D.sleep.titr, high: sc.filter(r => r.level === "高风险").length, mid: sc.filter(r => r.level === "中风险").length };
  }
  function sleep(p) {
    const s = sleepStats();
    p.innerHTML = `<div class="wb-kpis">${stat("moon", s.psg, D.sleep.year + " 年 多导睡眠监测（PSG）")}${stat("filetext", s.hst, "便携过筛")}${stat("wind", s.titr, "压力滴定")}${stat("alert", s.high + " / " + s.mid, "初筛高 / 中风险（本页登记）", s.high ? "yellow" : "")}</div>
      <div class="grid2">
        <section class="card"><div class="card-h"><h3>${I("check")}STOP-Bang 初筛</h3><b id="sbS" class="wb-score">0 分</b></div>
          <form class="card-b" id="sbF"><div class="wb-checks col">${C.STOPBANG.map((t, i) => `<label><input type="checkbox" name="s${i}"> ${t}</label>`).join("")}</div>
            <p id="sbL" class="wb-route"></p><button class="btn pri" type="submit">${I("plus")}保存初筛并分流</button></form>
          <p class="small muted card-b">中风险建议便携睡眠监测，高风险建议 PSG；合并慢阻肺或吸烟者，可同时转介戒烟门诊和慢病管理。</p></section>
        <section class="card"><div class="card-h"><h3>${I("filetext")}近期初筛</h3></div>
          ${table(["日期", "编号", "得分", "风险", "分流"], D.sleep.screens.slice(0, 14).map(x => { const n = x.sb.filter(Boolean).length, r = C.stopBangRisk(n); return `<tr><td>${x.date}</td><td>${x.id}</td><td class="num">${n}</td><td>${badge(r.level, r.level === "高风险" ? "red" : r.level === "中风险" ? "yellow" : "green")}</td><td class="small">${r.route}</td></tr>`; }))}</section>
      </div>`;
    const f = $("#sbF"), cnt = () => C.STOPBANG.filter((_, i) => f.querySelector(`[name="s${i}"]`).checked).length;
    const upd = () => { const n = cnt(), r = C.stopBangRisk(n); $("#sbS").textContent = n + " 分"; $("#sbL").innerHTML = `${badge(r.level, r.level === "高风险" ? "red" : r.level === "中风险" ? "yellow" : "green")} 建议：${r.route}`; };
    f.addEventListener("change", upd); upd();
    f.addEventListener("submit", e => {
      e.preventDefault();
      const id = "SM-" + String(Math.max(0, ...D.sleep.screens.map(x => Number(x.id.slice(3)) || 0)) + 1).padStart(3, "0");
      const sb = C.STOPBANG.map((_, i) => f.querySelector(`[name="s${i}"]`).checked), r = C.stopBangRisk(sb.filter(Boolean).length);
      D.sleep.screens.unshift({ date: C.today(), id, sb });
      if (r.level === "高风险") D.sleep.psg++; else if (r.level === "中风险") D.sleep.hst++;
      save(); toast(id + "：" + r.level + "，" + r.route); refresh();
    });
  }

  /* ---------- 科研统计 ---------- */
  function sci(p, q) {
    const c = (q && q.get("c")) || "copd";
    const COH = [["copd", "慢阻肺基线特征（按 GOLD 分组）"], ["asthma", "哮喘基线特征（按控制水平）"], ["rehab", "肺康复前后对比"]];
    const t = c === "asthma" ? C.table1Asthma(D.patients) : c === "rehab" ? C.rehabCompare(D.rehab) : C.table1Copd(D.patients);
    const title = COH.find(x => x[0] === c)[1];
    p.innerHTML = `<div class="notice">${I("flask")}<span>从专病库直接出统计表，不用再手抄病历、手算均数。导出的数据只有编号和数值；论文投稿前请由统计人员复核方法与结果。</span></div>
      <div class="chips" role="group" aria-label="分析内容">${COH.map(([k, n]) => `<a class="chip" href="#/wb/sci?c=${k}" aria-pressed="${k === c}">${n}</a>`).join("")}</div>
      <section class="card"><div class="card-h"><h3>${I("chart")}表 1　${title}</h3><div class="wb-btns"><button class="btn ghost sm" id="sTsv">${I("copy")}复制表格</button><button class="btn ghost sm" id="sDoc">${I("download")}导出 Word</button><button class="btn ghost sm" id="sCsv">${I("download")}导出脱敏数据（CSV）</button></div></div>
        ${table(t.head, t.rows.map(r => `<tr>${r.map((x, i) => `<td${i ? ' class="num"' : ""}>${esc(x)}</td>`).join("")}</tr>`), "wb-t1")}
        <p class="small muted card-b">${c === "rehab" ? "连续变量以均数 ± 标准差表示，前后比较用配对 t 检验（双侧）。" : "连续变量以均数 ± 标准差或中位数 [四分位距] 表示，分类变量以例数（百分比）表示。"}统计口径取每位患者最近一次肺功能与症状评估。</p></section>
      <section class="card card-b wb-next"><div><b>下一步：写结果段落、找对照文献</b><p class="muted small">复制上面的表格，打开 <a href="#/a/med-research">文献与科研助手</a> 粘贴，让它按论文格式写“结果”段落；申报课题时用 <a href="#/a/med-grant">课题申报助手</a> 写研究基础。</p></div><button class="btn pri" id="sGo">${I("copy")}复制表格并打开科研助手</button></section>`;
    const tsv = () => title + "\n" + C.toTSV(t.head, t.rows);
    $("#sTsv").addEventListener("click", () => copy(tsv()));
    $("#sGo").addEventListener("click", async () => { await copy("请根据下表写一段论文“结果”部分（中文，客观描述，不要编造表外数据）：\n" + tsv()); location.hash = "#/a/med-research"; });
    $("#sDoc").addEventListener("click", () => window.Docx.save(title, [{ h: "表 1　" + title }, { table: [t.head, ...t.rows], head: true }, { p: "数据来源：气道慢病专病库（导出日期 " + C.today() + "）。" }], title));
    $("#sCsv").addEventListener("click", () => {
      let head, rows;
      if (c === "rehab") { head = ["编号", "入组日期", "训练次数", "基线6MWD", "基线mMRC", "基线CAT", "基线Borg", "复评6MWD", "复评mMRC", "复评CAT", "复评Borg"]; rows = D.rehab.map(r => [r.pid, r.start, r.sessions.length, r.base.d6, r.base.mmrc, r.base.cat, r.base.borg, ...(r.re ? [r.re.d6, r.re.mmrc, r.re.cat, r.re.borg] : ["", "", "", ""])]); }
      else {
        const dx = c === "asthma" ? "asthma" : "copd";
        head = ["编号", "性别", "年龄", "吸烟", "FEV1占预计值%", "FEV1/FVC", dx === "copd" ? "CAT" : "ACT", ...(dx === "copd" ? ["mMRC", "中度加重次数", "住院加重次数", "GOLD分级", "GOLD分组"] : ["控制水平"]), "随访完成次数"];
        rows = D.patients.filter(x => x.dx === dx).map(x => { const s = C.status(x), a = s.assess || {}, sp = s.spiro || {}; return [x.id, x.sex, x.age, x.smoke, sp.fev1pct ?? "", sp.ratio ?? "", dx === "copd" ? a.cat ?? "" : a.act ?? "", ...(dx === "copd" ? [a.mmrc ?? "", a.mod ?? "", a.hosp ?? "", s.grade ?? "", s.group ?? ""] : [s.level ?? ""]), x.fus.filter(f => f.done).length]; });
      }
      download(new Blob([C.toCSV(head, rows)], { type: "text/csv;charset=utf-8" }), "专病库导出-" + c + "-" + C.today() + ".csv");
    });
  }

  /* ---------- 创建台账 ---------- */
  function ledger(p) {
    const ST = ["已有", "进行中", "待补"], tone = { 已有: "green", 进行中: "yellow", 待补: "red" };
    p.innerHTML = `<div class="notice">${I("trophy")}<span>按《“十四五”国家临床专科能力建设规划》六项一级指标归档佐证材料。点状态可切换；汇报前导出对照表，专家要看哪条材料一目了然。</span></div>
      <div class="wb-bar"><span class="muted small">共 ${D.evidence.length} 项：已有 ${D.evidence.filter(e => e.status === "已有").length}，进行中 ${D.evidence.filter(e => e.status === "进行中").length}，待补 ${D.evidence.filter(e => e.status === "待补").length}</span>
        <div class="wb-btns"><button class="btn ghost sm" id="lgDoc">${I("download")}导出对照表（Word）</button><button class="btn pri sm" id="lgNew">${I("plus")}添加佐证</button></div></div>
      <div class="wb-ledger">${C.INDICATORS.map(ind => { const l = D.evidence.map((e, i) => ({ e, i })).filter(x => x.e.ind === ind.id); return `<section class="card"><div class="card-h"><h3><span class="wb-no">${ind.id}</span>${esc(ind.name)}</h3><span class="small muted">${esc(ind.hint)}</span></div>
        <ul class="wb-ev">${l.length ? l.map(({ e, i }) => `<li><button class="badge ${tone[e.status]}" data-st="${i}" title="点击切换状态">${e.status}</button><span>${esc(e.title)}<small class="muted">${esc(e.kind)}${e.date ? " · " + e.date : ""}</small></span><button class="linkbtn small" data-del="${i}" aria-label="删除">${I("trash")}</button></li>`).join("") : '<li class="muted">还没有材料</li>'}</ul></section>`; }).join("")}</div>`;
    $$("[data-st]", p).forEach(b => b.addEventListener("click", () => { const e = D.evidence[Number(b.dataset.st)]; e.status = ST[(ST.indexOf(e.status) + 1) % ST.length]; if (e.status === "已有" && !e.date) e.date = C.today(); save(); refresh(); }));
    $$("[data-del]", p).forEach(b => b.addEventListener("click", async () => { if (await modal("<h3>删除这条佐证？</h3>", { okText: "删除" })) { D.evidence.splice(Number(b.dataset.del), 1); save(); refresh(); } }));
    $("#lgNew").addEventListener("click", async () => {
      const r = await modal(`<h3>添加佐证材料</h3>${field("对应一级指标", `<select class="input" name="ind">${C.INDICATORS.map(i => `<option value="${i.id}">${i.id}. ${esc(i.name)}</option>`).join("")}</select>`)}${field("材料名称", inp("title", 'maxlength="60"'))}<div class="grid2">${field("类别", sel("kind", ["政策文件", "医院文件", "科室制度", "工作总结", "活动记录", "流程台账", "质控台账", "科研项目", "信息化", "人才培养", "教学", "指南规范", "质控", "辐射培训", "学术任职"]))}${field("状态", sel("status", ST))}</div>`, { okText: "添加", collect: m => ({ ind: Number(val(m, "ind")), title: val(m, "title"), kind: val(m, "kind"), status: val(m, "status") }) });
      if (!r) return; if (!r.title) return toast("请填写材料名称");
      D.evidence.push(Object.assign(r, { date: r.status === "已有" ? C.today() : "" })); save(); refresh();
    });
    $("#lgDoc").addEventListener("click", () => {
      const rows = [["一级指标", "佐证材料", "类别", "状态", "日期"]];
      for (const ind of C.INDICATORS) { const l = D.evidence.filter(e => e.ind === ind.id); if (!l.length) rows.push([ind.name, "（暂无）", "", "待补", ""]); l.forEach((e, k) => rows.push([k ? "" : ind.name, e.title, e.kind, e.status, e.date || ""])); }
      window.Docx.save("重点专科创建佐证对照表", [{ h: "国家临床重点专科创建 · 佐证材料对照表" }, { p: "依据：《“十四五”国家临床专科能力建设规划》六项一级指标。导出日期 " + C.today() + "。" }, { table: rows, head: true }], "重点专科创建佐证对照表");
    });
  }

  const VIEWS = { "": cockpit, db, fu, rehab, pf, smoke, sleep, sci, ledger, me: (p, q) => window.DocAgent.render(p, q) };
  /** 给“我的智能体”（doc.js）用的工作台内部接口 */
  window.WBX = { data: () => D, save, pById, cur: () => CUR, select, refresh, badge, groupBadge, table, DX };

  /** 首页用的摘要 */
  function summary() { load(); const m = C.metrics(D.patients); return { n: m.n, standardRate: pct(m.standardRate), followRate: pct(m.followRate), overdue: m.overdue, rehab: rehabWindow().length }; }

  window.WB = { render, summary };
})();
