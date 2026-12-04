/* 匠链 Web · 入口 */
"use strict";
const { start } = require("./core/app");
const pkg = require("./package.json");

start({
  root: __dirname,
  id: "jianglian",
  name: "匠链",
  version: pkg.version,
  agents: require("./agents"),
  rules: require("./agents/rules"),
  content: require("./agents/content"),
  systemSuffix: "以下判断需现场师傅确认。不要编造工艺参数，不确定的写“需现场确认”。",
  extend: require("./agents/routes").extend
});
