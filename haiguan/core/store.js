/* core v1.0.0 · /data JSON 存储：写入用“临时文件 + rename”防损坏 */
"use strict";
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "data"));
fs.mkdirSync(DATA_DIR, { recursive: true });

function file(name) { return path.join(DATA_DIR, name); }

function read(name, def) {
  try { return JSON.parse(fs.readFileSync(file(name), "utf8")); }
  catch (e) { return typeof def === "function" ? def() : (def === undefined ? null : JSON.parse(JSON.stringify(def))); }
}

function write(name, obj) {
  const f = file(name); fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + "." + process.pid + "." + Date.now() + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, f);
}

/** 种子合并：只按 id 判断是否已存在；已存在的 id 不覆盖，用户删除过的 id（记在 seen 里）不再补回 */
function seedMerge(name, seed, seenName) {
  const cur = read(name, null);
  const seen = new Set(read(seenName || name.replace(/\.json$/, ".seen.json"), []));
  if (!Array.isArray(cur)) { write(name, seed); write(seenName || name.replace(/\.json$/, ".seen.json"), seed.map(s => s.id)); return seed.slice(); }
  const ids = new Set(cur.map(x => x && x.id).filter(Boolean));
  let changed = false;
  for (const s of seed) if (s.id && !ids.has(s.id) && !seen.has(s.id)) { cur.push(s); changed = true; }
  for (const s of seed) seen.add(s.id);
  if (changed) write(name, cur);
  write(seenName || name.replace(/\.json$/, ".seen.json"), [...seen]);
  return cur;
}

module.exports = { DATA_DIR, file, read, write, seedMerge, VERSION: "1.0.0" };
