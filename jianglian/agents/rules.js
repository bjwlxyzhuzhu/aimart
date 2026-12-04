/* 匠链默认合规规则（镜像内置，管理端可改，存 /data/rules.json）
 * 红色：涉密，本机拦截，不出本机
 * 黄色 + 脱敏：客户名、单号、图号、设备编号、人员、金额 —— 自动换成占位符再发送，不需要确认
 * 注意：正则写在 JS 字符串里，反斜杠要写两个 */
"use strict";
const SECRET = ["军品", "涉密", "机密", "绝密", "秘密级", "军工型号", "保密项目", "国防订单", "型号任务"];
const CUSTOMERS = ["宝钛华神", "秦川重工", "西部钛业", "陕西长岭", "华钛科技", "宏远锻造"];

module.exports = {
  pii: true,
  red: SECRET.map(w => ({ w, reason: "涉密信息，不得发送到公有云" })),
  yellow: CUSTOMERS.map(w => ({ w, reason: "客户名称，自动脱敏", mask: true, as: "customer" })),
  regex: [
    { re: "\\bJP-?\\d{3,6}\\b", flags: "i", level: "red", reason: "军品编号，不得外发" },
    { re: "军图号|GJB\\s?\\d+|WJ\\s?\\d+", flags: "i", level: "red", reason: "军用标准或图号，不得外发" },
    { re: "\\b(?:GD|WO|DD|PO)-?\\d{4}-?\\d{2,6}\\b", flags: "i", level: "yellow", reason: "工单或订单号，自动脱敏", mask: true, as: "order" },
    { re: "批次[号]?[:：]?\\s?[A-Z0-9-]{4,}", flags: "i", level: "yellow", reason: "批次号，自动脱敏", mask: true, as: "order" },
    { re: "\\bTH-\\d{3,6}(?:-\\d+)?\\b", flags: "i", level: "yellow", reason: "图号，自动脱敏", mask: true, as: "drawing" },
    { re: "\\d{1,3}\\s*号\\s*(?:锻压机|锻锤|压力机|加热炉|磨齿机|焊机|车床|铣床|加工中心|炉|机)", flags: "", level: "yellow", reason: "设备编号，自动脱敏", mask: true, as: "device" },
    { re: "\\d+(?:\\.\\d+)?\\s*(?:万元|元|万)(?![a-zA-Z])", flags: "", level: "yellow", reason: "金额，自动脱敏", mask: true, as: "info" }
  ]
};
