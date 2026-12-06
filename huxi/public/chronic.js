/* 气道慢病全程管理 · 评分、指标与统计（纯函数，浏览器与 Node 通用，单测见 test/chronic.test.js）
   演示数据全部为虚构，由固定种子生成，只存在访问者本机浏览器。 */
(function (root, factory) {
  const M = factory();
  if (typeof module === "object" && module.exports) module.exports = M; else root.Chronic = M;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- 日期 ---------- */
  const pad = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const addMonths = (s, n) => { const d = parse(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const today = () => iso(new Date());

  /* ---------- 评分 ---------- */
  /** GOLD 肺功能分级：FEV1/FVC < 0.70 才判定持续气流受限 */
  function goldGrade(fev1pct, ratio) {
    if (fev1pct == null || ratio == null || ratio >= 0.7) return null;
    return fev1pct >= 80 ? 1 : fev1pct >= 50 ? 2 : fev1pct >= 30 ? 3 : 4;
  }
  /** GOLD ABE 分组：过去一年中度加重 ≥2 次或住院 ≥1 次为 E；否则 mMRC≥2 或 CAT≥10 为 B；其余为 A */
  function goldGroup(a) {
    if (!a) return null;
    if ((a.mod || 0) >= 2 || (a.hosp || 0) >= 1) return "E";
    if ((a.mmrc || 0) >= 2 || (a.cat || 0) >= 10) return "B";
    return "A";
  }
  /** 哮喘控制测试 ACT（5–25 分） */
  function actLevel(act) {
    if (act == null) return null;
    return act >= 20 ? "良好控制" : act >= 16 ? "部分控制" : "未控制";
  }
  /** 尼古丁依赖检验量表 FTND（0–10 分） */
  const FTND = [
    { q: "醒来后多久吸第一支烟？", o: [["5 分钟内", 3], ["6–30 分钟", 2], ["31–60 分钟", 1], ["60 分钟以后", 0]] },
    { q: "在禁烟场所是否很难忍住不吸？", o: [["是", 1], ["否", 0]] },
    { q: "哪一支烟最不愿放弃？", o: [["早上第一支", 1], ["其他", 0]] },
    { q: "每天吸多少支？", o: [["≤10 支", 0], ["11–20 支", 1], ["21–30 支", 2], ["≥31 支", 3]] },
    { q: "醒来后头几个小时是否比其他时间吸得多？", o: [["是", 1], ["否", 0]] },
    { q: "卧病在床时是否仍然吸烟？", o: [["是", 1], ["否", 0]] }
  ];
  const ftndLevel = s => (s == null ? null : s <= 3 ? "轻度依赖" : s <= 6 ? "中度依赖" : "重度依赖");
  /** STOP-Bang 阻塞性睡眠呼吸暂停初筛（0–8 分） */
  const STOPBANG = ["打鼾响亮（隔着门能听到）", "白天常感疲倦、嗜睡", "有人看到睡眠中呼吸停止", "高血压或正在治疗", "BMI > 35", "年龄 > 50 岁", "颈围 > 40 cm", "男性"];
  function stopBangRisk(score) {
    if (score == null) return null;
    return score <= 2 ? { level: "低风险", route: "健康宣教，暂不需检查" } : score <= 4 ? { level: "中风险", route: "便携睡眠监测（过筛）" } : { level: "高风险", route: "多导睡眠监测（PSG）" };
  }
  /** 肺功能质量分级（参照 ATS/ERS 2019，按可接受次数与最佳两次差值） */
  function qcGrade(acceptable, diffMl) {
    const n = Number(acceptable) || 0, d = Number(diffMl);
    if (n <= 0) return "F";
    if (n === 1) return "E";
    if (n >= 3 && d <= 150) return "A";
    if (d <= 150) return "B";
    if (d <= 200) return "C";
    if (d <= 250) return "D";
    return "E";
  }

  /* ---------- 专病库指标 ---------- */
  const last = a => (a && a.length ? a[a.length - 1] : null);
  /** 未完成且未标记失访的随访项 */
  const open = f => !f.done && !f.missed;
  /** 随访间隔（月）：病情越重随访越密 */
  function planMonths(p) {
    const s = status(p, null, true);
    if (p.dx === "copd") return s.group === "E" ? 1 : s.group === "B" ? 3 : 6;
    return s.level === "未控制" ? 1 : s.level === "部分控制" ? 3 : 6;
  }
  /** 单个患者当前状态；ref 为参考日期（默认今天） */
  function status(p, ref, noPlan) {
    ref = ref || today();
    const sp = last(p.spiro), as = last(p.assess);
    const o = { spiro: sp, assess: as, grade: null, group: null, level: null };
    if (p.dx === "copd") { o.grade = sp ? goldGrade(sp.fev1pct, sp.ratio) : null; o.group = goldGroup(as); }
    else o.level = as ? actLevel(as.act) : null;
    if (noPlan) return o;
    const next = (p.fus || []).find(open);
    o.next = next ? next.due : null;
    o.overdue = !!(next && next.due < ref);
    o.spiroOk = !!(sp && daysBetween(sp.date, ref) <= 365);
    o.assessOk = !!(as && daysBetween(as.date, ref) <= 180);
    o.planOk = !!next;
    o.standard = o.spiroOk && o.assessOk && o.planOk;
    o.gaps = [!o.spiroOk && "12 个月内无肺功能", !o.assessOk && "6 个月内无症状评估", !o.planOk && "没有随访计划"].filter(Boolean);
    return o;
  }
  /** 规范管理率、随访完成率（近 days 天到期的随访中，按期 ±14 天完成的比例）、逾期人数 */
  function metrics(patients, ref, days) {
    ref = ref || today(); days = days || 90;
    const from = addDays(ref, -days);
    let std = 0, due = 0, ontime = 0, overdue = 0;
    for (const p of patients) {
      const s = status(p, ref);
      if (s.standard) std++;
      if (s.overdue) overdue++;
      for (const f of p.fus || []) {
        if (f.due < from || f.due > ref) continue;
        due++;
        if (f.done && Math.abs(daysBetween(f.due, f.done)) <= 14) ontime++;
      }
    }
    const n = patients.length;
    return { n, standard: std, standardRate: n ? std / n : 0, due, ontime, followRate: due ? ontime / due : 0, overdue };
  }
  /** 记录一次随访：完成当前到期项，并按最新分组排下一次 */
  function completeFollowup(p, rec) {
    const f = (p.fus || []).find(open);
    const date = rec.date || today();
    if (f) Object.assign(f, { done: date, way: rec.way || "", note: rec.note || "" });
    else (p.fus = p.fus || []).push({ due: date, done: date, way: rec.way || "", note: rec.note || "" });
    p.fus.push({ due: addMonths(date, planMonths(p)), done: null });
    return p;
  }

  /* ---------- 统计 ---------- */
  const nums = a => a.filter(x => typeof x === "number" && isFinite(x));
  const mean = a => { a = nums(a); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN; };
  const sd = a => { a = nums(a); if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  function quantile(a, q) { a = nums(a).sort((x, y) => x - y); if (!a.length) return NaN; const i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); }
  const fmt = (x, d) => (isFinite(x) ? x.toFixed(d == null ? 1 : d) : "—");
  const msd = (a, d) => (nums(a).length ? fmt(mean(a), d) + " ± " + fmt(sd(a), d) : "—");
  const miqr = (a, d) => (nums(a).length ? fmt(quantile(a, .5), d) + " [" + fmt(quantile(a, .25), d) + ", " + fmt(quantile(a, .75), d) + "]" : "—");
  const npct = (k, n) => (n ? k + " (" + fmt(k / n * 100) + "%)" : "—");

  // 正则化不完全 β 函数（连分式），用于 t 分布双侧 p 值
  function lgamma(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
  function betacf(a, b, x) {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
    for (let m = 1; m <= 200; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  }
  function ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  const tTwoSided = (t, df) => ibeta(df / (df + t * t), df / 2, .5);
  /** 配对 t 检验：返回 n、均值差、差值标准差、t、自由度、p */
  function pairedT(before, after) {
    const d = []; for (let i = 0; i < before.length; i++) if (typeof before[i] === "number" && typeof after[i] === "number") d.push(after[i] - before[i]);
    const n = d.length; if (n < 2) return { n, diff: NaN, sd: NaN, t: NaN, df: n - 1, p: NaN };
    const m = mean(d), s = sd(d), t = s === 0 ? (m === 0 ? 0 : Infinity) : m / (s / Math.sqrt(n));
    return { n, diff: m, sd: s, t, df: n - 1, p: isFinite(t) ? tTwoSided(Math.abs(t), n - 1) : 0 };
  }
  const pText = p => (!isFinite(p) ? "—" : p < .001 ? "< 0.001" : p.toFixed(3));

  /** 慢阻肺队列基线特征表（Table 1），按 GOLD 分组分列 */
  function table1Copd(patients) {
    const cols = [["合计", () => true], ["A 组", s => s.group === "A"], ["B 组", s => s.group === "B"], ["E 组", s => s.group === "E"]];
    const rows = patients.filter(p => p.dx === "copd").map(p => ({ p, s: status(p, null, true) }));
    const groups = cols.map(([name, f]) => ({ name, list: rows.filter(r => f(r.s)) }));
    const line = (label, f) => [label, ...groups.map(g => f(g.list))];
    return {
      head: ["特征", ...groups.map(g => g.name + "（n = " + g.list.length + "）")],
      rows: [
        line("年龄（岁），均数 ± 标准差", l => msd(l.map(r => r.p.age))),
        line("男性，n（%）", l => npct(l.filter(r => r.p.sex === "男").length, l.length)),
        line("现吸烟，n（%）", l => npct(l.filter(r => r.p.smoke === "现吸").length, l.length)),
        line("FEV1 占预计值 %，均数 ± 标准差", l => msd(l.map(r => r.s.spiro && r.s.spiro.fev1pct))),
        line("FEV1/FVC，均数 ± 标准差", l => msd(l.map(r => r.s.spiro && r.s.spiro.ratio), 2)),
        line("CAT 评分，中位数 [四分位距]", l => miqr(l.map(r => r.s.assess && r.s.assess.cat), 0)),
        line("mMRC ≥ 2 级，n（%）", l => npct(l.filter(r => r.s.assess && r.s.assess.mmrc >= 2).length, l.length)),
        line("近 1 年中重度急性加重 ≥ 1 次，n（%）", l => npct(l.filter(r => r.s.assess && (r.s.assess.mod + r.s.assess.hosp) >= 1).length, l.length))
      ]
    };
  }
  function table1Asthma(patients) {
    const cols = [["合计", () => true], ["良好控制", s => s.level === "良好控制"], ["部分控制", s => s.level === "部分控制"], ["未控制", s => s.level === "未控制"]];
    const rows = patients.filter(p => p.dx === "asthma").map(p => ({ p, s: status(p, null, true) }));
    const groups = cols.map(([name, f]) => ({ name, list: rows.filter(r => f(r.s)) }));
    const line = (label, f) => [label, ...groups.map(g => f(g.list))];
    return {
      head: ["特征", ...groups.map(g => g.name + "（n = " + g.list.length + "）")],
      rows: [
        line("年龄（岁），均数 ± 标准差", l => msd(l.map(r => r.p.age))),
        line("男性，n（%）", l => npct(l.filter(r => r.p.sex === "男").length, l.length)),
        line("FEV1 占预计值 %，均数 ± 标准差", l => msd(l.map(r => r.s.spiro && r.s.spiro.fev1pct))),
        line("ACT 评分，中位数 [四分位距]", l => miqr(l.map(r => r.s.assess && r.s.assess.act), 0))
      ]
    };
  }
  /** 肺康复前后对比 */
  function rehabCompare(rehab) {
    const done = rehab.filter(r => r.re);
    const pick = k => [done.map(r => r.base[k]), done.map(r => r.re[k])];
    const L = [["6 分钟步行距离（m）", "d6", 0], ["mMRC 分级", "mmrc", 1], ["CAT 评分", "cat", 1], ["运动后 Borg 呼吸困难评分", "borg", 1]];
    return {
      n: done.length,
      head: ["指标", "基线", "复评", "差值（复评 − 基线）", "p 值（配对 t 检验）"],
      rows: L.map(([name, k, d]) => { const [b, a] = pick(k), t = pairedT(b, a); return [name, msd(b, d), msd(a, d), isFinite(t.diff) ? fmt(t.diff, d) + " ± " + fmt(t.sd, d) : "—", pText(t.p)]; })
    };
  }
  /** 肺功能质控月报 */
  function qcSummary(list, ref, days) {
    ref = ref || today(); days = days || 30;
    const from = addDays(ref, -days), l = list.filter(x => x.date >= from && x.date <= ref);
    const g = {}; for (const k of "ABCDEF") g[k] = 0;
    const issues = {};
    for (const x of l) { g[qcGrade(x.acc, x.diff)]++; for (const i of x.issues || []) issues[i] = (issues[i] || 0) + 1; }
    const n = l.length;
    return { n, grades: g, abRate: n ? (g.A + g.B) / n : 0, usableRate: n ? (g.A + g.B + g.C) / n : 0, issues };
  }
  const toCSV = (head, rows) => "﻿" + [head, ...rows].map(r => r.map(c => { const s = String(c == null ? "" : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",")).join("\r\n");
  const toTSV = (head, rows) => [head, ...rows].map(r => r.join("\t")).join("\n");

  /* ---------- 演示数据（虚构，固定种子） ---------- */
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const REHAB_ACTS = ["缩唇呼吸", "腹式呼吸", "床旁坐站训练"];
  const QC_ISSUES = ["呼气时间不足", "起始犹豫（外推容积大）", "咳嗽或声门关闭", "提前终止", "漏气", "重复性差"];
  const INDICATORS = [
    { id: 1, name: "地方投入与政策保障", hint: "投入、政策、长效机制" },
    { id: 2, name: "医院管理情况", hint: "规划、资金、软硬件支持" },
    { id: 3, name: "专科建设与服务", hint: "亚专科、技术特色、服务能力" },
    { id: 4, name: "技术突破与创新", hint: "科研项目、人工智能、新技术" },
    { id: 5, name: "人才队伍建设", hint: "梯队结构、带头人与骨干" },
    { id: 6, name: "专业影响力", hint: "医疗辐射、指南规范、质控、任职" }
  ];

  function demo(ref) {
    ref = ref || today();
    const h = rng(4242), hi = (a, b) => a + Math.floor(h() * (b - a + 1)); // 历史趋势单独一路随机数，不影响其他演示数据
    const r = rng(2027), pick = a => a[Math.floor(r() * a.length)], int = (a, b) => a + Math.floor(r() * (b - a + 1)), round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
    const patients = [];
    const sources = ["门诊", "门诊", "住院", "慢阻肺日义诊", "基层转诊"];
    for (let i = 0; i < 46; i++) {
      const copd = i < 30, sex = copd ? (r() < .78 ? "男" : "女") : (r() < .45 ? "男" : "女");
      const age = copd ? int(52, 84) : int(19, 72);
      const start = addDays(ref, -int(60, 640));
      const p = { id: "QD-" + String(i + 1).padStart(3, "0"), dx: copd ? "copd" : "asthma", sex, age, smoke: copd ? pick(["现吸", "已戒", "已戒", "从不"]) : pick(["从不", "从不", "已戒", "现吸"]), source: pick(sources), start, spiro: [], assess: [], fus: [] };
      // 肺功能：少数人超过一年没复查，用来演示“未规范”
      const spDays = r() < .18 ? int(380, 600) : int(10, 300);
      if (daysBetween(start, ref) >= spDays || r() < .5) {
        const fev = copd ? round(Math.max(22, Math.min(92, 58 + (r() - .5) * 50)), 0) : round(Math.max(48, Math.min(105, 82 + (r() - .5) * 40)), 0);
        const ratio = copd ? round(.38 + r() * .3, 2) : round(.62 + r() * .2, 2);
        p.spiro.push({ date: addDays(ref, -Math.min(spDays, daysBetween(start, ref))), fev1pct: fev, ratio });
      }
      const asDays = r() < .15 ? int(200, 400) : int(5, 160);
      const asDate = addDays(ref, -Math.min(asDays, daysBetween(start, ref)));
      if (copd) { const sev = r(); p.assess.push({ date: asDate, cat: int(sev < .3 ? 3 : 8, sev < .3 ? 12 : 28), mmrc: sev < .3 ? int(0, 1) : int(1, 4), mod: sev > .7 ? int(1, 3) : int(0, 1), hosp: sev > .85 ? 1 : 0 }); }
      else p.assess.push({ date: asDate, act: int(11, 25) });
      // 随访：从建档起按间隔排，约 85% 按期完成
      const m = planMonths(p);
      let due = addMonths(start, m);
      while (true) {
        let done = r() < .87 ? addDays(due, int(-4, 12)) : null;
        if (done && done > ref) done = null;
        if (addDays(due, 14) > ref && !done) break; // 还没到失访判定的留作“待随访”
        p.fus.push(done ? { due, done, way: pick(["电话", "门诊", "电话", "微信"]), note: "" } : { due, done: null, missed: true, way: "", note: "失访，已重新预约" });
        due = addMonths(done || due, m);
        if (due > ref) break;
      }
      p.fus.push({ due: due <= ref ? due : (r() < .1 ? addDays(ref, -int(5, 40)) : due), done: null });
      if (r() < .05) p.fus = p.fus.filter(f => f.done || f.missed); // 个别患者没有随访计划
      // 历史：最近一次之前再补 1–3 次评估、0–2 次肺功能，用来画趋势
      if (p.spiro.length) for (let k = 0, sp = p.spiro[0]; k < 2; k++) {
        const d = addDays(sp.date, -hi(300, 420)); if (d < addDays(ref, -1100)) break; // 建档前的肺功能视为从 HIS 导入的既往检查
        sp = { date: d, fev1pct: Math.max(15, Math.min(120, sp.fev1pct + hi(-2, 6))), ratio: Math.max(.3, Math.min(.95, round(sp.ratio + hi(0, 3) / 100, 2))) };
        p.spiro.unshift(sp);
      }
      for (let k = 0, a = p.assess[0], n = hi(1, 3); k < n; k++) {
        const d = addDays(a.date, -hi(80, 130)); if (d < start) break;
        a = copd ? { date: d, cat: Math.max(0, Math.min(40, a.cat + hi(-3, 4))), mmrc: Math.max(0, Math.min(4, a.mmrc + (h() < .2 ? 1 : 0))), mod: a.mod, hosp: a.hosp } : { date: d, act: Math.max(5, Math.min(25, a.act + hi(-4, 3))) };
        p.assess.unshift(a);
      }
      patients.push(p);
    }
    // 肺康复：近 4 周入组 7 例，其中 4 例已复评
    const copds = patients.filter(p => p.dx === "copd" && status(p, ref, true).group !== "A");
    const rehab = copds.slice(0, 7).map((p, i) => {
      const s0 = addDays(ref, i < 4 ? -int(22, 27) : -int(2, 18)), base = { d6: int(210, 420), mmrc: int(1, 3), cat: int(10, 26), borg: int(3, 7) };
      const nS = Math.min(daysBetween(s0, ref), int(4, 18)), sessions = [];
      for (let k = 0; k < nS; k++) sessions.push({ date: addDays(s0, k + 1), acts: REHAB_ACTS.map(() => r() < .9), min: int(15, 30), borg: int(2, 5) });
      const re = i < 4 ? { date: addDays(s0, 21), d6: base.d6 + int(-10, 75), mmrc: Math.max(0, base.mmrc - (r() < .6 ? 1 : 0)), cat: Math.max(0, base.cat - int(-1, 6)), borg: Math.max(0, base.borg - int(0, 2)) } : null;
      if (re && re.date > ref) re.date = ref; // 入组 ≥ 21 天的才有复评
      return { pid: p.id, start: s0, base, sessions, re };
    });
    const qc = [];
    for (let i = 0; i < 64; i++) {
      const acc = r() < .08 ? int(0, 1) : int(2, 4), diff = acc >= 2 ? (r() < .7 ? int(30, 150) : int(151, 320)) : 0;
      const g = qcGrade(acc, diff), issues = g <= "B" ? [] : [pick(QC_ISSUES)].concat(r() < .3 ? [pick(QC_ISSUES)] : []);
      qc.push({ date: addDays(ref, -int(0, 58)), type: r() < .75 ? "常规通气" : "舒张试验", acc, diff, tech: pick(["技师甲", "技师乙", "技师丙"]), issues: [...new Set(issues)] });
    }
    qc.sort((a, b) => (a.date < b.date ? 1 : -1));
    const smoke = [];
    for (let i = 0; i < 16; i++) {
      const s0 = addDays(ref, -int(10, 200)), ftnd = int(1, 9);
      const pts = [["1 周", 7], ["1 个月", 30], ["3 个月", 90], ["6 个月", 180]].map(([k, d]) => { const due = addDays(s0, d); const done = due <= ref && r() < .8 ? addDays(due, int(0, 6)) : null; return { k, due, done: done && done <= ref ? done : null, abst: done ? r() < (.75 - ftnd * .04) : null }; });
      smoke.push({ id: "JY-" + String(i + 1).padStart(3, "0"), sex: r() < .85 ? "男" : "女", age: int(24, 70), ftnd, cpd: int(8, 35), start: s0, fus: pts });
    }
    const outreach = [
      { date: addDays(ref, -150), unit: "某企业职工", kind: "戒烟讲座 + 现场 FTND 评估", people: 86 },
      { date: addDays(ref, -96), unit: "某中学教职工", kind: "无烟校园宣讲", people: 54 },
      { date: addDays(ref, -32), unit: "某社区卫生服务中心", kind: "基层医生戒烟干预培训", people: 23 }
    ];
    const screens = [];
    for (let i = 0; i < 12; i++) { const sb = STOPBANG.map((_, k) => r() < (k === 7 ? .7 : .42)); screens.push({ date: addDays(ref, -int(0, 40)), id: "SM-" + String(i + 1).padStart(3, "0"), sb }); }
    screens.sort((a, b) => (a.date < b.date ? 1 : -1));
    const sleep = { year: Number(ref.slice(0, 4)), psg: 86, hst: 480, titr: 7, screens };
    const evidence = [
      { ind: 1, title: "地方卫生健康部门对重点专科建设的支持文件", kind: "政策文件", date: "", status: "待补" },
      { ind: 2, title: "医院重点专科建设规划与专项预算批复", kind: "医院文件", date: "", status: "待补" },
      { ind: 2, title: "科室支持机制：专项预算、时间与绩效倾斜", kind: "科室制度", date: addDays(ref, -40), status: "已有" },
      { ind: 3, title: "气道慢病五大方向成型（慢阻肺/哮喘、睡眠、戒烟、肺功能、肺康复）", kind: "工作总结", date: addDays(ref, -20), status: "已有" },
      { ind: 3, title: "世界慢阻肺日义诊与患教活动记录", kind: "活动记录", date: addDays(ref, -18), status: "已有" },
      { ind: 3, title: "肺康复三张表流程与入组记录", kind: "流程台账", date: "", status: "进行中" },
      { ind: 3, title: "慢阻肺单病种质控指标月报", kind: "质控台账", date: "", status: "进行中" },
      { ind: 4, title: "省部级科研课题立项与任务书", kind: "科研项目", date: addDays(ref, -400), status: "已有" },
      { ind: 4, title: "互联网 + 慢病管理：专病库与随访系统上线", kind: "信息化", date: "", status: "进行中" },
      { ind: 5, title: "外出进修学习申报名单与计划", kind: "人才培养", date: addDays(ref, -15), status: "已有" },
      { ind: 5, title: "规培、见习、全科转岗带教记录", kind: "教学", date: addDays(ref, -60), status: "已有" },
      { ind: 6, title: "参编国家级指南", kind: "指南规范", date: addDays(ref, -90), status: "已有" },
      { ind: 6, title: "全国肺功能质控项目进阶证明", kind: "质控", date: addDays(ref, -30), status: "已有" },
      { ind: 6, title: "主办市级培训会（通知、签到、课件）", kind: "辐射培训", date: addDays(ref, -70), status: "已有" },
      { ind: 6, title: "省级学术年会大会发言", kind: "学术任职", date: addDays(ref, -50), status: "已有" }
    ];
    return { v: 3, created: ref, patients, rehab, qc, smoke, outreach, sleep, evidence };
  }

  return {
    iso, parse, addDays, addMonths, daysBetween, today,
    goldGrade, goldGroup, actLevel, FTND, ftndLevel, STOPBANG, stopBangRisk, qcGrade,
    planMonths, status, metrics, completeFollowup,
    mean, sd, quantile, fmt, msd, miqr, npct, pairedT, pText, tTwoSided,
    table1Copd, table1Asthma, rehabCompare, qcSummary, toCSV, toTSV,
    REHAB_ACTS, QC_ISSUES, INDICATORS, demo
  };
});
