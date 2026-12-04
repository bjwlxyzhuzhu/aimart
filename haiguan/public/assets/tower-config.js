/* 关员智能体超市 · 塔楼首页配置（海关蓝 #1F3B73 + 金 #D8B15A，白天浅色） */
const rv = (d, tag, attrs, html) => `<${tag} class="rv ${attrs.cls || ""}" style="--d:${d}"${attrs.extra || ""}>${html}</${tag}>`;
const sec = (inner) => `<div class="sec">${inner}</div>`;

export default {
  name: "关员智能体超市", short: "关员超市", en: "CUSTOMS", code: "8092",
  sub: "守住保密红线 · 只用公开材料", tagline: "网关本机运行 · 断网可用",
  bandText: "关员智能体超市 · CUSTOMS AI SHELF", ringText: "进入平台 · ENTER ·",
  word: "customs", logo: "/assets/favicon.svg", loading: "正在搭建塔楼…",
  ui: { bg: "#EEF3FA", ink: "#16243F", ink2: "#3D4C68", brand: "#1F3B73", onBrand: "#F8FAFF", accent: "#D8B15A" },
  sky: { zenith: "#78A5DA", mid: "#BCD3EE", horizon: "#F4F1E7", haze: "#E2E8F0", glow: "#FBEAC2", sun: "#FFEBC0", sunCss: "#F4D184",
    cloudA: "rgba(255,255,255,.9)", cloudB: "rgba(236,242,250,.5)", cirrus: .3, envMul: 1.1 },
  light: { hemiSky: "#e6eefb", hemiGround: "#a7b1c4", hemi: .85, sun: "#fff4e0", sunI: 1.3, points: .35, fill: "#9fb8ef" },
  tower: { metal: "#e7ecf4", metalness: .62, ribHi: "#ffffff", ribMid: "#d8e0ee", ribLo: "#8895ae", glass: "#25365a", windows: ["#ffd987", "#bfe1ff"], windowGlow: .45, env: .7, ringGlow: .25,
    bandBg: "#1F3B73", bandInk: "#F3DFA8", ringBg: "#D8B15A", ringInk: "#2A2108", ringLip: "#C49A3E", dark: "#1d2a47", under: "#56637f", wire: "#5a6788",
    rim: [3.0, 2.6, 1.6], underLight: [1.0, 1.5, 3.0], halo: [.8, 1.2, 2.6], beads: ["#ffd36a", "#7fb4ff", "#ffffff"], pulse: [1.3, 1.1, .5] },
  bloom: { strength: .3, threshold: 1.1 }, panelGlow: .8, panelDiffuse: .22,

  pages: [
    { key: "about", label: "平台介绍", en: "About", bg: "#DCE6F7", ink: "#152B57", tip: "看看平台介绍", foot: "守住保密红线 · 只用公开材料",
      face: { title: "平台介绍", script: "About", motif: "anchor" },
      render: H => [
        sec(rv(0, "div", { cls: "kick" }, "CUSTOMS / 关员智能体超市") + rv(1, "h1", { cls: "big" }, "<i>About</i>平台介绍") +
          `<div class="row2">${rv(2, "h2", {}, "先过合规网关，<em>再让 AI 帮忙。</em>")}<div>${rv(3, "p", {}, "这是给海关关员用的智能体超市：法规学习、公文校对、政策宣讲、调研写作，四个助手只处理公开材料。")}${rv(4, "p", {}, "所有输入先经过本机合规网关。布控、风险参数、查验指令、密级等字样在浏览器里直接拦截，不产生网络请求；报关单号、企业名在本机换成占位符。")}${rv(5, "div", { cls: "btns" }, `<a class="btn" href="/app">进入工作台 →</a><button class="lnk" data-open="gate">网关怎么判</button>`)}</div></div>`),
        sec(rv(0, "h2", {}, "培训现场，<em>断网也能演示。</em>") + `<div class="g3">${[
          ["01", "本机网关", "网关页面和规则会缓存在浏览器里，培训现场断网时仍可打开使用。"],
          ["02", "出处可查", "回答逐条标注来自哪份公开法规，并校验条文是否真实存在。"],
          ["03", "标注示例", "演示材料都标注“示例”，没接模型时返回规则版示例输出。"]
        ].map((s, i) => rv(i + 1, "div", { cls: "tile" }, `<span class="num">${s[0]}</span><h3 style="margin-top:10px">${s[1]}</h3><p class="sm">${s[2]}</p>`)).join("")}</div>`),
        sec(`<div class="row2">${rv(0, "div", {}, `<div class="art">${H.art(7, 0, "#D8B15A", "#1F3B73")}</div><p class="cap">口岸的一天，从查一条法规开始。</p>`)}<div>${rv(1, "h2", {}, "只用公开材料，<em>守住每一条红线。</em>")}${rv(2, "p", {}, "涉密、内部敏感信息及个人信息不得输入。网关拦下的内容不会离开这台电脑，管理端只统计拦截次数。")}${rv(3, "div", { cls: "btns" }, `<button class="btn round" data-open="shelf">看看四个助手</button><button class="btn ghost round" data-open="kb">法规知识库</button>`)}</div></div>`)
      ].join("") },

    { key: "shelf", label: "智能体超市", en: "Shelf", bg: "#F3E2B3", ink: "#3A2A05", tip: "逛逛智能体超市", foot: "网关 + 四个助手",
      face: { title: "智能体超市", script: "Shelf", motif: "shelf" },
      render: H => {
        const list = H.agents.length ? H.agents.map((a, i) => rv(i + 3, "a", { cls: "tile", extra: ` href="/app#/a/${H.esc(a.id)}"` },
          `<div class="cover">${H.art(40 + i, [2, 0, 1, 3][i % 4], "#1F3B73", "#D8B15A")}</div><span class="lab">${H.esc((a.roles || []).join(" · ") || "全部岗位")}</span><h3>${H.esc(a.name)}</h3><p class="sm">${H.esc(a.desc || a.sub || "")}</p><span class="lnk">打开 →</span>`)).join("")
          : rv(3, "div", { cls: "tile" }, `<h3>货架暂时没取到</h3><p class="sm">网络不稳时会这样，直接进入工作台也能看到全部助手。</p><a class="btn" href="/app">进入工作台</a>`);
        return sec(rv(0, "div", { cls: "kick" }, "SHELF / 智能体超市") + rv(1, "h1", { cls: "big" }, "<i>Shelf</i>智能体超市") +
          rv(2, "p", {}, "点开任意一个就进入它的工作台。每个助手的输入都会先过合规网关。") + `<div class="g2" style="margin-top:22px">${list}</div>`);
      } },

    { key: "gate", label: "合规网关", en: "Gate", bg: "#CFE5DC", ink: "#123F33", tip: "了解合规网关", foot: "红色拦截 · 黄色脱敏 · 绿色放行",
      face: { title: "合规网关", script: "Gate", motif: "shield" },
      render: () => sec(rv(0, "div", { cls: "kick" }, "GATE / 合规网关") + rv(1, "h1", { cls: "big" }, "<i>Gate</i>合规网关") +
          `<div class="row2">${rv(2, "h2", {}, "在浏览器里判，<em>不靠网络。</em>")}${rv(3, "p", {}, "网关规则随页面下发并缓存在本机。判定在浏览器里完成，红色内容根本不会发出请求；通过后服务端再核一次，并签发与文本绑定的票据。")}</div>`) +
        sec(`<div class="g3">${[
          ["#C8372D", "红色 · 拦截", "布控、风险参数、查验指令、密级标识等，直接拦下，零网络请求。"],
          ["#C49A3E", "黄色 · 脱敏", "报关单号、企业名称等在本机换成 [单号1]、[企业1] 占位符后再发送。"],
          ["#2E7D5B", "绿色 · 放行", "公开法规、公开政策文本，直接交给助手。"]
        ].map((l, i) => rv(i, "div", { cls: "tile" }, `<h3><span class="lv" style="background:${l[0]}"></span>${l[1]}</h3><p class="sm">${l[2]}</p>`)).join("")}</div>`) +
        sec(rv(0, "div", { cls: "btns" }, `<a class="btn" href="/app#/a/cus-gate">打开合规拦截网关 →</a><a class="btn ghost" href="/app#/help">使用帮助</a>`))
    },

    { key: "kb", label: "法规知识库", en: "Library", bg: "#EADFCB", ink: "#3A2A12", tip: "翻翻法规知识库", foot: "公开法规 · 出处校验",
      face: { title: "法规知识库", script: "Library", motif: "book" },
      render: H => sec(rv(0, "div", { cls: "kick" }, "LIBRARY / 法规知识库") + rv(1, "h1", { cls: "big" }, "<i>Library</i>法规知识库") +
          `<div class="row2">${rv(2, "h2", {}, "回答有出处，<em>条文能核对。</em>")}${rv(3, "p", {}, "管理员把公开法规上传到知识库（PDF、DOCX、TXT）。助手回答时逐条标注引用自哪份文件、哪一条，并校验这条条文是否真实存在于知识库中。")}</div>`) +
        sec(`<div class="g3">${[
          ["上传", "管理端上传公开法规文件，自动切分、建立索引。"],
          ["引用", "法规学习、公文校对等助手回答时附上出处。"],
          ["校验", "引用的条文在知识库里找不到时，页面会明确提示。"]
        ].map((t, i) => rv(i, "div", { cls: "tile" }, `<span class="lab">STEP 0${i + 1}</span><h3>${t[0]}</h3><p class="sm">${t[1]}</p>`)).join("")}</div>`) +
        sec(`<div class="row2">${rv(0, "div", {}, `<div class="art">${H.art(21, 2, "#1F3B73", "#C49A3E")}</div>`)}<div>${rv(1, "p", {}, "只放公开材料。内部文件、涉密文件不要上传。")}${rv(2, "div", { cls: "btns" }, `<a class="btn" href="/app#/kb">打开知识库 →</a>`)}</div></div>`)
    }
  ],

  contact: { key: "enter", label: "进入平台", en: "Enter", bg: "#D8B15A", ink: "#2A2108", tip: "进入平台", foot: "工作台 · 管理端 · 行业超市",
    face: { title: "进入平台", script: "Enter", motif: "door" },
    render: H => sec(rv(0, "div", { cls: "kick" }, "ENTER / 进入平台") + rv(1, "h1", { cls: "big" }, "<i>Enter</i>进入平台") +
      `<div class="row2"><div>${rv(2, "h2", {}, "准备好了，<em>从这里开始。</em>")}${rv(3, "p", {}, "工作台里有合规网关和四个助手；管理员从管理端配置模型通道、维护知识库、查看拦截统计。")}${rv(4, "div", { cls: "btns" }, `<a class="btn" href="/app">进入工作台 →</a><a class="btn ghost" href="/admin">管理端</a>`)}${rv(5, "p", { cls: "sm" }, `也可以回到 <a class="lnk" href="https://aibank.app.tokenone.work/" rel="noopener">行业智能体超市</a> 看看金融、医疗、工匠等其他行业。`)}</div>${rv(3, "div", {}, `<div class="art">${H.art(33, 1, "#1F3B73", "#F3DFA8")}</div><p class="cap">只用公开材料。</p>`)}</div>`) }
};
