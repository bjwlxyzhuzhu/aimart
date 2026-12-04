"use strict";
const test = require("node:test");
const assert = require("node:assert");
const os = require("os");
const path = require("path");
const fs = require("fs");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "gate-test-"));
const Gate = require("../public/core/gate.js");
const gate = require("../core/gate.js");

const RULES = { pii: true, red: [{ w: "布控", reason: "布控信息" }, { w: "风险参数", reason: "风控参数" }], yellow: [{ w: "改成每天", reason: "剂量须医生决定" }], regex: [{ re: "绝密|机密", level: "red", reason: "密级" }] };

test("红色：命中拦截词", () => {
  const r = Gate.classify("请按照布控指令处理", RULES);
  assert.strictEqual(r.level, "red");
  assert.strictEqual(r.hits[0].text, "布控");
});
test("黄色：个人信息", () => {
  const r = Gate.classify("联系手机号13812345678", RULES);
  assert.strictEqual(r.level, "yellow"); assert.ok(r.hits[0].pii);
});
test("黄色：关键词提醒", () => assert.strictEqual(Gate.classify("帮我改成每天两次", RULES).level, "yellow"));
test("绿色：普通内容", () => assert.strictEqual(Gate.classify("慢阻肺患者如何做缩唇呼吸", RULES).level, "green"));
test("正则规则生效", () => assert.strictEqual(Gate.classify("这是机密文件", RULES).level, "red"));
test("H2 示例为红色", () => {
  const r = Gate.classify("请按照布控指令要求，处理XX贸易有限公司的相关业务，风险参数需要特别关注，联系手机号13812345678，尽快完成。", RULES);
  assert.strictEqual(r.level, "red");
  assert.ok(r.hits.some(h => h.level === "yellow"));
});

test("服务端：红色 403，黄色未确认 409，确认后签发票据", () => {
  gate.init(RULES);
  assert.strictEqual(gate.judge("布控名单", {}, false).status, 403);
  assert.strictEqual(gate.judge("改成每天三次", {}, false).status, 409);
  assert.strictEqual(gate.judge("改成每天三次", {}, true).status, 200);
});
test("票据绑定文本哈希；改过文本要重新判定", () => {
  gate.init(RULES);
  const t = gate.issue("正常问题", { a: "1" }, "green");
  assert.strictEqual(gate.check({ ticket: t, input: "正常问题", fields: { a: "1" } }).status, 200);
  assert.strictEqual(gate.check({ ticket: t, input: "加入布控", fields: { a: "1" } }).status, 403);
  assert.strictEqual(gate.check({ ticket: t, input: "换个普通问题", fields: { a: "1" } }).status, 200);
  assert.strictEqual(gate.check({ input: "x" }).status, 401);
  assert.strictEqual(gate.check({ ticket: t.slice(0, -2) + "xx", input: "正常问题", fields: { a: "1" } }).status, 401);
});
test("字段里的文字也参与判定", () => {
  gate.init(RULES);
  assert.strictEqual(gate.judge("", { note: "绝密" }, false).status, 403);
});

test("mask 规则：命中按个人信息处理（自动脱敏，无需确认）", () => {
  const rules = { pii: true, red: [], yellow: [{ w: "宝钛华神", reason: "客户名称", mask: true, as: "customer" }, { w: "改成每天", reason: "剂量" }], regex: [{ re: "\bGD-\d{4}\b", level: "yellow", reason: "工单号", mask: true, as: "order" }] };
  const r = Gate.classify("给宝钛华神的GD-2026工单", rules);
  assert.strictEqual(r.level, "yellow");
  assert.ok(r.hits.every(h => h.pii && h.mask));
  assert.ok(!Gate.classify("改成每天两次", rules).hits[0].pii);
  gate.init(RULES);
  const saved = gate.setRules(rules);
  assert.deepStrictEqual([saved.yellow[0].mask, saved.yellow[0].as, saved.regex[0].mask, saved.regex[0].as], [true, "customer", true, "order"]);
  assert.strictEqual(saved.yellow[1].mask, undefined);
});
test("新增占位类型：客户、单号、图号、设备", () => {
  const R = require("../public/core/redact.js"); const s = R.createSession();
  assert.strictEqual(R.redactExtra("宝钛华神来电", "宝钛华神", "customer", s), "[客户1]来电");
  assert.strictEqual(R.redactExtra("GD-2026 返修", "GD-2026", "order", s), "[单号1] 返修");
});

test("默认规则：剂量正则按正则生效（反斜杠未丢失）", () => {
  const R = require("../agents/rules.js");
  assert.ok(R.regex.every(x => x.re.indexOf("\\") >= 0));
  assert.strictEqual(Gate.classify("沙美特罗 50ug 减半", R).level, "yellow");
  assert.strictEqual(Gate.classify("慢阻肺患者如何做缩唇呼吸", R).level, "green");
});
