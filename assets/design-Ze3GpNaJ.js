import{i as u,o as f,t as b,S as r,p as h,l as y,a as n,s as k,r as w,b as x,m as $,z as _,I as S,c as j,B as T}from"./theme-Cqo_cGBU.js";u();const B=document.getElementById("gallery"),E=`
body { margin: 0; background: var(--kc-surface-base); color: var(--kc-text-primary); font-family: var(--kc-font-ui); }
.g-wrap { max-width: 1120px; margin: 0 auto; padding: var(--kc-space-8) var(--kc-space-7) 120px;
  padding-left: max(var(--kc-space-7), env(safe-area-inset-left)); padding-right: max(var(--kc-space-7), env(safe-area-inset-right)); }
.g-head { display: flex; align-items: center; gap: var(--kc-space-5); flex-wrap: wrap; margin-bottom: var(--kc-space-8); }
.g-head svg.g-logo { width: 48px; height: 48px; }
.g-head h1 { font-size: var(--kc-fs-xl); margin: 0; flex: 1; }
h2 { font-size: var(--kc-fs-lg); margin: var(--kc-space-10) 0 var(--kc-space-5); }
h3 { font-size: var(--kc-fs-md); margin: var(--kc-space-7) 0 var(--kc-space-4); color: var(--kc-text-secondary); }
.g-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--kc-space-5); }
.g-sw { border-radius: var(--kc-radius-md); overflow: hidden; border: 1px solid var(--kc-border-subtle); background: var(--kc-surface-raised); }
.g-sw > div:first-child { height: 52px; }
.g-sw > div:last-child { padding: var(--kc-space-3) var(--kc-space-4); font: var(--kc-fs-xs)/1.4 var(--kc-font-mono); color: var(--kc-text-secondary); overflow-wrap: anywhere; }
.g-sw b { color: var(--kc-text-primary); font-family: var(--kc-font-ui); font-size: var(--kc-fs-sm); display: block; }
.g-ramp { display: flex; gap: 2px; margin: var(--kc-space-2) 0 var(--kc-space-5); flex-wrap: wrap; }
.g-ramp span { flex: 1 1 36px; min-width: 36px; height: 30px; border-radius: var(--kc-radius-xs); }
.g-hues { display: grid; grid-template-columns: 90px repeat(7, 1fr); gap: 2px; font: var(--kc-fs-xs) var(--kc-font-mono); color: var(--kc-text-muted); align-items: center; }
.g-hues span { height: 26px; border-radius: 3px; }
.g-row { display: flex; flex-wrap: wrap; gap: var(--kc-space-4); align-items: center; margin: var(--kc-space-4) 0; }
.g-scale { display: flex; align-items: flex-end; gap: var(--kc-space-5); flex-wrap: wrap; font: var(--kc-fs-xs) var(--kc-font-mono); color: var(--kc-text-muted); }
.g-scale div { text-align: center; }
.g-scale i { display: block; background: var(--kc-accent); margin: 0 auto var(--kc-space-2); }
.g-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: var(--kc-space-6); }
.g-demo-dialog { position: static; animation: none; }
.g-toast { position: static; transform: none; animation: none; display: inline-block; }
.g-sheet { position: fixed; }
code { font-family: var(--kc-font-mono); font-size: 0.92em; }
`;function m(t,d,i=""){return`<div class="g-sw"><div style="background:${d}"></div><div><b>${t}</b>${d}${i?"<br>"+i:""}</div></div>`}function v(){const t=b(),d=s=>{const[e,o]=s.split(".");return h[e][o]??s},i=Object.entries(t.color).map(([s,e])=>m(s,e,`var(--kc-${s})`)).join(""),p=r.map(s=>m(s,t.subsystem[s],`var(--kc-sub-${s})`)).join(""),g=Object.entries(h).map(([s,e])=>`<span>${s}</span>`+[...Object.values(e).slice(0,7),...Array(Math.max(0,7-Object.values(e).length)).fill("")].map(o=>o?`<span title="${s} ${o}" style="background:${o}"></span>`:"<span></span>").join("")).join(""),a=t.ramps,c=(s,e)=>`<h3>${s}</h3><div class="g-ramp">${e.map(o=>`<span title="${o}" style="background:${d(o)}"></span>`).join("")}</div>`;B.innerHTML=`
<style>${E}</style>
<div class="g-wrap">
  <header class="g-head">
    ${y.replace("<svg",'<svg class="g-logo" aria-hidden="true"')}
    <h1>Kernel City design system <span class="ds-badge ds-badge--accent">${t.name}</span></h1>
    <button class="ds-btn ds-btn--outline" id="g-theme" aria-label="Switch theme">${n(t.name==="dark"?"sun":"moon",18)}<span>${t.name==="dark"?"Bright daylight":"Neon night"}</span></button>
    <a class="ds-btn" href="./">${n("city",18)}<span>Open the app</span></a>
  </header>
  <p class="ds-muted">Tokens live in <code>web/src/design/tokens.ts</code>; <code>tokens.css</code> is generated from it. Every component below is styled only with <code>var(--kc-*)</code>. Notes: <code>docs/design-system.md</code>.</p>

  <h2>Semantic colours</h2>
  <div class="g-grid">${i}</div>

  <h2>Subsystem palette</h2>
  <p class="ds-muted">Used by the city (T4), roads (T10), the 2D views (T11) and every legend. Each colour is paired with its name or path in the UI, never shown alone.</p>
  <div class="g-grid">${p}</div>

  <h2>Overlay ramps</h2>
  ${c("Churn: commits per file (T15)",a.churn)}
  ${c("Age: before, unknown, new here, oldest to newest (T15)",[a.age.before,a.age.unknown,a.age.newHere,a.age.rampFrom,a.age.rampTo])}
  ${c("Context: may sleep, atomic, mixed, locks, none (T14)",[a.context.may_sleep,a.context.atomic,a.context.mixed,a.context.locks,a.context.none])}
  ${c("Trace: past, current, beacon, cursor, lane (T13)",[a.trace.past,a.trace.current,a.trace.beacon,a.trace.cursor,a.trace.laneFrom,a.trace.laneTo])}
  ${c("Roads: calls out, calls in (T10); config fog (T12); owner boards (T16)",[a.roads.out,a.roads.in,a.config.fog,a.owners.section,a.owners.summary])}

  <h2>Base palette</h2>
  <div class="g-hues">${g}</div>

  <h2>Scales</h2>
  <h3>Spacing (px)</h3>
  <div class="g-scale">${Object.entries(k).map(([s,e])=>`<div><i style="width:${e}px;height:${e}px"></i>${s}: ${e}</div>`).join("")}</div>
  <h3>Radius</h3>
  <div class="g-scale">${Object.entries(w).map(([s,e])=>`<div><i style="width:44px;height:44px;border-radius:${Math.min(e,22)}px"></i>${s}</div>`).join("")}</div>
  <h3>Type</h3>
  ${Object.entries(x).map(([s,e])=>`<div style="font-size:${e.size}px;margin:4px 0">${s} ${e.size}px: The quick kernel jumps over the lazy scheduler</div>`).join("")}
  <h3>Elevation</h3>
  <div class="g-row">${[0,1,2,3].map(s=>`<div class="ds-card" style="box-shadow:var(--kc-elev-${s});padding:20px 28px">elev-${s}</div>`).join("")}</div>
  <h3>Motion and layers</h3>
  <p class="ds-muted ds-mono">${Object.entries($).map(([s,e])=>`${s}: ${typeof e=="object"?JSON.stringify(e):e}`).join(" · ")}</p>
  <p class="ds-muted ds-mono">z: ${Object.entries(_).map(([s,e])=>`${s} ${e}`).join(" · ")}</p>

  <h2>Icons</h2>
  <div class="g-row">${S.map(s=>`<span class="ds-icon-btn" role="img" aria-label="${s}" data-tip="${s}">${n(s,20)}</span>`).join("")}</div>

  <h2>Components</h2>
  <div class="g-cols">
    <div>
      <h3>Buttons (default, primary, outline, disabled)</h3>
      <div class="g-row">
        <button class="ds-btn">Default</button>
        <button class="ds-btn ds-btn--primary">Primary</button>
        <button class="ds-btn ds-btn--outline">Outline</button>
        <button class="ds-btn" disabled>Disabled</button>
        <button class="ds-btn ds-btn--sm">Small</button>
      </div>
      <h3>Icon buttons and keys</h3>
      <div class="g-row">
        <button class="ds-icon-btn" aria-label="Search" data-tip="Search">${n("search")}</button>
        <button class="ds-icon-btn" aria-label="Layers" aria-pressed="true" data-tip="Pressed">${n("layers")}</button>
        <button class="ds-icon-btn" aria-label="Disabled" disabled>${n("close")}</button>
        <span class="ds-kbd">Ctrl</span><span class="ds-kbd">K</span>
      </div>
      <h3>Segmented control</h3>
      <div class="ds-seg" role="tablist">
        <button class="ds-seg__item" role="tab" aria-selected="true">${n("city",16)} City</button>
        <button class="ds-seg__item" role="tab" aria-selected="false">${n("map",16)} Map</button>
        <button class="ds-seg__item" role="tab" aria-selected="false">${n("graph",16)} Graph</button>
      </div>
      <h3>Chips (overlay toggles)</h3>
      <div class="g-row">
        <button class="ds-chip" aria-pressed="true" style="--_c:${d(a.roads.out)}"><span class="ds-chip__dot"></span>Roads <span class="ds-chip__key">R</span></button>
        <button class="ds-chip" aria-pressed="false" style="--_c:${d(a.config.fog)}"><span class="ds-chip__dot"></span>Config <span class="ds-chip__key">B</span></button>
        <button class="ds-chip" disabled><span class="ds-chip__dot"></span>Disabled</button>
      </div>
      <h3>Badges</h3>
      <div class="g-row">
        <span class="ds-badge">default</span><span class="ds-badge ds-badge--accent">accent</span>
        <span class="ds-badge ds-badge--ok">exported</span><span class="ds-badge ds-badge--warn">may sleep</span>
        <span class="ds-badge ds-badge--danger">atomic</span><span class="ds-badge ds-badge--solid-danger">error</span>
        <span class="ds-badge ds-badge--unconfirmed">unconfirmed</span>
      </div>
      <h3>Inputs and slider</h3>
      <div class="g-row">
        <input class="ds-input" placeholder="Search files and symbols" aria-label="Demo input" />
        <select class="ds-select" aria-label="Demo select"><option>arm64 defconfig</option></select>
      </div>
      <input class="ds-slider" type="range" min="0" max="10" value="6" aria-label="Demo slider" style="width:100%" />
      <h3>Timeline</h3>
      <canvas class="ds-timeline" id="g-timeline" height="48" tabindex="0" aria-label="Demo timeline"></canvas>
    </div>
    <div>
      <h3>Card with list rows</h3>
      <div class="ds-card" style="padding:0">
        <div class="ds-card__title" style="padding:12px 16px 4px">Callers</div>
        <button class="ds-row"><span class="ds-swatch" style="background:var(--kc-sub-mm)"></span><span class="ds-row__main">Row with swatch and label</span><span class="ds-row__meta">12</span></button>
        <button class="ds-row"><span class="ds-swatch ds-swatch--dashed"></span><span class="ds-row__main">Dashed: unconfirmed edge</span><span class="ds-row__meta">3</span></button>
        <button class="ds-row" disabled><span class="ds-row__main">Disabled row</span></button>
      </div>
      <h3>Legend</h3>
      <div class="ds-legend"><div class="ds-legend__title">Subsystems (legends keep pre-wrap text)</div>${r.slice(0,6).map(s=>`<div><span class="ds-swatch" style="background:var(--kc-sub-${s})"></span>${s}</div>`).join("")}</div>
      <h3>Dialog</h3>
      <div class="ds-dialog g-demo-dialog" role="dialog" aria-label="Demo dialog">
        <div class="ds-dialog__head"><span class="ds-dialog__title">Keyboard map</span><button class="ds-icon-btn ds-icon-btn--sm" aria-label="Close">${n("close",16)}</button></div>
        <div class="ds-dialog__body"><div class="g-row"><span class="ds-kbd">?</span> this help <span class="ds-kbd">Shift</span><span class="ds-kbd">L</span> theme</div></div>
      </div>
      <h3>Toast, empty and loading states</h3>
      <div class="ds-toast g-toast" role="status">Bright daylight theme</div>
      <div class="ds-empty"><div class="ds-empty__icon">${n("target",28)}</div><div class="ds-empty__title">Nothing selected</div><div class="ds-muted">Pick a building to see its details.</div></div>
      <div class="g-row"><span class="ds-spinner" role="progressbar" aria-label="Loading"></span><span class="ds-muted">Loading</span></div>
      <h3>Bottom sheet</h3>
      <button class="ds-btn ds-btn--primary" id="g-sheet-open">${n("chevronUp",18)} Open the demo sheet</button>
    </div>
  </div>
</div>
<section class="ds-sheet g-sheet" id="g-sheet" aria-label="Demo bottom sheet">
  <button class="ds-sheet__handle" id="g-sheet-handle" aria-label="Resize sheet"></button>
  <div style="padding:0 20px 20px;overflow:auto">
    <p><b>Bottom sheet.</b> Drag the handle, flick it, or focus it and press the arrow keys. Snaps: peek, half, full, closed.</p>
    <button class="ds-btn" id="g-sheet-close">Close</button>
  </div>
</section>`,document.getElementById("g-theme").addEventListener("click",()=>j()),C(),D()}function C(){const t=document.getElementById("g-timeline"),d=t.width=t.clientWidth||400,i=t.getContext("2d");if(!i)return;const p=b();r.forEach((g,a)=>{i.fillStyle=p.subsystem[g],i.fillRect(a/r.length*d,8+a%3*10,d/r.length-2,8)}),i.fillStyle=p.color.accent,i.fillRect(d*.42,0,2,48)}let l=null;function D(){l==null||l.dispose();const t=document.getElementById("g-sheet");l=new T({el:t,handle:document.getElementById("g-sheet-handle"),avail:()=>window.innerHeight-48}),l.enable(!0),document.getElementById("g-sheet-open").addEventListener("click",()=>l.set("half")),document.getElementById("g-sheet-close").addEventListener("click",()=>l.set("closed"))}f(v);v();
