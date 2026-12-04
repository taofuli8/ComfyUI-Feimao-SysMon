/* 肥猫工作台 · ComfyUI 实时系统监控
 * 顶栏四指标 + 环形面板。不依赖 Crystools。
 * 新版前端挂到 legacy-topbar-container（Vue 不会清掉这个槽）；
 * 旧版挂到 .comfy-menu。两者都没有时，固定在右上角，槽位出现后再挪回去。
 */
import { app } from "../../../scripts/app.js";

const STYLE_ID = "feimao-sysmon-style";
const CSS = `
  /* 把监控条和菜单按钮排成一行，避免顶栏变成上下两行错位 */
  [data-testid="legacy-topbar-container"] { display: flex !important; align-items: center !important; gap: 8px; }

  /* 隐藏 Crystools 原有资源徽章 */
  #crystools-monitors-root { display: none !important; }

  /* 隐藏新版前端原生的「释放显存 / 释放内存」按钮，统一用本监控浮层的按钮 */
  .actionbar-container button[aria-label="卸载已加载的模型，腾出显存"],
  .actionbar-container button[aria-label="卸载模型，并清空执行缓存"] { display: none !important; }

  .fm-sysmon { position: relative; display: flex; align-items: center; align-self: center; height: 30px; flex: 0 0 auto; z-index: 20; }
  .fm-sysmon.fm-float { position: fixed; top: 14px; right: 16px; z-index: 10000; }
  .fm-trigger {
    display: flex; align-items: center; gap: 2px;
    height: 30px; padding: 0 8px 0 4px;
    background: rgba(38,38,42,.82); border: 1px solid rgba(255,255,255,.12);
    border-radius: 9px; cursor: pointer; color: #e8e6e2;
    box-shadow: 0 1px 4px rgba(0,0,0,.28);
    transition: border-color .15s ease, background .15s ease;
  }
  .fm-trigger:hover { border-color: rgba(214,158,80,.55); background: rgba(48,46,44,.95); }
  .fm-mini {
    display: flex; align-items: center; gap: 5px;
    padding: 0 7px; min-width: 74px; border-right: 1px solid rgba(255,255,255,.1);
  }
  .fm-mini:last-of-type { border-right: 0; }
  .fm-mini > svg { width: 13px; height: 13px; flex: 0 0 13px; color: #d69e50; }
  .fm-mini-text { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.15; gap: 0; }
  .fm-mini-text b { font-size: 8px; font-weight: 700; letter-spacing: .08em; color: #9d968b; }
  .fm-mini-text i { font-style: normal; font-size: 11px; font-weight: 750; color: #f0ede8; font-variant-numeric: tabular-nums; }
  .fm-mini-bar { width: 18px; height: 3px; border-radius: 3px; background: rgba(255,255,255,.12); overflow: hidden; margin-left: auto; }
  .fm-mini-bar b { display: block; width: 0; height: 100%; border-radius: 3px; background: #d69e50; transition: width .45s ease, background .3s ease; }
  .fm-caret { width: 12px; height: 12px; color: #9d968b; margin-left: 2px; transition: transform .2s ease; }
  .fm-sysmon.open .fm-caret { transform: rotate(180deg); }

  /* 顶栏一键清理扫把按钮 */
  .fm-bar { display: flex; align-items: center; gap: 6px; }
  .fm-sweep {
    display: inline-flex; align-items: center; justify-content: center;
    width: 30px; height: 30px; flex: 0 0 30px; padding: 0;
    background: rgba(38,38,42,.82); border: 1px solid rgba(255,255,255,.12);
    border-radius: 9px; cursor: pointer; color: #d69e50;
    box-shadow: 0 1px 4px rgba(0,0,0,.28);
    transition: border-color .15s ease, background .15s ease, transform .15s ease;
  }
  .fm-sweep:hover:not(:disabled) {
    border-color: rgba(214,158,80,.55); background: rgba(48,46,44,.95); transform: translateY(-1px);
  }
  .fm-sweep:disabled { opacity: .55; cursor: default; }
  .fm-sweep svg { width: 16px; height: 16px; }
  .fm-sweep.is-busy svg { animation: fm-wipe .75s ease-in-out infinite; }
  @keyframes fm-wipe { 0%,100% { transform: rotate(0); } 50% { transform: rotate(-28deg); } }
  .fm-toast {
    position: absolute; top: calc(100% + 8px); left: 0;
    padding: 7px 11px; border-radius: 9px; white-space: nowrap;
    background: rgba(34,33,31,.97); border: 1px solid rgba(255,255,255,.14);
    box-shadow: 0 8px 22px rgba(0,0,0,.42);
    color: #e8e6e2; font-size: 11px; font-weight: 600;
    opacity: 0; pointer-events: none; z-index: 100001;
    transform: translateY(-4px); transition: opacity .22s ease, transform .22s ease;
  }
  .fm-toast.show { opacity: 1; transform: translateY(0); }

  .fm-panel {
    position: absolute; top: calc(100% + 10px); right: 0; width: 430px;
    padding: 16px 18px 13px;
    background: linear-gradient(160deg, rgba(44,43,41,.98), rgba(33,32,31,.98));
    border: 1px solid rgba(255,255,255,.14); border-radius: 14px;
    box-shadow: 0 18px 44px rgba(0,0,0,.5), 0 2px 8px rgba(0,0,0,.3);
    z-index: 100000; color: #e8e6e2;
  }
  .fm-panel[hidden] { display: none !important; }
  .fm-panel::before {
    content: ""; position: absolute; top: -6px; right: 30px; width: 11px; height: 11px;
    background: #2c2b29; border-left: 1px solid rgba(255,255,255,.14);
    border-top: 1px solid rgba(255,255,255,.14); transform: rotate(45deg);
  }
  .fm-panel-head { display: flex; align-items: center; justify-content: space-between; }
  .fm-panel-title { font-size: 13px; font-weight: 700; }
  .fm-live { display: flex; align-items: center; gap: 6px; font-size: 10px; color: #9d968b; }
  .fm-live i { width: 6px; height: 6px; border-radius: 50%; background: #5ea873; box-shadow: 0 0 0 3px rgba(94,168,115,.16); animation: fmpulse 2s ease-in-out infinite; }
  @keyframes fmpulse { 50% { opacity: .35; } }
  .fm-gpu-name { margin-top: 3px; font-size: 10.5px; color: #9d968b; }
  .fm-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-top: 13px; }
  .fm-gauge { text-align: center; min-width: 0; }
  .fm-gauge-wrap { position: relative; width: 78px; height: 78px; margin: 0 auto; }
  .fm-gauge-wrap svg { width: 78px; height: 78px; transform: rotate(-90deg); }
  .fm-gauge .track { fill: none; stroke: rgba(255,255,255,.09); stroke-width: 7; }
  .fm-gauge .value { fill: none; stroke-width: 7; stroke-linecap: round; stroke-dasharray: 201.1; stroke-dashoffset: 201.1; transition: stroke-dashoffset .6s ease, stroke .3s ease; }
  .fm-gauge-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }
  .fm-gauge-center strong { font-size: 15px; font-weight: 750; font-variant-numeric: tabular-nums; line-height: 1; }
  .fm-gauge-center span { font-size: 9px; color: #9d968b; letter-spacing: .05em; }
  .fm-gauge-sub { margin-top: 3px; font-size: 9.5px; line-height: 1.35; color: #a8a196; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 13px; }
  .fm-action {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    height: 36px; padding: 0 10px;
    border: 1px solid rgba(255,255,255,.16); border-radius: 10px;
    background: linear-gradient(180deg, rgba(68,65,60,.72), rgba(54,52,49,.72));
    color: #e8e6e2; font-size: 11.5px; font-weight: 650;
    cursor: pointer; white-space: nowrap;
    box-shadow: 0 1px 4px rgba(0,0,0,.2);
    transition: transform .14s ease, border-color .14s ease, background .14s ease, box-shadow .14s ease;
  }
  .fm-action:hover:not(:disabled) {
    transform: translateY(-1px); border-color: rgba(214,158,80,.55);
    background: linear-gradient(180deg, rgba(80,74,64,.92), rgba(62,58,53,.92));
    box-shadow: 0 5px 12px rgba(0,0,0,.3);
  }
  .fm-action:active:not(:disabled) { transform: translateY(0); }
  .fm-action:disabled { opacity: .55; cursor: default; transform: none; box-shadow: none; }
  .fm-action .static { display: inline-flex; align-items: center; gap: 7px; }
  .fm-action svg { width: 15px; height: 15px; color: #d69e50; }
  .fm-action .spin {
    display: none; width: 14px; height: 14px;
    border: 2px solid rgba(214,158,80,.22); border-top-color: #d69e50;
    border-radius: 50%; animation: fm-spin .75s linear infinite;
  }
  .fm-action.is-busy .static { display: none; }
  .fm-action.is-busy .spin { display: block; }
  @keyframes fm-spin { to { transform: rotate(360deg); } }
  .fm-note {
    display: flex; align-items: center; gap: 7px;
    margin-top: 10px; padding: 8px 10px;
    border-radius: 9px; background: rgba(255,255,255,.055);
    color: #a8a196; font-size: 10.5px; line-height: 1.45;
  }
  .fm-note i { width: 6px; height: 6px; flex: 0 0 6px; border-radius: 50%; background: #c4a47a; }
  .fm-note.ok { background: rgba(94,168,115,.12); color: #9fd0ad; }
  .fm-note.ok i { background: #5ea873; }
  .fm-note.bad { background: rgba(224,92,74,.13); color: #e9a79c; }
  .fm-note.bad i { background: #e05c4a; }
  .fm-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 9px; border-top: 1px solid rgba(255,255,255,.09); font-size: 10px; color: #8c857a; }

  /* 面板头右侧：极简 / 完整 双按钮切换 */
  .fm-panel-head-right { display: flex; align-items: center; gap: 9px; }
  .fm-mode-switch {
    display: inline-flex; align-items: center; gap: 2px;
    padding: 2px; border-radius: 7px;
    background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  }
  .fm-mode-btn {
    padding: 2px 7px; font-size: 10px; line-height: 1.4; font-weight: 650;
    color: #9d968b; background: transparent; border: 0; border-radius: 5px;
    cursor: pointer; transition: background .15s ease, color .15s ease;
  }
  .fm-mode-btn:hover { color: #f0ede8; background: rgba(255,255,255,.08); }
  .fm-mode-btn.active { color: #221f1b; background: #d69e50; }
  .fm-mode-btn.active:hover { background: #e0b163; }

  /* 极简模式：双行胶囊监控条（显存 / 内存 + 全部卸） */
  .fm-slim {
    display: none; align-items: center; gap: 7px;
    height: 46px; padding: 0 7px 0 9px;
    background: rgba(20,20,21,.95); border: 1px solid rgba(255,255,255,.1);
    border-radius: 13px; box-shadow: 0 2px 10px rgba(0,0,0,.38);
    color: #e8e6e2;
  }
  .fm-sysmon.mode-slim { height: 46px; }
  .fm-sysmon.mode-slim .fm-bar { display: none !important; }
  .fm-sysmon.mode-slim .fm-slim { display: flex; }
  .fm-slim-stats { display: flex; flex-direction: column; justify-content: center; gap: 5px; }
  .fm-slim-row { display: flex; align-items: center; gap: 6px; height: 14px; }
  .fm-slim-label { width: 24px; font-size: 11px; font-weight: 800; letter-spacing: .04em; color: #e0a83e; }
  .fm-slim-bar { width: 64px; height: 6px; border-radius: 4px; background: rgba(255,255,255,.14); overflow: hidden; }
  .fm-slim-bar b { display: block; height: 100%; width: 0; border-radius: 4px; transition: width .45s ease, background .3s ease; }
  .fm-slim-val { min-width: 64px; font-size: 12px; font-weight: 750; font-variant-numeric: tabular-nums; color: #f1eee8; white-space: nowrap; }
  .fm-slim-btn {
    height: 30px; padding: 0 11px; margin-left: 2px;
    background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.12);
    border-radius: 9px; color: #e0a83e; font-size: 11px; font-weight: 800;
    letter-spacing: .04em; cursor: pointer; white-space: nowrap;
    transition: border-color .15s ease, background .15s ease;
  }
  .fm-slim-btn:hover:not(:disabled) { border-color: rgba(214,158,80,.6); background: rgba(214,158,80,.12); }
  .fm-slim-btn:disabled { opacity: .55; cursor: default; }
  .fm-slim-btn.is-busy { opacity: .6; cursor: default; color: #9d968b; }
  .fm-slim-more {
    width: 22px; height: 30px; padding: 0; flex: 0 0 22px;
    background: transparent; border: 0; border-radius: 6px;
    color: #9d968b; font-size: 15px; line-height: 1; cursor: pointer;
  }
  .fm-slim-more:hover { color: #e0a83e; background: rgba(255,255,255,.06); }
`;

const RING_LEN = 2 * Math.PI * 32; // r=32 -> 201.06
const GAUGE_BASE = { cpu: "#d69e50", mem: "#8fbf72", gpu: "#6aa9c4", vram: "#c285a8" };
const ICONS = {
  cpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></svg>',
  mem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="2" y="8" width="20" height="9" rx="2"/><path d="M6 11v3M10 11v3M14 11v3M18 11v3M5 17v3M19 17v3"/></svg>',
  gpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="12" rx="2"/><circle cx="12" cy="11" r="3"/><path d="M8 21h8M12 17v4"/></svg>',
  vram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M7 9h3M7 13h6M14 9h3M14 13h3M8 21h8M12 17v4"/></svg>',
  sweep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v9"/><path d="M9.5 11h5"/><path d="M9.5 11 8 20h8l-1.5-9"/><path d="M11 11.5 10.5 20M12 11.5V20M13 11.5l.5 8.5"/></svg>',
};

function loadColor(value, base) {
  if (value >= 85) return "#e05c4a";
  if (value >= 65) return "#e0a83e";
  return base;
}

function miniMarkup(key, label) {
  return `<span class="fm-mini">${ICONS[key]}<span class="fm-mini-text"><b>${label}</b><i id="fm-${key}">--</i></span><span class="fm-mini-bar"><b id="fm-bar-${key}"></b></span></span>`;
}

function gaugeMarkup(key, label) {
  return `<div class="fm-gauge"><div class="fm-gauge-wrap">
    <svg viewBox="0 0 78 78"><circle class="track" cx="39" cy="39" r="32"/><circle class="value" id="fm-ring-${key}" cx="39" cy="39" r="32"/></svg>
    <div class="fm-gauge-center"><strong id="fm-g-${key}">--</strong><span>${label}</span></div>
  </div><div class="fm-gauge-sub" id="fm-gs-${key}">—</div></div>`;
}

let root = null;
let panel = null;
let busy = false;

// 显示模式：detail（四指标 + 环形面板） / slim（双行极简胶囊条），刷新后保持
const MODE_KEY = "feimao-sysmon-mode";
let slimMode = false;
try { slimMode = localStorage.getItem(MODE_KEY) === "slim"; } catch (err) { slimMode = false; }

function setPanelOpen(open) {
  if (!root || !panel) return;
  root.classList.toggle("open", open);
  panel.hidden = !open;
}

function applyMode(closePanelWhenSlim = false) {
  if (!root || !panel) return;
  root.classList.toggle("mode-slim", slimMode);
  // 切换成极简模式时默认收起面板；但极简模式下仍可通过 ⋮ 单独打开面板
  if (closePanelWhenSlim && slimMode) setPanelOpen(false);
  const slimBtn = root.querySelector("#fm-mode-slim");
  const detailBtn = root.querySelector("#fm-mode-detail");
  if (slimBtn) {
    slimBtn.classList.toggle("active", slimMode);
    slimBtn.setAttribute("aria-pressed", slimMode ? "true" : "false");
  }
  if (detailBtn) {
    detailBtn.classList.toggle("active", !slimMode);
    detailBtn.setAttribute("aria-pressed", slimMode ? "false" : "true");
  }
  try { localStorage.setItem(MODE_KEY, slimMode ? "slim" : "detail"); } catch (err) { /* ignore */ }
}

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function buildUI() {
  if (root) return;
  ensureStyle();
  root = document.createElement("div");
  root.className = "fm-sysmon";
  root.innerHTML = `
    <div class="fm-bar">
      <button class="fm-sweep" id="fm-sweep" type="button" title="一键清理内存和显存">${ICONS.sweep}</button>
      <button class="fm-trigger" id="fm-trigger" type="button" title="点击展开实时资源详情">
        ${miniMarkup("cpu", "CPU")}${miniMarkup("mem", "内存")}${miniMarkup("gpu", "GPU")}${miniMarkup("vram", "显存")}
        <svg class="fm-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
      </button>
    </div>
    <div class="fm-slim" id="fm-slim">
      <div class="fm-slim-stats">
        <div class="fm-slim-row"><span class="fm-slim-label">显存</span><span class="fm-slim-bar"><b id="fm-slim-bar-vram"></b></span><span class="fm-slim-val" id="fm-slim-vram">--</span></div>
        <div class="fm-slim-row"><span class="fm-slim-label">内存</span><span class="fm-slim-bar"><b id="fm-slim-bar-mem"></b></span><span class="fm-slim-val" id="fm-slim-mem">--</span></div>
      </div>
      <button class="fm-slim-btn" id="fm-slim-free" type="button" title="一键卸载内存和显存">全部卸</button>
      <button class="fm-slim-more" id="fm-slim-more" type="button" title="打开设置面板（保持当前显示模式）">⋮</button>
    </div>
    <div class="fm-toast" id="fm-toast"></div>
    <div class="fm-panel" id="fm-panel" hidden>
      <div class="fm-panel-head">
        <span class="fm-panel-title">系统资源</span>
        <span class="fm-panel-head-right">
          <span class="fm-mode-switch" role="group" aria-label="显示模式切换">
            <button class="fm-mode-btn" id="fm-mode-slim" type="button" title="切换为极简监控条">极简</button>
            <button class="fm-mode-btn" id="fm-mode-detail" type="button" title="切换为完整资源面板">完整</button>
          </span>
          <span class="fm-live"><i></i>实时 · 每 2 秒刷新</span>
        </span>
      </div>
      <div class="fm-gpu-name" id="fm-gpu-name">检测中…</div>
      <div class="fm-grid">${gaugeMarkup("cpu", "CPU")}${gaugeMarkup("mem", "内存")}${gaugeMarkup("gpu", "GPU")}${gaugeMarkup("vram", "显存")}</div>
      <div class="fm-actions">
        <button class="fm-action" id="fm-free-ram" type="button" title="卸载模型并重置执行缓存，释放内存">
          <span class="static">${ICONS.mem}<span>卸载内存</span></span><span class="spin"></span>
        </button>
        <button class="fm-action" id="fm-free-vram" type="button" title="卸载模型并清理 CUDA 缓存，释放显存">
          <span class="static">${ICONS.vram}<span>卸载显存</span></span><span class="spin"></span>
        </button>
      </div>
      <div class="fm-note" id="fm-free-note"><i></i><span id="fm-free-text">可随时清理缓存模型与显存，不影响已保存的作品</span></div>
      <div class="fm-foot"><span id="fm-temp">GPU 温度 —</span><span id="fm-updated">—</span></div>
    </div>`;
  panel = root.querySelector("#fm-panel");
  const trigger = root.querySelector("#fm-trigger");
  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    const willOpen = panel.hidden;
    setPanelOpen(willOpen);
    if (willOpen) poll();
  });
  const closePanel = (event) => {
    if (root && !root.contains(event.target)) setPanelOpen(false);
  };
  // 捕获阶段 + pointerdown：画布/iframe 类区域只发 pointer 事件时也能收起面板
  ["pointerdown", "click"].forEach((type) => document.addEventListener(type, closePanel, true));
  root.querySelector("#fm-free-ram").addEventListener("click", (event) => {
    event.stopPropagation();
    freeResources("ram");
  });
  root.querySelector("#fm-free-vram").addEventListener("click", (event) => {
    event.stopPropagation();
    freeResources("vram");
  });
  root.querySelector("#fm-sweep").addEventListener("click", (event) => {
    event.stopPropagation();
    freeResources("all");
  });
  root.querySelector("#fm-mode-slim").addEventListener("click", (event) => {
    event.stopPropagation();
    slimMode = true;
    applyMode(true);
  });
  root.querySelector("#fm-mode-detail").addEventListener("click", (event) => {
    event.stopPropagation();
    slimMode = false;
    applyMode();
    poll();
  });
  // ⋮ 只负责打开/收起面板，不再改变显示模式
  root.querySelector("#fm-slim-more").addEventListener("click", (event) => {
    event.stopPropagation();
    const willOpen = panel.hidden;
    setPanelOpen(willOpen);
    if (willOpen) poll();
  });
  root.querySelector("#fm-slim-free").addEventListener("click", (event) => {
    event.stopPropagation();
    freeResources("all");
  });
  applyMode();
  poll();
  setInterval(poll, 2000);
}

function setMini(key, value) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  const text = root.querySelector("#fm-" + key);
  const bar = root.querySelector("#fm-bar-" + key);
  if (!text || !bar) return;
  text.textContent = Math.round(safe) + "%";
  bar.style.width = safe + "%";
  bar.style.background = loadColor(safe, GAUGE_BASE[key]);
}

function setGauge(key, value, sub) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  const color = loadColor(safe, GAUGE_BASE[key]);
  const ring = root.querySelector("#fm-ring-" + key);
  const strong = root.querySelector("#fm-g-" + key);
  const subEl = root.querySelector("#fm-gs-" + key);
  if (!ring || !strong || !subEl) return;
  ring.style.strokeDashoffset = String(RING_LEN * (1 - safe / 100));
  ring.style.stroke = color;
  strong.textContent = Math.round(safe) + "%";
  strong.style.color = color;
  subEl.textContent = sub;
}

// 极简条：显存、内存统一显示「已用/总量 G」，百分比只由左侧彩色条表示
function fmtSlimGB(gb) {
  const n = Number(gb);
  return (Number.isFinite(n) ? n : 0).toFixed(1);
}
function setSlim(vram, mem, vramUsed, vramTotal, memUsed, memTotal) {
  if (!root) return;
  const vv = root.querySelector("#fm-slim-vram");
  const mv = root.querySelector("#fm-slim-mem");
  const vb = root.querySelector("#fm-slim-bar-vram");
  const mb = root.querySelector("#fm-slim-bar-mem");
  if (!vv || !mv || !vb || !mb) return;
  vv.textContent = fmtSlimGB(vramUsed) + "/" + fmtSlimGB(vramTotal) + "G";
  mv.textContent = fmtSlimGB(memUsed) + "/" + fmtSlimGB(memTotal) + "G";
  const vp = Math.max(0, Math.min(100, vram));
  const mp = Math.max(0, Math.min(100, mem));
  vb.style.width = vp + "%";
  vb.style.background = loadColor(vp, "#e05c4a");
  mb.style.width = mp + "%";
  mb.style.background = loadColor(mp, "#e0a83e");
}

function shortGpuName(name) {
  return String(name || "").replace("NVIDIA GeForce ", "").replace("NVIDIA ", "");
}

async function poll() {
  hideNativeFreeButtons();
  if (!root || busy) return;
  busy = true;
  try {
    const res = await fetch("/feimao/system_stats", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const cpu = Number(data.cpu?.percent) || 0;
    const mem = Number(data.mem?.percent) || 0;
    const memUsed = Number(data.mem?.used_gb) || 0;
    const memTotal = Number(data.mem?.total_gb) || 0;
    const gpuOk = Boolean(data.gpu?.ok);
    const gpu = gpuOk ? Number(data.gpu.percent) || 0 : 0;
    const vramTotal = Number(data.gpu?.vram_total_gb) || 0;
    const vramUsed = Number(data.gpu?.vram_used_gb) || 0;
    const vram = gpuOk && vramTotal > 0 ? (vramUsed / vramTotal) * 100 : 0;

    setMini("cpu", cpu);
    setMini("mem", mem);
    setMini("gpu", gpu);
    setMini("vram", vram);
    setSlim(vram, mem, vramUsed, vramTotal, memUsed, memTotal);

    if (panel && !panel.hidden) {
      setGauge("cpu", cpu, (data.cpu?.cores || 0) + " 核 · " + (data.cpu?.freq || 0) + " GHz");
      setGauge("mem", mem, (data.mem?.used_gb || 0) + " / " + (data.mem?.total_gb || 0) + " GB");
      setGauge("gpu", gpu, gpuOk ? shortGpuName(data.gpu.name) : "未检测到");
      setGauge("vram", vram, gpuOk ? vramUsed + " / " + vramTotal + " GB" : "—");
      root.querySelector("#fm-gpu-name").textContent = gpuOk ? data.gpu.name : "未检测到独立显卡";
      root.querySelector("#fm-temp").textContent = gpuOk && data.gpu.temp ? "GPU 温度 " + data.gpu.temp + "°C" : "GPU 温度 —";
      root.querySelector("#fm-updated").textContent = "更新于 " + new Date().toLocaleTimeString("zh-CN", { hour12: false });
    }
  } catch (err) {
    ["cpu", "mem", "gpu", "vram"].forEach((key) => {
      const text = root.querySelector("#fm-" + key);
      const bar = root.querySelector("#fm-bar-" + key);
      if (text) text.textContent = "--";
      if (bar) bar.style.width = "0%";
    });
    ["vram", "mem"].forEach((key) => {
      const text = root.querySelector("#fm-slim-" + key);
      const bar = root.querySelector("#fm-slim-bar-" + key);
      if (text) text.textContent = "--";
      if (bar) bar.style.width = "0%";
    });
  } finally {
    busy = false;
  }
}

let freeBusy = false;
let toastTimer = null;

function showToast(msg, ok) {
  const toast = root && root.querySelector("#fm-toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.style.borderColor = ok ? "rgba(94,168,115,.5)" : "rgba(224,92,74,.5)";
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

async function freeResources(mode) {
  if (freeBusy || !root) return;
  freeBusy = true;
  const ramBtn = root.querySelector("#fm-free-ram");
  const vramBtn = root.querySelector("#fm-free-vram");
  const sweepBtn = root.querySelector("#fm-sweep");
  const slimBtn = root.querySelector("#fm-slim-free");
  const note = root.querySelector("#fm-free-note");
  const text = root.querySelector("#fm-free-text");
  const btn = mode === "ram" ? ramBtn
    : mode === "vram" ? vramBtn
    : (slimMode ? slimBtn : sweepBtn);
  [ramBtn, vramBtn, sweepBtn, slimBtn].forEach((b) => { if (b) b.disabled = true; });
  btn.classList.add("is-busy");
  note.className = "fm-note";
  text.textContent = mode === "ram" ? "正在卸载内存…" : mode === "vram" ? "正在卸载显存…" : "正在一键清理内存和显存…";
  try {
    // 对话模型由 llama-TE 单独托管，顺带清理；队列忙时会被拒绝，忽略即可
    try {
      await fetch("/qwen_te/unload", { method: "POST" });
    } catch (err) { /* ignore */ }
    const res = await fetch("/feimao/system_free", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || ("HTTP " + res.status));
    const msg = data.message || "清理完成";
    text.textContent = msg;
    if (!data.busy) note.classList.add("ok");
    if (mode === "all") showToast(msg, !data.busy);
  } catch (err) {
    const msg = "清理失败：" + (err.message || "未知错误");
    text.textContent = msg;
    note.classList.add("bad");
    if (mode === "all") showToast(msg, false);
  } finally {
    [ramBtn, vramBtn, sweepBtn, slimBtn].forEach((b) => { if (b) b.disabled = false; });
    btn.classList.remove("is-busy");
    freeBusy = false;
    poll();
  }
}

// 兜底：CSS 已按 aria-label 隐藏原生释放按钮，这里应对文案变化或延迟渲染
const NATIVE_FREE_ARIA = ["卸载已加载的模型，腾出显存", "卸载模型，并清空执行缓存", "Free model", "Free VRAM"];
const NATIVE_FREE_TEXT = ["释放显存", "释放内存"];
function hideNativeFreeButtons() {
  document.querySelectorAll(".actionbar-container button").forEach((btn) => {
    if (btn.dataset.fmFreeHidden) return;
    const aria = btn.getAttribute("aria-label") || "";
    const text = (btn.textContent || "").trim();
    if (NATIVE_FREE_ARIA.some((s) => aria.includes(s)) || NATIVE_FREE_TEXT.includes(text)) {
      btn.dataset.fmFreeHidden = "1";
      btn.style.setProperty("display", "none", "important");
    }
  });
}

const FLOAT_DELAY_MS = 4000;
let floatAfter = 0;

function mountHost() {
  return document.querySelector('[data-testid="legacy-topbar-container"]')
    || document.querySelector(".comfy-menu");
}

function tryMount() {
  buildUI();
  if (!root) return false;
  const legacy = document.querySelector('[data-testid="legacy-topbar-container"]');
  const menu = document.querySelector(".comfy-menu");
  const host = legacy || menu;
  if (host) {
    root.classList.remove("fm-float");
    if (legacy) {
      // 放到旧菜单槽位的最前面，让监控条排在最左侧
      if (root.parentElement !== legacy || legacy.firstElementChild !== root) {
        legacy.insertBefore(root, legacy.firstElementChild);
      }
    } else if (root.parentElement !== menu || menu.firstElementChild !== root) {
      menu.insertBefore(root, menu.firstChild);
    }
    return root.isConnected;
  }
  // 不插到 actionbar 旁边：那个节点归 Vue 管，刷新会被删掉。
  if (!floatAfter) floatAfter = Date.now() + FLOAT_DELAY_MS;
  if (Date.now() < floatAfter) return false;
  root.classList.add("fm-float");
  if (root.parentElement !== document.body) document.body.appendChild(root);
  return root.isConnected;
}

app.registerExtension({
  name: "Feimao.SysMonitor",
  async setup() {
    ensureStyle();
    hideNativeFreeButtons();
    tryMount();
    // 焦点模式和切页会拆掉顶栏，槽位回来后重新挂上。
    setInterval(() => {
      hideNativeFreeButtons();
      const host = mountHost();
      const placed = host && root && root.parentElement === host;
      if (!placed) tryMount();
    }, 1000);
  },
});
