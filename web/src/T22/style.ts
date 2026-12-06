// Styles of the T22 Drivers pane (injected once). T26: every value comes from the
// design tokens (web/src/design/tokens.css); the flow parts use the semantic colours.
export const PANE_CSS = `
.kc-t22 { display: flex; flex-direction: column; height: 100%; font-size: var(--kc-fs-sm, 12px); }
.kc-t22-bar { display: flex; gap: var(--kc-space-3, 6px); padding: var(--kc-space-4, 8px) var(--kc-space-5, 12px); border-bottom: 1px solid var(--kc-border-subtle); }
.kc-t22-search { flex: 1; min-width: 0; min-height: 32px; background: var(--kc-surface-sunken); color: var(--kc-text-primary); border: 1px solid var(--kc-border-subtle); border-radius: var(--kc-radius-sm, 6px); padding: 0 var(--kc-space-4, 8px); font: var(--kc-fs-sm, 12px) var(--kc-font-mono, monospace); }
.kc-t22-search::placeholder { color: var(--kc-text-muted); }
.kc-t22-search:hover { border-color: var(--kc-border-strong); }
.kc-t22-btn { min-height: 30px; background: var(--kc-surface-sunken); color: var(--kc-text-primary); border: 1px solid var(--kc-border-subtle); border-radius: var(--kc-radius-sm, 6px); padding: 0 var(--kc-space-4, 8px); cursor: pointer; font: var(--kc-weight-medium, 500) var(--kc-fs-xs, 11px) var(--kc-font-ui, sans-serif); }
.kc-t22-btn:hover { background: var(--kc-surface-hover); border-color: var(--kc-border-strong); }
.kc-t22-btn:active { transform: scale(0.97); }
.kc-t22-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.kc-t22-body { flex: 1; overflow: auto; padding: var(--kc-space-5, 12px) var(--kc-space-6, 16px) var(--kc-space-8, 24px); }
.kc-t22-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
.kc-t22-head .kc-t22-btn { margin-left: auto; }
.kc-t22-title { margin: 2px 0; font: var(--kc-weight-semibold, 600) var(--kc-fs-lg, 15px) var(--kc-font-mono, monospace); word-break: break-all; }
.kc-t22-sub { color: var(--kc-text-muted); font: var(--kc-fs-xs, 11px) var(--kc-font-mono, monospace); margin: 2px 0 4px; word-break: break-all; width: 100%; }
.kc-t22-sec { margin-top: var(--kc-space-6, 16px); }
.kc-t22-sec h3 { margin: 0 0 var(--kc-space-3, 6px); font: var(--kc-weight-semibold, 600) var(--kc-fs-xs, 11px) var(--kc-font-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.07em; color: var(--kc-text-muted); }
.kc-t22-rows { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; margin: 0; padding: var(--kc-space-4, 8px) var(--kc-space-5, 12px); background: var(--kc-surface-sunken); border-radius: var(--kc-radius-md, 10px); }
.kc-t22-rows dt { color: var(--kc-text-muted); }
.kc-t22-rows dd { margin: 0; font-family: var(--kc-font-mono, monospace); word-break: break-all; }
.kc-t22-items { list-style: none; margin: 0; padding: 0; }
.kc-t22-items li { padding: 2px 0; display: flex; flex-wrap: wrap; gap: 0 6px; align-items: baseline; }
.kc-t22-items .kc-link, .kc-t22-mono { font-family: var(--kc-font-mono, monospace); }
.kc-t22-detail { color: var(--kc-text-muted); font-size: var(--kc-fs-xs, 11px); margin-left: auto; }
.kc-t22-strings { list-style: none; margin: 2px 0 0; padding: 0 0 0 8px; }
.kc-t22-empty, .kc-t22-hint { color: var(--kc-text-muted); margin: 4px 0; }
.kc-t22-hint { font-size: var(--kc-fs-xs, 11px); margin-top: 10px; }
.kc-t22-gap { color: var(--kc-warn); margin: 4px 0; }
.kc-t22-match { width: 100%; padding-left: 10px; color: var(--kc-text-muted); }
.kc-t22-off { opacity: 0.55; }
.kc-t22-tree { margin-bottom: 8px; }
.kc-t22-part { margin: var(--kc-space-4, 8px) 0; padding: var(--kc-space-3, 6px) var(--kc-space-5, 12px); border-left: 4px solid var(--kc-border-strong); background: var(--kc-surface-sunken); border-radius: 0 var(--kc-radius-md, 10px) var(--kc-radius-md, 10px) 0; }
.kc-t22-part.reg { border-color: var(--kc-success); }
.kc-t22-part.core { border-color: var(--kc-text-link); }
.kc-t22-part.match { border-color: var(--kc-warn); }
.kc-t22-part.probe { border-color: var(--kc-road-out, #f08a4b); }
.kc-t22-part-title { font: var(--kc-weight-semibold, 600) var(--kc-fs-xs, 11px) var(--kc-font-ui, sans-serif); color: var(--kc-text-secondary); margin-bottom: 2px; text-transform: uppercase; letter-spacing: 0.05em; }
.kc-t22-steps { list-style: none; margin: 0; padding: 0; }
.kc-t22-step { display: flex; flex-wrap: wrap; gap: 0 6px; align-items: baseline; padding: 1px 0 1px 16px; position: relative; font-family: var(--kc-font-mono, monospace); }
.kc-t22-step::before { content: "\\2193"; position: absolute; left: 0; color: var(--kc-text-muted); }
.kc-t22-step:first-child::before { content: "\\2022"; }
.kc-t22-step.kc-t22-dashed::before { content: "\\21E3"; color: var(--kc-unconfirmed); }
.kc-t22-step.kc-t22-callback::before { content: "\\21AF"; color: var(--kc-unconfirmed); }
.kc-t22-step.kc-t22-cur { background: var(--kc-accent-soft); border-radius: var(--kc-radius-xs, 4px); box-shadow: inset 3px 0 0 var(--kc-accent); }
.kc-t22-cur-link { font-weight: 700; }
`;
