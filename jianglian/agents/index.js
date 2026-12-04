/* 匠链 · 智能体定义：锻造诊断（J3 表单）、工单流转（起草待审批）、其余工匠问答，以及用户提交 Skill 的通用执行器 */
"use strict";
const KB = require("./knowledge");
const DISCL = "以下判断需现场师傅确认。";

const QA_SCHEMA = '{"conclusion":"一句话结论","steps":["现场按顺序做的步骤，4～6 条"],"cautions":["注意事项，1～3 条"],"ask":["还需要现场确认的信息，0～3 条"]}';
const FORGE_SCHEMA = '{"conclusion":"一句话结论","causes":[{"name":"可能原因","pct":40,"why":"判断依据"}],"steps":["排查顺序，4～6 条"],"cautions":["注意事项"]}';
const ORDER_SCHEMA = '{"kind":"返修单|报修单|交接单","title":"单据标题","fields":[{"k":"字段名","v":"内容"}],"steps":["后续流程"]}';

const sysOf = (it, extra) => [
  `你是“${it.name}”，一个面向车间一线工人的工匠智能体，依据 ${it.author || "工匠"} 的现场经验作答。`,
  "用车间里的大白话，句子短，先说结论再说怎么做。不知道的就说需要现场确认，不要编造参数。",
  extra || "",
  "涉及安全、报废、放行的决定，提醒由班组长或工艺员确认。"
].join("\n");

function qaFallback(it) {
  return (input) => {
    const e = KB.match(it.k, input);
    if (!e) return { conclusion: `没在${it.author || "工匠"}的经验里找到对应情况，请补充现象（部位、颜色、声音、温度、什么时候出现）。`, steps: ["描述清楚现象和出现时机", "说明材料牌号、设备型号或工序", "必要时拍照给班组长看"], cautions: [DISCL], ask: ["具体是什么现象？", "什么时候开始出现的？"], basis: it.author + " " + it.version };
    return { conclusion: e.conclusion, steps: e.steps.slice(), cautions: (e.cautions || []).concat(DISCL), ask: [], basis: `${it.author} 经验 ${it.version}` };
  };
}

/* ---------- 锻造缺陷诊断（J3）：规则版给出原因占比与排查顺序 ---------- */
const CAUSES = {
  裂纹: [["终锻温度偏低", 34, "TC4 终锻一般不低于 850℃，温度低塑性差最易开裂"], ["模具或砧子预热不足", 26, "冷模接触高温坯料，表面急冷拉裂"], ["单次变形量过大", 18, "压下量过大时表面拉应力集中"], ["火次多、表面氧化层发脆", 12, "多次回炉形成富氧 α 层，表层变脆"], ["原材料表面缺陷", 10, "坯料原有划伤或夹杂在锻造中扩展"]],
  折叠: [["上一火毛刺、飞边被压入", 38, "毛刺未清就继续锻，被压进表面形成折叠"], ["单次压下量过大", 24, "金属流动不均，表层翻卷"], ["坯料倒角或圆角不足", 20, "棱角处金属先流动，形成重皮"], ["模具圆角过小", 18, "模锻件在圆角处容易出现折叠"]],
  过热: [["加热温度超过相变点", 40, "两相区锻造应在相变点以下 30～50℃加热"], ["保温时间过长", 24, "长时间保温晶粒长大"], ["炉温热电偶偏差", 20, "仪表显示正常但实际炉温偏高"], ["变形热累积", 16, "高速大变形时坯料内部温升"]],
  氧化: [["高温停留时间过长", 36, "钛在高温下吸氧形成 α 层"], ["重复回炉次数多", 28, "每回炉一次氧化层加厚"], ["炉内气氛控制不当", 20, "无保护气氛或涂层脱落"], ["后续去除余量不足", 16, "α 层没按工艺余量去除干净"]]
};
function defectOf(f, input) {
  const s = String(f.defect || "") + String(input || "");
  if (/折叠|夹层|重皮/.test(s)) return "折叠";
  if (/过热|粗晶|晶粒|温度高/.test(s)) return "过热";
  if (/氧化|α层|发黑|发脆/.test(s)) return "氧化";
  return "裂纹";
}
function forgeFallback(input, f) {
  f = f || {};
  const d = defectOf(f, input);
  const list = CAUSES[d].map(c => ({ name: c[0], pct: c[1], why: c[2] }));
  const t = parseFloat(f.temp), def = parseFloat(f.strain), fire = parseInt(f.fire, 10);
  const bump = (name, n, why) => { const c = list.find(x => x.name === name); if (c) { c.pct += n; if (why) c.why = why + "；" + c.why; } };
  if (d === "裂纹") {
    if (!isNaN(t) && t < 850) bump("终锻温度偏低", 18, `你填的温度 ${t}℃ 低于 850℃`);
    if (!isNaN(t) && t >= 900) bump("终锻温度偏低", -20);
    if (!isNaN(def) && def > 50) bump("单次变形量过大", 12, `变形量 ${def}% 偏大`);
    if (!isNaN(fire) && fire >= 3) bump("火次多、表面氧化层发脆", 10, `已到第 ${fire} 火`);
    if (/早班|第一件|刚开工/.test(String(input) + String(f.defect || ""))) bump("模具或砧子预热不足", 16, "开工第一件就出现");
  }
  if (d === "过热" && !isNaN(t) && t > 960) bump("加热温度超过相变点", 15, `温度 ${t}℃ 接近 TC4 相变点`);
  if (d === "氧化" && !isNaN(fire) && fire >= 3) bump("重复回炉次数多", 14, `已到第 ${fire} 火`);
  list.forEach(c => { c.pct = Math.max(3, c.pct); });
  const sum = list.reduce((a, c) => a + c.pct, 0);
  list.forEach(c => { c.pct = Math.round(c.pct / sum * 100); });
  list.sort((a, b) => b.pct - a.pct);
  const e = KB.K.forge.find(x => x.keys.some(k => d.includes(k) || k.includes(d))) || KB.K.forge[0];
  return { conclusion: e.conclusion, causes: list.slice(0, 5), steps: e.steps.slice(), cautions: [DISCL, "原因占比是相对可能性，不是统计概率。"], basis: "李师傅经验 v1.2" };
}
function forgePost(o) {
  if (!o || !Array.isArray(o.causes)) return o;
  o.causes = o.causes.filter(c => c && c.name).slice(0, 5).map(c => ({ name: String(c.name).slice(0, 40), pct: Math.max(0, Math.min(100, Math.round(Number(c.pct) || 0))), why: String(c.why || "").slice(0, 120) }));
  const sum = o.causes.reduce((a, c) => a + c.pct, 0) || 1;
  o.causes.forEach(c => { c.pct = Math.round(c.pct / sum * 100); });
  o.causes.sort((a, b) => b.pct - a.pct);
  o.cautions = (Array.isArray(o.cautions) ? o.cautions : []).concat(DISCL);
  o.basis = "李师傅经验 v1.2";
  return o;
}

/* ---------- 工单流转：起草单据 ---------- */
function orderFallback(input, f) {
  const s = String(input || "");
  const e = KB.match("order", s) || KB.K.order[0];
  const kind = (f && f.kind) || e.kind;
  const first = s.split(/[。\n！!]/)[0].slice(0, 30) || "现场情况";
  return { kind, title: `${kind}：${first}`, fields: [
    { k: "现象", v: s.slice(0, 200) || "（请补充）" },
    { k: "发生时间", v: (s.match(/(今天|昨天|早班|中班|夜班)[^，。]{0,8}/) || ["（请补充）"])[0] },
    { k: "影响", v: /交期|急|赶/.test(s) ? "可能影响交期" : "待班组长评估" },
    { k: "建议", v: e.steps[0] }
  ], steps: e.steps.slice(), basis: "工单流转 v1.0 · " + kind + "模板" };
}

/* ---------- 用户提交、审批上架的 Skill ---------- */
function skillOf(fields, ctx) {
  const id = fields && String(fields.skillId || "");
  return (ctx.store.read("skills.json", []) || []).find(s => s.id === id && s.status === "approved") || null;
}
function skillFallback(input, f, ctx) {
  const sk = skillOf(f, ctx);
  if (!sk) return { conclusion: "这个 Skill 不存在或还没通过审批。", steps: [], cautions: [DISCL], ask: [] };
  const s = String(input || "");
  const score = q => [...new Set(String(q))].filter(ch => /[一-龥A-Za-z0-9]/.test(ch) && s.includes(ch)).length;
  const ex = (sk.examples || []).slice().sort((a, b) => score(b.q) - score(a.q))[0];
  return { conclusion: ex ? ex.a : sk.points.slice(0, 80), steps: String(sk.points || "").split(/[\n；;]/).map(x => x.trim()).filter(Boolean).slice(0, 6), cautions: [DISCL], ask: [], basis: `${sk.author || "工匠"} · ${sk.name} ${sk.version}` };
}

const defs = KB.SHELF.map(it => {
  const base = { id: it.id, name: it.name, sub: it.sub, desc: it.desc, icon: it.icon, featured: !!it.featured, author: it.author, version: it.version,
    tags: [it.kind, it.chain, it.family], roles: ["一线工人", "班组长", "工匠"], layout: it.layout || "qa",
    context: async () => `【${it.author} 的现场经验，作答必须以此为依据】\n${KB.knowledgeText(it.k)}` };
  if (it.k === "forge") return Object.assign(base, { system: sysOf(it, "根据材料牌号、锻件类型、温度、变形量、火次和缺陷现象，列出最多 5 个可能原因及相对可能性（百分比，合计 100），再给排查顺序。"), schema: FORGE_SCHEMA, required: ["conclusion", "causes", "steps"], fallback: forgeFallback, post: forgePost });
  if (it.k === "order") return Object.assign(base, { system: sysOf(it, "根据现场描述起草一张单据（返修单、报修单或交接单之一），字段简洁。单据需审批后才生效。"), schema: ORDER_SCHEMA, required: ["kind", "title", "fields"], fallback: orderFallback });
  return Object.assign(base, { system: sysOf(it), schema: QA_SCHEMA, required: ["conclusion", "steps"], fallback: qaFallback(it), post: o => { o.cautions = (Array.isArray(o.cautions) ? o.cautions : []).concat(DISCL); o.basis = `${it.author} 经验 ${it.version}`; return o; } });
});

defs.push({
  id: "jl-skill", name: "工匠 Skill 执行器", sub: "运行审批上架的工匠 Skill", desc: "用户提交并经企业管理员审批的 Skill 由此执行。", icon: "star", tags: ["runner"], roles: [], layout: "qa", order: 99,
  system: "你是匠链平台上的工匠 Skill。严格按给出的 Skill 要点和示例问答作答，用车间大白话，先结论后步骤。",
  schema: QA_SCHEMA, required: ["conclusion", "steps"],
  context: async (input, f, ctx) => { const sk = skillOf(f, ctx); return sk ? `【Skill：${sk.name} ${sk.version}，适用工序：${sk.process}，作者：${sk.author}】\n要点：${sk.points}\n示例问答：\n${(sk.examples || []).map((e, i) => `${i + 1}. 问：${e.q}\n   答：${e.a}`).join("\n")}` : "【Skill 不存在或未审批，请回复无法作答】"; },
  fallback: skillFallback,
  post: o => { o.cautions = (Array.isArray(o.cautions) ? o.cautions : []).concat(DISCL); return o; }
});

module.exports = defs;
module.exports.DISCL = DISCL;
module.exports.forgeFallback = forgeFallback;
