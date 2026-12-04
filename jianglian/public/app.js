/* 匠链 Web · 前台单页（hash 路由）
 * J1 干活（拍照 / 按住说话 / 打字 → 本机查保密 → 本机路由到 Skill）· J2 货架 · J3 工作台 · J4 师徒 · J5 驾驶舱 · 我的 · 消息
 * 原文只在本机：路由、红色拦截都在浏览器里完成；发出去的是脱敏后的文字；照片只在本机预览 */
(function () {
  "use strict";
  const { $, $$, esc, store, sstore, api, toast, modal, copy, phHTML, map, check } = window.Core;
  const { run, demoBadge, md } = window.Flow;
  const I = (n, c) => window.Icons.icon(n, c);
  const app = $("#app");
  const DISCL = "以下判断需现场师傅确认。";
  const ROLES = ["一线工人", "班组长", "工匠", "企业管理员"];
  const KIND = { skill: "Skill", agent: "工匠智能体" };
  const EXAMPLES = {
    "jl-weld": ["焊缝冷却后发蓝了怎么办", "钛焊缝有气孔是什么原因", "焊完发现细小裂纹"],
    "jl-grind": ["磨齿机报主轴温度高", "齿面有振纹", "齿形超差怎么排查"],
    "jl-stock": ["TC4 棒材怎么核对材质书", "领料前要查哪些库存"],
    "jl-machining": ["车 TC4 老是粘刀崩刃", "薄壁件加工后变形", "加工表面发蓝"],
    "jl-maint": ["锻压机有异响", "液压站压力不稳还漏油", "加热炉温控跳闸"],
    "jl-process": ["这个月锻件报废率偏高", "能不能减少一个火次", "材料利用率太低"],
    "jl-weldqc": ["焊缝探伤比例怎么定", "同一部位返修两次了", "焊接记录要记哪些"],
    "jl-order": ["2号加热炉温控跳闸，影响今天交期，帮我报修", "这批锻件有 3 件表面裂纹超差，要返修", "早班锻完 40 件，交给机加"]
  };
  let AG = [], META = { shelf: [], userSkills: [], crafts: [], route: [], chains: [], families: [], shops: [] }, CONTENT = {}, ADMIN = false, cleanup = [], PHOTO = null;

  const prof = () => store.get("jl.profile", { name: "刘师傅", shop: "锻造" });
  const role = () => store.get("jl.role", "一线工人");
  const opened = () => store.get("jl.opened", ["jl-forge", "jl-order", "jl-stock", "jl-grind"]);
  const R = s => map.restore(String(s == null ? "" : s));
  const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const fmtT = s => String(s || "").slice(5, 16).replace("T", " ");

  /* ---------- 外壳 ---------- */
  $$("[data-i]").forEach(e => { e.innerHTML = I(e.dataset.i); });
  const roleSel = $("#roleSel");
  roleSel.addEventListener("change", async () => {
    const v = roleSel.value;
    if (v === "企业管理员" && !ADMIN && !(await loginAdmin())) { roleSel.value = role(); return; }
    store.set("jl.role", v); chrome(); toast("已切换为" + v); route();
  });
  async function loginAdmin() {
    const pw = await modal(`<h3>企业管理员验证</h3><p class="small muted" style="margin-bottom:12px">输入管理员密码。连续输错 5 次锁定 15 分钟。</p><input class="input" type="password" id="pw" autocomplete="current-password" placeholder="管理员密码">`, { okText: "验证", collect: m => $("#pw", m).value });
    if (!pw) return false;
    try { await api("/api/jl/role", { body: { password: pw } }); ADMIN = true; return true; }
    catch (e) { toast(e.message); return false; }
  }
  async function ensureAdmin() { if (ADMIN) return true; if (!(await loginAdmin())) return false; store.set("jl.role", "企业管理员"); chrome(); return true; }
  function chrome() {
    const r = role(); roleSel.value = r;
    $("#ava").textContent = (prof().name || "我").slice(0, 1);
    $("[data-admin]").hidden = !(r === "企业管理员" && ADMIN);
  }
  function crumb(parts) {
    $("#crumb").innerHTML = parts.map((p, i) => i === parts.length - 1 ? `<b>${esc(p[0])}</b>` : p[1] ? `<a href="${p[1]}">${esc(p[0])}</a><span>/</span>` : `<span>${esc(p[0])}</span><span>/</span>`).join("");
    document.title = parts[parts.length - 1][0] + " · 匠链";
  }
  async function badges() {
    try {
      const { approvals } = await api("/api/jl/approvals");
      const n = approvals.filter(a => a.status === "pending").length;
      $$("[data-badge]").forEach(b => { b.textContent = n; b.hidden = !n; });
    } catch (e) { /* 离线 */ }
    try {
      const ids = store.get("jl.mySkills", []); if (!ids.length) return;
      const { skills } = await api("/api/jl/skills/status?ids=" + encodeURIComponent(ids.join(",")));
      const seen = store.get("jl.seen", {});
      const n = skills.filter(s => s.status !== "pending" && seen[s.id] !== s.status).length;
      $$("[data-msg]").forEach(b => { b.textContent = n; b.hidden = !n; });
    } catch (e) { /* 离线 */ }
  }

  /* ---------- 数据与路由 ---------- */
  async function boot() {
    try { AG = (await api("/api/agents")).agents; } catch (e) { AG = []; }
    try { META = await api("/api/jl/meta"); } catch (e) { /* 离线时货架为空 */ }
    try { CONTENT = await api("/api/content"); } catch (e) { CONTENT = {}; }
    try { ADMIN = (await api("/api/admin/me")).admin; } catch (e) { ADMIN = false; }
    if (role() === "企业管理员" && !ADMIN) store.set("jl.role", "班组长");
    chrome(); badges();
    window.addEventListener("hashchange", route);
    route();
  }
  function route() {
    cleanup.forEach(f => { try { f(); } catch (e) { /* ignore */ } }); cleanup = [];
    const h = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = h.split("?"); const q = new URLSearchParams(qs || "");
    const nav = path === "/" ? "home" : path.split("/")[1] === "a" || path.split("/")[1] === "s" ? "bench" : path.split("/")[1] === "craft" ? "mentor" : path.split("/")[1];
    $$("[data-nav]").forEach(a => a.setAttribute("aria-current", a.dataset.nav === nav ? "page" : "false"));
    window.scrollTo(0, 0);
    let m;
    if (path === "/") return home();
    if (path === "/shelf") return shelf(q.get("q") || "");
    if (path === "/bench") return bench();
    if (path === "/mentor") return mentor();
    if ((m = path.match(/^\/craft\/([\w-]+)$/))) return mentor(m[1]);
    if (path === "/msg") return msgs();
    if (path === "/me") return me();
    if (path === "/cockpit") return cockpit();
    if (path === "/help") { crumb([["帮助"]]); app.innerHTML = `<section class="card card-b">${md(CONTENT.help || "")}</section>`; return; }
    if ((m = path.match(/^\/a\/([\w-]+)$/))) return workbench(m[1]);
    if ((m = path.match(/^\/s\/([\w-]+)$/))) return workbench(m[1], true);
    crumb([["页面不存在"]]);
    app.innerHTML = `<div class="empty">${I("help")}<p>页面不存在</p><a class="btn pri" href="#/">回到干活</a></div>`;
  }

  /** 货架项：智能体登记信息 + 匠链元数据；user=true 为用户提交并审批上架的 Skill */
  function itemOf(id, user) {
    if (user) {
      const s = META.userSkills.find(x => x.id === id); if (!s) return null;
      return { id: s.id, user: true, kind: "skill", name: s.name, sub: s.process, desc: s.points, icon: "star", author: s.author, version: s.version, chain: s.chain || "", family: s.family || "", examples: s.examples, href: "#/s/" + s.id };
    }
    const a = AG.find(x => x.id === id), m = META.shelf.find(x => x.id === id);
    if (!a || !m) return null;
    return Object.assign({}, a, m, { href: "#/a/" + id });
  }
  const allItems = () => META.shelf.map(s => itemOf(s.id)).filter(Boolean).concat(META.userSkills.map(s => itemOf(s.id, true)));
  const craftOf = id => META.crafts.find(c => c.id === id);

  /** 本机路由：与服务端 knowledge.route 同一算法；文字不出本机 */
  function routeLocal(text) {
    const s = String(text || ""); let best = null, score = 0;
    for (const r of META.route || []) {
      let n = r.keys.filter(w => s.includes(w)).length;
      for (const [re, w] of r.boost || []) { try { if (new RegExp(re, "i").test(s)) n += w; } catch (e) { /* ignore */ } }
      if (n > score) { best = r.id; score = n; }
    }
    return best;
  }

  function card(it, asButton) {
    const tag = asButton ? "button" : "a", attr = asButton ? `type="button" data-open="${esc(it.id)}" data-user="${it.user ? 1 : ""}"` : `href="${it.href}"`;
    const on = opened().includes(it.id);
    return `<${tag} class="ag k-${it.kind}" ${attr}>${it.featured ? `<span class="award" title="工匠认证">${I("trophy")}</span>` : ""}
      <span class="ic">${I(it.icon || "spark")}</span>
      <div><h3>${esc(it.name)}</h3><p>${esc(it.sub || "")}</p>
      <div class="meta"><span>${esc(it.author || "")}</span><span class="ver">${esc(it.version || "")}</span>${it.user ? '<span class="badge yellow">工匠提交</span>' : ""}${asButton && on ? '<span class="badge green">已开通</span>' : ""}</div></div></${tag}>`;
  }
  function ring(n, total) {
    const c = 2 * Math.PI * 46, p = Math.min(1, n / total);
    return `<div class="ring" role="img" aria-label="今日练习 ${n}/${total}"><svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="46" fill="none" stroke="var(--surface-2)" stroke-width="11"/><circle cx="56" cy="56" r="46" fill="none" stroke="var(--accent)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}"/></svg><b class="n">${n}<small>/${total}</small></b></div>`;
  }
  function verdictRed(el, hits) {
    const reds = hits.filter(h => h.level === "red");
    el.hidden = false;
    el.innerHTML = `<div class="verdict red">${I("stop")}<span>含涉密内容，已在本机拦截，没有发出去：${esc([...new Set(reds.map(h => h.reason))].join("；"))}</span></div><ul class="hits">${reds.map(h => `<li><mark class="hit red">${esc(h.text)}</mark><span class="muted">${esc(h.reason)}</span></li>`).join("")}</ul>`;
  }
  /** 选择对话框：buttons=[{v,label,cls}]，返回所选 v，关闭返回 null */
  function choose(html, buttons) {
    return new Promise(resolve => {
      const m = document.createElement("div"); m.className = "modal-mask";
      m.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}<div class="modal-act">${buttons.map(b => `<button class="btn ${b.cls || "ghost"}" data-c="${esc(b.v)}">${esc(b.label)}</button>`).join("")}</div></div>`;
      document.body.appendChild(m);
      const done = v => { choose.vals = {}; m.querySelectorAll("input[id],textarea[id]").forEach(i => { choose.vals[i.id] = i.value; }); m.remove(); document.removeEventListener("keydown", key); resolve(v); };
      const key = e => { if (e.key === "Escape") done(null); };
      document.addEventListener("keydown", key);
      m.addEventListener("click", e => { if (e.target === m) done(null); const b = e.target.closest("[data-c]"); if (b) done(b.dataset.c); });
      const f = m.querySelector(".btn.pri"); if (f) f.focus();
    });
  }
  function draftHTML(fields, restore) { return `<div class="draft">${(fields || []).map(f => `<div><b>${esc(f.k)}</b><span>${restore ? esc(R(f.v)) : phHTML(f.v)}</span></div>`).join("")}</div>`; }
  async function approvalDialog(a) {
    const st = { pending: '<span class="badge yellow">待审批</span>', approved: '<span class="badge green">已通过</span>', rejected: '<span class="badge red">已退回</span>' }[a.status] || "";
    const btns = a.status === "pending" ? [{ v: "reject", label: "退回", cls: "danger" }, { v: "approve", label: "通过", cls: "pri" }] : [{ v: "", label: "关闭", cls: "ghost" }];
    const v = await choose(`<h3>${esc(a.title)} ${st}</h3><p class="small muted" style="margin-bottom:12px">${esc(a.from || "")} · ${esc(fmtT(a.at))}${a.shop ? " · " + esc(a.shop) + "车间" : ""}</p>${draftHTML(a.fields)}<p class="small muted" style="margin-top:10px">单据里的 [客户1]、[设备1] 等是脱敏占位符，原文只在提交人本机。</p>`, btns);
    if (!v) return false;
    if (!(await ensureAdmin())) return false;
    try { await api(`/api/jl/admin/approvals/${encodeURIComponent(a.id)}/${v}`, { body: {} }); toast(v === "approve" ? "已通过" : "已退回"); badges(); return true; }
    catch (e) { toast(e.message); return false; }
  }

  /* ---------- J1 干活 ---------- */
  function home() {
    crumb([["干活"]]);
    const p = prof(), h = new Date().getHours();
    const tod = h < 5 ? "夜里好" : h < 11 ? "早上好" : h < 13 ? "中午好" : h < 18 ? "下午好" : "晚上好";
    const prac = store.get("jl.prac", {}); const done = prac.date === today() ? Object.keys(prac.ans || {}).length : 0;
    app.innerHTML = `<section class="greet"><h1>${esc(p.name)}，${tod}</h1><p>遇到问题了？拍照、说话、打字都行，交给工匠智能体。</p></section>
      <div class="j1">
        <section class="ask" aria-label="提问">
          <div class="trio">
            <button class="side-btn" id="bPhoto" type="button"><i>${I("camera")}</i>拍照</button>
            <button class="talk" id="bTalk" type="button" aria-label="按住说话">${I("mic")}<span>按住说话</span></button>
            <button class="side-btn" id="bType" type="button"><i>${I("keyboard")}</i>打字</button>
          </div>
          <input type="file" id="fPhoto" accept="image/*" capture="environment" hidden>
          <p class="hint" id="hint">按住中间的按钮说话，松开结束</p>
          <div class="ask-box" id="box" hidden>
            <div class="photo" id="photo" hidden></div>
            <label class="sr" for="askIn">问题描述</label>
            <textarea class="textarea" id="askIn" placeholder="说说遇到的情况，比如：TC4 饼材第三火表面出现横向裂纹，温度 820℃"></textarea>
            <div id="askV" hidden></div>
            <div class="ask-row"><button class="btn pri lg" id="askGo" type="button">${I("send")}交给工匠</button><span class="route" id="routeTo"></span></div>
          </div>
          <div class="strip"><span>${I("shield")}查保密</span><b>›</b><span>${I("lock")}脱敏</span><b>›</b><span>${I("user")}工匠作答</span><em>${I("check")}原文不出本机</em></div>
        </section>
        <div class="panel">
          <section class="card"><div class="card-h"><h3>${I("clipboard")}待我审批</h3><span class="dot" id="apN" hidden></span></div><div class="card-b appr" id="apList"><div class="skel"></div></div></section>
          <section class="card card-b prac">${ring(done, 5)}<div><b style="font-size:17px">今日练习</b><p class="small muted">5 道车间情境题，看师傅点评</p><a class="btn pri sm" style="margin-top:10px" href="#/mentor">${done >= 5 ? "看看成绩" : done ? "继续练习" : "去练习"}</a></div></section>
        </div>
      </div>
      <div class="sec-h"><h2>智能助手推荐</h2><a href="#/shelf">去货架看全部</a></div>
      <div class="rec">${["jl-forge", "jl-order", "jl-stock"].map(id => itemOf(id)).filter(Boolean).map(it => card(it)).join("")}</div>`;

    const box = $("#box"), inp = $("#askIn"), hint = $("#hint"), talk = $("#bTalk");
    const show = () => { box.hidden = false; };
    $("#bType").addEventListener("click", () => { show(); inp.focus(); });
    $("#bPhoto").addEventListener("click", () => $("#fPhoto").click());
    $("#fPhoto").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      if (PHOTO) URL.revokeObjectURL(PHOTO); PHOTO = URL.createObjectURL(f);
      drawPhoto($("#photo")); show(); inp.focus();
    });
    if (PHOTO) { drawPhoto($("#photo")); show(); }

    // 按住说话（Web Speech API，zh-CN）；不支持时提示改用打字
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null, base = "";
    const stop = () => { if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } rec = null; } talk.classList.remove("on"); hint.textContent = "语音转文字由浏览器完成，请核对识别出的文字"; };
    talk.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (!SR) { toast("当前浏览器不支持语音，请用打字"); show(); inp.focus(); return; }
      show(); base = inp.value ? inp.value.trim() + " " : "";
      rec = new SR(); rec.lang = "zh-CN"; rec.interimResults = true; rec.continuous = true;
      rec.onresult = ev => { let t = ""; for (const r of ev.results) t += r[0].transcript; inp.value = base + t; onInput(); };
      rec.onerror = ev => { stop(); if (ev.error === "not-allowed" || ev.error === "service-not-allowed") toast("没有麦克风权限，请用打字"); };
      rec.onend = () => talk.classList.remove("on");
      try { rec.start(); talk.classList.add("on"); hint.textContent = "正在听……松开结束"; try { talk.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } } catch (x) { stop(); }
    });
    talk.addEventListener("pointerup", stop); talk.addEventListener("pointercancel", stop);
    talk.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !SR) { e.preventDefault(); toast("当前浏览器不支持语音，请用打字"); show(); inp.focus(); } });
    cleanup.push(stop);

    let tm = 0;
    const onInput = () => { clearTimeout(tm); tm = setTimeout(live, 250); };
    async function live() {
      const t = inp.value.trim(), v = $("#askV"), to = $("#routeTo");
      if (!t) { v.hidden = true; to.textContent = ""; return; }
      const c = await check(t);
      if (c.level === "red") { verdictRed(v, c.hits); to.textContent = ""; return; }
      v.hidden = true;
      const it = itemOf(routeLocal(t) || "jl-forge"); const masked = c.hits.filter(h => h.pii).length;
      to.innerHTML = `将交给 <b>${esc(it ? it.name : "")}</b>${masked ? ` · ${masked} 处内部信息会先脱敏` : ""}`;
    }
    inp.addEventListener("input", onInput);
    $("#askGo").addEventListener("click", async () => {
      const t = inp.value.trim();
      if (!t) { toast(PHOTO ? "照片不上传，请用文字描述缺陷现象" : "先说一句或打几个字"); inp.focus(); return; }
      const c = await check(t);
      if (c.level === "red") return verdictRed($("#askV"), c.hits);
      const id = routeLocal(t) || "jl-forge";
      sstore.set("jl.handoff", { id, text: t });
      location.hash = "#/a/" + id;
    });

    api("/api/jl/approvals").then(({ approvals }) => {
      const pend = approvals.filter(a => a.status === "pending"), n = $("#apN"); if (!n) return;
      n.textContent = pend.length; n.hidden = !pend.length;
      $("#apList").innerHTML = pend.slice(0, 3).map(a => `<button type="button" data-ap="${esc(a.id)}"><b>${esc(a.title)}</b><span>${esc(a.from || "")} · ${esc(fmtT(a.at))}</span></button>`).join("") || `<p class="empty-s">没有待审批的单据</p>`;
      $$("[data-ap]").forEach(b => b.addEventListener("click", async () => { if (await approvalDialog(pend.find(a => a.id === b.dataset.ap))) home(); }));
    }).catch(() => { const l = $("#apList"); if (l) l.innerHTML = `<p class="empty-s">网络不可用</p>`; });
  }
  function drawPhoto(el) {
    el.hidden = false;
    el.innerHTML = `<img src="${PHOTO}" alt="现场照片预览"><div style="flex:1;min-width:0"><b>照片只在本机预览</b><p class="small muted">照片不上传，请用文字描述缺陷现象</p></div><button class="linkbtn" type="button">移除</button>`;
    $("button", el).addEventListener("click", () => { URL.revokeObjectURL(PHOTO); PHOTO = null; el.hidden = true; el.innerHTML = ""; });
  }

  /* ---------- J2 货架 ---------- */
  function shelf(q0) {
    crumb([["货架"]]);
    let q = q0, chain = "全部", fam = "全部";
    app.innerHTML = `<div class="search">${I("search")}<label class="sr" for="q">搜索</label><input class="input" id="q" placeholder="搜智能体、工匠或描述你的问题" value="${esc(q)}" autocomplete="off"></div>
      <div class="filters">
        <div class="fr"><b>产业链</b><div class="chips" id="fC">${["全部"].concat(META.chains).map(c => `<button class="chip" type="button" aria-pressed="${c === chain}" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>
        <div class="fr"><b>岗位族</b><div class="chips" id="fF">${["全部"].concat(META.families).map(c => `<button class="chip" type="button" aria-pressed="${c === fam}" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>
      </div><div id="hintR"></div><div id="secs" style="display:grid;gap:22px"></div>`;
    const draw = () => {
      const s = q.trim(); const best = s ? routeLocal(s) : null;
      const list = allItems().filter(it => (chain === "全部" || it.chain === chain) && (fam === "全部" || it.family === fam) &&
        (!s || [it.name, it.sub, it.desc, it.author].join(" ").includes(s) || it.id === best));
      const bi = best && itemOf(best);
      $("#hintR").innerHTML = s && bi && !bi.name.includes(s) ? `<div class="notice">${I("spark")}<span>按你的描述，最对口的是 <b>${esc(bi.name)}</b>（${esc(bi.author)}）。描述只在本机匹配，没有发出去。</span></div>` : "";
      const sec = (title, arr, sub) => `<section style="display:grid;gap:14px"><div class="sec-h"><h2>${title}</h2><span class="small muted">${sub}</span></div>${arr.length ? `<div class="cards">${arr.map(it => card(it, true)).join("")}</div>` : `<p class="empty-s">没有符合条件的${title}</p>`}</section>`;
      $("#secs").innerHTML = sec("Skill", list.filter(it => it.kind === "skill"), "工匠经验包 · 开通后在工作台使用") + sec("工匠智能体", list.filter(it => it.kind === "agent"), "直接帮你干一件事");
      $$("[data-open]").forEach(b => b.addEventListener("click", () => drawer(itemOf(b.dataset.open, !!b.dataset.user), draw)));
    };
    $("#q").addEventListener("input", e => { q = e.target.value; draw(); });
    const chips = (id, set) => $$("#" + id + " .chip").forEach(c => c.addEventListener("click", () => { $$("#" + id + " .chip").forEach(x => x.setAttribute("aria-pressed", x === c)); set(c.dataset.v); draw(); }));
    chips("fC", v => { chain = v; }); chips("fF", v => { fam = v; });
    draw();
  }
  function drawer(it, after) {
    if (!it) return;
    const cr = craftOf(it.craft);
    const mask = document.createElement("div"); mask.className = "drawer-mask";
    const d = document.createElement("aside"); d.className = "drawer"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", it.name);
    const draw = () => {
      const on = opened().includes(it.id);
      d.innerHTML = `<div class="drawer-h"><span class="ag k-${it.kind}" style="padding:0;border:0;box-shadow:none;display:block;background:none"><span class="ic">${I(it.icon || "spark")}</span></span><div style="min-width:0;flex:1"><h3 style="font-size:19px">${esc(it.name)}</h3><p class="small muted">${esc(it.sub || "")}</p></div><button class="iconbtn" type="button" data-x aria-label="关闭">${I("x")}</button></div>
        <div class="drawer-b"><p>${esc(it.desc || "")}</p>
          <dl class="kvs"><dt>类型</dt><dd>${KIND[it.kind]}${it.user ? "（工匠提交，已审批）" : ""}</dd><dt>作者</dt><dd>${esc(it.author || "")}${cr ? " · " + esc(cr.title) : ""}</dd><dt>版本</dt><dd class="ver">${esc(it.version || "")}</dd><dt>产业链</dt><dd>${esc(it.chain || "—")}</dd><dt>岗位族</dt><dd>${esc(it.family || "—")}</dd></dl>
          ${it.user && it.examples ? `<div class="ex"><b class="small">示例问答</b>${it.examples.map(e => `<div class="small"><b>问：</b>${esc(e.q)}<br><span class="muted">答：${esc(e.a)}</span></div>`).join("")}</div>` : ""}
          <div class="notice">${I("shield")}<span>用的时候先在本机查保密、脱敏，再交给智能体。回答需现场师傅确认。</span></div></div>
        <div class="drawer-f">${on ? `<button class="btn ghost" type="button" data-t>取消开通</button><a class="btn pri" href="${it.href}">${I("play")}进入</a>` : `<button class="btn pri" type="button" data-t>${I("check")}开通</button>`}</div>`;
      $("[data-x]", d).addEventListener("click", close);
      $("[data-t]", d).addEventListener("click", () => {
        const o = opened(); store.set("jl.opened", on ? o.filter(x => x !== it.id) : o.concat(it.id)); toast(on ? "已取消开通" : "已开通，可在工作台使用"); draw(); if (after) after();
      });
      const go = $("a.btn", d); if (go) go.addEventListener("click", close);
    };
    const key = e => { if (e.key === "Escape") close(); };
    function close() { mask.remove(); d.remove(); document.removeEventListener("keydown", key); }
    mask.addEventListener("click", close); document.addEventListener("keydown", key);
    document.body.append(mask, d); draw(); const f = $(".drawer-f .btn", d); if (f) f.focus();
    cleanup.push(close);
  }

  /* ---------- 工作台列表 ---------- */
  function bench() {
    crumb([["工作台"]]);
    const o = opened(); const list = allItems().filter(it => o.includes(it.id));
    app.innerHTML = `<div class="sec-h"><h2>我开通的</h2><a href="#/shelf">去货架开通更多</a></div>
      ${list.length ? `<div class="cards">${list.map(it => card(it)).join("")}</div>` : `<div class="empty">${I("layers")}<p>还没有开通任何 Skill 或智能体</p><a class="btn pri" href="#/shelf">去货架</a></div>`}`;
  }

  /* ---------- J3 工作台 ---------- */
  function plate(it) {
    const cr = craftOf(it.craft);
    return `<section class="plate"><span class="ic">${I(it.icon || "spark")}</span><div style="min-width:0"><h1>${esc(it.name)}</h1><p>${esc(it.author || "")}${cr ? " · " + esc(cr.title) : ""} · <span class="ver">${esc(it.version || "")}</span></p></div>
      <div class="tagx">${[KIND[it.kind], it.chain, it.family].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join("")}</div></section>`;
  }
  function basisHTML(it, text) {
    const cr = craftOf(it.craft);
    return `<div class="basis"><span class="av">${esc((it.author || "匠").slice(0, 1))}</span><div><b>${esc(text || (it.author + "经验 " + it.version))}</b><span>${cr ? esc(cr.title) + " · 从业 " + cr.years + " 年" : "工匠经验整理"}</span></div></div>`;
  }
  function sentHTML(r) {
    const n = r.items.length;
    return `<details class="small"><summary class="muted" style="cursor:pointer">本次发出的内容${n ? `（已在本机脱敏 ${n} 处）` : ""}</summary><p style="margin-top:8px;white-space:pre-wrap">${phHTML(r.sent.input)}</p></details>`;
  }
  function feedback(el) {
    $$("[data-fb]", el).forEach(b => b.addEventListener("click", () => { toast(b.dataset.fb === "up" ? "已记下，谢谢" : "已记下，会转给工匠修订 Skill"); $$("[data-fb]", el).forEach(x => { x.disabled = true; }); }));
  }

  function workbench(id, user) {
    const it = itemOf(id, user);
    if (!it) { crumb([["没找到"]]); app.innerHTML = `<div class="empty">${I("help")}<p>这个 Skill 不存在或已下架</p><a class="btn pri" href="#/shelf">去货架</a></div>`; return; }
    crumb([["货架", "#/shelf"], [KIND[it.kind]], [it.name]]);
    const ho = sstore.get("jl.handoff", null); let pre = "";
    if (ho && ho.id === id) { pre = ho.text; sstore.del("jl.handoff"); }
    if (it.layout === "forge") return forge(it, pre);
    if (it.layout === "order") return order(it, pre);
    return qa(it, pre);
  }

  function forge(it, pre) {
    const MATS = ["TC4", "TA1", "TA2", "TC11", "TA15"], TYPES = ["饼材", "环件", "棒材", "模锻件"], QUICK = ["表面裂纹", "折叠", "过热粗晶", "氧化发脆"];
    const g = { mat: (pre.match(/TC4|TA15|TA1|TA2|TC11/i) || ["TC4"])[0].toUpperCase(), type: (pre.match(/饼材|环件|棒材|模锻件/) || ["饼材"])[0] };
    const t0 = (pre.match(/(\d{3,4})\s*(℃|度)/) || [])[1] || "", f0 = (pre.match(/第\s*(\d)\s*火/) || [])[1] || "";
    app.innerHTML = plate(it) + `<div class="wb">
      <section class="card card-b form" aria-label="诊断信息">
        <div class="field"><span>材料牌号</span><div class="chips" data-g="mat">${MATS.map(m => `<button type="button" class="chip" aria-pressed="${m === g.mat}" data-v="${m}">${m}</button>`).join("")}</div></div>
        <div class="field"><span>锻件类型</span><div class="chips" data-g="type">${TYPES.map(m => `<button type="button" class="chip" aria-pressed="${m === g.type}" data-v="${m}">${m}</button>`).join("")}</div></div>
        <div class="field"><span>工序与参数</span><div class="params">
          <label class="unit"><span class="sr">温度</span><input class="input" id="pT" inputmode="decimal" placeholder="温度" value="${esc(t0)}"><i>℃</i></label>
          <label class="unit"><span class="sr">变形量</span><input class="input" id="pS" inputmode="decimal" placeholder="变形量"><i>%</i></label>
          <label class="unit"><span class="sr">火次</span><input class="input" id="pF" inputmode="numeric" placeholder="第几火" value="${esc(f0)}"><i>火</i></label></div></div>
        <div class="field"><span>缺陷现象<i class="req">*</i></span><div class="chips">${QUICK.map(m => `<button type="button" class="chip" data-q="${m}">${m}</button>`).join("")}</div>
          <textarea class="textarea" id="pD" placeholder="哪个部位、什么形状、多长、什么时候出现">${esc(pre)}</textarea></div>
        <div class="field"><span>现场照片（可选）</span><div id="ph"></div></div>
        <div id="vd" hidden></div>
        <div class="ask-row"><button class="btn pri lg" id="go" type="button">${I("search")}开始诊断</button><div class="steps" id="st"></div></div>
      </section>
      <section class="card card-b" id="res" aria-live="polite"><div class="empty">${I("flame")}<p>填好左边的信息，点“开始诊断”。<br>结果会列出可能原因和排查顺序。</p></div></section></div>`;
    $$("[data-g]").forEach(grp => $$(".chip", grp).forEach(c => c.addEventListener("click", () => { $$(".chip", grp).forEach(x => x.setAttribute("aria-pressed", x === c)); g[grp.dataset.g] = c.dataset.v; })));
    $$("[data-q]").forEach(c => c.addEventListener("click", () => { const t = $("#pD"); t.value = (t.value ? t.value.replace(/\s+$/, "") + "，" : "") + c.dataset.q; t.focus(); }));
    const ph = $("#ph");
    const drawPh = () => { if (PHOTO) drawPhoto(ph); else { ph.innerHTML = `<button class="btn ghost" type="button" id="phB">${I("camera")}拍照或选图（只在本机预览）</button><input type="file" id="phF" accept="image/*" capture="environment" hidden>`; $("#phB").addEventListener("click", () => $("#phF").click()); $("#phF").addEventListener("change", e => { const f = e.target.files[0]; if (!f) return; PHOTO = URL.createObjectURL(f); drawPh(); }); } };
    drawPh();
    $("#go").addEventListener("click", async () => {
      const defect = $("#pD").value.trim();
      if (!defect) { toast(PHOTO ? "照片不上传，请用文字描述缺陷现象" : "请描述缺陷现象"); $("#pD").focus(); return; }
      const fields = { material: g.mat, type: g.type, temp: $("#pT").value.trim(), strain: $("#pS").value.trim(), fire: $("#pF").value.trim(), defect };
      const input = `${g.mat} ${g.type}${fields.temp ? "，温度 " + fields.temp + "℃" : ""}${fields.strain ? "，变形量 " + fields.strain + "%" : ""}${fields.fire ? "，第 " + fields.fire + " 火" : ""}。缺陷：${defect}`;
      const r = await run(it.id, { input, fields, cat: prof().shop }, { button: $("#go"), steps: $("#st"), verdict: $("#vd"), busyText: "诊断中…" });
      if (!r) return;
      const d = r.data, res = $("#res");
      res.innerHTML = `<div style="display:grid;gap:18px">
        <div class="res-h"><h3 style="font-size:18px">诊断结果</h3>${demoBadge(r)}</div>
        <p class="concl">${esc(R(d.conclusion))}</p>
        <div style="display:grid;gap:12px"><div class="res-h"><h4>可能原因</h4><span class="small muted">相对可能性，非统计概率</span></div>
          <div class="causes">${(d.causes || []).map(c => `<div class="cause"><div class="cause-h"><span>${esc(R(c.name))}</span><span class="n">${Number(c.pct) || 0}%</span></div><div class="meter"><i style="width:${Math.max(2, Math.min(100, Number(c.pct) || 0))}%"></i></div>${c.why ? `<p>${esc(R(c.why))}</p>` : ""}</div>`).join("")}</div></div>
        <div style="display:grid;gap:12px"><h4>排查顺序</h4><ol class="olist">${(d.steps || []).map(s => `<li>${esc(R(s))}</li>`).join("")}</ol></div>
        <div class="warnbar">${I("alert")}${DISCL}</div>
        ${basisHTML(it, d.basis || "李师傅经验 v1.2")}
        <div class="ask-row noprint"><button class="btn ghost sm" type="button" id="cp">${I("copy")}复制</button><button class="btn ghost sm" type="button" data-fb="up">${I("check")}有用</button><button class="btn ghost sm" type="button" data-fb="down">${I("alert")}不对</button><button class="btn acc sm" type="button" id="toOrder">${I("clipboard")}起草返修单</button></div>
        ${sentHTML(r)}</div>`;
      feedback(res);
      const plain = () => [R(d.conclusion), "可能原因：", ...(d.causes || []).map(c => `· ${R(c.name)} ${c.pct}%`), "排查顺序：", ...(d.steps || []).map((s, i) => `${i + 1}. ${R(s)}`), DISCL].join("\n");
      $("#cp").addEventListener("click", () => copy(plain()));
      $("#toOrder").addEventListener("click", () => { sstore.set("jl.handoff", { id: "jl-order", text: `${input}\n初步判断：${R(d.conclusion)}\n需要返修` }); location.hash = "#/a/jl-order"; });
    });
  }

  function qa(it, pre) {
    const ex = it.user ? (it.examples || []).map(e => e.q) : EXAMPLES[it.id] || [];
    app.innerHTML = plate(it) + `<div class="wb">
      <section class="card card-b form"><div class="field"><label for="qi">你的问题<i class="req">*</i></label><textarea class="textarea" id="qi" placeholder="说清楚现象、部位、设备或材料，什么时候出现的">${esc(pre)}</textarea></div>
        ${ex.length ? `<div class="chips">${ex.map(e => `<button class="chip" type="button" data-e="${esc(e)}">${esc(e)}</button>`).join("")}</div>` : ""}
        <div id="vd" hidden></div>
        <div class="ask-row"><button class="btn pri lg" id="go" type="button">${I("send")}问${esc((it.author || "工匠").slice(0, 3))}</button><div class="steps" id="st"></div></div></section>
      <section class="card card-b" id="res" aria-live="polite"><div class="empty">${I(it.icon || "spark")}<p>${esc(it.desc || "")}</p></div></section></div>`;
    $$("[data-e]").forEach(c => c.addEventListener("click", () => { $("#qi").value = c.dataset.e; $("#qi").focus(); }));
    $("#go").addEventListener("click", async () => {
      const q = $("#qi").value.trim(); if (!q) { toast("先写下你的问题"); $("#qi").focus(); return; }
      const r = await run(it.user ? "jl-skill" : it.id, { input: q, fields: it.user ? { skillId: it.id } : {}, cat: prof().shop }, { button: $("#go"), steps: $("#st"), verdict: $("#vd"), busyText: "工匠作答中…" });
      if (!r) return;
      const d = r.data, res = $("#res");
      const lst = (h, a) => (a && a.length ? `<div style="display:grid;gap:8px"><h4>${h}</h4><ul class="ul">${a.map(s => `<li>${esc(R(s))}</li>`).join("")}</ul></div>` : "");
      res.innerHTML = `<div style="display:grid;gap:18px"><div class="res-h"><h3 style="font-size:18px">工匠作答</h3>${demoBadge(r)}</div>
        <p class="concl">${esc(R(d.conclusion))}</p>
        ${(d.steps || []).length ? `<div style="display:grid;gap:12px"><h4>怎么做</h4><ol class="olist">${d.steps.map(s => `<li>${esc(R(s))}</li>`).join("")}</ol></div>` : ""}
        ${lst("注意", (d.cautions || []).filter(c => c !== DISCL))}${lst("还要现场确认", d.ask)}
        <div class="warnbar">${I("alert")}${DISCL}</div>${basisHTML(it, d.basis)}
        <div class="ask-row noprint"><button class="btn ghost sm" type="button" id="cp">${I("copy")}复制</button><button class="btn ghost sm" type="button" data-fb="up">${I("check")}有用</button><button class="btn ghost sm" type="button" data-fb="down">${I("alert")}不对</button></div>${sentHTML(r)}</div>`;
      feedback(res);
      $("#cp").addEventListener("click", () => copy([R(d.conclusion), ...(d.steps || []).map((s, i) => `${i + 1}. ${R(s)}`), DISCL].join("\n")));
    });
  }

  function order(it, pre) {
    const KINDS = ["自动判断", "返修单", "报修单", "交接单"]; let kind = "自动判断";
    app.innerHTML = plate(it) + `<div class="wb">
      <section class="card card-b form"><div class="field"><span>单据类型</span><div class="chips" id="ks">${KINDS.map(k => `<button type="button" class="chip" aria-pressed="${k === kind}" data-v="${k}">${k}</button>`).join("")}</div></div>
        <div class="field"><label for="qi">现场情况<i class="req">*</i></label><textarea class="textarea" id="qi" placeholder="什么设备或工件、出了什么问题、什么时候、影不影响交期">${esc(pre)}</textarea></div>
        <div class="chips">${EXAMPLES["jl-order"].map(e => `<button class="chip" type="button" data-e="${esc(e)}">${esc(e.slice(0, 14))}…</button>`).join("")}</div>
        <div class="notice">${I("info")}<span>客户名、工单号、图号、设备编号会先在本机换成占位符。单据提交审批后才生效。</span></div>
        <div id="vd" hidden></div>
        <div class="ask-row"><button class="btn pri lg" id="go" type="button">${I("pen")}起草单据</button><div class="steps" id="st"></div></div></section>
      <section class="card card-b" id="res" aria-live="polite"><div class="empty">${I("clipboard")}<p>说出现场情况，起草返修单、报修单或交接单。</p></div></section></div>`;
    $$("#ks .chip").forEach(c => c.addEventListener("click", () => { $$("#ks .chip").forEach(x => x.setAttribute("aria-pressed", x === c)); kind = c.dataset.v; }));
    $$("[data-e]").forEach(c => c.addEventListener("click", () => { $("#qi").value = c.dataset.e; }));
    $("#go").addEventListener("click", async () => {
      const q = $("#qi").value.trim(); if (!q) { toast("先说说现场情况"); $("#qi").focus(); return; }
      const r = await run(it.id, { input: q, fields: kind === "自动判断" ? {} : { kind }, cat: prof().shop }, { button: $("#go"), steps: $("#st"), verdict: $("#vd"), busyText: "起草中…" });
      if (!r) return;
      const d = r.data, res = $("#res");
      res.innerHTML = `<div style="display:grid;gap:16px"><div class="res-h"><h3 style="font-size:18px">${esc(R(d.title))}</h3>${demoBadge(r)}</div>
        <span class="badge brand" style="justify-self:start">${esc(d.kind || "单据")} · 草稿</span>
        ${draftHTML(d.fields, true)}
        ${(d.steps || []).length ? `<div style="display:grid;gap:10px"><h4>后续流程</h4><ol class="olist">${d.steps.map(s => `<li>${esc(R(s))}</li>`).join("")}</ol></div>` : ""}
        <div class="warnbar">${I("alert")}单据需班组长或企业管理员审批后才生效。</div>
        <div class="ask-row noprint"><button class="btn pri" type="button" id="sub">${I("send")}提交审批</button><button class="btn ghost" type="button" id="cp">${I("copy")}复制</button></div>
        <p class="small muted">提交的是脱敏后的单据（看下方“发出的内容”），审批人看到的是 [设备1]、[客户1] 这样的占位符。</p>${sentHTML(r)}</div>`;
      $("#cp").addEventListener("click", () => copy([R(d.title), ...(d.fields || []).map(f => `${f.k}：${R(f.v)}`)].join("\n")));
      $("#sub").addEventListener("click", async e => {
        e.target.disabled = true;
        try {
          const p = prof(); const j = await api("/api/jl/approvals", { body: { kind: d.kind, title: d.title, fields: d.fields, from: p.name, shop: p.shop } });
          store.set("jl.myAppr", store.get("jl.myAppr", []).concat(j.approval.id).slice(-50));
          toast("已提交审批"); e.target.textContent = "已提交"; badges();
        } catch (x) { e.target.disabled = false; toast(x.message); }
      });
    });
  }

  /* ---------- J4 师徒 ---------- */
  function pick5(qs) {
    const d = today(); const h = s => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
    return qs.slice().sort((a, b) => h(d + a.id) - h(d + b.id)).slice(0, 5);
  }
  function radar(r) {
    const ax = ["工艺", "质量", "安全", "带徒", "创新"], cx = 140, cy = 120, R0 = 86;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [cx + Math.cos(a) * R0 * v, cy + Math.sin(a) * R0 * v]; };
    const poly = v => ax.map((_, i) => pt(i, typeof v === "number" ? v : (v[ax[i]] || 0) / 100).map(n => n.toFixed(1)).join(",")).join(" ");
    return `<svg class="radar" viewBox="0 0 280 240" role="img" aria-label="五维能力：${ax.map(a => a + (r[a] || 0)).join("，")}">
      ${[.25, .5, .75, 1].map(s => `<polygon points="${poly(s)}" fill="none" stroke="var(--line)" stroke-width="1"/>`).join("")}
      ${ax.map((_, i) => { const [x, y] = pt(i, 1); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line)"/>`; }).join("")}
      <polygon points="${poly(r)}" fill="rgba(46,94,75,.22)" stroke="var(--brand)" stroke-width="2.2" stroke-linejoin="round"/>
      ${ax.map((a, i) => { const [x, y] = pt(i, (r[a] || 0) / 100); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="var(--accent)"/>`; }).join("")}
      ${ax.map((a, i) => { const [x, y] = pt(i, 1.2); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${a} ${r[a] || 0}</text>`; }).join("")}</svg>`;
  }
  async function mentor(sel) {
    crumb([["师徒"]]);
    app.innerHTML = `<div class="j4"><section class="card" id="prac"><div class="card-b"><div class="skel"></div></div></section><section class="card" id="crafts"></section></div>`;
    let qs = [], reviews = [];
    try { qs = (await api("/api/jl/quiz")).questions; reviews = (await api("/api/jl/reviews")).reviews; } catch (e) { $("#prac").innerHTML = `<div class="empty">${I("alert")}<p>${esc(e.message)}</p></div>`; }
    const five = pick5(qs);
    let st = store.get("jl.prac", {}); if (st.date !== today()) st = { date: today(), ans: {}, sent: false };
    const save = () => store.set("jl.prac", st);
    const isCraft = role() === "工匠";
    let cur = Math.max(0, five.findIndex(q => st.ans[q.id] == null));

    function revHTML(qid) {
      const rs = reviews.filter(r => r.qid === qid).slice(-3).reverse();
      return rs.map(r => `<div class="review"><b class="small">${I("user")} ${esc(r.craft || "师傅")}点评</b>${r.text ? `<p>${esc(r.text)}</p>` : ""}${r.audio ? `<audio controls preload="none" src="/api/jl/audio/${esc(r.audio)}"></audio><span class="small muted">语音 ${r.sec || ""} 秒</span>` : ""}</div>`).join("");
    }
    function drawQ() {
      const el = $("#prac");
      if (!five.length) { el.innerHTML = `<div class="empty">${I("book")}<p>题库是空的，请企业管理员导入题目</p></div>`; return; }
      const answered = five.filter(q => st.ans[q.id] != null).length;
      const dots = `<div class="qdots" aria-label="进度 ${answered}/5">${five.map((q, i) => `<i class="${st.ans[q.id] == null ? (i === cur ? "cur" : "") : st.ans[q.id] === q.answer ? "ok" : "bad"}"></i>`).join("")}</div>`;
      if (answered >= 5 && cur >= 5) {
        const right = five.filter(q => st.ans[q.id] === q.answer).length;
        if (!st.sent) { st.sent = true; save(); api("/api/jl/practice/done", { body: { correct: right } }).catch(() => {}); }
        el.innerHTML = `<div class="card-h"><h3>${I("trophy")}今日练习完成</h3>${dots}</div><div class="card-b" style="display:grid;gap:16px;justify-items:center;text-align:center">${ring(right, 5)}<p>答对 <b class="n" style="font-size:22px">${right}</b> 题。${right === 5 ? "全对，明天继续！" : "错题看看师傅点评，明天再来。"}</p>
          <div class="list" style="width:100%;text-align:left">${five.map((q, i) => `<button class="li" type="button" data-rv="${i}" style="border:0;cursor:pointer;text-align:left"><span class="badge ${st.ans[q.id] === q.answer ? "green" : "red"}">${st.ans[q.id] === q.answer ? "对" : "错"}</span><div><b>${esc(q.stem.slice(0, 40))}…</b></div></button>`).join("")}</div></div>`;
        $$("[data-rv]", el).forEach(b => b.addEventListener("click", () => { cur = +b.dataset.rv; drawQ(); }));
        return;
      }
      const q = five[cur], a = st.ans[q.id], done = a != null;
      el.innerHTML = `<div class="card-h"><h3>${I("book")}今日练习 <span class="n" style="color:var(--accent)">${cur + 1}/5</span></h3>${dots}</div>
        <div class="card-b" style="display:grid;gap:16px"><div style="display:flex;gap:8px;flex-wrap:wrap"><span class="badge brand">${esc(q.kind || "情境题")}</span>${q.skill && itemOf(q.skill) ? `<span class="badge">${esc(itemOf(q.skill).name)}</span>` : ""}</div>
        <p class="stem">${esc(q.stem)}</p>
        <div class="opts">${q.options.map((o, i) => `<button class="opt ${done ? (i === q.answer ? "ok" : i === a ? "bad" : "") : ""}" type="button" data-o="${i}" ${done ? "disabled" : ""}><i>${"ABCD"[i]}</i>${esc(o)}</button>`).join("")}</div>
        ${done ? `<div class="notice ${a === q.answer ? "" : "warn"}">${I(a === q.answer ? "check" : "alert")}<span><b>${a === q.answer ? "答对了。" : "答错了。"}</b>${esc(q.explain || "")}</span></div>${revHTML(q.id)}` : `<button class="btn ghost" type="button" id="vAns">${I("mic")}语音作答（说“选 B”或说出答案）</button>`}
        <div class="ask-row">${cur > 0 ? `<button class="btn ghost" type="button" id="prev">${I("left")}上一题</button>` : ""}${done ? `<button class="btn pri" type="button" id="next">${cur < 4 ? "下一题" : "看成绩"}${I("right")}</button>` : ""}${isCraft ? `<button class="btn acc sm" type="button" id="rec" style="margin-left:auto">${I("mic")}给这题录点评</button>` : ""}</div></div>`;
      $$("[data-o]", el).forEach(b => b.addEventListener("click", () => { st.ans[q.id] = +b.dataset.o; save(); drawQ(); }));
      const nx = $("#next", el); if (nx) nx.addEventListener("click", () => { const n = five.findIndex((x, i) => i > cur && st.ans[x.id] == null); cur = n >= 0 ? n : five.every(x => st.ans[x.id] != null) ? 5 : five.findIndex(x => st.ans[x.id] == null); drawQ(); });
      const pv = $("#prev", el); if (pv) pv.addEventListener("click", () => { cur--; drawQ(); });
      const va = $("#vAns", el); if (va) va.addEventListener("click", () => voiceAnswer(q, i => { st.ans[q.id] = i; save(); drawQ(); }));
      const rb = $("#rec", el); if (rb) rb.addEventListener("click", () => recordReview(q, r => { reviews.push(r); drawQ(); }));
    }
    drawQ();

    const crafts = META.crafts; let cs = sel && craftOf(sel) ? sel : (crafts[0] || {}).id;
    function drawC() {
      const c = craftOf(cs); const el = $("#crafts");
      if (!c) { el.innerHTML = ""; return; }
      const own = META.shelf.filter(s => s.craft === c.id).map(s => itemOf(s.id)).filter(Boolean);
      el.innerHTML = `<div class="card-h"><h3>${I("users")}工匠档案</h3><span class="small muted">演示人物</span></div><div class="card-b" style="display:grid;gap:16px">
        <div class="crafts">${crafts.map(x => `<button class="craft" type="button" aria-pressed="${x.id === cs}" data-c="${esc(x.id)}"><span class="av">${esc(x.name.slice(0, 1))}</span><div><b>${esc(x.name)}</b><br><span>${esc(x.trade)} · ${esc(x.shop)}车间</span></div><span class="badge">${x.years} 年</span></button>`).join("")}</div>
        <div style="display:grid;justify-items:center">${radar(c.radar || {})}</div>
        <div class="kv"><div><b class="n">${(c.metrics.calls || 0).toLocaleString()}</b><span>经验被调用</span></div><div><b class="n">${c.metrics.apprentices || 0}</b><span>带过的徒弟</span></div><div><b class="n">${c.metrics.likes || 0}</b><span>“有用”反馈</span></div></div>
        ${own.length ? `<div style="display:grid;gap:8px"><h4>${esc(c.name)}的 Skill 与智能体</h4><div class="list">${own.map(it => `<a class="li" href="${it.href}" style="text-decoration:none;color:inherit"><span class="ic" style="color:var(--brand)">${I(it.icon)}</span><div><b>${esc(it.name)}</b><span>${esc(it.sub)}</span></div><span class="ver small">${esc(it.version)}</span></a>`).join("")}</div></div>` : ""}</div>`;
      $$("[data-c]", el).forEach(b => b.addEventListener("click", () => { cs = b.dataset.c; drawC(); }));
    }
    drawC();
  }
  function voiceAnswer(q, done) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast("当前浏览器不支持语音，请直接点选答案");
    const rec = new SR(); rec.lang = "zh-CN"; rec.interimResults = false;
    toast("请说出答案……", 2600);
    rec.onresult = ev => {
      const t = ev.results[0][0].transcript.replace(/\s/g, "");
      let i = -1; const m = t.match(/[选择是]?([ABCDabcd]|[一二三四]|[1-4])/);
      if (m) i = "ABCD".indexOf(m[1].toUpperCase()) >= 0 ? "ABCD".indexOf(m[1].toUpperCase()) : "一二三四".indexOf(m[1]) >= 0 ? "一二三四".indexOf(m[1]) : +m[1] - 1;
      if (i < 0 || i >= q.options.length) { const sc = q.options.map(o => [...o].filter(ch => t.includes(ch)).length); const b = Math.max(...sc); if (b >= 2) i = sc.indexOf(b); }
      if (i < 0 || i >= q.options.length) return toast("没听清：“" + t + "”，请直接点选");
      toast("听到：" + t); done(i);
    };
    rec.onerror = e => toast(e.error === "not-allowed" ? "没有麦克风权限，请直接点选" : "没听清，请直接点选");
    try { rec.start(); } catch (e) { toast("语音启动失败，请直接点选"); }
  }
  /** 工匠录点评：MediaRecorder，最长 60 秒；语音存到 /data/audio */
  async function recordReview(q, onDone) {
    let mr = null, chunks = [], blob = null, sec = 0, timer = 0, stream = null;
    const p = modal(`<h3>给这题录点评</h3><p class="small muted" style="margin-bottom:12px">${esc(q.stem)}</p>
      <div style="display:grid;gap:12px"><div class="ask-row"><button class="btn recbtn" type="button" id="rb">${I("mic")}开始录音</button><span class="n" id="rt" style="font-size:20px">0″</span><span class="small muted">最长 60 秒</span></div>
      <audio id="ra" controls hidden style="width:100%"></audio>
      <textarea class="textarea" id="rtx" placeholder="也可以写几句文字点评（不要写客户名、单号）" style="min-height:80px"></textarea></div>`, { okText: "提交点评", collect: () => ({ text: document.getElementById("rtx").value.trim() }) });
    const rb = $("#rb"), rt = $("#rt"), ra = $("#ra");
    const stopRec = () => { if (mr && mr.state === "recording") mr.stop(); clearInterval(timer); };
    rb.addEventListener("click", async () => {
      if (mr && mr.state === "recording") return stopRec();
      if (!window.MediaRecorder || !navigator.mediaDevices) return toast("当前浏览器不支持录音，请写文字点评");
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast("没有麦克风权限"); }
      chunks = []; sec = 0; mr = new MediaRecorder(stream);
      mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = () => { blob = new Blob(chunks, { type: (mr.mimeType || "audio/webm").split(";")[0] }); ra.src = URL.createObjectURL(blob); ra.hidden = false; rb.classList.remove("on"); rb.innerHTML = I("mic") + "重新录"; stream.getTracks().forEach(t => t.stop()); };
      mr.start(); rb.classList.add("on"); rb.innerHTML = I("stop") + "停止";
      timer = setInterval(() => { sec++; rt.textContent = sec + "″"; if (sec >= 60) stopRec(); }, 1000);
    });
    const v = await p; stopRec(); if (stream) stream.getTracks().forEach(t => t.stop());
    if (!v) return;
    if (!v.text && !blob) return toast("请录一段语音或写几句点评");
    const c = await check(v.text);
    if (c.level === "red" || c.hits.some(h => h.pii)) return toast("点评里有涉密或内部信息（客户名、单号等），请删掉后再提交");
    try {
      let audio = "";
      if (blob) {
        const r = await fetch("/api/jl/audio", { method: "POST", credentials: "same-origin", headers: { "Content-Type": blob.type || "audio/webm", "X-Duration": String(sec) }, body: blob });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "语音上传失败"); audio = j.id;
      }
      const j = await api("/api/jl/reviews", { body: { qid: q.id, craft: prof().name, text: v.text, audio, sec } });
      toast("点评已提交"); onDone(j.review);
    } catch (e) { toast(e.message); }
  }

  /* ---------- 消息 ---------- */
  async function msgs() {
    crumb([["消息"]]);
    app.innerHTML = `<section class="card"><div class="card-h"><h3>${I("megaphone")}消息</h3></div><div class="card-b list" id="ml"><div class="skel"></div></div></section>`;
    const items = [];
    try {
      const ids = store.get("jl.mySkills", []);
      if (ids.length) { const { skills } = await api("/api/jl/skills/status?ids=" + encodeURIComponent(ids.join(","))); const seen = store.get("jl.seen", {});
        skills.forEach(s => { items.push({ t: s.approvedAt || s.submittedAt, html: `<span class="badge ${s.status === "approved" ? "green" : s.status === "pending" ? "yellow" : "red"}">${{ approved: "已上架", pending: "审批中", rejected: "未通过", replaced: "已有新版本" }[s.status] || s.status}</span><div><b>你提交的 Skill：${esc(s.name)} ${s.version ? `<span class="ver">${esc(s.version)}</span>` : ""}</b><span>${s.status === "rejected" ? esc(s.reason) : s.status === "approved" ? "已上架到货架" : "等待企业管理员审批"}</span></div>${s.status === "approved" ? `<a class="btn ghost sm" href="#/s/${esc(s.id)}">去用</a>` : ""}` }); seen[s.id] = s.status; });
        store.set("jl.seen", seen); }
      const mine = new Set(store.get("jl.myAppr", []));
      const { approvals } = await api("/api/jl/approvals");
      approvals.forEach(a => items.push({ t: a.doneAt || a.at, html: `<span class="badge ${a.status === "approved" ? "green" : a.status === "pending" ? "yellow" : "red"}">${{ approved: "已通过", pending: "待审批", rejected: "已退回" }[a.status]}</span><div><b>${mine.has(a.id) ? "我提交的" : ""}${esc(a.title)}</b><span>${esc(a.from || "")} · ${esc(fmtT(a.at))}</span></div><button class="btn ghost sm" type="button" data-ap="${esc(a.id)}">查看</button>`, a }));
      const { reviews } = await api("/api/jl/reviews");
      reviews.slice(-5).forEach(r => items.push({ t: r.at, html: `<span class="badge brand">点评</span><div><b>${esc(r.craft || "师傅")}给练习题录了点评</b><span>${esc(fmtT(r.at))}${r.audio ? " · 语音 " + r.sec + " 秒" : ""}</span></div><a class="btn ghost sm" href="#/mentor">去看</a>` }));
    } catch (e) { items.push({ t: "", html: `<div>${esc(e.message)}</div>` }); }
    items.sort((a, b) => String(b.t).localeCompare(String(a.t)));
    $("#ml").innerHTML = items.map(x => `<div class="li">${x.html}</div>`).join("") || `<p class="empty-s">暂时没有消息</p>`;
    $$("[data-ap]").forEach(b => b.addEventListener("click", async () => { const it = items.find(x => x.a && x.a.id === b.dataset.ap); if (it && await approvalDialog(it.a)) msgs(); }));
    badges();
  }

  /* ---------- 我的 ---------- */
  async function me() {
    crumb([["我的"]]);
    const p = prof();
    app.innerHTML = `<div class="j4">
      <section class="card"><div class="card-h"><h3>${I("user")}个人信息</h3><span class="small muted">只存在本机</span></div><div class="card-b form">
        <div class="grid2"><label class="field"><span>称呼</span><input class="input" id="pn" value="${esc(p.name)}" maxlength="8"></label>
        <label class="field"><span>所在车间</span><select class="select" id="ps">${META.shops.map(s => `<option ${s === p.shop ? "selected" : ""}>${s}</option>`).join("")}</select></label></div>
        <div class="ask-row"><button class="btn pri" type="button" id="psave">保存</button><span class="small muted">当前角色：${esc(role())}（右上角切换）</span></div>
        <div class="list"><a class="li" href="#/bench" style="text-decoration:none;color:inherit">${I("layers")}<div><b>我开通的</b><span>${opened().length} 个 Skill 与智能体</span></div></a>
        <a class="li" href="#/help" style="text-decoration:none;color:inherit">${I("help")}<div><b>帮助</b><span>原文去哪了、结果能不能直接用</span></div></a>
        ${role() === "企业管理员" && ADMIN ? `<a class="li" href="#/cockpit" style="text-decoration:none;color:inherit">${I("chart")}<div><b>驾驶舱</b><span>调用、合规率、待审批、工匠影响力</span></div></a>` : ""}
        <a class="li" href="/admin" style="text-decoration:none;color:inherit">${I("settings")}<div><b>管理端</b><span>企业管理员：模型、规则、审批、题库</span></div></a></div>
        <div style="display:grid;gap:10px"><h4>我提交的 Skill</h4><div class="list" id="mine"><p class="empty-s">还没有提交过</p></div></div></div></section>
      <section class="card"><div class="card-h"><h3>${I("star")}提交 Skill</h3><span class="small muted">企业管理员审批后上架</span></div><div class="card-b form" id="skf">
        <label class="field"><span>名称<i class="req">*</i></span><input class="input" id="sn" maxlength="30" placeholder="如：TA15 环件锻造要点"></label>
        <div class="grid2"><label class="field"><span>适用工序<i class="req">*</i></span><input class="input" id="sp" maxlength="30" placeholder="如：环件辗扩"></label>
        <label class="field"><span>署名</span><input class="input" id="sa" maxlength="12" value="${esc(p.name)}"></label></div>
        <div class="grid2"><label class="field"><span>产业链</span><select class="select" id="sc">${META.chains.map(c => `<option>${c}</option>`).join("")}</select></label>
        <label class="field"><span>岗位族</span><select class="select" id="sf">${META.families.map(c => `<option>${c}</option>`).join("")}</select></label></div>
        <label class="field"><span>提示词要点<i class="req">*</i></span><textarea class="textarea" id="spt" maxlength="2000" placeholder="一行一条：关键参数、判断方法、禁止做法……"></textarea></label>
        ${[1, 2, 3].map(i => `<div class="ex"><b class="small">示例问答 ${i}<i class="req">*</i></b><input class="input" data-q="${i}" maxlength="300" placeholder="徒弟会怎么问"><textarea class="textarea" data-a="${i}" maxlength="600" style="min-height:70px" placeholder="师傅会怎么答"></textarea></div>`).join("")}
        <div id="sv" hidden></div>
        <div class="notice">${I("shield")}<span>Skill 会共享给全厂，不要写客户名、工单号、图号、人名电话，含涉密字样会被拦截。</span></div>
        <button class="btn pri lg" type="button" id="sgo">${I("send")}提交审批</button></div></section></div>`;
    $("#psave").addEventListener("click", () => { store.set("jl.profile", { name: $("#pn").value.trim() || "师傅", shop: $("#ps").value }); chrome(); toast("已保存"); });
    const drawMine = async () => {
      const ids = store.get("jl.mySkills", []); if (!ids.length) return;
      try { const { skills } = await api("/api/jl/skills/status?ids=" + encodeURIComponent(ids.join(",")));
        $("#mine").innerHTML = skills.reverse().map(s => `<div class="li"><span class="badge ${s.status === "approved" ? "green" : s.status === "pending" ? "yellow" : "red"}">${{ approved: "已上架", pending: "审批中", rejected: "未通过", replaced: "旧版本" }[s.status] || s.status}</span><div><b>${esc(s.name)} <span class="ver">${esc(s.version || "")}</span></b><span>${esc(s.process)} · ${esc(fmtT(s.submittedAt))}${s.reason ? " · " + esc(s.reason) : ""}</span></div></div>`).join("") || `<p class="empty-s">还没有提交过</p>`; } catch (e) { /* 离线 */ }
    };
    drawMine();
    $("#sgo").addEventListener("click", async e => {
      const b = { name: $("#sn").value.trim(), process: $("#sp").value.trim(), author: $("#sa").value.trim(), chain: $("#sc").value, family: $("#sf").value, points: $("#spt").value.trim(), examples: [1, 2, 3].map(i => ({ q: $(`[data-q="${i}"]`).value.trim(), a: $(`[data-a="${i}"]`).value.trim() })) };
      if (!b.name || !b.process || b.points.length < 10) return toast("请填写名称、适用工序和至少 10 个字的要点");
      if (b.examples.some(x => !x.q || !x.a)) return toast("请写满 3 个示例问答");
      const all = [b.name, b.process, b.points, ...b.examples.map(x => x.q + "\n" + x.a)].join("\n");
      const c = await check(all), v = $("#sv");
      if (c.level === "red") return verdictRed(v, c.hits);
      const inner = c.hits.filter(h => h.pii);
      if (inner.length) { v.hidden = false; v.innerHTML = `<div class="verdict yellow">${I("alert")}<span>请先删掉这些内部信息：${esc(inner.map(h => h.text || h.reason).join("、"))}</span></div>`; return; }
      v.hidden = true; e.target.disabled = true;
      try { const j = await api("/api/jl/skills", { body: b }); store.set("jl.mySkills", store.get("jl.mySkills", []).concat(j.skill.id)); toast("已提交，等待企业管理员审批"); $$("#skf input, #skf textarea").forEach(x => { if (x.id !== "sa") x.value = ""; }); drawMine(); }
      catch (x) { toast(x.message); } finally { e.target.disabled = false; }
    });
  }

  /* ---------- J5 驾驶舱 ---------- */
  function spark(arr) {
    const a = (arr && arr.length > 1 ? arr : [0, 0]).map(Number), mx = Math.max(...a), mn = Math.min(...a), w = 200, h = 38;
    const pts = a.map((v, i) => `${(i / (a.length - 1) * w).toFixed(1)},${(h - 4 - (mx === mn ? .5 : (v - mn) / (mx - mn)) * (h - 10)).toFixed(1)}`).join(" ");
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function donut(g) {
    const tot = (g.green || 0) + (g.yellow || 0) + (g.red || 0); const c = 2 * Math.PI * 62;
    const seg = [["green", "#2E5E4B", "放行"], ["yellow", "#D9792B", "脱敏"], ["red", "#C8372D", "拦截"]];
    let off = 0; const arcs = seg.map(([k, col]) => { const len = tot ? (g[k] || 0) / tot * c : 0; const s = `<circle cx="85" cy="85" r="62" fill="none" stroke="${col}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 85 85)"/>`; off += len; return s; }).join("");
    const rate = tot ? ((g.green + g.yellow) / tot * 100).toFixed(1) : "—";
    return `<div class="donut"><svg viewBox="0 0 170 170" role="img" aria-label="合规率 ${rate}%"><circle cx="85" cy="85" r="62" fill="none" stroke="var(--surface-2)" stroke-width="22"/>${arcs}<text x="85" y="84" text-anchor="middle" class="n" style="font-size:30px;fill:var(--ink)">${rate}${tot ? "%" : ""}</text><text x="85" y="106" text-anchor="middle" style="font-size:12px;fill:var(--ink-3)">合规率</text></svg>
      <div class="legend">${seg.map(([k, col, l]) => `<div><i style="background:${col}"></i>${l}<b class="n">${tot ? ((g[k] || 0) / tot * 100).toFixed(1) : "0.0"}%</b></div>`).join("")}<p class="small muted">合规率 =（放行 + 脱敏）÷ 全部判定</p></div></div>`;
  }
  async function cockpit() {
    crumb([["企业管理"], ["驾驶舱"]]);
    if (!ADMIN) {
      app.innerHTML = `<div class="empty" style="min-height:50vh">${I("lock")}<p>驾驶舱只对企业管理员开放</p><button class="btn pri" type="button" id="lg">验证管理员密码</button></div>`;
      $("#lg").addEventListener("click", async () => { if (await ensureAdmin()) cockpit(); });
      return;
    }
    app.innerHTML = `<div class="skel" style="height:120px"></div>`;
    let d;
    try { d = await api("/api/jl/cockpit"); } catch (e) { if (e.status === 401) { ADMIN = false; chrome(); return cockpit(); } app.innerHTML = `<div class="empty">${I("alert")}<p>${esc(e.message)}</p></div>`; return; }
    const shops = Object.entries(d.shops), mx = Math.max(1, ...shops.map(s => s[1]));
    const K = [["今日调用", "today"], ["累计调用", "total"], ["上架 Skill", "skills"], ["练习完成", "practice"]];
    app.innerHTML = `<div class="sec-h"><h2>驾驶舱</h2><div class="ask-row">${d.demo ? `<span class="badge yellow">${I("info")}演示数据</span><button class="btn ghost sm" type="button" id="clr">清除演示数据</button>` : `<span class="badge green">${I("check")}实时统计</span><button class="btn ghost sm" type="button" id="dmo">显示演示数据</button>`}</div></div>
      <div class="kpis">${K.map(([l, k]) => `<section class="card kpi"><span>${l}</span><b class="n">${Number(d.kpi[k] || 0).toLocaleString()}</b>${spark(d.trend[k] || d.trend.today)}</section>`).join("")}</div>
      <div class="j5"><section class="card"><div class="card-h"><h3>${I("chart")}各车间调用</h3><span class="small muted">按提问人所在车间</span></div><div class="card-b vbars">${shops.map(([s, v]) => `<div class="vbar ${v === mx && v > 0 ? "max" : ""}"><b class="n">${v.toLocaleString()}</b><div class="col"><i style="height:${Math.max(2, v / mx * 100).toFixed(1)}%"></i></div><span>${esc(s)}</span></div>`).join("")}</div></section>
        <section class="card"><div class="card-h"><h3>${I("shield")}合规判定</h3></div><div class="card-b">${donut(d.gate)}</div></section></div>
      <div class="j5"><section class="card"><div class="card-h"><h3>${I("clipboard")}待审批 Skill</h3><span class="dot">${d.pending.length + d.demoPending.length}</span></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Skill 名称</th><th>提交人</th><th>版本</th><th>提交时间</th><th></th></tr></thead><tbody>
          ${d.pending.map(s => `<tr><td><b>${esc(s.name)}</b><br><span class="small muted">${esc(s.process)}</span></td><td>${esc(s.author)}</td><td class="ver">待定</td><td class="small">${esc(fmtT(s.submittedAt))}</td><td style="white-space:nowrap"><button class="btn pri sm" type="button" data-sk="${esc(s.id)}">审批</button></td></tr>`).join("")}
          ${d.demoPending.map(s => `<tr><td><b>${esc(s.name)}</b> <span class="badge yellow">演示</span></td><td>${esc(s.author)}</td><td class="ver">${esc(s.version)}</td><td class="small">${esc(s.at)}</td><td><button class="btn sm" type="button" disabled>审批</button></td></tr>`).join("")}
          ${d.pending.length + d.demoPending.length ? "" : `<tr><td colspan="5" class="muted">没有待审批的 Skill</td></tr>`}</tbody></table></div></section>
        <section class="card"><div class="card-h"><h3>${I("trophy")}工匠影响力榜</h3><span class="small muted">权重在管理端调整</span></div><div class="card-b lb">${d.board.map((b, i) => `<div class="lb-r"><span class="rk">${i + 1}</span><span class="av">${esc(b.name.slice(0, 1))}</span><div><b>${esc(b.name)}</b><br><span class="small muted">${esc(b.shop)}</span></div><b class="n">${Number(b.score).toFixed(1)}</b></div>`).join("")}</div></section></div>`;
    const clr = $("#clr"); if (clr) clr.addEventListener("click", async () => { if (!(await modal("<h3>清除演示数据？</h3><p>驾驶舱改为显示平台的真实统计（调用次数、合规判定、练习完成数）。可以随时切回演示数据。</p>", { okText: "清除" }))) return; await api("/api/jl/admin/config", { method: "PUT", body: { demo: false } }); toast("已切换为实时统计"); cockpit(); });
    const dmo = $("#dmo"); if (dmo) dmo.addEventListener("click", async () => { await api("/api/jl/admin/config", { method: "PUT", body: { demo: true } }); cockpit(); });
    $$("[data-sk]").forEach(b => b.addEventListener("click", async () => {
      const s = d.pending.find(x => x.id === b.dataset.sk);
      const v = await choose(`<h3>${esc(s.name)}</h3><p class="small muted" style="margin-bottom:10px">${esc(s.author)} · ${esc(s.process)} · ${esc(s.chain || "")} ${esc(s.family || "")}</p><div class="ex"><b class="small">要点</b><p class="small" style="white-space:pre-wrap">${esc(s.points)}</p></div><div class="ex" style="margin-top:10px"><b class="small">示例问答</b>${s.examples.map(e => `<p class="small"><b>问：</b>${esc(e.q)}<br><span class="muted">答：${esc(e.a)}</span></p>`).join("")}</div><label class="field" style="margin-top:12px"><span>退回理由（退回时填写）</span><input class="input" id="rsn" maxlength="200"></label>`, [{ v: "reject", label: "退回", cls: "danger" }, { v: "approve", label: "通过并上架", cls: "pri" }]);
      if (!v) return;
      const reason = v === "reject" ? (choose.vals.rsn || "") : "";
      try { const j = await api(`/api/jl/admin/skills/${encodeURIComponent(s.id)}/${v}`, { body: { reason } }); toast(v === "approve" ? `已上架 ${j.skill.version}` : "已退回"); META = await api("/api/jl/meta"); cockpit(); } catch (e) { toast(e.message); }
    }));
  }

  boot();
})();
