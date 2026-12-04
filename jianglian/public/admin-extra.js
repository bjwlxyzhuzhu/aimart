/* 匠链专属管理页签：Skill 审批、工单审批、练习题库（CSV 导入）、师傅点评、驾驶舱设置 */
window.ADMIN_EXTRA = [
  {
    id: "jl-skills", name: "Skill 审批",
    async render(p, C) {
      const { esc, api, toast, modal } = C;
      const ST = { pending: ["yellow", "待审批"], approved: ["green", "已上架"], rejected: ["red", "已退回"], replaced: ["", "旧版本"] };
      const draw = async () => {
        const { skills } = await api("/api/jl/admin/skills");
        skills.sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || String(b.submittedAt).localeCompare(String(a.submittedAt)));
        p.innerHTML = `<h1>Skill 审批</h1><div class="notice">工匠在“我的 → 提交 Skill”里提交的经验包。通过后上架到货架，同名 Skill 再次通过时版本号自动 +0.1，旧版本下架。</div>
          <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>名称</th><th>提交人</th><th>状态</th><th>版本</th><th>提交时间</th><th></th></tr></thead><tbody>
          ${skills.map(s => `<tr><td><b>${esc(s.name)}</b><br><span class="small muted">${esc(s.process)} · ${esc(s.chain)} ${esc(s.family)}</span><details class="small"><summary>要点与示例</summary><p style="white-space:pre-wrap">${esc(s.points)}</p>${s.examples.map(e => `<p><b>问：</b>${esc(e.q)}<br>答：${esc(e.a)}</p>`).join("")}</details></td>
            <td>${esc(s.author)}</td><td><span class="badge ${ST[s.status][0]}">${ST[s.status][1]}</span>${s.reason ? `<br><span class="small muted">${esc(s.reason)}</span>` : ""}</td><td>${esc(s.version || "")}</td><td class="small">${esc(String(s.submittedAt).slice(0, 16).replace("T", " "))}</td>
            <td style="white-space:nowrap">${s.status === "pending" ? `<button class="btn pri sm" data-ok="${esc(s.id)}">通过</button> <button class="btn danger sm" data-no="${esc(s.id)}">退回</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="6" class="muted">还没有提交的 Skill</td></tr>'}
          </tbody></table></div></section>`;
        p.querySelectorAll("[data-ok]").forEach(b => b.addEventListener("click", async () => { const j = await api(`/api/jl/admin/skills/${encodeURIComponent(b.dataset.ok)}/approve`, { body: {} }); toast("已上架 " + j.skill.version); draw(); }));
        p.querySelectorAll("[data-no]").forEach(b => b.addEventListener("click", async () => {
          const reason = await modal('<h3>退回这个 Skill</h3><input class="input" id="rs" maxlength="200" placeholder="退回理由，提交人能看到">', { okText: "退回", collect: m => m.querySelector("#rs").value });
          if (reason === false) return;
          await api(`/api/jl/admin/skills/${encodeURIComponent(b.dataset.no)}/reject`, { body: { reason } }); toast("已退回"); draw();
        }));
      };
      await draw();
    }
  },
  {
    id: "jl-orders", name: "工单审批",
    async render(p, C) {
      const { esc, api, toast } = C;
      const draw = async () => {
        const { approvals } = await api("/api/jl/approvals");
        p.innerHTML = `<h1>工单审批</h1><div class="notice">工单流转智能体起草、一线提交的单据。内容已在提交人本机脱敏，[设备1] 等占位符的原文只在提交人本机。</div>
          <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>单据</th><th>提交人</th><th>状态</th><th>时间</th><th></th></tr></thead><tbody>
          ${approvals.map(a => `<tr><td><b>${esc(a.title)}</b><details class="small"><summary>内容</summary>${a.fields.map(f => `<p><b>${esc(f.k)}：</b>${esc(f.v)}</p>`).join("")}</details></td><td>${esc(a.from)}${a.shop ? `<br><span class="small muted">${esc(a.shop)}车间</span>` : ""}</td>
            <td><span class="badge ${a.status === "approved" ? "green" : a.status === "pending" ? "yellow" : "red"}">${{ approved: "已通过", pending: "待审批", rejected: "已退回" }[a.status]}</span></td><td class="small">${esc(String(a.at).slice(0, 16).replace("T", " "))}</td>
            <td style="white-space:nowrap">${a.status === "pending" ? `<button class="btn pri sm" data-a="approve" data-id="${esc(a.id)}">通过</button> <button class="btn danger sm" data-a="reject" data-id="${esc(a.id)}">退回</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">还没有单据</td></tr>'}
          </tbody></table></div></section>`;
        p.querySelectorAll("[data-a]").forEach(b => b.addEventListener("click", async () => { await api(`/api/jl/admin/approvals/${encodeURIComponent(b.dataset.id)}/${b.dataset.a}`, { body: {} }); toast("已处理"); draw(); }));
      };
      await draw();
    }
  },
  {
    id: "jl-quiz", name: "练习题库",
    async render(p, C) {
      const { esc, api, toast, modal } = C;
      const draw = async () => {
        const { questions } = await api("/api/jl/quiz");
        p.innerHTML = `<h1>练习题库</h1>
          <div class="notice">每天从题库里按日期抽 5 道给一线练习。CSV 每行一题：<b>题干,选项（用 | 分隔）,答案（A/B/C/D）,解析,类型,关联Skill</b>。第一行可以是表头。导入会替换整个题库，题目不能含涉密或客户、单号等内部信息。</div>
          <section class="card card-b" style="display:grid;gap:12px">
            <input type="file" class="input" id="qf" accept=".csv,text/csv">
            <textarea class="textarea" id="qc" style="min-height:160px;font-family:var(--mono);font-size:13px" placeholder="题干,选项,答案,解析,类型,关联Skill&#10;TC4 终锻温度一般不低于多少？,750℃|850℃|1000℃,B,低于 850℃ 塑性差易开裂,情境题,jl-forge"></textarea>
            <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn pri" id="qi">导入并替换</button><button class="btn ghost" id="qd">导出当前题库 CSV</button><button class="btn ghost" id="qr">恢复内置题库</button></div>
          </section>
          <section class="card"><div class="card-h"><h3>当前 ${questions.length} 题</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>题干</th><th>答案</th><th>类型</th></tr></thead><tbody>
          ${questions.map((q, i) => `<tr><td class="num">${i + 1}</td><td>${esc(q.stem)}<br><span class="small muted">${q.options.map((o, j) => "ABCD"[j] + ". " + esc(o)).join("　")}</span></td><td>${"ABCD"[q.answer]}</td><td class="small">${esc(q.kind)}</td></tr>`).join("")}
          </tbody></table></div></section>`;
        p.querySelector("#qf").addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 2 * 1024 * 1024) return toast("文件超过 2MB"); p.querySelector("#qc").value = await f.text(); });
        p.querySelector("#qi").addEventListener("click", async () => {
          const csv = p.querySelector("#qc").value.trim(); if (!csv) return toast("先选择文件或粘贴 CSV");
          if (!(await modal("<h3>替换整个题库？</h3><p>当前题库会被 CSV 里的题目替换。今天已抽到的题会变。</p>", { okText: "替换" }))) return;
          try { const j = await api("/api/jl/admin/quiz", { method: "PUT", body: { csv } }); toast(`已导入 ${j.count} 题` + (j.errors.length ? `，跳过 ${j.errors.length} 行` : "")); draw(); }
          catch (e) { modal(`<h3>没有导入</h3><p>${esc(e.message)}</p>${e.data && e.data.errors ? `<ul class="ul small">${e.data.errors.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}`, { cancel: false, okText: "知道了" }); }
        });
        p.querySelector("#qd").addEventListener("click", () => {
          const q = s => `"${String(s == null ? "" : s).replace(/"/g, '""')}"`;
          const rows = [["题干", "选项", "答案", "解析", "类型", "关联Skill"].join(",")].concat(questions.map(x => [x.stem, x.options.join("|"), "ABCD"[x.answer], x.explain, x.kind, x.skill].map(q).join(",")));
          C.download(new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" }), "jianglian-quiz.csv");
        });
        p.querySelector("#qr").addEventListener("click", async () => { if (!(await modal("<h3>恢复内置的 10 道题？</h3>", { okText: "恢复" }))) return; await api("/api/jl/admin/quiz/reset", { body: {} }); toast("已恢复"); draw(); });
      };
      await draw();
    }
  },
  {
    id: "jl-reviews", name: "师傅点评",
    async render(p, C) {
      const { esc, api, toast, modal } = C;
      const draw = async () => {
        const { reviews } = await api("/api/jl/reviews");
        p.innerHTML = `<h1>师傅点评</h1><div class="notice">工匠在“师徒”里给练习题录的语音和文字点评。语音存放在 /data/audio，每段不超过 60 秒。</div>
          <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>题目</th><th>工匠</th><th>点评</th><th>时间</th><th></th></tr></thead><tbody>
          ${reviews.slice().reverse().map(r => `<tr><td>${esc(r.qid)}</td><td>${esc(r.craft)}</td><td>${esc(r.text)}${r.audio ? `<audio controls preload="none" src="/api/jl/audio/${esc(r.audio)}" style="display:block;height:32px;margin-top:6px"></audio>` : ""}</td><td class="small">${esc(String(r.at).slice(0, 16).replace("T", " "))}</td><td><button class="btn danger sm" data-del="${esc(r.id)}">删除</button></td></tr>`).join("") || '<tr><td colspan="5" class="muted">还没有点评</td></tr>'}
          </tbody></table></div></section>`;
        p.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => { if (!(await modal("<h3>删除这条点评？</h3><p>文字和语音文件都会删除，无法恢复。</p>", { okText: "删除" }))) return; await api("/api/jl/admin/reviews/" + encodeURIComponent(b.dataset.del), { method: "DELETE" }); toast("已删除"); draw(); }));
      };
      await draw();
    }
  },
  {
    id: "jl-cockpit", name: "驾驶舱设置",
    async render(p, C) {
      const { esc, api, toast } = C;
      const c = await api("/api/jl/admin/config");
      const L = { calls: "经验被调用次数", likes: "“有用”反馈数", apprentices: "带徒人数", skills: "上架 Skill 数" };
      p.innerHTML = `<h1>驾驶舱设置</h1>
        <section class="card card-b" style="display:grid;gap:14px"><h3>数据来源</h3>
          <label style="display:flex;gap:10px;align-items:center"><span class="switch"><input type="checkbox" id="dm" ${c.demo ? "checked" : ""}><span></span></span>显示演示数据（248、12,860 等示意数字，界面标“演示数据”）</label>
          <p class="small muted">关掉后显示真实统计：调用次数、合规判定、各车间调用、练习完成数。合规率 =（放行 + 脱敏）÷ 全部判定。</p></section>
        <section class="card card-b" style="display:grid;gap:14px"><h3>工匠影响力权重</h3><p class="small muted">每项先按全部工匠中的最高值归一，再按权重加权，折算成 100 分制。</p>
          ${Object.keys(L).map(k => `<label class="field"><span>${L[k]}：<b id="v-${k}">${c.weights[k]}</b></span><input type="range" min="0" max="100" step="5" value="${c.weights[k]}" data-w="${k}"></label>`).join("")}
          <div><button class="btn pri" id="sv">保存</button></div></section>`;
      p.querySelectorAll("[data-w]").forEach(r => r.addEventListener("input", () => { p.querySelector("#v-" + r.dataset.w).textContent = r.value; }));
      p.querySelector("#sv").addEventListener("click", async () => {
        const weights = {}; p.querySelectorAll("[data-w]").forEach(r => { weights[r.dataset.w] = Number(r.value); });
        await api("/api/jl/admin/config", { method: "PUT", body: { demo: p.querySelector("#dm").checked, weights } }); toast("已保存");
      });
      p.querySelector("#dm").addEventListener("change", async e => { await api("/api/jl/admin/config", { method: "PUT", body: { demo: e.target.checked } }); toast(e.target.checked ? "已显示演示数据" : "已切换为真实统计"); });
      void esc;
    }
  }
];
