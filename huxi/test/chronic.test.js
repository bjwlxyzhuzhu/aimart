"use strict";
const test = require("node:test");
const assert = require("node:assert");
const C = require("../public/chronic.js");

test("GOLD 肺功能分级与 ABE 分组", () => {
  assert.strictEqual(C.goldGrade(85, .72), null, "FEV1/FVC ≥ 0.70 不判定");
  assert.strictEqual(C.goldGrade(85, .6), 1);
  assert.strictEqual(C.goldGrade(50, .6), 2);
  assert.strictEqual(C.goldGrade(49, .6), 3);
  assert.strictEqual(C.goldGrade(29, .5), 4);
  assert.strictEqual(C.goldGroup({ cat: 5, mmrc: 1, mod: 1, hosp: 0 }), "A");
  assert.strictEqual(C.goldGroup({ cat: 10, mmrc: 0, mod: 0, hosp: 0 }), "B");
  assert.strictEqual(C.goldGroup({ cat: 4, mmrc: 2, mod: 0, hosp: 0 }), "B");
  assert.strictEqual(C.goldGroup({ cat: 4, mmrc: 0, mod: 2, hosp: 0 }), "E");
  assert.strictEqual(C.goldGroup({ cat: 4, mmrc: 0, mod: 0, hosp: 1 }), "E");
});

test("ACT、FTND、STOP-Bang 分级", () => {
  assert.strictEqual(C.actLevel(20), "良好控制");
  assert.strictEqual(C.actLevel(19), "部分控制");
  assert.strictEqual(C.actLevel(15), "未控制");
  assert.strictEqual(C.ftndLevel(3), "轻度依赖");
  assert.strictEqual(C.ftndLevel(6), "中度依赖");
  assert.strictEqual(C.ftndLevel(7), "重度依赖");
  assert.strictEqual(C.FTND.reduce((s, q) => s + Math.max(...q.o.map(o => o[1])), 0), 10, "FTND 满分 10");
  assert.strictEqual(C.stopBangRisk(2).level, "低风险");
  assert.strictEqual(C.stopBangRisk(4).level, "中风险");
  assert.strictEqual(C.stopBangRisk(5).level, "高风险");
});

test("肺功能质量分级", () => {
  assert.strictEqual(C.qcGrade(3, 120), "A");
  assert.strictEqual(C.qcGrade(2, 150), "B");
  assert.strictEqual(C.qcGrade(3, 180), "C");
  assert.strictEqual(C.qcGrade(2, 250), "D");
  assert.strictEqual(C.qcGrade(2, 300), "E");
  assert.strictEqual(C.qcGrade(1, 0), "E");
  assert.strictEqual(C.qcGrade(0, 0), "F");
});

test("日期工具跨月末", () => {
  assert.strictEqual(C.addMonths("2027-01-31", 1), "2027-02-28");
  assert.strictEqual(C.addDays("2027-02-28", 1), "2027-03-01");
  assert.strictEqual(C.daysBetween("2027-01-01", "2027-12-31"), 364);
});

test("规范管理与随访完成率", () => {
  const ref = "2027-06-30";
  const ok = { dx: "copd", spiro: [{ date: "2027-03-01", fev1pct: 55, ratio: .6 }], assess: [{ date: "2027-05-01", cat: 12, mmrc: 2, mod: 0, hosp: 0 }], fus: [{ due: "2027-05-01", done: "2027-05-05" }, { due: "2027-08-01", done: null }] };
  const old = { dx: "copd", spiro: [{ date: "2025-01-01", fev1pct: 55, ratio: .6 }], assess: [{ date: "2027-05-01", cat: 12, mmrc: 2, mod: 0, hosp: 0 }], fus: [{ due: "2027-06-01", done: null }] };
  assert.strictEqual(C.status(ok, ref).standard, true);
  const s = C.status(old, ref);
  assert.strictEqual(s.standard, false);
  assert.strictEqual(s.overdue, true);
  assert.deepStrictEqual(s.gaps, ["12 个月内无肺功能"]);
  const m = C.metrics([ok, old], ref, 90);
  assert.strictEqual(m.standardRate, .5);
  assert.strictEqual(m.due, 2);
  assert.strictEqual(m.ontime, 1);
  assert.strictEqual(m.overdue, 1);
});

test("记录随访后按分组排下一次", () => {
  const p = { dx: "copd", spiro: [], assess: [{ date: "2027-05-01", cat: 20, mmrc: 3, mod: 2, hosp: 0 }], fus: [{ due: "2027-06-01", done: null }] };
  C.completeFollowup(p, { date: "2027-06-03", way: "电话" });
  assert.strictEqual(p.fus[0].done, "2027-06-03");
  assert.deepStrictEqual(p.fus[1], { due: "2027-07-03", done: null }, "E 组每月随访");
});

test("配对 t 检验与已知结果一致", () => {
  // 差值 1,2,3,4,5：均值 3，标准差 1.581，t = 4.243，df = 4，双侧 p ≈ 0.0132
  const r = C.pairedT([0, 0, 0, 0, 0], [1, 2, 3, 4, 5]);
  assert.strictEqual(r.n, 5);
  assert.ok(Math.abs(r.t - 4.2426) < 1e-3);
  assert.ok(Math.abs(r.p - 0.01324) < 2e-4, "p=" + r.p);
  assert.ok(Math.abs(C.tTwoSided(2.228, 10) - 0.05) < 1e-3);
});

test("演示数据可复现且只含虚构编号", () => {
  const a = C.demo("2027-03-01"), b = C.demo("2027-03-01");
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.patients.length, 46);
  assert.ok(a.patients.every(p => /^QD-\d{3}$/.test(p.id) && !("name" in p)));
  const m = C.metrics(a.patients, "2027-03-01");
  assert.ok(m.standardRate > .4 && m.standardRate < 1, "有规范也有未规范：" + m.standardRate);
  assert.ok(m.overdue > 0, "有逾期随访可演示");
  assert.strictEqual(a.rehab.length, 7);
  assert.ok(a.rehab.filter(x => x.re).length >= 1);
  assert.ok(a.rehab.every(x => !x.re || C.daysBetween(x.start, x.re.date) >= 21), "复评在入组 3 周后");
  const t1 = C.table1Copd(a.patients);
  assert.strictEqual(t1.head.length, 5);
  assert.ok(t1.rows.every(r => r.length === 5));
  const qc = C.qcSummary(a.qc, "2027-03-01", 60);
  assert.ok(qc.n > 0 && qc.abRate > 0 && qc.abRate <= 1);
  assert.ok(C.toCSV(["a", "b"], [["1,2", 'x"y']]).includes('"1,2","x""y"'));
});

test("失访项不算待随访，也不挡住下一次", () => {
  const p = { dx: "asthma", spiro: [], assess: [{ date: "2027-05-01", act: 22 }], fus: [{ due: "2027-01-01", done: null, missed: true }, { due: "2027-07-01", done: null }] };
  const s = C.status(p, "2027-06-30");
  assert.strictEqual(s.next, "2027-07-01");
  assert.strictEqual(s.overdue, false);
  C.completeFollowup(p, { date: "2027-07-02" });
  assert.strictEqual(p.fus[1].done, "2027-07-02");
  assert.strictEqual(p.fus[0].done, null, "失访项保持原样");
  assert.strictEqual(C.metrics([p], "2027-03-31", 90).ontime, 0, "失访计入应随访但未按期完成");
});
