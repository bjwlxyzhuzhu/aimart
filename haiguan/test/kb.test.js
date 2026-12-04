"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "kb-test-"));
const kb = require("../agents/kb.js");
const gate = require("../core/gate.js");
const agents = require("../agents");
gate.init(require("../agents/rules.js"));
kb.init();

test("中文数字条款号", () => { assert.strictEqual(kb.cnNum("十二"), 12); assert.strictEqual(kb.cnNum("二十三"), 23); assert.strictEqual(kb.cnNum("一百零五"), 105); assert.strictEqual(kb.cnNum("7"), 7); });
test("拆条款，不把正文里的“依照第三条”当成新条款", () => {
  const a = kb.articles("第一条 总则。\n第二条 依照第三条执行。\n第三条 附则。");
  assert.deepStrictEqual(a.map(x => x.n), [1, 2, 3]);
  assert.ok(a[1].text.includes("依照第三条"));
});
test("内置 3 份示例材料", () => { const l = kb.list(); assert.strictEqual(l.filter(d => d.sample).length, 3); assert.ok(kb.text("sample-cbec").includes("第八条")); });
test("红色内容拒收，不支持的类型拒收", async () => {
  assert.strictEqual((await kb.add(Buffer.from("第一条 这是内部资料"), "a.txt", gate)).status, 403);
  assert.strictEqual((await kb.add(Buffer.from("hello world text"), "a.exe", gate)).status, 415);
  assert.strictEqual((await kb.add(Buffer.from("not a pdf at all"), "a.pdf", gate)).status, 422);
});
test("TXT 上传后可读取、可删除，文件名由服务端生成", async () => {
  const r = await kb.add(Buffer.from("第一条 公开政策。\n第二条 第二条内容。"), "../../evil.txt", gate);
  assert.ok(r.ok); assert.match(r.doc.id, /^kb-[a-z0-9]+-[0-9a-f]{6}$/); assert.ok(!r.doc.name.includes("/"));
  assert.ok(kb.text(r.doc.id).includes("公开政策"));
  assert.ok(kb.remove(r.doc.id)); assert.strictEqual(kb.text(r.doc.id), null);
});
test("text() 拒绝路径穿越", () => assert.strictEqual(kb.text("../config"), null));
test("出处校验：原文没有的条款标记为未找到", () => {
  const law = agents.find(a => a.id === "cus-law");
  const o = law.post({ points: [{ text: "x", source: "第二条" }, { text: "y", source: "第九十九条" }] }, "", { text: "第一条 甲。\n第二条 乙。" });
  assert.strictEqual(o.points[0].sourceOk, true); assert.strictEqual(o.points[1].sourceOk, false);
});
test("公文校对兜底：找出错别字与半角标点", () => {
  const p = agents.find(a => a.id === "cus-proof").fallback("截止目前，我关做为窗口,其它部门");
  const o = p.suggestions.map(s => s.orig);
  assert.ok(o.includes("截止目前") && o.includes("做为") && o.includes("其它") && o.some(x => x.includes(",")));
});

test("默认规则：18 位报关单号正则生效", () => {
  const R = require("../public/assets/rules-default.js");
  const G = require("../public/core/gate.js");
  assert.strictEqual(G.classify("报关 123456789012345678 已放行", R).hits.some(h => h.level === "yellow"), true);
});
