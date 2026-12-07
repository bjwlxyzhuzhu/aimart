/* core v1.2.0 · 通用管理端：登录、概览、修改密码、后台切换、模型配置、货架、合规规则、页面内容、导出。平台专属页签见 /admin-extra.js（window.ADMIN_EXTRA） */
(function () {
  "use strict";
  const { $, $$, esc, api, toast, modal, download } = window.Core;
  const root = $("#admin");
  const BRAND = document.documentElement.dataset.name || "管理端";
  const TABS = [
    { id: "overview", name: "使用概览", render: overview },
    { id: "llm", name: "模型配置", render: llmTab },
    { id: "agents", name: "货架管理", render: agentsTab },
    { id: "rules", name: "合规规则", render: rulesTab },
    { id: "content", name: "页面内容", render: contentTab }
  ].concat(window.ADMIN_EXTRA || []).concat([{ id: "export", name: "数据导出", render: exportTab }, { id: "password", name: "管理员密码", render: passwordTab }]);
  let ME = { admin: false };

  async function boot() {
    let me = { admin: false };
    try { me = await api("api/admin/me"); } catch (e) { /* 离线 */ }
    ME = me;
    if (!me.admin) return login();
    shell();
  }

  function login() {
    root.innerHTML = `<div class="login"><form class="card" id="lf"><h1 style="font-size:20px">${esc(BRAND)} · 管理端</h1>
      <p class="muted small">${ME.unified ? "金融、医疗、海关、工匠四个后台共用一个管理员密码，在任一后台登录后，其他三个后台也已登录。" : "输入管理员密码。未设置环境变量 ADMIN_PASSWORD 时，首次启动会在数据目录生成 admin-initial-password.txt。"}</p>
      <label class="field"><span>密码</span><input class="input" type="password" name="pw" autocomplete="current-password" required></label>
      <p class="small" id="lerr" style="color:var(--red)" hidden></p>
      <button class="btn pri lg block">登录</button><a class="small" href="./">返回首页</a></form></div>`;
    $("#lf").addEventListener("submit", async e => {
      e.preventDefault(); const err = $("#lerr");
      try { await api("api/admin/login", { body: { password: e.target.pw.value } }); boot(); }
      catch (x) { err.hidden = false; err.textContent = x.message; }
    });
  }

  function shell() {
    root.innerHTML = `<div class="adm"><nav class="adm-side"><div class="logo">${esc(BRAND)}<span class="badge brand">管理</span></div>
      ${TABS.map(t => `<button data-tab="${t.id}">${esc(t.name)}</button>`).join("")}
      <div style="flex:1"></div>${(ME.consoles || []).length ? `<div class="muted small" style="margin:10px 0 4px">切换后台</div>${ME.consoles.map(c => (cur => `<a class="btn ${cur ? "pri" : "ghost"} sm" style="margin-bottom:4px" href="${esc(c.href)}"${cur ? ' aria-current="page"' : ""}>${esc(c.name)}</a>`)(location.pathname.replace(/\/$/, "") === c.href)).join("")}<div style="height:8px"></div>` : ""}<a class="btn ghost sm" href="./">返回前台</a><button class="btn ghost sm" id="logout" style="margin-top:6px">退出登录</button></nav>
      <main class="adm-main" id="pane"></main></div>`;
    $$("[data-tab]").forEach(b => b.addEventListener("click", () => go(b.dataset.tab)));
    $("#logout").addEventListener("click", async () => { await api("api/admin/logout", { body: {} }); location.reload(); });
    go((location.hash || "").slice(1) || "overview");
  }
  async function go(id) {
    const t = TABS.find(x => x.id === id) || TABS[0];
    $$("[data-tab]").forEach(b => b.setAttribute("aria-current", b.dataset.tab === t.id ? "true" : "false"));
    history.replaceState(null, "", "#" + t.id);
    const pane = $("#pane"); pane.innerHTML = `<h1>${esc(t.name)}</h1><div class="skel" style="width:60%"></div>`;
    try { await t.render(pane, window.Core); }
    catch (e) { if (e.status === 401) return login(); pane.innerHTML = `<h1>${esc(t.name)}</h1><div class="notice danger">${esc(e.message)}</div>`; }
  }

  /* ---------- 管理员密码 ---------- */
  function passwordTab(p) {
    p.innerHTML = `<h1>管理员密码</h1>
      <div class="notice"><span>${ME.unified ? "这是金融、医疗、海关、工匠四个后台共用的密码，在这里改一次，四个后台同时生效；改完后其他设备上的登录会退出。" : "修改后新密码以散列形式保存在数据目录，替代环境变量 ADMIN_PASSWORD 和初始密码。"}</span></div>
      <form class="card" id="pwf" style="max-width:420px;padding:20px;display:grid;gap:12px;margin-top:14px">
        <label class="field"><span>原密码</span><input class="input" type="password" name="old" autocomplete="current-password" required></label>
        <label class="field"><span>新密码（至少 8 位）</span><input class="input" type="password" name="pw" autocomplete="new-password" minlength="8" required></label>
        <label class="field"><span>再输一次新密码</span><input class="input" type="password" name="pw2" autocomplete="new-password" minlength="8" required></label>
        <button class="btn pri">修改密码</button></form>`;
    $("#pwf").addEventListener("submit", async e => {
      e.preventDefault(); const f = e.target;
      if (f.pw.value !== f.pw2.value) return toast("两次输入的新密码不一致");
      try { await api("api/admin/password", { body: { old: f.old.value, password: f.pw.value } }); f.reset(); toast("密码已修改"); }
      catch (x) { toast(x.message); }
    });
  }

  /* ---------- 概览 ---------- */
  async function overview(p) {
    const [s, h, ag] = await Promise.all([api("api/admin/stats"), api("api/health"), api("api/admin/agents")]);
    const names = Object.fromEntries(ag.agents.map(a => [a.id, a.name]));
    const max = Math.max(1, ...s.days.map(d => d.calls));
    p.innerHTML = `<h1>使用概览</h1>
      <div class="notice"><span>统计从 ${esc(s.since.slice(0, 10))} 开始，只记次数、耗时和判定结果，不记任何原文。当前模型：${h.llm ? esc(h.model) : "未接入（使用规则版示例输出）"}</span></div>
      <div class="kv"><div><b>${s.total}</b><span>累计调用</span></div><div><b>${s.avgMs}<small> ms</small></b><span>平均耗时</span></div>
      <div><b>${s.gate.green}</b><span>放行</span></div><div><b>${s.gate.yellow}</b><span>提醒</span></div><div><b>${s.gate.red}</b><span>拦截</span></div><div><b>${(s.chars / 10000).toFixed(1)}万</b><span>生成字数</span></div></div>
      <section class="card"><div class="card-h"><h3>近 30 天调用</h3></div><div class="card-b">${s.days.length ? `<div class="bars">${s.days.map(d => `<div style="height:${Math.max(3, d.calls / max * 100)}%" title="${d.day}：${d.calls} 次，拦截 ${d.red}"></div>`).join("")}</div><p class="small muted" style="display:flex;justify-content:space-between"><span>${s.days[0].day}</span><span>${s.days[s.days.length - 1].day}</span></p>` : `<div class="empty">还没有调用记录</div>`}</div></section>
      <section class="card"><div class="card-h"><h3>按智能体</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>智能体</th><th>调用</th><th>平均耗时</th><th>示例输出次数</th></tr></thead><tbody>
      ${Object.entries(s.agents).sort((a, b) => b[1].calls - a[1].calls).map(([id, a]) => `<tr><td>${esc(names[id] || id)}</td><td class="num">${a.calls}</td><td class="num">${a.calls ? Math.round(a.ms / a.calls) : 0} ms</td><td class="num">${a.demo}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">暂无</td></tr>`}
      </tbody></table></div></section>
      <div><button class="btn danger sm" id="sreset">清空统计</button></div>`;
    $("#sreset").addEventListener("click", async () => { if (await modal("<h3>清空统计？</h3><p>所有计数归零，无法恢复。</p>", { okText: "清空" })) { await api("api/admin/stats/reset", { body: {} }); toast("已清空"); overview(p); } });
  }

  /* ---------- 模型配置 ---------- */
  async function llmTab(p) {
    const c = await api("api/admin/config");
    if (c.shared) {
      p.innerHTML = `<h1>模型配置</h1>
        <div class="notice">模型通道是全局统一设置：金融、医疗、海关、匠链四个后台的所有智能体共用同一个通道、Key 和模型，请到总后台修改。</div>
        <div class="card card-b" style="display:grid;gap:10px;max-width:640px">
          <div>通道：<b>${esc(c.providerLabel)}</b></div><div>接口地址：<code>${esc(c.baseUrl || "未设置")}</code></div><div>模型：<b>${esc(c.model)}</b></div>
          <div>API Key：${c.hasKey ? `<span class="badge green">已设置 ${esc(c.apiKeyMasked)}</span>` : `<span class="badge yellow">未设置</span>`}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn pri" href="/admin">去总后台修改</a><button type="button" class="btn ghost" id="ct">测试连接</button></div>
          <p class="small" id="cmsg"></p></div>`;
    } else {
      p.innerHTML = `<h1>模型配置</h1>
        <div class="notice">所有智能体共用这里的设置。环境变量 LLM_PROVIDER / LLM_BASE_URL / LLM_API_KEY / LLM_MODEL 是默认值；这里保存的设置会覆盖它们，存放在数据目录 config.json。Key 只显示后 4 位。</div>
        <form class="card card-b" id="cf" style="display:grid;gap:14px;max-width:640px">
          <label class="field"><span>服务商</span><select class="select" name="provider">${Object.entries(c.providers).map(([k, v]) => `<option value="${k}" ${k === c.provider ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
          <label class="field"><span>接口地址（Base URL）</span><input class="input" name="baseUrl" value="${esc(c.baseUrl)}" placeholder="https://.../v1"></label>
          <label class="field"><span>API Key ${c.hasKey ? `<span class="badge green">已设置 ${esc(c.apiKeyMasked)} · 来自${esc(c.keySource)}</span>` : `<span class="badge yellow">未设置</span>`}</span><input class="input" name="apiKey" type="password" autocomplete="off" placeholder="留空表示不修改"></label>
          <label class="field"><span>模型名 <button type="button" class="btn ghost sm" id="cm">拉取模型列表</button></span><input class="input" name="model" value="${esc(c.model)}" list="cmlist" autocomplete="off"><datalist id="cmlist"></datalist></label>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri">保存</button><button type="button" class="btn ghost" id="ct">测试连接</button>${c.overridden ? `<button type="button" class="btn ghost" id="cr">恢复为环境变量</button>` : ""}</div>
          <p class="small" id="cmsg"></p></form>`;
      const f = $("#cf");
      f.provider.addEventListener("change", () => { const v = c.providers[f.provider.value]; if (v && v.baseUrl) { f.baseUrl.value = v.baseUrl; if (v.model) f.model.value = v.model; } });
      f.addEventListener("submit", async e => { e.preventDefault(); await api("api/admin/config", { method: "PUT", body: { provider: f.provider.value, baseUrl: f.baseUrl.value, model: f.model.value, apiKey: f.apiKey.value } }); toast("已保存"); llmTab(p); });
      $("#cm").addEventListener("click", async () => {
        const m = $("#cmsg"); m.style.color = ""; m.textContent = "正在拉取模型…";
        try { const r = await api("api/admin/config/models", { body: { baseUrl: f.baseUrl.value, apiKey: f.apiKey.value } }); $("#cmlist").innerHTML = r.models.map(x => `<option value="${esc(x)}">`).join(""); m.style.color = "var(--green)"; m.textContent = `已拉取 ${r.models.length} 个模型，点模型名输入框可选择`; }
        catch (x) { m.style.color = "var(--red)"; m.textContent = x.message; }
      });
      const cr = $("#cr"); if (cr) cr.addEventListener("click", async () => { await api("api/admin/config", { method: "PUT", body: { reset: true } }); toast("已恢复"); llmTab(p); });
    }
    $("#ct").addEventListener("click", async () => { const m = $("#cmsg"); m.style.color = ""; m.textContent = "测试中…"; try { const r = await api("api/admin/config/test", { body: {} }); m.style.color = "var(--green)"; m.textContent = `连接成功 · ${r.model} · ${r.ms} ms`; } catch (x) { m.style.color = "var(--red)"; m.textContent = x.message; } });
  }

  /* ---------- 货架 ---------- */
  async function agentsTab(p) {
    const r = await api("api/admin/agents"); let list = r.agents;
    const draw = () => {
      p.innerHTML = `<h1>货架管理</h1><div class="notice">上下架、排序、改名和提示词。内置智能体带规则版兜底；新增的自定义智能体使用通用输出格式。提示词留空表示使用内置提示词。</div>
        <section class="card">${list.map((a, i) => `<div class="agent-row" data-i="${i}">
          <label class="switch" title="上架"><input type="checkbox" data-k="online" ${a.online ? "checked" : ""}><span></span></label>
          <div style="display:grid;gap:8px;min-width:0"><div class="grid2"><input class="input" data-k="name" value="${esc(a.name)}" aria-label="名称"><input class="input" data-k="sub" value="${esc(a.sub || "")}" placeholder="一句话副标题" aria-label="副标题"></div>
          <input class="input" data-k="desc" value="${esc(a.desc || "")}" placeholder="简介" aria-label="简介">
          <div class="small muted">${esc(a.id)} ${a.custom ? '<span class="badge yellow">自定义</span>' : '<span class="badge">内置</span>'} · 适用角色：<input class="input" data-k="roles" value="${esc((a.roles || []).join("、"))}" style="display:inline-block;width:auto;min-height:30px;padding:2px 8px"></div>
          <details><summary class="small">提示词（system）</summary><textarea class="textarea" data-k="system" placeholder="留空使用内置提示词">${esc(a.system || "")}</textarea></details></div>
          <div style="display:grid;gap:6px"><button class="btn ghost sm" data-mv="-1" ${i ? "" : "disabled"}>上移</button><button class="btn ghost sm" data-mv="1" ${i < list.length - 1 ? "" : "disabled"}>下移</button>${a.custom ? `<button class="btn danger sm" data-del>删除</button>` : ""}</div></div>`).join("")}</section>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri" id="asave">保存货架</button><button class="btn ghost" id="aadd">新增自定义智能体</button></div>`;
      $$(".agent-row").forEach(row => {
        const a = list[+row.dataset.i];
        $$("[data-k]", row).forEach(el => el.addEventListener("input", () => { const k = el.dataset.k; a[k] = el.type === "checkbox" ? el.checked : k === "roles" ? el.value.split(/[、,，\s]+/).filter(Boolean) : el.value; }));
        $$("[data-mv]", row).forEach(b => b.addEventListener("click", () => { const i = +row.dataset.i, j = i + +b.dataset.mv; [list[i], list[j]] = [list[j], list[i]]; draw(); }));
        const d = $("[data-del]", row); if (d) d.addEventListener("click", () => { list.splice(+row.dataset.i, 1); draw(); });
      });
      $("#asave").addEventListener("click", async () => { list = (await api("api/admin/agents", { method: "PUT", body: { agents: list.map((a, i) => Object.assign({}, a, { order: i + 1 })) } })).agents; toast("货架已保存"); draw(); });
      $("#aadd").addEventListener("click", async () => {
        const v = await modal(`<h3>新增智能体</h3><div style="display:grid;gap:12px"><label class="field"><span>编号（英文、数字、短横线）</span><input class="input" name="id" placeholder="my-agent"></label><label class="field"><span>名称</span><input class="input" name="name"></label><label class="field"><span>简介</span><input class="input" name="desc"></label></div>`, { okText: "添加", collect: m => ({ id: $("[name=id]", m).value.trim(), name: $("[name=name]", m).value.trim(), desc: $("[name=desc]", m).value.trim() }) });
        if (!v || !v.id) return; if (list.some(a => a.id === v.id)) return toast("编号已存在");
        list.push({ id: v.id, name: v.name || v.id, desc: v.desc, sub: "", roles: [], online: true, custom: true, system: "" }); draw();
      });
    };
    draw();
  }

  /* ---------- 合规规则 ---------- */
  async function rulesTab(p) {
    const r = await api("api/admin/rules");
    const toText = arr => arr.map(x => [x.w, x.reason || "", x.mask ? "脱敏:" + (x.as || "info") : ""].join(" | ").replace(/( \| )+$/, "")).join("\n");
    const fromText = t => t.split("\n").map(l => l.trim()).filter(Boolean).map(l => {
      const p = l.split("|").map(x => x.trim()), o = { w: p[0], reason: p[1] || "" };
      const m = (p[2] || "").match(/^脱敏(?:[:：]\s*([a-z]+))?$/); if (m) { o.mask = true; o.as = m[1] || "info"; }
      return o;
    });
    p.innerHTML = `<h1>合规规则</h1><div class="notice">一行一个词，竖线后面写原因，例如：<code>布控 | 布控信息不得外发</code>。黄色词条可加第三列 <code>脱敏:customer</code>（类型 customer / order / drawing / device / name / info），命中后发送前自动换成占位符，无需本人确认。红色直接拦截；黄色提醒，需本人确认后才发送。个人信息（姓名、电话、身份证、地址等）始终在本机自动脱敏。</div>
      <form class="card card-b" id="rf" style="display:grid;gap:16px">
        <label class="field"><span><span class="badge red">红色 · 拦截</span></span><textarea class="textarea" name="red" style="min-height:160px">${esc(toText(r.red))}</textarea></label>
        <label class="field"><span><span class="badge yellow">黄色 · 提醒</span></span><textarea class="textarea" name="yellow" style="min-height:120px">${esc(toText(r.yellow))}</textarea></label>
        <label class="field"><span>正则规则（JSON 数组：re、level、reason）</span><textarea class="textarea" name="regex" style="font-family:var(--mono);font-size:13px">${esc(JSON.stringify(r.regex, null, 1))}</textarea></label>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="pii" ${r.pii !== false ? "checked" : ""}> 识别个人信息并提醒（建议保持开启）</label>
        <div style="display:flex;gap:10px"><button class="btn pri">保存规则</button><button type="button" class="btn ghost" id="rr">恢复默认</button></div></form>`;
    const f = $("#rf");
    f.addEventListener("submit", async e => {
      e.preventDefault(); let regex;
      try { regex = JSON.parse(f.regex.value || "[]"); } catch (x) { return toast("正则规则不是合法 JSON"); }
      await api("api/admin/rules", { method: "PUT", body: { red: fromText(f.red.value), yellow: fromText(f.yellow.value), regex, pii: f.pii.checked } }); toast("规则已保存，前台刷新后生效"); rulesTab(p);
    });
    $("#rr").addEventListener("click", async () => { if (await modal("<h3>恢复默认规则？</h3><p>你修改过的规则会被覆盖。</p>")) { await api("api/admin/rules/reset", { body: {} }); toast("已恢复"); rulesTab(p); } });
  }

  /* ---------- 页面内容 ---------- */
  async function contentTab(p) {
    const c = await api("api/admin/content");
    const keys = Object.keys(c);
    p.innerHTML = `<h1>页面内容</h1><div class="notice">前台“使用帮助”等页面的文字（Markdown：# 标题、- 列表、空行分段）。</div>
      <form class="card card-b" id="tf" style="display:grid;gap:16px">${keys.map(k => `<label class="field"><span>${esc(k)}</span><textarea class="textarea" name="${esc(k)}" style="min-height:260px">${esc(c[k])}</textarea></label>`).join("") || '<div class="empty">没有可编辑的内容</div>'}
      <div><button class="btn pri">保存</button></div></form>`;
    $("#tf").addEventListener("submit", async e => { e.preventDefault(); const b = {}; keys.forEach(k => { b[k] = e.target[k].value; }); await api("api/admin/content", { method: "PUT", body: b }); toast("已保存"); });
  }

  /* ---------- 导出 ---------- */
  async function exportTab(p) {
    p.innerHTML = `<h1>数据导出</h1><div class="notice">导出数据目录下所有 JSON（货架、规则、统计、配置等），不含 API Key。用于备份或迁移。</div><div><button class="btn pri" id="ex">下载导出文件</button></div>`;
    $("#ex").addEventListener("click", async () => { const j = await api("api/admin/export"); download(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" }), `${j.platform}-export-${j.exportedAt.slice(0, 10)}.json`); });
  }

  boot();
})();
