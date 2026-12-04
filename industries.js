/* 行业智能体超市 · 医疗（呼吸科）、海关、工匠三个行业的智能体提示词
 * 与 agents.js 一样：前端只提交结构化字段，提示词在服务器端拼装。
 * 所有行业的演示都只接受虚构或公开内容；正式版须在本单位内网私有化部署。
 */
"use strict";

const s = (v, n) => String(v == null ? "" : v).slice(0, n).trim();
const need = (v, msg) => { if (!v) throw new Error(msg); return v; };
const fieldsText = (i, keys) => keys.map(([k, label, n]) => { const v = s(i[k], n || 200); return v ? `${label}：${v}` : ""; }).filter(Boolean).join("\n");

const MED = "你服务于一家市级三甲医院的呼吸与危重症医学科。材料中方括号里的内容（如[姓名1]、[住院号1]）是占位符，请原样保留，不要猜测真实信息。你只做辅助，不下诊断结论，不替代医生判断；涉及用药剂量、治疗方案调整时写“请主管医生确认”。不编造指南条文、文献、数据；不确定就说明不确定。用简体中文。";
const CUS = "你服务于海关工作人员的学习与写作。只依据用户提供的公开材料和通用知识作答，不推测任何海关内部业务、布控、风险、查验、案件信息；如果用户材料涉及这些内容，只回答“该内容不适合用外网AI处理，请在内网按规定办理”。不编造法规条文和数字；引用条文必须来自用户提供的文本。用简体中文。";
const CRAFT = "你是装备制造企业一线工匠的助手，面向钛材锻造、焊接、数控机床装调与运维等岗位。只给排查思路和检查清单，所有判断都要标注“需现场师傅或技术员确认”；不编造工艺参数和标准编号，不确定的参数写【待确认】。涉及军品、涉密型号的内容一律拒绝处理。用简体中文，条理清楚，适合车间阅读。";

const IND_AGENTS = {
  /* ---------------- 医疗（呼吸科） ---------------- */
  "med-mask": {
    build(i) {
      const text = need(s(i.text, 8000), "请先完成本机脱敏");
      return { system: MED, maxTokens: 900,
        messages: [{ role: "user", content: `下面是已脱敏的病例材料。请按要求处理：${s(i.task, 300) || "用3—5条要点概括病情，并列出护理和随访需要关注的事项"}。\n\n材料：\n${text}` }] };
    }
  },
  "med-handover": {
    build(i) {
      const text = need(s(i.text, 8000), "请粘贴交班录音转写或要点");
      return { system: MED, maxTokens: 1400,
        messages: [{ role: "user", content: `请把下面的交班内容整理成规范的科室交班记录：\n1. 按“危重/重点患者、新入院、手术或操作后、出院”分组，每位患者一行（床号/占位符、主要问题、观察要点）；\n2. 单列“待办事项”表格：事项、责任人、时限；\n3. 最后列出原文中信息不完整、需要当面核对的地方。\n${fieldsText(i, [["shift", "班次"]])}\n\n交班内容：\n${text}` }] };
    }
  },
  "med-edu": {
    build(i) {
      const disease = need(s(i.disease, 40), "请选择病种");
      return { system: MED + "宣教内容面向患者和家属，语言通俗，避免专业缩写，句子短。", maxTokens: 1500,
        messages: [{ role: "user", content: `请生成一份${s(i.form, 30) || "宣教单"}。\n${fieldsText(i, [["disease", "病种"], ["audience", "对象"], ["form", "形式"], ["focus", "重点内容", 300]])}\n要求：\n- 宣教单：标题、为什么要做、怎么做（分步骤）、什么情况要马上就医、复诊提醒，共不超过600字；\n- 口头话术：护士床旁3分钟能讲完的口语稿，带两处提问确认患者听懂；\n- 30秒短视频脚本：4个镜头，每个镜头给出画面描述（可用于AI生图）、字幕、配音文案。\n最后一行写“本内容由AI辅助生成，已由责任护士核对后发放”。` }] };
    }
  },
  "med-follow": {
    build(i) {
      return { system: MED, maxTokens: 1600,
        messages: [{ role: "user", content: `请为一位出院患者制定随访计划（不含任何身份信息）。\n${fieldsText(i, [["age", "年龄"], ["dx", "出院诊断"], ["inhaler", "吸入药物"], ["oxygen", "家庭氧疗"], ["comorb", "合并症"], ["note", "其他情况", 400]])}\n请输出：\n1. 第7天、第30天、第90天三次随访，每次包括：电话话术（开场—询问—宣教—预约）、必问问题清单、需立即就医的预警信号；\n2. 一张随访记录表模板（表头：日期、方式、症状变化、用药依从、吸入方法、氧疗时长、预警信号、处理、随访人）；\n3. 需要主管医生确认的事项。` }] };
    }
  },
  "med-research": {
    build(i) {
      const q = need(s(i.question, 1500), "请描述研究问题或粘贴摘要");
      return { system: MED + "你是临床科研方法学助手。不得编造参考文献、作者、期刊、样本量和结果数据；需要引用时只给检索建议。", maxTokens: 1800,
        messages: [{ role: "user", content: `研究问题或材料：\n${q}\n\n${fieldsText(i, [["type", "需要的帮助"]])}\n请按需要输出：\n- 文献检索：PICO拆解、中英文关键词、PubMed检索式、纳入排除标准；\n- 研究设计：可行的研究类型、样本来源、主要结局指标、伦理要点；\n- 统计思路：变量类型、推荐的统计方法及理由、样本量估算需要的参数（用【待补充】占位）；\n- 英文润色：给出润色稿，并列出主要修改点。\n最后提醒：投稿前按期刊要求声明AI使用情况。` }] };
    }
  },
  "med-grant": {
    build(i) {
      const dir = need(s(i.direction, 300), "请填写申报方向");
      return { system: MED + "你是科研课题申报顾问。不编造前期成果、数据和参考文献，凡需申报人补充的地方用【待补充：××】占位。", maxTokens: 2200,
        messages: [{ role: "user", content: `${fieldsText(i, [["level", "申报级别"], ["direction", "研究方向", 300], ["base", "科室已有基础", 600]])}\n请输出：\n1. 三个备选选题：题目、创新点、可行性、风险，各不超过120字；\n2. 推荐其中一个，展开成申报书提纲：立项依据、研究目标、研究内容、技术路线（文字描述）、预期成果、进度安排、经费概算科目；\n3. 评审专家可能追问的5个问题及回答思路。` }] };
    }
  },

  /* ---------------- 海关 ---------------- */
  "cus-law": {
    build(i) {
      const law = need(s(i.law, 12000), "请粘贴公开的法规或政策原文");
      const mode = s(i.mode, 20) || "问答";
      const q = s(i.question, 500);
      if (mode === "问答" && !q) throw new Error("请输入问题");
      return { system: CUS + "回答只能依据下面的原文；原文没有就回答“原文未涉及”。每个回答后另起一行写“出处：第X条”。", maxTokens: 1600,
        messages: [{ role: "user", content: `公开原文：\n${law}\n\n${mode === "问答" ? `问题：${q}` : "请根据原文出10道自测题（单选6道、判断4道），每题给出答案和出处条款。"}` }] };
    }
  },
  "cus-doc": {
    build(i) {
      const text = need(s(i.text, 8000), "请粘贴非涉密文稿");
      return { system: CUS + "你熟悉《党政机关公文格式》国家标准的通用要求。", maxTokens: 1800,
        messages: [{ role: "user", content: `文种：${s(i.kind, 20) || "通知"}\n请校对下面的非涉密文稿：\n1. 列出问题清单（表格：位置、问题类型〔格式/文字/表述/逻辑〕、原文、建议）；\n2. 给出修改后的全文；\n3. 列出需要起草人自己核实的事实和数字。\n\n文稿：\n${text}` }] };
    }
  },
  "cus-policy": {
    build(i) {
      const text = need(s(i.text, 10000), "请粘贴公开政策原文");
      return { system: CUS + "面向外贸企业，语言通俗，不夸大政策效果，不承诺办理结果。", maxTokens: 1800,
        messages: [{ role: "user", content: `${fieldsText(i, [["audience", "宣讲对象"], ["form", "输出形式"]])}\n请把下面的公开政策改写为${s(i.form, 20) || "企业问答"}：\n- 企业问答：8个企业最可能问的问题，每个回答不超过100字，注明对应原文条款；\n- 一图读懂：标题、4—6个要点、适用对象、办理渠道（原文没写的写【待补充】）；\n- 30秒短视频脚本：4个镜头，画面描述（可用于AI生图）、字幕、配音文案。\n\n政策原文：\n${text}` }] };
    }
  },
  "cus-minutes": {
    build(i) {
      const text = need(s(i.text, 8000), "请粘贴学习会转写文字");
      return { system: CUS, maxTokens: 1400,
        messages: [{ role: "user", content: `请把下面的非涉密学习会/培训转写整理成${s(i.kind, 20) || "学习纪要"}：主题、主要内容（分条）、学习体会要点、待办事项表（事项、责任人、时限）。原文没有的信息不要补。\n会议名称：${s(i.title, 60)}\n\n转写：\n${text}` }] };
    }
  },
  "cus-research": {
    build(i) {
      const topic = need(s(i.topic, 200), "请填写调研题目");
      return { system: CUS + "只使用公开政策和公开统计口径，不涉及任何内部数据。", maxTokens: 2000,
        messages: [{ role: "user", content: `${fieldsText(i, [["topic", "题目"], ["kind", "文章类型"], ["material", "已有公开材料", 3000]])}\n请输出：\n1. 写作提纲（三级标题），每节写清要回答的问题；\n2. 每节需要的公开数据或政策依据及可能的公开来源类型；\n3. 需要本人实地调研补充的问题清单（不少于8条）；\n4. 一段300字左右的开篇示范。` }] };
    }
  },

  /* ---------------- 工匠 ---------------- */
  "craft-forge": {
    build(i) {
      const sym = need(s(i.symptom, 1500), "请描述缺陷现象");
      return { system: CRAFT, maxTokens: 1600,
        messages: [{ role: "user", content: `${fieldsText(i, [["grade", "材料牌号"], ["part", "锻件类型"], ["process", "工序与参数", 600], ["symptom", "缺陷现象", 1500]])}\n请输出：\n1. 可能原因，按可能性从高到低排序，每条写判断依据；\n2. 现场排查顺序（先查什么、看什么、量什么）；\n3. 临时处置和预防措施；\n4. 必须请师傅或技术员现场确认的点。` }] };
    }
  },
  "craft-weld": {
    build(i) {
      return { system: CRAFT, maxTokens: 1500,
        messages: [{ role: "user", content: `${fieldsText(i, [["grade", "母材牌号"], ["method", "焊接方法"], ["color", "焊缝颜色"], ["gas", "保护气情况", 300], ["note", "其他现象", 600]])}\n请输出：\n1. 按焊缝颜色给出的质量判定思路（标注“以本企业工艺文件为准”）；\n2. 氩气保护检查清单（焊前、焊中、焊后）；\n3. 返修或报废前需要谁确认；\n4. 给新焊工的3条要点提醒。` }] };
    }
  },
  "craft-machine": {
    build(i) {
      const sym = need(s(i.symptom, 1500), "请描述报警号或故障现象");
      return { system: CRAFT, maxTokens: 1500,
        messages: [{ role: "user", content: `${fieldsText(i, [["machine", "设备类型"], ["system", "数控系统"], ["alarm", "报警号"], ["symptom", "故障现象", 1500]])}\n请输出：\n1. 可能原因清单（机械、电气、液压、参数、程序分类）；\n2. 由易到难的排查顺序，每步写清安全注意事项（断电、挂牌等）；\n3. 需要维修工程师或厂家确认的情况；\n4. 一份交接班时可直接填写的故障记录模板。` }] };
    }
  },
  "craft-shift": {
    build(i) {
      const text = need(s(i.text, 8000), "请粘贴交接班内容");
      return { system: CRAFT, maxTokens: 1300,
        messages: [{ role: "user", content: `请把下面的班组交接班内容整理成规范记录：生产完成情况、设备状态、质量问题、安全事项、待办表（事项、责任人、时限）、需要班长确认的事项。原文没有的信息不要补。\n班组：${s(i.team, 40)}\n\n内容：\n${text}` }] };
    }
  },
  "craft-skill": {
    build(i) {
      const talk = need(s(i.text, 8000), "请粘贴师傅口述的转写文字");
      return { system: CRAFT + "你还擅长把老师傅的经验整理成AI能执行的Skill说明书（SKILL.md）。", maxTokens: 2200,
        messages: [{ role: "user", content: `技能名称：${s(i.name, 40) || "【待命名】"}\n请把下面老师傅的口述经验整理成一份 SKILL.md 草稿，格式：\n---\nname: （英文短横线命名）\ndescription: （一句话说明什么时候用）\n---\n# 适用场景\n# 判断步骤（编号，每步写“看什么、怎么判断、下一步”）\n# 常见误区\n# 必须请人确认的情况\n# 术语表\n最后另起一行列出“口述中含糊、需要再问师傅的地方”。\n\n口述：\n${talk}` }] };
    }
  }
};

module.exports = { IND_AGENTS };
