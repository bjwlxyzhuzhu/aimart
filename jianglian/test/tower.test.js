"use strict";
// 塔楼首页：首页是 3D 门户，工作台在 /app；旧的 /#/ 链接会跳到 /app
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const pub = p => path.join(__dirname, "..", "public", p);

test("首页加载塔楼引擎，工作台移到 app.html", () => {
  const idx = fs.readFileSync(pub("index.html"), "utf8");
  assert.match(idx, /src="\/core\/tower\/tower\.js"/);
  assert.match(idx, /src="\/core\/tower\/redir\.js"/);
  assert.doesNotMatch(idx, /<script>(?!<\/script>)/, "CSP 不允许内联脚本");
  const app = fs.readFileSync(pub("app.html"), "utf8");
  assert.match(app, /<main id="app"|id="app"/);
});

test("旧链接跳转规则", () => {
  const r = fs.readFileSync(pub("core/tower/redir.js"), "utf8");
  assert.match(r, /location\.replace\("\/app" \+ location\.hash\)/);
});

test("塔楼配置有四块面板和一个入口，页面键不重复", () => {
  const src = fs.readFileSync(pub("assets/tower-config.js"), "utf8");
  const keys = [...src.matchAll(/\{ key: "([a-z]+)"/g)].map(m => m[1]);
  assert.strictEqual(keys.length, 5);
  assert.strictEqual(new Set(keys).size, 5);
});

test("Three.js 本地化，不引用外部 CDN", () => {
  const js = fs.readFileSync(pub("core/tower/tower.js"), "utf8");
  assert.doesNotMatch(js, /from "https?:|jsdelivr|unpkg|googleapis|gstatic/);
  assert.ok(fs.statSync(pub("core/tower/vendor/three/three.module.min.js")).size > 100000);
  for (const f of fs.readdirSync(pub("core/tower/vendor/three/postprocessing"))) {
    assert.doesNotMatch(fs.readFileSync(pub("core/tower/vendor/three/postprocessing/" + f), "utf8"), /from 'three'/);
  }
});
