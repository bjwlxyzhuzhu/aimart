/* core v1.0.0 · 本地脱敏引擎（浏览器与 Node 共用，三平台一致）
 * 对照表只放在内存里：不写 localStorage、不上传。 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Redact = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SURNAMES = "王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤常温康施文牛樊葛邢安齐易乔伍庞颜倪庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳管柴蒙鲍华喻祁蒲房滕屈饶解牟艾尤阳时穆农司卓古吉缪简车项连芦麦褚娄窦戚岑景党宫费卜冷晏席卫米柏宗瞿桂全佟应臧闵苟邬边卞姬师和仇栾隋商刁沙荣巫寇桑郎甄丛仲虞敖巩明佘池查麻苑迟邝";
  // 名字末尾不应吞进来的字
  const STOP = "男女因于在是的年岁今昨入出住来去说等，,。；;、 ：:（(）)和与及同也都就将把被向从对为";
  const LABELS = { name: "姓名", phone: "电话", tel: "电话", id: "身份证", addr: "地址", mrn: "住院号", email: "邮箱", plate: "车牌", org: "企业", card: "医保卡", customer: "客户", order: "单号", drawing: "图号", device: "设备", info: "信息" };
  const PH = { name: "姓名", phone: "电话", tel: "电话", id: "身份证", addr: "地址", mrn: "住院号", email: "邮箱", plate: "车牌", org: "企业", card: "医保卡", customer: "客户", order: "单号", drawing: "图号", device: "设备", info: "信息" };

  const RX = {
    id: /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![0-9A-Za-z])/g,
    card: /(?<=医保卡号?[:：\s]*)[A-Za-z0-9]{8,20}/g,
    phone: /(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d[-\s]?\d{4}[-\s]?\d{4}(?!\d)/g,
    tel: /(?<!\d)0\d{2,3}-\d{7,8}(?:-\d{1,4})?(?!\d)/g,
    email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    plate: /[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-HJ-NP-Z][·\s]?[A-HJ-NP-Z0-9]{4,5}[A-HJ-NP-Z0-9挂学警港澳]/g,
    mrn: /(?<=(?:住院号|病案号|门诊号|床号ID|ID号)[:：\s]*)[A-Za-z0-9-]{4,16}/g,
    org: /[一-龥A-Za-z0-9（）()]{2,18}?(?:股份有限公司|有限责任公司|有限公司|集团公司|集团|研究所|贸易商行)/g,
    addr: /[一-龥]{2,10}(?:省|市|区|县|自治州)[一-龥\d]{0,16}?(?:路|街|大道|巷|胡同|弄|村|镇|小区)[一-龥\d]{0,10}?\d+号(?:院|楼)?(?:\d+(?:号楼|栋|单元|室|层)?)*/g
  };
  const ADDR_PREFIX = /^(?:.*?(?:住址|地址|家住|住在|现住|位于|居住于|居住在|来自))/;
  const ORG_PREFIX = /^(?:.*?(?:处理|联系|委托|来自|代理|为|与|和|向|给|是|在))(?=[一-龥A-Za-z0-9]{2,})/;
  const NAME_TRIG = /(?:患者|病人|患儿|病友|联系人|家属|姓名|丈夫|妻子|儿子|女儿|母亲|父亲|老人|报告人|当事人|经办人|负责人|申请人|关员|师傅|工人|操作工)[:：\s]*/g;
  const NAME_SUFFIX = new RegExp("[" + SURNAMES + "][\\u4e00-\\u9fa5]?(?:先生|女士|老师|大夫|医生|护士|主任|阿姨|大爷|师傅|工)", "g");

  function collect(text) {
    const out = [];
    const push = (type, start, value) => { if (value && value.trim()) out.push({ type, start, end: start + value.length, value }); };
    for (const t of ["id", "card", "phone", "tel", "email", "plate", "mrn"]) {
      RX[t].lastIndex = 0; let m;
      while ((m = RX[t].exec(text))) push(t, m.index, m[0]);
    }
    RX.addr.lastIndex = 0; let m;
    while ((m = RX.addr.exec(text))) {
      let v = m[0], s = m.index; const p = v.match(ADDR_PREFIX);
      if (p) { s += p[0].length; v = v.slice(p[0].length); }
      if (/(?:省|市|区|县|州)/.test(v)) push("addr", s, v);
    }
    RX.org.lastIndex = 0;
    while ((m = RX.org.exec(text))) {
      let v = m[0], s = m.index; const p = v.match(ORG_PREFIX);
      if (p && p[0].length < v.length - 3) { s += p[0].length; v = v.slice(p[0].length); }
      if (v.length >= 4) push("org", s, v);
    }
    NAME_TRIG.lastIndex = 0;
    while ((m = NAME_TRIG.exec(text))) {
      const s = m.index + m[0].length, ch = text[s];
      if (!ch || SURNAMES.indexOf(ch) < 0) continue;
      let v = text.slice(s, s + 3);
      v = v.replace(/[^一-龥].*$/, "");
      while (v.length > 2 && STOP.indexOf(v[v.length - 1]) >= 0) v = v.slice(0, -1);
      if (v.length === 3 && STOP.indexOf(v[2]) >= 0) v = v.slice(0, 2);
      if (v.length >= 2 && STOP.indexOf(v[1]) < 0) push("name", s, v);
    }
    NAME_SUFFIX.lastIndex = 0;
    while ((m = NAME_SUFFIX.exec(text))) {
      const prev = text[m.index - 1];
      if (prev && /[一-龥]/.test(prev) && !/[和与跟找问给叫让请是的、，]/.test(prev)) continue;
      push("name", m.index, m[0]);
    }
    // 去重叠：先出现、更长、优先级高的留下
    const prio = { id: 9, card: 9, phone: 8, tel: 8, email: 8, mrn: 7, plate: 7, addr: 6, org: 5, name: 4 };
    out.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start) || prio[b.type] - prio[a.type]);
    const keep = [];
    for (const h of out) {
      const last = keep[keep.length - 1];
      if (last && h.start < last.end) {
        if (prio[h.type] > prio[last.type] && h.end - h.start >= last.end - last.start) keep[keep.length - 1] = h;
        continue;
      }
      keep.push(h);
    }
    return keep;
  }

  function createSession() { return { byOrig: new Map(), byPh: new Map(), count: {}, items: [] }; }

  function placeholderFor(session, type, value) {
    const key = type + "\u0000" + value;
    if (session.byOrig.has(key)) return session.byOrig.get(key);
    const label = PH[type] || "信息";
    session.count[label] = (session.count[label] || 0) + 1;
    const ph = "[" + label + session.count[label] + "]";
    session.byOrig.set(key, ph); session.byPh.set(ph, value);
    session.items.push({ orig: value, ph, type, label: LABELS[type] || "信息" });
    return ph;
  }

  /** 脱敏：返回 { text, items }；items 只含本次文本出现的条目 */
  function redact(text, session) {
    session = session || createSession();
    const src = String(text || "");
    const hits = collect(src);
    let res = "", pos = 0; const used = [];
    for (const h of hits) {
      const ph = placeholderFor(session, h.type, h.value);
      res += src.slice(pos, h.start) + ph; pos = h.end;
      if (!used.some(u => u.ph === ph)) used.push(session.items.find(i => i.ph === ph));
    }
    res += src.slice(pos);
    return { text: res, items: used, session };
  }

  /** 手动追加：把指定原文也替换成占位符 */
  function redactExtra(text, value, type, session) {
    if (!value || text.indexOf(value) < 0) return text;
    const ph = placeholderFor(session, type || "name", value);
    return text.split(value).join(ph);
  }

  function restore(text, session) {
    if (!session) return String(text || "");
    return String(text || "").replace(/\[[一-龥A-Za-z]{1,4}\d{1,3}\]/g, ph => session.byPh.has(ph) ? session.byPh.get(ph) : ph);
  }

  function clear(session) { if (!session) return; session.byOrig.clear(); session.byPh.clear(); session.items.length = 0; session.count = {}; }

  function placeholdersIn(text) { return (String(text || "").match(/\[[一-龥A-Za-z]{1,4}\d{1,3}\]/g) || []); }

  function detect(text) { return collect(String(text || "")).map(h => ({ type: h.type, label: LABELS[h.type], value: h.value, start: h.start, end: h.end })); }

  return { createSession, redact, redactExtra, restore, clear, detect, placeholdersIn, LABELS, VERSION: "1.0.0" };
});
