/* 匠链 · 塔楼首页配置（松绿 #2E5E4B · 米白 #F6F3EA · 炉火橙，白天浅色） */
const rv = (d, tag, attrs, html) => `<${tag} class="rv ${attrs.cls || ""}" style="--d:${d}"${attrs.extra || ""}>${html}</${tag}>`;
const sec = (inner) => `<div class="sec">${inner}</div>`;

export default {
  name: "匠链 · 工匠智能体货架", short: "匠链", en: "JIANGLIAN", code: "8093",
  sub: "查保密 · 脱敏 · 工匠作答", tagline: "原文不出本机", enterLabel: "开始干活",
  bandText: "匠链 · 工匠智能体货架 · CRAFT AI SHELF", ringText: "开始干活 · START ·",
  word: "craft", logo: "/assets/favicon.svg", loading: "正在搭建塔楼…",
  ui: { bg: "#F6F3EA", ink: "#1E2B25", ink2: "#485850", brand: "#2E5E4B", onBrand: "#F8F6EE", accent: "#D9792B" },
  sky: { zenith: "#9DC4BB", mid: "#D3E4D9", horizon: "#F8EEDC", haze: "#ECE4D2", glow: "#FBD9B2", sun: "#FFE0BA", sunCss: "#F5BE84",
    cloudA: "rgba(255,253,246,.92)", cloudB: "rgba(246,240,226,.5)", cirrus: .28, envMul: 1.1 },
  light: { hemiSky: "#eef3ea", hemiGround: "#b3aa92", hemi: .85, sun: "#fff0dc", sunI: 1.3, points: .35, fill: "#ffb27a" },
  tower: { metal: "#e8e7dd", metalness: .6, ribHi: "#ffffff", ribMid: "#dddccf", ribLo: "#8c9387", glass: "#2b3a32", windows: ["#ffc27a", "#b8e6c8"], windowGlow: .45, env: .7, ringGlow: .25,
    bandBg: "#2E5E4B", bandInk: "#F6E7C8", ringBg: "#D9792B", ringInk: "#FFF9F2", ringLip: "#C4661C", dark: "#1E3B30", under: "#5c6a60", wire: "#66756b",
    rim: [3.0, 2.2, 1.2], underLight: [2.4, 1.4, .5], halo: [1.8, 1.2, .5], beads: ["#ffb347", "#7fd6a8", "#fff2c8"], pulse: [1.5, 1.0, .4] },
  bloom: { strength: .3, threshold: 1.1 }, panelGlow: .8, panelDiffuse: .22,

  pages: [
    { key: "about", label: "匠链介绍", en: "About", bg: "#D3E3D5", ink: "#1E3B30", tip: "看看匠链介绍", foot: "查保密 · 脱敏 · 工匠作答",
      face: { title: "匠链介绍", script: "About", motif: "gear" },
      render: H => [
        sec(rv(0, "div", { cls: "kick" }, "JIANGLIAN / 工匠智能体货架") + rv(1, "h1", { cls: "big" }, "<i>About</i>匠链介绍") +
          `<div class="row2">${rv(2, "h2", {}, "把老师傅的经验，<em>放到每个人手边。</em>")}<div>${rv(3, "p", {}, "匠链是给制造业一线用的工匠智能体货架：工人、班组长、工匠、企业管理员各有自己的入口。拍照、说话或打字提问，由对口的工匠技能包来回答。")}${rv(4, "p", {}, "提问先在本机查保密：涉及军品、军图号等内容直接拦截；客户名、工单号、图号、设备号等在本机换成占位符，原文不出这台电脑。")}${rv(5, "div", { cls: "btns" }, `<a class="btn" href="/app">开始干活 →</a><button class="lnk" data-open="shelf">先看看货架</button>`)}</div></div>`),
        sec(rv(0, "h2", {}, "一个问题，<em>三步到答案。</em>") + `<div class="g3">${[
          ["01", "查保密", "本机判断能不能问；涉密内容在浏览器里就拦下。"],
          ["02", "自动路由", "按问题内容找到对口的技能包，比如锻造缺陷、磨齿机故障。"],
          ["03", "工匠作答", "按老师傅的经验给出原因和排查顺序，最后由现场师傅确认。"]
        ].map((s, i) => rv(i + 1, "div", { cls: "tile" }, `<span class="num">${s[0]}</span><h3 style="margin-top:10px">${s[1]}</h3><p class="sm">${s[2]}</p>`)).join("")}</div>`),
        sec(`<div class="row2">${rv(0, "div", {}, `<div class="art">${H.art(7, 0, "#D9792B", "#2E5E4B")}</div><p class="cap">车间的灯亮着，经验也在。</p>`)}<div>${rv(1, "h2", {}, "判断交给工匠，<em>确认留给现场。</em>")}${rv(2, "p", {}, "所有诊断都标注“需现场师傅确认”。没接入模型时，每个技能包都会给出规则版示例结果，培训现场断网也能演示。")}${rv(3, "div", { cls: "btns" }, `<button class="btn round" data-open="bench">看看工作台</button><button class="btn ghost round" data-open="mentor">师徒传承</button>`)}</div></div>`)
      ].join("") },

    { key: "shelf", label: "工匠货架", en: "Shelf", bg: "#F7D9BC", ink: "#4A2508", tip: "逛逛工匠货架", foot: "锻造 · 焊接 · 磨齿 · 维护",
      face: { title: "工匠货架", script: "Shelf", motif: "shelf" },
      render: H => {
        const ag = H.agents.filter(a => a.id !== "jl-skill");
        const list = ag.length ? ag.map((a, i) => rv(i + 3, "a", { cls: "tile", extra: ` href="/app#/a/${H.esc(a.id)}"` },
          `<span class="lab">${H.esc(a.sub || "")}</span><h3>${H.esc(a.name)}</h3><p class="sm">${H.esc(a.desc || "")}</p><span class="lnk">打开 →</span>`)).join("")
          : rv(3, "div", { cls: "tile" }, `<h3>货架暂时没取到</h3><p class="sm">网络不稳时会这样，直接进入匠链也能看到全部技能包。</p><a class="btn" href="/app#/shelf">打开货架</a>`);
        return sec(rv(0, "div", { cls: "kick" }, "SHELF / 工匠货架") + rv(1, "h1", { cls: "big" }, "<i>Shelf</i>工匠货架") +
          rv(2, "p", {}, "每个技能包对应一类现场问题。点开就进入它的工作台。") + `<div class="g2" style="margin-top:22px">${list}</div>`) +
          sec(rv(0, "div", { cls: "btns" }, `<a class="btn" href="/app#/shelf">在匠链里按类别筛选 →</a>`));
      } },

    { key: "bench", label: "工作台", en: "Bench", bg: "#E9E2CC", ink: "#2E2A1E", tip: "看看工作台", foot: "诊断 · 问答 · 工单",
      face: { title: "工作台", script: "Bench", motif: "steps" },
      render: H => {
        const rows = [
          ["锻造缺陷诊断", "描述裂纹、折叠、过热或氧化现象，给出可能原因的占比和由易到难的排查顺序。", "锻造工、工艺员。", "结果按原因列出占比，标注依据和下一步怎么查。"],
          ["技能问答", "焊接、磨齿、加工、维护等技能包，按老师傅的经验回答。", "一线工人、班组长。", "问题会自动路由到对口的技能包，也可以手动指定。"],
          ["工单流转", "返修单、报修单、交接单，一句话生成草稿，提交给班组长审批。", "班组长、工匠。", "工单号、客户名等在本机脱敏，审批记录在“消息”里查看。"],
          ["Skill 提交", "工匠把自己的经验写成 Skill，提交后由企业管理员审批上架。", "工匠。", "审批通过后自动出现在货架上，版本号随更新递增。"]
        ];
        return sec(rv(0, "div", { cls: "kick" }, "BENCH / 工作台") + rv(1, "h1", { cls: "big" }, "<i>Bench</i>工作台") +
          `<div class="row2">${rv(2, "h2", {}, "现场的问题，<em>在这里落地。</em>")}${rv(3, "p", {}, "工作台把诊断、问答和工单放在一起。第一次用建议从“钛合金锻造缺陷诊断”开始。")}</div>`) +
          sec(`<div class="acc rv" style="--d:0">${rows.map((r, i) => `<div class="acc-i${i ? "" : " open"}"><button class="acc-h" aria-expanded="${!i}"><span class="num">0${i + 1}</span><span class="t">${r[0]}</span><span class="pl">+</span></button><div class="acc-b"><div><div class="acc-in"><span class="sp"></span><div><div class="cover">${H.art(60 + i, [1, 0, 3, 2][i], "#D9792B", "#2E5E4B")}</div><span class="lab">适用</span><p class="sm">${r[2]}</p></div><div><p>${r[1]}</p><span class="lab">说明</span><p class="sm">${r[3]}</p></div></div></div></div></div>`).join("")}</div>`) +
          sec(rv(0, "div", { cls: "btns" }, `<a class="btn" href="/app#/bench">打开工作台 →</a><a class="btn ghost" href="/app#/me">提交我的 Skill</a>`));
      } },

    { key: "mentor", label: "师徒传承", en: "Mentor", bg: "#DCE6C6", ink: "#2C3A12", tip: "看看师徒传承", foot: "练习 · 语音作答 · 师傅点评",
      face: { title: "师徒传承", script: "Mentor", motif: "people" },
      render: H => sec(rv(0, "div", { cls: "kick" }, "MENTOR / 师徒传承") + rv(1, "h1", { cls: "big" }, "<i>Mentor</i>师徒传承") +
          `<div class="row2">${rv(2, "h2", {}, "每天练一点，<em>师傅看得见。</em>")}${rv(3, "p", {}, "工匠的技能雷达和带徒数据都在师徒页。徒弟每天做练习题，可以用语音作答，师傅收到后点评。")}</div>`) +
        sec(`<div class="g3">${[
          ["每日练习", "题库由企业管理员维护，可以用表格批量导入。"],
          ["语音作答", "按住录音回答，师傅在管理端听取并点评。"],
          ["驾驶舱", "企业管理员查看练习完成率、技能分布和问题热点。"]
        ].map((t, i) => rv(i, "div", { cls: "tile" }, `<span class="lab">0${i + 1}</span><h3>${t[0]}</h3><p class="sm">${t[1]}</p>`)).join("")}</div>`) +
        sec(`<div class="row2">${rv(0, "div", {}, `<div class="art">${H.art(21, 3, "#D9792B", "#2E5E4B")}</div><p class="cap">手艺是一代一代问出来的。</p>`)}<div>${rv(1, "div", { cls: "btns" }, `<a class="btn" href="/app#/mentor">打开师徒页 →</a><a class="btn ghost" href="/app#/cockpit">驾驶舱</a>`)}</div></div>`)
    }
  ],

  contact: { key: "enter", label: "开始干活", en: "Start", bg: "#D9792B", ink: "#FFF9F2", tip: "开始干活", foot: "干活 · 管理端 · 行业超市",
    face: { title: "开始干活", script: "Start", motif: "door" },
    render: H => sec(rv(0, "div", { cls: "kick" }, "START / 开始干活") + rv(1, "h1", { cls: "big" }, "<i>Start</i>开始干活") +
      `<div class="row2"><div>${rv(2, "h2", {}, "拍一张，问一句，<em>剩下交给工匠。</em>")}${rv(3, "p", {}, "进入匠链后先在右上角选好角色。企业管理员需要输入管理端密码，才能进入驾驶舱和审批。")}${rv(4, "div", { cls: "btns" }, `<a class="btn" href="/app">开始干活 →</a><a class="btn ghost" href="/admin">管理端</a>`)}${rv(5, "p", { cls: "sm" }, `手机上也可以用 <a class="lnk" href="https://salon.tokenone.work/jianglian/" rel="noopener">匠链移动端</a>，或回到 <a class="lnk" href="https://aibank.app.tokenone.work/" rel="noopener">行业智能体超市</a>。`)}</div>${rv(3, "div", {}, `<div class="art">${H.art(33, 2, "#2E5E4B", "#FFF9F2")}</div><p class="cap">炉火正旺。</p>`)}</div>`) }
};
