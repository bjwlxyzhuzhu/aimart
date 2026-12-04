/* 知识库：管理员上传公开法规、政策原文（PDF / DOCX / TXT，≤20MB），抽取纯文本；上传同样过合规门，红色拒收。
 * 存放 /data/kb/<id>.<ext> 与 /data/kb/<id>.txt，索引 /data/kb.json */
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const store = require("../core/store");
const SAMPLES = require("./samples");

const DIR = () => { const d = store.file("kb"); fs.mkdirSync(d, { recursive: true }); return d; };
const MAX = 20 * 1024 * 1024;

function init() {
  const seed = SAMPLES.map(s => ({ id: s.id, name: s.name, ext: "txt", size: Buffer.byteLength(s.text), chars: s.text.length, sample: true, uploadedAt: "2026-12-01T00:00:00.000Z" }));
  store.seedMerge("kb.json", seed, "kb.seen.json");
  for (const s of SAMPLES) { const f = path.join(DIR(), s.id + ".txt"); if (!fs.existsSync(f)) fs.writeFileSync(f, s.text); }
}
const list = () => store.read("kb.json", []).filter(x => fs.existsSync(path.join(DIR(), x.id + ".txt")));
function text(id) {
  if (!/^[\w-]{1,60}$/.test(String(id || ""))) return null;
  const f = path.join(DIR(), id + ".txt");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
}

/* ---------- 抽取 ---------- */
function unzipEntry(buf, name) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("不是有效的 DOCX 文件");
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const fname = buf.toString("utf8", p + 46, p + 46 + nl);
    if (fname === name) {
      const lnl = buf.readUInt16LE(off + 26), lel = buf.readUInt16LE(off + 28), start = off + 30 + lnl + lel;
      const data = buf.subarray(start, start + csize);
      return method === 0 ? data : zlib.inflateRawSync(data);
    }
    p += 46 + nl + el + cl;
  }
  throw new Error("DOCX 中没有正文");
}
const unxml = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
function docxText(buf) {
  const xml = unzipEntry(buf, "word/document.xml").toString("utf8");
  return unxml(xml.replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>/g, "\n").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "")).replace(/\n{3,}/g, "\n\n").trim();
}
function txtText(buf) {
  let t = buf.toString("utf8").replace(/^﻿/, "");
  if ((t.match(/�/g) || []).length > 3) { try { t = new TextDecoder("gbk").decode(buf); } catch (e) { /* 保留 utf8 */ } }
  return t.replace(/\r\n/g, "\n").trim();
}
async function pdfText(buf) {
  const parse = require("pdf-parse/lib/pdf-parse.js");
  const d = await parse(buf);
  return String(d.text || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** 上传：返回 {ok, doc} 或 {status, error, code, hits} */
async function add(buf, filename, gate) {
  if (!Buffer.isBuffer(buf) || !buf.length) return { status: 400, error: "文件为空", code: "EMPTY" };
  if (buf.length > MAX) return { status: 413, error: "文件超过 20MB", code: "TOO_LARGE" };
  const name = String(filename || "未命名").replace(/[\\/:*?"<>|\x00-\x1f]/g, "").slice(0, 80) || "未命名";
  const ext = (name.match(/\.([a-z0-9]+)$/i) || [])[1]; const e = ext && ext.toLowerCase();
  let t;
  try {
    if (e === "pdf") { if (buf.subarray(0, 4).toString() !== "%PDF") throw new Error("不是有效的 PDF 文件"); t = await pdfText(buf); }
    else if (e === "docx") { if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error("不是有效的 DOCX 文件"); t = docxText(buf); }
    else if (e === "txt") t = txtText(buf);
    else return { status: 415, error: "只支持 PDF、DOCX、TXT", code: "BAD_TYPE" };
  } catch (err) { return { status: 422, error: "无法读取文件：" + err.message, code: "EXTRACT_FAIL" }; }
  if (!t || t.length < 10) return { status: 422, error: "没有抽取到文字（扫描版 PDF 需先转成文字）", code: "NO_TEXT" };
  const j = gate.judge(t, {}, true);
  if (j.status === 403) return { status: 403, error: "含不得外发的内容，已拒收", code: "RED", hits: gate.publicHits(j.hits).filter(h => h.level === "red").slice(0, 10) };
  const id = "kb-" + Date.now().toString(36) + "-" + crypto.randomBytes(3).toString("hex");
  fs.writeFileSync(path.join(DIR(), id + "." + e), buf);
  fs.writeFileSync(path.join(DIR(), id + ".txt"), t);
  const doc = { id, name: name.replace(/\.[a-z0-9]+$/i, ""), ext: e, size: buf.length, chars: t.length, uploadedAt: new Date().toISOString(), yellow: j.level === "yellow" };
  const all = store.read("kb.json", []); all.unshift(doc); store.write("kb.json", all);
  return { ok: true, doc };
}
function remove(id) {
  const all = store.read("kb.json", []); const d = all.find(x => x.id === id); if (!d) return false;
  for (const f of [id + ".txt", id + "." + d.ext]) { try { fs.unlinkSync(path.join(DIR(), f)); } catch (e) { /* 已删除 */ } }
  store.write("kb.json", all.filter(x => x.id !== id));
  const seen = store.read("kb.seen.json", null); if (Array.isArray(seen) && !seen.includes(id)) { seen.push(id); store.write("kb.seen.json", seen); }
  return true;
}

/* ---------- 条款 ---------- */
const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s) {
  if (/^\d+$/.test(s)) return +s;
  let total = 0, cur = 0;
  for (const ch of s) {
    if (ch in CN) cur = CN[ch];
    else if (ch === "十") { total += (cur || 1) * 10; cur = 0; }
    else if (ch === "百") { total += (cur || 1) * 100; cur = 0; }
    else if (ch === "千") { total += (cur || 1) * 1000; cur = 0; }
  }
  return total + cur;
}
/** 拆出条款：{n, label, text} */
function articles(t) {
  const out = [], re = /第([一二三四五六七八九十百千零〇两\d]{1,6})条/g; let m, last = null;
  const s = String(t || "");
  while ((m = re.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 1), m.index);
    if (before && !/[\n\s　。；：:]/.test(before) && m.index !== 0) continue;   // 只认行首/句首的条款号，避免“依照第三条”被误拆
    if (last) last.text = s.slice(last.start, m.index).trim();
    last = { n: cnNum(m[1]), label: m[0], start: m.index }; out.push(last);
  }
  if (last) last.text = s.slice(last.start).trim();
  return out.map(a => ({ n: a.n, label: a.label, text: a.text.slice(0, 1200) }));
}
function sourceNum(src) { const m = String(src || "").match(/第([一二三四五六七八九十百千零〇两\d]{1,6})条/); return m ? cnNum(m[1]) : null; }

module.exports = { init, list, text, add, remove, articles, sourceNum, cnNum, MAX };
