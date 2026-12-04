"use strict";
const test = require("node:test");
const assert = require("node:assert");
const R = require("../core/redact.js");

const red = t => R.redact(t, R.createSession());
const types = t => R.detect(t).map(d => d.type);
const values = (t, type) => R.detect(t).filter(d => d.type === type).map(d => d.value);

// [文本, 类型, 应识别出的原文]
const CASES = [
  ["联系电话：13812345678", "phone", "13812345678"],
  ["手机 139 1234 5678 请回电", "phone", "139 1234 5678"],
  ["电话15009171234。", "phone", "15009171234"],
  ["+86 18629001122 是家属电话", "phone", "+86 18629001122"],
  ["号码是17791234567", "phone", "17791234567"],
  ["座机 0917-3261234", "tel", "0917-3261234"],
  ["办公电话029-88661234转", "tel", "029-88661234"],
  ["身份证610302198805124513", "id", "610302198805124513"],
  ["证件号：11010519491231002X，", "id", "11010519491231002X"],
  ["身份证号 61030219900101123x", "id", "61030219900101123x"],
  ["邮箱 zhang.san@example.com", "email", "zhang.san@example.com"],
  ["发到 a_b@hospital.org.cn 即可", "email", "a_b@hospital.org.cn"],
  ["车牌陕C12345停在楼下", "plate", "陕C12345"],
  ["京A·D1234 已登记", "plate", "京A·D1234"],
  ["住院号：20261204001", "mrn", "20261204001"],
  ["病案号 BA-778812", "mrn", "BA-778812"],
  ["门诊号:MZ20261201", "mrn", "MZ20261201"],
  ["住址：北京市朝阳区建国路88号", "addr", "北京市朝阳区建国路88号"],
  ["家住陕西省宝鸡市渭滨区经二路12号3单元", "addr", "陕西省宝鸡市渭滨区经二路12号3单元"],
  ["现住宝鸡市金台区东风路45号院", "addr", "宝鸡市金台区东风路45号院"],
  ["地址：西安市雁塔区科技路10号", "addr", "西安市雁塔区科技路10号"],
  ["处理XX贸易有限公司的业务", "org", "XX贸易有限公司"],
  ["宝鸡钛华神材料股份有限公司来函", "org", "宝鸡钛华神材料股份有限公司"],
  ["委托陕西远航国际货运代理有限责任公司办理", "org", "陕西远航国际货运代理有限责任公司"],
  ["患者张三，男，62岁", "name", "张三"],
  ["患者王建国因咳嗽入院", "name", "王建国"],
  ["联系人：李四", "name", "李四"],
  ["家属刘晓梅陪同", "name", "刘晓梅"],
  ["姓名：赵敏", "name", "赵敏"],
  ["病人陈红女，45岁", "name", "陈红"],
  ["请李女士明天复查", "name", "李女士"],
  ["王先生来电咨询", "name", "王先生"],
  ["患儿周子涵，5岁", "name", "周子涵"],
  ["医保卡号：A12345678901", "card", "A12345678901"]
];

for (const [text, type, value] of CASES) {
  test(`识别 ${type}：${text}`, () => {
    const v = values(text, type);
    assert.ok(v.includes(value), `应识别出 ${value}，实际 ${JSON.stringify(R.detect(text))}`);
    const out = red(text).text;
    assert.ok(!out.includes(value), `脱敏后不应再出现 ${value}：${out}`);
  });
}

// 不应误判
const CLEAN = [
  "反复胸闷3天，加重1天入院",
  "血压160/95mmHg，心率88次/分",
  "每日两次，每次2喷",
  "慢阻肺急性加重，建议吸入治疗",
  "TC4锻件第三火锻打时表面出现细小横向裂纹",
  "温度820℃，变形量35%",
  "本次政策对外贸企业有哪些具体支持措施",
  "地方请说明具体情况"
];
for (const t of CLEAN) test(`不误判：${t}`, () => assert.deepStrictEqual(types(t), []));

test("Y2 示例：识别姓名1、电话1、地址1", () => {
  const t = "患者张三，男，62岁，因“反复胸闷3天，加重1天”入院。既往高血压病史10年，规律服用降压药。查体：血压160/95mmHg，心率88次/分。建议完善心电图、心脏彩超，给予对症治疗。患者家属联系电话：13812345678，住址：北京市朝阳区建国路88号。";
  const r = red(t);
  assert.ok(r.text.includes("[姓名1]") && r.text.includes("[电话1]") && r.text.includes("[地址1]"), r.text);
  for (const s of ["张三", "13812345678", "建国路88号"]) assert.ok(!r.text.includes(s));
  assert.strictEqual(r.items.length, 3);
});

test("同一原文在同一会话映射到同一占位符", () => {
  const s = R.createSession();
  const a = R.redact("患者张三复查，张三家属电话13800001111", s);
  const b = R.redact("再次联系13800001111", s);
  assert.strictEqual((a.text.match(/\[电话1\]/g) || []).length, 1);
  assert.ok(b.text.includes("[电话1]"));
  assert.ok(!a.text.includes("13800001111"));
});

test("不同原文编号递增", () => {
  const r = red("电话13800001111，另一个13900002222");
  assert.ok(r.text.includes("[电话1]") && r.text.includes("[电话2]"));
});

test("还原结果在本地替换回原文", () => {
  const s = R.createSession();
  const r = R.redact("患者张三，电话13812345678", s);
  assert.strictEqual(R.restore("请通知[姓名1]，号码[电话1]，[地址9]不存在", s), "请通知张三，号码13812345678，[地址9]不存在");
  assert.ok(r.text.includes("[姓名1]"));
});

test("清除对照表后无法还原", () => {
  const s = R.createSession(); R.redact("电话13812345678", s); R.clear(s);
  assert.strictEqual(R.restore("[电话1]", s), "[电话1]");
  assert.strictEqual(s.items.length, 0);
});

test("手动追加脱敏", () => {
  const s = R.createSession();
  const out = R.redactExtra("老马说设备坏了", "老马", "name", s);
  assert.strictEqual(out, "[姓名1]说设备坏了");
});

test("身份证不会被当成手机号", () => {
  const d = R.detect("身份证610302198805124513");
  assert.deepStrictEqual(d.map(x => x.type), ["id"]);
});

test("placeholdersIn 只取占位符", () => {
  assert.deepStrictEqual(R.placeholdersIn("给[姓名1]打[电话2]，不是[abc"), ["[姓名1]", "[电话2]"]);
});

test("对照表只在会话对象里，脱敏结果不含原文", () => {
  const s = R.createSession(); const r = R.redact("联系人：李四，13700001234", s);
  assert.ok(!JSON.stringify({ text: r.text }).includes("李四"));
  assert.strictEqual(s.items.length, 2);
});
