/* 医生个人智能体（工作台 #/wb/me 调用，不上智能体货架）：
   med-doctor 辅助诊断（带医生记忆）；med-remind 外呼话术 + 公众号模板消息。
   输入只有虚构编号和临床数值，记忆条目在浏览器端脱敏后随请求发送。 */
"use strict";

const COMMON = "你服务于三甲医院呼吸与危重症医学科的医生，是这位医生的个人智能体。用简体中文、临床常用表述，每条不超过 60 字。参考 GOLD 2025 与 GINA 2024。不给出具体药物剂量；诊断与医嘱由医生决定，你只提供参考。";
const S = s => String(s == null ? "" : s).trim();
const memText = m => (Array.isArray(m) ? m : []).map(x => S(x && x.text || x)).filter(Boolean).slice(0, 30);

function memoryContext(input, f) {
  const m = memText(f.memory);
  return m.length ? "【医生的个人记忆（长期偏好与既往判断，优先遵循）】\n" + m.map((x, i) => `${i + 1}. ${x}`).join("\n") : "";
}

/* ---------- 辅助诊断 ---------- */
const medDoctor = {
  id: "med-doctor", name: "医生个人智能体 · 辅助诊断", sub: "带记忆 · 医生核对", roles: ["医生"], icon: "spark", layout: "generic", shelf: false, order: 90,
  desc: "读取专病档案（编号、肺功能、症状评分、急性加重、随访情况）和医生的个人记忆，给出评估结论、依据、鉴别、建议检查与管理方向。",
  system: COMMON + "你是“辅助诊断”模块。根据患者的结构化档案给出：一句话评估（含 GOLD 分级与 ABE 分组或哮喘控制水平）、判断依据、需要排除或鉴别的情况、建议补充的检查、治疗与管理方向（只写药物类别与非药物措施）、随访安排建议、风险等级（低/中/高）。如果从这次分析中得到值得长期记住的信息（例如该患者的特殊情况），放进 remember，最多 2 条；没有就给空数组。",
  schema: '{"impression":"一句话评估","risk":"低|中|高","basis":["依据"],"differential":["需鉴别或排除"],"tests":["建议检查"],"plan":["管理方向"],"followup":"随访安排","remember":["建议记住的新信息"]}',
  required: ["impression", "basis", "plan"],
  maxTokens: 1400,
  context: memoryContext,
  fallback(input, f) {
    const p = f.patient || {}, mem = memText(f.memory);
    const copd = p.dx === "慢阻肺";
    const basis = [], diff = [], tests = [], plan = [];
    let impression, risk = "中";
    if (copd) {
      const grade = p.gold ? "GOLD " + p.gold : "肺功能分级待定", grp = p.group ? p.group + " 组" : "分组待评";
      impression = `慢阻肺 ${grade}、${grp}${p.overdue ? "，随访已逾期" : ""}`;
      if (p.fev1pct != null) basis.push(`FEV1 占预计值 ${p.fev1pct}%，FEV1/FVC ${p.ratio}`);
      if (p.cat != null) basis.push(`CAT ${p.cat} 分、mMRC ${p.mmrc} 级${p.cat >= 10 || p.mmrc >= 2 ? "，症状负担较重" : ""}`);
      if (p.exac) basis.push(`近 1 年中度急性加重 ${p.exac} 次${p.hosp ? "，住院 " + p.hosp + " 次" : ""}`);
      if (p.trend) basis.push(p.trend);
      diff.push("合并支气管扩张或哮喘—慢阻肺重叠，需结合影像与嗜酸细胞");
      if (p.age >= 60) diff.push("心功能不全导致的活动后气促，必要时查 BNP 与心超");
      tests.push("血常规嗜酸性粒细胞计数，指导吸入激素选择");
      if (!p.spiroOk) tests.push("12 个月内无肺功能，尽快复查支气管舒张试验");
      if (p.group === "E" || (p.cat >= 20)) tests.push("胸部 CT 评估肺气肿与支扩");
      plan.push(p.group === "E" ? "长效双支扩为基础，嗜酸细胞≥300 考虑三联" : p.group === "B" ? "长效双支扩（LAMA+LABA）为首选" : "按需或单一长效支扩");
      plan.push("纳入肺康复，评估 6 分钟步行与呼吸训练");
      if (p.smoke === "现吸") plan.push("转戒烟门诊，FTND 评估后制定戒烟方案");
      plan.push("接种流感、肺炎球菌疫苗，复核吸入装置用法");
      risk = p.group === "E" || (p.fev1pct != null && p.fev1pct < 50) ? "高" : p.group === "B" ? "中" : "低";
    } else {
      impression = `支气管哮喘${p.level ? "，" + p.level : "，控制水平待评"}${p.overdue ? "，随访已逾期" : ""}`;
      if (p.act != null) basis.push(`ACT ${p.act} 分（≥20 良好控制，16–19 部分控制，≤15 未控制）`);
      if (p.fev1pct != null) basis.push(`FEV1 占预计值 ${p.fev1pct}%，FEV1/FVC ${p.ratio}`);
      if (p.trend) basis.push(p.trend);
      diff.push("声带功能障碍、上气道咳嗽综合征");
      diff.push("合并过敏性鼻炎或胃食管反流需同步评估");
      tests.push("呼出气一氧化氮（FeNO）与血嗜酸细胞");
      if (!p.spiroOk) tests.push("复查肺功能与支气管舒张试验");
      plan.push(p.level === "未控制" ? "按 GINA 升级：首选 ICS-福莫特罗维持缓解方案" : "维持当前方案，评估能否降级");
      plan.push("核对吸入技术与依从性，排查诱因");
      plan.push("书面哮喘行动计划，交代急性发作处理");
      risk = p.level === "未控制" ? "高" : p.level === "部分控制" ? "中" : "低";
    }
    if (p.overdue) plan.push("先完成本次逾期随访，再按分组重排计划");
    const fu = copd ? (p.group === "E" ? "每月随访，急性加重出院后第 7 天必访" : p.group === "B" ? "每 3 个月随访" : "每 6 个月随访")
      : (p.level === "未控制" ? "2–4 周复诊评估升级效果" : p.level === "部分控制" ? "每 3 个月随访" : "每 6 个月随访");
    const hit = mem.filter(m => (p.id && m.includes(p.id)) || /逾期|电话|随访|E 组|急性加重/.test(m)).slice(0, 2);
    if (hit.length) basis.push("参考您的记忆：" + hit.join("；"));
    const remember = [];
    if (p.id && risk === "高") remember.push(`${p.id} 为高风险，下次随访重点看急性加重与吸入依从性`);
    return { impression, risk, basis: basis.slice(0, 5), differential: diff.slice(0, 3), tests: tests.slice(0, 3), plan: plan.slice(0, 5), followup: fu, remember };
  }
};

/* ---------- 外呼与公众号提醒 ---------- */
const medRemind = {
  id: "med-remind", name: "医生个人智能体 · 随访提醒", sub: "AI 外呼 · 公众号推送", roles: ["医生", "护士"], icon: "phone", layout: "generic", shelf: false, order: 91,
  desc: "为到期或逾期随访的患者生成 AI 外呼话术和公众号模板消息，内容按医生记忆里的偏好调整。",
  system: COMMON + "你是“随访提醒”模块。为一位到期或逾期随访的患者生成：1）AI 外呼电话话术（开场白、3–4 个要问的要点、结束语，口语化、对老年人友好、每句短）；2）医院公众号模板消息（标题、首行、就诊科室、提醒事项、时间建议、备注）。不出现患者姓名，用“您”称呼。遵循医生记忆中的偏好（例如外呼时段、家属代接）。",
  schema: '{"call":{"opening":"开场白","points":["要问的要点"],"closing":"结束语","time":"建议外呼时段"},"wechat":{"title":"模板消息标题","first":"首行","dept":"就诊科室","item":"提醒事项","when":"时间建议","remark":"备注"},"remember":[]}',
  required: ["call", "wechat"],
  maxTokens: 1000,
  context: memoryContext,
  fallback(input, f) {
    const p = f.patient || {}, mem = memText(f.memory);
    const copd = p.dx === "慢阻肺";
    const timePref = (mem.find(m => /点|时段|下午|上午/.test(m) && /电话|外呼/.test(m)) || "").match(/(上午|下午|晚上)?\s*\d+\s*[–-]\s*\d+\s*点/);
    const family = mem.some(m => (p.id && m.includes(p.id)) && /家属|子女|女儿|儿子/.test(m));
    const late = p.overdue ? `您的复查已经超过约定时间 ${p.overdueDays || ""} 天了` : "您的复查时间快到了";
    return {
      call: {
        opening: `您好，这里是呼吸与危重症医学科随访中心。${family ? "麻烦您转告家里的老人，" : ""}${late}，耽误您两分钟问几句情况。`,
        points: copd ? ["最近走路、上楼会不会比以前更喘？", "这段时间有没有咳嗽咳痰加重、去过急诊或住院？", "吸入药每天都按时用吗？用完有没有漱口？", "方便的话，这周来门诊复查一次肺功能"] : ["最近晚上会不会憋醒，或者白天要用急救喷雾？", "控制药每天都按时用吗？", "有没有碰到诱发的东西，比如感冒、花粉、油烟？", "方便的话，这两周来门诊评估一下"],
        closing: "我们会把复诊时间通过医院公众号发给您，有不舒服随时来医院。祝您身体健康，再见。",
        time: timePref ? timePref[0] : "工作日下午 3–5 点"
      },
      wechat: {
        title: p.overdue ? "随访逾期提醒" : "复诊随访提醒",
        first: p.overdue ? "您好，您的慢病随访已逾期，请尽快安排复诊。" : "您好，您的慢病随访即将到期。",
        dept: "呼吸与危重症医学科 · 慢病门诊",
        item: copd ? "慢阻肺复诊：症状评估 + 肺功能复查" : "哮喘复诊：控制评估（ACT）+ 用药核对",
        when: p.overdue ? "本周内" : (p.next ? p.next + " 前后" : "两周内"),
        remark: "请携带正在使用的吸入装置。如出现气促明显加重、口唇发紫，请立即就医。"
      },
      remember: []
    };
  }
};

module.exports = [medDoctor, medRemind];
