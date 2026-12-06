/* 呼吸科智能体超市 · 六个智能体定义：提示词、输出结构、规则版兜底（未接模型时使用） */
"use strict";

const COMMON = "你服务于三甲医院呼吸与危重症医学科的医护人员。用简体中文、临床常用表述，条理清楚，每条不超过 60 字。不给出具体药物剂量调整建议；涉及诊断与医嘱的内容提示由医生决定。";
const S = s => String(s || "").trim();
const sentences = t => S(t).split(/[。；;！!\n]+/).map(x => x.trim()).filter(x => x.length > 1);
const pick = (arr, re, n) => arr.filter(x => re.test(x)).slice(0, n || 3);

/* ---------------- 病历脱敏助手（Y2） ---------------- */
const medRedact = {
  id: "med-redact", name: "病历脱敏助手", sub: "保护隐私 · 安全合规", roles: ["医生", "护士"], icon: "shield", layout: "redact", featured: true,
  desc: "在本机把姓名、电话、地址、住院号换成占位符，再让 AI 提炼病情要点、护理关注与随访关注。",
  system: COMMON + "你是“病历脱敏助手”。阅读已脱敏的病历文本，提炼三类信息：病情要点（主诉、现病史、既往史、查体与检查要点）、护理关注（观察指标、护理风险、宣教重点）、随访关注（出院后需要追踪的指标与复诊建议）。每类 2–4 条。",
  schema: '{"summary":["病情要点"],"nursing":["护理关注"],"followup":["随访关注"]}',
  required: ["summary", "nursing", "followup"],
  fallback(input) {
    const ss = sentences(input);
    const summary = [...pick(ss, /因|入院|主诉|咳|喘|胸闷|发热|气促|天/, 1), ...pick(ss, /既往|病史/, 1), ...pick(ss, /查体|血压|心率|SpO|血氧|CT|胸片|检查/, 2)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4);
    const nursing = [];
    if (/血压|高血压/.test(input)) nursing.push("监测血压变化，记录降压药服用情况");
    if (/胸闷|胸痛|心率|心电/.test(input)) nursing.push("观察胸闷发作频率与持续时间，必要时心电监护");
    if (/咳|痰|喘|气促|呼吸/.test(input)) nursing.push("观察咳嗽咳痰性状与呼吸频率，监测指脉氧");
    if (/发热|体温/.test(input)) nursing.push("每 4 小时测体温，注意补液与降温护理");
    if (/吸入|雾化/.test(input)) nursing.push("指导正确使用吸入装置，用后漱口");
    nursing.push("评估跌倒、压疮风险，落实入院宣教");
    const followup = [];
    if (/心电|彩超|检查/.test(input)) followup.push("追踪心电图、心脏彩超等检查结果");
    if (/高血压|血压/.test(input)) followup.push("出院后 1–2 周复诊，复查血压控制情况");
    followup.push("出院后第 7 天电话随访症状变化与用药依从性");
    followup.push("交代预警症状：胸闷加重、呼吸困难、晕厥需立即就诊");
    return { summary: summary.length ? summary : ["（未能从文本中提取到要点，请补充主诉与现病史）"], nursing: nursing.slice(0, 4), followup: followup.slice(0, 4) };
  }
};

/* ---------------- 交班记录助手（Y4 平板） ---------------- */
const GROUPS = ["危重", "新入院", "术后", "出院"];
const medHandover = {
  id: "med-handover", name: "交班记录助手", sub: "高效整理 · 轻松交班", roles: ["护士"], icon: "clipboard", layout: "handover",
  desc: "按危重、新入院、术后、出院分组录入床位要点，一键生成 SBAR 结构交班记录和待办。",
  system: COMMON + "你是“交班记录助手”。根据护士录入的床位要点（只有床号，没有姓名）生成护理交班记录，使用 SBAR 结构：S 现状、B 背景、A 评估、R 建议。按分组（危重、新入院、术后、出院）组织，重点床位放前面。",
  schema: '{"text":"整段交班文本（按分组，每床一段，SBAR）","groups":[{"group":"危重","items":[{"bed":"床号","status":"状态","S":"","B":"","A":"","R":""}]}],"todos":["交班后待办"]}',
  required: ["text"],
  fallback(input, f) {
    const beds = Array.isArray(f.beds) ? f.beds : [];
    const rank = { "重点关注": 0, "密切观察": 1, "观察中": 2, "已稳定": 3 };
    const groups = GROUPS.map(g => ({ group: g, items: beds.filter(b => b.group === g).sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9)).map(b => {
      const note = S(b.note) || "暂无特殊";
      const R = b.status === "重点关注" ? "持续监测生命体征，异常立即报告医生" : b.status === "密切观察" ? "每 2 小时巡视，关注病情变化" : g === "出院" ? "完成出院宣教与随访登记" : "按常规护理，注意观察";
      return { bed: S(b.bed), status: S(b.status) || "观察中", S: note, B: g + "患者", A: b.status === "已稳定" ? "病情平稳" : "需继续观察", R };
    }) })).filter(g => g.items.length);
    const lines = [];
    const count = groups.map(g => `${g.group} ${g.items.length} 床`).join("，");
    lines.push(`【交班概况】本班共交接 ${beds.length} 床${count ? "：" + count : ""}。`);
    for (const g of groups) {
      lines.push(`\n【${g.group}】`);
      for (const b of g.items) lines.push(`${b.bed} 床（${b.status}）\nS：${b.S}\nB：${b.B}\nA：${b.A}\nR：${b.R}`);
    }
    const todos = (Array.isArray(f.todos) ? f.todos : []).filter(t => !t.done).map(t => `${t.when === "明天" ? "明天" : "今天"}：${S(t.text)}`);
    if (todos.length) lines.push("\n【待办】\n" + todos.map((t, i) => `${i + 1}. ${t}`).join("\n"));
    return { text: lines.join("\n"), groups, todos };
  }
};

/* ---------------- 健康宣教助手（Y4 手机） ---------------- */
const EDU = {
  "慢阻肺": { title: "慢阻肺患者：学会缩唇呼吸", intro: "缩唇呼吸能减慢呼气、减少气体滞留，缓解气短。每天练 3–4 次，每次 10–15 分钟。", steps: [
    { title: "用鼻子慢慢吸气", text: "闭上嘴，用鼻子缓慢吸气，心里默数 1、2。", icon: "nose" },
    { title: "嘴唇缩成吹口哨状", text: "把嘴唇收拢，像要吹口哨或吹蜡烛一样。", icon: "lips" },
    { title: "缓慢呼气", text: "通过缩起的嘴唇慢慢呼气，默数 1、2、3、4，呼气时间是吸气的 2 倍。", icon: "wind" }],
    tips: ["练习时保持放松，肩膀不要耸起", "气短加重、嘴唇发紫时立即就医", "坚持戒烟，避免二手烟"] },
  "支气管哮喘": { title: "哮喘患者：吸入装置正确用法", intro: "吸入药物要真正吸到肺里才有效，掌握方法比用多少更重要。", steps: [
    { title: "准备与呼气", text: "打开装置，坐直或站立，先把气呼尽（不要对着吸嘴呼气）。", icon: "inhaler" },
    { title: "含住吸嘴深吸气", text: "嘴唇包紧吸嘴，按说明书节奏深而慢地吸气。", icon: "lungs" },
    { title: "屏气并漱口", text: "移开装置屏气约 10 秒，再缓慢呼气；用完清水漱口。", icon: "water" }],
    tips: ["随身携带急救用药", "记录发作诱因，避开过敏原", "症状频繁时及时复诊，用药调整听医生的"] },
  "社区获得性肺炎": { title: "肺炎康复：出院后这样做", intro: "肺炎出院后仍需一段时间恢复，注意休息、营养和复查。", steps: [
    { title: "规律作息", text: "保证睡眠，循序渐进增加活动量，避免劳累。", icon: "bed" },
    { title: "有效咳嗽排痰", text: "深吸气后屏气 2 秒，用力咳出痰液；多喝温水稀释痰液。", icon: "cough" },
    { title: "按时复查", text: "按医生要求复查血常规与胸部影像。", icon: "calendar" }],
    tips: ["再次发热、胸痛、气促加重要及时就诊", "老人可咨询医生接种肺炎球菌和流感疫苗"] }
};
const medEdu = {
  id: "med-edu", name: "健康宣教助手", sub: "科普宣传 · 患教无忧", roles: ["医生", "护士"], icon: "heart", layout: "edu",
  desc: "选病种、受众和形式，生成通俗易懂的宣教步骤卡、短文或问答，可保存为图片发给患者。",
  system: COMMON + "你是“健康宣教助手”。为患者或家属写通俗的健康宣教内容，少用术语，句子短，适合手机竖屏阅读。步骤卡 3 步左右，每步有标题和一句话说明。icon 从 nose、lips、wind、lungs、inhaler、water、bed、cough、calendar、pill、walk、apple、mask、smoke 中选。",
  schema: '{"title":"标题","intro":"一段导语","steps":[{"title":"步骤标题","text":"说明","icon":"图标名"}],"tips":["注意事项"],"qa":[{"q":"问题","a":"回答"}]}',
  required: ["title", "steps"],
  fallback(input, f) {
    const d = EDU[f.disease] || EDU["慢阻肺"];
    const out = JSON.parse(JSON.stringify(d));
    if (f.audience === "家属") out.intro = "家属协助：" + out.intro;
    if (f.disease && !EDU[f.disease]) out.title = f.disease + "：（示例模板，接入模型后按病种生成）";
    out.qa = [{ q: "需要练多久才有效果？", a: "坚持每天练习，一般 2–4 周会感觉气短有所改善。" }, { q: "什么情况要马上去医院？", a: "呼吸困难明显加重、嘴唇发紫、意识模糊时立即就医。" }];
    return out;
  }
};

/* ---------------- 出院随访助手（Y3） ---------------- */
const W = { common: ["静息时呼吸困难或明显气促", "口唇发紫、意识模糊或嗜睡", "高热不退（≥38.5℃ 超过 24 小时）"] };
const FU = {
  "慢阻肺急性加重": [
    { script: ["询问气短、咳嗽咳痰较出院时是否加重", "确认吸入装置使用方法，请患者口述步骤", "了解是否已戒烟、家庭氧疗执行情况"], questions: ["这几天走平路会不会喘？", "痰的颜色和量有没有变化？", "吸入药每天按时用了吗？"], warnings: ["痰量增多且变黄绿色", ...W.common] },
    { script: ["评估活动耐力，询问日常活动能否自理", "提醒按时复诊并复查肺功能", "强化缩唇呼吸、腹式呼吸训练"], questions: ["最近一个月有没有再去急诊？", "晚上能平躺睡觉吗？", "腿脚有没有浮肿？"], warnings: ["下肢水肿加重", ...W.common] },
    { script: ["回顾 3 个月内加重次数", "建议参加肺康复训练", "提醒秋冬季接种流感疫苗"], questions: ["这 3 个月一共住过几次院？", "体重有没有明显下降？"], warnings: ["频繁急性加重（3 个月内≥2 次）", ...W.common.slice(0, 2)] }],
  "社区获得性肺炎": [
    { script: ["询问体温、咳嗽与胸痛情况", "确认出院带药是否按时服用、是否已服完", "提醒多饮水、注意休息"], questions: ["出院后还发烧吗？最高多少度？", "咳嗽是在减轻吗？"], warnings: ["再次发热", "胸痛加重", ...W.common.slice(0, 2)] },
    { script: ["提醒复查胸部影像与血常规", "评估体力恢复情况"], questions: ["复查做了吗？结果怎么样？", "能恢复正常工作和活动了吗？"], warnings: ["持续咳嗽超过 3 周", "咯血"] },
    { script: ["确认影像吸收情况", "建议高龄或基础病患者咨询疫苗接种"], questions: ["最近有没有再感冒发烧？"], warnings: ["影像未吸收需进一步检查"] }],
  "支气管哮喘": [
    { script: ["询问夜间憋醒、喘息发作次数", "检查吸入装置使用方法", "确认是否随身带急救药"], questions: ["这周晚上被憋醒过吗？", "急救喷雾用了几次？"], warnings: ["急救药使用次数明显增加", "说话不能成句", ...W.common.slice(0, 2)] },
    { script: ["做哮喘控制评估（症状、活动受限、急救药使用）", "识别并回避诱因"], questions: ["运动时会喘吗？", "找到诱发的原因了吗？"], warnings: ["控制不佳需提前复诊"] },
    { script: ["评估是否达到良好控制", "复查肺功能，由医生决定是否调整方案"], questions: ["这 3 个月有没有急性发作？"], warnings: ["近期有急性发作"] }],
  "支气管扩张": [
    { script: ["询问痰量、痰色及有无咯血", "指导体位引流与有效咳嗽"], questions: ["每天大概咳多少痰？", "痰里有没有血丝？"], warnings: ["咯血（尤其鲜红色、量多）", "高热", ...W.common.slice(0, 1)] },
    { script: ["评估排痰训练坚持情况", "提醒复诊与痰培养复查"], questions: ["排痰训练每天做吗？"], warnings: ["痰量突然增多、发热"] },
    { script: ["回顾急性加重次数", "建议接种疫苗、加强营养"], questions: ["这 3 个月加重过几次？"], warnings: ["反复加重"] }],
  "肺结节术后": [
    { script: ["询问伤口愈合、疼痛情况", "指导深呼吸、咳嗽与上肢活动"], questions: ["伤口有没有红肿渗液？", "疼痛影响睡眠吗？"], warnings: ["伤口红肿渗液或发热", "突发胸痛、呼吸困难", "咯血"] },
    { script: ["确认病理结果已知晓并按计划复诊", "评估活动耐力恢复"], questions: ["病理结果医生和您讲过了吗？", "爬一层楼会喘吗？"], warnings: ["持续气短"] },
    { script: ["提醒按医嘱复查胸部 CT", "强调戒烟"], questions: ["复查时间约好了吗？"], warnings: ["新发咳嗽、声音嘶哑"] }],
  "间质性肺病": [
    { script: ["询问活动后气短、干咳变化", "确认家庭氧疗执行与指脉氧数值", "了解药物不良反应"], questions: ["静坐时指脉氧多少？", "吃药后有没有胃口差、皮疹？"], warnings: ["指脉氧较平时明显下降", ...W.common.slice(0, 2)] },
    { script: ["评估 6 分钟步行等活动耐力", "提醒复查肺功能与相关化验"], questions: ["日常活动比上月更喘吗？"], warnings: ["气短进行性加重"] },
    { script: ["复查胸部 HRCT 与肺功能（遵医嘱）", "评估是否需要肺康复"], questions: ["近 3 个月有无急性加重住院？"], warnings: ["急性加重"] }],
  "其他": [
    { script: ["询问主要症状变化", "确认出院带药服用情况"], questions: ["感觉比出院时好些了吗？"], warnings: W.common },
    { script: ["提醒复诊与复查"], questions: ["复诊做了吗？"], warnings: ["症状反复或加重"] },
    { script: ["评估整体恢复情况"], questions: ["还有哪些不舒服？"], warnings: ["新出现的症状"] }]
};
const DAYS = [{ day: 7, focus: "症状与用药" }, { day: 30, focus: "复诊与康复" }, { day: 90, focus: "长期管理" }];
const medFollowup = {
  id: "med-followup", name: "出院随访助手", sub: "精准随访 · 连续关怀", roles: ["护士"], icon: "calendar", layout: "followup", featured: true,
  desc: "只选诊断、用药、氧疗等结构化选项，不填身份信息，生成第 7 / 30 / 90 天随访方案和记录表。",
  system: COMMON + "你是“出院随访助手”。根据出院诊断、年龄段、吸入药物、家庭氧疗、合并症，制定出院后第 7、30、90 天三个节点的电话随访方案。每节点包含随访话术要点、必问问题、预警信号（出现即建议就医）。",
  schema: '{"title":"方案标题","nodes":[{"day":7,"focus":"本节点重点","script":["随访话术要点"],"questions":["必问问题"],"warnings":["预警信号"]}],"notes":["整体注意事项"]}',
  required: ["nodes"],
  post(o) { if (Array.isArray(o.nodes)) o.nodes = o.nodes.slice(0, 3); return o; },
  fallback(input, f) {
    const dx = FU[f.diagnosis] ? f.diagnosis : "其他";
    const nodes = FU[dx].map((n, i) => Object.assign({}, DAYS[i], JSON.parse(JSON.stringify(n))));
    const inh = Array.isArray(f.inhalers) ? f.inhalers.filter(x => x && x !== "无") : [];
    if (inh.length) nodes[0].script.push("核对吸入药物：" + inh.join("、") + "，请患者演示使用方法");
    if (f.oxygen === "是") { nodes[0].questions.push("每天吸氧多少小时？流量多少？"); nodes[1].script.push("检查制氧机与湿化瓶清洁情况"); }
    const co = Array.isArray(f.comorbid) ? f.comorbid.filter(x => x && x !== "无") : [];
    const notes = ["随访时先核对身份再沟通（核对在院内系统完成，不在本工具内填写）", "出现预警信号时建议立即到急诊就诊"];
    if (co.length) notes.push("合并 " + co.join("、") + "，随访时一并询问相关症状与用药");
    if (/老年|≥|80|65/.test(String(f.age || ""))) notes.push("高龄患者建议与家属同时沟通");
    return { title: `${dx === "其他" ? "出院" : dx}随访方案（第 7 / 30 / 90 天）`, nodes, notes };
  }
};

/* ---------------- 文献与科研助手 ---------------- */
const medResearch = {
  id: "med-research", name: "文献与科研助手", sub: "智能检索 · 快速研读", roles: ["科研骨干"], icon: "book", layout: "sections",
  desc: "粘贴论文摘要或题目，得到结构化摘要、研究设计要点和值得追问的问题。",
  system: COMMON + "你是“文献与科研助手”。阅读用户粘贴的论文题目或摘要，输出：结构化摘要（研究目的、研究对象、方法、主要结果、结论）、研究设计要点（设计类型、样本量、主要终点、偏倚风险）、可追问的问题（3–5 个，用于组会讨论或进一步检索）。不编造原文没有的数据，不确定的写“原文未提及”。",
  schema: '{"title":"一句话概括","sections":[{"h":"结构化摘要","items":["研究目的：..."]},{"h":"研究设计要点","items":["..."]},{"h":"可追问的问题","items":["..."]}]}',
  required: ["sections"],
  fallback(input) {
    const ss = sentences(input), get = (re, d) => (pick(ss, re, 1)[0] || d);
    return { title: (ss[0] || "未提供题目").slice(0, 60), sections: [
      { h: "结构化摘要", items: ["研究目的：" + get(/目的|旨在|aim|objective/i, "原文未提及"), "方法：" + get(/方法|纳入|随机|回顾|前瞻|method/i, "原文未提及"), "主要结果：" + get(/结果|显示|降低|升高|显著|result/i, "原文未提及"), "结论：" + get(/结论|提示|表明|conclusion/i, "原文未提及")] },
      { h: "研究设计要点", items: ["设计类型：" + (/随机/.test(input) ? "随机对照试验" : /队列|cohort/i.test(input) ? "队列研究" : /回顾/.test(input) ? "回顾性研究" : /meta|荟萃/i.test(input) ? "系统评价 / Meta 分析" : "原文未明确"), "样本量：" + ((input.match(/(\d{2,6})\s*(例|名|patients)/) || [])[0] || "原文未提及"), "关注主要终点是否预先注册、随访时间是否足够", "留意失访率与混杂因素控制"] },
      { h: "可追问的问题", items: ["结论能否外推到本科室的患者人群？", "对照组的设置是否合理？", "有没有同主题的更高等级证据？", "结果的临床意义（不仅是统计学意义）有多大？"] }] };
  }
};

/* ---------------- 课题申报助手 ---------------- */
const medGrant = {
  id: "med-grant", name: "课题申报助手", sub: "选题指导 · 高效申报", roles: ["科研骨干"], icon: "grad", layout: "sections",
  desc: "输入研究方向、已有基础和申报类型，生成选题建议、申报书提纲和创新点表述。",
  system: COMMON + "你是“课题申报助手”，熟悉国自然、省自然、卫健委及院内课题的申报要求。根据研究方向、已有基础、申报类型，输出：选题建议（3 个，含题目和一句话理由）、申报书提纲（按常见申报书结构）、创新点表述（2–3 条）。不编造已发表文献。",
  schema: '{"title":"一句话建议","sections":[{"h":"选题建议","items":["题目——理由"]},{"h":"申报书提纲","items":["一、立项依据"]},{"h":"创新点表述","items":["..."]}]}',
  required: ["sections"],
  fallback(input, f) {
    const dir = S(f.direction) || S(input).slice(0, 30) || "慢阻肺";
    const type = S(f.type) || "院内课题";
    return { title: `${type} · 方向：${dir}`, sections: [
      { h: "选题建议", items: [`基于真实世界数据的${dir}患者急性加重危险因素分析——数据易得，适合起步`, `${dir}患者出院后结构化随访干预的效果评价——贴近护理与临床实践`, `${dir}相关生物标志物与预后的关联研究——有一定基础时可冲击更高级别项目`] },
      { h: "申报书提纲", items: ["一、立项依据（研究意义、国内外现状、参考文献）", "二、研究目标与研究内容", "三、研究方案（设计类型、对象与样本量、技术路线、统计方法）", "四、可行性分析（团队、前期基础、平台条件）", "五、创新点", "六、年度计划与预期成果", "七、经费预算"] },
      { h: "创新点表述", items: [`首次在本地区${dir}人群中开展……（接入模型后结合你的基础生成）`, "将结构化随访与信息化工具结合，形成可推广的管理模式", "已有基础：" + (S(f.base) || "（请补充团队前期工作）")] }] };
  }
};

module.exports = [medRedact, medHandover, medEdu, medFollowup, medResearch, medGrant, ...require("./doctor")];
module.exports.FOLLOWUP_DX = Object.keys(FU);
module.exports.EDU_DISEASES = Object.keys(EDU);
