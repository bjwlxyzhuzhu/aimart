/* aimart · 行业智能体超市 首页塔楼配置（沿用 aimart 原有的深蓝夜色；四块面板保留各行业平台自己的颜色） */
export default {
  name: "行业智能体超市", short: "AIMART", en: "AIMART", code: "4 行业",
  sub: "金融 · 医疗 · 海关 · 工匠", tagline: "先选行业，再选岗位", enterLabel: "全部智能体",
  bandText: "行业智能体超市 · INDUSTRY AGENT MARKET", ringText: "全部智能体 · ALL AGENTS ·",
  word: "aimart", logo: "/tower/logo.svg", loading: "正在点亮塔楼…",
  ui: { bg: "#040B1C", ink: "#E8F1FF", ink2: "#B9CBE8", brand: "#2F7BFF", onBrand: "#FFFFFF", accent: "#38D6FF",
    glass: "rgba(40,110,220,.16)", glassLine: "rgba(96,165,250,.32)" },
  sky: { zenith: "#03061A", mid: "#0E1748", horizon: "#2C2468", haze: "#0A0F2E", glow: "#8A3F74", sun: "#8F9AD0", sunCss: "#F6F1E2",
    cloudA: "rgba(170,182,230,.32)", cloudB: "rgba(92,104,160,.2)", cirrus: .05, envMul: 2.4, stars: 2400, sunDir: [-.4, .42, -1] },
  light: { hemiSky: "#5a6ad0", hemiGround: "#1a0c26", hemi: .9, sun: "#c8d4ff", sunI: 2.0, points: 1, fill: "#ff6fb8" },
  tower: { metal: "#d4dbef", metalness: .88, ribHi: "#ffffff", ribMid: "#8c96b4", ribLo: "#0c1024", glass: "#0b1030", windows: ["#ffcf7a", "#9fd0ff"], windowGlow: 1.2, env: 1.15, ringGlow: .55,
    bandBg: "#EFE8D6", bandInk: "#14161F", ringBg: "#2F7BFF", ringInk: "#F2F7FF", ringLip: "#38D6FF", dark: "#1a2040", under: "#5a6280", wire: "#8792bb",
    rim: [3.2, 3.0, 2.6], underLight: [.4, 2.2, 3.0], halo: [.6, .7, 2.2], beads: ["#7fe6ff", "#ff9ad5", "#ffe27a"], pulse: [.9, 1.1, 2.6] },
  bloom: { strength: .55, threshold: .9 }, panelGlow: .85, panelDiffuse: .18,

  pages: [
    { key: "bank", label: "金融 · 银行", en: "Finance", bg: "#CFE0FF", ink: "#0E2A66", tip: "进入银行智能体超市", href: "/app#ind/bank", img: "/tower/img/bank.jpg", foot: "脱敏 · 制度问答 · 授信辅助",
      face: { title: "金融", script: "Finance", sub: "银行智能体超市", kick: "FINANCE / 01" } },
    { key: "med", label: "医疗 · 呼吸科", en: "Medical", bg: "#BFEBE4", ink: "#0B4A44", tip: "进入呼吸科智能体超市 ↗", href: "https://huxi.app.tokenone.work/", img: "/tower/img/huxi.jpg", foot: "先脱敏 · 再问AI · 医护核对",
      face: { title: "医疗", script: "Medical", sub: "呼吸科智能体超市", kick: "MEDICAL / 02" } },
    { key: "customs", label: "海关", en: "Customs", bg: "#F3E2B3", ink: "#1F3B73", tip: "进入关员智能体超市 ↗", href: "https://haiguan.app.tokenone.work/", img: "/tower/img/haiguan.jpg", foot: "守住保密红线 · 只用公开材料",
      face: { title: "海关", script: "Customs", sub: "关员智能体超市", kick: "CUSTOMS / 03" } },
    { key: "craft", label: "工匠 · 匠链", en: "Craft", bg: "#DCE8DA", ink: "#234A3B", tip: "进入匠链 · 工匠智能体货架 ↗", href: "https://jianglian.app.tokenone.work/", img: "/tower/img/jianglian.jpg", foot: "查保密 · 脱敏 · 工匠作答",
      face: { title: "工匠", script: "Craft", sub: "匠链 · 工匠智能体货架", kick: "CRAFT / 04" } }
  ],
  contact: { key: "all", label: "全部智能体", en: "All", bg: "#2F7BFF", ink: "#F2F7FF", tip: "打开全部智能体", href: "/app", foot: "四个行业 · 一个入口",
    face: { title: "全部智能体", script: "All agents", motif: "shelf", sub: "行业智能体超市" } }
};
