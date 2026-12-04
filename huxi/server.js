/* 呼吸科智能体超市 · 入口 */
"use strict";
const { start } = require("./core/app");
const pkg = require("./package.json");

const P = {
  root: __dirname,
  id: "huxi",
  name: "呼吸科智能体超市",
  version: pkg.version,
  agents: require("./agents"),
  rules: require("./agents/rules"),
  content: require("./agents/content"),
  systemSuffix: "结果须由医护人员核对后使用，不作为诊断或医嘱依据。"
};

// 单独运行：node server.js；被 aimart 挂到子路径时只导出配置
module.exports = P;
if (require.main === module) start(P);
