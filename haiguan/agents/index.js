/* 关员智能体超市 · 五个智能体：提示词、输出结构、规则版兜底 */
"use strict";
const kb = require("./kb");

const COMMON = "你服务于海关一线与机关关员，只处理公开材料。用简体中文、规范的政务表述。不推测、不编造任何未在原文中出现的条款号、数据或案例；引用出处只能写原文中真实存在的“第N条”，原文没有条款号时 source 留空。";
const S = s => String(s || "").trim();
const clip = (s, n) => { s = S(s).replace(/\s+/g, " "); return s.length > n ? s.slice(0, n) + "…" : s; };
const firstSentence = t => clip(S(t).replace(/^第[^条]{1,6}条\s*/, "").split(/[。；]/)[0], 60);

/** 取原文：粘贴的文本优先，否则知识库文档 */
function source(f) { return S(f && f.text) || (f && f.kbId ? kb.text(f.kbId) || "" : ""); }
async function kbContext(input, f) {
  if (S(f.text) || !f.kbId) return "";
  const t = kb.text(f.kbId); if (!t) return "";
  return "以下是知识库中的公开原文（仅可依据此文作答，出处写其中真实存在的条款号）：\n" + t.slice(0, 15000);
}
/** 校验出处：条款号必须在原文中存在 */
function verify(items, f) {
  const nums = new Set(kb.articles(source(f)).map(a => a.n));
  for (const it of items || []) { if (!it || typeof it !== "object") continue; const n = kb.sourceNum(it.source); it.sourceOk = n != null && nums.has(n); if (!it.sourceOk) it.source = it.source ? String(it.source) : ""; }
  return items;
}

/* ---------------- 合规拦截网关（H2，本机运行，不调用模型） ---------------- */
const gateAgent = {
  id: "cus-gate", name: "合规拦截网关", sub: "智能识别风险内容，守住合规底线", roles: ["现场关员", "综合岗", "宣讲岗", "调研岗"], icon: "shield", layout: "gate", featured: true,
  desc: "在浏览器本机判定红黄绿三级：红色拦截不得输入外网AI，黄色本人确认后脱敏发送，绿色放行。完全断网也能用。",
  system: "你是合规拦截网关。只输出 {\"note\":\"...\"}。",
  schema: '{"note":"说明"}', required: ["note"],
  fallback: () => ({ note: "合规拦截网关在浏览器本机运行，不经过模型。" })
};

/* ---------------- 法规学习助手（复用 H3） ---------------- */
const lawAgent = {
  id: "cus-law", name: "法规学习助手", sub: "快速学习最新法规，提升专业能力", roles: ["现场关员", "综合岗"], icon: "book", layout: "law",
  desc: "粘贴公开法规原文或从知识库选择，提炼学习要点并生成自测题，每条都标注出处条款。",
  system: COMMON + "你是“法规学习助手”。根据原文提炼 4–6 条学习要点（每条注明出处条款），并出 3–5 道单项选择自测题（4 个选项，标明答案和解析，注明出处）。",
  schema: '{"title":"文件名或主题","points":[{"text":"要点","source":"第N条"}],"quiz":[{"q":"题干","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A","explain":"解析","source":"第N条"}]}',
  required: ["points"],
  context: kbContext,
  post(o, input, f) { verify(o.points, f); verify(o.quiz, f); return o; },
  fallback(input, f) {
    const arts = kb.articles(source(f)).filter(a => a.n > 0);
    const title = clip(S(source(f)).split("\n")[0], 40) || "法规学习";
    if (!arts.length) return { title, points: [{ text: "原文中没有找到“第N条”格式的条款，请粘贴带条款号的公开法规原文。", source: "", sourceOk: false }], quiz: [] };
    const points = arts.slice(0, 6).map(a => ({ text: firstSentence(a.text), source: a.label, sourceOk: true }));
    const L = "ABCD";
    const quiz = arts.slice(0, 4).map((a, i) => {
      const others = arts.filter(x => x !== a).slice(0, 3).map(x => firstSentence(x.text));
      const opts = [firstSentence(a.text), ...others].slice(0, 4);
      const k = i % opts.length; [opts[0], opts[k]] = [opts[k], opts[0]];
      return { q: `根据原文${a.label}，下列表述正确的是：`, options: opts.map((o, j) => `${L[j]}. ${o}`), answer: L[k], explain: `原文${a.label}：${clip(a.text, 80)}`, source: a.label, sourceOk: true };
    }).filter(q => q.options.length >= 2);
    return { title, points, quiz };
  }
};

/* ---------------- 公文校对助手（复用 H3） ---------------- */
const TYPO = [["截止目前", "截至目前", "“截至”表示到某时间为止，“截止”后不接时间宾语"], ["截止到", "截至", "“截至”后直接接时间"], ["其它", "其他", "规范用法统一为“其他”"], ["做为", "作为", "“作为”为规范写法"], ["既使", "即使", "错别字"], ["部份", "部分", "错别字"], ["以经", "已经", "错别字"], ["按装", "安装", "错别字"], ["必需遵守", "必须遵守", "“必须”表示一定要，“必需”表示必不可少"], ["不径而走", "不胫而走", "错别字"], ["再接再励", "再接再厉", "错别字"], ["迫不急待", "迫不及待", "错别字"], ["合计共", "合计", "语义重复"], ["凯旋而归", "凯旋", "语义重复"], ["进一步的加强", "进一步加强", "“进一步”作状语，不加“的”"], ["的的", "的", "重复用字"], ["。。", "。", "标点重复"], ["，，", "，", "标点重复"]];
const proofAgent = {
  id: "cus-proof", name: "公文校对助手", sub: "精准校对公文内容，规避表述风险", roles: ["综合岗"], icon: "pen", layout: "proof",
  desc: "逐条给出修改建议：原句、建议、理由，一键采纳。检查错别字、标点、用语规范和表述风险。",
  system: COMMON + "你是“公文校对助手”，依据《党政机关公文格式》和常见公文用语规范校对文本。逐条输出修改建议：orig 必须是原文中逐字存在的片段（不超过 40 字），suggest 是替换后的写法，reason 简要说明理由。重点：错别字、标点、搭配不当、语义重复、口语化、表述不严谨或可能引起误解的说法。最多 15 条。",
  schema: '{"summary":"整体评价","suggestions":[{"orig":"原文片段","suggest":"建议写法","reason":"理由"}]}',
  required: ["suggestions"],
  post(o, input) { const t = S(input); o.suggestions = (o.suggestions || []).filter(s => s && s.orig && t.includes(s.orig) && s.orig !== s.suggest); return o; },
  fallback(input) {
    const t = S(input), out = [];
    for (const [a, b, r] of TYPO) if (b && t.includes(a)) out.push({ orig: a, suggest: b, reason: r });
    const half = t.match(/[一-龥][,;:?!][一-龥]/g) || [];
    for (const m of [...new Set(half)].slice(0, 5)) out.push({ orig: m, suggest: m[0] + { ",": "，", ";": "；", ":": "：", "?": "？", "!": "！" }[m[1]] + m[2], reason: "中文语境应使用全角标点" });
    const par = t.match(/[一-龥]\([^)]{1,20}\)/g) || [];
    for (const m of [...new Set(par)].slice(0, 3)) out.push({ orig: m, suggest: m.replace("(", "（").replace(")", "）"), reason: "中文括号应使用全角" });
    return { summary: out.length ? `发现 ${out.length} 处可改进的地方（规则版检查，接入模型后可做语义层面校对）。` : "规则版检查未发现常见错误。接入模型后可做搭配、语义和表述风险校对。", suggestions: out.slice(0, 15) };
  }
};

/* ---------------- 政策宣讲助手（H3） ---------------- */
const ICONS = ["box", "globe", "scale", "stamp", "ship", "train", "plane", "doc", "users", "clock", "shield", "megaphone"];
const policyAgent = {
  id: "cus-policy", name: "政策宣讲助手", sub: "一键生成宣讲内容，传播政策要点", roles: ["宣讲岗"], icon: "megaphone", layout: "policy", featured: true,
  desc: "选择宣讲对象和输出形式，基于公开政策原文生成企业问答、宣讲稿、一图读懂或短视频脚本，出处逐条核验。",
  system: COMMON + "你是“政策宣讲助手”。根据政策原文、宣讲对象（fields.audience）和输出形式（fields.form）生成宣讲材料，口语化、通俗易懂。按输出形式重点生成对应字段，其余字段可简略：企业问答→qa（5–8 条，每条注明出处）；宣讲稿→speech（800 字以内）；一图读懂→onepic（标题、4 个要点、适用对象，icon 从 " + ICONS.join("、") + " 中选）；短视频脚本→script（5–8 个镜头）。",
  schema: '{"title":"标题","qa":[{"q":"问题","a":"回答","source":"第N条"}],"speech":"宣讲稿","script":[{"shot":"画面","line":"台词"}],"onepic":{"title":"一图读懂标题","points":[{"icon":"图标名","text":"要点（20字内）"}],"audience":"适用对象"}}',
  required: ["title"],
  context: kbContext,
  post(o, input, f) { verify(o.qa, f); return o; },
  fallback(input, f) {
    const src = source(f), arts = kb.articles(src).filter(a => a.n > 0), aud = S(f.audience) || "外贸企业";
    const title = clip(S(src).split("\n")[0].replace(/【示例】/, ""), 40) || "政策宣讲";
    const qa = arts.slice(0, 6).map(a => ({ q: `${aud}关心：${firstSentence(a.text).slice(0, 18)}……具体怎么规定？`, a: clip(a.text.replace(/^第[^条]{1,6}条\s*/, ""), 120), source: a.label, sourceOk: true }));
    const speech = `各位${aud === "社区群众" ? "居民朋友" : aud === "个人旅客" ? "旅客朋友" : "企业朋友"}：\n今天和大家聊聊《${title}》。` + arts.slice(0, 4).map((a, i) => `\n${["第一", "第二", "第三", "第四"][i]}，${firstSentence(a.text)}（见${a.label}）。`).join("") + "\n以上内容以正式公开文件为准，有疑问欢迎咨询 12360 海关服务热线。";
    const script = [{ shot: "开场：口岸全景航拍", line: `关于${title}，${aud}需要知道这几点。` }, ...arts.slice(0, 4).map((a, i) => ({ shot: `要点${i + 1}：字幕卡 + 现场画面`, line: firstSentence(a.text) })), { shot: "结尾：关员面向镜头", line: "更多政策请关注海关官方发布渠道。" }];
    const brief = t => { const segs = firstSentence(t).split(/[，、]/).filter(x => x.length >= 4); const s = segs.find(x => !/^(为|本须知|本办法|本措施)/.test(x)) || segs[0] || firstSentence(t); return clip(s, 20); };
    const onepic = { title: "一图读懂 · " + title.slice(0, 16), points: arts.slice(0, 4).map((a, i) => ({ icon: ICONS[i], text: brief(a.text) })), audience: aud };
    if (!arts.length) return { title, qa: [{ q: "没有识别到条款", a: "请粘贴带“第N条”的政策原文，或从知识库选择文档。", source: "", sourceOk: false }], speech: "", script: [], onepic: { title: "一图读懂", points: [], audience: aud } };
    return { title, qa, speech, script, onepic };
  }
};

/* ---------------- 调研写作助手（复用 H3） ---------------- */
const researchAgent = {
  id: "cus-research", name: "调研写作助手", sub: "高效撰写调研报告，提供数据参考", roles: ["调研岗"], icon: "chart", layout: "research",
  desc: "输入调研主题、目的和已掌握的公开材料，生成报告提纲和分节草稿，并列出建议补充的公开数据。",
  system: COMMON + "你是“调研写作助手”。根据调研主题、目的和材料，输出调研报告提纲（一级、二级标题）、分节草稿（每节 150–300 字）、建议补充的公开数据来源。不编造统计数字，需要数字的地方写“（待补充：××数据）”。",
  schema: '{"title":"报告标题","outline":["一、..."],"sections":[{"h":"一、...","draft":"草稿"}],"data":["建议补充的数据及公开来源"]}',
  required: ["sections"],
  fallback(input, f) {
    const topic = S(f.topic) || clip(input, 30) || "口岸营商环境";
    const H = ["一、基本情况", "二、主要做法与成效", "三、存在的问题", "四、原因分析", "五、对策建议"];
    return { title: `关于${topic}的调研报告`, outline: H.map((h, i) => h + "：" + ["调研背景、范围与方法", "已采取的举措及阶段性成效", "企业反映集中的问题", "体制机制、能力、协同等方面的原因", "近期可落地与中长期举措"][i]),
      sections: H.map((h, i) => ({ h, draft: [`为深入了解${topic}情况，调研组采取座谈、问卷、实地走访等方式开展调研（待补充：调研时间、对象和样本数量）。`, `围绕${topic}，相关部门推出了一系列便利化举措（待补充：具体举措及量化成效数据）。`, `调研中，企业主要反映以下问题：一是……；二是……；三是……（待补充：问卷统计结果）。`, `分析上述问题，主要原因在于……（结合调研材料补充）。`, `建议：一是优化流程……；二是加强宣讲……；三是完善协同……。`][i] + (S(f.purpose) && i === 0 ? `本次调研目的：${S(f.purpose)}。` : "") })),
      data: ["海关总署官网公开的统计数据（进出口总值、通关时间等）", "地方统计局公开的外贸数据", "公开发布的口岸营商环境评估报告"] };
  }
};

module.exports = [gateAgent, lawAgent, proofAgent, policyAgent, researchAgent];
