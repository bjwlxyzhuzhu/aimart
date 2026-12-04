/* 关员平台专属管理页签：知识库（上传公开法规、政策原文） */
window.ADMIN_EXTRA = [{
  id: "kb", name: "知识库",
  async render(p, C) {
    const { esc, api, toast, modal } = C;
    const draw = async () => {
      const { docs } = await api("/api/kb");
      p.innerHTML = `<h1>知识库</h1>
        <div class="notice">只上传公开发布的法规、政策原文（PDF、DOCX、TXT，20MB 以内）。上传后抽取纯文本并过合规门，含红色拦截词的文件会被拒收。文件名由服务端重新生成。扫描版 PDF 没有文字层，需先转成文字。</div>
        <section class="card card-b" style="display:grid;gap:12px">
          <input type="file" id="kbf" accept=".pdf,.docx,.txt" class="input">
          <div><button class="btn pri" id="kbu">上传</button> <span class="small muted" id="kbm"></span></div>
        </section>
        <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>名称</th><th>类型</th><th>字数</th><th>上传时间</th><th></th></tr></thead><tbody>
        ${docs.map(d => `<tr><td>${esc(d.name)} ${d.sample ? '<span class="badge yellow">示例</span>' : ""}${d.yellow ? '<span class="badge yellow">含个人信息/企业名</span>' : ""}</td><td>${esc(d.ext.toUpperCase())}</td><td class="num">${d.chars}</td><td class="small">${esc(String(d.uploadedAt).slice(0, 16).replace("T", " "))}</td><td><button class="btn danger sm" data-del="${esc(d.id)}">删除</button></td></tr>`).join("") || '<tr><td colspan="5" class="muted">还没有文档</td></tr>'}
        </tbody></table></div></section>`;
      p.querySelector("#kbu").addEventListener("click", async () => {
        const f = p.querySelector("#kbf").files[0], m = p.querySelector("#kbm");
        if (!f) return toast("请选择文件");
        if (f.size > 20 * 1024 * 1024) return toast("文件超过 20MB");
        if (!/\.(pdf|docx|txt)$/i.test(f.name)) return toast("只支持 PDF、DOCX、TXT");
        m.textContent = "上传并抽取文字中…";
        const r = await fetch("/api/admin/kb", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/octet-stream", "X-Filename": encodeURIComponent(f.name) }, body: f });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { m.textContent = ""; return modal(`<h3>未能上传</h3><p>${esc(j.error || "上传失败")}</p>${(j.hits || []).length ? `<ul class="hits">${j.hits.map(h => `<li><mark class="hit red">${esc(h.text)}</mark><span class="muted">${esc(h.reason)}</span></li>`).join("")}</ul>` : ""}`, { cancel: false, okText: "知道了" }); }
        toast(`已上传：${j.doc.name}（${j.doc.chars} 字）`); draw();
      });
      p.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => {
        if (!(await modal("<h3>删除这份文档？</h3><p>原文件和抽取的文字都会删除，无法恢复。</p>", { okText: "删除" }))) return;
        await api("/api/admin/kb/" + encodeURIComponent(b.dataset.del), { method: "DELETE" }); toast("已删除"); draw();
      }));
    };
    await draw();
  }
}];
