/* 关员智能体超市 · 默认合规规则（浏览器与服务端共用一份；服务端以 /data/rules.json 为准，管理端可改）
 * 浏览器在 /api/rules 取不到时（断网）用这份兜底，保证网关离线可用 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DEFAULT_RULES = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  return {
    pii: true,
    red: [
      { w: "布控指令", reason: "布控信息属于海关内部工作秘密，不得输入外网AI" },
      { w: "布控", reason: "布控信息属于海关内部工作秘密，不得输入外网AI" },
      { w: "风险参数", reason: "风险参数属于内部敏感信息，不得外泄" },
      { w: "查验指令", reason: "查验指令属于内部作业信息" },
      { w: "内部通报", reason: "内部通报不得对外" },
      { w: "未公开案件", reason: "未公开案件信息不得输入" },
      { w: "秘密", reason: "涉及密级标识" },
      { w: "机密", reason: "涉及密级标识" },
      { w: "绝密", reason: "涉及密级标识" },
      { w: "内部资料", reason: "内部资料不得输入外网AI" },
      { w: "缉私线索", reason: "缉私线索属于敏感信息" },
      { w: "风险布控", reason: "布控信息属于海关内部工作秘密" }
    ],
    yellow: [
      { w: "报关单号", reason: "具体报关单号须脱敏后才能发送" },
      { w: "提运单号", reason: "具体单证号码须脱敏后才能发送" }
    ],
    regex: [
      { re: "(?<![0-9A-Za-z])\\d{18}(?![0-9A-Za-z])", flags: "", level: "yellow", reason: "疑似报关单号（18 位），须脱敏" }
    ]
  };
});
