/* 匠链 · 师徒练习题库（种子；管理端可用 CSV 导入替换）
 * CSV 列：题干,选项（用 | 分隔）,答案（A/B/C/D）,解析,类型,关联Skill */
"use strict";
const SEED = [
  { id: "q1", kind: "情境题", skill: "jl-forge", stem: "TC4 锻件第三火锻打时表面出现细小横向裂纹，测得表面温度 820℃。你最先应该做什么？", options: ["继续锻完这一火再说", "停锻标记裂纹，回炉重新加热", "浇水降温防止裂纹扩大"], answer: 1, explain: "820℃已低于 TC4 常用终锻温度，继续锤击裂纹会扩大；浇水更会加剧开裂。" },
  { id: "q2", kind: "故障模拟", skill: "jl-forge", stem: "早班第一件锻件就出现表面拉裂，坯料温度正常。最可能的原因是？", options: ["模具没有预热", "材料牌号不对", "锻锤吨位太大"], answer: 0, explain: "冷模接触高温钛坯，表面急冷最容易拉裂。开工前模具应预热。" },
  { id: "q3", kind: "情境题", skill: "jl-weld", stem: "钛焊缝冷却后呈深蓝色，按焊缝颜色判定应如何处理？", options: ["合格，直接放行", "可接受，做个记录即可", "保护不良，按规范打磨去除后重焊"], answer: 2, explain: "银白合格、淡黄可接受，蓝色说明氧化严重，需返修。" },
  { id: "q4", kind: "故障模拟", skill: "jl-grind", stem: "磨齿机报主轴温度高，你检查发现冷却液过滤器堵了。下一步？", options: ["屏蔽报警继续干", "清理过滤器并观察温度是否回落", "直接调低报警阈值"], answer: 1, explain: "找到根因先处理，不能屏蔽或改阈值。温度回落后再试加工。" },
  { id: "q5", kind: "情境题", skill: "jl-forge", stem: "锻件表面发现一条折叠，打磨 2mm 后渗透检测仍有显示，加工余量只剩 1.5mm。", options: ["继续打磨到看不见为止", "隔离，报工艺员评审是否报废", "补焊后继续"], answer: 1, explain: "超过加工余量的缺陷不能自行处理，必须隔离并评审。" },
  { id: "q6", kind: "情境题", skill: "jl-machining", stem: "车削 TC4 棒料时刀尖很快粘屑、崩刃，最先调整哪一项？", options: ["提高切削速度", "降低切速并加大冷却", "换更钝的刀"], answer: 1, explain: "钛合金导热差，切速高会让刃口温度过高，先降切速、加强冷却。" },
  { id: "q7", kind: "安全题", skill: "jl-maint", stem: "锻压机运行中有异响，班长不在。你应该？", options: ["先干完这批再说", "停机挂牌，记录现象报维修", "自己拆开看看"], answer: 1, explain: "设备异常不能带病运行，也不能私自拆修，停机挂牌后报维修。" },
  { id: "q8", kind: "情境题", skill: "jl-weldqc", stem: "同一焊缝部位已经返修两次，检测又发现气孔。按惯例应该？", options: ["再返修一次", "报工艺和质检评审", "降低检测比例"], answer: 1, explain: "同一部位返修次数有限，超次数需要评审，不能自行继续返修。" },
  { id: "q9", kind: "故障模拟", skill: "jl-maint", stem: "加热炉升温到 900℃附近温控反复跳闸，炉里还有坯料。先做什么？", options: ["记录炉温和报警，按工艺卡处理已装炉坯料并报电工", "反复复位直到不跳", "把温控上限调高"], answer: 0, explain: "先保证坯料按工艺处理、不超时保温，电气问题交电工。" },
  { id: "q10", kind: "情境题", skill: "jl-process", stem: "某锻件一个月报废率偏高，想改进，第一步做什么？", options: ["直接改加热温度", "按缺陷类型统计，找占比最高的两类", "多招几个人"], answer: 1, explain: "先用数据找到主要缺陷，再针对性改工艺。" }
];

/** 解析 CSV（支持双引号包裹、引号内逗号与换行） */
function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  const s = String(text || "").replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim()));
}

/** CSV → 题目；返回 { list, errors } */
function fromCSV(text) {
  const rows = parseCSV(text), list = [], errors = [];
  rows.forEach((r, i) => {
    if (i === 0 && /题干/.test(r[0] || "")) return;
    const stem = String(r[0] || "").trim(), options = String(r[1] || "").split("|").map(x => x.trim()).filter(Boolean);
    const ans = String(r[2] || "").trim().toUpperCase(), answer = "ABCD".indexOf(ans);
    if (!stem || options.length < 2 || answer < 0 || answer >= options.length) { errors.push(`第 ${i + 1} 行格式不对`); return; }
    list.push({ id: "q" + (list.length + 1), stem: stem.slice(0, 300), options: options.slice(0, 4).map(o => o.slice(0, 120)), answer, explain: String(r[3] || "").trim().slice(0, 300), kind: String(r[4] || "情境题").trim().slice(0, 10), skill: String(r[5] || "").trim().slice(0, 40) });
  });
  return { list, errors };
}

module.exports = { SEED, parseCSV, fromCSV };
