/* 关员智能体超市 · 前台单页（hash 路由）：首页 H1、知识库、网关 H2、H3 四个助手、手机 H4 */
(function () {
  "use strict";
  const { $, $$, esc, store, sstore, api, toast, copy, map, bump, stats } = window.Core;
  const { run, demoBadge, statsBar, avgSec, md, stepsHTML } = window.Flow;
  const I = (n, c) => window.Icons.icon(n, c);
  const app = $("#app");
  const DISCL = "仅处理公开材料。涉密、内部敏感信息及个人信息不得输入。AI 结果须经本人审核。";
  const ROLES = ["全部", "现场关员", "综合岗", "宣讲岗", "调研岗"];
  const LINKS = { aibank: "https://aimart.app.tokenone.work/app#ind/bank", huxi: "https://huxi.app.tokenone.work/", jianglian: "https://jianglian.app.tokenone.work/" };
  let AGENTS = [], CONTENT = {}, RULES = window.DEFAULT_RULES, cleanup = [], HANDOFF = null;

  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("/sw.js").catch(() => {});

  /* ---------- 顶栏 ---------- */
  $("#logoMk").innerHTML = I("shield");
  $("#sIco").innerHTML = I("search");
  const NAVI = { home: ["home", "首页"], a: ["shield", "网关"], kb: ["book", "知识库"], help: ["help", "帮助"] };
  $$(".mnav a").forEach(a => { const [ic, t] = NAVI[a.dataset.nav]; a.innerHTML = I(ic) + t; });
  $("#searchIn").addEventListener("keydown", e => { if (e.key === "Enter") location.hash = "#/search?q=" + encodeURIComponent(e.target.value.trim()); });

  async function boot() {
    try { AGENTS = (await api("/api/agents")).agents; } catch (e) { AGENTS = []; }
    try { RULES = await window.Core.rules(); } catch (e) { /* 用内置规则 */ }
    try { CONTENT = await api("/api/content"); } catch (e) { CONTENT = {}; }
    window.addEventListener("hashchange", route);
    route();
  }
  function route() {
    cleanup.forEach(f => f()); cleanup = [];
    const h = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = h.split("?"), q = new URLSearchParams(qs || "");
    const nav = path === "/" ? "home" : path.split("/")[1];
    $$("[data-nav]").forEach(a => a.setAttribute("aria-current", (a.dataset.nav === nav && (nav !== "a" || path === "/a/cus-gate")) ? "page" : "false"));
    window.scrollTo(0, 0);
    if (path === "/") return home();
    if (path === "/search") return search(q.get("q") || "");
    if (path === "/kb") return kbPage(q.get("doc"));
    if (path === "/help") return help();
    const m = path.match(/^\/a\/([\w-]+)$/);
    if (m) return workbench(m[1]);
    app.innerHTML = `<div class="empty" style="min-height:50vh">${I("help")}<p>页面不存在</p><a class="btn pri" href="#/">返回首页</a></div>`;
  }

  /* ---------- H1 首页 ---------- */
  const MAP = [
    "      ######  ###          ####  #########      ",
    "   ############  #       ## ################## #",
    "  ##############        #### ###################",
    "   ###########         ####### ################ ",
    "    #########          ##### ##################  ",
    "     #######            ###  ###############  #  ",
    "      ####             ######## ###########      ",
    "       ##  #           ##########  ######  ##    ",
    "         #####          #########    ###         ",
    "         #######         ######       #  ###     ",
    "          ######         #####          #####    ",
    "           ####           ###          #######   ",
    "           ###            ##            #  ##    ",
    "           ##                                #   "];
  function heroArt() {
    const dots = []; MAP.forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") dots.push(`<circle cx="${20 + x * 11.6}" cy="${18 + y * 13}" r="2.4"/>`); }));
    const box = (x, y, w, c) => `<rect x="${x}" y="${y}" width="${w}" height="30" rx="2" fill="${c}"/>` + Array.from({ length: Math.floor(w / 9) }, (_, i) => `<line x1="${x + 6 + i * 9}" y1="${y + 4}" x2="${x + 6 + i * 9}" y2="${y + 26}" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`).join("");
    return `<svg viewBox="0 0 600 330" aria-hidden="true">
      <g class="map" opacity=".55">${dots.join("")}</g>
      <g class="float">
        <path d="M486 290V70h10v220M466 70h104v10H466zM556 80v40" stroke="#2C5097" stroke-width="4" fill="none"/><path d="M556 120v24" stroke="#6E7C96" stroke-width="2"/>${box(538, 144, 36, "#D8B15A")}
        ${box(330, 260, 70, "#1F3B73")}${box(402, 260, 70, "#7FA0D6")}${box(330, 228, 70, "#D8B15A")}${box(402, 228, 70, "#2C5097")}${box(366, 196, 70, "#B9C9E6")}
      </g>
      <g>
        <rect x="20" y="268" width="62" height="22" rx="6" fill="#1F3B73"/><path d="M28 268v-14h30l14 14" fill="#2C5097"/><rect x="34" y="257" width="12" height="8" rx="1" fill="#DCE6F7"/>
        ${[90, 162, 234].map((x, i) => `<rect x="${x}" y="278" width="66" height="10" rx="2" fill="#3D4C68"/>${box(x + 2, 248, 62, ["#D8B15A", "#7FA0D6", "#2C5097"][i])}`).join("")}
        ${[30, 70, 100, 146, 172, 218, 244, 290].map(x => `<circle cx="${x}" cy="292" r="5" fill="#16243F"/>`).join("")}
        <line x1="0" y1="298" x2="600" y2="298" stroke="#9DB3DA" stroke-width="3"/>
      </g></svg>`;
  }
  function home() {
    const role = store.get("haiguan.role", "全部");
    app.innerHTML = `<div class="industries" aria-label="行业选择">
        <a href="${LINKS.aibank}"><i>${I("chart")}</i>金融</a><a href="${LINKS.huxi}"><i>${I("hospital")}</i>医疗</a><a href="#/" aria-current="true"><i>${I("shield")}</i>海关</a><a href="${LINKS.jianglian}"><i>${I("wrench")}</i>工匠</a></div>
      <section class="hero"><div><h1>关员智能体超市</h1><p class="slogan">守住保密红线 · 只用公开材料</p>
        <div class="tags"><span>${I("shield")}合规安全</span><span>${I("spark")}高效便捷</span><span>${I("grid")}按需选用</span></div></div>
        <div class="hero-art">${heroArt()}</div></section>
      <section class="shelf" aria-label="智能体货架"><button class="arrow l" aria-label="上一个">${I("left")}</button><button class="arrow r" aria-label="下一个">${I("right")}</button><div class="stage" id="stage"></div></section>
      <div class="roles" role="group" aria-label="岗位筛选">${ROLES.map(r => `<button class="chip" aria-pressed="${r === role}" data-role="${r}">${r}</button>`).join("")}</div>`;
    shelf(role);
  }
  function shelf(role) {
    const stage = $("#stage"); const list = AGENTS.slice(0, 9);
    if (!list.length) { stage.innerHTML = `<div class="empty">${I("grid")}<p>暂时没有上架的智能体</p></div>`; return; }
    stage.innerHTML = list.map((a, i) => `<article class="scard" data-i="${i}" tabindex="0" aria-label="${esc(a.name)}"><div class="sic">${I(a.icon || "spark")}</div><div><h3>${esc(a.name)}</h3><p>${esc(a.sub || "")}</p></div><a class="btn sm" href="#/a/${esc(a.id)}">立即体验 ${I("right")}</a></article>`).join("");
    let c = Math.floor((list.length - 1) / 2);
    const cards = $$(".scard", stage), mob = () => matchMedia("(max-width: 767px)").matches;
    function layout() {
      const w = stage.clientWidth, k = Math.min(1, w / 1180), gap = Math.min(250, (w - 120) / 4.4);
      cards.forEach((el, i) => {
        const d = i - c, ad = Math.abs(d); el.classList.toggle("center", d === 0);
        if (mob()) { el.style.transform = ""; el.style.zIndex = ""; return; }
        const s = (d === 0 ? 1.16 : Math.max(.8, 1 - ad * .06)) * k;
        el.style.transform = `translateX(${d * gap + Math.sign(d) * (ad ? 26 : 0)}px) translateY(${ad * 6}px) translateZ(${-ad * 60}px) rotateY(${-d * 9}deg) scale(${s})`;
        el.style.zIndex = String(20 - ad); el.style.opacity = ad > 3 ? "0" : "";
      });
    }
    const filter = r => { cards.forEach((el, i) => el.classList.toggle("dim", r !== "全部" && !(list[i].roles || []).includes(r))); $$("[data-role]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.role === r))); };
    const go = d => { c = Math.max(0, Math.min(list.length - 1, c + d)); layout(); };
    $(".arrow.l").addEventListener("click", () => go(-1)); $(".arrow.r").addEventListener("click", () => go(1));
    cards.forEach((el, i) => {
      el.addEventListener("click", e => { if (i !== c && !mob()) { e.preventDefault(); c = i; layout(); } else if (!e.target.closest("a")) location.hash = "#/a/" + list[i].id; });
      el.addEventListener("keydown", e => { if (e.key === "Enter") location.hash = "#/a/" + list[i].id; if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); });
    });
    let sx = null;
    stage.addEventListener("pointerdown", e => { sx = e.clientX; });
    stage.addEventListener("pointerup", e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
    stage.addEventListener("pointercancel", () => { sx = null; });
    $$("[data-role]").forEach(b => b.addEventListener("click", () => { store.set("haiguan.role", b.dataset.role); filter(b.dataset.role); }));
    const onR = () => layout(); window.addEventListener("resize", onR); cleanup.push(() => window.removeEventListener("resize", onR));
    filter(role); layout();
  }
  function search(q) {
    const list = AGENTS.filter(a => !q || (a.name + a.sub + a.desc + (a.roles || []).join("")).includes(q));
    app.innerHTML = `<div class="page"><div class="page-h"><div><h2>搜索：${esc(q || "全部")}</h2><p class="muted">共 ${list.length} 个智能体</p></div></div>
      <div class="agrid">${list.map(a => `<a class="card acard" href="#/a/${esc(a.id)}"><div class="sic">${I(a.icon || "spark")}</div><h3>${esc(a.name)}</h3><p class="muted small">${esc(a.sub || "")}</p><p>${esc(a.desc || "")}</p><div class="chips">${(a.roles || []).map(x => `<span class="badge brand">${esc(x)}</span>`).join("")}</div></a>`).join("") || `<div class="empty">${I("search")}<p>没有找到</p></div>`}</div></div>`;
  }
  function help() { app.innerHTML = `<div class="page"><div class="page-h"><h2>使用帮助</h2></div><div class="card prose">${md(CONTENT.help || "暂无内容")}</div></div>`; }

  /* ---------- 知识库 ---------- */
  async function kbPage(docId) {
    app.innerHTML = `<div class="page"><div class="page-h"><div><h2>知识库</h2><p class="muted">管理员上传的公开法规、政策原文，供法规学习和政策宣讲两个助手引用</p></div></div><div id="kbw"><div class="skel" style="width:50%"></div></div></div>`;
    let docs = []; try { docs = (await api("/api/kb")).docs; } catch (e) { $("#kbw").innerHTML = `<div class="notice danger">${I("alert")}<span>知识库暂时无法访问</span></div>`; return; }
    if (docId) {
      const d = docs.find(x => x.id === docId); let t = "";
      try { t = (await api("/api/kb/" + encodeURIComponent(docId) + "/text")).text; } catch (e) { t = "无法读取"; }
      $("#kbw").innerHTML = `<section class="card"><div class="card-h"><h3>${I("doc")}${esc(d ? d.name : docId)}</h3><div class="actbar"><a class="btn gold sm" href="#/a/cus-policy" data-use="${esc(docId)}">用于政策宣讲</a><a class="btn ghost sm" href="#/a/cus-law" data-use="${esc(docId)}">用于法规学习</a><a class="btn ghost sm" href="#/kb">返回列表</a></div></div><div class="card-b"><div class="kbtext">${esc(t)}</div></div></section>`;
    } else {
      $("#kbw").innerHTML = `<div class="kblist">${docs.map(d => `<div class="card kbdoc"><div class="sic">${I("doc")}</div><div><h3 style="font-size:16px">${esc(d.name)} ${d.sample ? '<span class="badge yellow">示例</span>' : ""}</h3><p class="small muted">${esc(d.ext.toUpperCase())} · ${d.chars} 字 · ${esc(String(d.uploadedAt).slice(0, 10))}</p></div>
        <div class="actbar"><a class="btn ghost sm" href="#/kb?doc=${esc(d.id)}">查看原文</a><a class="btn gold sm" href="#/a/cus-policy" data-use="${esc(d.id)}">政策宣讲</a><a class="btn ghost sm" href="#/a/cus-law" data-use="${esc(d.id)}">法规学习</a></div></div>`).join("") || `<div class="empty">${I("book")}<p>知识库还没有文档，请管理员在管理端上传</p></div>`}</div>`;
    }
    $$("[data-use]").forEach(a => a.addEventListener("click", () => { HANDOFF = { kbId: a.dataset.use }; }));
  }

  /* ---------- 工作台公共 ---------- */
  function wbHead(a, local) {
    return `<a class="back" href="#/">${I("left")}返回货架</a>
      <div class="wb-h"><div class="sic">${I(a.icon || "spark")}</div><div><h2>${esc(a.name)}</h2><p class="muted">${esc(a.sub || "")}</p></div><span class="keep ${local ? "local" : ""}">${I(local ? "shield" : "lock")}${local ? "本机运行 · 不上传" : "只用公开材料"}</span></div>
      <div class="stats" id="stats"></div>`;
  }
  const STAT_RUN = [{ k: "calls", label: "本次调用（次）", icon: "spark" }, { k: "ms", label: "平均用时（秒）", icon: "clock", value: avgSec }, { k: "chars", label: "输出字数", icon: "text" }, { k: "red", label: "合规拦截（次）", icon: "stop", cls: "red" }];
  const STAT_GATE = [{ k: "check", label: "本次检查", icon: "search" }, { k: "red", label: "拦截", icon: "stop", cls: "red" }, { k: "yellow", label: "提醒", icon: "alert", cls: "yellow" }, { k: "green", label: "放行", icon: "check", cls: "green" }];
  const discl = () => `<p class="discl">${I("info")}<span>${DISCL}</span></p>`;
  const R = s => esc(map.restore(String(s == null ? "" : s)));

  function workbench(id) {
    const a = AGENTS.find(x => x.id === id);
    if (!a) { app.innerHTML = `<div class="empty" style="min-height:50vh">${I("help")}<p>智能体不存在或已下架</p><a class="btn pri" href="#/">返回货架</a></div>`; return; }
    document.title = a.name + " · 关员智能体超市";
    const L = { gate: wbGate, law: wbLaw, proof: wbProof, policy: wbPolicy, research: wbResearch }[a.layout] || wbGeneric;
    L(a);
    cleanup.push(statsBar($("#stats"), a.id, a.layout === "gate" ? STAT_GATE : STAT_RUN));
    cleanup.push(() => { document.title = "关员智能体超市 · 守住保密红线 · 只用公开材料"; });
  }
  /** 取出网关/知识库交接过来的内容（只用一次） */
  function takeHandoff() { const h = HANDOFF; HANDOFF = null; return h; }

  /* ---------- H2 合规拦截网关（纯本机，不发请求） ---------- */
  const H2_SAMPLE = "请按照布控指令要求，处理XX贸易有限公司的相关业务，风险参数需要特别关注，联系手机号13812345678，尽快完成。";
  function wbGate(a) {
    const targets = AGENTS.filter(x => x.id !== a.id && x.layout !== "gate");
    app.innerHTML = `<div class="page">${wbHead(a, true)}
      <div class="cols gc">
        <div class="col"><section class="card navy"><div class="card-h"><h3>${I("keyboard")}输入</h3><div class="actbar"><button class="linkbtn small" id="fill">填入示例</button><button class="linkbtn small" id="clr">清空</button></div></div>
          <div class="card-b" style="display:grid;gap:14px">
            <div class="hl"><div class="hl-back" id="back" aria-hidden="true"></div><textarea id="inp" spellcheck="false" placeholder="粘贴准备发给 AI 的内容，红色为拦截词、黄色为提醒词，边输入边高亮。" aria-label="待检查内容"></textarea></div>
            <button class="btn pri lg block" id="chk">${I("shield")}本机检查</button>
            <div id="res"></div>
          </div></section></div>
        <div class="col"><section class="card navy"><div class="card-h"><h3>${I("filetext")}判定说明</h3></div><div class="card-b rulecards">
          <div class="rulecard green" data-lv="green">${I("check")}<div><h4>绿色 · 放行</h4><p>内容安全，可正常使用。</p></div></div>
          <div class="rulecard yellow" data-lv="yellow">${I("alert")}<div><h4>黄色 · 本人确认</h4><p>含企业名、个人信息或单证号，确认后脱敏使用。</p></div></div>
          <div class="rulecard red" data-lv="red">${I("stop")}<div><h4>红色 · 拦截</h4><p>内容包含高风险信息，禁止输入任何外网AI。</p></div></div>
          <p class="small muted">判定在浏览器本机完成，不调用模型、不发出网络请求，断网也能用。规则由管理员维护。</p>
        </div></section></div></div>
      <section class="card card-b">${discl()}</section></div>`;
    const inp = $("#inp"), back = $("#back");
    const live = () => { const r = window.Gate.classify(inp.value, RULES); back.innerHTML = window.Core.hitHTML(inp.value, r.hits) + "\n"; back.scrollTop = inp.scrollTop; };
    inp.addEventListener("input", live); inp.addEventListener("scroll", () => { back.scrollTop = inp.scrollTop; });
    new ResizeObserver(() => { back.style.height = inp.offsetHeight + "px"; }).observe(inp);
    $("#fill").addEventListener("click", () => { inp.value = H2_SAMPLE; live(); });
    $("#clr").addEventListener("click", () => { inp.value = ""; live(); $("#res").innerHTML = ""; $$(".rulecard").forEach(c => c.classList.remove("on")); });
    $("#chk").addEventListener("click", () => {
      const text = inp.value.trim(); if (!text) return toast("请先输入内容");
      const r = window.Gate.classify(text, RULES); live();
      bump(a.id, { check: 1, [r.level]: 1 });
      $$(".rulecard").forEach(c => c.classList.toggle("on", c.dataset.lv === r.level));
      const reds = r.hits.filter(h => h.level === "red"), yel = r.hits.filter(h => h.level === "yellow");
      const list = hs => `<ul class="hits">${hs.map(h => `<li><mark class="hit ${h.level}">${esc(h.text)}</mark><span class="muted">${esc(h.reason)}</span></li>`).join("")}</ul>`;
      const send = `<div class="card card-b" style="display:grid;gap:10px;background:var(--surface-2)"><p class="small"><b>发送给哪个助手？</b>发出前会先在本机脱敏，下面是实际会发送的版本：</p><div class="sentbox" id="pv"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><select class="select" id="tgt" style="max-width:240px">${targets.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select><button class="btn gold" id="sendTo">${I("send")}脱敏后带过去</button></div></div>`;
      if (r.level === "red") $("#res").innerHTML = `<div class="conclusion red">${I("alert")}拦截：该内容不得输入任何外网AI</div>${list(reds)}${yel.length ? `<p class="small muted" style="margin-top:8px">另有 ${yel.length} 处提醒：</p>${list(yel)}` : ""}`;
      else if (r.level === "yellow") $("#res").innerHTML = `<div class="conclusion yellow">${I("alert")}提醒：发现需要本人确认的内容<button class="btn gold sm" id="cfm">本人确认后脱敏发送</button></div>${list(yel)}<div id="sendbox" hidden>${send}</div>`;
      else $("#res").innerHTML = `<div class="conclusion green">${I("check")}放行：未发现风险内容<button class="btn ghost sm" id="cfm">发送给助手</button></div><div id="sendbox" hidden>${send}</div>`;
      const cfm = $("#cfm");
      if (cfm) cfm.addEventListener("click", () => {
        $("#sendbox").hidden = false; cfm.disabled = true;
        $("#pv").innerHTML = window.Core.phHTML(window.Redact.redact(text, map.session()).text);
        $("#sendTo").addEventListener("click", () => { HANDOFF = { text, confirmed: true }; location.hash = "#/a/" + $("#tgt").value; });
      });
    });
    const h = takeHandoff(); if (h && h.text) { inp.value = h.text; } live();
  }

  /* ---------- 原文来源（粘贴 / 知识库） ---------- */
  function sourcePicker(el, opts) {
    opts = opts || {};
    el.innerHTML = `<div class="seg" role="group"><button type="button" data-m="paste" aria-pressed="true">粘贴原文</button><button type="button" data-m="kb" aria-pressed="false">从知识库选择</button></div>
      <div data-p="paste"><textarea class="textarea" id="srcText" style="min-height:180px" placeholder="${esc(opts.placeholder || "粘贴公开发布的政策、法规原文（带“第N条”更便于标注出处）")}"></textarea></div>
      <div data-p="kb" hidden><div class="docsel" id="docsel"><div class="skel"></div></div></div>`;
    let mode = "paste", docs = null;
    const setMode = m => { mode = m; $$("[data-m]", el).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.m === m))); $$("[data-p]", el).forEach(p => { p.hidden = p.dataset.p !== m; }); if (m === "kb" && !docs) loadDocs(); };
    async function loadDocs(sel) {
      try { docs = (await api("/api/kb")).docs; } catch (e) { docs = []; }
      $("#docsel", el).innerHTML = docs.map((d, i) => `<label><input type="radio" name="kbdoc" value="${esc(d.id)}" ${(sel ? d.id === sel : i === 0) ? "checked" : ""}>${I("doc")}<span>${esc(d.name)}</span>${d.sample ? '<span class="badge yellow">示例</span>' : ""}</label>`).join("") || '<p class="muted small">知识库为空</p>';
    }
    $$("[data-m]", el).forEach(b => b.addEventListener("click", () => setMode(b.dataset.m)));
    return {
      setText(t) { setMode("paste"); $("#srcText", el).value = t; },
      async useDoc(id) { setMode("kb"); await loadDocs(id); },
      async get() {
        if (mode === "paste") { const t = $("#srcText", el).value.trim(); return { text: t, kbId: "", original: t }; }
        const c = $("input[name=kbdoc]:checked", el); if (!c) return { text: "", kbId: "", original: "" };
        let original = ""; try { original = (await api("/api/kb/" + encodeURIComponent(c.value) + "/text")).text; } catch (e) { /* 校验时按无原文处理 */ }
        return { text: "", kbId: c.value, original };
      }
    };
  }
  /* 条款解析（与服务端 agents/kb.js 一致） */
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const cnNum = s => { if (/^\d+$/.test(s)) return +s; let t = 0, c = 0; for (const ch of s) { if (ch in CN) c = CN[ch]; else if (ch === "十") { t += (c || 1) * 10; c = 0; } else if (ch === "百") { t += (c || 1) * 100; c = 0; } else if (ch === "千") { t += (c || 1) * 1000; c = 0; } } return t + c; };
  function articles(t) {
    const out = [], re = /第([一二三四五六七八九十百千零〇两\d]{1,6})条/g, s = String(t || ""); let m, last = null;
    while ((m = re.exec(s))) { const b = s.slice(Math.max(0, m.index - 1), m.index); if (b && !/[\n\s　。；：:]/.test(b) && m.index !== 0) continue; if (last) last.text = s.slice(last.start, m.index).trim(); last = { n: cnNum(m[1]), label: m[0], start: m.index }; out.push(last); }
    if (last) last.text = s.slice(last.start).trim(); return out;
  }
  const srcNum = s => { const m = String(s || "").match(/第([一二三四五六七八九十百千零〇两\d]{1,6})条/); return m ? cnNum(m[1]) : null; };
  /** 出处标签：在原文里找得到才显示金色，可点击展开条款；找不到显示灰色“未找到出处” */
  function srcTag(source, arts, key) {
    const n = srcNum(source), art = n != null && arts.find(a => a.n === n);
    if (!art) return `<span class="src miss" title="原文中没有这个条款号">${I("info")}未找到出处</span>`;
    return `<button type="button" class="src" data-clause="${key}">${I("doc")}出处：${esc(art.label)}</button><div class="clause" id="cl-${key}" hidden>${esc(art.text.slice(0, 600))}</div>`;
  }
  function bindClauses(root) { $$("[data-clause]", root).forEach(b => b.addEventListener("click", () => { const c = $("#cl-" + b.dataset.clause); c.hidden = !c.hidden; })); }

  function h3Shell(a, leftHTML, title) {
    return `<div class="page">${wbHead(a)}
      <div class="cols c37">
        <div class="col"><section class="card navy"><div class="card-h"><h3>${I("pen")}输入区</h3></div><div class="card-b" style="display:grid;gap:14px">${leftHTML}
          <button class="btn pri lg block" id="go">${I("spark")}${title || "生成内容"}</button><div class="steps" id="steps">${stepsHTML("")}</div><div id="verdict" hidden></div></div></section></div>
        <div class="col"><section class="card navy"><div class="card-h"><h3>${I("filetext")}结果区</h3><div class="actbar"><span id="badge"></span><button class="btn ghost sm" id="cp" disabled style="background:#fff">${I("copy")}复制</button><button class="btn gold sm" id="wd" disabled>${I("download")}导出 Word</button></div></div>
          <div class="card-b" style="display:grid;gap:14px"><div id="out"><div class="empty">${I(a.icon || "spark")}<p>填写左侧内容后点击生成</p></div></div>${discl()}</div></section>
          <div id="extra"></div></div></div></div>`;
  }
  const chips = (name, opts, cur) => `<div class="chips" role="radiogroup">${opts.map(o => `<button type="button" class="chip" data-${name}="${esc(o)}" aria-pressed="${o === cur}">${esc(o)}</button>`).join("")}</div>`;
  function bindChips(name, cb) { $$(`[data-${name}]`).forEach(b => b.addEventListener("click", () => { $$(`[data-${name}]`).forEach(x => x.setAttribute("aria-pressed", String(x === b))); cb(b.dataset[name]); })); }
  async function prepHandoff(sp) { const h = takeHandoff(); if (!h) return null; if (h.kbId) await sp.useDoc(h.kbId); else if (h.text) sp.setText(h.text); return h; }
  const confirmed = (h, text) => !!(h && h.confirmed && h.text === text);

  /* ---------- H3 政策宣讲 ---------- */
  function wbPolicy(a) {
    let aud = "外贸企业", form = "企业问答";
    app.innerHTML = h3Shell(a, `<div class="field"><span>宣讲对象</span>${chips("aud", ["外贸企业", "跨境电商", "个人旅客", "社区群众"], aud)}</div>
      <div class="field"><span>输出形式</span>${chips("form", ["企业问答", "宣讲稿", "一图读懂", "短视频脚本"], form)}</div>
      <div class="field"><span>政策原文</span><div id="sp" style="display:grid;gap:10px"></div></div>`, "生成宣讲内容");
    const sp = sourcePicker($("#sp")); let ho = null; prepHandoff(sp).then(h => { ho = h; });
    let data = null, arts = [];
    bindChips("aud", v => { aud = v; }); bindChips("form", v => { form = v; if (data) draw(); });
    function draw() {
      const d = data, out = $("#out");
      const qa = `<div class="qa">${(d.qa || []).map((x, i) => `<div><h4>${R(x.q)}</h4><p>${R(x.a)}</p>${srcTag(x.source, arts, "q" + i)}</div>`).join("") || '<p class="muted">无</p>'}</div>`;
      const speech = `<div class="speech">${R(d.speech || "（未生成宣讲稿，可切换输出形式后重新生成）")}</div>`;
      const script = (d.script || []).length ? `<div class="tbl-wrap"><table class="tbl script"><thead><tr><th>镜头</th><th>画面</th><th>台词</th></tr></thead><tbody>${d.script.map((s, i) => `<tr><td>${i + 1}</td><td>${R(s.shot)}</td><td>${R(s.line)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">（未生成脚本）</p>';
      const body = form === "宣讲稿" ? speech : form === "短视频脚本" ? script : form === "一图读懂" ? `<p class="muted small">一图读懂见下方横幅，可导出 1600×900 图片。</p>` : qa;
      out.innerHTML = `<h3 style="font-size:18px;margin-bottom:12px">${R(d.title)}</h3>${body}`;
      bindClauses(out);
      const op = d.onepic || {}; const pts = (op.points || []).slice(0, 4);
      $("#extra").innerHTML = pts.length ? `<section class="onepic" id="op"><h3><small>一图读懂</small>${R(op.title || d.title)}</h3><div class="pts">${pts.map(p => `<div class="pt"><i>${I(window.Icons.has(p.icon) ? p.icon : "doc")}</i><span>${R(p.text)}</span></div>`).join("")}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;position:relative;z-index:1;flex-wrap:wrap"><span class="aud">适用对象：${R(op.audience || aud)}</span><button class="btn gold sm" id="png">${I("image")}导出图片 1600×900</button></div></section>` : "";
      const pb = $("#png"); if (pb) pb.addEventListener("click", () => onePNG(d).catch(() => toast("图片生成失败")));
    }
    $("#go").addEventListener("click", async () => {
      const s = await sp.get(); if (!s.text && !s.kbId) return toast("请粘贴政策原文或选择知识库文档");
      const r = await run(a.id, { input: s.text || "（知识库文档）", fields: { audience: aud, form, kbId: s.kbId, text: s.text }, confirm: confirmed(ho, s.text) }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "生成中…" });
      if (!r) return;
      data = r.data; arts = articles(s.original); draw(); $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    const plain = () => { const d = data, f = x => map.restore(String(x || "")); return [f(d.title), ...(form === "宣讲稿" ? [f(d.speech)] : form === "短视频脚本" ? (d.script || []).map((s, i) => `${i + 1}. 【${f(s.shot)}】${f(s.line)}`) : (d.qa || []).map((x, i) => `${i + 1}. 问：${f(x.q)}\n答：${f(x.a)}${srcNum(x.source) != null && arts.some(a => a.n === srcNum(x.source)) ? `（出处：${f(x.source)}）` : ""}`))].join("\n\n"); };
    $("#cp").addEventListener("click", () => copy(plain()));
    $("#wd").addEventListener("click", () => { const d = data, f = x => map.restore(String(x || "")); window.Docx.save(f(d.title), [
      { h: "企业问答" }, ...(d.qa || []).flatMap(x => [{ h2: "问：" + f(x.q) }, { p: "答：" + f(x.a) + (arts.some(a => a.n === srcNum(x.source)) ? `（出处：${f(x.source)}）` : "（未找到出处）") }]),
      ...(d.speech ? [{ h: "宣讲稿" }, ...f(d.speech).split("\n").map(p => ({ p }))] : []),
      ...((d.script || []).length ? [{ h: "短视频脚本" }, { table: [["镜头", "画面", "台词"], ...d.script.map((s, i) => [String(i + 1), f(s.shot), f(s.line)])] }] : []),
      { p: DISCL, color: "888888" }], "政策宣讲-" + new Date().toISOString().slice(0, 10)); });
  }

  /* 一图读懂 PNG（1600×900） */
  async function onePNG(d) {
    const W = 1600, H = 900, cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = W; cv.height = H;
    const font = (s, w) => `${w || 400} ${s}px "PingFang SC","Microsoft YaHei",sans-serif`;
    const wrap = (t, size, w, maxW) => { g.font = font(size, w); const L = []; let c = ""; for (const ch of String(t || "")) { if (g.measureText(c + ch).width > maxW) { L.push(c); c = ch; } else c += ch; } if (c) L.push(c); return L; };
    const icon = (n, col) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="80" height="80" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${window.Icons.paths[n] || window.Icons.paths.doc}</svg>`); });
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#152B57"); bg.addColorStop(.6, "#1F3B73"); bg.addColorStop(1, "#3B66B3"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(216,177,90,.18)"; g.lineWidth = 60; g.beginPath(); g.arc(W - 120, 90, 230, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "rgba(157,179,218,.25)"; MAP.forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") { g.beginPath(); g.arc(860 + x * 14, 560 + y * 16, 3, 0, Math.PI * 2); g.fill(); } }));
    const op = d.onepic || {}, pts = (op.points || []).slice(0, 4), f = x => map.restore(String(x || ""));
    g.fillStyle = "#D8B15A"; g.font = font(30, 800); g.fillText("一 图 读 懂", 110, 130);
    g.fillStyle = "#fff"; let y = 210; wrap(f(op.title || d.title), 64, 800, W - 260).slice(0, 2).forEach(l => { g.font = font(64, 800); g.fillText(l, 110, y); y += 84; });
    const cw = (W - 220 - 3 * 36) / 4, top = 380;
    for (let i = 0; i < pts.length; i++) {
      const x = 110 + i * (cw + 36);
      g.fillStyle = "rgba(255,255,255,.1)"; g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 2; g.beginPath(); g.roundRect(x, top, cw, 330, 28); g.fill(); g.stroke();
      g.fillStyle = "#D8B15A"; g.beginPath(); g.arc(x + cw / 2, top + 90, 56, 0, Math.PI * 2); g.fill();
      const im = await icon(window.Icons.has(pts[i].icon) ? pts[i].icon : "doc", "#152B57"); if (im) g.drawImage(im, x + cw / 2 - 40, top + 50, 80, 80);
      g.fillStyle = "#fff"; g.textAlign = "center"; let ty = top + 200; wrap(f(pts[i].text), 30, 600, cw - 50).slice(0, 4).forEach(l => { g.font = font(30, 600); g.fillText(l, x + cw / 2, ty); ty += 42; }); g.textAlign = "left";
    }
    g.fillStyle = "#DCE6F7"; g.font = font(28); g.fillText("适用对象：" + f(op.audience || ""), 110, 800);
    g.fillStyle = "rgba(220,230,247,.7)"; g.font = font(22); g.fillText("内容依据公开材料生成，须经本人审核。以官方发布为准。", 110, 845);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    window.Core.download(blob, "一图读懂-" + f(op.title || d.title).replace(/[\\/:*?"<>|]/g, "").slice(0, 30) + ".png");
  }

  /* ---------- 法规学习 ---------- */
  function wbLaw(a) {
    app.innerHTML = h3Shell(a, `<div class="field"><span>法规原文</span><div id="sp" style="display:grid;gap:10px"></div></div>`, "提炼要点并出题");
    const sp = sourcePicker($("#sp"), { placeholder: "粘贴公开发布的法规原文（带“第N条”）" }); let ho = null; prepHandoff(sp).then(h => { ho = h; });
    let data = null, arts = [];
    $("#go").addEventListener("click", async () => {
      const s = await sp.get(); if (!s.text && !s.kbId) return toast("请粘贴法规原文或选择知识库文档");
      const r = await run(a.id, { input: s.text || "（知识库文档）", fields: { kbId: s.kbId, text: s.text }, confirm: confirmed(ho, s.text) }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "学习中…" });
      if (!r) return; data = r.data; arts = articles(s.original);
      const d = data, out = $("#out");
      out.innerHTML = `<h3 style="font-size:18px;margin-bottom:12px">${R(d.title || "学习要点")}</h3>
        <div class="qa">${(d.points || []).map((p, i) => `<div><h4 style="display:block">${I("check")} ${R(p.text)}</h4>${srcTag(p.source, arts, "p" + i)}</div>`).join("")}</div>
        ${(d.quiz || []).length ? `<h3 style="font-size:16px;margin:18px 0 10px">自测题</h3><div class="quiz">${d.quiz.map((q, i) => `<div data-q="${i}"><b>${i + 1}. ${R(q.q)}</b>${(q.options || []).map(o => `<button type="button" class="opt" data-ans="${esc(String(o).trim().charAt(0))}">${R(o)}</button>`).join("")}<p class="small muted" hidden>答案 ${esc(q.answer)}。${R(q.explain)}</p>${srcTag(q.source, arts, "z" + i)}</div>`).join("")}</div>` : ""}`;
      bindClauses(out);
      $$("[data-q]", out).forEach(box => { const q = d.quiz[+box.dataset.q]; $$(".opt", box).forEach(b => b.addEventListener("click", () => { $$(".opt", box).forEach(x => x.classList.toggle("right", x.dataset.ans === String(q.answer).trim().charAt(0))); if (b.dataset.ans !== String(q.answer).trim().charAt(0)) b.classList.add("wrong"); $("p", box).hidden = false; })); });
      $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    const f = x => map.restore(String(x || ""));
    $("#cp").addEventListener("click", () => copy([f(data.title), ...(data.points || []).map((p, i) => `${i + 1}. ${f(p.text)}（${f(p.source) || "无出处"}）`), "", "自测题", ...(data.quiz || []).map((q, i) => `${i + 1}. ${f(q.q)}\n${(q.options || []).map(f).join("\n")}\n答案：${f(q.answer)}`)].join("\n")));
    $("#wd").addEventListener("click", () => window.Docx.save(f(data.title || "法规学习"), [{ h: "学习要点" }, { list: (data.points || []).map(p => `${f(p.text)}（${f(p.source) || "无出处"}）`) }, { h: "自测题" }, ...(data.quiz || []).flatMap((q, i) => [{ h2: `${i + 1}. ${f(q.q)}` }, ...(q.options || []).map(o => ({ p: f(o) })), { p: `答案：${f(q.answer)}　${f(q.explain)}`, color: "666666" }]), { p: DISCL, color: "888888" }], "法规学习-" + new Date().toISOString().slice(0, 10)));
  }

  /* ---------- 公文校对 ---------- */
  function wbProof(a) {
    app.innerHTML = h3Shell(a, `<label class="field"><span>公文正文</span><textarea class="textarea" id="doc" style="min-height:300px" placeholder="粘贴需要校对的公文（只处理公开或可公开的内容）"></textarea></label><button type="button" class="linkbtn small" id="fill" style="justify-self:start">填入示例</button>`, "开始校对");
    const h = takeHandoff(); if (h && h.text) $("#doc").value = h.text;
    $("#fill").addEventListener("click", () => { $("#doc").value = "截止目前，我关做为口岸监管部门,持续优化通关流程。其它相关部门(含口岸办)要加强协同，进一步的加强政策宣讲，确保各项措施落地见效。。"; });
    let data = null;
    const drawS = () => {
      const s = data.suggestions || [];
      $("#out").innerHTML = `<p style="margin-bottom:12px">${R(data.summary || "")}</p>${s.length ? `<div class="actbar" style="margin-bottom:10px"><button class="btn gold sm" id="all">全部采纳</button></div>` : ""}<div class="sugg">${s.map((x, i) => `<div class="${x.done ? "done" : ""}"><div><del>${R(x.orig)}</del> → <ins>${R(x.suggest)}</ins></div><p class="small muted">${R(x.reason)}</p>${x.done ? '<span class="badge green">已采纳</span>' : `<button class="btn ghost sm" data-adopt="${i}" style="justify-self:start">${I("check")}采纳</button>`}</div>`).join("") || '<div class="empty">未发现需要修改的地方</div>'}</div>`;
      $$("[data-adopt]").forEach(b => b.addEventListener("click", () => adopt(+b.dataset.adopt)));
      const all = $("#all"); if (all) all.addEventListener("click", () => { s.forEach((_, i) => adopt(i, true)); drawS(); });
    };
    function adopt(i, silent) {
      const x = data.suggestions[i]; if (x.done) return;
      const o = map.restore(x.orig), n = map.restore(x.suggest), t = $("#doc").value;
      if (!t.includes(o)) { if (!silent) toast("原文中已找不到这一句，可能已修改"); return; }
      $("#doc").value = t.replace(o, n); x.done = true; if (!silent) { drawS(); toast("已采纳"); }
    }
    let ho = h;
    $("#go").addEventListener("click", async () => {
      const t = $("#doc").value.trim(); if (!t) return toast("请先粘贴公文");
      const r = await run(a.id, { input: t, confirm: confirmed(ho, t) }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "校对中…" });
      if (!r) return; data = r.data; data.suggestions = data.suggestions || []; drawS(); $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    $("#cp").addEventListener("click", () => copy($("#doc").value));
    $("#wd").addEventListener("click", () => window.Docx.save("公文校对结果", [{ h: "修改后正文" }, ...$("#doc").value.split("\n").map(p => ({ p })), { h: "修改建议" }, { table: [["原句", "建议", "理由", "状态"], ...(data.suggestions || []).map(x => [map.restore(x.orig), map.restore(x.suggest), map.restore(x.reason), x.done ? "已采纳" : "未采纳"])] }, { p: DISCL, color: "888888" }], "公文校对-" + new Date().toISOString().slice(0, 10)));
  }

  /* ---------- 调研写作 ---------- */
  function wbResearch(a) {
    app.innerHTML = h3Shell(a, `<label class="field"><span>调研主题<em class="req">*</em></span><input class="input" id="topic" placeholder="例如：中欧班列通关便利化"></label>
      <label class="field"><span>调研目的</span><input class="input" id="purpose" placeholder="例如：梳理企业诉求，提出优化建议"></label>
      <label class="field"><span>已掌握的公开材料</span><textarea class="textarea" id="mat" style="min-height:160px" placeholder="公开报道、公开统计数据、座谈记录要点（不含内部信息）"></textarea></label>`, "生成提纲与草稿");
    const h = takeHandoff(); if (h && h.text) $("#mat").value = h.text;
    let data = null, ho = h;
    $("#go").addEventListener("click", async () => {
      const fields = { topic: $("#topic").value.trim(), purpose: $("#purpose").value.trim(), materials: $("#mat").value.trim() };
      if (!fields.topic) return toast("请填写调研主题");
      const r = await run(a.id, { input: fields.topic, fields, confirm: confirmed(ho, fields.materials) }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict"), busyText: "撰写中…" });
      if (!r) return; data = r.data;
      $("#out").innerHTML = `<h3 style="font-size:18px;margin-bottom:12px">${R(data.title)}</h3><div class="rows">
        <div class="rowi"><div class="ri">${I("layers")}</div><b>报告提纲</b><ul>${(data.outline || []).map(x => `<li>${R(x)}</li>`).join("")}</ul></div>
        ${(data.sections || []).map(s => `<div class="rowi"><div class="ri">${I("pen")}</div><b>${R(s.h)}</b><p style="padding-top:8px;white-space:pre-wrap">${R(s.draft)}</p></div>`).join("")}
        ${(data.data || []).length ? `<div class="rowi"><div class="ri">${I("chart")}</div><b>建议补充数据</b><ul>${data.data.map(x => `<li>${R(x)}</li>`).join("")}</ul></div>` : ""}</div>`;
      $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    const f = x => map.restore(String(x || ""));
    $("#cp").addEventListener("click", () => copy([f(data.title), "", ...(data.sections || []).map(s => f(s.h) + "\n" + f(s.draft))].join("\n\n")));
    $("#wd").addEventListener("click", () => window.Docx.save(f(data.title), [{ h: "提纲" }, { list: (data.outline || []).map(f) }, ...(data.sections || []).flatMap(s => [{ h: f(s.h) }, ...f(s.draft).split("\n").map(p => ({ p }))]), { h: "建议补充的数据" }, { list: (data.data || []).map(f) }, { p: DISCL, color: "888888" }], "调研报告-" + new Date().toISOString().slice(0, 10)));
  }

  /* ---------- 后台新增的自定义智能体 ---------- */
  function wbGeneric(a) {
    app.innerHTML = h3Shell(a, `<textarea class="textarea" id="inp" style="min-height:220px" placeholder="输入公开材料或问题"></textarea>`);
    let data = null;
    $("#go").addEventListener("click", async () => {
      const t = $("#inp").value.trim(); if (!t) return toast("请先输入内容");
      const r = await run(a.id, { input: t }, { button: $("#go"), steps: $("#steps"), verdict: $("#verdict") });
      if (!r) return; data = r.data;
      $("#out").innerHTML = `<h3 style="font-size:18px;margin-bottom:12px">${R(data.title || "")}</h3><div class="rows">${(data.sections || []).map(s => `<div class="rowi"><div class="ri">${I("filetext")}</div><b>${R(s.h)}</b><ul>${(s.items || []).map(x => `<li>${R(x)}</li>`).join("")}</ul></div>`).join("")}</div>`;
      $("#badge").innerHTML = demoBadge(r); $("#cp").disabled = $("#wd").disabled = false;
    });
    const f = x => map.restore(String(x || ""));
    $("#cp").addEventListener("click", () => copy([f(data.title), ...(data.sections || []).map(s => f(s.h) + "\n" + (s.items || []).map(f).join("\n"))].join("\n\n")));
    $("#wd").addEventListener("click", () => window.Docx.save(f(data.title || a.name), [...(data.sections || []).flatMap(s => [{ h: f(s.h) }, { list: (s.items || []).map(f) }]), { p: DISCL, color: "888888" }]));
  }

  void sstore; void stats;
  boot();
})();
