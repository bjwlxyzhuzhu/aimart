/* 呼吸科智能体超市 · 前台单页（hash 路由）：首页货架 Y1、广场、指南、帮助、工作台 Y2/Y3/Y4 */
(function () {
  "use strict";
  const { $, $$, esc, store, sstore, api, toast, modal, copy, phHTML, map } = window.Core;
  const { run, demoBadge, statsBar, avgSec, md, stepsHTML } = window.Flow;
  const I = (n, c) => window.Icons.icon(n, c);
  const app = $("#app");
  const DISCL = "AI 生成内容仅供参考，须由医护人员核对后使用，不作为诊断或医嘱依据。";
  const ROLES = ["全部", "医生", "护士", "科研骨干"];
  let AGENTS = [], CONTENT = {}, cleanup = [];

  /* ---------- 顶栏 ---------- */
  $("#logoMk").innerHTML = I("plus");
  $("#searchBtn").innerHTML = I("search");
  $("#userBtn").innerHTML = I("user");
  $("#adminLink").innerHTML = I("settings") + "管理端入口";
  const NAVI = { home: ["home", "首页"], wb: ["lungs", "慢病"], square: ["grid", "广场"], guide: ["layers", "指南"], help: ["help", "帮助"] };
  $$(".mnav a").forEach(a => { const [ic, t] = NAVI[a.dataset.nav]; a.innerHTML = I(ic) + t; });
  const toggle = (el, v) => { el.hidden = v === undefined ? !el.hidden : !v; };
  $("#userBtn").addEventListener("click", e => { e.stopPropagation(); toggle($("#userMenu")); toggle($("#searchBox"), false); });
  $("#searchBtn").addEventListener("click", e => { e.stopPropagation(); toggle($("#searchBox")); toggle($("#userMenu"), false); if (!$("#searchBox").hidden) $("#searchIn").focus(); });
  $("#searchBox").addEventListener("click", e => e.stopPropagation());
  document.addEventListener("click", () => { toggle($("#userMenu"), false); toggle($("#searchBox"), false); });
  $("#searchIn").addEventListener("keydown", e => { if (e.key === "Enter") { location.hash = "#/square?q=" + encodeURIComponent(e.target.value.trim()); toggle($("#searchBox"), false); } });

  /* ---------- 路由 ---------- */
  async function boot() {
    try { AGENTS = (await api("api/agents")).agents.filter(a => a.shelf !== false); } catch (e) { AGENTS = []; }
    try { CONTENT = await api("api/content"); } catch (e) { CONTENT = {}; }
    window.addEventListener("hashchange", route);
    route();
  }
  function route() {
    cleanup.forEach(f => f()); cleanup = [];
    const h = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = h.split("?");
    const q = new URLSearchParams(qs || "");
    const nav = path === "/" ? "home" : path.split("/")[1];
    $$("[data-nav]").forEach(a => a.setAttribute("aria-current", a.dataset.nav === nav ? "page" : "false"));
    window.scrollTo(0, 0);
    app.classList.toggle("wb-wide", path === "/wb" || path.startsWith("/wb/"));
    if (path === "/") return home();
    if (path === "/square") return square(q.get("q") || "");
    if (path === "/guide") return guide();
    if (path === "/help") return help();
    if (path === "/wb" || path.startsWith("/wb/")) return window.WB.render(app, path, q);
    const m = path.match(/^\/a\/([\w-]+)$/);
    if (m) return workbench(m[1]);
    app.innerHTML = `<div class="empty" style="min-height:50vh">${I("help")}<p>页面不存在</p><a class="btn pri" href="#/">返回首页</a></div>`;
  }

  /* ---------- Y1 首页 ---------- */
  const LUNGS = `<svg viewBox="0 0 600 330" aria-hidden="true">
    <defs><radialGradient id="lg" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#C9F1EC"/><stop offset="1" stop-color="#7FD3CB" stop-opacity=".55"/></radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <circle cx="300" cy="175" r="165" fill="url(#glow)"/>
    <g fill="none" stroke="#5CC9BE" stroke-width="3" stroke-linejoin="round" opacity=".75">
      <polyline class="ecg-line" points="0,180 80,180 100,180 112,160 124,200 138,105 152,232 166,180 230,180"/>
      <polyline class="ecg-line" points="370,180 430,180 444,160 456,200 470,105 484,232 498,180 600,180" style="animation-delay:-2s"/>
    </g>
    <g class="lung">
      <path d="M300 30v92" stroke="#7CCFC6" stroke-width="16" stroke-linecap="round" fill="none"/>
      <path d="M286 96C226 78 188 152 184 234c-3 46 26 66 62 56 30-8 42-32 42-66V112z" fill="url(#lg)" stroke="#8FDAD1" stroke-width="2"/>
      <path d="M314 96c60-18 98 56 102 138 3 46-26 66-62 56-30-8-42-32-42-66V112z" fill="url(#lg)" stroke="#8FDAD1" stroke-width="2"/>
      <g fill="none" stroke="#3FB3A8" stroke-width="3" stroke-linecap="round" opacity=".8">
        <path d="M300 118c-8 14-22 20-36 28M264 146c-14 10-20 28-24 48M264 146c4 18 2 34-6 50M240 194c-12 10-16 22-18 36M240 194c6 14 6 26 2 40M258 196c8 12 10 26 8 42"/>
        <path d="M300 118c8 14 22 20 36 28M336 146c14 10 20 28 24 48M336 146c-4 18-2 34 6 50M360 194c12 10 16 22 18 36M360 194c-6 14-6 26-2 40M342 196c-8 12-10 26-8 42"/>
      </g>
    </g></svg>`;
  function home() {
    const role = store.get("huxi.role", "全部");
    app.innerHTML = `<section class="hero">
        <div><h1>呼吸科智能体超市</h1><p class="slogan">先脱敏 · 再问AI · 医护核对</p>
        <div class="tags"><span>${I("shield")}安全合规</span><span>${I("spark")}高效便捷</span><span>${I("heart")}专业可靠</span></div></div>
        <div class="hero-art">${LUNGS}</div></section>
      <section class="shelf" aria-label="智能体货架">
        <button class="arrow l" aria-label="上一个">${I("left")}</button><button class="arrow r" aria-label="下一个">${I("right")}</button>
        <div class="stage" id="stage">${AGENTS.length ? "" : `<div class="empty">${I("grid")}<p>暂时没有上架的智能体</p></div>`}</div>
      </section>
      <div class="roles" role="group" aria-label="岗位筛选">${ROLES.map(r => `<button class="chip" aria-pressed="${r === role}" data-role="${r}">${r}</button>`).join("")}</div>
      ${wbTeaser()}`;
    shelf(role);
  }
  function wbTeaser() {
    const s = window.WB.summary();
    return `<section class="card wb-teaser"><div class="wb-teaser-t"><p class="wb-eyebrow">${I("lungs")}新 · 对标国家临床重点专科</p><h2>气道慢病全程管理工作台</h2>
        <p class="muted">筛—评—诊—治—康—管：专病库、随访台账、肺康复三张表、肺功能质控、戒烟门诊、睡眠初筛、科研统计、重点专科创建台账，一处管齐。</p>
        <a class="btn pri" href="#/wb">进入工作台 ${I("right")}</a></div>
      <div class="wb-teaser-k"><div><b>${s.n}</b><span>在管患者（演示）</span></div><div><b>${s.standardRate}</b><span>规范管理率</span></div><div><b>${s.followRate}</b><span>随访完成率</span></div><div><b>${s.rehab} / 10</b><span>肺康复 4 周入组</span></div></div></section>`;
  }
  function shelf(role) {
    const stage = $("#stage"); if (!AGENTS.length) return;
    const list = AGENTS.slice(0, 9);
    stage.innerHTML = list.map((a, i) => `<article class="scard" data-i="${i}" data-id="${esc(a.id)}" tabindex="0" aria-label="${esc(a.name)}">
      <div class="sic">${I(a.icon || "spark")}</div><div><h3>${esc(a.name)}</h3><p>${esc(a.sub || "")}</p></div>
      <a class="btn pri sm" href="#/a/${esc(a.id)}">立即体验 ${I("right")}</a></article>`).join("");
    let c = Math.floor((list.length - 1) / 2);
    const cards = $$(".scard", stage);
    function layout() {
      const w = stage.clientWidth, mobile = matchMedia("(max-width: 767px)").matches;
      const k = Math.min(1, w / 1180), gap = Math.min(232, (w - 120) / 5);
      cards.forEach((el, i) => {
        const d = i - c, ad = Math.abs(d);
        el.classList.toggle("center", d === 0);
        if (mobile) { el.style.transform = ""; el.style.zIndex = ""; return; }
        const x = d * gap + Math.sign(d) * (ad ? 26 : 0);
        const s = (d === 0 ? 1.16 : Math.max(.78, 1 - ad * .06)) * k;
        el.style.transform = `translateX(${x}px) translateY(${ad * 6}px) translateZ(${-ad * 60}px) rotateY(${-d * 9}deg) scale(${s})`;
        el.style.zIndex = String(20 - ad);
        el.style.opacity = ad > 3 ? "0" : "";
        el.style.pointerEvents = ad > 3 ? "none" : "";
      });
    }
    function filter(r) {
      cards.forEach((el, i) => el.classList.toggle("dim", r !== "全部" && !(list[i].roles || []).includes(r)));
      $$("[data-role]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.role === r)));
    }
    const go = d => { c = Math.max(0, Math.min(list.length - 1, c + d)); layout(); };
    $(".arrow.l").addEventListener("click", () => go(-1));
    $(".arrow.r").addEventListener("click", () => go(1));
    cards.forEach((el, i) => {
      el.addEventListener("click", e => { if (i !== c && !matchMedia("(max-width: 767px)").matches) { e.preventDefault(); c = i; layout(); } else if (!e.target.closest("a")) location.hash = "#/a/" + list[i].id; });
      el.addEventListener("keydown", e => { if (e.key === "Enter") location.hash = "#/a/" + list[i].id; if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); });
    });
    let sx = null;
    stage.addEventListener("pointerdown", e => { sx = e.clientX; });
    stage.addEventListener("pointerup", e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
    stage.addEventListener("pointercancel", () => { sx = null; });
    $$("[data-role]").forEach(b => b.addEventListener("click", () => { store.set("huxi.role", b.dataset.role); filter(b.dataset.role); }));
    const onR = () => layout(); window.addEventListener("resize", onR); cleanup.push(() => window.removeEventListener("resize", onR));
    filter(role); layout();
  }

  /* ---------- 广场 / 指南 / 帮助 ---------- */
  function square(q) {
    const role = store.get("huxi.role", "全部");
    const draw = (r, kw) => {
      const list = AGENTS.filter(a => (r === "全部" || (a.roles || []).includes(r)) && (!kw || (a.name + a.sub + a.desc).includes(kw)));
      $("#agrid").innerHTML = list.map(a => `<a class="card acard" href="#/a/${esc(a.id)}"><div class="sic">${I(a.icon || "spark")}</div><h3>${esc(a.name)}</h3><p class="muted small">${esc(a.sub || "")}</p><p>${esc(a.desc || "")}</p><div class="chips">${(a.roles || []).map(x => `<span class="badge brand">${esc(x)}</span>`).join("")}${a.custom ? '<span class="badge">新上架</span>' : ""}</div></a>`).join("") || `<div class="empty">${I("search")}<p>没有找到相关智能体</p></div>`;
    };
    app.innerHTML = `<div class="page"><div class="page-h"><div><h2>智能体广场</h2><p class="muted">共 ${AGENTS.length} 个智能体，按岗位或关键词查找</p></div>
      <input class="input" id="kw" placeholder="搜索名称或用途" value="${esc(q)}" style="max-width:280px"></div>
      <div class="chips" role="group" aria-label="岗位筛选">${ROLES.map(r => `<button class="chip" aria-pressed="${r === role}" data-role="${r}">${r}</button>`).join("")}</div>
      <div class="agrid" id="agrid"></div></div>`;
    let cur = role;
    $$("[data-role]").forEach(b => b.addEventListener("click", () => { cur = b.dataset.role; store.set("huxi.role", cur); $$("[data-role]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); draw(cur, $("#kw").value.trim()); }));
    $("#kw").addEventListener("input", e => draw(cur, e.target.value.trim()));
    draw(cur, q);
  }
  function guide() {
    app.innerHTML = `<div class="page"><div class="page-h"><div><h2>使用指南</h2><p class="muted">三步走，患者信息不出院</p></div></div>
      <div class="guide">
        <div class="card"><div class="sic">${I("shield")}</div><h3>先脱敏</h3><p>点“本机脱敏并生成”，姓名、电话、身份证、地址、住院号在你的电脑上被换成 [姓名1]、[电话1] 等占位符。对照表只在当前页面内存里。</p></div>
        <div class="card"><div class="sic">${I("send")}</div><h3>再问 AI</h3><p>只有脱敏后的文字发给模型。服务端再做一次合规复核，出现剂量调整等内容会请你本人确认。</p></div>
        <div class="card"><div class="sic">${I("check")}</div><h3>医护核对</h3><p>结果默认显示占位符，点“还原结果”在本机换回原文。AI 生成内容须由医护人员核对后使用。</p></div>
      </div>
      <div class="card prose"><h3>各智能体怎么用</h3><ul class="ul">${AGENTS.map(a => `<li><a href="#/a/${esc(a.id)}">${esc(a.name)}</a>：${esc(a.desc || a.sub || "")}</li>`).join("")}</ul></div></div>`;
  }
  function help() { app.innerHTML = `<div class="page"><div class="page-h"><h2>帮助中心</h2></div><div class="card prose">${md(CONTENT.help || "暂无内容")}</div></div>`; }

  /* ---------- 工作台公共 ---------- */
  function wbHead(a) {
    return `<a class="back" href="#/">${I("left")}返回货架</a>
      <div class="wb-h"><div class="sic">${I(a.icon || "spark")}</div><div><h2>${esc(a.name)}</h2><p class="muted">${esc(a.sub || "")}${a.desc ? " · " + esc(a.desc) : ""}</p></div><span class="keep">${I("lock")}患者信息不出院</span></div>
      <div class="stats" id="stats"></div>`;
  }
  const STAT_ITEMS = [
    { k: "calls", label: "本次调用（次）", icon: "spark" },
    { k: "ms", label: "平均用时（秒）", icon: "clock", value: avgSec },
    { k: "chars", label: "输出字数", icon: "text" },
    { k: "sens", label: "识别敏感信息（处）", icon: "shield", cls: "green" }
  ];
  const restoreDeep = v => typeof v === "string" ? map.restore(v) : Array.isArray(v) ? v.map(restoreDeep) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, restoreDeep(x)])) : v;
  const T = (s, restored) => restored ? esc(map.restore(s)) : phHTML(s);
  const discl = () => `<p class="discl">${I("info")}<span>${DISCL}</span></p>`;

  function mapCard() {
    return `<section class="card"><div class="card-h"><h3>${I("filetext")}对照表</h3><span class="badge red">${I("lock")}不出本机</span></div>
      <div class="card-b"><div class="tbl-wrap"><table class="maptable"><thead><tr><th>原文内容</th><th>替换内容</th><th>类型</th></tr></thead><tbody id="mapBody"></tbody></table></div>
      <div class="actbar" style="margin-top:14px"><button class="btn pri sm" id="restoreBtn" disabled>${I("undo")}还原结果</button><button class="btn ghost sm" id="clearBtn">${I("trash")}用完清除对照表</button></div></div></section>`;
  }
  function drawMap(items) {
    const b = $("#mapBody"); if (!b) return;
    b.innerHTML = items.length ? items.map(it => `<tr><td>${esc(it.orig)}</td><td><mark class="ph">${esc(it.ph)}</mark></td><td>${esc(it.label)}</td></tr>`).join("") : `<tr><td colspan="3" class="muted">暂无。生成后这里列出本次替换的内容。</td></tr>`;
  }
  function bindMap(state, rerender) {
    drawMap([]);
    $("#restoreBtn").addEventListener("click", () => { state.restored = !state.restored; $("#restoreBtn").innerHTML = state.restored ? I("eye") + "显示占位符" : I("undo") + "还原结果"; rerender(); });
    $("#clearBtn").addEventListener("click", () => {
      map.clear(); state.items = []; state.restored = false; drawMap([]);
      $("#restoreBtn").disabled = true; $("#restoreBtn").innerHTML = I("undo") + "还原结果"; rerender(); toast("对照表已清除，结果无法再还原");
    });
  }
  function afterRun(state, r) {
    state.items = r.items; state.restored = false; drawMap(r.items);
    const rb = $("#restoreBtn"); if (rb) { rb.disabled = !r.items.length; rb.innerHTML = I("undo") + "还原结果"; }
  }

  function workbench(id) {
    const a = AGENTS.find(x => x.id === id);
    if (!a) { app.innerHTML = `<div class="empty" style="min-height:50vh">${I("help")}<p>智能体不存在或已下架</p><a class="btn pri" href="#/">返回货架</a></div>`; return; }
    document.title = a.name + " · 呼吸科智能体超市";
    const L = { redact: wbRedact, sections: wbSections, followup: wbFollowup, handover: wbHandover, edu: wbEdu }[a.layout] || wbSections;
    L(a);
    cleanup.push(statsBar($("#stats"), a.id, STAT_ITEMS));
    cleanup.push(() => { document.title = "呼吸科智能体超市 · 先脱敏 · 再问AI · 医护核对"; });
  }

  /* ---------- Y2 病历脱敏 ---------- */
  const Y2_SAMPLE = "患者张三，男，62岁，因“反复胸闷3天，加重1天”入院。既往高血压病史10年，规律服用降压药。查体：血压160/95mmHg，心率88次/分。建议完善心电图、心脏彩超，给予对症治疗。患者家属联系电话：13812345678，住址：北京市朝阳区建国路88号。";
  function wbRedact(a) {
    app.innerHTML = `<div class="page">${wbHead(a)}
      <div class="cols">
        <div class="col">
          <section class="card"><div class="card-h"><h3>${I("pen")}输入病历</h3><button class="linkbtn small" id="fill">填入示例</button></div>
            <div class="card-b" style="display:grid;gap:12px"><textarea class="textarea" id="inp" style="min-height:200px" placeholder="粘贴病历文本。姓名、电话、地址、住院号等会先在本机替换成占位符。"></textarea>
            <button class="btn pri lg block" id="go">${I("shield")}本机脱敏并生成</button><div class="steps" id="steps">${stepsHTML("")}</div><div id="verdict" hidden></div></div></section>
          <section class="card"><div class="card-h"><h3>${I("send")}实际发给模型的版本</h3><span class="small muted">绿色为占位符</span></div>
            <div class="card-b"><div class="sentbox" id="sent"><span class="muted">点击上方按钮后，这里立即显示脱敏后的文字。</span></div></div></section>
        </div>
        <div class="col">
          <section class="card"><div class="card-h"><h3>${I("filetext")}结果</h3><span id="badge"></span></div>
            <div class="card-b" style="display:grid;gap:12px"><div class="rows" id="out">${["病情要点", "护理关注", "随访关注"].map((t, i) => `<div class="rowi"><div class="ri">${I(["filetext", "heart", "calendar"][i])}</div><b>${t}</b><div class="muted small" style="padding-top:9px">等待生成</div></div>`).join("")}</div>
            <div class="actbar"><button class="btn ghost sm" id="cp" disabled>${I("copy")}复制结果</button></div>${discl()}</div></section>
          ${mapCard()}
        </div></div></div>`;
    const st = { data: null, items: [], restored: false };
    const render = () => {
      if (!st.data) return;
      const d = st.data, rows = [["病情要点", "filetext", d.summary], ["护理关注", "heart", d.nursing], ["随访关注", "calendar", d.followup]];
      $("#out").innerHTML = rows.map(([t, ic, arr]) => `<div class="rowi"><div class="ri">${I(ic)}</div><b>${t}</b><ul>${(arr || []).map(x => `<li>${T(x, st.restored)}</li>`).join("")}</ul></div>`).join("");
    };
    bindMap(st, render);
    $("#fill").addEventListener("click", () => { $("#inp").value = Y2_SAMPLE; });
    $("#go").addEventListener("click", async () => {
      const input = $("#inp").value.trim(); if (!input) return toast("请先输入病历文本");
      const r = await run(a.id, { input }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "脱敏并生成中…", onSent: s => { $("#sent").innerHTML = phHTML(s.input); } });
      if (!r) return;
      st.data = r.data; afterRun(st, r); render();
      $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = false;
    });
    $("#cp").addEventListener("click", () => {
      const d = st.data, f = s => st.restored ? map.restore(s) : s;
      copy([["病情要点", d.summary], ["护理关注", d.nursing], ["随访关注", d.followup]].map(([t, arr]) => t + "\n" + (arr || []).map((x, i) => `${i + 1}. ${f(x)}`).join("\n")).join("\n\n"));
    });
  }

  /* ---------- 文献科研 / 课题申报 / 自定义：复用 Y2 布局 ---------- */
  function wbSections(a) {
    const grant = a.id === "med-grant", research = a.id === "med-research";
    const form = grant ? `<label class="field"><span>研究方向<em class="req">*</em></span><input class="input" id="f_direction" placeholder="例如：慢阻肺急性加重的早期预警"></label>
        <label class="field"><span>已有基础</span><textarea class="textarea" id="f_base" style="min-height:90px" placeholder="团队、前期工作、病例资源、发表情况等"></textarea></label>
        <label class="field"><span>申报类型</span><select class="select" id="f_type">${["院内课题", "市级科研项目", "省自然科学基金", "国家自然科学基金（青年）", "国家自然科学基金（面上）", "卫健委科研项目"].map(x => `<option>${x}</option>`).join("")}</select></label>`
      : `<textarea class="textarea" id="inp" style="min-height:220px" placeholder="${research ? "粘贴论文题目或摘要（中英文均可）" : "输入你的问题或材料"}"></textarea>`;
    app.innerHTML = `<div class="page">${wbHead(a)}
      <div class="cols">
        <div class="col"><section class="card"><div class="card-h"><h3>${I("pen")}${grant ? "填写申报信息" : research ? "粘贴摘要或题目" : "输入"}</h3>${research ? '<button class="linkbtn small" id="fill">填入示例</button>' : ""}</div>
          <div class="card-b" style="display:grid;gap:12px">${form}<button class="btn pri lg block" id="go">${I("spark")}本机脱敏并生成</button><div class="steps" id="steps">${stepsHTML("")}</div><div id="verdict" hidden></div></div></section>
          <section class="card"><div class="card-h"><h3>${I("send")}实际发给模型的版本</h3></div><div class="card-b"><div class="sentbox" id="sent"><span class="muted">生成后显示。</span></div></div></section></div>
        <div class="col"><section class="card"><div class="card-h"><h3>${I("filetext")}结果</h3><span id="badge"></span></div>
          <div class="card-b" style="display:grid;gap:12px"><div id="ttl"></div><div class="rows" id="out"><div class="empty">${I(a.icon || "spark")}<p>填写左侧内容后点击生成</p></div></div>
          <div class="actbar"><button class="btn ghost sm" id="cp" disabled>${I("copy")}复制</button><button class="btn ghost sm" id="wd" disabled>${I("download")}导出 Word</button></div>${discl()}</div></section>
          ${mapCard()}</div></div></div>`;
    const st = { data: null, items: [], restored: false };
    const ICS = ["filetext", "layers", "help", "star"];
    const render = () => {
      if (!st.data) return; const d = st.data;
      $("#ttl").innerHTML = d.title ? `<h3 style="font-size:17px">${T(d.title, st.restored)}</h3>` : "";
      $("#out").innerHTML = (d.sections || []).map((s, i) => `<div class="rowi"><div class="ri">${I(ICS[i % 4])}</div><b>${T(s.h, st.restored)}</b><ul>${(s.items || []).map(x => `<li>${T(x, st.restored)}</li>`).join("")}</ul></div>`).join("");
    };
    bindMap(st, render);
    const fill = $("#fill"); if (fill) fill.addEventListener("click", () => { $("#inp").value = "题目：肺康复训练对慢阻肺急性加重出院患者再入院率的影响：一项随机对照试验。目的：评价出院后 8 周肺康复训练能否降低 1 年内再入院率。方法：纳入 240 例慢阻肺急性加重出院患者，随机分为康复组和常规组。结果：康复组 1 年再入院率 18.3%，常规组 31.7%（P<0.05）。结论：出院后早期肺康复可降低再入院风险。"; });
    $("#go").addEventListener("click", async () => {
      let input = "", fields = {};
      if (grant) { fields = { direction: $("#f_direction").value.trim(), base: $("#f_base").value.trim(), type: $("#f_type").value }; if (!fields.direction) return toast("请填写研究方向"); input = fields.direction; }
      else { input = $("#inp").value.trim(); if (!input) return toast("请先输入内容"); }
      const r = await run(a.id, { input, fields }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "生成中…", onSent: s => { $("#sent").innerHTML = phHTML(grant ? Object.values(s.fields).join("\n") : s.input); } });
      if (!r) return;
      st.data = r.data; afterRun(st, r); render(); $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    const plain = () => { const d = restoreIf(st); return (d.title ? d.title + "\n\n" : "") + (d.sections || []).map(s => s.h + "\n" + (s.items || []).map((x, i) => `${i + 1}. ${x}`).join("\n")).join("\n\n"); };
    $("#cp").addEventListener("click", () => copy(plain()));
    $("#wd").addEventListener("click", () => { const d = restoreIf(st); window.Docx.save(a.name, [d.title ? { p: d.title } : null, ...(d.sections || []).flatMap(s => [{ h: s.h }, { list: s.items || [] }]), { p: DISCL, color: "888888" }].filter(Boolean), a.name + "-" + new Date().toISOString().slice(0, 10)); });
  }
  const restoreIf = st => st.restored ? restoreDeep(st.data) : st.data;

  /* ---------- Y3 出院随访 ---------- */
  const DX = ["慢阻肺急性加重", "社区获得性肺炎", "支气管哮喘", "支气管扩张", "肺结节术后", "间质性肺病", "其他"];
  const AGE = ["18–44 岁", "45–59 岁", "60–74 岁", "75–84 岁", "≥85 岁"];
  const INH = ["无", "噻托溴铵", "布地奈德/福莫特罗", "沙美特罗/氟替卡松", "茚达特罗/格隆溴铵", "沙丁胺醇（按需）", "其他吸入剂"];
  const CO = ["无", "高血压", "冠心病", "糖尿病", "慢性心衰", "骨质疏松", "焦虑抑郁"];
  const ms = (name, opts) => `<div class="ms">${opts.map(o => `<label><input type="checkbox" name="${name}" value="${esc(o)}">${esc(o)}</label>`).join("")}</div>`;
  function wbFollowup(a) {
    app.innerHTML = `<div class="page">${wbHead(a)}
      <div class="cols c37">
        <div class="col"><section class="card"><div class="card-h"><h3>${I("clipboard")}出院信息</h3></div>
          <div class="card-b" style="display:grid;gap:14px">
            <div class="notice warn">${I("alert")}<span>请勿输入姓名、证件号、电话。只选结构化选项即可生成方案。</span></div>
            <label class="field"><span>年龄段</span><select class="select" id="age">${AGE.map((x, i) => `<option ${i === 2 ? "selected" : ""}>${x}</option>`).join("")}</select></label>
            <label class="field"><span>出院诊断<em class="req">*</em></span><select class="select" id="dx">${DX.map(x => `<option>${x}</option>`).join("")}</select></label>
            <div class="field"><span>吸入药物（可多选）</span>${ms("inh", INH)}</div>
            <div class="field"><span>家庭氧疗</span><div class="chips" role="radiogroup"><button class="chip" aria-pressed="false" data-ox="是">是</button><button class="chip" aria-pressed="true" data-ox="否">否</button></div></div>
            <div class="field"><span>合并症（可多选）</span>${ms("co", CO)}</div>
            <label class="field"><span>其他情况（选填，同样先脱敏）</span><textarea class="textarea" id="other" style="min-height:80px" placeholder="例如：独居，子女周末探望"></textarea></label>
            <button class="btn pri lg block" id="go">${I("calendar")}生成随访方案</button><div class="steps" id="steps">${stepsHTML("")}</div><div id="verdict" hidden></div>
          </div></section></div>
        <div class="col"><section class="card"><div class="card-h"><h3 id="ttl">${I("calendar")}随访方案</h3><span id="badge"></span></div>
          <div class="card-b" style="display:grid;gap:16px"><div class="tl" id="tl">${[7, 30, 90].map(d => `<div class="tnode card"><div class="card-h"><b>第 ${d} 天</b><span class="muted small">等待生成</span></div></div>`).join("")}</div><div id="notes"></div>${discl()}</div></section>
          <section class="card" id="rec"><div class="card-h"><h3>${I("note")}随访记录表</h3><div class="actbar noprint"><button class="btn ghost sm" id="addRow">${I("plus")}加一行</button><button class="btn ghost sm" id="wd">${I("download")}导出 Word</button><button class="btn ghost sm" id="pr">${I("print")}打印</button></div></div>
          <div class="tbl-wrap"><table class="tbl recordtbl"><thead><tr>${REC_H.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody id="recBody"></tbody></table></div></section></div></div></div>`;
    let ox = "否";
    $$("[data-ox]").forEach(b => b.addEventListener("click", () => { ox = b.dataset.ox; $$("[data-ox]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }));
    const recRows = [["第 7 天", "电话"], ["第 30 天", "电话"], ["第 90 天", "门诊/电话"]];
    const drawRec = () => { $("#recBody").innerHTML = recRows.map((r, i) => `<tr>${REC_H.map((h, j) => `<td><input data-r="${i}" data-c="${j}" value="${esc(r[j] || "")}" aria-label="${h}"></td>`).join("")}</tr>`).join(""); };
    drawRec();
    $("#recBody").addEventListener("input", e => { const t = e.target; if (t.dataset.r) recRows[+t.dataset.r][+t.dataset.c] = t.value; });
    $("#addRow").addEventListener("click", () => { recRows.push(["", "电话"]); drawRec(); });
    $("#wd").addEventListener("click", () => window.Docx.save("出院随访记录表", [{ p: "诊断：" + $("#dx").value + "　年龄段：" + $("#age").value }, { table: [REC_H, ...recRows.map(r => REC_H.map((_, j) => r[j] || ""))] }, { p: "注：本表不含患者身份信息，身份核对在院内系统完成。", color: "888888" }], "出院随访记录表-" + new Date().toISOString().slice(0, 10)));
    $("#pr").addEventListener("click", () => { document.body.classList.add("print-rec"); window.print(); setTimeout(() => document.body.classList.remove("print-rec"), 500); });
    $("#go").addEventListener("click", async () => {
      const fields = { age: $("#age").value, diagnosis: $("#dx").value, inhalers: $$("[name=inh]:checked").map(x => x.value), oxygen: ox, comorbid: $$("[name=co]:checked").map(x => x.value), other: $("#other").value.trim() };
      const r = await run(a.id, { input: "", fields }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "生成中…" });
      if (!r) return;
      const d = r.data;
      $("#badge").innerHTML = demoBadge(r);
      $("#ttl").innerHTML = I("calendar") + esc(map.restore(d.title || "随访方案"));
      $("#tl").innerHTML = (d.nodes || []).map(n => `<div class="tnode card"><div class="card-h"><b>第 ${esc(n.day)} 天</b><span class="badge brand">${esc(n.focus || "")}</span></div>
        <div class="card-b tgrid"><div><h4>${I("phone")}随访话术要点</h4><ul>${(n.script || []).map(x => `<li>${esc(map.restore(x))}</li>`).join("")}</ul></div>
        <div><h4>${I("help")}必问问题</h4><ul>${(n.questions || []).map(x => `<li>${esc(map.restore(x))}</li>`).join("")}</ul></div>
        <div class="warn"><h4>${I("alert")}预警信号</h4><ul>${(n.warnings || []).map(x => `<li>${esc(map.restore(x))}</li>`).join("")}</ul></div></div></div>`).join("");
      $("#notes").innerHTML = (d.notes || []).length ? `<div class="notice">${I("info")}<ul class="ul">${d.notes.map(x => `<li>${esc(map.restore(x))}</li>`).join("")}</ul></div>` : "";
    });
  }
  const REC_H = ["日期", "随访方式", "症状变化", "用药情况", "预警", "处理", "随访人"];

  /* ---------- Y4 交班（平板） ---------- */
  const GROUPS = [["危重", "#C8372D"], ["新入院", "#2F7FD8"], ["术后", "#B7791F"], ["出院", "#2F855A"]];
  const STATUS = ["重点关注", "密切观察", "观察中", "已稳定"];
  function wbHandover(a) {
    const KEY = "huxi.handover";
    const S = sstore.get(KEY, null) || { beds: [{ bed: "12", group: "危重", status: "重点关注", note: "慢阻肺急性加重，无创通气中，SpO2 88%–92%" }, { bed: "05", group: "新入院", status: "密切观察", note: "社区获得性肺炎，体温 38.6℃，已留痰培养" }, { bed: "21", group: "术后", status: "观察中", note: "肺结节术后第 1 天，胸管引流通畅" }, { bed: "08", group: "出院", status: "已稳定", note: "哮喘控制良好，今日出院，已宣教吸入方法" }], todos: [{ text: "12 床复查血气", when: "今天", done: false }, { text: "05 床追痰培养结果", when: "明天", done: false }] };
    const save = () => sstore.set(KEY, S);
    app.innerHTML = `<div class="page">${wbHead(a)}
      <div class="notice">${I("info")}<span>每床只录床号、分组、要点和状态，不录姓名。本班数据只保存在本机浏览器的会话存储里，关闭浏览器即清除。</span></div>
      <div class="ho">
        <div class="col"><section class="card"><div class="card-h"><h3>${I("bed")}床位情况</h3><button class="btn danger sm" id="clr">${I("trash")}清空本班数据</button></div><div class="card-b" style="display:grid;gap:18px" id="grps"></div></section></div>
        <div class="col">
          <section class="card"><div class="card-h"><h3>${I("check")}待办事项</h3></div><div class="card-b" style="display:grid;gap:8px"><div id="todos"></div>
            <div style="display:flex;gap:8px"><select class="select" id="tw" style="width:90px"><option>今天</option><option>明天</option></select><input class="input" id="tt" placeholder="新增待办，回车添加"></div></div></section>
          <button class="btn pri lg block" id="go">${I("clipboard")}生成交班记录</button><div class="steps" id="steps">${stepsHTML("")}</div><div id="verdict" hidden></div>
          <section class="card"><div class="card-h"><h3>${I("filetext")}交班记录（SBAR）</h3><span id="badge"></span></div>
            <div class="card-b" style="display:grid;gap:12px"><div class="hotext" id="out"><span class="muted">生成后显示。</span></div>
            <div class="actbar"><button class="btn ghost sm" id="cp" disabled>${I("copy")}复制</button><button class="btn ghost sm" id="wd" disabled>${I("download")}导出 Word</button></div>${discl()}</div></section>
        </div></div></div>`;
    const drawBeds = () => {
      $("#grps").innerHTML = GROUPS.map(([g, col]) => `<div class="hogrp"><h4><i style="background:${col}"></i>${g}<span class="muted small">${S.beds.filter(b => b.group === g).length} 床</span><button class="linkbtn small" data-add="${g}" style="margin-left:auto">${I("plus")}添加床位</button></h4>
        ${S.beds.map((b, i) => b.group !== g ? "" : `<div class="bed" data-i="${i}"><input class="input" data-k="bed" value="${esc(b.bed)}" placeholder="床号" aria-label="床号"><select class="select st-${esc(b.status)}" data-k="status" aria-label="状态">${STATUS.map(s => `<option ${s === b.status ? "selected" : ""}>${s}</option>`).join("")}</select><input class="input note" data-k="note" value="${esc(b.note)}" placeholder="要点（不写姓名）" aria-label="要点"><button class="iconbtn" data-del aria-label="删除">${I("x")}</button></div>`).join("")}</div>`).join("");
    };
    const drawTodos = () => { $("#todos").innerHTML = ["今天", "明天"].map(w => `<p class="small muted" style="margin-top:4px">${w}</p>` + (S.todos.map((t, i) => t.when !== w ? "" : `<label class="todo ${t.done ? "done" : ""}"><input type="checkbox" data-t="${i}" ${t.done ? "checked" : ""}><span>${esc(t.text)}</span></label>`).join("") || `<p class="small muted">无</p>`)).join(""); };
    drawBeds(); drawTodos();
    $("#grps").addEventListener("input", e => { const row = e.target.closest(".bed"); if (!row) return; const b = S.beds[+row.dataset.i]; b[e.target.dataset.k] = e.target.value; if (e.target.dataset.k === "status") e.target.className = "select st-" + e.target.value; save(); });
    $("#grps").addEventListener("click", e => {
      const add = e.target.closest("[data-add]"); if (add) { S.beds.push({ bed: "", group: add.dataset.add, status: "观察中", note: "" }); save(); drawBeds(); return; }
      const del = e.target.closest("[data-del]"); if (del) { S.beds.splice(+del.closest(".bed").dataset.i, 1); save(); drawBeds(); }
    });
    $("#todos").addEventListener("change", e => { const i = e.target.dataset.t; if (i != null) { S.todos[+i].done = e.target.checked; save(); drawTodos(); } });
    $("#tt").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.value.trim()) { S.todos.push({ text: e.target.value.trim(), when: $("#tw").value, done: false }); e.target.value = ""; save(); drawTodos(); } });
    $("#clr").addEventListener("click", async () => { if (await modal("<h3>清空本班数据？</h3><p>床位和待办会全部删除。</p>", { okText: "清空" })) { S.beds = []; S.todos = []; sstore.del(KEY); drawBeds(); drawTodos(); $("#out").innerHTML = '<span class="muted">生成后显示。</span>'; } });
    let text = "";
    $("#go").addEventListener("click", async () => {
      const beds = S.beds.filter(b => b.bed || b.note); if (!beds.length) return toast("请先录入床位");
      const r = await run(a.id, { input: "", fields: { beds, todos: S.todos } }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "整理中…" });
      if (!r) return;
      text = map.restore(r.data.text || ""); $("#out").textContent = text; $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    $("#cp").addEventListener("click", () => copy(text));
    $("#wd").addEventListener("click", () => window.Docx.save("护理交班记录", [{ p: new Date().toLocaleString("zh-CN") }, ...text.split("\n").map(l => /^【/.test(l) ? { h2: l } : { p: l })], "交班记录-" + new Date().toISOString().slice(0, 10)));
  }

  /* ---------- Y4 健康宣教（手机） ---------- */
  const EDU_DX = ["慢阻肺", "支气管哮喘", "社区获得性肺炎", "支气管扩张", "肺结节术后", "间质性肺病"];
  const EDU_DEMO = { title: "慢阻肺患者：学会缩唇呼吸", intro: "缩唇呼吸能减慢呼气、减少气体滞留，缓解气短。每天练 3–4 次，每次 10–15 分钟。", steps: [{ title: "用鼻子慢慢吸气", text: "闭上嘴，用鼻子缓慢吸气，心里默数 1、2。", icon: "nose" }, { title: "嘴唇缩成吹口哨状", text: "把嘴唇收拢，像要吹口哨或吹蜡烛一样。", icon: "lips" }, { title: "缓慢呼气", text: "通过缩起的嘴唇慢慢呼气，默数 1、2、3、4，呼气时间是吸气的 2 倍。", icon: "wind" }], tips: ["练习时保持放松，肩膀不要耸起", "气短加重、嘴唇发紫时立即就医", "坚持戒烟，避免二手烟"], qa: [] };
  function wbEdu(a) {
    let form = "步骤卡", aud = "患者", data = EDU_DEMO;
    app.innerHTML = `<div class="page">${wbHead(a)}
      <div class="edu">
        <div class="col"><section class="card"><div class="card-h"><h3>${I("heart")}宣教设置</h3></div><div class="card-b" style="display:grid;gap:16px">
          <label class="field"><span>病种</span><select class="select" id="dx">${EDU_DX.map(x => `<option>${x}</option>`).join("")}</select></label>
          <div class="field"><span>受众</span><div class="chips">${["患者", "家属"].map(x => `<button class="chip" data-aud="${x}" aria-pressed="${x === aud}">${x}</button>`).join("")}</div></div>
          <div class="field"><span>形式</span><div class="chips">${["步骤卡", "短文", "问答"].map(x => `<button class="chip" data-form="${x}" aria-pressed="${x === form}">${x}</button>`).join("")}</div></div>
          <label class="field"><span>补充要求（选填）</span><input class="input" id="extra" placeholder="例如：字大一些，适合老年人"></label>
          <button class="btn pri lg block" id="go">${I("spark")}生成宣教内容</button><div class="steps" id="steps">${stepsHTML("")}</div><div id="verdict" hidden></div>
          <div class="actbar"><button class="btn ghost sm" id="png">${I("image")}保存为图片</button><button class="btn ghost sm" id="cp">${I("copy")}复制文字</button><span id="badge"><span class="badge brand">内置示例：缩唇呼吸</span></span></div>${discl()}
        </div></section></div>
        <div class="phone" aria-label="手机预览"><div class="phone-in"><div class="phone-bar"><span>9:41</span><span>●●● 5G</span></div><div class="ecard" id="ecard"></div></div></div>
      </div></div>`;
    const draw = () => {
      const d = data;
      const body = form === "问答" ? (d.qa && d.qa.length ? d.qa : d.steps.map(s => ({ q: s.title + "？", a: s.text }))).map(x => `<div class="estep" style="grid-template-columns:1fr"><div><h4>问：${esc(x.q)}</h4><p>答：${esc(x.a)}</p></div></div>`).join("")
        : form === "短文" ? `<div class="estep" style="grid-template-columns:1fr"><p style="font-size:14px;line-height:1.9">${d.steps.map((s, i) => `${["第一", "第二", "第三", "第四", "第五"][i] || "然后"}，${esc(s.title)}：${esc(s.text)}`).join("<br>")}</p></div>`
        : d.steps.map((s, i) => `<div class="estep"><div class="en"><b>${i + 1}</b>${I(window.Icons.has(s.icon) ? s.icon : "check")}</div><div><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p></div></div>`).join("");
      $("#ecard").innerHTML = `<div class="eh"><h3>${esc(d.title)}</h3><p>${esc(d.intro || "")}</p></div>${body}${(d.tips || []).length ? `<div class="etips"><b>注意</b><ul>${d.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}<p class="small muted" style="text-align:center">呼吸科 · 健康宣教</p>`;
    };
    draw();
    $$("[data-aud]").forEach(b => b.addEventListener("click", () => { aud = b.dataset.aud; $$("[data-aud]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }));
    $$("[data-form]").forEach(b => b.addEventListener("click", () => { form = b.dataset.form; $$("[data-form]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); draw(); }));
    $("#go").addEventListener("click", async () => {
      const fields = { disease: $("#dx").value, audience: aud, form, extra: $("#extra").value.trim() };
      const r = await run(a.id, { input: "", fields }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "生成中…" });
      if (!r) return;
      data = restoreDeep(r.data); if (!Array.isArray(data.steps)) data.steps = []; draw(); $("#badge").innerHTML = demoBadge(r);
    });
    $("#cp").addEventListener("click", () => copy([data.title, data.intro, ...data.steps.map((s, i) => `${i + 1}. ${s.title}：${s.text}`), ...(data.tips || []).map(t => "· " + t)].filter(Boolean).join("\n")));
    $("#png").addEventListener("click", () => eduPNG(data).catch(() => toast("图片生成失败")));
  }

  /* canvas 导出手机竖版步骤卡 PNG（1080 宽） */
  async function eduPNG(d) {
    const W = 1080, P = 72, cv = document.createElement("canvas"), g = cv.getContext("2d");
    const font = (s, w) => `${w || 400} ${s}px "PingFang SC","Microsoft YaHei",sans-serif`;
    const wrap = (text, size, w, maxW) => { g.font = font(size, w); const lines = []; let cur = ""; for (const ch of String(text || "")) { if (g.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch; } if (cur) lines.push(cur); return lines; };
    const icon = name => new Promise(res => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#12A39A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${window.Icons.paths[name] || window.Icons.paths.check}</svg>`); });
    const titleL = wrap(d.title, 60, 800, W - P * 2 - 40), introL = wrap(d.intro, 34, 400, W - P * 2 - 40);
    const steps = d.steps.map(s => ({ s, t: wrap(s.title, 40, 700, W - P * 2 - 220), x: wrap(s.text, 32, 400, W - P * 2 - 220) }));
    const tips = (d.tips || []).map(t => wrap("· " + t, 30, 400, W - P * 2 - 60));
    const headH = 80 + titleL.length * 76 + introL.length * 50 + 40;
    const stepH = steps.map(o => Math.max(200, 60 + o.t.length * 54 + o.x.length * 46));
    const tipsH = tips.length ? 90 + tips.flat().length * 44 : 0;
    const H = P + headH + 40 + stepH.reduce((a, b) => a + b + 28, 0) + tipsH + 160;
    cv.width = W; cv.height = H;
    g.fillStyle = "#F4FBFA"; g.fillRect(0, 0, W, H);
    const rr = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
    const grad = g.createLinearGradient(P, P, W - P, P + headH); grad.addColorStop(0, "#2BC0B4"); grad.addColorStop(1, "#0C8A82");
    rr(P, P, W - P * 2, headH, 40, grad);
    let y = P + 100; g.fillStyle = "#fff"; g.font = font(60, 800); titleL.forEach(l => { g.fillText(l, P + 44, y); y += 76; });
    g.font = font(34); g.globalAlpha = .92; introL.forEach(l => { g.fillText(l, P + 44, y); y += 50; }); g.globalAlpha = 1;
    y = P + headH + 40;
    for (let i = 0; i < steps.length; i++) {
      const o = steps[i], h = stepH[i];
      g.save(); g.shadowColor = "rgba(16,92,88,.12)"; g.shadowBlur = 30; g.shadowOffsetY = 10; rr(P, y, W - P * 2, h, 36, "#fff"); g.restore();
      rr(P + 32, y + (h - 140) / 2, 140, 140, 36, "#E3F5F3");
      const img = await icon(o.s.icon); if (img) g.drawImage(img, P + 54, y + (h - 140) / 2 + 22, 96, 96);
      g.beginPath(); g.arc(P + 40, y + (h - 140) / 2 + 8, 26, 0, Math.PI * 2); g.fillStyle = "#12A39A"; g.fill();
      g.fillStyle = "#fff"; g.font = font(30, 800); g.textAlign = "center"; g.fillText(String(i + 1), P + 40, y + (h - 140) / 2 + 19); g.textAlign = "left";
      let ty = y + (h - (o.t.length * 54 + o.x.length * 46)) / 2 + 42;
      g.fillStyle = "#17343A"; g.font = font(40, 700); o.t.forEach(l => { g.fillText(l, P + 210, ty); ty += 54; });
      g.fillStyle = "#3E5C61"; g.font = font(32); o.x.forEach(l => { g.fillText(l, P + 210, ty); ty += 46; });
      y += h + 28;
    }
    if (tips.length) {
      rr(P, y, W - P * 2, tipsH, 30, "#FDF4E1"); let ty = y + 60; g.fillStyle = "#7A5212"; g.font = font(34, 700); g.fillText("注意", P + 32, ty); ty += 50; g.font = font(30);
      tips.flat().forEach(l => { g.fillText(l, P + 32, ty); ty += 44; }); y += tipsH;
    }
    g.fillStyle = "#6F8A8E"; g.font = font(26); g.textAlign = "center"; g.fillText("呼吸科 · 健康宣教　内容须经医护人员核对", W / 2, H - 70);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    window.Core.download(blob, (d.title || "健康宣教").replace(/[\\/:*?"<>|]/g, "") + ".png");
  }

  boot();
})();
