/* 呼吸科默认合规规则（镜像内置，管理端可改，存 /data/rules.json） */
"use strict";
module.exports = {
  pii: true,
  red: [
    { w: "不要脱敏", reason: "病历原文必须先脱敏再发送" },
    { w: "关闭脱敏", reason: "病历原文必须先脱敏再发送" }
  ],
  yellow: [
    { w: "加量", reason: "剂量与医嘱须由医生决定" },
    { w: "减量", reason: "剂量与医嘱须由医生决定" },
    { w: "停药", reason: "剂量与医嘱须由医生决定" },
    { w: "换药", reason: "剂量与医嘱须由医生决定" }
  ],
  regex: [
    { re: "(改成|调成|调整为|换成|加到|减到)[^，。；\n]{0,8}(每天|每日|一天|每次|每晚|每早|qd|bid|tid|q\\d+h)", flags: "i", level: "yellow", reason: "剂量与医嘱须由医生决定" },
    { re: "\\d+(\\.\\d+)?\\s*(mg|毫克|μg|ug|微克|ml|毫升|片|粒|喷|吸)[^，。\n]{0,6}(改|调|加|减)", flags: "i", level: "yellow", reason: "剂量与医嘱须由医生决定" }
  ]
};
