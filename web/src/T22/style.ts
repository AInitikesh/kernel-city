// Styles of the T22 Drivers pane (injected once; uses T5's CSS variables).
export const PANE_CSS = `
.kc-t22 { display: flex; flex-direction: column; height: 100%; font-size: 12px; }
.kc-t22-bar { display: flex; gap: 6px; padding: 6px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); }
.kc-t22-search { flex: 1; min-width: 0; background: rgba(0,0,0,0.25); color: inherit; border: 1px solid rgba(255,255,255,0.15); border-radius: 4px; padding: 3px 6px; font: 12px var(--kc-mono, monospace); }
.kc-t22-btn { background: rgba(255,255,255,0.06); color: inherit; border: 1px solid rgba(255,255,255,0.15); border-radius: 4px; padding: 2px 8px; cursor: pointer; font-size: 11px; }
.kc-t22-btn:hover { background: rgba(255,255,255,0.12); }
.kc-t22-body { flex: 1; overflow: auto; padding: 8px 12px 16px; }
.kc-t22-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
.kc-t22-head .kc-t22-btn { margin-left: auto; }
.kc-t22-title { margin: 2px 0; font: 600 14px var(--kc-mono, monospace); word-break: break-all; }
.kc-t22-sub { color: var(--kc-dim, #8a93a6); font: 11px var(--kc-mono, monospace); margin: 2px 0 4px; word-break: break-all; width: 100%; }
.kc-t22-sec { margin-top: 12px; }
.kc-t22-sec h3 { margin: 0 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--kc-dim, #8a93a6); }
.kc-t22-rows { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; margin: 0; }
.kc-t22-rows dt { color: var(--kc-dim, #8a93a6); }
.kc-t22-rows dd { margin: 0; font-family: var(--kc-mono, monospace); word-break: break-all; }
.kc-t22-items { list-style: none; margin: 0; padding: 0; }
.kc-t22-items li { padding: 2px 0; display: flex; flex-wrap: wrap; gap: 0 6px; align-items: baseline; }
.kc-t22-items .kc-link, .kc-t22-mono { font-family: var(--kc-mono, monospace); }
.kc-t22-detail { color: var(--kc-dim, #8a93a6); font-size: 11px; margin-left: auto; }
.kc-t22-strings { list-style: none; margin: 2px 0 0; padding: 0 0 0 8px; }
.kc-t22-empty, .kc-t22-hint { color: var(--kc-dim, #8a93a6); margin: 4px 0; }
.kc-t22-hint { font-size: 11px; margin-top: 10px; }
.kc-t22-gap { color: #e0a060; margin: 4px 0; }
.kc-t22-match { width: 100%; padding-left: 10px; color: var(--kc-dim, #8a93a6); }
.kc-t22-off { opacity: 0.55; }
.kc-t22-tree { margin-bottom: 8px; }
.kc-t22-part { margin: 6px 0; padding: 4px 8px; border-left: 3px solid rgba(255,255,255,0.15); }
.kc-t22-part.reg { border-color: #7fc97f; }
.kc-t22-part.core { border-color: #8fb8ff; }
.kc-t22-part.match { border-color: #e6c35c; }
.kc-t22-part.probe { border-color: #f08a4b; }
.kc-t22-part-title { font-size: 11px; color: var(--kc-dim, #8a93a6); margin-bottom: 2px; }
.kc-t22-steps { list-style: none; margin: 0; padding: 0; }
.kc-t22-step { display: flex; flex-wrap: wrap; gap: 0 6px; align-items: baseline; padding: 1px 0 1px 14px; position: relative; font-family: var(--kc-mono, monospace); }
.kc-t22-step::before { content: "\\2193"; position: absolute; left: 0; color: var(--kc-dim, #8a93a6); }
.kc-t22-step:first-child::before { content: "\\2022"; }
.kc-t22-step.kc-t22-dashed::before { content: "\\21E3"; color: #f08a4b; }
.kc-t22-step.kc-t22-callback::before { content: "\\21AF"; color: #b39ddb; }
.kc-t22-step.kc-t22-cur { background: rgba(143,184,255,0.15); border-radius: 3px; }
.kc-t22-cur-link { font-weight: 700; }
`;
