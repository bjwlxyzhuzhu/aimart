/* aimart 首页：3D 塔楼。四块面板是四个行业平台的截图，点击后面板飞出铺满屏幕，再跳到对应的完整平台。
   配色、文字、面板与链接在 ./config.js；Three.js 与字体放在本目录 vendor/、fonts/，不依赖外部 CDN。 */
import * as THREE from "./vendor/three/three.module.min.js";
import { EffectComposer } from "./vendor/three/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/three/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "./vendor/three/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/three/postprocessing/OutputPass.js";
import CFG from "./config.js";

const $ = s => document.querySelector(s);
const TOUCH = matchMedia("(hover: none), (pointer: coarse)").matches;
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CJK = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Source Han Sans SC",sans-serif';
const MONO = '"DM Mono",ui-monospace,Consolas,monospace';
const V3 = THREE.Vector3;
function rng(seed) { let s = (seed * 997 + 13) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function hexA(hex, a) { const c = new THREE.Color(hex); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; }
// THREE.Color 内部是线性值，getStyle 会转回 sRGB；画布要的是 sRGB 字符串，所以直接用配置里的十六进制

/* ---------------- 页面插画：代码生成的 SVG（浅色白天版） ---------------- */
function art(seed, kind, accent, alt) {
  const r = rng(seed), S = CFG.sky, U = CFG.ui, id = "g" + seed + "k" + kind;
  const rd = (a, b) => a + (b - a) * r();
  let o = `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.zenith}"/><stop offset=".62" stop-color="${S.mid}"/><stop offset="1" stop-color="${S.horizon}"/></linearGradient>
<radialGradient id="${id}s"><stop offset="0" stop-color="${S.sunCss}" stop-opacity=".75"/><stop offset="1" stop-color="${S.sunCss}" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="500" fill="url(#${id})"/>`;
  const sx = rd(70, 330), sy = rd(60, 120);
  o += `<circle cx="${sx}" cy="${sy}" r="80" fill="url(#${id}s)"/><circle cx="${sx}" cy="${sy}" r="22" fill="${S.sunCss}"/>`;
  for (let i = 0; i < 3; i++) {
    const cx = rd(20, 380), cy = rd(130, 250), w = rd(50, 90);
    o += `<g fill="#fff" opacity="${rd(.55, .85).toFixed(2)}"><ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${w * .28}"/><ellipse cx="${cx - w * .3}" cy="${cy - w * .16}" rx="${w * .42}" ry="${w * .3}"/><ellipse cx="${cx + w * .25}" cy="${cy - w * .2}" rx="${w * .36}" ry="${w * .26}"/></g>`;
  }
  const ink = U.ink;
  if (kind === 0) {
    let x = -10;
    while (x < 410) {
      const w = rd(36, 70), h = rd(90, 240), y = 500 - h;
      o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ink}" opacity="${rd(.14, .26).toFixed(2)}"/>`;
      for (let wy = y + 12; wy < 480; wy += 18) for (let wx = x + 8; wx < x + w - 10; wx += 14) if (r() < .45) o += `<rect x="${wx}" y="${wy}" width="6" height="8" fill="${r() < .5 ? accent : "#fff"}" opacity=".8"/>`;
      x += w + rd(2, 10);
    }
  } else if (kind === 1) {
    o += `<rect y="420" width="400" height="80" fill="${ink}" opacity=".16"/>`;
    [[110, accent], [200, alt], [290, U.brand]].forEach(([cx, c], i) => {
      const h = 150 + i % 2 * 40, y = 420 - h;
      o += `<ellipse cx="${cx}" cy="${y - 34}" rx="34" ry="24" fill="${U.accent}" opacity=".25"/><rect x="${cx - 38}" y="${y}" width="76" height="${h}" rx="22" fill="${c}"/><rect x="${cx - 26}" y="${y + h * .38}" width="52" height="${h * .32}" rx="6" fill="#fff" opacity=".7"/><rect x="${cx - 14}" y="${y - 18}" width="28" height="20" rx="5" fill="${ink}" opacity=".55"/>`;
    });
  } else if (kind === 2) {
    o += `<rect y="430" width="400" height="70" fill="${ink}" opacity=".16"/><rect x="50" y="250" width="300" height="130" rx="28" fill="none" stroke="${alt}" stroke-width="22" opacity=".18"/><rect x="50" y="250" width="300" height="130" rx="28" fill="#fff" fill-opacity=".35" stroke="${alt}" stroke-width="7"/>
<text x="200" y="338" text-anchor="middle" font-family="Yellowtail, cursive" font-size="74" fill="${accent}">${esc(CFG.word)}</text>`;
  } else {
    o += `<rect y="410" width="400" height="90" fill="${ink}" opacity=".14"/><rect x="306" y="250" width="6" height="170" fill="${ink}" opacity=".45"/><circle cx="309" cy="244" r="42" fill="${U.accent}" opacity=".2"/><circle cx="309" cy="246" r="12" fill="${U.accent}"/>`;
    o += `<g fill="${ink}" opacity=".55"><rect x="140" y="320" width="46" height="100" rx="22"/><circle cx="163" cy="300" r="20"/></g><g fill="${ink}" opacity=".4"><rect x="200" y="330" width="44" height="90" rx="22"/><circle cx="222" cy="311" r="19"/></g>`;
  }
  return o + "</svg>";
}

/* ---------------- 页面渲染 ---------------- */
const PAGES = {}; const ORDER = [];
CFG.pages.forEach((p, i) => { p.n = i + 1; PAGES[p.key] = p; ORDER.push(p.key); });
CFG.contact.n = CFG.pages.length + 1; PAGES[CFG.contact.key] = CFG.contact;
const H = { esc, art, cfg: CFG, agents: [] };
const IMGS = {};
const imagesReady = Promise.all([...CFG.pages, CFG.contact].filter(p => p.img).map(p => new Promise(res => {
  const im = new Image(); im.onload = () => { IMGS[p.key] = im; res(); }; im.onerror = () => res(); im.src = p.img;
})));

/* ---------------- DOM：HUD / 菜单 / 卡片 ---------------- */
const ICON = {
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
  snd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};
function applyVars() {
  const U = CFG.ui, st = document.documentElement.style;
  const set = (k, v) => st.setProperty(k, v);
  set("--t-bg", U.bg); set("--t-ink", U.ink); set("--t-ink-2", U.ink2); set("--t-brand", U.brand); set("--t-on-brand", U.onBrand);
  if (U.glass) set("--t-glass", U.glass); if (U.glassLine) set("--t-glass-line", U.glassLine);
  set("--t-accent", U.accent); set("--t-glow", hexA(U.brand, .45));
  set("--t-loader", `radial-gradient(120% 90% at 50% 100%, ${CFG.sky.horizon} 0%, ${CFG.sky.mid} 55%, ${CFG.sky.zenith} 100%)`);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", U.bg);
}
function buildDom() {
  const U = CFG.ui;
  $("#hud").innerHTML = `
  <div class="h-tl"><button class="hb" id="menuBtn" aria-label="打开频道菜单" aria-haspopup="true" aria-expanded="false">${ICON.menu}</button></div>
  <button class="h-tc" id="logoBtn" aria-label="转动塔楼"><img src="${esc(CFG.logo)}" alt=""><b>${esc(CFG.short)}</b></button>
  <div class="h-tr"><button class="hb snd" data-snd aria-label="打开声音" aria-pressed="false">${ICON.mute}</button><a class="go" href="/app">${ICON.arrow}<span>${esc(CFG.enterLabel || "进入工作台")}</span></a></div>
  <div class="corner c-bl"><b>${esc(CFG.name)}</b><br>${esc(CFG.sub)}</div>
  <div class="corner c-br"><b>北京时间 · <span id="clock">--:--</span></b><br>${esc(CFG.tagline)}</div>
  <div class="pills"><span class="pill">${TOUCH ? "左右滑动 旋转" : "滚轮 / 拖动 旋转"}</span><span class="pill">${TOUCH ? "轻点面板 进入" : "点击面板 进入"}</span></div>`;
  $("#menu").innerHTML = `<h4>频道 · CHANNELS</h4>` + [...ORDER, CFG.contact.key].map(k => {
    const p = PAGES[k];
    return `<button data-open="${k}" role="menuitem"><span class="sw" style="background:${p.bg};box-shadow:0 0 10px ${hexA(p.bg, .8)}"></span>${esc(p.label)}<span class="no">0${p.n}</span></button>`;
  }).join("");
  $("#card").innerHTML = `
  <div class="card-head"><button class="hb" data-menu aria-label="打开频道菜单">${ICON.menu}</button><span class="crumb" id="crumb"></span>
    <button class="card-logo" data-close aria-label="返回塔楼"><img src="${esc(CFG.logo)}" alt=""></button>
    <div class="card-r"><button class="hb snd" data-snd aria-label="打开声音" aria-pressed="false">${ICON.mute}</button><button class="back" data-close>返回塔楼</button></div></div>
  <div class="scroller" id="scroller" tabindex="-1"><div class="pgc" id="pgc"></div></div>`;
  const fmt = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
  const tick = () => { $("#clock").textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 15000);
  void U;
}
function renderPage(key) {
  const p = PAGES[key], card = $("#card");
  card.style.setProperty("--pg", p.bg); card.style.setProperty("--ink", p.ink);
  card.style.setProperty("--pg-line", hexA(p.ink, .2)); card.style.setProperty("--pg-soft", "rgba(255,255,255,.3)");
  $("#crumb").textContent = `${CFG.short} / ${p.label}`;
  $("#pgc").innerHTML = p.href ? `<div class="sec"><div class="kick rv" style="--d:0">${esc(p.en)} / ${esc(p.label)}</div><h1 class="big rv" style="--d:1"><i>${esc(p.face.script)}</i>${esc(p.face.title)}</h1><p class="rv" style="--d:2">正在进入 ${esc(p.face.sub || p.label)}…</p><p class="rv" style="--d:3"><a class="btn" href="${esc(p.href)}">没有自动跳转？点这里 →</a></p></div>` : p.render(H);
  $("#scroller").scrollTop = 0;
  card.setAttribute("role", "dialog"); card.setAttribute("aria-label", p.label);
  card.querySelectorAll(".acc-h").forEach(b => b.addEventListener("click", () => {
    const it = b.closest(".acc-i"); it.classList.toggle("open"); b.setAttribute("aria-expanded", it.classList.contains("open"));
  }));
}

/* ---------------- 声音（默认关闭） ---------------- */
const SND = { ctx: null, on: false, master: null };
function soundToggle() {
  SND.on = !SND.on;
  document.querySelectorAll("[data-snd]").forEach(b => { b.innerHTML = SND.on ? ICON.snd : ICON.mute; b.classList.toggle("on", SND.on); b.setAttribute("aria-pressed", SND.on); b.setAttribute("aria-label", SND.on ? "关闭声音" : "打开声音"); });
  if (SND.on && !SND.ctx) {
    const ac = SND.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const m = SND.master = ac.createGain(); m.gain.value = 0; m.connect(ac.destination);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 620; lp.Q.value = .6; lp.connect(m);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .05; lg.gain.value = 260; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    [110, 164.8, 220.4, 329.6].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = f; o.detune.value = (i - 1.5) * 4; g.gain.value = .05 / (i + 1); o.connect(g); g.connect(lp); o.start(); });
  }
  if (SND.ctx) { const t = SND.ctx.currentTime; SND.ctx.resume(); SND.master.gain.cancelScheduledValues(t); SND.master.gain.setValueAtTime(SND.master.gain.value, t); SND.master.gain.linearRampToValueAtTime(SND.on ? .55 : 0, t + .8); }
}
function whoosh(rev) {
  if (!SND.on || !SND.ctx) return;
  const ac = SND.ctx, t = ac.currentTime, len = 1.1, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = "bandpass"; f.Q.value = 1.2;
  f.frequency.setValueAtTime(rev ? 1800 : 260, t); f.frequency.exponentialRampToValueAtTime(rev ? 260 : 1800, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + len * .45); g.gain.linearRampToValueAtTime(0, t + len);
  s.connect(f); f.connect(g); g.connect(SND.master); s.start(t); s.stop(t + len);
}

/* ---------------- 画布纹理 ---------------- */
function canvasTex(c, rep) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = rep; }
  return t;
}
function mk(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function ribTextures(W, Hh, ribs, opt) {
  const [c, g] = mk(W, Hh), [e, ge] = mk(W, Hh), T = CFG.tower, r = rng(opt.seed || 3);
  ge.fillStyle = "#000"; ge.fillRect(0, 0, W, Hh);
  const rw = W / ribs;
  for (let i = 0; i < ribs; i++) {
    const gr = g.createLinearGradient(i * rw, 0, (i + 1) * rw, 0);
    gr.addColorStop(0, T.ribHi); gr.addColorStop(.45, T.ribMid); gr.addColorStop(1, T.ribLo);
    g.fillStyle = gr; g.fillRect(i * rw, 0, rw + 1, Hh);
  }
  if (opt.seams) { g.fillStyle = hexA(T.ribLo, .9); [.25, .5, .75].forEach(f => g.fillRect(0, f * Hh - 2, W, 4)); }
  for (let i = 0; i < (opt.windows || 0); i++) {
    const x = Math.floor(r() * ribs) * rw + rw * .2, y = (.08 + r() * .84) * Hh, w = rw * .6, h = Hh * .06;
    g.fillStyle = T.glass; g.fillRect(x, y, w, h);
    if (r() < .7) { ge.fillStyle = CFG.tower.windows[r() < .75 ? 0 : 1]; ge.fillRect(x, y, w, h); }
  }
  return { map: canvasTex(c), emi: canvasTex(e) };
}
function bandTex(text, bg, ink, px, sep, H0 = 128) {
  const [c, g] = mk(2048, H0);
  g.fillStyle = bg; g.fillRect(0, 0, 2048, H0);
  g.font = `700 ${px}px ${CJK}`; g.fillStyle = ink; g.textBaseline = "middle";
  const tw = g.measureText(text).width, n = Math.max(1, Math.floor(2048 / (tw + 60))), unit = 2048 / n;
  for (let k = 0; k < n; k++) { const x = k * unit + (unit - tw) / 2; g.fillText(text, x, H0 / 2 + 4); if (sep) g.fillRect(k * unit, 22, 3, H0 - 44); }
  return c;
}

/* 面板正面：页面颜色 + 纸纹 + 高光 + 小字 + 标题 + 线描图案 */
function drawMotif(g, kind, x, y, s, ink) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 6; g.lineCap = "round"; g.lineJoin = "round";
  const P = (...pts) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
  const C = (a, b, r, f) => { g.beginPath(); g.arc(a, b, r, 0, Math.PI * 2); f ? g.fill() : g.stroke(); };
  switch (kind) {
    case "lungs":
      P([0, -90], [0, -20]); P([0, -30], [-26, -6]); P([0, -30], [26, -6]);
      g.beginPath(); g.moveTo(-14, -40); g.bezierCurveTo(-60, -70, -96, -10, -90, 50); g.bezierCurveTo(-86, 86, -40, 92, -20, 64); g.bezierCurveTo(-12, 30, -12, -10, -14, -40); g.stroke();
      g.beginPath(); g.moveTo(14, -40); g.bezierCurveTo(60, -70, 96, -10, 90, 50); g.bezierCurveTo(86, 86, 40, 92, 20, 64); g.bezierCurveTo(12, 30, 12, -10, 14, -40); g.stroke();
      break;
    case "shelf":
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { rrect(g, -96 + i * 66, -70 + j * 72, 54, 54, 12); g.stroke(); if ((i + j) % 2 === 0) C(-69 + i * 66, -43 + j * 72, 9, 1); }
      P([-110, 76], [110, 76]);
      break;
    case "steps":
      P([-90, 30], [0, -10], [90, -50]);
      [[-90, 30], [0, -10], [90, -50]].forEach(([a, b], i) => { g.fillStyle = "#fff"; C(a, b, 26, 1); g.fillStyle = ink; C(a, b, 26); g.font = `500 28px ${MONO}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), a, b + 1); });
      break;
    case "shield":
      g.beginPath(); g.moveTo(0, -92); g.lineTo(74, -64); g.lineTo(70, 10); g.quadraticCurveTo(60, 66, 0, 94); g.quadraticCurveTo(-60, 66, -70, 10); g.lineTo(-74, -64); g.closePath(); g.stroke();
      P([-30, 0], [-6, 26], [36, -24]);
      break;
    case "book":
      P([0, -60], [0, 70]);
      g.beginPath(); g.moveTo(0, -60); g.quadraticCurveTo(-50, -80, -100, -60); g.lineTo(-100, 60); g.quadraticCurveTo(-50, 44, 0, 70); g.stroke();
      g.beginPath(); g.moveTo(0, -60); g.quadraticCurveTo(50, -80, 100, -60); g.lineTo(100, 60); g.quadraticCurveTo(50, 44, 0, 70); g.stroke();
      g.lineWidth = 4; for (let i = 0; i < 4; i++) { P([-80, -34 + i * 24], [-20, -28 + i * 24]); P([20, -28 + i * 24], [80, -34 + i * 24]); }
      break;
    case "gear": {
      g.beginPath();
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, rr = i % 2 ? 62 : 80; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.stroke(); C(0, 0, 26); P([96, 70], [130, 104]);
      break; }
    case "people":
      C(-40, -40, 26); g.beginPath(); g.arc(-40, 60, 50, Math.PI, 0); g.stroke();
      C(46, -26, 22); g.beginPath(); g.arc(46, 64, 42, Math.PI, 0); g.stroke();
      P([-4, -86], [6, -70]); P([20, -92], [20, -74]);
      break;
    case "door":
      rrect(g, -40, -90, 110, 180, 10); g.stroke(); C(46, 4, 6, 1);
      P([-120, 0], [-10, 0]); P([-40, -30], [-10, 0], [-40, 30]);
      break;
    case "anchor":
      C(0, -72, 16); P([0, -56], [0, 86]); P([-40, -30], [40, -30]);
      g.beginPath(); g.arc(0, 26, 70, Math.PI * .1, Math.PI * .9); g.stroke(); P([-66, 50], [-70, 30]); P([66, 50], [70, 30]);
      break;
    default:
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P([Math.cos(a) * 50, Math.sin(a) * 50], [Math.cos(a) * 84, Math.sin(a) * 84]); }
      C(0, 0, 32);
  }
  g.restore();
}
function panelTexture(p, w, h, rad) {
  const W = 1024, Hh = Math.round(1024 * h / w), R = rad / w * W, [c, g] = mk(W, Hh), r = rng(p.n * 31);
  g.fillStyle = p.bg; rrect(g, 0, 0, W, Hh, R); g.fill();
  g.save(); rrect(g, 0, 0, W, Hh, R); g.clip();
  for (let i = 0; i < 2200; i++) { g.fillStyle = r() < .5 ? hexA(p.ink, .05) : "rgba(255,255,255,.12)"; g.fillRect(r() * W, r() * Hh, 1.6, 1.6); }
  const sh = g.createLinearGradient(0, 0, 0, Hh * .5); sh.addColorStop(0, "rgba(255,255,255,.28)"); sh.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = sh; g.fillRect(0, 0, W, Hh * .5);
  g.restore();
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; rrect(g, 14, 14, W - 28, Hh - 28, R - 12); g.stroke();
  g.fillStyle = hexA(p.ink, .72); g.font = `500 15px ${MONO}`; g.textBaseline = "alphabetic";
  g.textAlign = "left"; g.fillText(`${CFG.en} — ${p.en.toUpperCase()}`, 44, 52);
  g.textAlign = "right"; g.fillText(`CH. 0${p.n} / ${CFG.code}`, W - 44, 52);
  g.textAlign = "left"; g.fillText(CFG.short, 44, Hh - 34);
  g.textAlign = "center"; g.fillText(p.foot || CFG.tagline, W / 2, Hh - 34);
  g.textAlign = "right"; g.fillText(TOUCH ? "轻点进入 →" : "点击进入 →", W - 44, Hh - 34);
  if (p.img) return picturePanel(g, c, p, W, Hh);
  // 标题：中文粗体 + 英文手写体
  g.fillStyle = p.ink; g.textAlign = "left";
  const title = p.face.title, fs = title.length > 4 ? 104 : 124;
  g.font = `800 ${fs}px ${CJK}`; g.fillText(title, 64, Hh * .5 + fs * .22);
  g.save(); g.translate(76, Hh * .5 + fs * .22 + 78); g.rotate(-.06);
  g.font = `86px Yellowtail, cursive`; g.fillStyle = hexA(p.ink, .78); g.fillText(p.face.script, 0, 0);
  const sw = g.measureText(p.face.script).width;
  g.strokeStyle = hexA(p.ink, .6); g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(sw + 18, -14); g.bezierCurveTo(sw + 80, -26, sw + 140, -4, sw + 200, -22); g.stroke();
  g.restore();
  drawMotif(g, p.face.motif, W - 190, Hh * .5 + 6, .95, p.ink);
  return canvasTex(c);
}

function picturePanel(g, c, p, W, Hh) {
  const im = IMGS[p.key], x = 40, y = 74, w = 560, h = Hh - 148;
  g.save(); rrect(g, x, y, w, h, 26); g.clip();
  g.fillStyle = hexA(p.ink, .15); g.fillRect(x, y, w, h);
  if (im) { const s = Math.max(w / im.width, h / im.height), iw = im.width * s, ih = im.height * s; g.drawImage(im, x + (w - iw) / 2, y + (h - ih) * .2, iw, ih); }
  const sh = g.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, "rgba(255,255,255,.12)"); sh.addColorStop(1, "rgba(0,0,0,.08)"); g.fillStyle = sh; g.fillRect(x, y, w, h);
  g.restore();
  g.strokeStyle = hexA(p.ink, .25); g.lineWidth = 2; rrect(g, x, y, w, h, 26); g.stroke();
  const tx = 636;
  g.fillStyle = hexA(p.ink, .72); g.textAlign = "left"; g.font = `500 17px ${MONO}`; g.fillText(p.face.kick || p.en.toUpperCase(), tx, 122);
  g.fillStyle = p.ink; g.font = `800 112px ${CJK}`; g.fillText(p.face.title, tx - 4, 238);
  g.save(); g.translate(tx + 6, 300); g.rotate(-.06); g.font = `64px Yellowtail, cursive`; g.fillStyle = hexA(p.ink, .78); g.fillText(p.face.script, 0, 0); g.restore();
  g.font = `600 26px ${CJK}`; g.fillStyle = hexA(p.ink, .9); g.fillText(p.face.sub || "", tx, 346);
  return canvasTex(c);
}

/* ---------------- 面板几何：圆角薄板网格（不用 ExtrudeGeometry） ---------------- */
const NX = 72, NY = 24, NG = (NX + 1) * (NY + 1);
const LOOP = (() => {
  const L = [], id = (i, j) => j * (NX + 1) + i;
  for (let i = 0; i < NX; i++) L.push(id(i, 0));
  for (let j = 0; j < NY; j++) L.push(id(NX, j));
  for (let i = NX; i > 0; i--) L.push(id(i, NY));
  for (let j = NY; j > 0; j--) L.push(id(0, j));
  return L;
})();
const NV = NG * 2 + LOOP.length * 4;
function flatGrid(w, h, r) {
  const g = new Float32Array(NG * 2), iw = w / 2 - r, ih = h / 2 - r;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    let x = (i / NX - .5) * w, y = (j / NY - .5) * h;
    const cx = clamp(x, -iw, iw), cy = clamp(y, -ih, ih), dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d > r) { x = cx + dx / d * r; y = cy + dy / d * r; }
    const k = (j * (NX + 1) + i) * 2; g[k] = x; g[k + 1] = y;
  }
  return g;
}
function panelPositions(w, h, r, t) {
  const g = flatGrid(w, h, r), P = new Float32Array(NV * 3);
  for (let k = 0; k < NG; k++) {
    P[k * 3] = g[k * 2]; P[k * 3 + 1] = g[k * 2 + 1]; P[k * 3 + 2] = t / 2;
    const b = (NG + k) * 3; P[b] = g[k * 2]; P[b + 1] = g[k * 2 + 1]; P[b + 2] = -t / 2;
  }
  let o = NG * 2;
  for (let e = 0; e < LOOP.length; e++) {
    const a = LOOP[e], b = LOOP[(e + 1) % LOOP.length];
    [[a, t / 2], [b, t / 2], [b, -t / 2], [a, -t / 2]].forEach(([k, z]) => { P[o * 3] = g[k * 2]; P[o * 3 + 1] = g[k * 2 + 1]; P[o * 3 + 2] = z; o++; });
  }
  return P;
}
const BEND_R = 2.3;
function bend(P) {
  const B = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) {
    const a = P[i] / BEND_R, rr = BEND_R + P[i + 2];
    B[i] = rr * Math.sin(a); B[i + 1] = P[i + 1]; B[i + 2] = rr * Math.cos(a) - BEND_R;
  }
  return B;
}
function panelGeometry(w, h, r, t) {
  const flat = panelPositions(w, h, r, t), bent = bend(flat), geo = new THREE.BufferGeometry();
  const uv = new Float32Array(NV * 2);
  for (let k = 0; k < NG; k++) {
    const u = flat[k * 3] / w + .5, v = flat[k * 3 + 1] / h + .5;
    uv[k * 2] = u; uv[k * 2 + 1] = v; uv[(NG + k) * 2] = 1 - u; uv[(NG + k) * 2 + 1] = v;
  }
  const idx = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
    idx.push(NG + a, NG + d, NG + b, NG + a, NG + c, NG + d);
  }
  const faceCount = idx.length;
  for (let e = 0; e < LOOP.length; e++) {
    const o = NG * 2 + e * 4; // 0 前a 1 前b 2 后b 3 后a
    idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 2);
  }
  geo.setIndex(idx);
  geo.setAttribute("position", new THREE.BufferAttribute(bent.slice(), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.addGroup(0, faceCount, 0); geo.addGroup(faceCount, idx.length - faceCount, 1);
  geo.computeVertexNormals();
  return { geo, flat, bent };
}
function injectSolid(mat, U) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = "uniform float uGlow; uniform float uFlat; uniform vec3 uSolid;\n" + sh.fragmentShader.replace("#include <dithering_fragment>",
      "#include <dithering_fragment>\n gl_FragColor.rgb += gl_FragColor.rgb * uGlow * 0.35;\n gl_FragColor.rgb = mix(gl_FragColor.rgb, uSolid, uFlat);");
  };
}

/* ---------------- 主流程 ---------------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true, powerPreference: "high-performance" }); }
catch (e) { location.replace("/app"); throw e; }

const loader = { shown: 0, target: 0 };
function loaderTick() {
  loader.shown += (loader.target - loader.shown) * .12;
  if (Math.abs(loader.target - loader.shown) < .4) loader.shown = loader.target;
  $("#loader .pct").textContent = Math.round(loader.shown) + "%";
  $("#loader .bar i").style.width = loader.shown + "%";
  if (!loader.finished) requestAnimationFrame(loaderTick);
}

applyVars(); buildDom();
$("#loader .msg").textContent = CFG.loading || "正在搭建塔楼…";
requestAnimationFrame(loaderTick);
loader.target = 60;

const fontsReady = Promise.race([
  Promise.all(["86px Yellowtail", '500 15px "DM Mono"', 'italic 40px "Instrument Serif"'].map(f => document.fonts.load(f))),
  new Promise(r => setTimeout(r, 3500))
]).catch(() => {});

renderer.setPixelRatio(Math.min(devicePixelRatio || 1, TOUCH ? 1.75 : 2));
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, .1, 3000);
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), CFG.bloom.strength * (TOUCH ? .8 : 1), .5, CFG.bloom.threshold);
composer.addPass(bloom); composer.addPass(new OutputPass());

/* 天空（白天版：配置决定颜色） */
const SUN_DIR = new V3(...(CFG.sky.sunDir || [-.4, .42, -1])).normalize();
const NOISE = `
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s; }`;
function skyMaterial(mul) {
  const S = CFG.sky, col = h => new THREE.Color(h);
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uZen: { value: col(S.zenith) }, uMid: { value: col(S.mid) }, uHor: { value: col(S.horizon) }, uHaze: { value: col(S.haze) }, uGlow: { value: col(S.glow) }, uSun: { value: col(S.sun) }, uSunDir: { value: SUN_DIR }, uMul: { value: mul }, uCirrus: { value: S.cirrus ?? .3 } },
    vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform vec3 uZen,uMid,uHor,uHaze,uGlow,uSun,uSunDir; uniform float uMul,uCirrus; varying vec3 vP; ${NOISE}
void main(){ vec3 d=normalize(vP); float e=d.y;
 vec3 col=mix(uHor,uMid,smoothstep(-.02,.3,e));
 col=mix(col,uZen,smoothstep(.28,.9,e));
 col=mix(col,uGlow,(1.-smoothstep(-.1,.14,e))*.65);
 col=mix(col,uHaze,smoothstep(0.,-.3,e));
 float c=smoothstep(.5,.78,fbm(vec3(d.x*2.2,d.y*7.,d.z*2.2)+4.1))*smoothstep(.04,.3,e)*(1.-smoothstep(.55,.95,e));
 col=mix(col,vec3(1.),c*uCirrus);
 float m=max(dot(d,uSunDir),0.);
 col+=uSun*(pow(m,900.)*2.4+pow(m,80.)*.16+pow(m,8.)*.04);
 gl_FragColor=vec4(col*uMul,1.); }`
  });
}
const skyGroup = new THREE.Group(); scene.add(skyGroup);
skyGroup.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial(1)));

/* 星星（夜空时） */
if (CFG.sky.stars) {
  const n = TOUCH ? Math.round(CFG.sky.stars * .6) : CFG.sky.stars, pos = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), r = rng(11);
  for (let i = 0; i < n; i++) {
    const u = r() * Math.PI * 2, y = -.02 + r() * 1.02, k = Math.sqrt(1 - y * y);
    pos.set([Math.cos(u) * k * 800, y * 800, Math.sin(u) * k * 800], i * 3); size[i] = Math.pow(r(), 6) * 3.4 + .7; ph[i] = r() * 100;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("size", new THREE.BufferAttribute(size, 1)); g.setAttribute("ph", new THREE.BufferAttribute(ph, 1));
  var starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: "attribute float size; attribute float ph; uniform float uT; uniform float uPx; varying float vA; varying float vS; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; float tw=.65+.35*sin(uT*(1.2+fract(ph)*2.5)+ph); vA=tw*smoothstep(-.02,.15,normalize(position).y); vS=size; gl_PointSize=size*uPx*1.6; }",
    fragmentShader: "varying float vA; varying float vS; void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,0.,length(d)); vec3 c=vS>2.6?vec3(1.,.95,.85)*1.8:vec3(.8,.85,1.); gl_FragColor=vec4(c*a*vA,a*vA); }" });
  skyGroup.add(new THREE.Points(g, starMat));
}

/* 云：少量世界空间精灵 */
function cloudTex(seed) {
  const [c, g] = mk(512, 256), r = rng(seed); g.filter = "blur(10px)";
  for (let i = 0; i < 18; i++) {
    const x = 110 + r() * 290, y = 110 + (r() - .5) * 60, rr = 50 + r() * 46, gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, CFG.sky.cloudA); gr.addColorStop(.6, CFG.sky.cloudB); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  return canvasTex(c);
}
const clouds = [[-15, 5.2, -26, 15, 7.5, .9, .14], [18, -2.4, -40, 13, 5.5, .7, .2], [4, 8.5, -60, 22, 8, .6, .12]].map(([x, y, z, sx, sy, op, sp], i) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(7 + i * 13), transparent: true, opacity: op, depthWrite: false }));
  s.position.set(x, y, z); s.scale.set(sx, sy, 1); s.userData = { sp, x0: x }; scene.add(s); return s;
});

/* 环境光照贴图 */
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial(CFG.sky.envMul || 1.15)));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.8, 4.4) }));
  sun.position.copy(SUN_DIR).multiplyScalar(80); env.add(sun);
  const key = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.7, 1.9), side: THREE.DoubleSide }));
  key.position.set(-40, 50, 40); key.lookAt(0, 0, 0); env.add(key);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, .04).texture; pm.dispose();
}
/* 灯光 */
scene.add(new THREE.HemisphereLight(CFG.light.hemiSky, CFG.light.hemiGround, CFG.light.hemi));
{ const d = new THREE.DirectionalLight(CFG.light.sun, CFG.light.sunI); d.position.set(-9, 11, 10); scene.add(d); }
[[CFG.ui.accent, 10, 9, 1.8, [0, -2.4, 4.2]], [CFG.ui.brand, 26, 20, 1.6, [6.5, 3.5, -3]], [CFG.light.fill || CFG.ui.accent, 12, 16, 1.6, [-6.5, -1, -2]]].forEach(([c, i, d, k, p]) => {
  const l = new THREE.PointLight(c, i * (CFG.light.points ?? .4), d, k); l.position.set(...p); scene.add(l);
});

/* ---------------- 塔 ---------------- */
const T = CFG.tower, tower = new THREE.Group(); scene.add(tower);
const metal = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: T.metal, metalness: T.metalness ?? .82, roughness: .3, envMapIntensity: T.env ?? .8 }, o));
const lathe = (pts, mat, seg = 128) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
const anim = { bands: [], rim: null, under: null, ring: null, ringMat: null, halo: null, dish: null, beacon: null, glow: null, pulses: [], shaftLights: [] };

function buildTower() {
  const body = ribTextures(2048, 512, 96, { windows: 70, seams: true, seed: 5 });
  const bodyMat = metal({ map: body.map, emissiveMap: body.emi, emissive: 0xffffff, emissiveIntensity: T.windowGlow ?? .9 });
  tower.add(new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.12, 1.92, 128, 1, true), bodyMat));
  const skirt = lathe([[2.12, .94], [2.08, 1.06], [1.86, 1.22], [1.58, 1.33], [1.5, 1.36]], metal({ roughness: .25, side: THREE.DoubleSide }));
  tower.add(skirt);
  const btex = canvasTex(bandTex(CFG.bandText, T.bandBg, T.bandInk, 70, true), 3);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, .36, 128, 1, true), new THREE.MeshStandardMaterial({ map: btex, emissiveMap: btex, emissive: 0xffffff, emissiveIntensity: .12, roughness: .6 }));
  band.position.y = 1.54; tower.add(band); anim.bands.push(band);
  tower.add(lathe([[1.42, 1.72], [1.64, 1.78], [1.8, 1.86], [1.83, 1.93], [1.74, 2.02], [1.36, 2.12], [.86, 2.2], [.42, 2.26], [0, 2.28]], metal({ side: THREE.DoubleSide })));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 64), metal({ color: T.dark, metalness: .6, roughness: .5 }));
  disc.rotation.x = Math.PI / 2; disc.position.y = 1.72; tower.add(disc);
  // 帽檐灯
  const rim = new THREE.InstancedMesh(new THREE.SphereGeometry(.028, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 44);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; m4.makeTranslation(Math.cos(a) * 1.84, 1.9, Math.sin(a) * 1.84); rim.setMatrixAt(i, m4); rim.setColorAt(i, new THREE.Color(...T.rim)); }
  tower.add(rim); anim.rim = rim;
  // 入口环（相当于原稿的 CONTACT 环）
  const rtex = canvasTex(bandTex(CFG.ringText, T.ringBg, T.ringInk, 74, false), 4);
  const ringMat = new THREE.MeshStandardMaterial({ map: rtex, emissiveMap: rtex, emissive: 0xffffff, emissiveIntensity: T.ringGlow ?? .3, roughness: .5 });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, .44, 128, 1, true), ringMat);
  ring.position.y = -1.17; ring.userData.key = CFG.contact.key; tower.add(ring); anim.ring = ring; anim.ringMat = ringMat; anim.ringTex = rtex;
  const lipMat = new THREE.MeshStandardMaterial({ color: T.ringLip, emissive: T.ringLip, emissiveIntensity: .5, roughness: .4 });
  [-.95, -1.39].forEach(y => { const t = new THREE.Mesh(new THREE.TorusGeometry(2.5, .035, 10, 180), lipMat); t.rotation.x = Math.PI / 2; t.position.y = y; tower.add(t); });
  const top = new THREE.Mesh(new THREE.RingGeometry(2.12, 2.5, 128), new THREE.MeshStandardMaterial({ color: T.dark, roughness: .6, side: THREE.DoubleSide }));
  top.rotation.x = -Math.PI / 2; top.position.y = -.95; tower.add(top);
  // 底部
  tower.add(lathe([[.66, -2.0], [.95, -1.92], [1.56, -1.8], [2.16, -1.64], [2.44, -1.5], [2.5, -1.4]], metal({ color: T.under, roughness: .45, side: THREE.DoubleSide })));
  const under = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 28);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; m4.makeTranslation(Math.cos(a) * 1.9, -1.66, Math.sin(a) * 1.9); under.setMatrixAt(i, m4); under.setColorAt(i, new THREE.Color(...T.underLight)); }
  tower.add(under); anim.under = under;
  // 塔杆
  const sh = ribTextures(512, 512, 24, { seed: 9 });
  sh.map.wrapS = sh.map.wrapT = THREE.RepeatWrapping; sh.map.repeat.set(2, 18);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.64, .82, 70, 48, 1, true), metal({ map: sh.map }));
  shaft.position.y = -37; tower.add(shaft);
  for (let i = 0; i < 6; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(...T.rim) }));
    const a = i * 1.3, y = -2.6 - i * 1.4, r0 = .66 + (2.6 + i * 1.4) / 70 * .18 + .04;
    l.position.set(Math.cos(a) * r0, y, Math.sin(a) * r0); tower.add(l); anim.shaftLights.push(l);
  }
  // 天线
  const ant = new THREE.Group(); tower.add(ant);
  [[.42, .36, 2.24, 2.5], [.2, .17, 2.5, 3.0], [.1, .085, 3.0, 3.9], [.05, .04, 3.9, 4.75]].forEach(([b, t, y0, y1]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(t, b, y1 - y0, 32), metal()); m.position.y = (y0 + y1) / 2; ant.add(m);
  });
  [[2.5, .38], [3.0, .19], [3.42, .1], [3.9, .095], [4.3, .06]].forEach(([y, r]) => {
    const c = new THREE.Mesh(new THREE.TorusGeometry(r + .02, .018, 8, 48), metal({ color: T.dark })); c.rotation.x = Math.PI / 2; c.position.y = y; ant.add(c);
  });
  const wireMat = new THREE.LineBasicMaterial({ color: T.wire, transparent: true, opacity: .55 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; ant.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(Math.cos(a), 2.2, Math.sin(a)), new V3(0, 3.9, 0)]), wireMat)); }
  const halo = new THREE.Group(); halo.position.y = 3.42; ant.add(halo); anim.halo = halo;
  const hr = new THREE.Mesh(new THREE.TorusGeometry(.52, .008, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(...T.halo) })); hr.rotation.x = Math.PI / 2; halo.add(hr);
  T.beads.forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3) })); const a = i / 3 * Math.PI * 2; b.position.set(Math.cos(a) * .52, 0, Math.sin(a) * .52); halo.add(b); });
  const dish = new THREE.Group(); dish.position.y = 2.82; ant.add(dish); anim.dish = dish;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.4, .025, .025), metal()); arm.position.x = .3; dish.add(arm);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(.16, 24, 10, 0, Math.PI * 2, 0, Math.PI * .32), metal({ side: THREE.DoubleSide, color: T.metal }));
  bowl.rotation.z = -Math.PI / 2; bowl.position.x = .58; dish.add(bowl);
  const feed = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .4, .3) })); feed.position.x = .68; dish.add(feed);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(6.4, .35, .25) })); beacon.position.y = 4.8; ant.add(beacon); anim.beacon = beacon;
  const [gc, gg] = mk(128, 128), gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,80,60,.9)"); gr.addColorStop(1, "rgba(255,80,60,0)"); gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(gc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.position.y = 4.8; ant.add(glow); anim.glow = glow;
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.TorusGeometry(1, .006, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(...T.pulse), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    p.rotation.x = Math.PI / 2; p.position.y = 4.72; p.userData.off = i / 3; ant.add(p); anim.pulses.push(p);
  }
}

/* ---------------- 面板环 ---------------- */
const PW = 3.12, PH = 1.36, PR = .2, PT = .1;
const ringGroup = new THREE.Group(); scene.add(ringGroup);
const PANELS = {};
function buildPanels() {
  const mkPanel = p => {
    const { geo, flat, bent } = panelGeometry(PW, PH, PR, PT);
    const U = { uGlow: { value: 0 }, uFlat: { value: 0 }, uSolid: { value: new THREE.Color(p.bg) } };
    const tex = panelTexture(p, PW, PH, PR);
    const face = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(1, 1, 1).multiplyScalar(CFG.panelDiffuse ?? .3), emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: CFG.panelGlow ?? .8, roughness: .55, metalness: 0, envMapIntensity: .3 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.bg).multiplyScalar(.7), emissive: new THREE.Color(p.bg).multiplyScalar(.15), roughness: .5 });
    injectSolid(face, U); injectSolid(side, U);
    const mesh = new THREE.Mesh(geo, [face, side]); mesh.userData.key = p.key;
    return { p, mesh, flat, bent, U, hover: 0 };
  };
  CFG.pages.forEach((p, i) => {
    const th = i * Math.PI / 2, slot = new THREE.Object3D();
    slot.position.set(Math.sin(th) * BEND_R, 0, Math.cos(th) * BEND_R); slot.rotation.y = th; ringGroup.add(slot);
    const P = mkPanel(p); slot.add(P.mesh); P.slot = slot; P.th = th; PANELS[p.key] = P;
  });
  const slot = new THREE.Object3D(); slot.position.set(0, -1.17, 2.52); tower.add(slot);
  const P = mkPanel(CFG.contact); P.mesh.visible = false; P.mesh.scale.setScalar(.25); slot.add(P.mesh); P.slot = slot; P.contact = true; PANELS[CFG.contact.key] = P;
}

/* ---------------- 相机 ---------------- */
const rig = { intro: 1, pan: 0, mx: 0, my: 0, sx: 0, sy: 0, dist: 13.4, fov: 36 };
const TARGET = new V3(0, 1.1, 0), DIR = new V3(0, -.2, 1).normalize();
function pose(pan, pos, look, useParallax = true) {
  const ie = ease(rig.intro), d = rig.dist * (1 + ie * .55);
  pos.copy(TARGET).addScaledVector(DIR, d); pos.y -= ie * 3.5;
  look.copy(TARGET); look.y -= ie * 1.4;
  if (useParallax) { pos.x += rig.sx * 1.1; pos.y += rig.sy * .7; look.x += rig.sx * .35; look.y += rig.sy * .25; }
  const sx = pan * d * .62, sy = pan * d * .05;
  pos.x += sx; look.x += sx; pos.y += sy; look.y += sy;
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h);
  rig.fov = w < 700 ? 40 : 36; camera.fov = rig.fov; camera.aspect = w / h; camera.updateProjectionMatrix();
  const th = Math.tan(THREE.MathUtils.degToRad(rig.fov / 2));
  rig.dist = Math.max(13.4, 3.0 / (th * camera.aspect), 5.6 / th * .8);
  skyGroup.rotation.y = camera.aspect < .8 ? -.26 : 0;
}

/* ---------------- 飞行转场 ---------------- */
const tmp = { p: new V3(), l: new V3(), q: new THREE.Quaternion(), c: new THREE.PerspectiveCamera() };
let state = "intro", flight = null, pushed = false;
function computeTarget() {
  const cam = tmp.c; cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = .1; cam.far = 3000; cam.updateProjectionMatrix();
  const keep = rig.intro; rig.intro = 0; pose(1, tmp.p, tmp.l, false); rig.intro = keep;
  cam.position.copy(tmp.p); cam.lookAt(tmp.l); cam.updateMatrixWorld();
  const D = 5, u = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / innerHeight;
  const rc = $("#card").getBoundingClientRect(), rad = parseFloat(getComputedStyle($("#card")).borderTopLeftRadius) || 30;
  const ox = rc.left + rc.width / 2 - innerWidth / 2, oy = -(rc.top + rc.height / 2 - innerHeight / 2);
  const right = new V3(1, 0, 0).applyQuaternion(cam.quaternion), up = new V3(0, 1, 0).applyQuaternion(cam.quaternion), fwd = new V3(0, 0, -1).applyQuaternion(cam.quaternion);
  const pos = cam.position.clone().addScaledVector(fwd, D).addScaledVector(right, ox * u).addScaledVector(up, oy * u);
  return { pos, quat: cam.quaternion.clone(), right, up, fwd, card: panelPositions(rc.width * u, rc.height * u, Math.min(rad * u, rc.height * u / 2), .015) };
}
const bez = (a, b, c, d, t, out) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t); };
function applyFlight(f) {
  const P = f.P, s = f.s, a = ease(s);
  P.slot.updateWorldMatrix(true, false);
  const home = P.slot.getWorldPosition(new V3()), hq = P.slot.getWorldQuaternion(new THREE.Quaternion());
  const out = new V3(home.x, 0, home.z); if (out.lengthSq() < 1e-6) out.set(0, 0, 1); out.normalize();
  const c1 = home.clone().addScaledVector(out, 3.2).add(new V3(0, 1.3, 0));
  const c2 = f.T.pos.clone().addScaledVector(f.T.right, 2.4).addScaledVector(f.T.up, .9).addScaledVector(f.T.fwd, 2.2);
  bez(home, c1, c2, f.T.pos, a, P.mesh.position);
  const q = hq.clone().slerp(f.T.quat, smooth(.05, .85, s));
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.sin(Math.PI * s) * .35 * f.sign));
  P.mesh.quaternion.copy(q);
  P.mesh.scale.setScalar(P.contact ? lerp(.25, 1, a) : 1);
  const kb = 1 - smooth(.06, .55, s), kc = ease(smooth(.55, 1, s)), pa = P.mesh.geometry.attributes.position.array, F = P.flat, B = P.bent, C = f.T.card;
  for (let i = 0; i < pa.length; i++) { const x = F[i] + (B[i] - F[i]) * kb; pa[i] = x + (C[i] - x) * kc; }
  P.mesh.geometry.attributes.position.needsUpdate = true;
  P.mesh.geometry.computeVertexNormals(); P.mesh.geometry.computeBoundingSphere();
  P.U.uFlat.value = smooth(.38, .82, s);
  rig.pan = ease(smooth(.12, .95, s));
}
function setHash(k) { if (k) { history.pushState({ k }, "", "#" + k); pushed = true; } }
function open(key, fromPop) {
  const P = PANELS[key]; if (!P) return;
  if (state === "open") { close().then(() => open(key, fromPop)); return; }
  if (state !== "tower") return;
  menuClose();
  renderPage(key);
  const card = $("#card"); card.classList.remove("vis", "show", "fade", "hide-content");
  $("#hud").classList.add("hide"); hideTip();
  if (!fromPop && !P.p.href) setHash(key);
  whoosh(false);
  P.hover = 0; P.U.uGlow.value = 0; P.mesh.position.set(0, 0, 0); P.mesh.scale.setScalar(P.contact ? .25 : 1);
  const Tt = computeTarget();
  scene.attach(P.mesh); P.mesh.visible = true;
  flight = { P, T: Tt, s: 0, dir: 1, dur: REDUCE ? .6 : 1.75, sign: Math.random() < .5 ? -1 : 1, key };
  state = "opening"; $("#gl").className = "";
}
function finishOpen() {
  const card = $("#card");
  card.classList.add("vis"); flight.P.mesh.visible = false;
  state = "open"; $("#gl").className = "out";
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("show")));
  $("#scroller").focus({ preventScroll: true });
  if (flight.P.p.href) setTimeout(() => { location.href = flight.P.p.href; }, 260);
}
// 从平台按“返回”回来时，页面可能是缓存里的展开状态：直接重载
addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
function close() {
  return new Promise(res => {
    if (state !== "open" || !flight) return res();
    state = "closing"; menuClose();
    const card = $("#card"); card.classList.add("hide-content");
    setTimeout(() => {
      flight.T = computeTarget(); flight.s = 1; flight.dir = -1; flight.dur = REDUCE ? .5 : 1.45; flight.done = res;
      applyFlight(flight); flight.P.mesh.visible = true;
      card.classList.add("fade"); card.classList.remove("vis", "show");
      whoosh(true);
    }, 260);
  });
}
function finishClose() {
  const f = flight, P = f.P;
  P.slot.add(P.mesh); P.mesh.position.set(0, 0, 0); P.mesh.quaternion.identity(); P.mesh.scale.setScalar(P.contact ? .25 : 1);
  P.mesh.geometry.attributes.position.array.set(P.bent); P.mesh.geometry.attributes.position.needsUpdate = true;
  P.mesh.geometry.computeVertexNormals(); P.mesh.geometry.computeBoundingSphere();
  P.U.uFlat.value = 0; if (P.contact) P.mesh.visible = false;
  rig.pan = 0; flight = null; state = "tower";
  $("#hud").classList.remove("hide"); $("#gl").className = "";
  $("#card").classList.remove("hide-content", "fade");
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  pushed = false;
  if (f.done) f.done();
}
function goBack() { if (state !== "open") return; if (pushed && history.state && history.state.k) history.back(); else close(); }
addEventListener("popstate", () => {
  const k = location.hash.slice(1);
  if (PANELS[k]) { if (state === "tower") open(k, true); else if (state === "open" && flight && flight.key !== k) close().then(() => open(k, true)); }
  else if (state === "open") { pushed = false; close(); }
});

/* ---------------- 菜单 / 提示 ---------------- */
function menuOpen(inCard) { const m = $("#menu"); m.classList.toggle("in-card", !!inCard); m.classList.add("open"); $("#menuBtn").setAttribute("aria-expanded", "true"); m.querySelector("button")?.focus({ preventScroll: true }); }
function menuClose() { $("#menu").classList.remove("open"); $("#menuBtn")?.setAttribute("aria-expanded", "false"); }
const isMenuOpen = () => $("#menu").classList.contains("open");
const tip = $("#tip");
function showTip(text, x, y) { tip.textContent = text; tip.style.left = x + "px"; tip.style.top = (y - 34) + "px"; tip.classList.add("on"); }
function hideTip() { tip.classList.remove("on"); }

/* ---------------- 交互 ---------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const ptr = { x: 0, y: 0, down: false, sx: 0, sy: 0, t0: 0, lastX: 0, moved: false, id: null, has: false };
let spin = 0, spinVel = 0, hot = null;
const IDLE = .09;
function hit(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const list = CFG.pages.map(p => PANELS[p.key].mesh); if (anim.ring) list.push(anim.ring);
  const h = ray.intersectObjects(list, false)[0];
  return h ? h.object.userData.key : null;
}
function frontKey() {
  let best = null, bd = 9;
  CFG.pages.forEach(p => { const P = PANELS[p.key], a = Math.atan2(Math.sin(P.th + ringGroup.rotation.y), Math.cos(P.th + ringGroup.rotation.y)); if (Math.abs(a) < bd) { bd = Math.abs(a); best = p.key; } });
  return best;
}
function wire() {
  const gl = $("#gl");
  gl.addEventListener("pointerdown", e => {
    if (state !== "tower") return;
    ptr.down = true; ptr.sx = ptr.lastX = e.clientX; ptr.sy = e.clientY; ptr.t0 = performance.now(); ptr.moved = false; ptr.id = e.pointerId;
    try { gl.setPointerCapture(e.pointerId); } catch (_) {}
  });
  gl.addEventListener("pointermove", e => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = e.pointerType === "mouse";
    if (!TOUCH) { rig.mx = e.clientX / innerWidth * 2 - 1; rig.my = -(e.clientY / innerHeight * 2 - 1); }
    if (ptr.down && state === "tower") {
      const dx = e.clientX - ptr.lastX; ptr.lastX = e.clientX;
      if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 8) { ptr.moved = true; gl.className = "grabbing"; }
      spin += dx * .006; spinVel = clamp(dx * .006 * 60, -6, 6);
    }
  });
  const up = e => {
    if (!ptr.down) return; ptr.down = false; try { gl.releasePointerCapture(ptr.id); } catch (_) {}
    if (gl.className === "grabbing") gl.className = "";
    if (state === "tower" && !ptr.moved && performance.now() - ptr.t0 < 450 && rig.intro <= 0) { const k = hit(e.clientX, e.clientY); if (k) open(k); }
  };
  gl.addEventListener("pointerup", up); gl.addEventListener("pointercancel", () => { ptr.down = false; });
  gl.addEventListener("pointerleave", () => { ptr.has = false; });
  addEventListener("wheel", e => { if (state === "tower" && !e.target.closest("#menu")) spinVel += clamp(e.deltaY, -120, 120) * .0016; }, { passive: true });
  addEventListener("keydown", e => {
    if (e.key === "Escape") { if (isMenuOpen()) menuClose(); else goBack(); return; }
    if (state !== "tower" || e.target.closest("#menu, a, button")) return;
    if (e.key === "ArrowLeft") spinVel -= 1.2; else if (e.key === "ArrowRight") spinVel += 1.2;
    else if (e.key === "Enter" && rig.intro <= 0) { const k = frontKey(); if (k) open(k); }
  });
  $("#menuBtn").addEventListener("click", e => { e.stopPropagation(); isMenuOpen() ? menuClose() : menuOpen(false); });
  $("#logoBtn").addEventListener("click", () => { spinVel += 2.4; });
  document.addEventListener("click", e => {
    const t = e.target;
    const snd = t.closest("[data-snd]"); if (snd) { soundToggle(); return; }
    const mb = t.closest("[data-menu]"); if (mb) { e.stopPropagation(); isMenuOpen() ? menuClose() : menuOpen(true); return; }
    const op = t.closest("[data-open]"); if (op) { e.preventDefault(); const k = op.dataset.open; menuClose(); if (state === "open") close().then(() => open(k)); else open(k); return; }
    if (t.closest("[data-close]")) { menuClose(); goBack(); return; }
    if (isMenuOpen() && !t.closest("#menu")) { menuClose(); return; }
    if (state === "open" && !t.closest("#card") && !t.closest("#menu")) goBack();
  });
  addEventListener("resize", resize);
}

/* ---------------- 每帧 ---------------- */
const clock = new THREE.Clock(); let tt = 0;
const camPos = new V3(), camLook = new V3();
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20); tt += dt;
  if (state === "intro") { rig.intro = Math.max(0, rig.intro - dt * .55); if (rig.intro <= 0) { state = "tower"; const k = location.hash.slice(1); if (PANELS[k]) { history.replaceState(null, "", location.pathname); open(k); } } }
  // 旋转
  if (!ptr.down || state !== "tower") { spinVel += (IDLE - spinVel) * Math.min(1, dt * 1.2); spin += spinVel * dt; }
  ringGroup.rotation.y = spin - 2.2 * ease(rig.intro);
  // 视差
  const par = !TOUCH && (state === "tower" || state === "intro");
  rig.sx = lerp(rig.sx, par ? rig.mx : 0, Math.min(1, dt * (par ? 2.5 : 4)));
  rig.sy = lerp(rig.sy, par ? rig.my : 0, Math.min(1, dt * (par ? 2.5 : 4)));
  // 飞行
  if (flight && (state === "opening" || state === "closing")) {
    flight.s = clamp(flight.s + flight.dir * dt / flight.dur, 0, 1);
    applyFlight(flight);
    if (state === "opening" && flight.s >= 1) finishOpen();
    else if (state === "closing" && flight.s <= 0) finishClose();
  }
  pose(rig.pan, camPos, camLook); camera.position.copy(camPos); camera.lookAt(camLook);
  skyGroup.position.copy(camera.position);
  // 悬停
  let k = null;
  if (state === "tower" && ptr.has && !TOUCH && !ptr.down && rig.intro <= 0) k = hit(ptr.x, ptr.y);
  if (k !== hot) { hot = k; $("#gl").className = k ? "hot" : (state === "open" ? "out" : ""); if (!k) hideTip(); }
  if (k) showTip(PANELS[k].p.tip, ptr.x, ptr.y);
  CFG.pages.forEach(p => {
    const P = PANELS[p.key]; if (flight && flight.P === P) return;
    P.hover = lerp(P.hover, hot === p.key ? 1 : 0, Math.min(1, dt * 8));
    P.mesh.position.z = .16 * P.hover; P.mesh.scale.setScalar(1 + .035 * P.hover); P.U.uGlow.value = P.hover;
  });
  const rh = hot === CFG.contact.key ? 1 : 0; anim.ringH = lerp(anim.ringH || 0, rh, Math.min(1, dt * 8));
  // 塔的动画
  anim.bands.forEach(b => { b.rotation.y = -tt * .12; });
  anim.ringTex.offset.x = -tt * .02; anim.ringMat.emissiveIntensity = (T.ringGlow ?? .3) + Math.sin(tt * 2) * .05 + anim.ringH * .4;
  const base = new THREE.Color(...T.rim), c = new THREE.Color();
  for (let i = 0; i < 44; i++) { const v = .25 + .75 * Math.pow(.5 + .5 * Math.sin(i * .55 - tt * 4), 6); anim.rim.setColorAt(i, c.copy(base).multiplyScalar(v)); }
  anim.rim.instanceColor.needsUpdate = true;
  const ub = new THREE.Color(...T.underLight), br = .45 + .55 * (.5 + .5 * Math.sin(tt * 1.6));
  for (let i = 0; i < 28; i++) anim.under.setColorAt(i, c.copy(ub).multiplyScalar(br * (.8 + .2 * Math.sin(i + tt))));
  anim.under.instanceColor.needsUpdate = true;
  anim.halo.rotation.y = tt * .9; anim.halo.rotation.z = Math.sin(tt * .6) * .12;
  anim.dish.rotation.y = Math.sin(tt * .35) * 2.4;
  const blink = Math.sin(tt * 3.2) > .55 ? 1 : 0;
  anim.beacon.material.color.setRGB(6.4, .35, .25).multiplyScalar(blink ? 1 : .08);
  anim.glow.scale.setScalar(.9 + .5 * blink); anim.glow.material.opacity = .25 + .75 * blink;
  anim.pulses.forEach(p => { const ph = (tt * .38 + p.userData.off) % 1; p.scale.setScalar(.12 + ph * 2.1); p.material.opacity = (1 - ph) * (1 - ph) * .5; });
  anim.shaftLights.forEach((l, i) => { l.material.color.setRGB(...T.rim).multiplyScalar(.4 + .6 * (.5 + .5 * Math.sin(tt * 2 - i * .8))); });
  if (typeof starMat !== "undefined") starMat.uniforms.uT.value = tt;
  clouds.forEach(s => { s.position.x += s.userData.sp * dt; if (s.position.x > s.userData.x0 + 14) s.position.x = s.userData.x0 - 14; });
  composer.render();
  requestAnimationFrame(frame);
}

/* ---------------- 启动 ---------------- */
(async () => {
  await Promise.all([fontsReady, imagesReady]);
  buildTower(); buildPanels(); resize(); wire();
  loader.target = 100;
  composer.render();
  setTimeout(() => {
    loader.finished = true; $("#loader .pct").textContent = "100%"; $("#loader .bar i").style.width = "100%";
    $("#loader").classList.add("done"); clock.getDelta(); requestAnimationFrame(frame);
  }, 450);
})();
