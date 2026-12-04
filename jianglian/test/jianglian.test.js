"use strict";
const test = require("node:test");
const { before, after } = test;
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "jl-test-"));
process.env.ADMIN_PASSWORD = "test-pw-123";
const Gate = require("../public/core/gate.js");
const R = require("../agents/rules.js");
const KB = require("../agents/knowledge.js");
const QUIZ = require("../agents/quiz.js");
const defs = require("../agents");
const { createApp } = require("../core/app");
const { extend } = require("../agents/routes");

const app = createApp({ root: path.join(__dirname, ".."), id: "jianglian", name: "匠链", version: "test", agents: defs, rules: R, content: require("../agents/content"), extend });
let base, server;
before(() => new Promise(r => { server = app.listen(0, () => { base = "http://127.0.0.1:" + server.address().port; r(); }); }));
after(() => server.close());
const j = async (p, o = {}) => { const r = await fetch(base + p, Object.assign({}, o, { headers: Object.assign({ "Content-Type": "application/json" }, o.headers || {}) }, o.body && typeof o.body !== "string" ? { body: JSON.stringify(o.body) } : {})); let b = null; try { b = await r.json(); } catch (e) { /* 非 JSON */ } return { s: r.status, b, h: r.headers }; };
async function login() { const r = await fetch(base + "/api/jl/role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: "test-pw-123" }) }); return r.headers.get("set-cookie").split(";")[0]; }

/* ---------- 规则 ---------- */
test("规则正则保留反斜杠", () => assert.ok(R.regex.every(x => x.re.includes("\\"))));
test("涉密：军品、军品编号、GJB 为红色", () => {
  for (const t of ["这批是军品订单", "图纸 JP-20381 的锻件", "按 GJB 2744 验收"]) assert.strictEqual(Gate.classify(t, R).level, "red", t);
});
test("客户、单号、图号、设备、金额：黄色且自动脱敏，无需确认", () => {
  const r = Gate.classify("宝钛华神的 GD-2024-0815 工单，图号 TH-20381，3号锻压机，合同 12.5万元", R);
  assert.strictEqual(r.level, "yellow");
  assert.ok(r.hits.length >= 5 && r.hits.every(h => h.pii && h.mask), JSON.stringify(r.hits));
});
test("普通工艺问题为绿色", () => assert.strictEqual(Gate.classify("TC4 饼材第三火表面出现横向裂纹，温度 820℃", R).level, "green"));

/* ---------- 路由与兜底 ---------- */
test("本机路由：一句话交给对口的货架项", () => {
  const cases = { "TC4 饼材表面裂纹": "jl-forge", "焊缝发蓝了": "jl-weld", "磨齿机报警温度高": "jl-grind", "加热炉跳闸了帮我报修": "jl-order", "车削粘刀崩刃": "jl-machining", "这批锻件报废率高": "jl-process", "查库存和材质书": "jl-stock", "焊缝探伤记录": "jl-weldqc", "锻压机有异响": "jl-maint" };
  for (const [t, id] of Object.entries(cases)) assert.strictEqual(KB.route(t), id, t);
});
test("货架含 PRD 要求的 8 项", () => {
  const names = KB.SHELF.map(s => s.name);
  for (const n of ["钛合金锻造缺陷诊断", "钛合金焊接技能包", "磨齿机故障诊断", "工单流转", "钛合金加工助手", "设备维护专家", "工艺优化顾问", "焊接质量管控"]) assert.ok(names.includes(n), n);
});
test("锻造诊断兜底：原因占比合计 100，820℃ 时温度偏低排第一", () => {
  const o = defs.forgeFallback("TC4 饼材", { material: "TC4", type: "饼材", temp: "820", fire: "3", defect: "表面横向裂纹" });
  assert.ok(o.causes.length <= 5 && o.causes.length >= 3);
  assert.ok(Math.abs(o.causes.reduce((a, c) => a + c.pct, 0) - 100) <= 2);
  assert.strictEqual(o.causes[0].name, "终锻温度偏低");
  assert.ok(o.cautions.includes("以下判断需现场师傅确认。"));
});
test("锻造诊断兜底：折叠、过热分别识别", () => {
  assert.ok(defs.forgeFallback("", { defect: "表面有折叠" }).causes[0].name.includes("飞边"));
  assert.ok(defs.forgeFallback("", { defect: "过热粗晶", temp: "990" }).causes[0].name.includes("相变点"));
});
test("题库 CSV：引号、逗号、表头、错误行", () => {
  const { list, errors } = QUIZ.fromCSV('题干,选项,答案,解析\n"温度低于 850℃，怎么办？","停锻|继续,再说",A,解析\n坏行,只有一个,A\n');
  assert.strictEqual(list.length, 1); assert.strictEqual(list[0].options[1], "继续,再说"); assert.strictEqual(errors.length, 1);
});

/* ---------- 接口 ---------- */
test("运行锻造诊断：需要票据，带票据返回示例输出", async () => {
  const body = { input: "TC4 饼材，温度 820℃。缺陷：表面裂纹", fields: { material: "TC4", temp: "820", defect: "表面裂纹" } };
  assert.strictEqual((await j("/api/run/jl-forge", { method: "POST", body })).s, 401);
  const g = await j("/api/gate", { method: "POST", body: Object.assign({ confirm: true }, body) });
  const r = await j("/api/run/jl-forge", { method: "POST", body: Object.assign({ ticket: g.b.ticket, cat: "锻造" }, body) });
  assert.strictEqual(r.s, 200); assert.ok(r.b.demo); assert.strictEqual(r.b.data.causes[0].name, "终锻温度偏低");
});
test("涉密内容在服务端复判也被拦截", async () => {
  const r = await j("/api/gate", { method: "POST", body: { input: "军品 JP-2038 锻件裂纹", confirm: true } });
  assert.strictEqual(r.s, 403);
});
test("元数据只给关键词，不给经验正文", async () => {
  const r = await j("/api/jl/meta");
  assert.strictEqual(r.s, 200); assert.ok(r.b.route.length >= 9);
  assert.ok(!JSON.stringify(r.b.route).includes("终锻一般不低于"));
});
test("Skill 提交 → 审批上架 → 版本递增 → 可运行", async () => {
  const sk = { name: "TA15 环件辗扩要点", process: "环件辗扩", author: "孙师傅", points: "辗扩前坯料温度要均匀，壁厚差控制在 2mm 以内", examples: [{ q: "环件椭圆怎么办", a: "先查坯料温度是否均匀" }, { q: "壁厚不均", a: "检查芯辊进给" }, { q: "表面折叠", a: "清除毛刺后再辗" }] };
  assert.strictEqual((await j("/api/jl/skills", { method: "POST", body: Object.assign({}, sk, { examples: sk.examples.slice(0, 2) }) })).s, 400);
  assert.strictEqual((await j("/api/jl/skills", { method: "POST", body: Object.assign({}, sk, { points: "军品环件辗扩的温度要求和要点" }) })).s, 403);
  assert.strictEqual((await j("/api/jl/skills", { method: "POST", body: Object.assign({}, sk, { points: "宝钛华神的环件辗扩温度要均匀" }) })).s, 422);
  const a = await j("/api/jl/skills", { method: "POST", body: sk }); assert.strictEqual(a.s, 200); assert.strictEqual(a.b.skill.status, "pending");
  assert.strictEqual((await j(`/api/jl/admin/skills/${a.b.skill.id}/approve`, { method: "POST", body: {} })).s, 401);
  const ck = await login();
  const ok = await j(`/api/jl/admin/skills/${a.b.skill.id}/approve`, { method: "POST", body: {}, headers: { Cookie: ck } });
  assert.strictEqual(ok.b.skill.version, "v1.0");
  const b2 = await j("/api/jl/skills", { method: "POST", body: sk });
  const ok2 = await j(`/api/jl/admin/skills/${b2.b.skill.id}/approve`, { method: "POST", body: {}, headers: { Cookie: ck } });
  assert.strictEqual(ok2.b.skill.version, "v1.1");
  const meta = await j("/api/jl/meta"); assert.strictEqual(meta.b.userSkills.length, 1); assert.strictEqual(meta.b.userSkills[0].version, "v1.1");
  const body = { input: "环件椭圆怎么办", fields: { skillId: b2.b.skill.id } };
  const g = await j("/api/gate", { method: "POST", body: Object.assign({ confirm: true }, body) });
  const r = await j("/api/run/jl-skill", { method: "POST", body: Object.assign({ ticket: g.b.ticket }, body) });
  assert.strictEqual(r.b.data.conclusion, "先查坯料温度是否均匀");
  const st = await j("/api/jl/skills/status?ids=" + a.b.skill.id); assert.strictEqual(st.b.skills[0].status, "replaced");
});
test("工单：未脱敏的内部信息拒收，脱敏后可提交，管理员审批", async () => {
  assert.strictEqual((await j("/api/jl/approvals", { method: "POST", body: { title: "报修单：3号锻压机异响", fields: [] } })).s, 422);
  const a = await j("/api/jl/approvals", { method: "POST", body: { kind: "报修单", title: "报修单：[设备1]异响", fields: [{ k: "现象", v: "[设备1]运行有异响" }], from: "刘师傅", shop: "锻造" } });
  assert.strictEqual(a.s, 200);
  const ck = await login();
  const r = await j(`/api/jl/admin/approvals/${a.b.approval.id}/approve`, { method: "POST", body: {}, headers: { Cookie: ck } });
  assert.strictEqual(r.b.approval.status, "approved");
});
test("语音：类型、时长、文件名校验", async () => {
  const bad = await fetch(base + "/api/jl/audio", { method: "POST", headers: { "Content-Type": "application/x-msdownload" }, body: new Uint8Array([1, 2]) });
  assert.strictEqual(bad.status, 415);
  const long = await fetch(base + "/api/jl/audio", { method: "POST", headers: { "Content-Type": "audio/webm", "X-Duration": "90" }, body: new Uint8Array([1, 2]) });
  assert.strictEqual(long.status, 400);
  const ok = await (await fetch(base + "/api/jl/audio", { method: "POST", headers: { "Content-Type": "audio/webm;codecs=opus", "X-Duration": "12" }, body: new Uint8Array([26, 69, 223, 163]) })).json();
  assert.match(ok.id, /^a-[0-9a-f]{16}\.webm$/);
  const g = await fetch(base + "/api/jl/audio/" + ok.id); assert.strictEqual(g.status, 200); assert.strictEqual(g.headers.get("content-type"), "audio/webm");
  assert.strictEqual((await fetch(base + "/api/jl/audio/..%2Fticket.key")).status, 404);
  const rv = await j("/api/jl/reviews", { method: "POST", body: { qid: "q1", craft: "李师傅", text: "先停锻再回炉", audio: ok.id, sec: 12 } });
  assert.strictEqual(rv.s, 200);
});
test("驾驶舱：需管理员；演示数据可清除；合规率口径", async () => {
  assert.strictEqual((await j("/api/jl/cockpit")).s, 401);
  const ck = await login(), H = { Cookie: ck };
  const d = await j("/api/jl/cockpit", { headers: H });
  assert.strictEqual(d.b.demo, true); assert.strictEqual(d.b.kpi.total, 12860);
  const g = d.b.gate; assert.strictEqual(((g.green + g.yellow) / (g.green + g.yellow + g.red) * 100).toFixed(1), "86.9");
  await j("/api/jl/admin/config", { method: "PUT", body: { demo: false, weights: { calls: 100, likes: 0, apprentices: 0, skills: 0 } }, headers: H });
  const real = await j("/api/jl/cockpit", { headers: H });
  assert.strictEqual(real.b.demo, false); assert.ok(real.b.kpi.total >= 1); assert.ok(real.b.shops["锻造"] >= 1);
  assert.strictEqual(real.b.board[0].name, "李师傅"); assert.strictEqual(real.b.board[0].score, 100);
});
test("角色校验：密码错误 401", async () => {
  assert.strictEqual((await j("/api/jl/role", { method: "POST", body: { password: "wrong" } })).s, 401);
});
test("题库导入需要管理员，涉密题目拒收", async () => {
  assert.strictEqual((await j("/api/jl/admin/quiz", { method: "PUT", body: { csv: "a,b|c,A" } })).s, 401);
  const ck = await login();
  assert.strictEqual((await j("/api/jl/admin/quiz", { method: "PUT", body: { csv: "军品锻件怎么验收,甲|乙,A" }, headers: { Cookie: ck } })).s, 403);
  const ok = await j("/api/jl/admin/quiz", { method: "PUT", body: { csv: "题干,选项,答案\nTC4 终锻温度不低于？,750|850,B" }, headers: { Cookie: ck } });
  assert.strictEqual(ok.b.count, 1);
});
