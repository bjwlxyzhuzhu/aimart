/* 呼吸科智能体超市 · 塔楼首页配置（青绿 #12A39A，白天浅色） */
const rv = (d, tag, attrs, html) => `<${tag} class="rv ${attrs.cls || ""}" style="--d:${d}"${attrs.extra || ""}>${html}</${tag}>`;
const sec = (inner) => `<div class="sec">${inner}</div>`;

export default {
  name: "呼吸科智能体超市", short: "呼吸科", en: "RESPIRATORY", code: "8091",
  sub: "先脱敏 · 再问AI · 医护核对", tagline: "患者信息不出本机",
  bandText: "呼吸科智能体超市 · RESPIRATORY AI SHELF", ringText: "进入平台 · ENTER ·",
  word: "breathe", logo: "/assets/favicon.svg", loading: "正在搭建塔楼…",
  ui: { bg: "#EAF7F5", ink: "#17343A", ink2: "#3E5C61", brand: "#12A39A", onBrand: "#F7FFFE", accent: "#2F7FD8" },
  sky: { zenith: "#86CBE2", mid: "#C4E8EE", horizon: "#EEF9F6", haze: "#DCEFEA", glow: "#FFF1D8", sun: "#FFF0D2", sunCss: "#FFE7B0",
    cloudA: "rgba(255,255,255,.9)", cloudB: "rgba(238,248,248,.5)", cirrus: .35, envMul: 1.1 },
  light: { hemiSky: "#e4f6f8", hemiGround: "#9cc7be", hemi: .85, sun: "#fff6e8", sunI: 1.3, points: .35, fill: "#7fd8cc" },
  tower: { metal: "#e9f0f1", metalness: .62, ribHi: "#ffffff", ribMid: "#dce8ea", ribLo: "#8ea8ac", glass: "#3c5e64", windows: ["#97f2e6", "#ffe1a6"], windowGlow: .45, env: .7, ringGlow: .25,
    bandBg: "#F7FFFE", bandInk: "#0C6E68", ringBg: "#12A39A", ringInk: "#F7FFFE", ringLip: "#12A39A", dark: "#2d4c51", under: "#6a8a8f", wire: "#5f7f84",
    rim: [2.4, 3.0, 2.9], underLight: [.5, 2.4, 2.2], halo: [.5, 1.9, 2.1], beads: ["#7fe6ff", "#12A39A", "#ffd36a"], pulse: [.4, 1.5, 1.5] },
  bloom: { strength: .3, threshold: 1.1 }, panelGlow: .8, panelDiffuse: .22,

  pages: [
    { key: "about", label: "平台介绍", en: "About", bg: "#BFEBE4", ink: "#0B4A44", tip: "看看平台介绍", foot: "先脱敏 · 再问AI · 医护核对",
      face: { title: "平台介绍", script: "About", motif: "lungs" },
      render: H => [
        sec(rv(0, "div", { cls: "kick" }, "RESPIRATORY / 呼吸科智能体超市") + rv(1, "h1", { cls: "big" }, "<i>About</i>平台介绍") +
          `<div class="row2">${rv(2, "h2", {}, "先在本机脱敏，<em>再让 AI 帮忙写。</em>")}<div>${rv(3, "p", {}, "这是给呼吸科医生、护士和科研骨干用的智能体货架。病历要点、交班记录、健康宣教、出院随访、文献阅读、课题申报，六个助手覆盖日常最费时间的文书工作。")}${rv(4, "p", {}, "患者姓名、电话、住院号等信息，在浏览器里就换成 [姓名1] 这样的占位符，之后才发给模型。对照表只留在当前页面，关掉就没了。")}${rv(5, "div", { cls: "btns" }, `<a class="btn" href="/app">进入工作台 →</a><button class="lnk" data-open="shelf">先看看有哪些智能体</button>`)}</div></div>`),
        sec(rv(0, "h2", {}, "一次用得放心，<em>分三步走。</em>") + `<div class="g3">${[
          ["01", "选一个助手", "按岗位挑：医生、护士、科研骨干各有常用的几个。"],
          ["02", "本机先脱敏", "粘贴原文后先看脱敏预览，红色内容直接拦下，不会发出去。"],
          ["03", "医护来核对", "AI 生成的只是草稿，剂量、医嘱等由医护人员最后决定。"]
        ].map((s, i) => rv(i + 1, "div", { cls: "tile" }, `<span class="num">${s[0]}</span><h3 style="margin-top:10px">${s[1]}</h3><p class="sm">${s[2]}</p>`)).join("")}</div>`),
        sec(`<div class="row2">${rv(0, "div", {}, `<div class="art">${H.art(7, 3, "#12A39A", "#2F7FD8")}</div><p class="cap">交班前五分钟，也来得及。</p>`)}<div>${rv(1, "h2", {}, "少写一点表格，<em>多看一眼病人。</em>")}${rv(2, "p", {}, "没接入模型时，每个助手都会给出规则版示例，培训现场断网也能完整演示流程。接入模型后，管理端可以统一配置通道、看使用统计。")}${rv(3, "div", { cls: "btns" }, `<button class="btn round" data-open="guide">怎么用</button><button class="btn ghost round" data-open="safety">安全与合规</button>`)}</div></div>`)
      ].join("") },

    { key: "shelf", label: "智能体货架", en: "Shelf", bg: "#CFE3FA", ink: "#123B6B", tip: "逛逛智能体货架", foot: "六个助手 · 按岗位挑选",
      face: { title: "智能体货架", script: "Shelf", motif: "shelf" },
      render: H => {
        const list = H.agents.length ? H.agents.map((a, i) => rv(i + 3, "a", { cls: "tile", extra: ` href="/app#/a/${H.esc(a.id)}"` },
          `<div class="cover">${H.art(40 + i, [1, 2, 0, 3][i % 4], "#2F7FD8", "#12A39A")}</div><span class="lab">${H.esc((a.roles || []).join(" · ") || "全部岗位")}</span><h3>${H.esc(a.name)}</h3><p class="sm">${H.esc(a.desc || a.sub || "")}</p><span class="lnk">打开 →</span>`)).join("")
          : rv(3, "div", { cls: "tile" }, `<h3>货架暂时没取到</h3><p class="sm">网络不稳时会这样，直接进入工作台也能看到全部智能体。</p><a class="btn" href="/app#/square">进入智能体广场</a>`);
        return sec(rv(0, "div", { cls: "kick" }, "SHELF / 智能体货架") + rv(1, "h1", { cls: "big" }, "<i>Shelf</i>智能体货架") +
          rv(2, "p", {}, "点开任意一个就进入它的工作台。所有助手都先在本机脱敏，再发给模型。") + `<div class="g2" style="margin-top:22px">${list}</div>`) +
          sec(rv(0, "div", { cls: "btns" }, `<a class="btn" href="/app#/square">在工作台里按岗位筛选 →</a>`));
      } },

    { key: "guide", label: "使用指南", en: "Guide", bg: "#FFE7A6", ink: "#4A3500", tip: "看使用指南", foot: "五步上手",
      face: { title: "使用指南", script: "Guide", motif: "steps" },
      render: H => {
        const rows = [
          ["选岗位和助手", "进入工作台后先选你的岗位，货架只留下常用的几个。", "医生、护士、科研骨干。", "每个助手都有自己的工作台：病历脱敏是一栏输入一栏结果，交班记录按床位分组，宣教可以存成手机竖版图片。"],
          ["粘贴或填写", "原文直接粘贴，或者只选结构化选项。", "病历摘要、床位要点、随访诊断。", "出院随访助手只用诊断、用药、氧疗等选项，不需要填任何身份信息。"],
          ["看脱敏预览", "发送前先看一眼，占位符替换了哪些内容。", "所有包含患者信息的输入。", "红色内容直接拦截；黄色内容（例如剂量调整）需要本人确认后才能继续。"],
          ["生成并核对", "AI 给出草稿，医护人员逐条核对。", "交班记录、宣教文案、随访方案。", "页面会标注是模型生成还是示例输出；剂量与医嘱永远由医生决定。"],
          ["导出带走", "导出 Word、打印或保存为图片。", "交班本、随访记录表、患教卡片。", "导出文件里不含模型 Key，占位符可在本机还原。"]
        ];
        return sec(rv(0, "div", { cls: "kick" }, "GUIDE / 使用指南") + rv(1, "h1", { cls: "big" }, "<i>Guide</i>使用指南") +
          `<div class="row2">${rv(2, "h2", {}, "五步，<em>从原文到可用的草稿。</em>")}${rv(3, "p", {}, "第一次用建议从“病历脱敏助手”开始，它会把整个脱敏流程完整走一遍。")}</div>`) +
          sec(`<div class="acc rv" style="--d:0">${rows.map((r, i) => `<div class="acc-i${i ? "" : " open"}"><button class="acc-h" aria-expanded="${!i}"><span class="num">0${i + 1}</span><span class="t">${r[0]}</span><span class="pl">+</span></button><div class="acc-b"><div><div class="acc-in"><span class="sp"></span><div><div class="cover">${H.art(60 + i, [2, 0, 3, 1, 0][i], "#D99A00", "#12A39A")}</div><span class="lab">适用</span><p class="sm">${r[2]}</p></div><div><p>${r[1]}</p><span class="lab">说明</span><p class="sm">${r[3]}</p></div></div></div></div></div>`).join("")}</div>`) +
          sec(rv(0, "div", { cls: "btns" }, `<a class="btn" href="/app#/guide">工作台里的完整指南 →</a><a class="btn ghost" href="/app#/help">帮助中心</a>`));
      } },

    { key: "safety", label: "安全合规", en: "Safety", bg: "#FFD3C9", ink: "#5A1A10", tip: "了解安全与合规", foot: "红色拦截 · 黄色确认 · 绿色放行",
      face: { title: "安全合规", script: "Safety", motif: "shield" },
      render: () => sec(rv(0, "div", { cls: "kick" }, "SAFETY / 安全与合规") + rv(1, "h1", { cls: "big" }, "<i>Safety</i>安全合规") +
          `<div class="row2">${rv(2, "h2", {}, "浏览器和服务端，<em>各判一次。</em>")}${rv(3, "p", {}, "合规门在你的浏览器里先判一次，服务端再判一次。通过后签发 24 小时有效的票据，票据和文本内容绑定，改了内容就要重新判。")}</div>`) +
        sec(`<div class="g3">${[
          ["#D8452F", "红色 · 拦截", "明显不该发给模型的内容，直接拦下，不产生任何网络请求。"],
          ["#E0A100", "黄色 · 确认", "剂量调整等需要本人确认；姓名、电话、住院号等自动换成占位符。"],
          ["#12A39A", "绿色 · 放行", "已脱敏或不含患者信息的内容，直接交给助手。"]
        ].map((l, i) => rv(i, "div", { cls: "tile" }, `<h3><span class="lv" style="background:${l[0]}"></span>${l[1]}</h3><p class="sm">${l[2]}</p>`)).join("")}</div>`) +
        sec(`<div class="g2">${[
          ["对照表只在页面内存", "不写 localStorage、不上传，关闭页面即清除。"],
          ["日志不记正文", "服务端只记次数、耗时和判定结果，不记录请求内容。"],
          ["Key 只在服务端", "模型 Key 不下发到浏览器，管理端只显示后 4 位。"],
          ["AI 只给草稿", "生成内容仅供参考，须由医护人员核对后使用。"]
        ].map((t, i) => rv(i, "div", { cls: "tile" }, `<h3>${t[0]}</h3><p class="sm">${t[1]}</p>`)).join("")}</div>`)
    }
  ],

  contact: { key: "enter", label: "进入平台", en: "Enter", bg: "#12A39A", ink: "#F7FFFE", tip: "进入平台", foot: "工作台 · 管理端 · 行业超市",
    face: { title: "进入平台", script: "Enter", motif: "door" },
    render: H => sec(rv(0, "div", { cls: "kick" }, "ENTER / 进入平台") + rv(1, "h1", { cls: "big" }, "<i>Enter</i>进入平台") +
      `<div class="row2"><div>${rv(2, "h2", {}, "准备好了，<em>从这里开始。</em>")}${rv(3, "p", {}, "工作台里有全部六个助手；管理员从管理端配置模型通道、上下架智能体、查看使用统计。")}${rv(4, "div", { cls: "btns" }, `<a class="btn" href="/app">进入工作台 →</a><a class="btn ghost" href="/admin">管理端</a>`)}${rv(5, "p", { cls: "sm" }, `也可以回到 <a class="lnk" href="https://aibank.app.tokenone.work/" rel="noopener">行业智能体超市</a> 看看金融、海关、工匠等其他行业。`)}</div>${rv(3, "div", {}, `<div class="art">${H.art(21, 2, "#0C8A82", "#2F7FD8")}</div><p class="cap">呼吸 · 慢一点，也稳一点。</p>`)}</div>`) }
};
