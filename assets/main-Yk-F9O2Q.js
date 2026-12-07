const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./slot-BqjZlzOu.js","./overlay-CCV6B6We.js","./theme-Cqo_cGBU.js","./theme-DV0G6ZdF.css","./roads-8BaR5yFp.js","./slot-DY0GL9Mv.js","./slot-BZwtNDVS.js","./slot-BJcSAeWq.js","./slot-C9B8pGHY.js","./slot-lUYuvUDA.js","./slot-Bu6ue0G2.js","./slot-BE7cgS0R.js","./model-B9Ho9t_J.js","./slot-CKWZi-xh.js","./slot-Bk0FjtZT.js","./slot-D6jQzgFB.js","./srcpack-B_5iF15h.js"])))=>i.map(i=>d[i]);
var Fd=Object.defineProperty;var zd=(i,t,e)=>t in i?Fd(i,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):i[t]=e;var w=(i,t,e)=>zd(i,typeof t!="symbol"?t+"":t,e);import{i as Bd,l as Hd,d as Oe,B as Gd,o as Do,c as Vd,e as Wd,f as Io,g as Xd,h as ch,j as mn,t as Ge}from"./theme-Cqo_cGBU.js";Bd();const cs=document.getElementById("kc-boot"),Vr=document.getElementById("kc-boot-msg"),us=document.getElementById("app");function hh(){!cs||cs.classList.contains("is-done")||requestAnimationFrame(()=>requestAnimationFrame(()=>{cs.classList.add("is-done"),setTimeout(()=>cs.remove(),600)}))}function _l(){var t;if(!us)return;if(us.querySelector(".kc-shell"))return hh();const i=(t=us.textContent)==null?void 0:t.trim();i&&Vr&&(Vr.textContent=i,Vr.classList.toggle("is-error",/fail|error/i.test(i)))}cs&&us?(_l(),new MutationObserver(_l).observe(us,{childList:!0,characterData:!0,subtree:!1})):hh();const $d="modulepreload",Yd=function(i,t){return new URL(i,t).href},vl={},Lt=function(t,e,n){let s=Promise.resolve();if(e&&e.length>0){let a=function(h){return Promise.all(h.map(d=>Promise.resolve(d).then(u=>({status:"fulfilled",value:u}),u=>({status:"rejected",reason:u}))))};const o=document.getElementsByTagName("link"),l=document.querySelector("meta[property=csp-nonce]"),c=(l==null?void 0:l.nonce)||(l==null?void 0:l.getAttribute("nonce"));s=a(e.map(h=>{if(h=Yd(h,n),h in vl)return;vl[h]=!0;const d=h.endsWith(".css"),u=d?'[rel="stylesheet"]':"";if(!!n)for(let y=o.length-1;y>=0;y--){const m=o[y];if(m.href===h&&(!d||m.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${h}"]${u}`))return;const g=document.createElement("link");if(g.rel=d?"stylesheet":$d,d||(g.as="script"),g.crossOrigin="",g.href=h,c&&g.setAttribute("nonce",c),document.head.appendChild(g),d)return new Promise((y,m)=>{g.addEventListener("load",y),g.addEventListener("error",()=>m(new Error(`Unable to preload CSS for ${h}`)))})}))}function r(a){const o=new Event("vite:preloadError",{cancelable:!0});if(o.payload=a,window.dispatchEvent(o),!o.defaultPrevented)throw a}return s.then(a=>{for(const o of a||[])o.status==="rejected"&&r(o.reason);return t().catch(r)})},mi={city:"City (3D)",map:"Map (2D)",graph:"Call graph"},qd=1;function ci(i,t){return i.contract!==t||typeof i.schema_version!="string"?!1:Number(i.schema_version.split(".")[0])===qd}class dh{constructor(t){w(this,"tree");w(this,"layout");w(this,"symbolsDoc");w(this,"callsDoc");w(this,"source");w(this,"files",new Map);w(this,"dirs",new Map);w(this,"syms",new Map);w(this,"symsByFile",new Map);w(this,"out",new Map);w(this,"in",new Map);w(this,"childDirs",new Map);w(this,"childFiles",new Map);w(this,"confirmed",new Map);w(this,"gen",0);var e,n;if(!ci(t.tree,"tree"))throw new Error("tree document: wrong contract or major version");if(!ci(t.layout,"layout"))throw new Error("layout document: wrong contract or major version");if(t.symbols&&!ci(t.symbols,"symbols"))throw new Error("symbols document: incompatible");if(t.calls&&!ci(t.calls,"calls"))throw new Error("calls document: incompatible");this.tree=t.tree,this.layout=t.layout,this.symbolsDoc=t.symbols,this.callsDoc=t.calls,this.source=t.source;for(const s of t.tree.files)this.files.set(s.path,s),Ki(this.childFiles,s.dir,s.path);for(const s of t.tree.dirs){this.dirs.set(s.path,s);const r=_s(s.path);r!==null&&Ki(this.childDirs,r,s.path)}for(const s of((e=t.symbols)==null?void 0:e.symbols)??[])this.syms.set(s.id,s),Ki(this.symsByFile,s.file,s);for(const s of this.symsByFile.values())s.sort((r,a)=>r.start_line-a.start_line);for(const s of((n=t.calls)==null?void 0:n.edges)??[])Ki(this.out,s.caller,s),s.callee&&Ki(this.in,s.callee,s)}get kernel(){return this.tree.kernel}get generation(){return this.gen}touch(){this.gen++}confirmEdges(t){let e=0;for(const s of t){if(s.confidence!=="confirmed"||!s.callee)continue;const r=xl(s);this.confirmed.has(r)||(this.confirmed.set(r,s),e++)}if(!e)return 0;let n=0;for(const s of this.edgeMaps())for(const r of s.values())n+=this.applyConfirmed(r);return n&&this.touch(),n}confirmedEdges(){return[...this.confirmed.values()]}edgeMaps(){return[this.out,this.in]}applyConfirmed(t){if(!this.confirmed.size)return 0;let e=0;for(let n=0;n<t.length;n++){const s=t[n];if(s.confidence!=="unconfirmed")continue;const r=this.confirmed.get(xl(s));r&&(t[n]={...s,confidence:"confirmed",confirmed_by:r.confirmed_by},e++)}return e}get build(){var t,e;return((t=this.symbolsDoc)==null?void 0:t.build)??((e=this.callsDoc)==null?void 0:e.build)}file(t){return this.files.get(t)}dir(t){return this.dirs.get(t)}symbol(t){return this.syms.get(t)}hasPath(t){return this.files.has(t)||this.dirs.has(t)}allFiles(){return this.tree.files}allDirs(){return this.tree.dirs}allSymbols(){var t;return((t=this.symbolsDoc)==null?void 0:t.symbols)??[]}symbolsInFile(t){return this.symsByFile.get(t)??[]}callees(t){return this.out.get(t)??[]}callers(t){return this.in.get(t)??[]}subdirs(t){return this.childDirs.get(t)??[]}filesIn(t){return this.childFiles.get(t)??[]}maintainers(t){var s,r;const e=((s=this.files.get(t))==null?void 0:s.maintainers)??((r=this.dirs.get(t))==null?void 0:r.maintainers)??[],n=this.tree.maintainers??[];return e.map(a=>n[a]).filter(a=>!!a)}fileCallStats(t){const e=this.symbolsInFile(t);let n=0,s=0,r=0;for(const a of e)n+=this.callees(a.id).length,s+=this.callers(a.id).filter(o=>{var l;return((l=this.syms.get(o.caller))==null?void 0:l.file)!==t}).length,a.exported&&r++;return{functions:e.length,callsOut:n,callsIn:s,exported:r}}}function xl(i){return`${i.caller}|${i.callee??""}|${i.kind}`}function _s(i){const t=i.lastIndexOf("/");return t<0?null:i.slice(0,t)}function xr(i){return i.slice(i.lastIndexOf("/")+1)}function Ki(i,t,e){const n=i.get(t);n?n.push(e):i.set(t,[e])}async function jd(){const[i,t,e,n]=await Promise.all([Lt(()=>import("./tree.sample-895ofpBv.js"),[],import.meta.url),Lt(()=>import("./layout.sample-Blwiny4Z.js"),[],import.meta.url),Lt(()=>import("./symbols.sample-CN6JcbKw.js"),[],import.meta.url),Lt(()=>import("./calls.sample-D1L0pFfN.js"),[],import.meta.url)]);return{tree:i.default,layout:t.default,symbols:e.default,calls:n.default,source:"fixtures"}}const Kd={view:"city",selection:null,hover:null,pane:null,inspector:!0,overlays:{},palette:!1,help:!1};class Zd{constructor(t={}){w(this,"s");w(this,"listeners",new Set);this.s={...Kd,...t}}get(){return this.s}set(t){const e=this.s,n={...e,...t};let s=!1;for(const r of Object.keys(t))Jd(e[r],n[r])||(s=!0);if(s){this.s=n;for(const r of[...this.listeners])r(n,e)}}subscribe(t){return this.listeners.add(t),()=>this.listeners.delete(t)}}function Wr(i,t){return i===t?!0:!i||!t||i.kind!==t.kind?!1:i.kind==="symbol"?i.id===t.id:i.path===t.path}function Jd(i,t){return i===t?!0:i&&t&&typeof i=="object"&&typeof t=="object"?JSON.stringify(i)===JSON.stringify(t):!1}const Oi=40;function Qd(i,t){return i?i.kind==="file"?eu(i.path,t):i.kind==="dir"?nu(i.path,t):iu(i.id,t):tu(t)}function tu(i){return{kind:"none",title:"Nothing selected",subtitle:"Click a building, or press Ctrl+K to search.",sections:[{title:"Top-level districts",items:i.allDirs().filter(e=>_s(e.path)===null).map(e=>({text:e.path+"/",detail:`${e.files} files`,link:{kind:"dir",path:e.path}}))}]}}function Uo(i){return{kind:"missing",title:"Not in the data",subtitle:i,sections:[]}}function eu(i,t){const e=t.file(i);if(!e)return Uo(i);const s=[{title:"File",rows:[{label:"Directory",value:e.dir+"/",link:{kind:"dir",path:e.dir}},{label:"Lines",value:e.lines.toLocaleString("en-US")},{label:"Bytes",value:e.bytes.toLocaleString("en-US")},{label:"Language",value:e.language}]}];if(e.kbuild){const a=[];if(e.kbuild.object&&a.push({label:"Object",value:e.kbuild.object}),e.kbuild.condition&&a.push({label:"Condition",value:e.kbuild.condition}),e.kbuild.makefile){const o=e.kbuild.makefile;a.push({label:"Makefile",value:o,link:t.file(o)?{kind:"file",path:o}:void 0})}a.length&&s.push({title:"Kbuild",rows:a})}s.push(uh(i,t));const r=t.symbolsInFile(i);if(t.symbolsDoc){const a=t.fileCallStats(i);s.push({title:`Functions (${r.length})`,rows:r.length?[{label:"Exported",value:String(a.exported)},{label:"Calls out",value:String(a.callsOut)},{label:"Called from other files",value:String(a.callsIn)}]:void 0,items:r.slice(0,Oi).map(o=>({text:o.name+"()",detail:`${o.start_line}-${o.end_line}`,link:{kind:"symbol",id:o.id},tag:o.exported?"exported":void 0})),more:Math.max(0,r.length-Oi),empty:"No functions in the symbol data for this file."})}return{kind:"file",title:xr(i),subtitle:i,sections:s}}function nu(i,t){const e=t.dir(i);if(!e)return Uo(i+"/");const n=_s(i),s=[{label:"Files",value:e.files.toLocaleString("en-US")},{label:"Lines",value:e.lines.toLocaleString("en-US")}];n!==null&&t.dir(n)&&s.unshift({label:"Parent",value:n+"/",link:{kind:"dir",path:n}});const r=[{title:"District",rows:s}],a=t.subdirs(i);a.length&&r.push({title:`Subdirectories (${a.length})`,items:a.map(l=>{var c;return{text:xr(l)+"/",detail:`${((c=t.dir(l))==null?void 0:c.files)??0} files`,link:{kind:"dir",path:l}}})}),r.push(uh(i,t));const o=t.filesIn(i).map(l=>t.file(l)).sort((l,c)=>c.lines-l.lines);return r.push({title:`Largest files (${o.length} here)`,items:o.slice(0,15).map(l=>({text:xr(l.path),detail:`${l.lines} lines`,link:{kind:"file",path:l.path}})),more:Math.max(0,o.length-15)}),{kind:"dir",title:i+"/",subtitle:"district",sections:r}}function iu(i,t){const e=t.symbol(i);if(!e)return Uo(i);const n=[{label:"File",value:e.file,link:{kind:"file",path:e.file}},{label:"Lines",value:`${e.start_line}-${e.end_line} (${e.end_line-e.start_line+1})`},{label:"Linkage",value:[e.static?"static":"global",e.inline?"inline":""].filter(Boolean).join(", ")},{label:"Exported",value:e.exported??"no"}];e.kernel_doc!==void 0&&n.push({label:"kernel-doc",value:e.kernel_doc?"yes":"no"});const s=e.language==="asm";e.language&&n.push({label:"Language",value:s?"assembly":"C"});const r=[{title:s?"Assembly":"Function",rows:n}],a=t.callers(i);r.push({title:`Callers (${a.length})`,items:a.slice(0,Oi).map(l=>{const c=t.symbol(l.caller);return{text:((c==null?void 0:c.name)??l.caller)+((c==null?void 0:c.language)==="asm"?"":"()"),detail:`${l.file}:${l.line}`,link:c?{kind:"symbol",id:c.id}:void 0,tag:yl(l.kind,l.confidence,l.source,l.confirmed_by)}}),more:Math.max(0,a.length-Oi),empty:t.callsDoc?"No callers in the call data.":"No call data loaded."});const o=t.callees(i);return r.push({title:`Calls (${o.length})`,items:o.slice(0,Oi).map(l=>{const c=l.callee?t.symbol(l.callee):void 0;return{text:l.callee_name+((c==null?void 0:c.language)==="asm"?"":"()"),detail:l.via?`via .${l.via.field}${l.via.table?" of "+l.via.table:""}`:`line ${l.line}`,link:c?{kind:"symbol",id:c.id}:void 0,tag:yl(l.kind,l.confidence,l.source,l.confirmed_by)}}),more:Math.max(0,o.length-Oi),empty:t.callsDoc?"No calls in the call data.":"No call data loaded."}),{kind:"symbol",title:e.name+(s?"":"()"),subtitle:e.signature??e.id,sections:r}}function yl(i,t,e,n){if(i==="indirect")return t==="unconfirmed"?"indirect, unconfirmed":n!=null&&n.startsWith("trace:")?`indirect, confirmed by ${n}`:"indirect";if(e==="objdump")return"from vmlinux"}function uh(i,t){const e=t.maintainers(i);return{title:`Maintainers (${e.length} sections)`,items:e.slice(0,8).map(n=>({text:n.title,detail:[n.status,(n.maintainers??[]).map(s=>s.name).join(", ")].filter(Boolean).join(" | ")})),more:Math.max(0,e.length-8),empty:"No MAINTAINERS section matches."}}function su(i,t,e){var s,r,a;i.replaceChildren();const n=tt("header","kc-insp-head");n.append(tt("h2","kc-insp-title",t.title)),t.subtitle&&n.append(tt("div","kc-insp-sub",t.subtitle)),i.append(n);for(const o of t.sections){const l=tt("section","kc-insp-sec");if(l.append(tt("h3","",o.title)),(s=o.rows)!=null&&s.length){const c=tt("dl","kc-insp-rows");for(const h of o.rows){c.append(tt("dt","",h.label));const d=tt("dd","");d.append(h.link?Sl(h.value,h.link,e):document.createTextNode(h.value)),c.append(d)}l.append(c)}if((r=o.items)!=null&&r.length){const c=tt("ul","kc-insp-items");for(const h of o.items){const d=tt("li","");d.append(h.link?Sl(h.text,h.link,e):tt("span","kc-insp-text",h.text)),h.tag&&d.append(tt("span","kc-tag",h.tag)),h.detail&&d.append(tt("span","kc-insp-detail",h.detail)),c.append(d)}l.append(c)}else!((a=o.rows)!=null&&a.length)&&o.empty&&l.append(tt("p","kc-insp-empty",o.empty));o.more&&l.append(tt("p","kc-insp-empty",`and ${o.more} more`)),i.append(l)}}function Sl(i,t,e){const n=tt("a","kc-link",i);return n.href="#",n.addEventListener("click",s=>{s.preventDefault(),e(t)}),n}function tt(i,t,e){const n=document.createElement(i);return t&&(n.className=t),e!==void 0&&(n.textContent=e),n}function fh(i){const t=i.split("+").map(s=>s.trim());let e=t.pop()??"";e===""&&t.length&&(t.pop(),e="+");const n=t.map(s=>s.toLowerCase());return{key:ph(e),mod:n.includes("ctrl")||n.includes("mod")||n.includes("cmd")||n.includes("meta"),alt:n.includes("alt")||n.includes("option"),shift:n.includes("shift")}}function ph(i){const t=i.toLowerCase();return t==="esc"?"escape":t==="space"?" ":t}function ru(i,t){return!(ph(t.key)!==i.key||!!(t.ctrlKey||t.metaKey)!==i.mod||!!t.altKey!==i.alt||!(i.key.length===1&&!/[a-z0-9]/.test(i.key))&&!!t.shiftKey!==i.shift)}function au(i=typeof navigator<"u"?navigator.platform:""){return/mac|iphone|ipad/i.test(i)}const ou={escape:"Esc"," ":"Space",arrowleft:"Left",arrowright:"Right",arrowup:"Up",arrowdown:"Down",enter:"Enter"};function Zi(i,t=au()){const e=fh(i),n=[];e.mod&&n.push(t?"Cmd":"Ctrl"),e.alt&&n.push(t?"Option":"Alt"),e.shift&&n.push("Shift");const s=e.key;return n.push(ou[s]??(s.length===1?s.toUpperCase():s[0].toUpperCase()+s.slice(1))),n.join("+")}function lu(i){if(!i||typeof i.tagName!="string")return!1;const t=i,e=t.tagName.toLowerCase();return e==="input"||e==="textarea"||e==="select"||t.isContentEditable===!0}function Ml(i,t){const e=i.toLowerCase(),n=t.toLowerCase();if(!e)return 0;const s=n.indexOf(e),r=n.lastIndexOf("/")+1;if(s>=0){let c=1e3-s-(n.length-e.length)*.5;return s===r?c+=300:s>=r&&(c+=150),(s===0||bl(n[s-1]))&&(c+=100),(n.length===e.length||n.slice(r)===e)&&(c+=400),c}let a=0,o=0,l=0;for(let c=0;c<e.length;c++){const h=e[c];let d=-1;for(let u=o;u<n.length;u++)if(n[u]===h){d=u;break}if(d<0)return-1;l=d===o&&c>0?l+1:0,a+=1+l*3,(d===0||bl(n[d-1]))&&(a+=5),d>=r&&(a+=2),a-=Math.min(d-o,10)*.2,o=d+1}return a-n.length*.05}function bl(i){return i==="/"||i==="_"||i==="-"||i==="."||i===" "||i===":"}function cu(i,t,e){const n=[];for(const s of t)n.push({kind:"command",label:s.title,detail:s.key??"",command:s});for(const s of i.allDirs())n.push({kind:"dir",label:s.path+"/",detail:`${s.files} files, ${s.lines} lines`,sel:{kind:"dir",path:s.path}});for(const s of i.allFiles())n.push({kind:"file",label:s.path,detail:`${s.lines} lines`,sel:{kind:"file",path:s.path}});for(const s of e??i.allSymbols())n.push({kind:"symbol",label:s.name+"()",detail:`${s.file}:${s.start_line}`,sel:{kind:"symbol",id:s.id}});return n}function hu(i,t,e=50){let n=t.trim(),s=null;if(n.startsWith(">")?(s=["command"],n=n.slice(1).trim()):n.startsWith("@")?(s=["symbol"],n=n.slice(1).trim()):n.startsWith("/")&&(s=["file","dir"],n=n.slice(1).trim()),!n)return(s?i.filter(l=>s.includes(l.kind)):i.filter(l=>l.kind==="command")).slice(0,e);const r=n.split(/\s+/),a=[];for(const o of i){if(s&&!s.includes(o.kind)||o.kind==="command"&&o.command.enabled&&!o.command.enabled())continue;const l=o.kind==="symbol"?o.label.slice(0,-2):o.kind==="dir"?o.label.slice(0,-1):o.label;let c=0;for(const h of r){let d=Ml(h,l);if(o.kind==="symbol"&&(d=Math.max(d,Ml(h,o.detail)*.5)),d<0){c=-1;break}c+=d}c<0||((o.kind==="symbol"||o.kind==="file")&&(o.kind==="symbol"?l:xr(l)).toLowerCase()===n.toLowerCase()&&(c+=500),a.push({item:o,score:c}))}return a.sort((o,l)=>l.score-o.score||o.item.label.localeCompare(l.item.label)),a.slice(0,e).map(o=>o.item)}const du=["city","map","graph"];function uu(i){var n;const t=new URLSearchParams;i.view&&t.set("view",i.view);const e=i.selection;return(e==null?void 0:e.kind)==="file"?t.set("file",e.path):(e==null?void 0:e.kind)==="dir"?t.set("dir",e.path):(e==null?void 0:e.kind)==="symbol"&&t.set("sym",e.id),i.pane&&t.set("pane",i.pane),(n=i.overlays)!=null&&n.length&&t.set("overlays",[...i.overlays].sort().join(",")),"#"+t.toString().replace(/%2F/gi,"/").replace(/%3A/gi,":").replace(/%2C/gi,",")}function El(i,t){const e=new URLSearchParams(i.replace(/^#/,"")),n={selection:null},s=e.get("view");s&&du.includes(s)&&(n.view=s);const r=e.get("file"),a=e.get("dir"),o=e.get("sym");o&&t("symbol",o)?n.selection={kind:"symbol",id:o}:r&&t("file",r)?n.selection={kind:"file",path:r}:a&&t("dir",a)&&(n.selection={kind:"dir",path:a});const l=e.get("pane");l&&(n.pane=l);const c=e.get("overlays");return c&&(n.overlays=c.split(",").filter(Boolean)),n}const fu=["ainitikesh.github.io"],pu={service:"https://abacus.jasoncameron.dev",namespace:"kernel-city-ainitikesh",key:"visitors"},wl={hosts:fu,visitor_counter:pu},mh="kc-visited";function mu(i,t){var n;if(i.webdriver)return null;if(!t.includes(i.hostname))return"get";let e=!1;try{e=((n=i.storage)==null?void 0:n.getItem(mh))==="1"}catch{e=!0}return e?"get":"hit"}function Xr(i){return`${i.toLocaleString("en-US")} ${i===1?"visitor":"visitors"}`}async function gu(i,t=wl.visitor_counter,e=wl.hosts??[],n=5e3){var o;if(!(t!=null&&t.service)||!t.namespace||!t.key)return null;const s=mu(i,e);if(!s)return null;const r=new AbortController,a=setTimeout(()=>r.abort(),n);try{const l=`${t.service.replace(/\/$/,"")}/${s}/${encodeURIComponent(t.namespace)}/${encodeURIComponent(t.key)}`,c=await i.fetch(l,{signal:r.signal,cache:"no-store"});if(!c.ok)return null;const h=await c.json(),d=typeof h.value=="number"&&Number.isFinite(h.value)?h.value:null;if(d!==null&&s==="hit")try{(o=i.storage)==null||o.setItem(mh,"1")}catch{}return d}catch{return null}finally{clearTimeout(a)}}function _u(){let i=null;try{i=window.localStorage}catch{i=null}return{hostname:location.hostname,webdriver:!!navigator.webdriver,storage:i,fetch:window.fetch.bind(window)}}const Tl="https://buymeacoffee.com/ernitikeshv";function Rs(i,t){if(!i)return null;if(i.kind==="dir")return{kind:"dir",path:i.path};if(i.kind==="file")return{kind:"file",path:i.path};const e=t.symbol(i.id);return e?{kind:"file",path:e.file}:null}function vu(i,t){var n;if(!i)return null;if(i.kind==="symbol"){const s=t.symbol(i.id);return s?{kind:"file",path:s.file}:null}const e=i.kind==="file"?((n=t.file(i.path))==null?void 0:n.dir)??_s(i.path):_s(i.path);return e!=null&&t.dir(e)?{kind:"dir",path:e}:null}class xu{constructor(t){w(this,"data");w(this,"store");w(this,"opts");w(this,"scenes",new Map);w(this,"panes",new Map);w(this,"overlays",new Map);w(this,"commands",[]);w(this,"active",null);w(this,"activePane",null);w(this,"sceneUnsubs",[]);w(this,"items",null);w(this,"paletteResults",[]);w(this,"paletteIdx",0);w(this,"disposers",[]);w(this,"visitorCount",null);w(this,"applyingHash",!1);w(this,"selectSeq",0);w(this,"names",null);w(this,"namesLoading",null);w(this,"sides",new Map);w(this,"openSide",null);w(this,"linkKeys",new Set);w(this,"extras",{});w(this,"historyMode",null);w(this,"el");w(this,"layout","desktop");w(this,"dockTab","info");w(this,"sheet");this.opts=t,this.data=t.data,this.store=new Zd;for(const[e,n]of Object.entries(t.scenes))this.scenes.set(e,n);for(const e of t.panes??[])this.panes.set(e.id,e);for(const e of t.overlays??[])this.overlays.set(e.id,e);this.build(),this.registerBuiltinCommands(),this.disposers.push(this.store.subscribe((e,n)=>this.onState(e,n))),this.bindKeys(),this.bindResize(),t.hash!==!1&&this.bindHash(),this.renderViews(),this.renderOverlays(),this.applyLayout(),this.mountScene(this.store.get().view),this.renderAll(),this.startStatsPoll()}select(t,e={}){const n=++this.selectSeq;if((t==null?void 0:t.kind)==="symbol"&&!this.data.symbol(t.id)&&this.opts.prepare){this.opts.prepare(t).then(()=>{n===this.selectSeq&&this.selectNow(t,e)},s=>this.toast("Could not load "+t.id+": "+String(s)));return}this.selectNow(t,e)}selectNow(t,e){this.store.set({selection:t}),e.focus&&this.focusSelection()}scene(){return this.active}overlay(t){return this.overlays.get(t)}overlayHost(){return this.el.host}refreshData(){var e,n;this.items=null;const t=this.store.get().selection;(e=this.active)==null||e.highlight(Rs(t,this.data)),this.renderAll(),(n=this.activePane)==null||n.show(t),this.store.get().palette&&this.runSearch()}hasView(t){return this.scenes.has(t)}pane(t){return this.panes.get(t)}registerLinkKeys(t){for(const e of t)this.linkKeys.add(e);typeof location<"u"&&(this.extras=this.readExtras(location.hash))}linkExtras(){return{...this.extras}}async navigate(t,e={}){const n=t.selection;if((n==null?void 0:n.kind)==="symbol"&&!this.data.symbol(n.id)&&this.opts.prepare)try{await this.opts.prepare(n)}catch{}(n==null?void 0:n.kind)==="symbol"&&!this.data.symbol(n.id)&&(t={...t,selection:null}),t.view&&!this.scenes.has(t.view)&&(t={...t,view:this.store.get().view}),t.pane&&!this.panes.has(t.pane)&&(t={...t,pane:this.store.get().pane}),t.overlays&&(t={...t,overlays:Object.fromEntries(Object.entries(t.overlays).filter(([s])=>this.overlays.has(s)))}),++this.selectSeq,e.extras!==void 0&&(this.extras=e.extras?{...e.extras}:{}),this.historyMode=e.history??null;try{if(this.store.set(t),this.opts.hash!==!1&&!this.applyingHash&&typeof location<"u"){const s=this.link();location.hash!==s&&(this.historyMode==="push"?history.pushState(null,"",s):history.replaceState(null,"",s))}}finally{this.historyMode=null}}readExtras(t){const e=new URLSearchParams(t.replace(/^#/,"")),n={};for(const s of this.linkKeys){const r=e.get(s);r!==null&&(n[s]=r)}return n}registerCommand(t){return this.commands.push(t),this.items=null,()=>{this.commands=this.commands.filter(e=>e!==t),this.items=null}}registerScene(t,e){const n=this.store.get().view===t;n&&this.unmountScene(),this.scenes.set(t,e),this.renderViews(),n&&this.mountScene(t)}registerPane(t){this.panes.set(t.id,t),t.key&&this.registerCommand(Al(this,t)),this.items=null}registerOverlay(t){this.overlays.set(t.id,t),t.key&&this.registerCommand(Rl(this,t)),this.renderOverlays()}destroy(){var t;this.unmountScene(),(t=this.activePane)==null||t.unmount();for(const e of this.disposers)e();this.el.root.remove()}build(){const t=tt("div","kc-shell");t.setAttribute("data-testid","kc-shell");const e=tt("header","kc-top ds-topbar"),n=tt("a","kc-brand");n.setAttribute("href","#"),n.setAttribute("aria-label","Kernel City: show the whole city");const s=tt("span","kc-brand-mark");s.innerHTML=Hd;const r=tt("span","kc-brand-words");r.append(tt("span","kc-brand-name","Kernel City"),tt("span","kc-brand-sub","developer mode")),n.append(s,r),n.addEventListener("click",It=>{var fe;It.preventDefault(),this.select(null),(fe=this.active)==null||fe.home()});const a=tt("nav","kc-crumbs");a.setAttribute("aria-label","Selection path");const o=tt("div","kc-views ds-seg");o.setAttribute("role","tablist"),o.setAttribute("aria-label","View");const l=tt("div","kc-top-actions"),c=tt("button","kc-search-btn ds-btn ds-btn--outline");c.setAttribute("aria-label","Search files, symbols, commands"),c.append(Oe("search",18),tt("span","kc-search-label","Search files, symbols, commands"),tt("kbd","",Zi("Ctrl+K"))),c.addEventListener("click",()=>this.openPalette(""));const h=tt("button","kc-theme-btn ds-icon-btn");h.addEventListener("click",()=>this.flipTheme());const d=tt("button","kc-icon-btn kc-help-btn ds-icon-btn");d.setAttribute("aria-label","Keyboard map"),d.dataset.tip="Keyboard map (?)",d.dataset.tipPos="end",d.append(Oe("keyboard")),d.addEventListener("click",()=>this.store.set({help:!0}));const u=tt("button","kc-menu-btn ds-icon-btn");u.setAttribute("aria-label","Menu: every action"),u.append(Oe("menu")),u.addEventListener("click",()=>this.store.set({help:!0}));const f=tt("a","kc-coffee-btn ds-icon-btn");f.href=Tl,f.target="_blank",f.rel="noopener noreferrer",f.setAttribute("aria-label","Buy me a coffee (opens buymeacoffee.com)"),f.dataset.tip="Buy me a coffee",f.dataset.tipPos="end",f.append(Oe("coffee"));const g=tt("span","kc-visitors");g.hidden=!0,g.setAttribute("role","status"),g.dataset.tip="Unique visitors to the public site",g.dataset.tipPos="end",l.append(g,c,f,h,d,u),gu(_u()).then(It=>{It!==null&&(this.visitorCount=It,g.replaceChildren(Oe("users",16),tt("span","",Xr(It))),g.setAttribute("aria-label",`${Xr(It)} so far`),g.hidden=!1,this.store.get().help&&this.renderHelp())}),e.append(n,a,o,l);const y=tt("main","kc-main"),m=tt("div","kc-scene");m.setAttribute("data-testid","kc-scene");const p=tt("div","kc-overlays");p.setAttribute("role","group"),p.setAttribute("aria-label","Overlays");const S=tt("div","kc-overlay-host");S.setAttribute("data-testid","kc-overlay-host");const A=tt("div","kc-dock");A.dataset.tab="info";const b=tt("div","kc-dock-head"),R=tt("button","ds-sheet__handle kc-dock-handle"),T=tt("div","kc-dock-tabs ds-seg");T.setAttribute("role","tablist"),T.setAttribute("aria-label","Panel");const _=tt("button","ds-icon-btn ds-icon-btn--sm kc-dock-close");_.setAttribute("aria-label","Close panel"),_.append(Oe("chevronDown",18)),_.addEventListener("click",()=>this.sheet.set("closed"));const M=tt("div","kc-dock-row");M.append(T,_),b.append(R,M);const D=tt("aside","kc-pane ds-panel");D.hidden=!0;const L=tt("header","kc-pane-head"),U=tt("span","kc-pane-title",""),O=tt("button","kc-icon-btn ds-icon-btn ds-icon-btn--sm");O.setAttribute("aria-label","Close pane"),O.dataset.tip="Close pane (Esc)",O.dataset.tipPos="end",O.append(Oe("close",16)),O.addEventListener("click",()=>this.store.set({pane:null})),L.append(U,O);const W=tt("div","kc-pane-body");D.append(L,W);const P=tt("aside","kc-inspector ds-panel");P.setAttribute("data-testid","kc-inspector");const V=tt("section","kc-dock-layers");V.setAttribute("aria-label","Overlays and legends"),A.append(b,D,P,V),y.append(m,A);const Y=tt("nav","kc-bottombar ds-bottombar");Y.setAttribute("aria-label","Views and panels");const G=tt("div","kc-bottom-views ds-seg");G.setAttribute("role","tablist"),G.setAttribute("aria-label","View");const nt=tt("button","kc-bottom-btn ds-btn");nt.append(Oe("layers"),tt("span","","Layers")),nt.addEventListener("click",()=>this.toggleDockTab("layers"));const X=tt("button","kc-bottom-btn ds-btn");X.append(Oe("info"),tt("span","","Details")),X.addEventListener("click",()=>this.toggleDockTab("info")),Y.append(G,nt,X);const Q=tt("footer","kc-status"),et={kernel:tt("span","kc-st"),data:tt("span","kc-st"),sel:tt("span","kc-st kc-st-grow"),hover:tt("span","kc-st kc-st-dim"),scene:tt("span","kc-st kc-st-dim")};Q.append(et.kernel,et.data,et.sel,et.hover,et.scene);const xt=tt("div","kc-modal kc-palette ds-scrim");xt.hidden=!0,xt.setAttribute("role","dialog"),xt.setAttribute("aria-modal","true"),xt.setAttribute("aria-label","Command palette");const Nt=tt("div","kc-modal-box ds-dialog"),j=tt("div","kc-palette-field"),at=tt("input","kc-palette-input ds-palette__input");at.placeholder="Type a file, a symbol (@name), a directory (/path) or a command (>)",at.setAttribute("aria-label","Search"),at.setAttribute("enterkeyhint","go"),at.autocomplete="off",at.spellcheck=!1,j.append(Oe("search",20),at);const yt=tt("ul","kc-palette-list ds-palette__list");yt.setAttribute("role","listbox"),yt.setAttribute("aria-label","Results"),Nt.append(j,yt),xt.append(Nt),xt.addEventListener("mousedown",It=>{It.target===xt&&this.store.set({palette:!1})}),at.addEventListener("input",()=>this.runSearch()),at.addEventListener("keydown",It=>this.paletteKey(It));const Et=tt("div","kc-modal kc-help ds-scrim");Et.hidden=!0,Et.setAttribute("role","dialog"),Et.setAttribute("aria-modal","true"),Et.setAttribute("aria-label","Keyboard map");const mt=tt("div","kc-modal-box ds-dialog"),kt=tt("header","ds-dialog__head"),oe=tt("h2","ds-dialog__title","Keyboard map"),Rt=tt("button","ds-icon-btn ds-icon-btn--sm");Rt.setAttribute("aria-label","Close"),Rt.append(Oe("close",16)),Rt.addEventListener("click",()=>this.store.set({help:!1})),kt.append(oe,Rt);const jt=tt("div","kc-help-body ds-dialog__body");mt.append(kt,jt),Et.append(mt),Et.addEventListener("mousedown",It=>{It.target===Et&&this.store.set({help:!1})});const Kt=tt("div","kc-toast ds-toast");Kt.setAttribute("role","status"),Kt.hidden=!0,t.append(e,y,Y,Q,xt,Et,Kt),this.opts.root.replaceChildren(t),this.el={root:t,crumbs:a,views:o,overlays:p,slot:m,host:S,pane:D,paneBody:W,paneTitle:U,insp:P,status:et,palette:xt,paletteInput:at,paletteList:yt,help:Et,helpBody:jt,toast:Kt,main:y,actions:l,dock:A,dockTabs:T,layers:V,bottomViews:G,themeBtn:h,helpTitle:oe,layersBtn:nt,infoBtn:X},this.sheet=new Gd({el:A,handle:R,dragArea:b,avail:()=>this.sheetAvail(),onSnap:()=>{this.renderDockTabs(),this.resizeScene()}}),this.renderThemeButton(),this.disposers.push(Do(()=>this.renderThemeButton()),()=>this.sheet.dispose())}sheetAvail(){var s,r;const t=typeof window<"u"?window.innerHeight:800,e=((s=this.el.root.querySelector(".kc-top"))==null?void 0:s.getBoundingClientRect().height)??52,n=((r=this.el.root.querySelector(".kc-bottombar"))==null?void 0:r.getBoundingClientRect().height)??60;return Math.max(160,t-e-n-8)}applyLayout(){const t=typeof window<"u"?window.innerWidth:1280,e=Xd(t||1280),n=e!==this.layout||!this.el.root.dataset.layout;this.layout=e,this.el.root.dataset.layout=e;const s=e==="phone";n?(this.placeSides(s),s?(this.el.layers.append(this.el.overlays,this.el.host),this.sheet.enable(!0),this.sheet.set(this.store.get().selection||this.store.get().pane?"peek":"closed")):(this.sheet.enable(!1),this.el.slot.append(this.el.overlays,this.el.host)),this.renderDockTabs(),this.renderHelpTitle(),this.resizeScene()):s&&this.sheet.render()}toggleDockTab(t){if(this.dockTab===t&&this.sheet.snap!=="closed"){this.sheet.set("closed");return}t==="info"&&!this.store.get().inspector&&this.store.set({inspector:!0}),this.setDockTab(t),this.sheet.openAtLeast(t==="info"&&this.store.get().selection?"peek":"half")}setDockTab(t){t==="pane"&&!this.activePane&&(t="info"),t.startsWith("side:")&&this.openSide!==t.slice(5)&&(t="info"),this.dockTab=t,this.el.dock.dataset.tab=t;for(const[e,n]of this.sides)n.p.el.classList.toggle("kc-side--tab",t==="side:"+e);this.renderDockTabs()}renderDockTabs(){var s;const t=[],e=this.openSide?this.sides.get(this.openSide):void 0;e&&t.push([`side:${e.p.id}`,e.p.title]),t.push(["info","Details"]),this.activePane&&t.push(["pane",this.activePane.title]),t.push(["layers","Layers"]),this.el.dockTabs.replaceChildren(...t.map(([r,a])=>{const o=tt("button","ds-seg__item kc-dock-tab");return o.setAttribute("role","tab"),o.setAttribute("aria-selected",String(r===this.dockTab)),o.textContent=a,o.addEventListener("click",()=>{this.setDockTab(r),this.sheet.openAtLeast("half")}),o}));const n=((s=this.sheet)==null?void 0:s.snap)!=="closed";this.el.layersBtn.setAttribute("aria-pressed",String(n&&this.dockTab==="layers")),this.el.infoBtn.setAttribute("aria-pressed",String(n&&(this.dockTab==="info"||this.dockTab==="pane")));for(const[r,a]of this.sides)a.btn.setAttribute("aria-pressed",String(this.openSide===r&&(this.layout!=="phone"||n&&this.dockTab==="side:"+r)))}registerPanel(t){const e=tt("button","kc-side-btn ds-btn ds-btn--outline");e.setAttribute("aria-label",t.title),e.dataset.tip=t.key?`${t.title} (${Zi(t.key)})`:t.title,e.dataset.tipPos="end",e.dataset.panel=t.id,t.key&&e.setAttribute("aria-keyshortcuts",t.key),t.icon&&e.append(t.icon()),e.append(tt("span","kc-side-label",t.title)),e.addEventListener("click",()=>this.togglePanel(t.id)),this.el.actions.insertBefore(e,this.el.actions.firstChild),t.el.classList.add("kc-side"),t.el.dataset.panel=t.id,t.el.hidden=!0,this.sides.set(t.id,{p:t,btn:e}),this.placeSides(this.layout==="phone"),this.renderDockTabs()}openPanel(){return this.openSide}showPanel(t,e={}){var s,r,a,o,l,c;if(t!==null&&!this.sides.has(t))return;const n=this.openSide;this.openSide=t;for(const[h,d]of this.sides)d.p.el.hidden=h!==t;this.layout==="phone"&&(t?(this.setDockTab(`side:${t}`),this.sheet.openAtLeast(e.atLeast??"peek")):this.dockTab.startsWith("side:")&&(this.setDockTab("info"),this.store.get().selection||this.sheet.set("closed"))),this.renderDockTabs(),this.resizeScene(),n!==t&&(n&&((a=(s=this.sides.get(n))==null?void 0:(r=s.p).onShow)==null||a.call(r,!1)),t&&((c=(o=this.sides.get(t))==null?void 0:(l=o.p).onShow)==null||c.call(l,!0)))}togglePanel(t){const e=this.layout==="phone"&&(this.sheet.snap==="closed"||this.dockTab!=="side:"+t);this.showPanel(this.openSide===t&&!e?null:t)}placeSides(t){for(const{p:e}of this.sides.values())t?this.el.dock.insertBefore(e.el,this.el.pane):this.el.main.insertBefore(e.el,this.el.main.firstChild)}flipTheme(){const t=Vd();this.toast(t==="dark"?"Neon night (dark theme)":"Bright daylight (light theme)")}renderThemeButton(){const t=Wd()==="dark",e=this.el.themeBtn,n=t?"Switch to the light theme":"Switch to the dark theme";e.setAttribute("aria-label",n),e.dataset.tip=n+" (Shift+L)",e.dataset.tipPos="end",e.replaceChildren(Oe(t?"sun":"moon"))}renderHelpTitle(){const t=this.layout==="phone"||typeof matchMedia=="function"&&matchMedia("(pointer: coarse)").matches;this.el.helpTitle.textContent=t?"Actions":"Keyboard map",this.el.help.setAttribute("aria-label",t?"Actions":"Keyboard map")}registerBuiltinCommands(){const t=()=>this.store.get(),e=n=>this.registerCommand(n);e({id:"palette",title:"Open command palette",key:"Ctrl+K",group:"General",global:!0,run:()=>this.openPalette("")}),e({id:"palette-slash",title:"Search files",key:"/",group:"General",run:()=>this.openPalette("")}),e({id:"help",title:"Show keyboard map",key:"?",group:"General",run:()=>this.store.set({help:!t().help})}),e({id:"escape",title:"Close dialog, or clear selection",key:"Escape",group:"General",global:!0,run:()=>{t().palette?this.store.set({palette:!1}):t().help?this.store.set({help:!1}):t().pane?this.store.set({pane:null}):this.store.set({selection:null})}}),["city","map","graph"].forEach((n,s)=>e({id:"view-"+n,title:"View: "+mi[n],key:String(s+1),group:"Views",enabled:()=>this.scenes.has(n),run:()=>this.setView(n)})),e({id:"focus",title:"Fly to selection",key:"F",group:"Navigate",enabled:()=>!!t().selection,run:()=>this.focusSelection()}),e({id:"home",title:"Show whole city",key:"H",group:"Navigate",run:()=>{var n;return(n=this.active)==null?void 0:n.home()}}),e({id:"up",title:"Go up (function, file, directory)",key:"U",group:"Navigate",enabled:()=>!!t().selection,run:()=>this.select(vu(t().selection,this.data),{focus:!0})}),e({id:"back",title:"Back",key:"Alt+ArrowLeft",group:"Navigate",run:()=>history.back()}),e({id:"forward",title:"Forward",key:"Alt+ArrowRight",group:"Navigate",run:()=>history.forward()}),e({id:"inspector",title:"Toggle inspector",key:"I",group:"Panels",run:()=>this.store.set({inspector:!t().inspector})}),e({id:"copy-link",title:"Copy link to this view",key:"C",group:"Panels",run:()=>this.copyLink()}),e({id:"theme",title:"Switch dark / light theme",key:"Shift+L",group:"Panels",run:()=>this.flipTheme()});for(const n of this.panes.values())e(Al(this,n));for(const n of this.overlays.values())e(Rl(this,n))}bindKeys(){const t=n=>{if(n.defaultPrevented||n.isComposing)return;const s=lu(n.target);for(const r of this.commands)if(r.key&&!(s&&!r.global)&&ru(fh(r.key),n)){if(r.id==="escape"&&e().palette&&s)return;if(!(r.enabled&&!r.enabled())){n.preventDefault(),r.run();return}}},e=()=>this.store.get();window.addEventListener("keydown",t),this.disposers.push(()=>window.removeEventListener("keydown",t))}onState(t,e){var n,s,r,a;if(t.view!==e.view&&(this.unmountScene(),this.mountScene(t.view),this.renderViews()),Wr(t.selection,e.selection)||((n=this.active)==null||n.highlight(Rs(t.selection,this.data)),this.renderCrumbs(),this.renderInspector(),(s=this.activePane)==null||s.show(t.selection),this.layout==="phone"&&t.selection&&this.sheet.snap==="closed"&&!t.palette&&(this.setDockTab(t.pane?"pane":"info"),this.sheet.set("peek"))),t.inspector!==e.inspector&&(this.el.insp.hidden=!t.inspector,this.resizeScene()),t.pane!==e.pane&&this.applyPane(t.pane),t.overlays!==e.overlays){for(const[o,l]of this.overlays){const c=!!t.overlays[o];c!==!!e.overlays[o]&&l.setEnabled(c,this)}this.renderOverlays()}t.palette!==e.palette&&(this.el.palette.hidden=!t.palette,t.palette&&(this.el.paletteInput.focus(),this.el.paletteInput.select(),this.runSearch())),t.help!==e.help&&(this.el.help.hidden=!t.help,t.help&&(this.renderHelpTitle(),this.renderHelp(),(a=(r=this.el.help.querySelector(".kc-help-body button"))==null?void 0:r.focus)==null||a.call(r,{preventScroll:!0}))),(t.hover!==e.hover||!Wr(t.selection,e.selection))&&this.renderStatus(),this.writeHash(t,e)}renderAll(){this.renderCrumbs(),this.renderInspector(),this.renderStatus()}renderCrumbs(){const t=this.store.get().selection,e=this.el.crumbs;e.replaceChildren();const n=tt("a","kc-crumb","linux");if(n.setAttribute("href","#"),n.addEventListener("click",o=>{var l;o.preventDefault(),this.select(null),(l=this.active)==null||l.home()}),e.append(n),!t)return;let s,r=null;if(t.kind==="symbol"){const o=this.data.symbol(t.id);if(!o)return;s=o.file,r=o.name+"()"}else s=t.path;const a=s.split("/");for(let o=0;o<a.length;o++){const l=a.slice(0,o+1).join("/"),c=this.data.dir(l)?{kind:"dir",path:l}:this.data.file(l)?{kind:"file",path:l}:null;e.append(tt("span","kc-crumb-sep","/"));const h=tt("a","kc-crumb",a[o]);c&&(h.setAttribute("href","#"),h.addEventListener("click",d=>{d.preventDefault(),this.select(c,{focus:!0})})),e.append(h)}r&&(e.append(tt("span","kc-crumb-sep",":")),e.append(tt("span","kc-crumb kc-crumb-sym",r)))}renderInspector(){var n;const t=this.store.get().selection;su(this.el.insp,Qd(t,this.data),s=>this.select(s,{focus:!0}));const e=t?t.kind==="symbol"?((n=this.data.symbol(t.id))==null?void 0:n.file)??"":t.path:"";if(e){const s=Io(e);this.el.insp.dataset.subsystem=s,this.el.insp.style.setProperty("--kc-insp-accent",`var(--kc-sub-${s})`)}else delete this.el.insp.dataset.subsystem,this.el.insp.style.removeProperty("--kc-insp-accent")}renderViews(){const t=this.store.get().view;for(const e of[this.el.views,this.el.bottomViews])e.replaceChildren(),Object.keys(mi).forEach((n,s)=>{const r=tt("button","kc-view-tab ds-seg__item"+(n===t?" kc-on":""));r.append(Oe(Su[n],16),tt("span","kc-view-label",mi[n])),r.setAttribute("role","tab"),r.setAttribute("aria-selected",String(n===t));const a=this.scenes.has(n);r.disabled=!a,r.setAttribute("aria-label",mi[n]),r.dataset.tip=a?`${mi[n]} (${s+1})`:`${mi[n]}: not available yet`,r.addEventListener("click",()=>this.setView(n)),e.append(r)})}renderOverlays(){const t=this.store.get().overlays;this.el.overlays.replaceChildren();for(const e of this.overlays.values()){const n=tt("button","kc-ov ds-chip"+(t[e.id]?" kc-on":""));n.style.setProperty("--_c",Mu[e.id]??"var(--kc-accent)"),n.append(tt("span","ds-chip__dot"),tt("span","",e.label)),e.key&&n.append(tt("kbd","ds-chip__key",Zi(e.key))),n.setAttribute("aria-pressed",String(!!t[e.id])),e.key&&n.setAttribute("aria-keyshortcuts",e.key),n.addEventListener("click",()=>this.toggleOverlay(e.id)),this.el.overlays.append(n)}this.el.overlays.hidden=this.overlays.size===0}renderStatus(){var o;const t=this.data.kernel,e=this.el.status;e.kernel.textContent=`Linux ${t.version} @ ${t.commit.slice(0,12)}`,e.kernel.title=t.describe??t.commit;const n=this.data.build,s=(o=this.data.symbolsDoc)==null?void 0:o.build.extractor;e.data.textContent=`${this.data.source}${s?" ("+s+")":""} | ${this.data.allFiles().length} files`+(n?` | ${n.arch} ${n.config}`:"");const r=this.store.get().selection;e.sel.textContent=r?"Selected: "+bu(r,this.data):"Nothing selected";const a=this.store.get().hover;e.hover.textContent=a?(a.kind==="dir"?a.path+"/":a.path)+Eu(a,this.data):""}startStatsPoll(){const t=()=>{var s,r;const n=(r=(s=this.active)==null?void 0:s.stats)==null?void 0:r.call(s);this.el.status.scene.textContent=n?[n.fps!==void 0?`${n.fps} fps`:"",n.objects!==void 0?`${n.objects} ${n.objectsLabel??"buildings"}`:"",n.note??""].filter(Boolean).join(" | "):""};t();const e=window.setInterval(t,1e3);this.disposers.push(()=>window.clearInterval(e))}renderHelp(){const t=new Map;for(const a of this.commands){if(!a.key)continue;const o=a.group??"Other";t.set(o,[...t.get(o)??[],a])}const e=this.el.helpBody;e.replaceChildren();for(const[a,o]of t){const l=tt("section","kc-help-sec");l.append(tt("h3","ds-section-title",a));const c=tt("div","kc-help-list");for(const h of o){const d=tt("button","kc-help-row ds-row");d.append(tt("span","ds-row__main",h.title),tt("kbd","",Zi(h.key))),d.disabled=!!(h.enabled&&!h.enabled()),d.addEventListener("click",()=>{this.store.set({help:!1}),h.run()}),c.append(d)}l.append(c),e.append(l)}const n=tt("section","kc-help-sec");n.append(tt("h3","ds-section-title","Support"));const s=tt("a","kc-help-row ds-row kc-coffee-row");if(s.href=Tl,s.target="_blank",s.rel="noopener noreferrer",s.append(Oe("coffee",18),tt("span","ds-row__main","Buy me a coffee"),tt("span","kc-help-ext","buymeacoffee.com ↗")),n.append(s),this.visitorCount!==null){const a=tt("div","kc-help-row ds-row kc-visitors-row");a.append(Oe("users",18),tt("span","ds-row__main",Xr(this.visitorCount)),tt("span","kc-help-ext","so far")),n.append(a)}e.append(n);const r=tt("p","kc-help-tip","In the palette: @name searches functions, /path searches files and directories, > lists commands.");e.append(r)}mountScene(t){var s;const e=this.scenes.get(t)??this.scenes.get("city")??null;if(!e)return;this.active=e,e.mount(this.el.slot),this.layout!=="phone"&&this.el.slot.append(this.el.overlays,this.el.host),(s=e.attach)==null||s.call(e,this),this.resizeScene(),e.setLayout(this.data.layout),e.highlight(Rs(this.store.get().selection,this.data)),this.sceneUnsubs.push(e.onPick(r=>this.select(r?{kind:r.kind,path:r.path}:null))),e.onHover&&this.sceneUnsubs.push(e.onHover(r=>this.store.set({hover:r})));const n=this.store.get().overlays;for(const[r,a]of this.overlays)n[r]&&a.setEnabled(!0,this)}unmountScene(){var t;for(const e of this.sceneUnsubs)e();this.sceneUnsubs=[],(t=this.active)==null||t.unmount(),this.active=null,this.el.slot.replaceChildren()}resizeScene(){var e;this.updateSafeTop();const t=this.el.slot.getBoundingClientRect();(e=this.active)==null||e.resize(Math.round(t.width),Math.round(t.height))}updateSafeTop(){const t=this.el.overlays,e=t.parentElement===this.el.slot&&t.childElementCount?t.offsetTop+t.offsetHeight:0,n=`${Math.ceil(e)}px`;this.el.slot.style.getPropertyValue("--kc-safe-top")!==n&&this.el.slot.style.setProperty("--kc-safe-top",n);let s=0;if(this.layout==="phone"&&this.sheet){const a=this.sheet.heights()[this.sheet.snap]??0;s=Math.min(a,this.el.slot.clientHeight*.6)}const r=`${Math.ceil(s)}px`;this.el.slot.style.getPropertyValue("--kc-safe-bottom")!==r&&this.el.slot.style.setProperty("--kc-safe-bottom",r)}bindResize(){if(typeof window<"u"){const t=()=>this.applyLayout();window.addEventListener("resize",t),this.disposers.push(()=>window.removeEventListener("resize",t))}if(typeof ResizeObserver<"u"){const t=new ResizeObserver(()=>this.resizeScene());t.observe(this.el.slot),t.observe(this.el.overlays),this.disposers.push(()=>t.disconnect())}else{const t=()=>this.resizeScene();window.addEventListener("resize",t),this.disposers.push(()=>window.removeEventListener("resize",t))}}focusSelection(){var e;const t=Rs(this.store.get().selection,this.data);t&&((e=this.active)==null||e.focus(t))}setView(t){this.scenes.has(t)&&this.store.set({view:t})}toggleOverlay(t){const e=this.store.get().overlays;this.store.set({overlays:{...e,[t]:!e[t]}})}togglePane(t){this.store.set({pane:this.store.get().pane===t?null:t})}applyPane(t){var n;(n=this.activePane)==null||n.unmount(),this.activePane=null,this.el.paneBody.replaceChildren();const e=t?this.panes.get(t):void 0;this.el.pane.hidden=!e,e&&(this.activePane=e,this.el.paneTitle.textContent=e.title,e.mount(this.el.paneBody,this),e.show(this.store.get().selection)),this.layout==="phone"?(this.setDockTab(e?"pane":"info"),e?this.sheet.openAtLeast("half"):this.store.get().selection||this.sheet.set("closed")):this.renderDockTabs(),this.resizeScene()}openPalette(t){this.el.paletteInput.value=t,this.store.set({palette:!0,help:!1})}runSearch(){this.opts.symbolNames&&!this.namesLoading&&(this.namesLoading=this.opts.symbolNames().then(t=>{this.names=t,this.items=null,this.store.get().palette&&this.runSearch()},t=>console.error("palette: symbol names failed to load",t))),this.items??(this.items=cu(this.data,this.commands.filter(t=>t.id!=="palette"&&t.id!=="palette-slash"),this.names??void 0)),this.paletteResults=hu(this.items,this.el.paletteInput.value),this.paletteIdx=0,this.renderPaletteList()}renderPaletteList(){var e,n;const t=this.el.paletteList;if(t.replaceChildren(),!this.paletteResults.length){t.append(tt("li","kc-pal-empty ds-empty",this.opts.symbolNames&&!this.names?"Loading symbol names...":"No match in the loaded data."));return}this.paletteResults.forEach((s,r)=>{const a=tt("li","kc-pal-item ds-palette__item"+(r===this.paletteIdx?" kc-on":""));a.setAttribute("role","option"),a.setAttribute("aria-selected",String(r===this.paletteIdx)),a.append(tt("span","kc-pal-kind kc-k-"+s.kind,yu[s.kind])),a.append(tt("span","kc-pal-label",s.label)),a.append(tt("span","kc-pal-detail",s.kind==="command"&&s.detail?Zi(s.detail):s.detail)),a.addEventListener("mousemove",()=>{this.paletteIdx!==r&&(this.paletteIdx=r,this.renderPaletteList())}),a.addEventListener("mousedown",o=>{o.preventDefault(),this.choose(s)}),t.append(a)}),(n=(e=t.children[this.paletteIdx])==null?void 0:e.scrollIntoView)==null||n.call(e,{block:"nearest"})}paletteKey(t){const e=this.paletteResults.length;if(t.key==="ArrowDown"||t.key==="n"&&t.ctrlKey)t.preventDefault(),this.paletteIdx=e?(this.paletteIdx+1)%e:0,this.renderPaletteList();else if(t.key==="ArrowUp"||t.key==="p"&&t.ctrlKey)t.preventDefault(),this.paletteIdx=e?(this.paletteIdx-1+e)%e:0,this.renderPaletteList();else if(t.key==="Enter"){t.preventDefault();const n=this.paletteResults[this.paletteIdx];n&&this.choose(n)}else t.key==="Escape"&&(t.preventDefault(),this.store.set({palette:!1}))}choose(t){this.store.set({palette:!1}),t.kind==="command"?(!t.command.enabled||t.command.enabled())&&t.command.run():this.select(t.sel,{focus:!0})}link(){const t=this.store.get(),e=uu({view:t.view,selection:t.selection,pane:t.pane,overlays:Object.keys(t.overlays).filter(s=>t.overlays[s])}),n=Object.entries(this.extras).map(([s,r])=>`${encodeURIComponent(s)}=${encodeURIComponent(r)}`).join("&");return n?e+(e.length>1?"&":"")+n:e}copyLink(){var n;const t=location.href.split("#")[0]+this.link(),e=()=>this.toast("Link copied: "+this.link());(n=navigator.clipboard)!=null&&n.writeText?navigator.clipboard.writeText(t).then(e,()=>this.toast(t)):this.toast(t)}toast(t){const e=this.el.toast;e.textContent=t,e.hidden=!1,window.clearTimeout(e._t),e._t=window.setTimeout(()=>e.hidden=!0,2500)}bindHash(){const t=()=>{const n=El(location.hash,()=>!0).selection;if(n&&this.opts.prepare&&!(n.kind!=="symbol"||this.data.symbol(n.id))){const s=location.hash;this.opts.prepare(n).then(()=>{location.hash===s&&e()},()=>e());return}e()},e=()=>{const n=El(location.hash,(a,o)=>a==="symbol"?!!this.data.symbol(o):a==="file"?!!this.data.file(o):!!this.data.dir(o));this.extras=this.readExtras(location.hash),this.applyingHash=!0;const s={selection:n.selection};n.view&&this.scenes.has(n.view)&&(s.view=n.view),s.pane=n.pane&&this.panes.has(n.pane)?n.pane:null;const r={};for(const a of n.overlays??[])this.overlays.has(a)&&(r[a]=!0);s.overlays=r,this.store.set(s),this.applyingHash=!1,n.selection&&queueMicrotask(()=>this.focusSelection())};window.addEventListener("hashchange",t),this.disposers.push(()=>window.removeEventListener("hashchange",t)),location.hash.length>1&&t()}writeHash(t,e){if(this.opts.hash===!1||this.applyingHash)return;const n=this.link();if(location.hash===n||n==="#view=city"&&!location.hash)return;(this.historyMode?this.historyMode==="push":!Wr(t.selection,e.selection)||t.view!==e.view)?history.pushState(null,"",n):history.replaceState(null,"",n)}}const yu={file:"file",dir:"dir",symbol:"fn",command:"cmd"},Su={city:"city",map:"map",graph:"graph"},Mu={roads:"var(--kc-road-out)",config:"var(--kc-warn)",trace:"var(--kc-trace-current)",context:"var(--kc-ctx-may-sleep)",history:"var(--kc-churn-6)",owners:"var(--kc-owner-section)",initcalls:"var(--kc-accent-2)"};function bu(i,t){if(!i)return"";if(i.kind==="dir")return i.path+"/";if(i.kind==="file"){const n=t.file(i.path);return n?`${n.path} (${n.lines} lines)`:i.path}const e=t.symbol(i.id);return e?`${e.name}() in ${e.file}:${e.start_line}`:i.id}function Eu(i,t){if(i.kind==="file"){const n=t.file(i.path);return n?`  ${n.lines} lines`:""}const e=t.dir(i.path);return e?`  ${e.files} files`:""}function Al(i,t){return{id:"pane-"+t.id,title:"Toggle "+t.title,key:t.key,group:"Panels",run:()=>i.togglePane(t.id)}}function Rl(i,t){return{id:"overlay-"+t.id,title:"Overlay: "+t.label,key:t.key,group:"Overlays",run:()=>i.toggleOverlay(t.id)}}function wu(i){return new xu(i)}function Cl(i,t,e){for(const s of i.buildings)if(Math.abs(t-s.x)<=s.w/2&&Math.abs(e-s.z)<=s.d/2)return{kind:"file",path:s.path};let n=null;for(const s of i.districts)t>=s.x&&t<=s.x+s.w&&e>=s.z&&e<=s.z+s.d&&(!n||s.depth>n.depth)&&(n=s);return n?{kind:"dir",path:n.path}:null}function $r(i,t){if(t.kind==="file"){const n=i.buildings.find(s=>s.path===t.path);return n?{x:n.x-n.w/2,z:n.z-n.d/2,w:n.w,d:n.d}:null}const e=i.districts.find(n=>n.path===t.path);return e?{x:e.x,z:e.z,w:e.w,d:e.d}:null}class Tu{constructor(){w(this,"id","stub-2d");w(this,"canvas",null);w(this,"ctx",null);w(this,"layout",null);w(this,"view",{cx:0,cz:0,scale:1});w(this,"w",0);w(this,"hgt",0);w(this,"dpr",1);w(this,"hl",null);w(this,"hov",null);w(this,"pickCbs",new Set);w(this,"hoverCbs",new Set);w(this,"maxH",1);w(this,"frames",0);w(this,"fps",0);w(this,"lastFpsT",0);w(this,"raf",0);w(this,"dirty",!0);w(this,"cleanup",[])}mount(t){const e=document.createElement("canvas");e.className="kc-stub-canvas",e.setAttribute("aria-label","City map (stub scene)"),t.append(e),this.canvas=e,this.ctx=e.getContext("2d"),this.bindInput(e);const n=s=>{this.dirty&&(this.draw(),this.dirty=!1),this.frames++,s-this.lastFpsT>1e3&&(this.fps=Math.round(this.frames*1e3/(s-this.lastFpsT||1)),this.frames=0,this.lastFpsT=s),this.raf=requestAnimationFrame(n)};this.raf=requestAnimationFrame(n)}unmount(){var t;cancelAnimationFrame(this.raf);for(const e of this.cleanup)e();this.cleanup=[],(t=this.canvas)==null||t.remove(),this.canvas=null,this.ctx=null}resize(t,e){this.canvas&&(this.dpr=window.devicePixelRatio||1,this.w=t,this.hgt=e,this.canvas.width=Math.max(1,Math.round(t*this.dpr)),this.canvas.height=Math.max(1,Math.round(e*this.dpr)),this.canvas.style.width=t+"px",this.canvas.style.height=e+"px",this.layout&&this.view.scale===1&&this.home(),this.dirty=!0)}setLayout(t){this.layout=t,this.maxH=Math.max(1,...t.buildings.map(e=>e.height)),this.home()}highlight(t){this.hl=t,this.dirty=!0}focus(t){if(!this.layout)return;const e=$r(this.layout,t);if(!e)return;const n=t.kind==="file"?Math.max(e.w,e.d)*4:Math.max(e.w,e.d)*.15;this.fit(e.x-n,e.z-n,e.w+2*n,e.d+2*n)}home(){if(!this.layout)return;const t=this.layout.bounds;this.fit(t.min_x,t.min_z,t.max_x-t.min_x,t.max_z-t.min_z,.95)}onPick(t){return this.pickCbs.add(t),()=>this.pickCbs.delete(t)}onHover(t){return this.hoverCbs.add(t),()=>this.hoverCbs.delete(t)}stats(){var t;return{fps:this.fps,objects:((t=this.layout)==null?void 0:t.buildings.length)??0,note:"stub 2D scene (T4 pending)"}}fit(t,e,n,s,r=1){!this.w||!this.hgt||(this.view={cx:t+n/2,cz:e+s/2,scale:Math.min(this.w/Math.max(n,.001),this.hgt/Math.max(s,.001))*r},this.dirty=!0)}toWorld(t,e){return[(t-this.w/2)/this.view.scale+this.view.cx,(e-this.hgt/2)/this.view.scale+this.view.cz]}bindInput(t){let e=null;const n=(s,r,a)=>{t.addEventListener(s,r,a),this.cleanup.push(()=>t.removeEventListener(s,r))};n("pointerdown",s=>{e={x:s.offsetX,y:s.offsetY,moved:!1},t.setPointerCapture(s.pointerId)}),n("pointermove",s=>{var l;if(e){const c=s.offsetX-e.x,h=s.offsetY-e.y;Math.abs(c)+Math.abs(h)>3&&(e.moved=!0),e.moved&&(this.view.cx-=c/this.view.scale,this.view.cz-=h/this.view.scale,e.x=s.offsetX,e.y=s.offsetY,this.dirty=!0);return}if(!this.layout)return;const[r,a]=this.toWorld(s.offsetX,s.offsetY),o=Cl(this.layout,r,a);if((o==null?void 0:o.path)!==((l=this.hov)==null?void 0:l.path)){this.hov=o,this.dirty=!0;for(const c of this.hoverCbs)c(o)}}),n("pointerup",s=>{const r=e;if(e=null,r&&!r.moved&&this.layout){const[a,o]=this.toWorld(s.offsetX,s.offsetY),l=Cl(this.layout,a,o);for(const c of this.pickCbs)c(l)}}),n("pointerleave",()=>{if(this.hov){this.hov=null,this.dirty=!0;for(const s of this.hoverCbs)s(null)}}),n("wheel",s=>{s.preventDefault();const[r,a]=this.toWorld(s.offsetX,s.offsetY),o=Math.exp(-s.deltaY*.0015);this.view.scale=Math.min(400,Math.max(.2,this.view.scale*o)),this.view.cx=r-(s.offsetX-this.w/2)/this.view.scale,this.view.cz=a-(s.offsetY-this.hgt/2)/this.view.scale,this.dirty=!0},{passive:!1})}draw(){const t=this.ctx;if(!t||!this.layout)return;const e=this.view.scale;t.setTransform(this.dpr,0,0,this.dpr,0,0),t.fillStyle="#0f1217",t.fillRect(0,0,this.w,this.hgt),t.setTransform(this.dpr*e,0,0,this.dpr*e,this.dpr*(this.w/2-this.view.cx*e),this.dpr*(this.hgt/2-this.view.cz*e));const n=[...this.layout.districts].sort((r,a)=>r.depth-a.depth);for(const r of n)t.fillStyle=r.depth===1?"#171c24":"#1d2430",t.fillRect(r.x,r.z,r.w,r.d),t.lineWidth=1/e,t.strokeStyle="#2c3644",t.strokeRect(r.x,r.z,r.w,r.d);for(const r of this.layout.buildings)this.drawBuilding(t,r,!1);const s=this.hl;if(s){const r=$r(this.layout,s);r&&(t.lineWidth=2.5/e,t.strokeStyle="#ffcc4d",t.strokeRect(r.x,r.z,r.w,r.d))}if(this.hov&&this.hov.path!==(s==null?void 0:s.path)){const r=$r(this.layout,this.hov);r&&(t.lineWidth=1.5/e,t.strokeStyle="#8fb8ff",t.strokeRect(r.x,r.z,r.w,r.d))}t.setTransform(this.dpr,0,0,this.dpr,0,0),t.font="11px ui-monospace, monospace",t.fillStyle="#9aa7b8";for(const r of n){const a=(r.x-this.view.cx)*e+this.w/2,o=(r.z-this.view.cz)*e+this.hgt/2;r.w*e>70&&r.d*e>30&&t.fillText(r.path+"/",a+4,o+13)}}drawBuilding(t,e,n){const s=Math.sqrt(e.height/this.maxH),r=30+Math.round(s*45);t.fillStyle=`hsl(212, 35%, ${r}%)`,t.fillRect(e.x-e.w/2,e.z-e.d/2,e.w,e.d)}}function Au(){let i=null,t=null;return{id:"source",title:"Source (placeholder until T9)",key:"S",mount(e,n){i=e,t=n},unmount(){i==null||i.replaceChildren(),i=null},show(e){var r;if(!i||!t)return;const n=tt("div","kc-stub-pane");n.style.padding="12px";let s="Select a file or function.";if((e==null?void 0:e.kind)==="file")s=`${e.path}: ${((r=t.data.file(e.path))==null?void 0:r.lines)??"?"} lines at the pinned commit.`;else if((e==null?void 0:e.kind)==="symbol"){const a=t.data.symbol(e.id);a&&(s=`${a.file} lines ${a.start_line}-${a.end_line}`)}else(e==null?void 0:e.kind)==="dir"&&(s=`${e.path}/ is a directory.`);n.append(tt("p","",s),tt("p","kc-insp-empty","T9 mounts the source view here through the PaneSlot interface.")),i.replaceChildren(n)}}}const Ru=[{path:"fs/read_write.c",blob:"e74f350d13b887162bca2cc8cfe91f6860534787",lines:1817,bytes:44937},{path:"fs/ext4/file.c",blob:"097196e8c6fe2d6c7eb92846c0fc313d872ebb6f",lines:1091,bytes:30239},{path:"fs/ext4/readpage.c",blob:"c7b6cdb2e124336d4c6279aed722830eff1ba957",lines:386,bytes:10211},{path:"mm/filemap.c",blob:"5895c9a7bd4ca5481b623b2b923113b202f326e2",lines:4848,bytes:140938},{path:"mm/readahead.c",blob:"6e5563290287ed0940859ff0ae06d6106943bcd8",lines:861,bytes:28014},{path:"block/blk-core.c",blob:"2ee079c1ce150e98dc677342dad54864acf43c52",lines:1335,bytes:36844},{path:"mm/Makefile",blob:"2a3ec53d62eef629486b87736d560b1fa1798096",lines:151,bytes:5507},{path:"block/Makefile",blob:"e7bd320e3d6971a8abf584f5de42776bb54e8216",lines:41,bytes:1708},{path:"fs/Makefile",blob:"16f1108b64e1ab64340f1691bef744718fb5efe3",lines:129,bytes:4434},{path:"fs/ext4/Makefile",blob:"a427f6f361e5ac728be7e378c8582d789068386d",lines:31,bytes:1178},{path:"fs/ext4/Kconfig",blob:"01873c2a34ad2734eda869495ecc2fce42964606",lines:92,bytes:3221},{path:"block/Kconfig",blob:"70e4a66d941ff66ecb0ec34f4f7eff7fd1e4be40",lines:234,bytes:7763}],Cu=[{path:"arch/arm64/kernel/head.S",blob:"d6ba3c0af811901595f13455dca38bd16890444e",lines:522,bytes:13027},{path:"arch/arm64/kernel/hyp-stub.S",blob:"37c6976e44a4c4e61b60fc8a77a5601c7ff2bf4a",lines:260,bytes:5971},{path:"arch/arm64/mm/proc.S",blob:"62e790a2a779c28c9fcbdd4bd1788564f748edaf",lines:606,bytes:14911},{path:"arch/arm64/kernel/vmlinux.lds.S",blob:"c95243a8b24ec06770b37fcee53ebca87dfca79d",lines:446,bytes:10773},{path:"arch/arm64/kernel/pi/map_kernel.c",blob:"f9338257adb7dccbf70b9c1879a92a3f1a80cc9a",lines:290,bytes:9183},{path:"init/main.c",blob:"f1478034505130b089069d6531ea0061cb278120",lines:1776,bytes:45414},{path:"arch/arm64/kernel/smp.c",blob:"014b163ce6584e0240d6fa7ef24e0f3a394bc410",lines:1364,bytes:34132}],Ll={vendored:Ru,vendored_asm:Cu};function Lu(i){const t=i.length,e=new Uint8Array((t+8>>6)+1<<6);e.set(i),e[t]=128;const n=new DataView(e.buffer);n.setUint32(e.length-8,Math.floor(t/536870912),!1),n.setUint32(e.length-4,t*8>>>0,!1);let s=1732584193,r=4023233417,a=2562383102,o=271733878,l=3285377520;const c=new Uint32Array(80);for(let u=0;u<e.length;u+=64){for(let S=0;S<16;S++)c[S]=n.getUint32(u+S*4,!1);for(let S=16;S<80;S++){const A=c[S-3]^c[S-8]^c[S-14]^c[S-16];c[S]=A<<1|A>>>31}let f=s,g=r,y=a,m=o,p=l;for(let S=0;S<80;S++){let A,b;S<20?(A=g&y|~g&m,b=1518500249):S<40?(A=g^y^m,b=1859775393):S<60?(A=g&y|g&m|y&m,b=2400959708):(A=g^y^m,b=3395469782);const R=(f<<5|f>>>27)+A+p+b+c[S]>>>0;p=m,m=y,y=g<<30|g>>>2,g=f,f=R}s=s+f>>>0,r=r+g>>>0,a=a+y>>>0,o=o+m>>>0,l=l+p>>>0}const h=new Uint8Array(20),d=new DataView(h.buffer);return[s,r,a,o,l].forEach((u,f)=>d.setUint32(f*4,u,!1)),h}function Pu(i){if(i==="")return[];const t=i.split(`
`);return t[t.length-1]===""&&t.pop(),t}async function Du(i){var r;const t=new TextEncoder().encode(`blob ${i.length}\0`),e=new Uint8Array(t.length+i.length);e.set(t,0),e.set(i,t.length);const n=(r=globalThis.crypto)==null?void 0:r.subtle,s=n?new Uint8Array(await n.digest("SHA-1",e)):Lu(e);return Array.from(s,a=>a.toString(16).padStart(2,"0")).join("")}function Iu(i){return!i.blob||!i.expectedBlob?null:i.blob===i.expectedBlob}async function Uu(i,t,e,n){const s=new TextDecoder("utf-8").decode(t);let r;try{r=await Du(t)}catch{r=void 0}return{path:i,text:s,lines:Pu(s),blob:r,expectedBlob:n,origin:e}}const Pl="../../../fixtures/src/",Nu=new Map([...Ll.vendored,...Ll.vendored_asm??[]].map(i=>[i.path,i.blob]));function gh(i=Object.assign({"../../../fixtures/src/arch/arm64/kernel/head.S":()=>Lt(()=>import("./head-COTFc3CA.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/arch/arm64/kernel/hyp-stub.S":()=>Lt(()=>import("./hyp-stub-Brwyx-ns.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/arch/arm64/kernel/pi/map_kernel.c":()=>Lt(()=>import("./map_kernel-3ycGKlA-.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/arch/arm64/kernel/smp.c":()=>Lt(()=>import("./smp-BAjIlOUy.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/arch/arm64/kernel/vmlinux.lds.S":()=>Lt(()=>import("./vmlinux.lds-B-Ja3Qwi.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/arch/arm64/mm/proc.S":()=>Lt(()=>import("./proc-BXG0V2J2.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/block/Kconfig":()=>Lt(()=>import("./Kconfig_raw-CuNpHS0h.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/block/Makefile":()=>Lt(()=>import("./Makefile_raw-BHpkZFhx.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/block/blk-core.c":()=>Lt(()=>import("./blk-core-CGOSC_om.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/fs/Makefile":()=>Lt(()=>import("./Makefile_raw-Dd6fhM1c.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/fs/ext4/Kconfig":()=>Lt(()=>import("./Kconfig_raw-CyN5Jk1W.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/fs/ext4/Makefile":()=>Lt(()=>import("./Makefile_raw-B_4xLhmp.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/fs/ext4/file.c":()=>Lt(()=>import("./file-R5VpWGIw.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/fs/ext4/readpage.c":()=>Lt(()=>import("./readpage-CmFO4SZi.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/fs/read_write.c":()=>Lt(()=>import("./read_write-De4-JCXT.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/init/main.c":()=>Lt(()=>import("./main-CLNw4cBl.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/mm/Makefile":()=>Lt(()=>import("./Makefile_raw-DWho1zsj.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/mm/filemap.c":()=>Lt(()=>import("./filemap-C2faaVTL.js"),[],import.meta.url).then(t=>t.default),"../../../fixtures/src/mm/readahead.c":()=>Lt(()=>import("./readahead-DobNkLsv.js"),[],import.meta.url).then(t=>t.default)})){const t=new Map;for(const[e,n]of Object.entries(i))e.startsWith(Pl)&&t.set(e.slice(Pl.length),n);return{label:"fixtures",has:e=>t.has(e),async load(e){const n=t.get(e);if(!n)return null;const s=new TextEncoder().encode(await n());return Uu(e,s,"fixtures",Nu.get(e))}}}function ku(i){return{label:i.map(t=>t.label).join(" > "),has(t){let e=!1;for(const n of i){const s=n.has(t);if(s)return!0;s===void 0&&(e=!0)}return e?void 0:!1},async load(t){for(const e of i){if(e.has(t)===!1)continue;const n=await e.load(t);if(n)return n}return null}}}function _h(i,t=24){const e=new Map;return{label:i.label,has:n=>i.has(n),load(n){const s=e.get(n);if(s)return e.delete(n),e.set(n,s),s;const r=i.load(n);for(r.catch(()=>e.delete(n)),e.set(n,r);e.size>t;)e.delete(e.keys().next().value);return r}}}function Ou(){return _h(gh())}class vh{constructor(t,e){w(this,"symbols",new Map);w(this,"byFile",new Map);w(this,"byName",new Map);w(this,"sitesByFile",new Map);w(this,"incoming",new Map);w(this,"outgoing",new Map);w(this,"cache",new Map);w(this,"gen",0);for(const n of(t==null?void 0:t.symbols)??[])this.symbols.set(n.id,n),Ui(this.byFile,n.file,n),Ui(this.byName,n.name,n);for(const n of this.byFile.values())n.sort((s,r)=>s.start_line-r.start_line);for(const n of(e==null?void 0:e.edges)??[])Ui(this.sitesByFile,n.file,n),Ui(this.outgoing,n.caller,n),n.callee&&Ui(this.incoming,n.callee,n)}symbol(t){return this.symbols.get(t)}callers(t){return this.incoming.get(t)??[]}callees(t){return this.outgoing.get(t)??[]}named(t){return this.byName.get(t)??[]}functionsIn(t){return this.byFile.get(t)??[]}sitesIn(t){return this.sitesByFile.get(t)??[]}enclosing(t,e){const n=this.functionsIn(t);if(!n.length)return;let s=0,r=n.length-1,a=-1;for(;s<=r;){const o=s+r>>1;n[o].start_line<=e?(a=o,s=o+1):r=o-1}for(let o=a;o>=0;o--){const l=n[o];if(l.end_line>=e)return l;if(o<a-8)break}}gutter(t){const e=this.cache.get(t);if(e)return e;const n={path:t,defs:new Map,sites:new Map,functions:[...this.functionsIn(t)],maxCallers:0};for(const s of n.functions){const r=this.callers(s.id),a=new Set(r.map(h=>`${h.file}:${h.line}:${h.caller}`)),o=new Set(r.filter(h=>h.confidence==="unconfirmed").map(h=>`${h.file}:${h.line}:${h.caller}`)),l=new Set(this.callees(s.id).map(h=>`${h.line}:${h.callee??h.callee_name}`)),c={symbol:s,callers:a.size,callersUnconfirmed:o.size,callees:l.size};n.defs.has(s.start_line)||n.defs.set(s.start_line,c),n.maxCallers=Math.max(n.maxCallers,c.callers)}for(const s of this.sitesIn(t)){let r=n.sites.get(s.line);r||n.sites.set(s.line,r={edges:[],calls:0,unconfirmedOnly:!0}),r.edges.push(s),s.confidence==="confirmed"&&(r.unconfirmedOnly=!1)}for(const s of n.sites.values()){const r=s.edges.filter(o=>o.kind==="direct"),a=new Set(s.edges.filter(o=>o.kind==="indirect").map(o=>{var l;return((l=o.via)==null?void 0:l.field)??o.callee_name}));s.calls=r.reduce((o,l)=>o+(l.count??1),0)+a.size,s.edges.sort((o,l)=>o.kind===l.kind?o.callee_name.localeCompare(l.callee_name):o.kind==="direct"?-1:1)}return this.cache.set(t,n),n}}class Dl extends vh{constructor(e){super();w(this,"names",null);this.src=e}invalidate(){this.cache.clear(),this.names=null,this.gen++}symbol(e){return this.src.symbol(e)}callers(e){return this.src.callers(e)}callees(e){return this.src.callees(e)}functionsIn(e){return this.src.symbolsInFile(e)}named(e){if(!this.names){this.names=new Map;for(const n of this.src.allSymbols())Ui(this.names,n.name,n)}return this.names.get(e)??[]}sitesIn(e){const n=[];for(const s of this.src.symbolsInFile(e))for(const r of this.src.callees(s.id))r.file===e&&n.push(r);return n}}function Fu(i){if(i.callers===0)return"";const t=i.callers>999?"999+":String(i.callers);return i.callersUnconfirmed>0&&i.callersUnconfirmed===i.callers?`${t}?`:t}function zu(i){const t=[`${i.symbol.name}: ${i.callers} caller site${i.callers===1?"":"s"}`];return i.callersUnconfirmed&&t.push(`${i.callersUnconfirmed} indirect, unconfirmed`),t.push(`${i.callees} call site${i.callees===1?"":"s"} inside`),t.join(", ")}function Bu(i){return i.edges.map(t=>{var e,n;return t.kind==="direct"?`calls ${t.callee_name}${(t.count??1)>1?` x${t.count}`:""}`:`may call ${t.callee_name} via .${((e=t.via)==null?void 0:e.field)??"?"}${(n=t.via)!=null&&n.table?` of ${t.via.table}`:""} (unconfirmed)`}).join(`
`)}function Hu(i,t){const e=[],n=new Set;for(const s of t){if(s.kind!=="direct"||!s.callee||n.has(s.callee_name))continue;n.add(s.callee_name);const r=s.source==="objdump"?new RegExp(`(?<![A-Za-z0-9_])(?:__pi_)?${Il(s.callee_name)}(?![A-Za-z0-9_])`,"g"):new RegExp(`(?<![A-Za-z0-9_])${Il(s.callee_name)}(?=\\s*\\()`,"g");for(let a=r.exec(i);a;a=r.exec(i))e.push({start:a.index,end:a.index+a[0].length,edge:s})}return e.sort((s,r)=>s.start-r.start)}function Il(i){return i.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}function Ui(i,t,e){const n=i.get(t);n?n.push(e):i.set(t,[e])}function Gu(i,t){switch(t){case"c":case"c-header":case"dts":return"c";case"kconfig":return"kconfig";case"makefile":return"make";case"asm":return"asm";case"script":return"sh"}const e=i.slice(i.lastIndexOf("/")+1);return/\.(c|h|dts|dtsi)$/.test(e)?"c":/^Kconfig/.test(e)?"kconfig":/^(Makefile|Kbuild)/.test(e)||/\.mk$/.test(e)?"make":/\.S$/.test(e)?"asm":/\.(sh|bash)$/.test(e)?"sh":"plain"}const Vu=new Set("auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef typeof union volatile while asm __asm__ __attribute__ __always_inline noinline __inline__ __volatile__ __typeof__ _Static_assert static_assert _Generic __must_check __init __exit __user __iomem __rcu __percpu __force __bitwise __cold __hot __maybe_unused __read_mostly fallthrough true false NULL".split(" ")),Wu=new Set("void char short int long float double signed unsigned bool _Bool size_t ssize_t loff_t off_t pgoff_t u8 u16 u32 u64 s8 s16 s32 s64 __u8 __u16 __u32 __u64 __s8 __s16 __s32 __s64 __le16 __le32 __le64 __be16 __be32 __be64 uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t uintptr_t gfp_t fmode_t umode_t dev_t sector_t blk_opf_t blk_status_t vm_fault_t atomic_t atomic64_t spinlock_t rwlock_t phys_addr_t dma_addr_t pid_t uid_t gid_t ktime_t time64_t".split(" ")),Xu=new Set("config menuconfig choice endchoice comment menu endmenu if endif source mainmenu bool tristate string hex int prompt default def_bool def_tristate depends on select imply visible range help option modules transitional".split(" ")),$u=new Set("ifeq ifneq ifdef ifndef else endif include -include sinclude override export unexport define endef vpath".split(" ")),Yu=new Set("if then else elif fi for while until do done case esac in function return local export set exit shift".split(" ")),Ul=/[A-Za-z_][A-Za-z0-9_]*/y,yr=/(?:0[xX][0-9a-fA-F]+|0[bB][01]+|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)[uUlLfF]*/y;function qu(i,t){switch(t){case"c":return Nl(i);case"asm":return Nl(i);case"kconfig":return i.map(e=>Yr(e,Xu,!1));case"make":return i.map(e=>Yr(e,$u,!0));case"sh":return i.map(e=>Yr(e,Yu,!0));default:return i.map(e=>e?[{c:"txt",s:e}]:[])}}function Ce(i,t,e){if(!e)return;const n=i[i.length-1];n&&n.c===t&&(t==="txt"||t==="com")?n.s+=e:i.push({c:t,s:e})}function Nl(i,t){const e=[];let n=!1,s=!1;for(const r of i){const a=[];let o=0;const l=r.length,c=s||/^\s*#/.test(r);if(s=c&&r.endsWith("\\"),c&&!n){const h=/^(\s*#\s*[a-z_]*)/.exec(r);if(h&&!r.slice(0,h[1].length).trim().startsWith("\\")&&/#/.test(h[1])){Ce(a,"pp",h[1]),o=h[1].length;const d=/^(\s*)(<[^>]*>)/.exec(r.slice(o));/include/.test(h[1])&&d&&(Ce(a,"txt",d[1]),Ce(a,"str",d[2]),o+=d[0].length)}}for(;o<l;){if(n){const f=r.indexOf("*/",o);f<0?(Ce(a,"com",r.slice(o)),o=l):(Ce(a,"com",r.slice(o,f+2)),o=f+2,n=!1);continue}const h=r[o],d=r[o+1];if(h==="/"&&d==="*"){n=!0,Ce(a,"com","/*"),o+=2;continue}if(h==="/"&&d==="/"){Ce(a,"com",r.slice(o));break}if(h==='"'||h==="'"){const f=xh(r,o,h);Ce(a,h==='"'?"str":"chr",r.slice(o,f)),o=f;continue}if(/[0-9]/.test(h)||h==="."&&/[0-9]/.test(d??"")){yr.lastIndex=o;const f=yr.exec(r);if(f&&f[0].length>0){Ce(a,"num",f[0]),o+=f[0].length;continue}}if(/[A-Za-z_]/.test(h)){Ul.lastIndex=o;const f=Ul.exec(r)[0];let g="id";Vu.has(f)?g="kw":Wu.has(f)?g="ty":f.length>1&&/^[A-Z][A-Z0-9_]*$/.test(f)&&(g="mac"),Ce(a,g,f),o+=f.length;continue}let u=o+1;for(;u<l&&!/[A-Za-z0-9_"'/.]/.test(r[u]);)u++;Ce(a,"txt",r.slice(o,u)),o=u}e.push(a)}return e}function xh(i,t,e){let n=t+1;for(;n<i.length;){const s=i[n];if(s==="\\")n+=2;else{if(s===e)return n+1;n++}}return i.length}function Yr(i,t,e){const n=[];let s=0;const r=i.length;let a=!0;for(;s<r;){const o=i[s];if(o==="#"){Ce(n,"com",i.slice(s));break}if(o==='"'||o==="'"){const c=xh(i,s,o);Ce(n,"str",i.slice(s,c)),s=c;continue}if(e&&o==="$"&&(i[s+1]==="("||i[s+1]==="{")){const c=i[s+1]==="("?")":"}";let h=0,d=s+1;for(;d<r;d++)if(i[d]===i[s+1])h++;else if(i[d]===c&&--h===0)break;Ce(n,"var",i.slice(s,Math.min(d+1,r))),s=Math.min(d+1,r),a=!1;continue}if(/[A-Za-z_\-]/.test(o)){const c=/[A-Za-z0-9_\-]+/y;c.lastIndex=s;const h=c.exec(i)[0];let d="id";t.has(h)&&(e||a||h==="on")?d="kw":/^CONFIG_[A-Z0-9_]+$/.test(h)||!e&&/^[A-Z][A-Z0-9_]+$/.test(h)?d="mac":e&&/^(obj|lib|ccflags|asflags|subdir|always|targets|extra|hostprogs|[a-z0-9_]+-(y|m|objs))/.test(h)&&(d="var"),Ce(n,d,h),s+=h.length,a=!1;continue}if(/[0-9]/.test(o)){yr.lastIndex=s;const c=yr.exec(i),h=c&&c[0]?c[0]:o;Ce(n,"num",h),s+=h.length,a=!1;continue}let l=s+1;for(;l<r&&!/[A-Za-z0-9_\-"'#$]/.test(i[l]);)l++;Ce(n,"txt",i.slice(s,l)),i.slice(s,l).trim()&&(a=!1),s=l}return n}const ju=/^(Returns?|Return value|Context|Notes?|Locking|Example|Description|Warning|Caller|Callers?|Remarks?|Lock(?:ing)?)\s*:\s*(.*)$/i;function Ku(i,t){let e=t-2;for(;e>=0&&i[e].trim()==="";)e--;if(e<0||e<t-3||!i[e].trim().endsWith("*/"))return null;let n=e;for(;n>=0&&!/^\s*\/\*\*(\s|$)/.test(i[n]);){if(n<e&&i[n].includes("*/")||e-n>400)return null;n--}return n<0?null:Zu(i.slice(n,e+1),n+1)}function Zu(i,t){const e=i.map((o,l)=>{let c=o;return l===0&&(c=c.replace(/^\s*\/\*\*/,"")),l===i.length-1&&(c=c.replace(/\*\/\s*$/,"")),c=c.replace(/^\s*\*(?!\/) ?/,""),c.replace(/\s+$/,"")});for(;e.length&&e[0].trim()==="";)e.shift();for(;e.length&&e[e.length-1].trim()==="";)e.pop();if(!e.length)return null;const n=/^\s*(?:(?:struct|union|enum|typedef)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(\s*\))?\s*(?:-+|:)\s*(.*)$/.exec(e[0]);if(!n)return null;const s={name:n[1],summary:n[2].trim(),params:[],description:"",sections:[],startLine:t,endLine:t+i.length-1};let r={k:"summary"};const a=[];for(const o of e.slice(1)){const l=o.replace(/\t/g," "),c=/^\s*@([A-Za-z_][A-Za-z0-9_.]*|\.\.\.)\s*:\s*(.*)$/.exec(l),h=ju.exec(l.trim());if(c&&r.k!=="sec"&&r.k!=="desc"){const d={name:c[1],desc:c[2].trim()};s.params.push(d),r={k:"param",p:d}}else if(h){const d=Ju(h[1]),u={title:d,body:h[2].trim()};d==="Description"?(u.body&&a.push(u.body),r={k:"desc"}):(s.sections.push(u),r={k:"sec",s:u})}else l.trim()===""?r.k==="summary"||r.k==="param"?r={k:"desc"}:r.k==="desc"?a.push(""):r.s.body+=`
`:r.k==="summary"?s.summary=(s.summary+" "+l.trim()).trim():r.k==="param"?r.p.desc=(r.p.desc+" "+l.trim()).trim():r.k==="desc"?a.push(l.trim()):r.s.body=r.s.body.endsWith(`
`)||!r.s.body?r.s.body+l.trim():r.s.body+" "+l.trim()}s.description=Qu(a);for(const o of s.sections)o.body=o.body.replace(/\n{2,}/g,`
`).trim();return s}function Ju(i){const t=i.toLowerCase();return t.startsWith("return")?"Return":t.startsWith("note")?"Note":t.startsWith("lock")?"Locking":t.startsWith("caller")?"Callers":t.startsWith("remark")?"Remarks":i[0].toUpperCase()+i.slice(1).toLowerCase()}function Qu(i){const t=[];let e=[];for(const n of i)n===""?(e.length&&t.push(e.join(" ")),e=[]):e.push(n);return e.length&&t.push(e.join(" ")),t.join(`

`)}function tf(i){const t=[],e=/@([A-Za-z_][A-Za-z0-9_]*)|\b([A-Za-z_][A-Za-z0-9_]*)\(\)|%([A-Za-z_][A-Za-z0-9_]*)|&((?:struct|union|enum)\s+[A-Za-z_][A-Za-z0-9_]*|[A-Za-z_][A-Za-z0-9_]*)/g;let n=0;for(let s=e.exec(i);s;s=e.exec(i))s.index>n&&t.push({t:"text",s:i.slice(n,s.index)}),s[1]?t.push({t:"param",s:s[1]}):s[2]?t.push({t:"func",s:s[2]+"()",name:s[2]}):s[3]?t.push({t:"const",s:s[3]}):t.push({t:"type",s:s[4]}),n=s.index+s[0].length;return n<i.length&&t.push({t:"text",s:i.slice(n)}),t}function ef(i,t,e){if(!i)return{kind:"empty",message:"Select a file or function to read its source."};if(i.kind==="dir")return!i.path||!t.dirExists(i.path)?{kind:"unknown",message:"Not in the data."}:{kind:"dir",path:i.path,message:`${i.path}/ is a directory. Pick a file or function in it.`};if(i.kind==="file"){const n=i.path?t.file(i.path):void 0;if(!n)return{kind:"unknown",message:"Not in the data."};const s=e&&e.path===n.path?nf(e.line,1,Math.max(1,n.lines)):1;return{kind:"source",path:n.path,file:n,line:s}}if(i.kind==="symbol"){const n=i.id?t.symbol(i.id):void 0,s=n?t.file(n.file):void 0;if(!n||!s)return{kind:"unknown",message:"Not in the data."};let r=n.start_line;return e&&e.path===n.file&&e.line>=n.start_line&&e.line<=n.end_line&&(r=e.line),{kind:"source",path:s.path,file:s,symbol:n,line:r,range:[n.start_line,n.end_line]}}return{kind:"unknown",message:"Not in the data."}}function nf(i,t,e){return Math.min(e,Math.max(t,i))}function kl(i,t,e){return Math.max(0,(i-1)*t-Math.round(e/5))}function sf(i,t,e,n,s=40){if(n<=0)return[0,-1];const r=Math.max(0,Math.floor(i/e)-s),a=Math.min(n-1,Math.ceil((i+t)/e)+s);return[r,a]}function rf(i,t=8){let e=0;for(const n of i)e=n==="	"?e+t-e%t:e+1;return e}const si=18,qr=30;function af(i={}){return new of(i)}class of{constructor(t){w(this,"id","source");w(this,"title","Source");w(this,"key","S");w(this,"provider");w(this,"ctx",null);w(this,"index",null);w(this,"root",null);w(this,"els");w(this,"loaded",null);w(this,"plan",null);w(this,"seq",0);w(this,"rendered",[0,-1]);w(this,"raf",0);w(this,"jump",null);w(this,"flashLine",0);w(this,"docOpen",!0);w(this,"disposers",[]);w(this,"loadedCache",new Map);this.opts=t,this.provider=t.provider??Ou()}mount(t,e){this.ctx=e;const n=e.data;if(typeof n.onChange=="function"){const y=this.index instanceof Dl?this.index:new Dl(e.data);this.index=y,this.disposers.push(n.onChange(()=>y.invalidate()))}else this.index??(this.index=new vh(e.data.symbolsDoc,e.data.callsDoc));const s=de("kc9"),r=de("kc9-head"),a=de("kc9-doc"),o=de("kc9-fnbar"),l=de("kc9-scroll");l.tabIndex=0,l.setAttribute("aria-label","Source code");const c=de("kc9-spacer"),h=de("kc9-rows");c.append(h),l.append(c);const d=de("kc9-sites");d.hidden=!0;const u=de("kc9-msg");s.append(r,a,o,u,l,d),t.append(s),this.root=s,this.els={head:r,doc:a,fnbar:o,scroll:l,spacer:c,rows:h,sites:d,msg:u};const f=()=>this.schedule();l.addEventListener("scroll",f,{passive:!0}),h.addEventListener("click",y=>this.onRowsClick(y));const g=typeof ResizeObserver<"u"?new ResizeObserver(()=>this.schedule()):null;g==null||g.observe(l),this.disposers.push(()=>l.removeEventListener("scroll",f),()=>g==null?void 0:g.disconnect(),e.registerCommand({id:"src-next-fn",title:"Source: next function",key:"]",group:"Source",run:()=>this.stepFunction(1)}),e.registerCommand({id:"src-prev-fn",title:"Source: previous function",key:"[",group:"Source",run:()=>this.stepFunction(-1)}),e.registerCommand({id:"src-doc",title:"Source: show/hide kernel-doc",key:"D",group:"Source",run:()=>{this.docOpen=!this.docOpen,this.renderDoc()}}))}unmount(){var t;cancelAnimationFrame(this.raf);for(const e of this.disposers)e();this.disposers=[],(t=this.root)==null||t.remove(),this.root=null,this.loaded=null,this.plan=null,this.seq++}show(t){if(!this.ctx||!this.root)return;const e=this.ctx.data,n=ef(t,{file:a=>e.file(a),symbol:a=>e.symbol(a),dirExists:a=>!!e.dir(a)},this.jump);if(this.jump=null,this.plan=n,this.els.sites.hidden=!0,n.kind!=="source"){this.loaded=null,this.renderHead(),this.renderDoc(),this.message(n.message),this.renderRows(!0);return}const s=++this.seq,r=this.loadedCache.get(n.path);if(r){r.gen!==this.index.gen&&(r.gutter=this.index.gutter(r.file.path),r.gen=this.index.gen,this.loaded===r&&(this.rendered=[0,-1])),this.apply(n,r);return}this.message(`Loading ${n.path} ...`),this.provider.load(n.path).then(a=>{if(s!==this.seq||!this.root)return;if(!a){this.loaded=null,this.renderHead(),this.renderDoc(),this.message(`Source for ${n.path} isn't served by this build (${this.provider.label}). It is in the tree at the pin (${n.file.lines} lines); the fixture slice vendors only a few files.`),this.renderRows(!0);return}const o=this.prepare(a);for(this.loadedCache.set(n.path,o);this.loadedCache.size>8;)this.loadedCache.delete(this.loadedCache.keys().next().value);this.apply(n,o)}).catch(a=>{s===this.seq&&this.message(`Could not load ${n.path}: ${String(a)}`)})}prepare(t){const e=this.ctx.data.file(t.path),n=qu(t.lines,Gu(t.path,e==null?void 0:e.language));let s=0;for(const r of t.lines)s=Math.max(s,rf(r));return{file:t,tokens:n,gutter:this.index.gutter(t.path),gen:this.index.gen,maxCols:s}}apply(t,e){var o;const n=((o=this.loaded)==null?void 0:o.file.path)!==e.file.path;this.loaded=e,this.renderHead(),this.renderDoc();const s=t.file.lines!==e.file.lines.length;this.message(s?`Warning: ${e.file.lines.length} lines served but the tree says ${t.file.lines}. The source may not be at the pin.`:"");const{scroll:r,spacer:a}=this.els;a.style.height=`${e.file.lines.length*si+8}px`,a.style.width=`calc(${e.maxCols+2}ch + var(--kc9-gutter))`,this.flashLine=t.symbol||t.line>1?t.line:0,n&&(this.rendered=[0,-1]),r.scrollTop=kl(t.line,si,r.clientHeight||600),n&&(r.scrollLeft=0),this.renderRows(!0)}message(t){this.els.msg.textContent=t,this.els.msg.hidden=!t}renderHead(){var l;const{head:t}=this.els;t.replaceChildren();const e=this.plan;if(!e||e.kind!=="source"){t.append(te("kc9-path kc9-dim",(e==null?void 0:e.kind)==="dir"?e.path+"/":"No file"));return}const n=te("kc9-path",e.path);n.title="Show the file",n.classList.add("kc9-link"),n.addEventListener("click",()=>{var c;return(c=this.ctx)==null?void 0:c.select({kind:"file",path:e.path},{focus:!0})});const s=te("kc9-meta",""),r=(this.opts.commit??((l=this.ctx)==null?void 0:l.data.kernel.commit)??"").slice(0,12),a=this.loaded,o=[`${e.file.lines} lines`,e.file.language];if(a){const c=Iu(a.file),h=te("kc9-badge "+(c===!0?"kc9-ok":c===!1?"kc9-bad":"kc9-dim"),c===!0?`blob ${a.file.blob.slice(0,7)} @ ${r}`:c===!1?"blob mismatch":`unverified @ ${r}`);h.title=c===!0?`Served bytes hash to git blob ${a.file.blob}, the blob at ${r}. Source: ${a.file.origin}.`:c===!1?`Served bytes hash to ${a.file.blob}, expected ${a.file.expectedBlob}. Source: ${a.file.origin}.`:`No pinned blob id to compare against. Source: ${a.file.origin}.`,s.append(document.createTextNode(o.join(" · ")+" · "),h)}else s.textContent=o.join(" · ");t.append(n,s)}renderDoc(){const{doc:t}=this.els;t.replaceChildren();const e=this.plan,n=(e==null?void 0:e.kind)==="source"?e.symbol:void 0;if(t.hidden=!n,!n)return;const s=this.index,r=de("kc9-doc-top"),a=te("kc9-doc-name",n.name+(n.language==="asm"?"":"()")),o=te("kc9-dim",` lines ${n.start_line}-${n.end_line}`),l=[];n.static&&l.push("static"),n.inline&&l.push("inline"),n.exported&&l.push(n.exported);const c=te("kc9-link kc9-doc-toggle",this.docOpen?"hide doc (D)":"show doc (D)");if(c.addEventListener("click",()=>{this.docOpen=!this.docOpen,this.renderDoc()}),r.append(a,o,...l.map(f=>te("kc9-tag",f)),c),t.append(r),!this.docOpen)return;n.signature&&t.append(de("kc9-sig",n.signature));const h=this.loaded&&this.loaded.file.path===n.file?Ku(this.loaded.file.lines,n.start_line):null;h?t.append(this.renderKernelDoc(h,n)):this.loaded&&t.append(de("kc9-dim kc9-doc-none","No kernel-doc comment above this function."));const d=s.callers(n.id),u=s.callees(n.id);t.append(this.edgeList("Called from",d,"caller"),this.edgeList("Calls",u,"callee"))}renderKernelDoc(t,e){const n=de("kc9-kd"),s=de("kc9-kd-summary");if(s.append(...this.runs(t.summary,e)),t.name!==e.name&&s.append(te("kc9-warn",` (doc names ${t.name})`)),n.append(s),t.params.length){const a=document.createElement("dl");a.className="kc9-kd-params";for(const o of t.params){const l=document.createElement("dt");l.textContent="@"+o.name;const c=document.createElement("dd");c.append(...this.runs(o.desc,e)),a.append(l,c)}n.append(a)}for(const a of t.description?t.description.split(`

`):[]){const o=de("kc9-kd-p");o.append(...this.runs(a,e)),n.append(o)}for(const a of t.sections){const o=de("kc9-kd-sec");o.append(te("kc9-kd-sec-title",a.title+": "),...this.runs(a.body,e)),n.append(o)}const r=de("kc9-dim kc9-kd-src",`kernel-doc, lines ${t.startLine}-${t.endLine}`);return n.append(r),n}runs(t,e){const n=this.index,s=[];for(const r of tf(t)){if(r.t==="func"&&r.name){const a=lf(n,r.name,e.file);if(a){const o=te("kc9-link kc9-mono",r.s);o.title=a.id,o.addEventListener("click",()=>{var l;return(l=this.ctx)==null?void 0:l.select({kind:"symbol",id:a.id},{focus:!0})}),s.push(o);continue}}r.t==="text"?s.push(document.createTextNode(r.s)):s.push(te("kc9-mono kc9-kd-"+r.t,r.t==="param"?"@"+r.s:(r.t==="const",r.s)))}return s}edgeList(t,e,n){const s=de("kc9-edges");if(s.append(te("kc9-edges-title",`${t} (${e.length})`)),!e.length)return s.append(te("kc9-dim"," none in the data")),s;const r=[...e].sort((o,l)=>o.kind!==l.kind?o.kind==="direct"?-1:1:o.file===l.file?o.line-l.line:o.file.localeCompare(l.file)),a=de("kc9-edge-list");for(const o of r.slice(0,qr))a.append(this.edgeItem(o,n));return r.length>qr&&a.append(te("kc9-dim",`and ${r.length-qr} more`)),s.append(a),s}edgeItem(t,e){var h,d;const n=this.index,s=de("kc9-edge"+(t.confidence==="unconfirmed"?" kc9-unconf":"")),r=e==="caller"?t.caller:t.callee,a=r?n.symbol(r):void 0,o=a?a.name:t.callee_name,l=te(a?"kc9-link kc9-mono":"kc9-mono kc9-dim",o);a?(l.title=e==="caller"?`${a.id}, call at ${t.file}:${t.line}`:a.id,l.addEventListener("click",()=>{var u;e==="caller"&&(this.jump={path:t.file,line:t.line}),(u=this.ctx)==null||u.select({kind:"symbol",id:a.id},{focus:!0})})):l.title=`${t.callee_name} is not in symbols.json`,s.append(l);const c=te("kc9-link kc9-dim",` ${t.file===((h=this.loaded)==null?void 0:h.file.path)?"":t.file}:${t.line}`);if(c.title="Go to the call site",c.addEventListener("click",()=>this.goToLine(t.file,t.line)),s.append(c),t.kind==="indirect"){const u=t.via?`.${t.via.field}${t.via.table?` of ${t.via.table}`:""}`:"",f=t.confidence==="unconfirmed"?", unconfirmed":(d=t.confirmed_by)!=null&&d.startsWith("trace:")?`, confirmed by ${t.confirmed_by}`:"";s.append(te("kc9-tag kc9-tag-unconf",`indirect ${u}${f}`))}else(t.count??1)>1&&s.append(te("kc9-tag",`x${t.count}`));return s}schedule(){this.raf||(this.raf=requestAnimationFrame(()=>{this.raf=0,this.renderRows(!1)}))}renderRows(t){var f;const{rows:e,scroll:n,spacer:s}=this.els,r=this.loaded;if(!r){e.replaceChildren(),s.style.height="0px",this.rendered=[0,-1],this.renderFnBar();return}const[a,o]=sf(n.scrollTop,n.clientHeight||600,si,r.file.lines.length);if(!t&&a>=this.rendered[0]&&o<=this.rendered[1]&&this.rendered[1]>=0){this.renderFnBar();return}const l=Math.max(0,a-40),c=Math.min(r.file.lines.length-1,o+40);this.rendered=[l,c];const h=((f=this.plan)==null?void 0:f.kind)==="source"?this.plan:null,d=h==null?void 0:h.range,u=document.createDocumentFragment();for(let g=l;g<=c;g++)u.append(this.row(r,g+1,d));e.style.top=`${l*si}px`,e.replaceChildren(u),this.renderFnBar()}row(t,e,n){const s=de("kc9-row");n&&e>=n[0]&&e<=n[1]&&s.classList.add("kc9-in-sym"),e===this.flashLine&&s.classList.add("kc9-target");const r=te("kc9-ln",String(e)),a=te("kc9-g","");a.dataset.line=String(e);const o=t.gutter.defs.get(e),l=t.gutter.sites.get(e);o?(a.classList.add("kc9-g-def"),a.textContent=Fu(o)||"·",a.title=zu(o)+`
Click to select `+o.symbol.name,a.style.setProperty("--kc9-heat",String(t.gutter.maxCallers?o.callers/t.gutter.maxCallers:0))):l&&(a.classList.add(l.unconfirmedOnly?"kc9-g-unconf":"kc9-g-site"),a.textContent=l.unconfirmedOnly?`${l.edges.length}?`:`→${l.calls>1?l.calls:""}`,a.title=Bu(l)+`
Click for the list`);const c=te("kc9-code",""),h=t.tokens[e-1]??[],d=l?Hu(t.file.lines[e-1]??"",l.edges):[];return cf(c,h,d,o==null?void 0:o.symbol),s.append(r,a,c),s}renderFnBar(){const{fnbar:t,scroll:e}=this.els,n=this.loaded;if(!n){t.hidden=!0;return}const s=Math.floor((e.scrollTop+Math.round((e.clientHeight||600)/5))/si)+4,r=this.index.enclosing(n.file.path,s),a=n.gutter.functions.length,o=`${(r==null?void 0:r.id)??""}|${a}`;if(t.dataset.key===o)return;t.dataset.key=o,t.hidden=!1,t.replaceChildren();const l=jr("[","Previous function ([)",()=>this.stepFunction(-1)),c=jr("]","Next function (])",()=>this.stepFunction(1)),h=r?te("kc9-link kc9-mono",r.name+(r.language==="asm"?"":"()")):te("kc9-dim","file scope");r&&(h.title=`Select ${r.id}`,h.addEventListener("click",()=>{var d;return(d=this.ctx)==null?void 0:d.select({kind:"symbol",id:r.id},{focus:!1})})),t.append(l,c,te("kc9-dim","in "),h,te("kc9-dim kc9-right",`${a} function${a===1?"":"s"} in the data`))}onRowsClick(t){var l,c;const e=t.target,n=e.closest("[data-sym]");if(n!=null&&n.dataset.sym){(l=this.ctx)==null||l.select({kind:"symbol",id:n.dataset.sym},{focus:!0});return}const s=e.closest(".kc9-g"),r=Number(s==null?void 0:s.dataset.line);if(!s||!r||!this.loaded)return;const a=this.loaded.gutter.defs.get(r);if(a){(c=this.ctx)==null||c.select({kind:"symbol",id:a.symbol.id},{focus:!1});return}const o=this.loaded.gutter.sites.get(r);o&&this.showSites(r,o.edges)}showSites(t,e){const{sites:n}=this.els;n.replaceChildren();const s=de("kc9-sites-head");s.append(te("",`Line ${t}: ${e.length} edge${e.length===1?"":"s"}`),jr("x","Close",()=>n.hidden=!0)),n.append(s);for(const r of e)n.append(this.edgeItem(r,"callee"));n.hidden=!1}goToLine(t,e){var s,r,a,o,l;if(((s=this.loaded)==null?void 0:s.file.path)===t&&((r=this.plan)==null?void 0:r.kind)==="source"){this.flashLine=e,this.els.scroll.scrollTop=kl(e,si,this.els.scroll.clientHeight||600),this.renderRows(!0);return}const n=(a=this.index)==null?void 0:a.enclosing(t,e);this.jump={path:t,line:e},n?(o=this.ctx)==null||o.select({kind:"symbol",id:n.id},{focus:!0}):(l=this.ctx)==null||l.select({kind:"file",path:t},{focus:!0})}stepFunction(t){var o,l;const e=this.loaded;if(!e||!this.ctx)return;const n=e.gutter.functions;if(!n.length)return;const s=((o=this.plan)==null?void 0:o.kind)==="source"?this.plan:null,r=((l=s==null?void 0:s.symbol)==null?void 0:l.start_line)??Math.floor(this.els.scroll.scrollTop/si)+1,a=t>0?n.find(c=>c.start_line>r):[...n].reverse().find(c=>c.start_line<r);a&&this.ctx.select({kind:"symbol",id:a.id},{focus:!1})}}function lf(i,t,e){const n=i.functionsIn(e).find(r=>r.name===t);if(n)return n;const s=i.named(t);return s.length===1?s[0]:void 0}function cf(i,t,e,n){let s=0,r=0,a=!1;for(const o of t){const l=s,c=s+o.s.length;for(s=c;r<e.length&&e[r].end<=l;)r++;const h=e[r];if(h&&h.start===l&&h.end===c&&o.c==="id"){const d=te("kc9-call",o.s);d.dataset.sym=h.edge.callee,d.title=`${h.edge.callee} (click to open)`,i.append(d);continue}if(n&&!a&&o.c==="id"&&o.s===n.name){a=!0;const d=te("kc9-defname",o.s);i.append(d);continue}o.c==="txt"?i.append(document.createTextNode(o.s)):i.append(te("kc9-t-"+o.c,o.s))}}function de(i,t){const e=document.createElement("div");return e.className=i,t!==void 0&&(e.textContent=t),e}function te(i,t){const e=document.createElement("span");return i&&(e.className=i),e.textContent=t,e}function jr(i,t,e){const n=document.createElement("button");return n.className="kc9-btn",n.textContent=i,n.title=t,n.addEventListener("click",e),n}function No(i,t,e,n={}){var r;const s=(r=t==null?void 0:t.overlayHost)==null?void 0:r.call(t);return s?(i.style.cssText="position: relative",i.classList.add("kc-ovh-item",n.wide?"ds-card":"ds-legend"),n.wide&&i.classList.add("kc-ovh-wide"),s.append(i),s):e?(typeof getComputedStyle=="function"&&getComputedStyle(e).position==="static"&&(e.style.position="relative"),e.append(i),e):null}/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */const ko="187",In={ROTATE:0,DOLLY:1,PAN:2},vn={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},hf=0,Ol=1,df=2,ur=1,uf=2,hs=3,di=0,We=1,Pn=2,zi=0,fs=1,Fl=2,zl=3,Bl=4,ff=5,Ni=100,pf=101,mf=102,gf=103,_f=104,vf=200,xf=201,yf=202,Sf=203,yh=204,Sh=205,Mf=206,bf=207,Ef=208,wf=209,Tf=210,Af=211,Rf=212,Cf=213,Lf=214,Da=0,Ia=1,Ua=2,vs=3,Na=4,ka=5,Oa=6,Fa=7,Oo=0,Pf=1,Df=2,Un=0,Mh=1,bh=2,Eh=3,wh=4,Th=5,Ah=6,Rh=7,Ch=300,Vi=301,xs=302,Kr=303,Zr=304,za=1e3,Dn=1001,Ba=1002,Le=1003,If=1004,Cs=1005,Ve=1006,Jr=1007,qn=1008,Ye=1009,Lh=1010,Ph=1011,ys=1012,Fo=1013,Mn=1014,cn=1015,bn=1016,zo=1017,Bo=1018,Wi=1020,Dh=35902,Ih=35899,Uh=1021,Nh=1022,xn=1023,Kn=1026,jn=1027,Ho=1028,Go=1029,ui=1030,Vo=1031,Wo=1033,fr=33776,pr=33777,mr=33778,gr=33779,Ha=35840,Ga=35841,Va=35842,Wa=35843,Xa=36196,$a=37492,Ya=37496,qa=37488,ja=37489,Sr=37490,Ka=37491,Za=37808,Ja=37809,Qa=37810,to=37811,eo=37812,no=37813,io=37814,so=37815,ro=37816,ao=37817,oo=37818,lo=37819,co=37820,ho=37821,uo=36492,fo=36494,po=36495,mo=36283,go=36284,Mr=36285,_o=36286,Uf=3200,vo=0,Nf=1,Yn="",en="srgb",br="srgb-linear",Er="linear",ne="srgb",Qr=7680,kf=519,Of=512,Ff=513,zf=514,kh=515,Bf=516,Hf=517,Oh=518,Fh=519,zh=35044,Gf=35048,Hl="300 es",hn=2e3,Ss=2001;function Vf(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}function wr(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Wf(){const i=wr("canvas");return i.style.display="block",i}const Gl={};function Tr(...i){const t="THREE."+i.shift();console.log(t,...i)}function Bh(i){const t=i[0];if(typeof t=="string"&&t.startsWith("TSL:")){const e=i[1];e&&e.isStackTrace?i[0]+=" "+e.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Ut(...i){i=Bh(i);const t="THREE."+i.shift();{const e=i[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...i)}}function qt(...i){i=Bh(i);const t="THREE."+i.shift();{const e=i[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...i)}}function _r(...i){const t=i.join(" ");t in Gl||(Gl[t]=!0,Ut(...i))}function Xf(i,t,e){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(t,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:n()}}setTimeout(r,e)})}const $f={[Da]:Da,[Ua]:Oa,[Na]:Na,[vs]:ka,[Ia]:Ia,[Oa]:Ua,[Fa]:Fa,[ka]:vs};class Qn{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});const n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){const n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){const n=this._listeners;if(n===void 0)return;const s=n[t];if(s!==void 0){const r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){const e=this._listeners;if(e===void 0)return;const n=e[t.type];if(n!==void 0){t.target=this;const s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}}const Ie=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];let Vl=1234567;const Bi=Math.PI/180,Ms=180/Math.PI;function ti(){const i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Ie[i&255]+Ie[i>>8&255]+Ie[i>>16&255]+Ie[i>>24&255]+"-"+Ie[t&255]+Ie[t>>8&255]+"-"+Ie[t>>16&15|64]+Ie[t>>24&255]+"-"+Ie[e&63|128]+Ie[e>>8&255]+"-"+Ie[e>>16&255]+Ie[e>>24&255]+Ie[n&255]+Ie[n>>8&255]+Ie[n>>16&255]+Ie[n>>24&255]).toLowerCase()}function Vt(i,t,e){return Math.max(t,Math.min(e,i))}function Xo(i,t){return(i%t+t)%t}function Yf(i,t,e,n,s){return n+(i-t)*(s-n)/(e-t)}function qf(i,t,e){return i!==t?(e-i)/(t-i):0}function ps(i,t,e){return(1-e)*i+e*t}function jf(i,t,e,n){return ps(i,t,1-Math.exp(-e*n))}function Kf(i,t=1){return t-Math.abs(Xo(i,t*2)-t)}function Zf(i,t,e){return i<=t?0:i>=e?1:(i=(i-t)/(e-t),i*i*(3-2*i))}function Jf(i,t,e){return i<=t?0:i>=e?1:(i=(i-t)/(e-t),i*i*i*(i*(i*6-15)+10))}function Qf(i,t){return i+Math.floor(Math.random()*(t-i+1))}function tp(i,t){return i+Math.random()*(t-i)}function ep(i){return i*(.5-Math.random())}function np(i){i!==void 0&&(Vl=i);let t=Vl+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function ip(i){return i*Bi}function sp(i){return i*Ms}function rp(i){return i>0&&Number.isInteger(i)&&2**Math.round(Math.log2(i))===i}function ap(i){return Math.pow(2,Math.ceil(Math.log(i)/Math.LN2))}function Hh(i){return Math.pow(2,Math.floor(Math.log(i)/Math.LN2))}function op(i,t,e,n,s){const r=Math.cos,a=Math.sin,o=r(e/2),l=a(e/2),c=r((t+n)/2),h=a((t+n)/2),d=r((t-n)/2),u=a((t-n)/2),f=r((n-t)/2),g=a((n-t)/2);switch(s){case"XYX":i.set(o*h,l*d,l*u,o*c);break;case"YZY":i.set(l*u,o*h,l*d,o*c);break;case"ZXZ":i.set(l*d,l*u,o*h,o*c);break;case"XZX":i.set(o*h,l*g,l*f,o*c);break;case"YXY":i.set(l*f,o*h,l*g,o*c);break;case"ZYZ":i.set(l*g,l*f,o*h,o*c);break;default:Ut("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function Ur(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function $o(i,t){if(t.constructor===Float32Array)return i;const e=Ur(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/e,-1)}function Yo(i,t){if(t.constructor===Float32Array)return i;const e=Ur(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*e)}const lp={DEG2RAD:Bi,RAD2DEG:Ms,generateUUID:ti,clamp:Vt,euclideanModulo:Xo,mapLinear:Yf,inverseLerp:qf,lerp:ps,damp:jf,pingpong:Kf,smoothstep:Zf,smootherstep:Jf,randInt:Qf,randFloat:tp,randFloatSpread:ep,seededRandom:np,degToRad:ip,radToDeg:sp,isPowerOfTwo:rp,ceilPowerOfTwo:ap,floorPowerOfTwo:Hh,setQuaternionFromProperEuler:op,normalize:Yo,denormalize:$o},nl=class nl{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){const e=this.x,n=this.y,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6],this.y=s[1]*e+s[4]*n+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Vt(this.x,t.x,e.x),this.y=Vt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=Vt(this.x,t,e),this.y=Vt(this.y,t,e),this}clampLength(t,e){const n=this.length();return this.divideScalar(n||1).multiplyScalar(Vt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){const e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;const n=this.dot(t)/e;return Math.acos(Vt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){const e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){const n=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*n-a*s+t.x,this.y=r*s+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};nl.prototype.isVector2=!0;let At=nl;class Zn{constructor(t=0,e=0,n=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=s}static slerpFlat(t,e,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],d=n[s+3],u=r[a+0],f=r[a+1],g=r[a+2],y=r[a+3];if(d!==y||l!==u||c!==f||h!==g){let m=l*u+c*f+h*g+d*y;m<0&&(u=-u,f=-f,g=-g,y=-y,m=-m);let p=1-o;if(m<.9995){const S=Math.acos(m),A=Math.sin(S);p=Math.sin(p*S)/A,o=Math.sin(o*S)/A,l=l*p+u*o,c=c*p+f*o,h=h*p+g*o,d=d*p+y*o}else{l=l*p+u*o,c=c*p+f*o,h=h*p+g*o,d=d*p+y*o;const S=1/Math.sqrt(l*l+c*c+h*h+d*d);l*=S,c*=S,h*=S,d*=S}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=d}static multiplyQuaternionsFlat(t,e,n,s,r,a){const o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],d=r[a],u=r[a+1],f=r[a+2],g=r[a+3];return t[e]=o*g+h*d+l*f-c*u,t[e+1]=l*g+h*u+c*d-o*f,t[e+2]=c*g+h*f+o*u-l*d,t[e+3]=h*g-o*d-l*u-c*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,s){return this._x=t,this._y=e,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){const n=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),d=o(r/2),u=l(n/2),f=l(s/2),g=l(r/2);switch(a){case"XYZ":this._x=u*h*d+c*f*g,this._y=c*f*d-u*h*g,this._z=c*h*g+u*f*d,this._w=c*h*d-u*f*g;break;case"YXZ":this._x=u*h*d+c*f*g,this._y=c*f*d-u*h*g,this._z=c*h*g-u*f*d,this._w=c*h*d+u*f*g;break;case"ZXY":this._x=u*h*d-c*f*g,this._y=c*f*d+u*h*g,this._z=c*h*g+u*f*d,this._w=c*h*d-u*f*g;break;case"ZYX":this._x=u*h*d-c*f*g,this._y=c*f*d+u*h*g,this._z=c*h*g-u*f*d,this._w=c*h*d+u*f*g;break;case"YZX":this._x=u*h*d+c*f*g,this._y=c*f*d+u*h*g,this._z=c*h*g-u*f*d,this._w=c*h*d-u*f*g;break;case"XZY":this._x=u*h*d-c*f*g,this._y=c*f*d-u*h*g,this._z=c*h*g+u*f*d,this._w=c*h*d+u*f*g;break;default:Ut("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){const n=e/2,s=Math.sin(n);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){const e=t.elements,n=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],d=e[10],u=n+o+d;if(u>0){const f=.5/Math.sqrt(u+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(a-s)*f}else if(n>o&&n>d){const f=2*Math.sqrt(1+n-o-d);this._w=(h-l)/f,this._x=.25*f,this._y=(s+a)/f,this._z=(r+c)/f}else if(o>d){const f=2*Math.sqrt(1+o-n-d);this._w=(r-c)/f,this._x=(s+a)/f,this._y=.25*f,this._z=(l+h)/f}else{const f=2*Math.sqrt(1+d-n-o);this._w=(a-s)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Vt(this.dot(t),-1,1)))}rotateTowards(t,e){const n=this.angleTo(t);if(n===0)return this;const s=Math.min(1,e/n);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){const n=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(n=-n,s=-s,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){const c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){const t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}const il=class il{constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Wl.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Wl.setFromAxisAngle(t,e))}applyMatrix3(t){const e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6]*s,this.y=r[1]*e+r[4]*n+r[7]*s,this.z=r[2]*e+r[5]*n+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){const e=this.x,n=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(t){const e=this.x,n=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*s-o*n),h=2*(o*e-r*s),d=2*(r*n-a*e);return this.x=e+l*c+a*d-o*h,this.y=n+l*h+o*c-r*d,this.z=s+l*d+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){const e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*s,this.y=r[1]*e+r[5]*n+r[9]*s,this.z=r[2]*e+r[6]*n+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Vt(this.x,t.x,e.x),this.y=Vt(this.y,t.y,e.y),this.z=Vt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=Vt(this.x,t,e),this.y=Vt(this.y,t,e),this.z=Vt(this.z,t,e),this}clampLength(t,e){const n=this.length();return this.divideScalar(n||1).multiplyScalar(Vt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){const n=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(t){const e=t.lengthSq();if(e===0)return this.set(0,0,0);const n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return ta.copy(this).projectOnVector(t),this.sub(ta)}reflect(t){return this.sub(ta.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){const e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;const n=this.dot(t)/e;return Math.acos(Vt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){const e=this.x-t.x,n=this.y-t.y,s=this.z-t.z;return e*e+n*n+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){const s=Math.sin(e)*t;return this.x=s*Math.sin(n),this.y=Math.cos(e)*t,this.z=s*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){const e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){const e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};il.prototype.isVector3=!0;let k=il;const ta=new k,Wl=new Zn,sl=class sl{constructor(t,e,n,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c)}set(t,e,n,s,r,a,o,l,c){const h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){const e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){const e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){const n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],d=n[7],u=n[2],f=n[5],g=n[8],y=s[0],m=s[3],p=s[6],S=s[1],A=s[4],b=s[7],R=s[2],T=s[5],_=s[8];return r[0]=a*y+o*S+l*R,r[3]=a*m+o*A+l*T,r[6]=a*p+o*b+l*_,r[1]=c*y+h*S+d*R,r[4]=c*m+h*A+d*T,r[7]=c*p+h*b+d*_,r[2]=u*y+f*S+g*R,r[5]=u*m+f*A+g*T,r[8]=u*p+f*b+g*_,this}multiplyScalar(t){const e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){const t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){const t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],d=h*a-o*c,u=o*l-h*r,f=c*r-a*l,g=e*d+n*u+s*f;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);const y=1/g;return t[0]=d*y,t[1]=(s*c-h*n)*y,t[2]=(o*n-s*a)*y,t[3]=u*y,t[4]=(h*e-s*l)*y,t[5]=(s*r-o*e)*y,t[6]=f*y,t[7]=(n*l-c*e)*y,t[8]=(a*e-n*r)*y,this}transpose(){let t;const e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){const e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,s,r,a,o){const l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return _r("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(ea.makeScale(t,e)),this}rotate(t){return _r("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(ea.makeRotation(-t)),this}translate(t,e){return _r("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(ea.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){const e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){const e=this.elements,n=t.elements;for(let s=0;s<9;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){const n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}};sl.prototype.isMatrix3=!0;let Ft=sl;const ea=new Ft,Xl=new Ft().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),$l=new Ft().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function cp(){const i={enabled:!0,workingColorSpace:br,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===ne&&(s.r=Nn(s.r),s.g=Nn(s.g),s.b=Nn(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===ne&&(s.r=Hi(s.r),s.g=Hi(s.g),s.b=Hi(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Yn?Er:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[br]:{primaries:t,whitePoint:n,transfer:Er,toXYZ:Xl,fromXYZ:$l,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:en},outputColorSpaceConfig:{drawingBufferColorSpace:en}},[en]:{primaries:t,whitePoint:n,transfer:ne,toXYZ:Xl,fromXYZ:$l,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:en}}}),i}const $t=cp();function Nn(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function Hi(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}let gi;class hp{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{gi===void 0&&(gi=wr("canvas")),gi.width=t.width,gi.height=t.height;const s=gi.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),n=gi}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){const e=wr("canvas");e.width=t.width,e.height=t.height;const n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);const s=n.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Nn(r[a]/255)*255;return n.putImageData(s,0,0),e}else if(t.data){const e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(Nn(e[n]/255)*255):e[n]=Nn(e[n]);return{data:e,width:t.width,height:t.height}}else return Ut("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}}let dp=0;class qo{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:dp++}),this.uuid=ti(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){const e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){const e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];const n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(na(s[a].image)):r.push(na(s[a]))}else r=na(s);n.url=r}return e||(t.images[this.uuid]=n),n}}function na(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?hp.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Ut("Texture: Unable to serialize Texture."),{})}let up=0;const ia=new k;class Ne extends Qn{constructor(t=Ne.DEFAULT_IMAGE,e=Ne.DEFAULT_MAPPING,n=Dn,s=Dn,r=Ve,a=qn,o=xn,l=Ye,c=Ne.DEFAULT_ANISOTROPY,h=Yn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:up++}),this.uuid=ti(),this.name="",this.source=new qo(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new At(0,0),this.repeat=new At(1,1),this.center=new At(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ft,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(ia).x}get height(){return this.source.getSize(ia).y}get depth(){return this.source.getSize(ia).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(const e in t){const n=t[e];if(n===void 0){Ut(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}const s=this[e];if(s===void 0){Ut(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[e]=n}}toJSON(t){const e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];const n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Ch)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case za:t.x=t.x-Math.floor(t.x);break;case Dn:t.x=t.x<0?0:1;break;case Ba:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case za:t.y=t.y-Math.floor(t.y);break;case Dn:t.y=t.y<0?0:1;break;case Ba:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}}Ne.DEFAULT_IMAGE=null;Ne.DEFAULT_MAPPING=Ch;Ne.DEFAULT_ANISOTROPY=1;const rl=class rl{constructor(t=0,e=0,n=0,s=1){this.x=t,this.y=e,this.z=n,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,s){return this.x=t,this.y=e,this.z=n,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){const e=this.x,n=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*n+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);const e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,n,s,r;const l=t.elements,c=l[0],h=l[4],d=l[8],u=l[1],f=l[5],g=l[9],y=l[2],m=l[6],p=l[10];if(Math.abs(h-u)<.01&&Math.abs(d-y)<.01&&Math.abs(g-m)<.01){if(Math.abs(h+u)<.1&&Math.abs(d+y)<.1&&Math.abs(g+m)<.1&&Math.abs(c+f+p-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;const A=(c+1)/2,b=(f+1)/2,R=(p+1)/2,T=(h+u)/4,_=(d+y)/4,M=(g+m)/4;return A>b&&A>R?A<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(A),s=T/n,r=_/n):b>R?b<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(b),n=T/s,r=M/s):R<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(R),n=_/r,s=M/r),this.set(n,s,r,e),this}let S=Math.sqrt((m-g)*(m-g)+(d-y)*(d-y)+(u-h)*(u-h));return Math.abs(S)<.001&&(S=1),this.x=(m-g)/S,this.y=(d-y)/S,this.z=(u-h)/S,this.w=Math.acos((c+f+p-1)/2),this}setFromMatrixPosition(t){const e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Vt(this.x,t.x,e.x),this.y=Vt(this.y,t.y,e.y),this.z=Vt(this.z,t.z,e.z),this.w=Vt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=Vt(this.x,t,e),this.y=Vt(this.y,t,e),this.z=Vt(this.z,t,e),this.w=Vt(this.w,t,e),this}clampLength(t,e){const n=this.length();return this.divideScalar(n||1).multiplyScalar(Vt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};rl.prototype.isVector4=!0;let he=rl;class fp extends Qn{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Ve,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new he(0,0,t,e),this.scissorTest=!1,this.viewport=new he(0,0,t,e),this.textures=[];const s=n.count;for(let r=0;r<s;r++)this.textures[r]=new Ne({width:t,height:e,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){const e={minFilter:Ve,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=t,this.textures[s].image.height=e,this.textures[s].image.depth=n,this.textures[s].isData3DTexture!==!0&&(this.textures[s].isArrayTexture=this.textures[s].image.depth>1);this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;const s=Object.assign({},t.textures[e].image);this.textures[e].source=new qo(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){const e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Sn extends fp{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}}class Gh extends Ne{constructor(t=null,e=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Le,this.minFilter=Le,this.wrapR=Dn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}}class pp extends Ne{constructor(t=null,e=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Le,this.minFilter=Le,this.wrapR=Dn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}}const Ir=class Ir{constructor(t,e,n,s,r,a,o,l,c,h,d,u,f,g,y,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c,h,d,u,f,g,y,m)}set(t,e,n,s,r,a,o,l,c,h,d,u,f,g,y,m){const p=this.elements;return p[0]=t,p[4]=e,p[8]=n,p[12]=s,p[1]=r,p[5]=a,p[9]=o,p[13]=l,p[2]=c,p[6]=h,p[10]=d,p[14]=u,p[3]=f,p[7]=g,p[11]=y,p[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new Ir().fromArray(this.elements)}copy(t){const e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){const e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){const e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();const e=this.elements,n=t.elements,s=1/_i.setFromMatrixColumn(t,0).length(),r=1/_i.setFromMatrixColumn(t,1).length(),a=1/_i.setFromMatrixColumn(t,2).length();return e[0]=n[0]*s,e[1]=n[1]*s,e[2]=n[2]*s,e[3]=0,e[4]=n[4]*r,e[5]=n[5]*r,e[6]=n[6]*r,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){const e=this.elements,n=t.x,s=t.y,r=t.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),d=Math.sin(r);if(t.order==="XYZ"){const u=a*h,f=a*d,g=o*h,y=o*d;e[0]=l*h,e[4]=-l*d,e[8]=c,e[1]=f+g*c,e[5]=u-y*c,e[9]=-o*l,e[2]=y-u*c,e[6]=g+f*c,e[10]=a*l}else if(t.order==="YXZ"){const u=l*h,f=l*d,g=c*h,y=c*d;e[0]=u+y*o,e[4]=g*o-f,e[8]=a*c,e[1]=a*d,e[5]=a*h,e[9]=-o,e[2]=f*o-g,e[6]=y+u*o,e[10]=a*l}else if(t.order==="ZXY"){const u=l*h,f=l*d,g=c*h,y=c*d;e[0]=u-y*o,e[4]=-a*d,e[8]=g+f*o,e[1]=f+g*o,e[5]=a*h,e[9]=y-u*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){const u=a*h,f=a*d,g=o*h,y=o*d;e[0]=l*h,e[4]=g*c-f,e[8]=u*c+y,e[1]=l*d,e[5]=y*c+u,e[9]=f*c-g,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){const u=a*l,f=a*c,g=o*l,y=o*c;e[0]=l*h,e[4]=y-u*d,e[8]=g*d+f,e[1]=d,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=f*d+g,e[10]=u-y*d}else if(t.order==="XZY"){const u=a*l,f=a*c,g=o*l,y=o*c;e[0]=l*h,e[4]=-d,e[8]=c*h,e[1]=u*d+y,e[5]=a*h,e[9]=f*d-g,e[2]=g*d-f,e[6]=o*h,e[10]=y*d+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(mp,t,gp)}lookAt(t,e,n){const s=this.elements;return Xe.subVectors(t,e),Xe.lengthSq()===0&&(Xe.z=1),Xe.normalize(),Hn.crossVectors(n,Xe),Hn.lengthSq()===0&&(Math.abs(n.z)===1?Xe.x+=1e-4:Xe.z+=1e-4,Xe.normalize(),Hn.crossVectors(n,Xe)),Hn.normalize(),Ls.crossVectors(Xe,Hn),s[0]=Hn.x,s[4]=Ls.x,s[8]=Xe.x,s[1]=Hn.y,s[5]=Ls.y,s[9]=Xe.y,s[2]=Hn.z,s[6]=Ls.z,s[10]=Xe.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){const n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],d=n[5],u=n[9],f=n[13],g=n[2],y=n[6],m=n[10],p=n[14],S=n[3],A=n[7],b=n[11],R=n[15],T=s[0],_=s[4],M=s[8],D=s[12],L=s[1],U=s[5],O=s[9],W=s[13],P=s[2],V=s[6],Y=s[10],G=s[14],nt=s[3],X=s[7],Q=s[11],et=s[15];return r[0]=a*T+o*L+l*P+c*nt,r[4]=a*_+o*U+l*V+c*X,r[8]=a*M+o*O+l*Y+c*Q,r[12]=a*D+o*W+l*G+c*et,r[1]=h*T+d*L+u*P+f*nt,r[5]=h*_+d*U+u*V+f*X,r[9]=h*M+d*O+u*Y+f*Q,r[13]=h*D+d*W+u*G+f*et,r[2]=g*T+y*L+m*P+p*nt,r[6]=g*_+y*U+m*V+p*X,r[10]=g*M+y*O+m*Y+p*Q,r[14]=g*D+y*W+m*G+p*et,r[3]=S*T+A*L+b*P+R*nt,r[7]=S*_+A*U+b*V+R*X,r[11]=S*M+A*O+b*Y+R*Q,r[15]=S*D+A*W+b*G+R*et,this}multiplyScalar(t){const e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){const t=this.elements,e=t[0],n=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],d=t[6],u=t[10],f=t[14],g=t[3],y=t[7],m=t[11],p=t[15],S=l*f-c*u,A=o*f-c*d,b=o*u-l*d,R=a*f-c*h,T=a*u-l*h,_=a*d-o*h;return e*(y*S-m*A+p*b)-n*(g*S-m*R+p*T)+s*(g*A-y*R+p*_)-r*(g*b-y*T+m*_)}determinantAffine(){const t=this.elements,e=t[0],n=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-n*(r*h-o*l)+s*(r*c-a*l)}transpose(){const t=this.elements;let e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){const s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=n),this}invert(){const t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],d=t[9],u=t[10],f=t[11],g=t[12],y=t[13],m=t[14],p=t[15],S=e*o-n*a,A=e*l-s*a,b=e*c-r*a,R=n*l-s*o,T=n*c-r*o,_=s*c-r*l,M=h*y-d*g,D=h*m-u*g,L=h*p-f*g,U=d*m-u*y,O=d*p-f*y,W=u*p-f*m,P=S*W-A*O+b*U+R*L-T*D+_*M;if(P===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const V=1/P;return t[0]=(o*W-l*O+c*U)*V,t[1]=(s*O-n*W-r*U)*V,t[2]=(y*_-m*T+p*R)*V,t[3]=(u*T-d*_-f*R)*V,t[4]=(l*L-a*W-c*D)*V,t[5]=(e*W-s*L+r*D)*V,t[6]=(m*b-g*_-p*A)*V,t[7]=(h*_-u*b+f*A)*V,t[8]=(a*O-o*L+c*M)*V,t[9]=(n*L-e*O-r*M)*V,t[10]=(g*T-y*b+p*S)*V,t[11]=(d*b-h*T-f*S)*V,t[12]=(o*D-a*U-l*M)*V,t[13]=(e*U-n*D+s*M)*V,t[14]=(y*A-g*R-m*S)*V,t[15]=(h*R-d*A+u*S)*V,this}scale(t){const e=this.elements,n=t.x,s=t.y,r=t.z;return e[0]*=n,e[4]*=s,e[8]*=r,e[1]*=n,e[5]*=s,e[9]*=r,e[2]*=n,e[6]*=s,e[10]*=r,e[3]*=n,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){const t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,s))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){const e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){const e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){const e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){const n=Math.cos(e),s=Math.sin(e),r=1-n,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,s,r,a){return this.set(1,n,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,n){const s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,d=o+o,u=r*c,f=r*h,g=r*d,y=a*h,m=a*d,p=o*d,S=l*c,A=l*h,b=l*d,R=n.x,T=n.y,_=n.z;return s[0]=(1-(y+p))*R,s[1]=(f+b)*R,s[2]=(g-A)*R,s[3]=0,s[4]=(f-b)*T,s[5]=(1-(u+p))*T,s[6]=(m+S)*T,s[7]=0,s[8]=(g+A)*_,s[9]=(m-S)*_,s[10]=(1-(u+y))*_,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,n){const s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];const r=this.determinantAffine();if(r===0)return n.set(1,1,1),e.identity(),this;let a=_i.set(s[0],s[1],s[2]).length();const o=_i.set(s[4],s[5],s[6]).length(),l=_i.set(s[8],s[9],s[10]).length();r<0&&(a=-a),sn.copy(this);const c=1/a,h=1/o,d=1/l;return sn.elements[0]*=c,sn.elements[1]*=c,sn.elements[2]*=c,sn.elements[4]*=h,sn.elements[5]*=h,sn.elements[6]*=h,sn.elements[8]*=d,sn.elements[9]*=d,sn.elements[10]*=d,e.setFromRotationMatrix(sn),n.x=a,n.y=o,n.z=l,this}makePerspective(t,e,n,s,r,a,o=hn,l=!1){const c=this.elements,h=2*r/(e-t),d=2*r/(n-s),u=(e+t)/(e-t),f=(n+s)/(n-s);let g,y;if(l)g=r/(a-r),y=a*r/(a-r);else if(o===hn)g=-(a+r)/(a-r),y=-2*a*r/(a-r);else if(o===Ss)g=-a/(a-r),y=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=d,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=g,c[14]=y,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,n,s,r,a,o=hn,l=!1){const c=this.elements,h=2/(e-t),d=2/(n-s),u=-(e+t)/(e-t),f=-(n+s)/(n-s);let g,y;if(l)g=1/(a-r),y=a/(a-r);else if(o===hn)g=-2/(a-r),y=-(a+r)/(a-r);else if(o===Ss)g=-1/(a-r),y=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=d,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=g,c[14]=y,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){const e=this.elements,n=t.elements;for(let s=0;s<16;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){const n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}};Ir.prototype.isMatrix4=!0;let Zt=Ir;const _i=new k,sn=new Zt,mp=new k(0,0,0),gp=new k(1,1,1),Hn=new k,Ls=new k,Xe=new k,Yl=new Zt,ql=new Zn;class Jn{constructor(t=0,e=0,n=0,s=Jn.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,s=this._order){return this._x=t,this._y=e,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){const s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],d=s[2],u=s[6],f=s[10];switch(e){case"XYZ":this._y=Math.asin(Vt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Vt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-d,r),this._z=0);break;case"ZXY":this._x=Math.asin(Vt(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-d,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Vt(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(u,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(Vt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-d,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-Vt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:Ut("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return Yl.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Yl,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return ql.setFromEuler(this),this.setFromQuaternion(ql,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Jn.DEFAULT_ORDER="XYZ";class jo{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}}let _p=0;const jl=new k,vi=new Zn,Tn=new Zt,Ps=new k,Ji=new k,vp=new k,xp=new Zn,Kl=new k(1,0,0),Zl=new k(0,1,0),Jl=new k(0,0,1),Ql={type:"added"},yp={type:"removed"},xi={type:"childadded",child:null},sa={type:"childremoved",child:null};class xe extends Qn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:_p++}),this.uuid=ti(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=xe.DEFAULT_UP.clone();const t=new k,e=new Jn,n=new Zn,s=new k(1,1,1);function r(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new Zt},normalMatrix:{value:new Ft}}),this.matrix=new Zt,this.matrixWorld=new Zt,this.matrixAutoUpdate=xe.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=xe.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new jo,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return vi.setFromAxisAngle(t,e),this.quaternion.multiply(vi),this}rotateOnWorldAxis(t,e){return vi.setFromAxisAngle(t,e),this.quaternion.premultiply(vi),this}rotateX(t){return this.rotateOnAxis(Kl,t)}rotateY(t){return this.rotateOnAxis(Zl,t)}rotateZ(t){return this.rotateOnAxis(Jl,t)}translateOnAxis(t,e){return jl.copy(t).applyQuaternion(this.quaternion),this.position.add(jl.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(Kl,t)}translateY(t){return this.translateOnAxis(Zl,t)}translateZ(t){return this.translateOnAxis(Jl,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Tn.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?Ps.copy(t):Ps.set(t,e,n);const s=this.parent;this.updateWorldMatrix(!0,!1),Ji.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Tn.lookAt(Ji,Ps,this.up):Tn.lookAt(Ps,Ji,this.up),this.quaternion.setFromRotationMatrix(Tn),s&&(Tn.extractRotation(s.matrixWorld),vi.setFromRotationMatrix(Tn),this.quaternion.premultiply(vi.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(qt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(Ql),xi.child=t,this.dispatchEvent(xi),xi.child=null):qt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}const e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(yp),sa.child=t,this.dispatchEvent(sa),sa.child=null),this}removeFromParent(){const t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Tn.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Tn.multiply(t.parent.matrixWorld)),t.applyMatrix4(Tn),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(Ql),xi.child=t,this.dispatchEvent(xi),xi.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,s=this.children.length;n<s;n++){const a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);const s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ji,t,vp),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ji,xp,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);const e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);const e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);const e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverseVisible(t)}traverseAncestors(t){const e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);const t=this.pivot;if(t!==null){const e=t.x,n=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*n-r[8]*s,r[13]+=n-r[1]*e-r[5]*n-r[9]*s,r[14]+=s-r[2]*e-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);const e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){const s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),e===!0){const r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}}toJSON(t){const e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});const s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);const o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){const l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){const d=l[c];r(t.shapes,d)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){const l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){const o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),d=a(t.shapes),u=a(t.skeletons),f=a(t.animations),g=a(t.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),d.length>0&&(n.shapes=d),u.length>0&&(n.skeletons=u),f.length>0&&(n.animations=f),g.length>0&&(n.nodes=g)}return n.object=s,n;function a(o){const l=[];for(const c in o){const h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){const s=t.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}}xe.DEFAULT_UP=new k(0,1,0);xe.DEFAULT_MATRIX_AUTO_UPDATE=!0;xe.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;class yn extends xe{constructor(){super(),this.isGroup=!0,this.type="Group"}}const Sp={type:"move"};class ra{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new yn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new yn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new k,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new k),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new yn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new k,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new k,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){const e=this._hand;if(e)for(const n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let s=null,r=null,a=null;const o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(const y of t.hand.values()){const m=e.getJointPose(y,n),p=this._getHandJoint(c,y);m!==null&&(p.matrix.fromArray(m.transform.matrix),p.matrix.decompose(p.position,p.quaternion,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=m.radius),p.visible=m!==null}const h=c.joints["index-finger-tip"],d=c.joints["thumb-tip"],u=h.position.distanceTo(d.position),f=.02,g=.005;c.inputState.pinching&&u>f+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&u<=f-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(s=e.getPose(t.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Sp)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){const n=new yn;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}}const Vh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Gn={h:0,s:0,l:0},Ds={h:0,s:0,l:0};function aa(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}class Pt{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){const s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=en){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,$t.colorSpaceToWorking(this,e),this}setRGB(t,e,n,s=$t.workingColorSpace){return this.r=t,this.g=e,this.b=n,$t.colorSpaceToWorking(this,s),this}setHSL(t,e,n,s=$t.workingColorSpace){if(t=Xo(t,1),e=Vt(e,0,1),n=Vt(n,0,1),e===0)this.r=this.g=this.b=n;else{const r=n<=.5?n*(1+e):n+e-n*e,a=2*n-r;this.r=aa(a,r,t+1/3),this.g=aa(a,r,t),this.b=aa(a,r,t-1/3)}return $t.colorSpaceToWorking(this,s),this}setStyle(t,e=en){function n(r){r!==void 0&&parseFloat(r)<1&&Ut("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r;const a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Ut("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){const r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Ut("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=en){const n=Vh[t.toLowerCase()];return n!==void 0?this.setHex(n,e):Ut("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Nn(t.r),this.g=Nn(t.g),this.b=Nn(t.b),this}copyLinearToSRGB(t){return this.r=Hi(t.r),this.g=Hi(t.g),this.b=Hi(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=en){return $t.workingToColorSpace(Ue.copy(this),t),Math.round(Vt(Ue.r*255,0,255))*65536+Math.round(Vt(Ue.g*255,0,255))*256+Math.round(Vt(Ue.b*255,0,255))}getHexString(t=en){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=$t.workingColorSpace){$t.workingToColorSpace(Ue.copy(this),e);const n=Ue.r,s=Ue.g,r=Ue.b,a=Math.max(n,s,r),o=Math.min(n,s,r);let l,c;const h=(o+a)/2;if(o===a)l=0,c=0;else{const d=a-o;switch(c=h<=.5?d/(a+o):d/(2-a-o),a){case n:l=(s-r)/d+(s<r?6:0);break;case s:l=(r-n)/d+2;break;case r:l=(n-s)/d+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=$t.workingColorSpace){return $t.workingToColorSpace(Ue.copy(this),e),t.r=Ue.r,t.g=Ue.g,t.b=Ue.b,t}getStyle(t=en){$t.workingToColorSpace(Ue.copy(this),t);const e=Ue.r,n=Ue.g,s=Ue.b;return t!==en?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(t,e,n){return this.getHSL(Gn),this.setHSL(Gn.h+t,Gn.s+e,Gn.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(Gn),t.getHSL(Ds);const n=ps(Gn.h,Ds.h,e),s=ps(Gn.s,Ds.s,e),r=ps(Gn.l,Ds.l,e);return this.setHSL(n,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){const e=this.r,n=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*n+r[6]*s,this.g=r[1]*e+r[4]*n+r[7]*s,this.b=r[2]*e+r[5]*n+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const Ue=new Pt;Pt.NAMES=Vh;class Ko{constructor(t,e=1,n=1e3){this.isFog=!0,this.name="",this.color=new Pt(t),this.near=e,this.far=n}clone(){return new Ko(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}}class Mp extends xe{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Jn,this.environmentIntensity=1,this.environmentRotation=new Jn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){const e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}}const rn=new k,An=new k,oa=new k,Rn=new k,yi=new k,Si=new k,tc=new k,la=new k,ca=new k,ha=new k,da=new he,ua=new he,fa=new he;class qe{constructor(t=new k,e=new k,n=new k){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,s){s.subVectors(n,e),rn.subVectors(t,e),s.cross(rn);const r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,n,s,r){rn.subVectors(s,e),An.subVectors(n,e),oa.subVectors(t,e);const a=rn.dot(rn),o=rn.dot(An),l=rn.dot(oa),c=An.dot(An),h=An.dot(oa),d=a*c-o*o;if(d===0)return r.set(0,0,0),null;const u=1/d,f=(c*l-o*h)*u,g=(a*h-o*l)*u;return r.set(1-f-g,g,f)}static containsPoint(t,e,n,s){return this.getBarycoord(t,e,n,s,Rn)===null?!1:Rn.x>=0&&Rn.y>=0&&Rn.x+Rn.y<=1}static getInterpolation(t,e,n,s,r,a,o,l){return this.getBarycoord(t,e,n,s,Rn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Rn.x),l.addScaledVector(a,Rn.y),l.addScaledVector(o,Rn.z),l)}static getInterpolatedAttribute(t,e,n,s,r,a){return da.setScalar(0),ua.setScalar(0),fa.setScalar(0),da.fromBufferAttribute(t,e),ua.fromBufferAttribute(t,n),fa.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(da,r.x),a.addScaledVector(ua,r.y),a.addScaledVector(fa,r.z),a}static isFrontFacing(t,e,n,s){return rn.subVectors(n,e),An.subVectors(t,e),rn.cross(An).dot(s)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,s){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,n,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return rn.subVectors(this.c,this.b),An.subVectors(this.a,this.b),rn.cross(An).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return qe.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return qe.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,s,r){return qe.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}containsPoint(t){return qe.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return qe.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){const n=this.a,s=this.b,r=this.c;let a,o;yi.subVectors(s,n),Si.subVectors(r,n),la.subVectors(t,n);const l=yi.dot(la),c=Si.dot(la);if(l<=0&&c<=0)return e.copy(n);ca.subVectors(t,s);const h=yi.dot(ca),d=Si.dot(ca);if(h>=0&&d<=h)return e.copy(s);const u=l*d-h*c;if(u<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(n).addScaledVector(yi,a);ha.subVectors(t,r);const f=yi.dot(ha),g=Si.dot(ha);if(g>=0&&f<=g)return e.copy(r);const y=f*c-l*g;if(y<=0&&c>=0&&g<=0)return o=c/(c-g),e.copy(n).addScaledVector(Si,o);const m=h*g-f*d;if(m<=0&&d-h>=0&&f-g>=0)return tc.subVectors(r,s),o=(d-h)/(d-h+(f-g)),e.copy(s).addScaledVector(tc,o);const p=1/(m+y+u);return a=y*p,o=u*p,e.copy(n).addScaledVector(yi,a).addScaledVector(Si,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}}class Fn{constructor(t=new k(1/0,1/0,1/0),e=new k(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(an.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(an.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){const n=an.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);const n=t.geometry;if(n!==void 0){const r=n.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,an):an.fromBufferAttribute(r,a),an.applyMatrix4(t.matrixWorld),this.expandByPoint(an);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Is.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Is.copy(n.boundingBox)),Is.applyMatrix4(t.matrixWorld),this.union(Is)}const s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,an),an.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(Qi),Us.subVectors(this.max,Qi),Mi.subVectors(t.a,Qi),bi.subVectors(t.b,Qi),Ei.subVectors(t.c,Qi),Vn.subVectors(bi,Mi),Wn.subVectors(Ei,bi),ri.subVectors(Mi,Ei);let e=[0,-Vn.z,Vn.y,0,-Wn.z,Wn.y,0,-ri.z,ri.y,Vn.z,0,-Vn.x,Wn.z,0,-Wn.x,ri.z,0,-ri.x,-Vn.y,Vn.x,0,-Wn.y,Wn.x,0,-ri.y,ri.x,0];return!pa(e,Mi,bi,Ei,Us)||(e=[1,0,0,0,1,0,0,0,1],!pa(e,Mi,bi,Ei,Us))?!1:(Ns.crossVectors(Vn,Wn),e=[Ns.x,Ns.y,Ns.z],pa(e,Mi,bi,Ei,Us))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,an).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(an).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Cn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Cn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Cn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Cn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Cn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Cn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Cn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Cn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Cn),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}}const Cn=[new k,new k,new k,new k,new k,new k,new k,new k],an=new k,Is=new Fn,Mi=new k,bi=new k,Ei=new k,Vn=new k,Wn=new k,ri=new k,Qi=new k,Us=new k,Ns=new k,ai=new k;function pa(i,t,e,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){ai.fromArray(i,r);const o=s.x*Math.abs(ai.x)+s.y*Math.abs(ai.y)+s.z*Math.abs(ai.z),l=t.dot(ai),c=e.dot(ai),h=n.dot(ai);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}const me=new k,ks=new At;let bp=0;class kn extends Qn{constructor(t,e,n=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:bp++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=zh,this.updateRanges=[],this.gpuType=cn,this.version=0,this._normalizationScale=t!==void 0?Ur(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[n+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)ks.fromBufferAttribute(this,e),ks.applyMatrix3(t),this.setXY(e,ks.x,ks.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)me.fromBufferAttribute(this,e),me.applyMatrix3(t),this.setXYZ(e,me.x,me.y,me.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)me.fromBufferAttribute(this,e),me.applyMatrix4(t),this.setXYZ(e,me.x,me.y,me.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)me.fromBufferAttribute(this,e),me.applyNormalMatrix(t),this.setXYZ(e,me.x,me.y,me.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)me.fromBufferAttribute(this,e),me.transformDirection(t),this.setXYZ(e,me.x,me.y,me.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=this._denormalize(n)),n}setComponent(t,e,n){return this.normalized&&(n=this._normalize(n)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){const e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):$o(t,this.array)}_normalize(t){const e=this._normalizationScale;return e!==void 0?Math.round(t*e):Yo(t,this.array)}}class Wh extends kn{constructor(t,e,n){super(new Uint16Array(t),e,n)}}class Xh extends kn{constructor(t,e,n){super(new Uint32Array(t),e,n)}}class ye extends kn{constructor(t,e,n){super(new Float32Array(t),e,n)}}const Ep=new Fn,ts=new k,ma=new k;class Yi{constructor(t=new k,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){const n=this.center;e!==void 0?n.copy(e):Ep.setFromPoints(t).getCenter(n);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,n.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){const e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){const n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;ts.subVectors(t,this.center);const e=ts.lengthSq();if(e>this.radius*this.radius){const n=Math.sqrt(e),s=(n-this.radius)*.5;this.center.addScaledVector(ts,s/n),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(ma.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(ts.copy(t.center).add(ma)),this.expandByPoint(ts.copy(t.center).sub(ma))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}}let wp=0;const tn=new Zt,ga=new xe,wi=new k,$e=new Fn,es=new Fn,Te=new k;class je extends Qn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:wp++}),this.uuid=ti(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Vf(t)?Xh:Wh)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){const e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);const n=this.attributes.normal;if(n!==void 0){const r=new Ft().getNormalMatrix(t);n.applyNormalMatrix(r),n.needsUpdate=!0}const s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return tn.makeRotationFromQuaternion(t),this.applyMatrix4(tn),this}rotateX(t){return tn.makeRotationX(t),this.applyMatrix4(tn),this}rotateY(t){return tn.makeRotationY(t),this.applyMatrix4(tn),this}rotateZ(t){return tn.makeRotationZ(t),this.applyMatrix4(tn),this}translate(t,e,n){return tn.makeTranslation(t,e,n),this.applyMatrix4(tn),this}scale(t,e,n){return tn.makeScale(t,e,n),this.applyMatrix4(tn),this}lookAt(t){return ga.lookAt(t),ga.updateMatrix(),this.applyMatrix4(ga.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(wi).negate(),this.translate(wi.x,wi.y,wi.z),this}setFromPoints(t){const e=this.getAttribute("position");if(e===void 0){const n=[];for(let s=0,r=t.length;s<r;s++){const a=t[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new ye(n,3))}else{const n=Math.min(t.length,e.count);for(let s=0;s<n;s++){const r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Ut("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Fn);const t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){qt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new k(-1/0,-1/0,-1/0),new k(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,s=e.length;n<s;n++){const r=e[n];$e.setFromBufferAttribute(r),this.morphTargetsRelative?(Te.addVectors(this.boundingBox.min,$e.min),this.boundingBox.expandByPoint(Te),Te.addVectors(this.boundingBox.max,$e.max),this.boundingBox.expandByPoint(Te)):(this.boundingBox.expandByPoint($e.min),this.boundingBox.expandByPoint($e.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&qt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Yi);const t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){qt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new k,1/0);return}if(t){const n=this.boundingSphere.center;if($e.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){const o=e[r];es.setFromBufferAttribute(o),this.morphTargetsRelative?(Te.addVectors($e.min,es.min),$e.expandByPoint(Te),Te.addVectors($e.max,es.max),$e.expandByPoint(Te)):($e.expandByPoint(es.min),$e.expandByPoint(es.max))}$e.getCenter(n);let s=0;for(let r=0,a=t.count;r<a;r++)Te.fromBufferAttribute(t,r),s=Math.max(s,n.distanceToSquared(Te));if(e)for(let r=0,a=e.length;r<a;r++){const o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)Te.fromBufferAttribute(o,c),l&&(wi.fromBufferAttribute(t,c),Te.add(wi)),s=Math.max(s,n.distanceToSquared(Te))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&qt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){qt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const n=e.position,s=e.normal,r=e.uv;let a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new kn(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));const o=[],l=[],c=new Uint8Array(n.count);for(let D=0;D<n.count;D++)o[D]=new k,l[D]=new k;const h=new k,d=new k,u=new k,f=new At,g=new At,y=new At,m=new k,p=new k;function S(D,L,U){c[D]=c[L]=c[U]=1,h.fromBufferAttribute(n,D),d.fromBufferAttribute(n,L),u.fromBufferAttribute(n,U),f.fromBufferAttribute(r,D),g.fromBufferAttribute(r,L),y.fromBufferAttribute(r,U),d.sub(h),u.sub(h),g.sub(f),y.sub(f);const O=1/(g.x*y.y-y.x*g.y);isFinite(O)&&(m.copy(d).multiplyScalar(y.y).addScaledVector(u,-g.y).multiplyScalar(O),p.copy(u).multiplyScalar(g.x).addScaledVector(d,-y.x).multiplyScalar(O),o[D].add(m),o[L].add(m),o[U].add(m),l[D].add(p),l[L].add(p),l[U].add(p))}let A=this.groups;A.length===0&&(A=[{start:0,count:t.count}]);for(let D=0,L=A.length;D<L;++D){const U=A[D],O=U.start,W=U.count;for(let P=O,V=O+W;P<V;P+=3)S(t.getX(P+0),t.getX(P+1),t.getX(P+2))}const b=new k,R=new k,T=new k,_=new k;function M(D){T.fromBufferAttribute(s,D),_.copy(T);const L=o[D];b.copy(L),b.sub(T.multiplyScalar(T.dot(L))).normalize(),R.crossVectors(_,L);const O=R.dot(l[D])<0?-1:1;a.setXYZW(D,b.x,b.y,b.z,O)}for(let D=0,L=n.count;D<L;++D)c[D]&&M(D);this._transformed=!0}computeVertexNormals(){const t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new kn(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let u=0,f=n.count;u<f;u++)n.setXYZ(u,0,0,0);const s=new k,r=new k,a=new k,o=new k,l=new k,c=new k,h=new k,d=new k;if(t)for(let u=0,f=t.count;u<f;u+=3){const g=t.getX(u+0),y=t.getX(u+1),m=t.getX(u+2);s.fromBufferAttribute(e,g),r.fromBufferAttribute(e,y),a.fromBufferAttribute(e,m),h.subVectors(a,r),d.subVectors(s,r),h.cross(d),o.fromBufferAttribute(n,g),l.fromBufferAttribute(n,y),c.fromBufferAttribute(n,m),o.add(h),l.add(h),c.add(h),n.setXYZ(g,o.x,o.y,o.z),n.setXYZ(y,l.x,l.y,l.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let u=0,f=e.count;u<f;u+=3)s.fromBufferAttribute(e,u+0),r.fromBufferAttribute(e,u+1),a.fromBufferAttribute(e,u+2),h.subVectors(a,r),d.subVectors(s,r),h.cross(d),n.setXYZ(u+0,h.x,h.y,h.z),n.setXYZ(u+1,h.x,h.y,h.z),n.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){const t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)Te.fromBufferAttribute(t,e),Te.normalize(),t.setXYZ(e,Te.x,Te.y,Te.z)}toNonIndexed(){function t(o,l){const c=o.array,h=o.itemSize,d=o.normalized,u=new c.constructor(l.length*h);let f=0,g=0;for(let y=0,m=l.length;y<m;y++){o.isInterleavedBufferAttribute?f=l[y]*o.data.stride+o.offset:f=l[y]*h;for(let p=0;p<h;p++)u[g++]=c[f++]}return new kn(u,h,d)}if(this.index===null)return Ut("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const e=new je,n=this.index.array,s=this.attributes;for(const o in s){const l=s[o],c=t(l,n);e.setAttribute(o,c)}const r=this.morphAttributes;for(const o in r){const l=[],c=r[o];for(let h=0,d=c.length;h<d;h++){const u=c[h],f=t(u,n);l.push(f)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;const a=this.groups;for(let o=0,l=a.length;o<l;o++){const c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){const t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){const l=this.parameters;for(const c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};const e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});const n=this.attributes;for(const l in n){const c=n[l];t.data.attributes[l]=c.toJSON(t.data)}const s={};let r=!1;for(const l in this.morphAttributes){const c=this.morphAttributes[l],h=[];for(let d=0,u=c.length;d<u;d++){const f=c[d];h.push(f.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);const a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));const o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const e={};this.name=t.name;const n=t.index;n!==null&&this.setIndex(n.clone());const s=t.attributes;for(const c in s){const h=s[c];this.setAttribute(c,h.clone(e))}const r=t.morphAttributes;for(const c in r){const h=[],d=r[c];for(let u=0,f=d.length;u<f;u++)h.push(d[u].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;const a=t.groups;for(let c=0,h=a.length;c<h;c++){const d=a[c];this.addGroup(d.start,d.count,d.materialIndex)}const o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());const l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Tp{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=zh,this.updateRanges=[],this.version=0,this.uuid=ti()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,n){t*=this.stride,n*=e.stride;for(let s=0,r=this.stride;s<r;s++)this.array[t+s]=e.array[n+s];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});const e=ec(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=this.array.slice(0).buffer);const n=new this.array.constructor(t.arrayBuffers[e]),s=new this.constructor(n,this.stride);return s.setUsage(this.usage),s}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});const e=ec(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=Array.from(new Uint32Array(this.array.slice(0).buffer)));const n={uuid:this.uuid,buffer:e,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}}function ec(i){return i.buffer._uuid===void 0&&(i.buffer._uuid=ti()),i.byteOffset===0&&i.byteLength===i.buffer.byteLength?i.buffer._uuid:i.buffer._uuid+":"+i.byteOffset+":"+i.byteLength}const Fe=new k;class Ar{constructor(t,e,n,s=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=n,this.normalized=s,this._normalizationScale=t!==void 0?Ur(t.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,n=this.data.count;e<n;e++)Fe.fromBufferAttribute(this,e),Fe.applyMatrix4(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Fe.fromBufferAttribute(this,e),Fe.applyNormalMatrix(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Fe.fromBufferAttribute(this,e),Fe.transformDirection(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}getComponent(t,e){let n=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(n=this._denormalize(n)),n}setComponent(t,e,n){return this.normalized&&(n=this._normalize(n)),this.data.array[t*this.data.stride+this.offset+e]=n,this}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=this._denormalize(e)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=this._denormalize(e)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=this._denormalize(e)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=this._denormalize(e)),e}setXY(t,e,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),n=this._normalize(n)),this.data.array[t+0]=e,this.data.array[t+1]=n,this}setXYZ(t,e,n,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=s,this.data.array[t+3]=r,this}clone(t){if(t===void 0){Tr("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");const e=[];for(let n=0;n<this.count;n++){const s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[s+r])}return new kn(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new Ar(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){Tr("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");const e=[];for(let n=0;n<this.count;n++){const s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[s+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(t){const e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):$o(t,this.data.array)}_normalize(t){const e=this._normalizationScale;return e!==void 0?Math.round(t*e):Yo(t,this.data.array)}}const _a=new k,Ap=new k,Rp=new Ft;class gn{constructor(t=new k(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,s){return this.normal.set(t,e,n),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){const s=_a.subVectors(n,e).cross(Ap.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){const t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){const s=t.delta(_a),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;const a=-(t.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(s,a)}intersectsLine(t){const e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){const n=e||Rp.getNormalMatrix(t),s=this.coplanarPoint(_a).applyMatrix4(t),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}}let Cp=0;class pi extends Qn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Cp++}),this.uuid=ti(),this.name="",this.type="Material",this.blending=fs,this.side=di,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=yh,this.blendDst=Sh,this.blendEquation=Ni,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Pt(0,0,0),this.blendAlpha=0,this.depthFunc=vs,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=kf,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Qr,this.stencilZFail=Qr,this.stencilZPass=Qr,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(const e in t){const n=t[e];if(n===void 0){Ut(`Material: parameter '${e}' has value of undefined.`);continue}const s=this[e];if(s===void 0){Ut(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[e]=n}}toJSON(t){const e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});const n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){const a=[];for(const o in r){const l=r[o];delete l.metadata,a.push(l)}return a}if(e){const r=s(t.textures),a=s(t.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Pt().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(n=>new gn().fromJSON(n))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let n=t.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new At().fromArray(n)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new At().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;const e=t.clippingPlanes;let n=null;if(e!==null){const s=e.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=e[r].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}}class Lp extends pi{constructor(t){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new Pt(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.rotation=t.rotation,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}}let Ti;const ns=new k,Ai=new k,Ri=new k,Ci=new At,is=new At,$h=new Zt,Os=new k,ss=new k,Fs=new k,nc=new At,va=new At,ic=new At;class rb extends xe{constructor(t=new Lp){if(super(),this.isSprite=!0,this.type="Sprite",Ti===void 0){Ti=new je;const e=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),n=new Tp(e,5);Ti.setIndex([0,1,2,0,2,3]),Ti.setAttribute("position",new Ar(n,3,0,!1)),Ti.setAttribute("uv",new Ar(n,2,3,!1))}this.geometry=Ti,this.material=t,this.center=new At(.5,.5),this.count=1}intersectsFrustum(t){return t.intersectsSprite(this)}raycast(t,e){t.camera===null&&qt('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Ai.setFromMatrixScale(this.matrixWorld),$h.copy(t.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(t.camera.matrixWorldInverse,this.matrixWorld),Ri.setFromMatrixPosition(this.modelViewMatrix),t.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Ai.multiplyScalar(-Ri.z);const n=this.material.rotation;let s,r;n!==0&&(r=Math.cos(n),s=Math.sin(n));const a=this.center;zs(Os.set(-.5,-.5,0),Ri,a,Ai,s,r),zs(ss.set(.5,-.5,0),Ri,a,Ai,s,r),zs(Fs.set(.5,.5,0),Ri,a,Ai,s,r),nc.set(0,0),va.set(1,0),ic.set(1,1);let o=t.ray.intersectTriangle(Os,ss,Fs,!1,ns);if(o===null&&(zs(ss.set(-.5,.5,0),Ri,a,Ai,s,r),va.set(0,1),o=t.ray.intersectTriangle(Os,Fs,ss,!1,ns),o===null))return;const l=t.ray.origin.distanceTo(ns);l<t.near||l>t.far||e.push({distance:l,point:ns.clone(),uv:qe.getInterpolation(ns,Os,ss,Fs,nc,va,ic,new At),face:null,object:this})}copy(t,e){return super.copy(t,e),t.center!==void 0&&this.center.copy(t.center),this.material=t.material,this}toJSON(t){const e=super.toJSON(t);return e.object.center=this.center.toArray(),e}}function zs(i,t,e,n,s,r){Ci.subVectors(i,e).addScalar(.5).multiply(n),s!==void 0?(is.x=r*Ci.x-s*Ci.y,is.y=s*Ci.x+r*Ci.y):is.copy(Ci),i.copy(t),i.x+=is.x,i.y+=is.y,i.applyMatrix4($h)}const Ln=new k,xa=new k,Bs=new k,Hs=new k;class Nr{constructor(t=new k,e=new k(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Ln)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);const n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){const e=Ln.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Ln.copy(this.origin).addScaledVector(this.direction,e),Ln.distanceToSquared(t))}distanceSqToSegment(t,e,n,s){xa.copy(t).add(e).multiplyScalar(.5),Bs.copy(e).sub(t).normalize(),Hs.copy(this.origin).sub(xa);const r=t.distanceTo(e)*.5,a=-this.direction.dot(Bs),o=Hs.dot(this.direction),l=-Hs.dot(Bs),c=Hs.lengthSq(),h=Math.abs(1-a*a);let d,u,f,g;if(h>0)if(d=a*l-o,u=a*o-l,g=r*h,d>=0)if(u>=-g)if(u<=g){const y=1/h;d*=y,u*=y,f=d*(d+a*u+2*o)+u*(a*d+u+2*l)+c}else u=r,d=Math.max(0,-(a*u+o)),f=-d*d+u*(u+2*l)+c;else u=-r,d=Math.max(0,-(a*u+o)),f=-d*d+u*(u+2*l)+c;else u<=-g?(d=Math.max(0,-(-a*r+o)),u=d>0?-r:Math.min(Math.max(-r,-l),r),f=-d*d+u*(u+2*l)+c):u<=g?(d=0,u=Math.min(Math.max(-r,-l),r),f=u*(u+2*l)+c):(d=Math.max(0,-(a*r+o)),u=d>0?r:Math.min(Math.max(-r,-l),r),f=-d*d+u*(u+2*l)+c);else u=a>0?-r:r,d=Math.max(0,-(a*u+o)),f=-d*d+u*(u+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,d),s&&s.copy(xa).addScaledVector(Bs,u),f}intersectSphere(t,e){if(t.radius<0)return null;Ln.subVectors(t.center,this.origin);const n=Ln.dot(this.direction),s=Ln.dot(Ln)-n*n,r=t.radius*t.radius;if(s>r)return null;const a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){const e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;const n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){const n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){const e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,s,r,a,o,l;const c=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,u=this.origin;return c>=0?(n=(t.min.x-u.x)*c,s=(t.max.x-u.x)*c):(n=(t.max.x-u.x)*c,s=(t.min.x-u.x)*c),h>=0?(r=(t.min.y-u.y)*h,a=(t.max.y-u.y)*h):(r=(t.max.y-u.y)*h,a=(t.min.y-u.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),d>=0?(o=(t.min.z-u.z)*d,l=(t.max.z-u.z)*d):(o=(t.max.z-u.z)*d,l=(t.min.z-u.z)*d),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,e)}intersectsBox(t){return this.intersectBox(t,Ln)!==null}intersectTriangle(t,e,n,s,r){const a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,d=t.x-a.x,u=t.y-a.y,f=t.z-a.z,g=e.x-a.x,y=e.y-a.y,m=e.z-a.z,p=n.x-a.x,S=n.y-a.y,A=n.z-a.z,b=Math.abs(l),R=Math.abs(c),T=Math.abs(h);let _,M,D,L,U,O,W,P,V,Y,G,nt;if(b>=R&&b>=T?(D=l,O=d,V=g,nt=p,l>=0?(_=c,M=h,L=u,U=f,W=y,P=m,Y=S,G=A):(_=h,M=c,L=f,U=u,W=m,P=y,Y=A,G=S)):R>=T?(D=c,O=u,V=y,nt=S,c>=0?(_=h,M=l,L=f,U=d,W=m,P=g,Y=A,G=p):(_=l,M=h,L=d,U=f,W=g,P=m,Y=p,G=A)):(D=h,O=f,V=m,nt=A,h>=0?(_=l,M=c,L=d,U=u,W=g,P=y,Y=p,G=S):(_=c,M=l,L=u,U=d,W=y,P=g,Y=S,G=p)),D===0)return null;const X=_/D,Q=M/D,et=1/D,xt=L-X*O,Nt=U-Q*O,j=W-X*V,at=P-Q*V,yt=Y-X*nt,Et=G-Q*nt,mt=yt*at-Et*j,kt=xt*Et-Nt*yt,oe=j*Nt-at*xt;if(s){if(mt<0||kt<0||oe<0)return null}else if((mt<0||kt<0||oe<0)&&(mt>0||kt>0||oe>0))return null;const Rt=mt+kt+oe;if(Rt===0)return null;const jt=et*(mt*O+kt*V+oe*nt);return(Rt>0?jt<0:jt>0)?null:this.at(jt/Rt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class Zo extends pi{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Pt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Jn,this.combine=Oo,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}}const sc=new Zt,oi=new Nr,Gs=new Yi,rc=new k,Vs=new k,Ws=new k,Xs=new k,ya=new k,$s=new k,ac=new k,Ys=new k;class En extends xe{constructor(t=new je,e=new Zo){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){const e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){const s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){const o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){const n=this.geometry,s=n.attributes.position,r=n.morphAttributes.position,a=n.morphTargetsRelative;e.fromBufferAttribute(s,t);const o=this.morphTargetInfluences;if(r&&o){$s.set(0,0,0);for(let l=0,c=r.length;l<c;l++){const h=o[l],d=r[l];h!==0&&(ya.fromBufferAttribute(d,t),a?$s.addScaledVector(ya,h):$s.addScaledVector(ya.sub(e),h))}e.add($s)}return e}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){const n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Gs.copy(n.boundingSphere),Gs.applyMatrix4(r),oi.copy(t.ray).recast(t.near),!(Gs.containsPoint(oi.origin)===!1&&(oi.intersectSphere(Gs,rc)===null||oi.origin.distanceToSquared(rc)>(t.far-t.near)**2))&&(sc.copy(r).invert(),oi.copy(t.ray).applyMatrix4(sc),!(n.boundingBox!==null&&oi.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,oi)))}_computeIntersections(t,e,n){let s;const r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,d=r.attributes.normal,u=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,y=u.length;g<y;g++){const m=u[g],p=a[m.materialIndex],S=Math.max(m.start,f.start),A=Math.min(o.count,Math.min(m.start+m.count,f.start+f.count));for(let b=S,R=A;b<R;b+=3){const T=o.getX(b),_=o.getX(b+1),M=o.getX(b+2);s=qs(this,p,t,n,c,h,d,T,_,M),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{const g=Math.max(0,f.start),y=Math.min(o.count,f.start+f.count);for(let m=g,p=y;m<p;m+=3){const S=o.getX(m),A=o.getX(m+1),b=o.getX(m+2);s=qs(this,a,t,n,c,h,d,S,A,b),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let g=0,y=u.length;g<y;g++){const m=u[g],p=a[m.materialIndex],S=Math.max(m.start,f.start),A=Math.min(l.count,Math.min(m.start+m.count,f.start+f.count));for(let b=S,R=A;b<R;b+=3){const T=b,_=b+1,M=b+2;s=qs(this,p,t,n,c,h,d,T,_,M),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{const g=Math.max(0,f.start),y=Math.min(l.count,f.start+f.count);for(let m=g,p=y;m<p;m+=3){const S=m,A=m+1,b=m+2;s=qs(this,a,t,n,c,h,d,S,A,b),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}}}function Pp(i,t,e,n,s,r,a,o){let l;if(t.side===We?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,t.side===di,o),l===null)return null;Ys.copy(o),Ys.applyMatrix4(i.matrixWorld);const c=e.ray.origin.distanceTo(Ys);return c<e.near||c>e.far?null:{distance:c,point:Ys.clone(),object:i}}function qs(i,t,e,n,s,r,a,o,l,c){i.getVertexPosition(o,Vs),i.getVertexPosition(l,Ws),i.getVertexPosition(c,Xs);const h=Pp(i,t,e,n,Vs,Ws,Xs,ac);if(h){const d=new k;qe.getBarycoord(ac,Vs,Ws,Xs,d),s&&(h.uv=qe.getInterpolatedAttribute(s,o,l,c,d,new At)),r&&(h.uv1=qe.getInterpolatedAttribute(r,o,l,c,d,new At)),a&&(h.normal=qe.getInterpolatedAttribute(a,o,l,c,d,new k),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));const u={a:o,b:l,c,normal:new k,materialIndex:0};qe.getNormal(Vs,Ws,Xs,u.normal),h.face=u,h.barycoord=d}return h}class Yh extends Ne{constructor(t=null,e=1,n=1,s,r,a,o,l,c=Le,h=Le,d,u){super(null,a,o,l,c,h,s,r,d,u),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class Rr extends kn{constructor(t,e,n,s=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){const t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}}const Li=new Zt,oc=new Zt,js=[],lc=new Fn,Dp=new Zt,rs=new En,as=new Yi;class Cr extends En{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new Rr(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,Dp)}computeBoundingBox(){const t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new Fn),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Li),lc.copy(t.boundingBox).applyMatrix4(Li),this.boundingBox.union(lc)}computeBoundingSphere(){const t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new Yi),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Li),as.copy(t.boundingSphere).applyMatrix4(Li),this.boundingSphere.union(as)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){const n=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=t*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(t,e){const n=this.matrixWorld,s=this.count;if(rs.geometry=this.geometry,rs.material=this.material,rs.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),as.copy(this.boundingSphere),as.applyMatrix4(n),t.ray.intersectsSphere(as)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Li),oc.multiplyMatrices(n,Li),rs.matrixWorld=oc,rs.raycast(t,js);for(let a=0,o=js.length;a<o;a++){const l=js[a];l.instanceId=r,l.object=this,e.push(l)}js.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new Rr(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){const n=e.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new Yh(new Float32Array(s*this.count),s,this.count,Ho,cn));const r=this.morphTexture.source.data.data;let a=0;for(let c=0;c<n.length;c++)a+=n[c];const o=this.geometry.morphTargetsRelative?1:1-a,l=s*t;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}}const li=new Yi,Ip=new At(.5,.5),Ks=new k;class bs{constructor(t=new gn,e=new gn,n=new gn,s=new gn,r=new gn,a=new gn){this.planes=[t,e,n,s,r,a]}set(t,e,n,s,r,a){const o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){const e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=hn,n=!1){const s=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],d=r[5],u=r[6],f=r[7],g=r[8],y=r[9],m=r[10],p=r[11],S=r[12],A=r[13],b=r[14],R=r[15];if(s[0].setComponents(c-a,f-h,p-g,R-S).normalize(),s[1].setComponents(c+a,f+h,p+g,R+S).normalize(),s[2].setComponents(c+o,f+d,p+y,R+A).normalize(),s[3].setComponents(c-o,f-d,p-y,R-A).normalize(),n)s[4].setComponents(l,u,m,b).normalize(),s[5].setComponents(c-l,f-u,p-m,R-b).normalize();else if(s[4].setComponents(c-l,f-u,p-m,R-b).normalize(),e===hn)s[5].setComponents(c+l,f+u,p+m,R+b).normalize();else if(e===Ss)s[5].setComponents(l,u,m,b).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),li.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{const e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),li.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(li)}intersectsSprite(t){li.center.set(0,0,0);const e=Ip.distanceTo(t.center);return li.radius=.7071067811865476+e,li.applyMatrix4(t.matrixWorld),this.intersectsSphere(li)}intersectsSphere(t){const e=this.planes,n=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(t){const e=this.planes;for(let n=0;n<6;n++){const s=e[n];if(Ks.x=s.normal.x>0?t.max.x:t.min.x,Ks.y=s.normal.y>0?t.max.y:t.min.y,Ks.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(Ks)<0)return!1}return!0}containsPoint(t){const e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}const cc=new Zt;class Jo{constructor(){this.coordinateSystem=hn,this._frustums=[],this._count=0}setFromArrayCamera(t){const e=t.cameras,n=this._frustums;for(let s=0;s<e.length;s++){const r=e[s];cc.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new bs),n[s].setFromProjectionMatrix(cc,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){const e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){const e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){const e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){const e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){const e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;const e=this._frustums,n=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new bs),e[s].copy(n[s]);return this._count=t._count,this}clone(){return new Jo().copy(this)}}class Es extends pi{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Pt(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}}const Lr=new k,Pr=new k,hc=new Zt,os=new Nr,Zs=new Yi,Sa=new k,dc=new k;class Up extends xe{constructor(t=new je,e=new Es){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){const t=this.geometry;if(t.index===null){const e=t.attributes.position,n=[0];for(let s=1,r=e.count;s<r;s++)Lr.fromBufferAttribute(e,s-1),Pr.fromBufferAttribute(e,s),n[s]=n[s-1],n[s]+=Lr.distanceTo(Pr);t.setAttribute("lineDistance",new ye(n,1))}else Ut("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){const n=this.geometry,s=this.matrixWorld,r=t.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Zs.copy(n.boundingSphere),Zs.applyMatrix4(s),Zs.radius+=r,t.ray.intersectsSphere(Zs)===!1)return;hc.copy(s).invert(),os.copy(t.ray).applyMatrix4(hc);const o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=this.isLineSegments?2:1,h=n.index,u=n.attributes.position;if(h!==null){const f=Math.max(0,a.start),g=Math.min(h.count,a.start+a.count);for(let y=f,m=g-1;y<m;y+=c){const p=h.getX(y),S=h.getX(y+1),A=Js(this,t,os,l,p,S,y);A&&e.push(A)}if(this.isLineLoop){const y=h.getX(g-1),m=h.getX(f),p=Js(this,t,os,l,y,m,g-1);p&&e.push(p)}}else{const f=Math.max(0,a.start),g=Math.min(u.count,a.start+a.count);for(let y=f,m=g-1;y<m;y+=c){const p=Js(this,t,os,l,y,y+1,y);p&&e.push(p)}if(this.isLineLoop){const y=Js(this,t,os,l,g-1,f,g-1);y&&e.push(y)}}}updateMorphTargets(){const e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){const s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){const o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}}function Js(i,t,e,n,s,r,a){const o=i.geometry.attributes.position;if(Lr.fromBufferAttribute(o,s),Pr.fromBufferAttribute(o,r),e.distanceSqToSegment(Lr,Pr,Sa,dc)>n)return;Sa.applyMatrix4(i.matrixWorld);const c=t.ray.origin.distanceTo(Sa);if(!(c<t.near||c>t.far))return{distance:c,point:dc.clone().applyMatrix4(i.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:i}}const uc=new k,fc=new k;class xo extends Up{constructor(t,e){super(t,e),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){const t=this.geometry;if(t.index===null){const e=t.attributes.position,n=[];for(let s=0,r=e.count;s<r;s+=2)uc.fromBufferAttribute(e,s),fc.fromBufferAttribute(e,s+1),n[s]=s===0?0:n[s-1],n[s+1]=n[s]+uc.distanceTo(fc);t.setAttribute("lineDistance",new ye(n,1))}else Ut("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}}class qh extends Ne{constructor(t=[],e=Vi,n,s,r,a,o,l,c,h){super(t,e,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}}class ab extends Ne{constructor(t,e,n,s,r,a,o,l,c){super(t,e,n,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}}class Xi extends Ne{constructor(t,e,n=Mn,s,r,a,o=Le,l=Le,c,h=Kn,d=1){if(h!==Kn&&h!==jn)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");const u={width:t,height:e,depth:d};super(u,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new qo(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){const e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}}class jh extends Xi{constructor(t,e=Mn,n=Vi,s,r,a=Le,o=Le,l,c=Kn){const h={width:t,height:t,depth:1},d=[h,h,h,h,h,h];super(t,t,e,n,s,r,a,o,l,c),this.image=d,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}}class Kh extends Ne{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}}class dn extends je{constructor(t=1,e=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};const o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);const l=[],c=[],h=[],d=[];let u=0,f=0;g("z","y","x",-1,-1,n,e,t,a,r,0),g("z","y","x",1,-1,n,e,-t,a,r,1),g("x","z","y",1,1,t,n,e,s,a,2),g("x","z","y",1,-1,t,n,-e,s,a,3),g("x","y","z",1,-1,t,e,n,s,r,4),g("x","y","z",-1,-1,t,e,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new ye(c,3)),this.setAttribute("normal",new ye(h,3)),this.setAttribute("uv",new ye(d,2));function g(y,m,p,S,A,b,R,T,_,M,D){const L=b/_,U=R/M,O=b/2,W=R/2,P=T/2,V=_+1,Y=M+1;let G=0,nt=0;const X=new k;for(let Q=0;Q<Y;Q++){const et=Q*U-W;for(let xt=0;xt<V;xt++){const Nt=xt*L-O;X[y]=Nt*S,X[m]=et*A,X[p]=P,c.push(X.x,X.y,X.z),X[y]=0,X[m]=0,X[p]=T>0?1:-1,h.push(X.x,X.y,X.z),d.push(xt/_),d.push(1-Q/M),G+=1}}for(let Q=0;Q<M;Q++)for(let et=0;et<_;et++){const xt=u+et+V*Q,Nt=u+et+V*(Q+1),j=u+(et+1)+V*(Q+1),at=u+(et+1)+V*Q;l.push(xt,Nt,at),l.push(Nt,j,at),nt+=6}o.addGroup(f,nt,D),f+=nt,u+=G}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new dn(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}}class Zh extends je{constructor(t=1,e=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};const c=this;s=Math.floor(s),r=Math.floor(r);const h=[],d=[],u=[],f=[];let g=0;const y=[],m=n/2;let p=0;S(),a===!1&&(t>0&&A(!0),e>0&&A(!1)),this.setIndex(h),this.setAttribute("position",new ye(d,3)),this.setAttribute("normal",new ye(u,3)),this.setAttribute("uv",new ye(f,2));function S(){const b=new k,R=new k;let T=0;const _=(e-t)/n;for(let M=0;M<=r;M++){const D=[],L=M/r,U=L*(e-t)+t;for(let O=0;O<=s;O++){const W=O/s,P=W*l+o,V=Math.sin(P),Y=Math.cos(P);R.x=U*V,R.y=-L*n+m,R.z=U*Y,d.push(R.x,R.y,R.z),b.set(V,_,Y).normalize(),u.push(b.x,b.y,b.z),f.push(W,1-L),D.push(g++)}y.push(D)}for(let M=0;M<s;M++)for(let D=0;D<r;D++){const L=y[D][M],U=y[D+1][M],O=y[D+1][M+1],W=y[D][M+1];(t>0||D!==0)&&(h.push(L,U,W),T+=3),(e>0||D!==r-1)&&(h.push(U,O,W),T+=3)}c.addGroup(p,T,0),p+=T}function A(b){const R=g,T=new At,_=new k;let M=0;const D=b===!0?t:e,L=b===!0?1:-1;for(let O=1;O<=s;O++)d.push(0,m*L,0),u.push(0,L,0),f.push(.5,.5),g++;const U=g;for(let O=0;O<=s;O++){const P=O/s*l+o,V=Math.cos(P),Y=Math.sin(P);_.x=D*Y,_.y=m*L,_.z=D*V,d.push(_.x,_.y,_.z),u.push(0,L,0),T.x=V*.5+.5,T.y=Y*.5*L+.5,f.push(T.x,T.y),g++}for(let O=0;O<s;O++){const W=R+O,P=U+O;b===!0?h.push(P,P+1,W):h.push(P+1,P,W),M+=3}c.addGroup(p,M,b===!0?1:2),p+=M}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new Zh(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}}const Qs=new k,tr=new k,Ma=new k,er=new qe;class pc extends je{constructor(t=null,e=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:t,thresholdAngle:e},t!==null){const s=Math.pow(10,4),r=Math.cos(Bi*e),a=t.getIndex(),o=t.getAttribute("position"),l=a?a.count:o.count,c=[0,0,0],h=["a","b","c"],d=new Array(3),u=new Map,f=[];for(let g=0;g<l;g+=3){a?(c[0]=a.getX(g),c[1]=a.getX(g+1),c[2]=a.getX(g+2)):(c[0]=g,c[1]=g+1,c[2]=g+2);const{a:y,b:m,c:p}=er;if(y.fromBufferAttribute(o,c[0]),m.fromBufferAttribute(o,c[1]),p.fromBufferAttribute(o,c[2]),er.getNormal(Ma),d[0]=`${Math.round(y.x*s)},${Math.round(y.y*s)},${Math.round(y.z*s)}`,d[1]=`${Math.round(m.x*s)},${Math.round(m.y*s)},${Math.round(m.z*s)}`,d[2]=`${Math.round(p.x*s)},${Math.round(p.y*s)},${Math.round(p.z*s)}`,!(d[0]===d[1]||d[1]===d[2]||d[2]===d[0]))for(let S=0;S<3;S++){const A=(S+1)%3,b=d[S],R=d[A],T=er[h[S]],_=er[h[A]],M=`${b}_${R}`,D=`${R}_${b}`,L=u.get(D);L?(Ma.dot(L.normal)<=r&&(f.push(T.x,T.y,T.z),f.push(_.x,_.y,_.z)),u.set(D,null)):u.has(M)||u.set(M,{index0:c[S],index1:c[A],normal:Ma.clone()})}}for(const g of u.values())if(g){const{index0:y,index1:m}=g;Qs.fromBufferAttribute(o,y),tr.fromBufferAttribute(o,m),f.push(Qs.x,Qs.y,Qs.z),f.push(tr.x,tr.y,tr.z)}this.setAttribute("position",new ye(f,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}}class kr extends je{constructor(t=1,e=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:s};const r=t/2,a=e/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,d=t/o,u=e/l,f=[],g=[],y=[],m=[];for(let p=0;p<h;p++){const S=p*u-a;for(let A=0;A<c;A++){const b=A*d-r;g.push(b,-S,0),y.push(0,0,1),m.push(A/o),m.push(1-p/l)}}for(let p=0;p<l;p++)for(let S=0;S<o;S++){const A=S+c*p,b=S+c*(p+1),R=S+1+c*(p+1),T=S+1+c*p;f.push(A,b,T),f.push(b,R,T)}this.setIndex(f),this.setAttribute("position",new ye(g,3)),this.setAttribute("normal",new ye(y,3)),this.setAttribute("uv",new ye(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new kr(t.width,t.height,t.widthSegments,t.heightSegments)}}class Jh extends je{constructor(t=1,e=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));const l=Math.min(a+o,Math.PI);let c=0;const h=[],d=new k,u=new k,f=[],g=[],y=[],m=[];for(let p=0;p<=n;p++){const S=[],A=p/n,b=a+A*o,R=t*Math.cos(b),T=Math.sqrt(t*t-R*R);let _=0;p===0&&a===0?_=.5/e:p===n&&l===Math.PI&&(_=-.5/e);for(let M=0;M<=e;M++){const D=M/e,L=s+D*r;d.x=-T*Math.cos(L),d.y=R,d.z=T*Math.sin(L),g.push(d.x,d.y,d.z),u.copy(d).normalize(),y.push(u.x,u.y,u.z),m.push(D+_,1-A),S.push(c++)}h.push(S)}for(let p=0;p<n;p++)for(let S=0;S<e;S++){const A=h[p][S+1],b=h[p][S],R=h[p+1][S],T=h[p+1][S+1];(p!==0||a>0)&&f.push(A,b,T),(p!==n-1||l<Math.PI)&&f.push(b,R,T)}this.setIndex(f),this.setAttribute("position",new ye(g,3)),this.setAttribute("normal",new ye(y,3)),this.setAttribute("uv",new ye(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new Jh(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}}function $i(i){const t={};for(const e in i){t[e]={};for(const n in i[e]){const s=i[e][n];if(mc(s))s.isRenderTargetTexture?(Ut("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=s.clone();else if(Array.isArray(s))if(mc(s[0])){const r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[e][n]=r}else t[e][n]=s.slice();else t[e][n]=s}}return t}function ze(i){const t={};for(let e=0;e<i.length;e++){const n=$i(i[e]);for(const s in n)t[s]=n[s]}return t}function mc(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function Np(i){const t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function Qh(i){const t=i.getRenderTarget();return t===null?i.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:$t.workingColorSpace}const kp={clone:$i,merge:ze};var Op=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Fp=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class fi extends pi{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Op,this.fragmentShader=Fp,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=$i(t.uniforms),this.uniformsGroups=Np(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){const e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(const s in this.uniforms){const a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;const n={};for(const s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(const n in t.uniforms){const s=t.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=e[s.value]||null;break;case"c":this.uniforms[n].value=new Pt().setHex(s.value);break;case"v2":this.uniforms[n].value=new At().fromArray(s.value);break;case"v3":this.uniforms[n].value=new k().fromArray(s.value);break;case"v4":this.uniforms[n].value=new he().fromArray(s.value);break;case"m3":this.uniforms[n].value=new Ft().fromArray(s.value);break;case"m4":this.uniforms[n].value=new Zt().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(const n in t.extensions)this.extensions[n]=t.extensions[n];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}}class zp extends fi{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class yo extends pi{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Pt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Pt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=vo,this.normalScale=new At(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Jn,this.combine=Oo,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}}class Bp extends pi{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Uf,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}}class Hp extends pi{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}}class ob extends Es{constructor(t){super(),this.isLineDashedMaterial=!0,this.type="LineDashedMaterial",this.scale=1,this.dashSize=3,this.gapSize=1,this.setValues(t)}copy(t){return super.copy(t),this.scale=t.scale,this.dashSize=t.dashSize,this.gapSize=t.gapSize,this}}class td extends xe{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Pt(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){const e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}}class Gp extends td{constructor(t,e,n){super(t,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(xe.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Pt(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){const e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}}const ba=new Zt,gc=new k,_c=new k;class Vp{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new At(512,512),this.mapType=Ye,this.map=null,this.mapPass=null,this.matrix=new Zt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new bs,this._frameExtents=new At(1,1),this._viewportCount=1,this._viewports=[new he(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){const e=this.camera;gc.setFromMatrixPosition(t.matrixWorld),e.position.copy(gc),_c.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(_c),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,n,s){ba.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),n.setFromProjectionMatrix(ba,t.coordinateSystem,t.reversedDepth);const r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;t.coordinateSystem===Ss||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(ba)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){const t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}}const nr=new k,ir=new Zn,fn=new k;class ed extends xe{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Zt,this.projectionMatrix=new Zt,this.projectionMatrixInverse=new Zt,this.coordinateSystem=hn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(nr,ir,fn),fn.x===1&&fn.y===1&&fn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(nr,ir,fn.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){super.updateWorldMatrix(t,e,n),this.matrixWorld.decompose(nr,ir,fn),fn.x===1&&fn.y===1&&fn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(nr,ir,fn.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}}const Xn=new k,vc=new At,xc=new At;class on extends ed{constructor(t=50,e=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){const e=.5*this.getFilmHeight()/t;this.fov=Ms*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){const t=Math.tan(Bi*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Ms*2*Math.atan(Math.tan(Bi*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){Xn.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Xn.x,Xn.y).multiplyScalar(-t/Xn.z),Xn.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Xn.x,Xn.y).multiplyScalar(-t/Xn.z)}getViewSize(t,e){return this.getViewBounds(t,vc,xc),e.subVectors(xc,vc)}setViewOffset(t,e,n,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const t=this.near;let e=t*Math.tan(Bi*.5*this.fov)/this.zoom,n=2*e,s=this.aspect*n,r=-.5*s;const a=this.view;if(this.view!==null&&this.view.enabled){const l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}const o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){const e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}}class nd extends ed{constructor(t=-1,e=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2;let r=n-t,a=n+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){const c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){const e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}}class Wp extends Vp{constructor(){super(new nd(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}}class Xp extends td{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(xe.DEFAULT_UP),this.updateMatrix(),this.target=new xe,this.shadow=new Wp}dispose(){super.dispose(),this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){const e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}}const Pi=-90,Di=1;class So extends xe{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;const s=new on(Pi,Di,t,e);s.layers=this.layers,this.add(s);const r=new on(Pi,Di,t,e);r.layers=this.layers,this.add(r);const a=new on(Pi,Di,t,e);a.layers=this.layers,this.add(a);const o=new on(Pi,Di,t,e);o.layers=this.layers,this.add(o);const l=new on(Pi,Di,t,e);l.layers=this.layers,this.add(l);const c=new on(Pi,Di,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){const t=this.coordinateSystem,e=this.children.concat(),[n,s,r,a,o,l]=e;for(const c of e)this.remove(c);if(t===hn)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Ss)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(const c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();const{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());const[r,a,o,l,c,h]=this.children,d=t.getRenderTarget(),u=t.getActiveCubeFace(),f=t.getActiveMipmapLevel(),g=t.xr.enabled;t.xr.enabled=!1;const y=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let m=!1;t.isWebGLRenderer===!0?m=t.state.buffers.depth.getReversed():m=t.reversedDepthBuffer,t.setRenderTarget(n,0,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(n,1,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(n,2,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(n,3,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(n,4,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),n.texture.mipmapsAutoUpdate=y,t.setRenderTarget(n,5,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(d,u,f),t.xr.enabled=g,n.texture.needsPMREMUpdate=!0}}class $p extends on{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}}const yc=new Zt;class Mo{constructor(t,e,n=0,s=1/0){this.ray=new Nr(t,e),this.near=n,this.far=s,this.camera=null,this.layers=new jo,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(t,e){this.ray.set(t,e)}setFromCamera(t,e){e.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(t.x,t.y,.5).unproject(e).sub(this.ray.origin).normalize(),this.camera=e):e.isOrthographicCamera?(this.ray.origin.set(t.x,t.y,e.projectionMatrix.elements[14]).unproject(e),this.ray.direction.set(0,0,-1).transformDirection(e.matrixWorld),this.camera=e):qt("Raycaster: Unsupported camera type: "+e.type)}setFromXRController(t){return yc.identity().extractRotation(t.matrixWorld),this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(yc),this}intersectObject(t,e=!0,n=[]){return bo(t,this,n,e),n.sort(Sc),n}intersectObjects(t,e=!0,n=[]){for(let s=0,r=t.length;s<r;s++)bo(t[s],this,n,e);return n.sort(Sc),n}}function Sc(i,t){return i.distance-t.distance}function bo(i,t,e,n){let s=!0;if(i.layers.test(t.layers)&&i.raycast(t,e)===!1&&(s=!1),s===!0&&n===!0){const r=i.children;for(let a=0,o=r.length;a<o;a++)bo(r[a],t,e,!0)}}class Mc{constructor(t=1,e=0,n=0){this.radius=t,this.phi=e,this.theta=n}set(t,e,n){return this.radius=t,this.phi=e,this.theta=n,this}copy(t){return this.radius=t.radius,this.phi=t.phi,this.theta=t.theta,this}makeSafe(){return this.phi=Vt(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(t){return this.setFromCartesianCoords(t.x,t.y,t.z)}setFromCartesianCoords(t,e,n){return this.radius=Math.sqrt(t*t+e*e+n*n),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(t,n),this.phi=Math.acos(Vt(e/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}}class Yp extends Qn{constructor(t,e=null){super(),this.object=t,this.domElement=e,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(t){this.domElement!==null&&this.disconnect(),this.domElement=t}disconnect(){}dispose(){}update(){}}function bc(i,t,e,n){const s=qp(n);switch(e){case Uh:return i*t;case Ho:return i*t/s.components*s.byteLength;case Go:return i*t/s.components*s.byteLength;case ui:return i*t*2/s.components*s.byteLength;case Vo:return i*t*2/s.components*s.byteLength;case Nh:return i*t*3/s.components*s.byteLength;case xn:return i*t*4/s.components*s.byteLength;case Wo:return i*t*4/s.components*s.byteLength;case fr:case pr:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case mr:case gr:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Ga:case Wa:return Math.max(i,16)*Math.max(t,8)/4;case Ha:case Va:return Math.max(i,8)*Math.max(t,8)/2;case Xa:case $a:case qa:case ja:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Ya:case Sr:case Ka:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Za:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Ja:return Math.floor((i+4)/5)*Math.floor((t+3)/4)*16;case Qa:return Math.floor((i+4)/5)*Math.floor((t+4)/5)*16;case to:return Math.floor((i+5)/6)*Math.floor((t+4)/5)*16;case eo:return Math.floor((i+5)/6)*Math.floor((t+5)/6)*16;case no:return Math.floor((i+7)/8)*Math.floor((t+4)/5)*16;case io:return Math.floor((i+7)/8)*Math.floor((t+5)/6)*16;case so:return Math.floor((i+7)/8)*Math.floor((t+7)/8)*16;case ro:return Math.floor((i+9)/10)*Math.floor((t+4)/5)*16;case ao:return Math.floor((i+9)/10)*Math.floor((t+5)/6)*16;case oo:return Math.floor((i+9)/10)*Math.floor((t+7)/8)*16;case lo:return Math.floor((i+9)/10)*Math.floor((t+9)/10)*16;case co:return Math.floor((i+11)/12)*Math.floor((t+9)/10)*16;case ho:return Math.floor((i+11)/12)*Math.floor((t+11)/12)*16;case uo:case fo:case po:return Math.ceil(i/4)*Math.ceil(t/4)*16;case mo:case go:return Math.ceil(i/4)*Math.ceil(t/4)*8;case Mr:case _o:return Math.ceil(i/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function qp(i){switch(i){case Ye:case Lh:return{byteLength:1,components:1};case ys:case Ph:case bn:return{byteLength:2,components:1};case zo:case Bo:return{byteLength:2,components:4};case Mn:case Fo:case cn:return{byteLength:4,components:1};case Dh:case Ih:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:ko}}));typeof window<"u"&&(window.__THREE__?Ut("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=ko);/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function id(){let i=null,t=!1,e=null,n=null;function s(r,a){n=i.requestAnimationFrame(s),e(r,a)}return{start:function(){t!==!0&&e!==null&&i!==null&&(n=i.requestAnimationFrame(s),t=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){i=r}}}function jp(i){const t=new WeakMap;function e(o,l){const c=o.array,h=o.usage,d=c.byteLength,u=i.createBuffer();i.bindBuffer(l,u),i.bufferData(l,c,h),o.onUploadCallback();let f;if(c instanceof Float32Array)f=i.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=i.HALF_FLOAT;else if(c instanceof Uint16Array)o.isFloat16BufferAttribute?f=i.HALF_FLOAT:f=i.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=i.SHORT;else if(c instanceof Uint32Array)f=i.UNSIGNED_INT;else if(c instanceof Int32Array)f=i.INT;else if(c instanceof Int8Array)f=i.BYTE;else if(c instanceof Uint8Array)f=i.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:u,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:o.version,size:d}}function n(o,l,c){const h=l.array,d=l.updateRanges;if(i.bindBuffer(c,o),d.length===0)i.bufferSubData(c,0,h);else{d.sort((f,g)=>f.start-g.start);let u=0;for(let f=1;f<d.length;f++){const g=d[u],y=d[f];y.start<=g.start+g.count+1?g.count=Math.max(g.count,y.start+y.count-g.start):(++u,d[u]=y)}d.length=u+1;for(let f=0,g=d.length;f<g;f++){const y=d[f];i.bufferSubData(c,y.start*h.BYTES_PER_ELEMENT,h,y.start,y.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(o){return o.isInterleavedBufferAttribute&&(o=o.data),t.get(o)}function r(o){o.isInterleavedBufferAttribute&&(o=o.data);const l=t.get(o);l&&(i.deleteBuffer(l.buffer),t.delete(o))}function a(o,l){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){const h=t.get(o);(!h||h.version<o.version)&&t.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}const c=t.get(o);if(c===void 0)t.set(o,e(o,l));else if(c.version<o.version){if(c.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,o,l),c.version=o.version}}return{get:s,remove:r,update:a}}var Kp=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Zp=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Jp=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Qp=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,tm=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,em=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,nm=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,im=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,sm=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,rm=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,am=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,om=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,lm=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,cm=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,hm=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,dm=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,um=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,fm=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,pm=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,mm=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,gm=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,_m=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,vm=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,xm=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,ym=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,Sm=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Mm=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,bm=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Em=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,wm="gl_FragColor = linearToOutputTexel( gl_FragColor );",Tm=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Am=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,Rm=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Cm=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Lm=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Pm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Dm=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Im=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Um=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Nm=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,km=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Om=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Fm=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,zm=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Bm=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,Hm=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Gm=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Vm=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Wm=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Xm=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,$m=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Ym=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,qm=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,jm=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Km=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Zm=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,Jm=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Qm=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,tg=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,eg=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,ng=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,ig=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,sg=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,rg=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,ag=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,og=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,lg=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,cg=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,hg=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,dg=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,ug=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,fg=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,pg=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,mg=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,gg=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,_g=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,vg=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,xg=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,yg=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Sg=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Mg=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,bg=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Eg=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,wg=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Tg=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Ag=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Rg=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Cg=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Lg=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Pg=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,Dg=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Ig=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Ug=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Ng=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,kg=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Og=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Fg=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,zg=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Bg=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Hg=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Gg=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Vg=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Wg=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Xg=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,$g=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Yg=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,qg=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const jg=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Kg=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Zg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Jg=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Qg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,t_=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,e_=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,n_=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,i_=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,s_=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,r_=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,a_=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,o_=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,l_=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,c_=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,h_=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,d_=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,u_=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,f_=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,p_=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,m_=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,g_=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,__=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,v_=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,x_=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,y_=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,S_=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,M_=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,b_=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,E_=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,w_=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,T_=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,A_=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,R_=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Gt={alphahash_fragment:Kp,alphahash_pars_fragment:Zp,alphamap_fragment:Jp,alphamap_pars_fragment:Qp,alphatest_fragment:tm,alphatest_pars_fragment:em,aomap_fragment:nm,aomap_pars_fragment:im,batching_pars_vertex:sm,batching_vertex:rm,begin_vertex:am,beginnormal_vertex:om,bsdfs:lm,iridescence_fragment:cm,bumpmap_pars_fragment:hm,clipping_planes_fragment:dm,clipping_planes_pars_fragment:um,clipping_planes_pars_vertex:fm,clipping_planes_vertex:pm,color_fragment:mm,color_pars_fragment:gm,color_pars_vertex:_m,color_vertex:vm,common:xm,defaultnormal_vertex:ym,displacementmap_pars_vertex:Sm,displacementmap_vertex:Mm,emissivemap_fragment:bm,emissivemap_pars_fragment:Em,colorspace_fragment:wm,colorspace_pars_fragment:Tm,envmap_fragment:Am,envmap_common_pars_fragment:Rm,envmap_pars_fragment:Cm,envmap_pars_vertex:Lm,envmap_physical_pars_fragment:Hm,envmap_vertex:Pm,fog_vertex:Dm,fog_pars_vertex:Im,fog_fragment:Um,fog_pars_fragment:Nm,gradientmap_pars_fragment:km,lightmap_pars_fragment:Om,lights_lambert_fragment:Fm,lights_lambert_pars_fragment:zm,lights_pars_begin:Bm,lights_toon_fragment:Gm,lights_toon_pars_fragment:Vm,lights_phong_fragment:Wm,lights_phong_pars_fragment:Xm,lights_physical_fragment:$m,lights_physical_pars_fragment:Ym,lights_fragment_begin:qm,lights_fragment_maps:jm,lights_fragment_end:Km,lightprobes_pars_fragment:Zm,logdepthbuf_fragment:Jm,logdepthbuf_pars_fragment:Qm,logdepthbuf_pars_vertex:tg,logdepthbuf_vertex:eg,map_fragment:ng,map_pars_fragment:ig,map_particle_fragment:sg,map_particle_pars_fragment:rg,metalnessmap_fragment:ag,metalnessmap_pars_fragment:og,morphinstance_vertex:lg,morphcolor_vertex:cg,morphnormal_vertex:hg,morphtarget_pars_vertex:dg,morphtarget_vertex:ug,normal_fragment_begin:fg,normal_fragment_maps:pg,normal_pars_fragment:mg,normal_pars_vertex:gg,normal_vertex:_g,normalmap_pars_fragment:vg,clearcoat_normal_fragment_begin:xg,clearcoat_normal_fragment_maps:yg,clearcoat_pars_fragment:Sg,iridescence_pars_fragment:Mg,opaque_fragment:bg,packing:Eg,premultiplied_alpha_fragment:wg,project_vertex:Tg,dithering_fragment:Ag,dithering_pars_fragment:Rg,roughnessmap_fragment:Cg,roughnessmap_pars_fragment:Lg,shadowmap_pars_fragment:Pg,shadowmap_pars_vertex:Dg,shadowmap_vertex:Ig,shadowmask_pars_fragment:Ug,skinbase_vertex:Ng,skinning_pars_vertex:kg,skinning_vertex:Og,skinnormal_vertex:Fg,specularmap_fragment:zg,specularmap_pars_fragment:Bg,tonemapping_fragment:Hg,tonemapping_pars_fragment:Gg,transmission_fragment:Vg,transmission_pars_fragment:Wg,uv_pars_fragment:Xg,uv_pars_vertex:$g,uv_vertex:Yg,worldpos_vertex:qg,background_vert:jg,background_frag:Kg,backgroundCube_vert:Zg,backgroundCube_frag:Jg,cube_vert:Qg,cube_frag:t_,depth_vert:e_,depth_frag:n_,distance_vert:i_,distance_frag:s_,equirect_vert:r_,equirect_frag:a_,linedashed_vert:o_,linedashed_frag:l_,meshbasic_vert:c_,meshbasic_frag:h_,meshlambert_vert:d_,meshlambert_frag:u_,meshmatcap_vert:f_,meshmatcap_frag:p_,meshnormal_vert:m_,meshnormal_frag:g_,meshphong_vert:__,meshphong_frag:v_,meshphysical_vert:x_,meshphysical_frag:y_,meshtoon_vert:S_,meshtoon_frag:M_,points_vert:b_,points_frag:E_,shadow_vert:w_,shadow_frag:T_,sprite_vert:A_,sprite_frag:R_},_t={common:{diffuse:{value:new Pt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ft},alphaMap:{value:null},alphaMapTransform:{value:new Ft},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ft}},envmap:{envMap:{value:null},envMapRotation:{value:new Ft},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ft}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ft}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ft},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ft},normalScale:{value:new At(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ft},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ft}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ft}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ft}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Pt(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new Pt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ft},alphaTest:{value:0},uvTransform:{value:new Ft}},sprite:{diffuse:{value:new Pt(16777215)},opacity:{value:1},center:{value:new At(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ft},alphaMap:{value:null},alphaMapTransform:{value:new Ft},alphaTest:{value:0}}},_n={basic:{uniforms:ze([_t.common,_t.specularmap,_t.envmap,_t.aomap,_t.lightmap,_t.fog]),vertexShader:Gt.meshbasic_vert,fragmentShader:Gt.meshbasic_frag},lambert:{uniforms:ze([_t.common,_t.specularmap,_t.envmap,_t.aomap,_t.lightmap,_t.emissivemap,_t.bumpmap,_t.normalmap,_t.displacementmap,_t.fog,_t.lights,{emissive:{value:new Pt(0)},envMapIntensity:{value:1}}]),vertexShader:Gt.meshlambert_vert,fragmentShader:Gt.meshlambert_frag},phong:{uniforms:ze([_t.common,_t.specularmap,_t.envmap,_t.aomap,_t.lightmap,_t.emissivemap,_t.bumpmap,_t.normalmap,_t.displacementmap,_t.fog,_t.lights,{emissive:{value:new Pt(0)},specular:{value:new Pt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Gt.meshphong_vert,fragmentShader:Gt.meshphong_frag},standard:{uniforms:ze([_t.common,_t.envmap,_t.aomap,_t.lightmap,_t.emissivemap,_t.bumpmap,_t.normalmap,_t.displacementmap,_t.roughnessmap,_t.metalnessmap,_t.fog,_t.lights,{emissive:{value:new Pt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Gt.meshphysical_vert,fragmentShader:Gt.meshphysical_frag},toon:{uniforms:ze([_t.common,_t.aomap,_t.lightmap,_t.emissivemap,_t.bumpmap,_t.normalmap,_t.displacementmap,_t.gradientmap,_t.fog,_t.lights,{emissive:{value:new Pt(0)}}]),vertexShader:Gt.meshtoon_vert,fragmentShader:Gt.meshtoon_frag},matcap:{uniforms:ze([_t.common,_t.bumpmap,_t.normalmap,_t.displacementmap,_t.fog,{matcap:{value:null}}]),vertexShader:Gt.meshmatcap_vert,fragmentShader:Gt.meshmatcap_frag},points:{uniforms:ze([_t.points,_t.fog]),vertexShader:Gt.points_vert,fragmentShader:Gt.points_frag},dashed:{uniforms:ze([_t.common,_t.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Gt.linedashed_vert,fragmentShader:Gt.linedashed_frag},depth:{uniforms:ze([_t.common,_t.displacementmap]),vertexShader:Gt.depth_vert,fragmentShader:Gt.depth_frag},normal:{uniforms:ze([_t.common,_t.bumpmap,_t.normalmap,_t.displacementmap,{opacity:{value:1}}]),vertexShader:Gt.meshnormal_vert,fragmentShader:Gt.meshnormal_frag},sprite:{uniforms:ze([_t.sprite,_t.fog]),vertexShader:Gt.sprite_vert,fragmentShader:Gt.sprite_frag},background:{uniforms:{uvTransform:{value:new Ft},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Gt.background_vert,fragmentShader:Gt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ft}},vertexShader:Gt.backgroundCube_vert,fragmentShader:Gt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Gt.cube_vert,fragmentShader:Gt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Gt.equirect_vert,fragmentShader:Gt.equirect_frag},distance:{uniforms:ze([_t.common,_t.displacementmap,{referencePosition:{value:new k},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Gt.distance_vert,fragmentShader:Gt.distance_frag},shadow:{uniforms:ze([_t.lights,_t.fog,{color:{value:new Pt(0)},opacity:{value:1}}]),vertexShader:Gt.shadow_vert,fragmentShader:Gt.shadow_frag}};_n.physical={uniforms:ze([_n.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ft},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ft},clearcoatNormalScale:{value:new At(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ft},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ft},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ft},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ft},sheen:{value:0},sheenColor:{value:new Pt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ft},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ft},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ft},transmissionSamplerSize:{value:new At},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ft},attenuationDistance:{value:0},attenuationColor:{value:new Pt(0)},specularColor:{value:new Pt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ft},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ft},anisotropyVector:{value:new At},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ft}}]),vertexShader:Gt.meshphysical_vert,fragmentShader:Gt.meshphysical_frag};const sr={r:0,b:0,g:0},C_=new Zt,sd=new Ft;sd.set(-1,0,0,0,1,0,0,0,1);function L_(i,t,e,n,s,r){const a=new Pt(0);let o=s===!0?0:1,l,c,h=null,d=0,u=null;function f(S){let A=S.isScene===!0?S.background:null;if(A&&A.isTexture){const b=S.backgroundBlurriness>0;A=t.get(A,b)}return A}function g(S){let A=!1;const b=f(S);b===null?m(a,o):b&&b.isColor&&(m(b,1),A=!0);const R=i.xr.getEnvironmentBlendMode();R==="additive"?e.buffers.color.setClear(0,0,0,1,r):R==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(i.autoClear||A)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function y(S,A){const b=f(A);b&&b.isCubeTexture?(c===void 0&&(c=new En(new dn(1,1,1),new fi({name:"BackgroundCubeMaterial",uniforms:$i(_n.backgroundCube.uniforms),vertexShader:_n.backgroundCube.vertexShader,fragmentShader:_n.backgroundCube.fragmentShader,side:We,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(R,T,_){this.matrixWorld.copyPosition(_.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=b,c.material.uniforms.backgroundBlurriness.value=A.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(C_.makeRotationFromEuler(A.backgroundRotation)).transpose(),b.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(sd),c.material.toneMapped=$t.getTransfer(b.colorSpace)!==ne,(h!==b||d!==b.version||u!==i.toneMapping)&&(c.material.needsUpdate=!0,h=b,d=b.version,u=i.toneMapping),c.layers.enableAll(),S.unshift(c,c.geometry,c.material,0,0,null)):b&&b.isTexture&&(l===void 0&&(l=new En(new kr(2,2),new fi({name:"BackgroundMaterial",uniforms:$i(_n.background.uniforms),vertexShader:_n.background.vertexShader,fragmentShader:_n.background.fragmentShader,side:di,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=b,l.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,l.material.toneMapped=$t.getTransfer(b.colorSpace)!==ne,b.matrixAutoUpdate===!0&&b.updateMatrix(),l.material.uniforms.uvTransform.value.copy(b.matrix),(h!==b||d!==b.version||u!==i.toneMapping)&&(l.material.needsUpdate=!0,h=b,d=b.version,u=i.toneMapping),l.layers.enableAll(),S.unshift(l,l.geometry,l.material,0,0,null))}function m(S,A){S.getRGB(sr,Qh(i)),e.buffers.color.setClear(sr.r,sr.g,sr.b,A,r)}function p(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return a},setClearColor:function(S,A=1){a.set(S),o=A,m(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(S){o=S,m(a,o)},render:g,addToRenderList:y,dispose:p}}function P_(i,t){const e=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=u(null);let r=s,a=!1;function o(U,O,W,P,V){let Y=!1;const G=d(U,P,W,O);r!==G&&(r=G,c(r.object)),Y=f(U,P,W,V),Y&&g(U,P,W,V),V!==null&&t.update(V,i.ELEMENT_ARRAY_BUFFER),(Y||a)&&(a=!1,b(U,O,W,P),V!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,t.get(V).buffer))}function l(){return i.createVertexArray()}function c(U){return i.bindVertexArray(U)}function h(U){return i.deleteVertexArray(U)}function d(U,O,W,P){const V=P.wireframe===!0;let Y=n[O.id];Y===void 0&&(Y={},n[O.id]=Y);const G=U.isInstancedMesh===!0?U.id:0;let nt=Y[G];nt===void 0&&(nt={},Y[G]=nt);let X=nt[W.id];X===void 0&&(X={},nt[W.id]=X);let Q=X[V];return Q===void 0&&(Q=u(l()),X[V]=Q),Q}function u(U){const O=[],W=[],P=[];for(let V=0;V<e;V++)O[V]=0,W[V]=0,P[V]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:O,enabledAttributes:W,attributeDivisors:P,object:U,attributes:{},index:null}}function f(U,O,W,P){const V=r.attributes,Y=O.attributes;let G=0;const nt=W.getAttributes();for(const X in nt)if(nt[X].location>=0){const et=V[X];let xt=Y[X];if(xt===void 0&&(X==="instanceMatrix"&&U.instanceMatrix&&(xt=U.instanceMatrix),X==="instanceColor"&&U.instanceColor&&(xt=U.instanceColor)),et===void 0||et.attribute!==xt||xt&&et.data!==xt.data)return!0;G++}return r.attributesNum!==G||r.index!==P}function g(U,O,W,P){const V={},Y=O.attributes;let G=0;const nt=W.getAttributes();for(const X in nt)if(nt[X].location>=0){let et=Y[X];et===void 0&&(X==="instanceMatrix"&&U.instanceMatrix&&(et=U.instanceMatrix),X==="instanceColor"&&U.instanceColor&&(et=U.instanceColor));const xt={};xt.attribute=et,et&&et.data&&(xt.data=et.data),V[X]=xt,G++}r.attributes=V,r.attributesNum=G,r.index=P}function y(){const U=r.newAttributes;for(let O=0,W=U.length;O<W;O++)U[O]=0}function m(U){p(U,0)}function p(U,O){const W=r.newAttributes,P=r.enabledAttributes,V=r.attributeDivisors;W[U]=1,P[U]===0&&(i.enableVertexAttribArray(U),P[U]=1),V[U]!==O&&(i.vertexAttribDivisor(U,O),V[U]=O)}function S(){const U=r.newAttributes,O=r.enabledAttributes;for(let W=0,P=O.length;W<P;W++)O[W]!==U[W]&&(i.disableVertexAttribArray(W),O[W]=0)}function A(U,O,W,P,V,Y,G){G===!0?i.vertexAttribIPointer(U,O,W,V,Y):i.vertexAttribPointer(U,O,W,P,V,Y)}function b(U,O,W,P){y();const V=P.attributes,Y=W.getAttributes(),G=O.defaultAttributeValues;for(const nt in Y){const X=Y[nt];if(X.location>=0){let Q=V[nt];if(Q===void 0&&(nt==="instanceMatrix"&&U.instanceMatrix&&(Q=U.instanceMatrix),nt==="instanceColor"&&U.instanceColor&&(Q=U.instanceColor)),Q!==void 0){const et=Q.normalized,xt=Q.itemSize,Nt=t.get(Q);if(Nt===void 0)continue;const j=Nt.buffer,at=Nt.type,yt=Nt.bytesPerElement,Et=at===i.INT||at===i.UNSIGNED_INT||Q.gpuType===Fo;if(Q.isInterleavedBufferAttribute){const mt=Q.data,kt=mt.isInterleavedBuffer===!0?mt.stride:mt.itemSize,oe=Q.offset;if(mt.isInstancedInterleavedBuffer||mt.isInstancedBufferAttribute){for(let Rt=0;Rt<X.locationSize;Rt++)p(X.location+Rt,mt.meshPerAttribute);U.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=mt.meshPerAttribute*mt.count)}else for(let Rt=0;Rt<X.locationSize;Rt++)m(X.location+Rt);i.bindBuffer(i.ARRAY_BUFFER,j);for(let Rt=0;Rt<X.locationSize;Rt++)A(X.location+Rt,xt/X.locationSize,at,et,kt*yt,(oe+xt/X.locationSize*Rt)*yt,Et)}else{if(Q.isInstancedBufferAttribute){for(let mt=0;mt<X.locationSize;mt++)p(X.location+mt,Q.meshPerAttribute);U.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=Q.meshPerAttribute*Q.count)}else for(let mt=0;mt<X.locationSize;mt++)m(X.location+mt);i.bindBuffer(i.ARRAY_BUFFER,j);for(let mt=0;mt<X.locationSize;mt++)A(X.location+mt,xt/X.locationSize,at,et,xt*yt,xt/X.locationSize*mt*yt,Et)}}else if(G!==void 0){const et=G[nt];if(et!==void 0)switch(et.length){case 2:i.vertexAttrib2fv(X.location,et);break;case 3:i.vertexAttrib3fv(X.location,et);break;case 4:i.vertexAttrib4fv(X.location,et);break;default:i.vertexAttrib1fv(X.location,et)}}}}S()}function R(){D();for(const U in n){const O=n[U];for(const W in O){const P=O[W];for(const V in P){const Y=P[V];for(const G in Y)h(Y[G].object),delete Y[G];delete P[V]}}delete n[U]}}function T(U){if(n[U.id]===void 0)return;const O=n[U.id];for(const W in O){const P=O[W];for(const V in P){const Y=P[V];for(const G in Y)h(Y[G].object),delete Y[G];delete P[V]}}delete n[U.id]}function _(U){for(const O in n){const W=n[O];for(const P in W){const V=W[P];if(V[U.id]===void 0)continue;const Y=V[U.id];for(const G in Y)h(Y[G].object),delete Y[G];delete V[U.id]}}}function M(U){for(const O in n){const W=n[O],P=U.isInstancedMesh===!0?U.id:0,V=W[P];if(V!==void 0){for(const Y in V){const G=V[Y];for(const nt in G)h(G[nt].object),delete G[nt];delete V[Y]}delete W[P],Object.keys(W).length===0&&delete n[O]}}}function D(){L(),a=!0,r!==s&&(r=s,c(r.object))}function L(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:D,resetDefaultState:L,dispose:R,releaseStatesOfGeometry:T,releaseStatesOfObject:M,releaseStatesOfProgram:_,initAttributes:y,enableAttribute:m,disableUnusedAttributes:S}}function D_(i,t,e){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),e.update(c,n,1)}function a(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),e.update(c,n,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let u=0;for(let f=0;f<h;f++)u+=c[f];e.update(u,n,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function I_(i,t,e,n){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){const _=t.get("EXT_texture_filter_anisotropic");s=i.getParameter(_.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(_){return!(_!==xn&&n.convert(_)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(_){const M=_===bn&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(_!==Ye&&_!==cn&&!M&&n.convert(_)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(_){if(_==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";_="mediump"}return _==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp";const h=l(c);h!==c&&(Ut("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);const d=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),u=e.logarithmicDepthBuffer===!0&&d===!1;e.reversedDepthBuffer===!0&&d===!1&&Ut("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&d===!0&&Ut("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");const f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),g=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),y=i.getParameter(i.MAX_TEXTURE_SIZE),m=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),p=i.getParameter(i.MAX_VERTEX_ATTRIBS),S=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),A=i.getParameter(i.MAX_VARYING_VECTORS),b=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),R=i.getParameter(i.MAX_SAMPLES),T=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:d,maxTextures:f,maxVertexTextures:g,maxTextureSize:y,maxCubemapSize:m,maxAttributes:p,maxVertexUniforms:S,maxVaryings:A,maxFragmentUniforms:b,maxSamples:R,samples:T}}function U_(i){const t=this;let e=null,n=0,s=!1,r=!1;const a=new gn,o=new Ft,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(d,u){const f=d.length!==0||u||n!==0||s;return s=u,n=d.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(d,u){e=h(d,u,0)},this.setState=function(d,u,f){const g=d.clippingPlanes,y=d.clipIntersection,m=d.clipShadows,p=i.get(d);if(!s||g===null||g.length===0||r&&!m)r?h(null):c();else{const S=r?0:n,A=S*4;let b=p.clippingState||null;l.value=b,b=h(g,u,A,f);for(let R=0;R!==A;++R)b[R]=e[R];p.clippingState=b,this.numIntersection=y?this.numPlanes:0,this.numPlanes+=S}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(d,u,f,g){const y=d!==null?d.length:0;let m=null;if(y!==0){if(m=l.value,g!==!0||m===null){const p=f+y*4,S=u.matrixWorldInverse;o.getNormalMatrix(S),(m===null||m.length<p)&&(m=new Float32Array(p));for(let A=0,b=f;A!==y;++A,b+=4)a.copy(d[A]).applyMatrix4(S,o),a.normal.toArray(m,b),m[b+3]=a.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=y,t.numIntersection=0,m}}class Qo extends Sn{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;const n={width:t,height:t,depth:1},s=[n,n,n,n,n,n];this.texture=new qh(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;const n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new dn(5,5,5),r=new fi({name:"CubemapFromEquirect",uniforms:$i(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:We,blending:zi});r.uniforms.tEquirect.value=e;const a=new En(s,r),o=e.minFilter;return e.minFilter===qn&&(e.minFilter=Ve),new So(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,n=!0,s=!0){const r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,s);t.setRenderTarget(r)}}const Ec=256,N_=3,k_=20,rd=256,ad=16,O_=3,F_=new k,z_=new Pt;class Dr{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new So(1,10,null),this._boxMesh=new En(new dn(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,n=.1,s=100,r={}){const{size:a=256,position:o=F_}=r,l=this._renderer;this._setSize(a);const c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);const d=l.autoClear,u=l.autoClearColor,f=l.autoClearDepth,g=l.autoClearStencil,y=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,y===null&&(t.background=l.getClearColor(z_));const m=new So(n,s,h);return m.position.copy(o),m.update(l,t),l.autoClear=d,l.autoClearColor=u,l.autoClearDepth=f,l.autoClearStencil=g,t.background=y,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Ac(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Tc(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(Ec,Hh(t))}_fromTexture(t,e){t.mapping===Vi||t.mapping===xs?this._setSize(t.image.length===0?Ec:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);const n=e||this._allocateTarget();return this._textureToCubemap(t),this._applyPMREM(n),n}_allocateTarget(){const t=this._cubeSize,e=wc(t,!1,!1),n=Math.log2(t)-N_;for(let s=0;s<=n;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){const e=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==e||t&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=wc(e,!0,t)),this._sourceTarget}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(t,e,n){const s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=t,r.activeMipmapLevel=e;const a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}_textureToCubemap(t){let e;t.mapping===Vi||t.mapping===xs?(this._cubemapMaterial===null&&(this._cubemapMaterial=Ac()),e=this._cubemapMaterial,e.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Tc()),e=this._equirectMaterial),e.uniforms.envMap.value=t,this._renderCube(this._getSourceTarget(),0,e)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=B_(),this._integrationMaterial=H_());const e=this._cubeSize,n=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;const r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/ad);for(let a=0;a<=n;a++){const o=Dr.lodToRoughness(a,n);if(a>n-O_)r.roughness.value=o,this._renderCube(t,a,this._integrationMaterial);else{const l=o>0?Math.log2(e)+.5*Math.log2(6/(rd*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._renderCube(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=G_());const n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._renderCube(t,0,n),s.envMap.value=t.texture,this._renderCube(r,0,n)}}function wc(i,t,e){return new Qo(i,{minFilter:qn,generateMipmaps:t,type:bn,colorSpace:br,depthBuffer:e})}function ws(i,t,e){return new fi({name:i,uniforms:t,vertexShader:Gt.cube_vert,fragmentShader:e,side:We,blending:zi,depthTest:!1,depthWrite:!1})}function B_(){return ws("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${rd}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function H_(){return ws("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:ad}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function G_(){return ws("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${k_}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function Tc(){return ws("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Ac(){return ws("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function V_(i){let t=new WeakMap,e=new WeakMap,n=null;function s(u,f=!1){return u==null?null:f?a(u):r(u)}function r(u){if(u&&u.isTexture){const f=u.mapping;if(f===Kr||f===Zr)if(t.has(u)){const g=t.get(u).texture;return o(g,u.mapping)}else{const g=u.image;if(g&&g.height>0){const y=new Qo(g.height);return y.fromEquirectangularTexture(i,u),t.set(u,y),u.addEventListener("dispose",c),o(y.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture&&u.isPMREMTexture!==!0){const f=u.mapping,g=f===Kr||f===Zr,y=f===Vi||f===xs;if(g||y){let m=e.get(u);const p=m!==void 0?m.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==p)return n===null&&(n=new Dr(i)),m=g?n.fromEquirectangular(u,m):n.fromCubemap(u,m),m.texture.pmremVersion=u.pmremVersion,e.set(u,m),m.texture;if(m!==void 0)return m.texture;{const S=u.image;return g&&S&&S.height>0||y&&S&&l(S)?(n===null&&(n=new Dr(i)),m=g?n.fromEquirectangular(u):n.fromCubemap(u),m.texture.pmremVersion=u.pmremVersion,e.set(u,m),u.addEventListener("dispose",h),m.texture):null}}}return u}function o(u,f){return f===Kr?u.mapping=Vi:f===Zr&&(u.mapping=xs),u}function l(u){let f=0;const g=6;for(let y=0;y<g;y++)u[y]!==void 0&&f++;return f===g}function c(u){const f=u.target;f.removeEventListener("dispose",c);const g=t.get(f);g!==void 0&&(t.delete(f),g.dispose())}function h(u){const f=u.target;f.removeEventListener("dispose",h);const g=e.get(f);g!==void 0&&(e.delete(f),g.dispose())}function d(){t=new WeakMap,e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:d}}function W_(i){const t={};function e(n){if(t[n]!==void 0)return t[n];const s=i.getExtension(n);return t[n]=s,s}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){const s=e(n);return s===null&&_r("WebGLRenderer: "+n+" extension not supported."),s}}}function X_(i,t,e,n){const s={},r=new WeakMap,a=new FinalizationRegistry(g=>delete s[g]);function o(g){l(g.target)}function l(g){g.index!==null&&t.remove(g.index);for(const m in g.attributes)t.remove(g.attributes[m]);g.removeEventListener("dispose",o),delete s[g.id],a.unregister(g);const y=r.get(g);y&&(t.remove(y),r.delete(g)),n.releaseStatesOfGeometry(g),g.isInstancedBufferGeometry===!0&&delete g._maxInstanceCount,e.memory.geometries--}function c(g,y){return s[y.id]!==void 0||(y.addEventListener("dispose",o),s[y.id]=new WeakRef(y),a.register(y,y.id,y),e.memory.geometries++),y}function h(g){const y=g.attributes;for(const m in y)t.update(y[m],i.ARRAY_BUFFER)}function d(g){const y=g.index,m=g.attributes.position;let p=0;if(m===void 0)return;const S=y!==null?y.array.length:m.array.length/3-1,A=m.count>=65535?Xh:Wh,b=new A(Math.ceil(S/3)*6,1),R=b.array;if(y!==null){const _=y.array;p=y.version;for(let M=0,D=0;M<S;M+=3){const L=_[M+0],U=_[M+1],O=_[M+2];R[D++]=L,R[D++]=U,R[D++]=U,R[D++]=O,R[D++]=O,R[D++]=L}}else{p=m.version;for(let _=0,M=0;_<S;_+=3){const D=_+0,L=_+1,U=_+2;R[M++]=D,R[M++]=L,R[M++]=L,R[M++]=U,R[M++]=U,R[M++]=D}}b.version=p;const T=r.get(g);T&&t.remove(T),r.set(g,b)}function u(g){const y=r.get(g);if(y){const m=g.index;m!==null&&y.version<m.version&&d(g)}else d(g);return r.get(g)}function f(){for(const g in s){const y=s[g].deref();y!==void 0&&l(y)}}return{get:c,update:h,getWireframeAttribute:u,dispose:f}}function $_(i,t,e){let n;function s(d){n=d}let r,a;function o(d){r=d.type,a=d.bytesPerElement}function l(d,u){i.drawElements(n,u,r,d*a),e.update(u,n,1)}function c(d,u,f){f!==0&&(i.drawElementsInstanced(n,u,r,d*a,f),e.update(u,n,f))}function h(d,u,f){if(f===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,u,0,r,d,0,f);let y=0;for(let m=0;m<f;m++)y+=u[m];e.update(y,n,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Y_(i){const t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(e.calls++,a){case i.TRIANGLES:e.triangles+=o*(r/3);break;case i.LINES:e.lines+=o*(r/2);break;case i.LINE_STRIP:e.lines+=o*(r-1);break;case i.LINE_LOOP:e.lines+=o*r;break;case i.POINTS:e.points+=o*r;break;default:qt("WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:n}}function q_(i,t,e){const n=new WeakMap,s=new he;function r(a,o,l){const c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,d=h!==void 0?h.length:0;let u=n.get(o);if(u===void 0||u.count!==d){let D=function(){_.dispose(),n.delete(o),o.removeEventListener("dispose",D)};u!==void 0&&u.texture.dispose();const f=o.morphAttributes.position!==void 0,g=o.morphAttributes.normal!==void 0,y=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],p=o.morphAttributes.normal||[],S=o.morphAttributes.color||[];let A=0;f===!0&&(A=1),g===!0&&(A=2),y===!0&&(A=3);let b=o.attributes.position.count*A,R=1;b>t.maxTextureSize&&(R=Math.ceil(b/t.maxTextureSize),b=t.maxTextureSize);const T=new Float32Array(b*R*4*d),_=new Gh(T,b,R,d);_.type=cn,_.needsUpdate=!0;const M=A*4;for(let L=0;L<d;L++){const U=m[L],O=p[L],W=S[L],P=b*R*4*L;for(let V=0;V<U.count;V++){const Y=V*M;f===!0&&(s.fromBufferAttribute(U,V),T[P+Y+0]=s.x,T[P+Y+1]=s.y,T[P+Y+2]=s.z,T[P+Y+3]=0),g===!0&&(s.fromBufferAttribute(O,V),T[P+Y+4]=s.x,T[P+Y+5]=s.y,T[P+Y+6]=s.z,T[P+Y+7]=0),y===!0&&(s.fromBufferAttribute(W,V),T[P+Y+8]=s.x,T[P+Y+9]=s.y,T[P+Y+10]=s.z,T[P+Y+11]=W.itemSize===4?s.w:1)}}u={count:d,texture:_,size:new At(b,R)},n.set(o,u),o.addEventListener("dispose",D)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,e);else{let f=0;for(let y=0;y<c.length;y++)f+=c[y];const g=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(i,"morphTargetBaseInfluence",g),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",u.texture,e),l.getUniforms().setValue(i,"morphTargetsTextureSize",u.size)}return{update:r}}function j_(i,t,e,n,s){let r=new WeakMap;function a(c){const h=s.render.frame,d=c.geometry,u=t.get(c,d);if(r.get(u)!==h&&(t.update(u),r.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){const f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return u}function o(){r=new WeakMap}function l(c){const h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}const K_={[Mh]:"LINEAR_TONE_MAPPING",[bh]:"REINHARD_TONE_MAPPING",[Eh]:"CINEON_TONE_MAPPING",[wh]:"ACES_FILMIC_TONE_MAPPING",[Ah]:"AGX_TONE_MAPPING",[Rh]:"NEUTRAL_TONE_MAPPING",[Th]:"CUSTOM_TONE_MAPPING"};function Z_(i,t,e,n,s,r){const a=new Sn(t,e,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1});let o=null,l=null,c=null;const h=new je;h.setAttribute("position",new ye([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new ye([0,2,0,0,2,0],2));const d=new zp({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),u=new En(h,d),f=new nd(-1,1,1,-1,0,1);let g=null,y=null,m=!1,p,S=null,A=[],b=!1;this.setSize=function(R,T){a.setSize(R,T),o!==null&&o.setSize(R,T),l!==null&&l.setSize(R,T);for(let _=0;_<A.length;_++){const M=A[_];M.setSize&&M.setSize(R,T)}},this.setEffects=function(R){A=R,b=A.length>0&&A[0].isRenderPass===!0;const T=a.width,_=a.height;A.length>0&&o===null&&(o=new Sn(T,_,{type:bn,depthBuffer:!1,stencilBuffer:!1}),l=new Sn(T,_,{type:bn,depthBuffer:!1,stencilBuffer:!1}));const M=s===!0&&A.some(D=>D.needsDepthTexture===!0);M!==(a.depthTexture!==null)&&(M===!0&&c===null&&(c=new Xi(T,_),r===!0&&(c.format=jn,c.type=Wi)),a.dispose(),a.depthTexture=M?c:null,a.resolveDepthBuffer=M,a.storeMultisampledDepthBuffer=M);for(let D=0;D<A.length;D++){const L=A[D];L.setSize&&L.setSize(T,_),M&&L.needsDepthTexture===!0&&L.setDepthTexture&&L.setDepthTexture(c)}},this.begin=function(R,T){if(m||R.toneMapping===Un&&A.length===0)return!1;if(S=T,T!==null){const _=T.width,M=T.height;(a.width!==_||a.height!==M)&&this.setSize(_,M)}return b===!1&&R.setRenderTarget(a),p=R.toneMapping,R.toneMapping=Un,!0},this.hasRenderPass=function(){return b},this.end=function(R,T){R.toneMapping=p,m=!0;let _=a,M=o;for(let D=0;D<A.length;D++){const L=A[D];L.enabled!==!1&&(L.render(R,M,_,T),L.needsSwap!==!1&&(_=M,M=M===o?l:o))}if(g!==R.outputColorSpace||y!==R.toneMapping){g=R.outputColorSpace,y=R.toneMapping,d.defines={},$t.getTransfer(g)===ne&&(d.defines.SRGB_TRANSFER="");const D=K_[y];D&&(d.defines[D]=""),d.needsUpdate=!0}d.uniforms.tDiffuse.value=_.texture,R.setRenderTarget(S),R.render(u,f),S=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),h.dispose(),d.dispose()}}const od=new Ne,ld=new Xi(1,1),cd=new jh(1),hd=new Gh,dd=new pp,ud=new qh,Rc=[],Cc=[],Lc=new Float32Array(16),Pc=new Float32Array(9),Dc=new Float32Array(4);function qi(i,t,e){const n=i[0];if(n<=0||n>0)return i;const s=t*e;let r=Rc[s];if(r===void 0&&(r=new Float32Array(s),Rc[s]=r),t!==0){n.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,i[a].toArray(r,o)}return r}function Se(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function Me(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function Or(i,t){let e=Cc[t];e===void 0&&(e=new Int32Array(t),Cc[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function J_(i,t){const e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function Q_(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Se(e,t))return;i.uniform2fv(this.addr,t),Me(e,t)}}function t0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Se(e,t))return;i.uniform3fv(this.addr,t),Me(e,t)}}function e0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Se(e,t))return;i.uniform4fv(this.addr,t),Me(e,t)}}function n0(i,t){const e=this.cache,n=t.elements;if(n===void 0){if(Se(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),Me(e,t)}else{if(Se(e,n))return;Dc.set(n),i.uniformMatrix2fv(this.addr,!1,Dc),Me(e,n)}}function i0(i,t){const e=this.cache,n=t.elements;if(n===void 0){if(Se(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),Me(e,t)}else{if(Se(e,n))return;Pc.set(n),i.uniformMatrix3fv(this.addr,!1,Pc),Me(e,n)}}function s0(i,t){const e=this.cache,n=t.elements;if(n===void 0){if(Se(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),Me(e,t)}else{if(Se(e,n))return;Lc.set(n),i.uniformMatrix4fv(this.addr,!1,Lc),Me(e,n)}}function r0(i,t){const e=this.cache;e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function a0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Se(e,t))return;i.uniform2iv(this.addr,t),Me(e,t)}}function o0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Se(e,t))return;i.uniform3iv(this.addr,t),Me(e,t)}}function l0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Se(e,t))return;i.uniform4iv(this.addr,t),Me(e,t)}}function c0(i,t){const e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function h0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Se(e,t))return;i.uniform2uiv(this.addr,t),Me(e,t)}}function d0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Se(e,t))return;i.uniform3uiv(this.addr,t),Me(e,t)}}function u0(i,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Se(e,t))return;i.uniform4uiv(this.addr,t),Me(e,t)}}function Fr(i){return i.version===0&&(i.compareFunction=Fh,i.needsUpdate=!0),i}function f0(i,t,e){const n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=Fr(ld):r=od,e.setTexture2D(t||r,s)}function p0(i,t,e){const n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture3D(t||dd,s)}function m0(i,t,e){const n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=Fr(cd):r=ud,e.setTextureCube(t||r,s)}function g0(i,t,e){const n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2DArray(t||hd,s)}function _0(i){switch(i){case 5126:return J_;case 35664:return Q_;case 35665:return t0;case 35666:return e0;case 35674:return n0;case 35675:return i0;case 35676:return s0;case 5124:case 35670:return r0;case 35667:case 35671:return a0;case 35668:case 35672:return o0;case 35669:case 35673:return l0;case 5125:return c0;case 36294:return h0;case 36295:return d0;case 36296:return u0;case 35678:case 36198:case 36298:case 36306:case 35682:return f0;case 35679:case 36299:case 36307:return p0;case 35680:case 36300:case 36308:case 36293:return m0;case 36289:case 36303:case 36311:case 36292:return g0}}function v0(i,t){i.uniform1fv(this.addr,t)}function x0(i,t){const e=qi(t,this.size,2);i.uniform2fv(this.addr,e)}function y0(i,t){const e=qi(t,this.size,3);i.uniform3fv(this.addr,e)}function S0(i,t){const e=qi(t,this.size,4);i.uniform4fv(this.addr,e)}function M0(i,t){const e=qi(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function b0(i,t){const e=qi(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function E0(i,t){const e=qi(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function w0(i,t){i.uniform1iv(this.addr,t)}function T0(i,t){i.uniform2iv(this.addr,t)}function A0(i,t){i.uniform3iv(this.addr,t)}function R0(i,t){i.uniform4iv(this.addr,t)}function C0(i,t){i.uniform1uiv(this.addr,t)}function L0(i,t){i.uniform2uiv(this.addr,t)}function P0(i,t){i.uniform3uiv(this.addr,t)}function D0(i,t){i.uniform4uiv(this.addr,t)}function I0(i,t,e){const n=this.cache,s=t.length,r=Or(e,s);Se(n,r)||(i.uniform1iv(this.addr,r),Me(n,r));let a;this.type===i.SAMPLER_2D_SHADOW?a=Fr(ld):a=od;for(let o=0;o!==s;++o)e.setTexture2D(t[o]||a,r[o])}function U0(i,t,e){const n=this.cache,s=t.length,r=Or(e,s);Se(n,r)||(i.uniform1iv(this.addr,r),Me(n,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||dd,r[a])}function N0(i,t,e){const n=this.cache,s=t.length,r=Or(e,s);Se(n,r)||(i.uniform1iv(this.addr,r),Me(n,r));let a;this.type===i.SAMPLER_CUBE_SHADOW?a=Fr(cd):a=ud;for(let o=0;o!==s;++o)e.setTextureCube(t[o]||a,r[o])}function k0(i,t,e){const n=this.cache,s=t.length,r=Or(e,s);Se(n,r)||(i.uniform1iv(this.addr,r),Me(n,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||hd,r[a])}function O0(i){switch(i){case 5126:return v0;case 35664:return x0;case 35665:return y0;case 35666:return S0;case 35674:return M0;case 35675:return b0;case 35676:return E0;case 5124:case 35670:return w0;case 35667:case 35671:return T0;case 35668:case 35672:return A0;case 35669:case 35673:return R0;case 5125:return C0;case 36294:return L0;case 36295:return P0;case 36296:return D0;case 35678:case 36198:case 36298:case 36306:case 35682:return I0;case 35679:case 36299:case 36307:return U0;case 35680:case 36300:case 36308:case 36293:return N0;case 36289:case 36303:case 36311:case 36292:return k0}}class F0{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=_0(e.type)}}class z0{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=O0(e.type)}}class B0{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){const s=this.seq;for(let r=0,a=s.length;r!==a;++r){const o=s[r];o.setValue(t,e[o.id],n)}}}const Ea=/(\w+)(\])?(\[|\.)?/g;function Ic(i,t){i.seq.push(t),i.map[t.id]=t}function H0(i,t,e){const n=i.name,s=n.length;for(Ea.lastIndex=0;;){const r=Ea.exec(n),a=Ea.lastIndex;let o=r[1];const l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){Ic(e,c===void 0?new F0(o,i,t):new z0(o,i,t));break}else{let d=e.map[o];d===void 0&&(d=new B0(o),Ic(e,d)),e=d}}}class vr{constructor(t,e){this.seq=[],this.map={};const n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){const o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);H0(o,l,this)}const s=[],r=[];for(const a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,n,s){const r=this.map[e];r!==void 0&&r.setValue(t,n,s)}setOptional(t,e,n){const s=e[n];s!==void 0&&this.setValue(t,n,s)}static upload(t,e,n,s){for(let r=0,a=e.length;r!==a;++r){const o=e[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){const n=[];for(let s=0,r=t.length;s!==r;++s){const a=t[s];a.id in e&&n.push(a)}return n}}function Uc(i,t,e){const n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}const G0=37297;let V0=0;function W0(i,t){const e=i.split(`
`),n=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){const o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}const Nc=new Ft;function X0(i){$t._getMatrix(Nc,$t.workingColorSpace,i);const t=`mat3( ${Nc.elements.map(e=>e.toFixed(4))} )`;switch($t.getTransfer(i)){case Er:return[t,"LinearTransferOETF"];case ne:return[t,"sRGBTransferOETF"];default:return Ut("WebGLProgram: Unsupported color space: ",i),[t,"LinearTransferOETF"]}}function kc(i,t,e){const n=i.getShaderParameter(t,i.COMPILE_STATUS),r=(i.getShaderInfoLog(t)||"").trim();if(n&&r==="")return"";const a=/ERROR: 0:(\d+)/.exec(r);if(a){const o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+W0(i.getShaderSource(t),o)}else return r}function $0(i,t){const e=X0(t);return[`vec4 ${i}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}const Y0={[Mh]:"Linear",[bh]:"Reinhard",[Eh]:"Cineon",[wh]:"ACESFilmic",[Ah]:"AgX",[Rh]:"Neutral",[Th]:"Custom"};function q0(i,t){const e=Y0[t];return e===void 0?(Ut("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}const rr=new k;function j0(){$t.getLuminanceCoefficients(rr);const i=rr.x.toFixed(4),t=rr.y.toFixed(4),e=rr.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function K0(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(ds).join(`
`)}function Z0(i){const t=[];for(const e in i){const n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function J0(i,t){const e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){const r=i.getActiveAttrib(t,s),a=r.name;let o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:i.getAttribLocation(t,a),locationSize:o}}return e}function ds(i){return i!==""}function Oc(i,t){const e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Fc(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}const Q0=/^[ \t]*#include +<([\w\d./]+)>/gm;function Eo(i){return i.replace(Q0,tv)}function tv(i,t){const e=Gt[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return Eo(e)}const ev=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function zc(i){return i.replace(ev,nv)}function nv(i,t,e,n){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Bc(i){let t=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?t+=`
#define HIGH_PRECISION`:i.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}const iv={[ur]:"SHADOWMAP_TYPE_PCF",[hs]:"SHADOWMAP_TYPE_VSM"};function sv(i){return iv[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}const rv={[xs]:"ENVMAP_MODE_REFRACTION"};function av(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":rv[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}const ov={[Oo]:"ENVMAP_BLENDING_MULTIPLY",[Pf]:"ENVMAP_BLENDING_MIX",[Df]:"ENVMAP_BLENDING_ADD"};function lv(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":ov[i.combine]||"ENVMAP_BLENDING_NONE"}function cv(i,t,e,n){const s=i.getContext(),r=e.defines;let a=e.vertexShader,o=e.fragmentShader;const l=sv(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=av(e),d=lv(e),u=K0(e),f=Z0(r),g=s.createProgram();let y,m,p=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(y=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(ds).join(`
`),y.length>0&&(y+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(ds).join(`
`),m.length>0&&(m+=`
`)):(y=[Bc(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(ds).join(`
`),m=[Bc(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+d:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Un?"#define TONE_MAPPING":"",e.toneMapping!==Un?Gt.tonemapping_pars_fragment:"",e.toneMapping!==Un?q0("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Gt.colorspace_pars_fragment,$0("linearToOutputTexel",e.outputColorSpace),j0(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(ds).join(`
`)),a=Eo(a),a=Oc(a,e),a=Fc(a,e),o=Eo(o),o=Oc(o,e),o=Fc(o,e),a=zc(a),o=zc(o),e.isRawShaderMaterial!==!0&&(p=`#version 300 es
`,y=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,m=["#define varying in",e.glslVersion===Hl?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Hl?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);const S=p+y+a,A=p+m+o,b=Uc(s,s.VERTEX_SHADER,S),R=Uc(s,s.FRAGMENT_SHADER,A);s.attachShader(g,b),s.attachShader(g,R),e.index0AttributeName!==void 0?s.bindAttribLocation(g,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(g,0,"position"),s.linkProgram(g);function T(L){if(i.debug.checkShaderErrors){const U=s.getProgramInfoLog(g)||"",O=s.getShaderInfoLog(b)||"",W=s.getShaderInfoLog(R)||"",P=U.trim(),V=O.trim(),Y=W.trim();let G=!0,nt=!0;if(s.getProgramParameter(g,s.LINK_STATUS)===!1)if(G=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,g,b,R);else{const X=kc(s,b,"vertex"),Q=kc(s,R,"fragment");qt("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(g,s.VALIDATE_STATUS)+`

Material Name: `+L.name+`
Material Type: `+L.type+`

Program Info Log: `+P+`
`+X+`
`+Q)}else P!==""?Ut("WebGLProgram: Program Info Log:",P):(V===""||Y==="")&&(nt=!1);nt&&(L.diagnostics={runnable:G,programLog:P,vertexShader:{log:V,prefix:y},fragmentShader:{log:Y,prefix:m}})}s.deleteShader(b),s.deleteShader(R),_=new vr(s,g),M=J0(s,g)}let _;this.getUniforms=function(){return _===void 0&&T(this),_};let M;this.getAttributes=function(){return M===void 0&&T(this),M};let D=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return D===!1&&(D=s.getProgramParameter(g,G0)),D},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(g),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=V0++,this.cacheKey=t,this.usedTimes=1,this.program=g,this.vertexShader=b,this.fragmentShader=R,this}let hv=0;class dv{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){const s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(t){const e=this.materialCache.get(t);for(const n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){const e=this.materialCache;let n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){const e=this.shaderCache;let n=e.get(t);return n===void 0&&(n=new uv(t),e.set(t,n)),n}}class uv{constructor(t){this.id=hv++,this.code=t,this.usedTimes=0}}function fv(i){return i===ui||i===Sr||i===Mr}function pv(i,t,e,n,s,r){const a=new jo,o=new dv,l=new Set,c=[],h=new Map,d=n.logarithmicDepthBuffer,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(_){return l.add(_),_===0?"uv":`uv${_}`}function g(_,M,D,L,U,O){const W=L.fog,P=U.geometry,V=_.isMeshStandardMaterial||_.isMeshLambertMaterial||_.isMeshPhongMaterial?L.environment:null,Y=_.isMeshStandardMaterial||_.isMeshLambertMaterial&&!_.envMap||_.isMeshPhongMaterial&&!_.envMap,G=t.get(_.envMap||V,Y),nt=u[_.type];let X=n.precision;_.precision!==null&&(X=n.getMaxPrecision(_.precision),X!==_.precision&&Ut("WebGLProgram.getParameters:",_.precision,"not supported, using",X,"instead."));const Q=P.morphAttributes.position||P.morphAttributes.normal||P.morphAttributes.color,et=Q!==void 0?Q.length:0;let xt=0;P.morphAttributes.position!==void 0&&(xt=1),P.morphAttributes.normal!==void 0&&(xt=2),P.morphAttributes.color!==void 0&&(xt=3);let Nt,j,at,yt;if(nt){const gt=_n[nt];Nt=gt.vertexShader,j=gt.fragmentShader}else{Nt=_.vertexShader,j=_.fragmentShader;const gt=o.getVertexShaderStage(_),ee=o.getFragmentShaderStage(_);o.update(_,gt,ee),at=gt.id,yt=ee.id}const Et=i.getRenderTarget(),mt=i.state.buffers.depth.getReversed(),kt=U.isInstancedMesh===!0,oe=U.isBatchedMesh===!0,Rt=!!_.map,jt=!!_.matcap,Kt=!!G,It=Kt&&G.isPMREMTexture===!0,fe=!!_.aoMap,ge=!!_.lightMap,Be=!!_.bumpMap&&_.wireframe===!1,le=!!_.normalMap,un=!!_.displacementMap,be=!!_.emissiveMap,Ke=!!_.metalnessMap,Ze=!!_.roughnessMap,Je=_.anisotropy>0,N=_.clearcoat>0,Qe=_.diffuseRoughness>0,re=_.dispersion>0,ae=_.retroreflectivity>0,pt=_.iridescence>0,_e=_.sheen>0,Dt=_.transmission>0,Ot=Je&&!!_.anisotropyMap,E=N&&!!_.clearcoatMap,v=N&&!!_.clearcoatNormalMap,z=N&&!!_.clearcoatRoughnessMap,it=Qe&&!!_.diffuseRoughnessMap,J=pt&&!!_.iridescenceMap,ot=pt&&!!_.iridescenceThicknessMap,ut=_e&&!!_.sheenColorMap,q=_e&&!!_.sheenRoughnessMap,K=!!_.specularMap,ct=!!_.specularColorMap,C=!!_.specularIntensityMap,Z=Dt&&!!_.transmissionMap,$=Dt&&!!_.thicknessMap,ht=!!_.gradientMap,rt=!!_.alphaMap,lt=_.alphaTest>0,Tt=!!_.alphaHash,Ht=!!_.extensions;let st=Un;_.toneMapped&&(Et===null||Et.isXRRenderTarget===!0)&&(st=i.toneMapping);const Ct=It?G.isCompressedCubeTexture?G.image[0].mipmaps:G.mipmaps:null,Bt={shaderID:nt,shaderType:_.type,shaderName:_.name,vertexShader:Nt,fragmentShader:j,defines:_.defines,customVertexShaderID:at,customFragmentShaderID:yt,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:X,batching:oe,batchingColor:oe&&U._colorsTexture!==null,instancing:kt,instancingColor:kt&&U.instanceColor!==null,instancingMorph:kt&&U.morphTexture!==null,outputColorSpace:Et===null?i.outputColorSpace:Et.isXRRenderTarget===!0?Et.texture.colorSpace:$t.workingColorSpace,alphaToCoverage:!!_.alphaToCoverage,map:Rt,matcap:jt,envMap:Kt,envMapMode:Kt&&G.mapping,envMapPMREM:It,envMapMaxLod:It?Ct.length-1:null,envMapSize:It?Ct[0].width:null,aoMap:fe,lightMap:ge,bumpMap:Be,normalMap:le,displacementMap:un,emissiveMap:be,normalMapObjectSpace:le&&_.normalMapType===Nf,normalMapTangentSpace:le&&_.normalMapType===vo,packedNormalMap:le&&_.normalMapType===vo&&fv(_.normalMap.format),metalnessMap:Ke,roughnessMap:Ze,anisotropy:Je,anisotropyMap:Ot,clearcoat:N,clearcoatMap:E,clearcoatNormalMap:v,clearcoatRoughnessMap:z,diffuseRoughness:Qe,diffuseRoughnessMap:it,dispersion:re,retroreflection:ae,iridescence:pt,iridescenceMap:J,iridescenceThicknessMap:ot,sheen:_e,sheenColorMap:ut,sheenRoughnessMap:q,specularMap:K,specularColorMap:ct,specularIntensityMap:C,transmission:Dt,transmissionMap:Z,thicknessMap:$,gradientMap:ht,opaque:_.transparent===!1&&_.blending===fs&&_.alphaToCoverage===!1,alphaMap:rt,alphaTest:lt,alphaHash:Tt,combine:_.combine,mapUv:Rt&&f(_.map.channel),aoMapUv:fe&&f(_.aoMap.channel),lightMapUv:ge&&f(_.lightMap.channel),bumpMapUv:Be&&f(_.bumpMap.channel),normalMapUv:le&&f(_.normalMap.channel),displacementMapUv:un&&f(_.displacementMap.channel),emissiveMapUv:be&&f(_.emissiveMap.channel),metalnessMapUv:Ke&&f(_.metalnessMap.channel),roughnessMapUv:Ze&&f(_.roughnessMap.channel),anisotropyMapUv:Ot&&f(_.anisotropyMap.channel),clearcoatMapUv:E&&f(_.clearcoatMap.channel),clearcoatNormalMapUv:v&&f(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:z&&f(_.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:it&&f(_.diffuseRoughnessMap.channel),iridescenceMapUv:J&&f(_.iridescenceMap.channel),iridescenceThicknessMapUv:ot&&f(_.iridescenceThicknessMap.channel),sheenColorMapUv:ut&&f(_.sheenColorMap.channel),sheenRoughnessMapUv:q&&f(_.sheenRoughnessMap.channel),specularMapUv:K&&f(_.specularMap.channel),specularColorMapUv:ct&&f(_.specularColorMap.channel),specularIntensityMapUv:C&&f(_.specularIntensityMap.channel),transmissionMapUv:Z&&f(_.transmissionMap.channel),thicknessMapUv:$&&f(_.thicknessMap.channel),alphaMapUv:rt&&f(_.alphaMap.channel),vertexTangents:!!P.attributes.tangent&&(le||Je),vertexNormals:!!P.attributes.normal,vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!P.attributes.color&&P.attributes.color.itemSize===4,pointsUvs:U.isPoints===!0&&!!P.attributes.uv&&(Rt||rt),fog:!!W,useFog:_.fog===!0,fogExp2:!!W&&W.isFogExp2,flatShading:_.wireframe===!1&&(_.flatShading===!0||P.attributes.normal===void 0&&le===!1&&(_.isMeshLambertMaterial||_.isMeshPhongMaterial||_.isMeshStandardMaterial||_.isMeshPhysicalMaterial)),sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:mt,skinning:U.isSkinnedMesh===!0,hasPositionAttribute:P.attributes.position!==void 0,morphTargets:P.morphAttributes.position!==void 0,morphNormals:P.morphAttributes.normal!==void 0,morphColors:P.morphAttributes.color!==void 0,morphTargetsCount:et,morphTextureStride:xt,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbes:M.numLightProbes,numLightProbeGrids:O.filter(gt=>gt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:_.dithering,shadowMapEnabled:i.shadowMap.enabled&&D.length>0,shadowMapType:i.shadowMap.type,toneMapping:st,decodeVideoTexture:Rt&&_.map.isVideoTexture===!0&&$t.getTransfer(_.map.colorSpace)===ne,decodeVideoTextureEmissive:be&&_.emissiveMap.isVideoTexture===!0&&$t.getTransfer(_.emissiveMap.colorSpace)===ne,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===Pn,flipSided:_.side===We,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionClipCullDistance:Ht&&_.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ht&&_.extensions.multiDraw===!0||oe)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:_.customProgramCacheKey()};return Bt.vertexUv1s=l.has(1),Bt.vertexUv2s=l.has(2),Bt.vertexUv3s=l.has(3),l.clear(),Bt}function y(_){const M=[];if(_.shaderID?M.push(_.shaderID):(M.push(_.customVertexShaderID),M.push(_.customFragmentShaderID)),_.defines!==void 0)for(const D in _.defines)M.push(D),M.push(_.defines[D]);return _.isRawShaderMaterial===!1&&(m(M,_),p(M,_),M.push(i.outputColorSpace)),M.push(_.customProgramCacheKey),M.join()}function m(_,M){_.push(M.precision),_.push(M.outputColorSpace),_.push(M.envMapMode),_.push(M.envMapPMREM),_.push(M.envMapMaxLod),_.push(M.envMapSize),_.push(M.mapUv),_.push(M.alphaMapUv),_.push(M.lightMapUv),_.push(M.aoMapUv),_.push(M.bumpMapUv),_.push(M.normalMapUv),_.push(M.displacementMapUv),_.push(M.emissiveMapUv),_.push(M.metalnessMapUv),_.push(M.roughnessMapUv),_.push(M.anisotropyMapUv),_.push(M.clearcoatMapUv),_.push(M.clearcoatNormalMapUv),_.push(M.clearcoatRoughnessMapUv),_.push(M.diffuseRoughnessMapUv),_.push(M.iridescenceMapUv),_.push(M.iridescenceThicknessMapUv),_.push(M.sheenColorMapUv),_.push(M.sheenRoughnessMapUv),_.push(M.specularMapUv),_.push(M.specularColorMapUv),_.push(M.specularIntensityMapUv),_.push(M.transmissionMapUv),_.push(M.thicknessMapUv),_.push(M.combine),_.push(M.fogExp2),_.push(M.sizeAttenuation),_.push(M.morphTargetsCount),_.push(M.numSunLights),_.push(M.numDirLights),_.push(M.numPointLights),_.push(M.numSpotLights),_.push(M.numSpotLightMaps),_.push(M.numHemiLights),_.push(M.numRectAreaLights),_.push(M.numSunLightShadows),_.push(M.numDirLightShadows),_.push(M.numPointLightShadows),_.push(M.numSpotLightShadows),_.push(M.numSpotLightShadowsWithMaps),_.push(M.numLightProbes),_.push(M.numLightProbeGrids),_.push(M.shadowMapType),_.push(M.toneMapping),_.push(M.numClippingPlanes),_.push(M.numClipIntersection),_.push(M.depthPacking)}function p(_,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),_.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),_.push(a.mask)}function S(_){const M=u[_.type];let D;if(M){const L=_n[M];D=kp.clone(L.uniforms)}else D=_.uniforms;return D}function A(_,M){let D=h.get(M);return D!==void 0?++D.usedTimes:(D=new cv(i,M,_,s),c.push(D),h.set(M,D)),D}function b(_){if(--_.usedTimes===0){const M=c.indexOf(_);c[M]=c[c.length-1],c.pop(),h.delete(_.cacheKey),_.destroy()}}function R(_){o.remove(_)}function T(){o.dispose()}return{getParameters:g,getProgramCacheKey:y,getUniforms:S,acquireProgram:A,releaseProgram:b,releaseShaderCache:R,programs:c,dispose:T}}function mv(){let i=new WeakMap;function t(a){return i.has(a)}function e(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:t,get:e,remove:n,update:s,dispose:r}}function gv(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.materialVariant!==t.materialVariant?i.materialVariant-t.materialVariant:i.z!==t.z?i.z-t.z:i.id-t.id}function Hc(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function Gc(){const i=[];let t=0;const e=[],n=[],s=[];function r(){t=0,e.length=0,n.length=0,s.length=0}function a(u){let f=0;return u.isInstancedMesh&&(f+=2),u.isSkinnedMesh&&(f+=1),f}function o(u,f,g,y,m,p){let S=i[t];return S===void 0?(S={id:u.id,object:u,geometry:f,material:g,materialVariant:a(u),groupOrder:y,renderOrder:u.renderOrder,z:m,group:p},i[t]=S):(S.id=u.id,S.object=u,S.geometry=f,S.material=g,S.materialVariant=a(u),S.groupOrder=y,S.renderOrder=u.renderOrder,S.z=m,S.group=p),t++,S}function l(u,f,g,y,m,p,S){S.reversedDepth===!0&&(m=-m);const A=o(u,f,g,y,m,p);g.transmission>0?n.push(A):g.transparent===!0?s.push(A):e.push(A)}function c(u,f,g,y,m,p){const S=o(u,f,g,y,m,p);g.transmission>0?n.unshift(S):g.transparent===!0?s.unshift(S):e.unshift(S)}function h(u,f){e.length>1&&e.sort(u||gv),n.length>1&&n.sort(f||Hc),s.length>1&&s.sort(f||Hc)}function d(){for(let u=t,f=i.length;u<f;u++){const g=i[u];if(g.id===null)break;g.id=null,g.object=null,g.geometry=null,g.material=null,g.group=null}}return{opaque:e,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:d,sort:h}}function _v(){let i=new WeakMap;function t(n,s){const r=i.get(n);let a;return r===void 0?(a=new Gc,i.set(n,[a])):s>=r.length?(a=new Gc,r.push(a)):a=r[s],a}function e(){i=new WeakMap}return{get:t,dispose:e}}function vv(){const i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new k,color:new Pt};break;case"SpotLight":e={position:new k,direction:new k,color:new Pt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new k,color:new Pt,distance:0,decay:0};break;case"HemisphereLight":e={direction:new k,skyColor:new Pt,groundColor:new Pt};break;case"RectAreaLight":e={color:new Pt,position:new k,halfWidth:new k,halfHeight:new k};break}return i[t.id]=e,e}}}function xv(){const i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new At};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new At};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new At,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}let yv=0;function Sv(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function Mv(i){const t=new vv,e=xv(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new k);const s=new k,r=new Zt,a=new Zt;function o(c){let h=0,d=0,u=0;for(let O=0;O<9;O++)n.probe[O].set(0,0,0);let f=0,g=0,y=0,m=0,p=0,S=0,A=0,b=0,R=0,T=0,_=0,M=0,D=0,L=0;c.sort(Sv);for(let O=0,W=c.length;O<W;O++){const P=c[O],V=P.color,Y=P.intensity,G=P.distance;let nt=null;if(P.shadow&&P.shadow.map&&(P.shadow.map.texture.format===ui?nt=P.shadow.map.texture:nt=P.shadow.map.depthTexture||P.shadow.map.texture),P.isAmbientLight)h+=V.r*Y,d+=V.g*Y,u+=V.b*Y;else if(P.isLightProbe){for(let X=0;X<9;X++)n.probe[X].addScaledVector(P.sh.coefficients[X],Y);L++}else if(P.isSunLight){const X=t.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){const Q=P.shadow,et=e.get(P);et.shadowIntensity=Q.intensity,et.shadowBias=Q.bias,et.shadowNormalBias=Q.normalBias,et.shadowRadius=Q.radius,et.shadowMapSize.copy(Q.mapSize).multiply(Q.getFrameExtents()),n.sunShadow[g]=et,n.sunShadowMap[g]=nt;const xt=Q.getViewportCount();for(let Nt=0;Nt<xt;Nt++)n.sunShadowMatrix[y+Nt]=Q.getMatrix(Nt),n.sunShadowCascade[y+Nt]=Q._cascadeData[Nt];y+=xt,g++}n.sun[f]=X,f++}else if(P.isDirectionalLight){const X=t.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){const Q=P.shadow,et=e.get(P);et.shadowIntensity=Q.intensity,et.shadowBias=Q.bias,et.shadowNormalBias=Q.normalBias,et.shadowRadius=Q.radius,et.shadowMapSize=Q.mapSize,n.directionalShadow[m]=et,n.directionalShadowMap[m]=nt,n.directionalShadowMatrix[m]=P.shadow.matrix,R++}n.directional[m]=X,m++}else if(P.isSpotLight){const X=t.get(P);X.position.setFromMatrixPosition(P.matrixWorld),X.color.copy(V).multiplyScalar(Y),X.distance=G,X.coneCos=Math.cos(P.angle),X.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),X.decay=P.decay,n.spot[S]=X;const Q=P.shadow;if(P.map&&(n.spotLightMap[M]=P.map,M++,Q.updateMatrices(P),P.castShadow&&D++),n.spotLightMatrix[S]=Q.matrix,P.castShadow){const et=e.get(P);et.shadowIntensity=Q.intensity,et.shadowBias=Q.bias,et.shadowNormalBias=Q.normalBias,et.shadowRadius=Q.radius,et.shadowMapSize=Q.mapSize,n.spotShadow[S]=et,n.spotShadowMap[S]=nt,_++}S++}else if(P.isRectAreaLight){const X=t.get(P);X.color.copy(V).multiplyScalar(Y),X.halfWidth.set(P.width*.5,0,0),X.halfHeight.set(0,P.height*.5,0),n.rectArea[A]=X,A++}else if(P.isPointLight){const X=t.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),X.distance=P.distance,X.decay=P.decay,P.castShadow){const Q=P.shadow,et=e.get(P);et.shadowIntensity=Q.intensity,et.shadowBias=Q.bias,et.shadowNormalBias=Q.normalBias,et.shadowRadius=Q.radius,et.shadowMapSize=Q.mapSize,et.shadowCameraNear=Q.camera.near,et.shadowCameraFar=Q.camera.far,n.pointShadow[p]=et,n.pointShadowMap[p]=nt,n.pointShadowMatrix[p]=P.shadow.matrix,T++}n.point[p]=X,p++}else if(P.isHemisphereLight){const X=t.get(P);X.skyColor.copy(P.color).multiplyScalar(Y),X.groundColor.copy(P.groundColor).multiplyScalar(Y),n.hemi[b]=X,b++}}A>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=_t.LTC_FLOAT_1,n.rectAreaLTC2=_t.LTC_FLOAT_2):(n.rectAreaLTC1=_t.LTC_HALF_1,n.rectAreaLTC2=_t.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=d,n.ambient[2]=u;const U=n.hash;(U.sunLength!==f||U.directionalLength!==m||U.pointLength!==p||U.spotLength!==S||U.rectAreaLength!==A||U.hemiLength!==b||U.numSunShadows!==g||U.numDirectionalShadows!==R||U.numPointShadows!==T||U.numSpotShadows!==_||U.numSpotMaps!==M||U.numLightProbes!==L)&&(n.sun.length=f,n.directional.length=m,n.spot.length=S,n.rectArea.length=A,n.point.length=p,n.hemi.length=b,n.sunShadow.length=g,n.sunShadowMap.length=g,n.sunShadowMatrix.length=y,n.sunShadowCascade.length=y,n.directionalShadow.length=R,n.directionalShadowMap.length=R,n.directionalShadowMatrix.length=R,n.pointShadow.length=T,n.pointShadowMap.length=T,n.pointShadowMatrix.length=T,n.spotShadow.length=_,n.spotShadowMap.length=_,n.spotLightMatrix.length=_+M-D,n.spotLightMap.length=M,n.numSpotLightShadowsWithMaps=D,n.numLightProbes=L,U.sunLength=f,U.directionalLength=m,U.pointLength=p,U.spotLength=S,U.rectAreaLength=A,U.hemiLength=b,U.numSunShadows=g,U.numDirectionalShadows=R,U.numPointShadows=T,U.numSpotShadows=_,U.numSpotMaps=M,U.numLightProbes=L,n.version=yv++)}function l(c,h){let d=0,u=0,f=0,g=0,y=0,m=0;const p=h.matrixWorldInverse;for(let S=0,A=c.length;S<A;S++){const b=c[S];if(b.isSunLight){const R=n.sun[d];R.direction.setFromMatrixPosition(b.matrixWorld),R.direction.transformDirection(p),d++}else if(b.isDirectionalLight){const R=n.directional[u];R.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),R.direction.sub(s),R.direction.transformDirection(p),u++}else if(b.isSpotLight){const R=n.spot[g];R.position.setFromMatrixPosition(b.matrixWorld),R.position.applyMatrix4(p),R.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),R.direction.sub(s),R.direction.transformDirection(p),g++}else if(b.isRectAreaLight){const R=n.rectArea[y];R.position.setFromMatrixPosition(b.matrixWorld),R.position.applyMatrix4(p),a.identity(),r.copy(b.matrixWorld),r.premultiply(p),a.extractRotation(r),R.halfWidth.set(b.width*.5,0,0),R.halfHeight.set(0,b.height*.5,0),R.halfWidth.applyMatrix4(a),R.halfHeight.applyMatrix4(a),y++}else if(b.isPointLight){const R=n.point[f];R.position.setFromMatrixPosition(b.matrixWorld),R.position.applyMatrix4(p),f++}else if(b.isHemisphereLight){const R=n.hemi[m];R.direction.setFromMatrixPosition(b.matrixWorld),R.direction.transformDirection(p),m++}}}return{setup:o,setupView:l,state:n}}function Vc(i){const t=new Mv(i),e=[],n=[],s=[];function r(d){h.camera=d,e.length=0,n.length=0,s.length=0}function a(d){d.isLightProbeGrid?s.push(d):e.push(d)}function o(d){n.push(d)}function l(){t.setup(e),s.sort((d,u)=>d.priority-u.priority||d.id-u.id)}function c(d){t.setupView(e,d)}const h={lightsArray:e,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function bv(i){let t=new WeakMap;function e(s,r=0){const a=t.get(s);let o;return a===void 0?(o=new Vc(i),t.set(s,[o])):r>=a.length?(o=new Vc(i),a.push(o)):o=a[r],o}function n(){t=new WeakMap}return{get:e,dispose:n}}const Ev=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,wv=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,Tv=[new k(1,0,0),new k(-1,0,0),new k(0,1,0),new k(0,-1,0),new k(0,0,1),new k(0,0,-1)],Av=[new k(0,-1,0),new k(0,-1,0),new k(0,0,1),new k(0,0,-1),new k(0,-1,0),new k(0,-1,0)],Wc=new Zt,ls=new k,wa=new k;function Rv(i,t,e){let n=new bs;const s=new At,r=new At,a=new he,o=new Bp,l=new Hp,c={},h=e.maxTextureSize,d={[di]:We,[We]:di,[Pn]:Pn},u=new fi({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new At},radius:{value:4}},vertexShader:Ev,fragmentShader:wv}),f=u.clone();f.defines.HORIZONTAL_PASS=1;const g=new je;g.setAttribute("position",new kn(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const y=new En(g,u),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ur;let p=this.type;this.render=function(T,_,M){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||T.length===0)return;this.type===uf&&(Ut("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ur);const D=i.getRenderTarget(),L=i.getActiveCubeFace(),U=i.getActiveMipmapLevel(),O=i.state;O.setBlending(zi),O.buffers.depth.getReversed()===!0?O.buffers.color.setClear(0,0,0,0):O.buffers.color.setClear(1,1,1,1),O.buffers.depth.setTest(!0),O.setScissorTest(!1);const W=p!==this.type;W&&_.traverse(function(P){P.material&&(Array.isArray(P.material)?P.material.forEach(V=>V.needsUpdate=!0):P.material.needsUpdate=!0)});for(let P=0,V=T.length;P<V;P++){const Y=T[P],G=Y.shadow;if(G===void 0){Ut("WebGLShadowMap:",Y,"has no shadow.");continue}if(G.autoUpdate===!1&&G.needsUpdate===!1)continue;s.copy(G.mapSize);const nt=G.getFrameExtents();s.multiply(nt),r.copy(G.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/nt.x),s.x=r.x*nt.x,G.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/nt.y),s.y=r.y*nt.y,G.mapSize.y=r.y));const X=i.state.buffers.depth.getReversed();if(G.camera._reversedDepth=X,G.map===null||W===!0){if(G.map!==null&&(G.map.depthTexture!==null&&(G.map.depthTexture.dispose(),G.map.depthTexture=null),G.map.dispose()),this.type===hs){if(Y.isPointLight){Ut("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}G.map=new Sn(s.x,s.y,{format:ui,type:bn,minFilter:Ve,magFilter:Ve,generateMipmaps:!1}),G.map.texture.name=Y.name+".shadowMap",G.map.depthTexture=new Xi(s.x,s.y,cn),G.map.depthTexture.name=Y.name+".shadowMapDepth",G.map.depthTexture.format=Kn,G.map.depthTexture.compareFunction=null,G.map.depthTexture.minFilter=Le,G.map.depthTexture.magFilter=Le}else Y.isPointLight?(G.map=new Qo(s.x),G.map.depthTexture=new jh(s.x,Mn)):(G.map=new Sn(s.x,s.y),G.map.depthTexture=new Xi(s.x,s.y,Mn)),G.map.depthTexture.name=Y.name+".shadowMap",G.map.depthTexture.format=Kn,this.type===ur?(G.map.depthTexture.compareFunction=X?Oh:kh,G.map.depthTexture.minFilter=Ve,G.map.depthTexture.magFilter=Ve):(G.map.depthTexture.compareFunction=null,G.map.depthTexture.minFilter=Le,G.map.depthTexture.magFilter=Le);G.camera.updateProjectionMatrix()}G.map.isWebGLCubeRenderTarget!==!0&&(G.map.width!==s.x||G.map.height!==s.y)&&G.map.setSize(s.x,s.y);const Q=G.map.isWebGLCubeRenderTarget?6:G.getViewportCount();Y.isPointLight!==!0&&G.updateMatrices(Y,M);const et=(G.camera.layers.mask&4294967294)!==0?G.camera.layers:M.layers;for(let xt=0;xt<Q;xt++){const Nt=G.getCamera(xt);if(Y.isPointLight){const j=G.camera,at=G.matrix,yt=Y.distance||j.far;yt!==j.far&&(j.far=yt,j.updateProjectionMatrix()),ls.setFromMatrixPosition(Y.matrixWorld),j.position.copy(ls),wa.copy(j.position),wa.add(Tv[xt]),j.up.copy(Av[xt]),j.lookAt(wa),j.updateMatrixWorld(),at.makeTranslation(-ls.x,-ls.y,-ls.z),Wc.multiplyMatrices(j.projectionMatrix,j.matrixWorldInverse),G._frustum.setFromProjectionMatrix(Wc,j.coordinateSystem,j.reversedDepth)}if(G.map.isWebGLCubeRenderTarget)i.setRenderTarget(G.map,xt),i.clear();else{xt===0&&(i.setRenderTarget(G.map),i.clear());const j=G.getViewport(xt);a.set(r.x*j.x,r.y*j.y,r.x*j.z,r.y*j.w),O.viewport(a)}n=G.getFrustum(xt),b(_,M,Nt,Y,et,this.type)}G.isPointLightShadow!==!0&&this.type===hs&&S(G,M),G.needsUpdate=!1}p=this.type,m.needsUpdate=!1,i.setRenderTarget(D,L,U)};function S(T,_){const M=t.update(y);u.defines.VSM_SAMPLES!==T.blurSamples&&(u.defines.VSM_SAMPLES=T.blurSamples,f.defines.VSM_SAMPLES=T.blurSamples,u.needsUpdate=!0,f.needsUpdate=!0),T.mapPass===null?T.mapPass=new Sn(s.x,s.y,{format:ui,type:bn}):(T.mapPass.width!==T.map.width||T.mapPass.height!==T.map.height)&&T.mapPass.setSize(T.map.width,T.map.height),u.uniforms.shadow_pass.value=T.map.depthTexture,u.uniforms.resolution.value.set(T.map.width,T.map.height),u.uniforms.radius.value=T.radius,i.setRenderTarget(T.mapPass),i.clear(),i.renderBufferDirect(_,null,M,u,y,null),f.uniforms.shadow_pass.value=T.mapPass.texture,f.uniforms.resolution.value.set(T.map.width,T.map.height),f.uniforms.radius.value=T.radius,i.setRenderTarget(T.map),i.clear(),i.renderBufferDirect(_,null,M,f,y,null)}function A(T,_,M,D){let L=null;const U=M.isPointLight===!0?T.customDistanceMaterial:T.customDepthMaterial;if(U!==void 0)L=U;else if(L=M.isPointLight===!0?l:o,i.localClippingEnabled&&_.clipShadows===!0&&Array.isArray(_.clippingPlanes)&&_.clippingPlanes.length!==0||_.displacementMap&&_.displacementScale!==0||_.alphaMap&&_.alphaTest>0||_.map&&_.alphaTest>0||_.alphaToCoverage===!0){const O=L.uuid,W=_.uuid;let P=c[O];P===void 0&&(P={},c[O]=P);let V=P[W];V===void 0&&(V=L.clone(),P[W]=V,_.addEventListener("dispose",R)),L=V}if(L.visible=_.visible,L.wireframe=_.wireframe,D===hs?L.side=_.shadowSide!==null?_.shadowSide:_.side:L.side=_.shadowSide!==null?_.shadowSide:d[_.side],L.alphaMap=_.alphaMap,L.alphaTest=_.alphaToCoverage===!0?.5:_.alphaTest,L.map=_.map,L.clipShadows=_.clipShadows,L.clippingPlanes=_.clippingPlanes,L.clipIntersection=_.clipIntersection,L.displacementMap=_.displacementMap,L.displacementScale=_.displacementScale,L.displacementBias=_.displacementBias,L.wireframeLinewidth=_.wireframeLinewidth,L.linewidth=_.linewidth,M.isPointLight===!0&&L.isMeshDistanceMaterial===!0){const O=i.properties.get(L);O.light=M}return L}function b(T,_,M,D,L,U){if(T.visible===!1)return;if(T.layers.test(L)&&(T.isMesh||T.isLine||T.isPoints)&&(T.castShadow||T.receiveShadow&&U===hs)&&(!T.frustumCulled||T.intersectsFrustum(n))){T.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,T.matrixWorld);const P=t.update(T),V=T.material;if(Array.isArray(V)){const Y=P.groups;for(let G=0,nt=Y.length;G<nt;G++){const X=Y[G],Q=V[X.materialIndex];if(Q&&Q.visible){const et=A(T,Q,D,U);T.onBeforeShadow(i,T,_,M,P,et,X),i.renderBufferDirect(M,null,P,et,T,X),T.onAfterShadow(i,T,_,M,P,et,X)}}}else if(V.visible){const Y=A(T,V,D,U);T.onBeforeShadow(i,T,_,M,P,Y,null),i.renderBufferDirect(M,null,P,Y,T,null),T.onAfterShadow(i,T,_,M,P,Y,null)}}const W=T.children;for(let P=0,V=W.length;P<V;P++)b(W[P],_,M,D,L,U)}function R(T){T.target.removeEventListener("dispose",R);for(const M in c){const D=c[M],L=T.target.uuid;L in D&&(D[L].dispose(),delete D[L])}}}function Cv(i,t){function e(){let C=!1;const Z=new he;let $=null;const ht=new he(0,0,0,0);return{setMask:function(rt){$!==rt&&!C&&(i.colorMask(rt,rt,rt,rt),$=rt)},setLocked:function(rt){C=rt},setClear:function(rt,lt,Tt,Ht,st){st===!0&&(rt*=Ht,lt*=Ht,Tt*=Ht),Z.set(rt,lt,Tt,Ht),ht.equals(Z)===!1&&(i.clearColor(rt,lt,Tt,Ht),ht.copy(Z))},reset:function(){C=!1,$=null,ht.set(-1,0,0,0)}}}function n(){let C=!1,Z=!1,$=null,ht=null,rt=null;return{setReversed:function(lt){if(Z!==lt){const Tt=t.get("EXT_clip_control");lt?Tt.clipControlEXT(Tt.LOWER_LEFT_EXT,Tt.ZERO_TO_ONE_EXT):Tt.clipControlEXT(Tt.LOWER_LEFT_EXT,Tt.NEGATIVE_ONE_TO_ONE_EXT),Z=lt;const Ht=rt;rt=null,this.setClear(Ht)}},getReversed:function(){return Z},setTest:function(lt){lt?mt(i.DEPTH_TEST):kt(i.DEPTH_TEST)},setMask:function(lt){$!==lt&&!C&&(i.depthMask(lt),$=lt)},setFunc:function(lt){if(Z&&(lt=$f[lt]),ht!==lt){switch(lt){case Da:i.depthFunc(i.NEVER);break;case Ia:i.depthFunc(i.ALWAYS);break;case Ua:i.depthFunc(i.LESS);break;case vs:i.depthFunc(i.LEQUAL);break;case Na:i.depthFunc(i.EQUAL);break;case ka:i.depthFunc(i.GEQUAL);break;case Oa:i.depthFunc(i.GREATER);break;case Fa:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}ht=lt}},setLocked:function(lt){C=lt},setClear:function(lt){rt!==lt&&(rt=lt,Z&&(lt=1-lt),i.clearDepth(lt))},reset:function(){C=!1,$=null,ht=null,rt=null,Z=!1}}}function s(){let C=!1,Z=null,$=null,ht=null,rt=null,lt=null,Tt=null,Ht=null,st=null;return{setTest:function(Ct){C||(Ct?mt(i.STENCIL_TEST):kt(i.STENCIL_TEST))},setMask:function(Ct){Z!==Ct&&!C&&(i.stencilMask(Ct),Z=Ct)},setFunc:function(Ct,Bt,gt){($!==Ct||ht!==Bt||rt!==gt)&&(i.stencilFunc(Ct,Bt,gt),$=Ct,ht=Bt,rt=gt)},setOp:function(Ct,Bt,gt){(lt!==Ct||Tt!==Bt||Ht!==gt)&&(i.stencilOp(Ct,Bt,gt),lt=Ct,Tt=Bt,Ht=gt)},setLocked:function(Ct){C=Ct},setClear:function(Ct){st!==Ct&&(i.clearStencil(Ct),st=Ct)},reset:function(){C=!1,Z=null,$=null,ht=null,rt=null,lt=null,Tt=null,Ht=null,st=null}}}const r=new e,a=new n,o=new s;let l={};const c=new WeakMap;let h={},d={},u={},f=new WeakMap,g=[],y=null,m=!1,p=null,S=null,A=null,b=null,R=null,T=null,_=null,M=new Pt(0,0,0),D=0,L=!1,U=null,O=null,W=null,P=null,V=null;const Y=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let G=!1,nt=0;const X=i.getParameter(i.VERSION);X.indexOf("WebGL")!==-1?(nt=parseFloat(/^WebGL (\d)/.exec(X)[1]),G=nt>=1):X.indexOf("OpenGL ES")!==-1&&(nt=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),G=nt>=2);let Q=null,et={};const xt=i.getParameter(i.SCISSOR_BOX),Nt=i.getParameter(i.VIEWPORT),j=new he().fromArray(xt),at=new he().fromArray(Nt);function yt(C,Z,$,ht){const rt=new Uint8Array(4),lt=i.createTexture();i.bindTexture(C,lt),i.texParameteri(C,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(C,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Tt=0;Tt<$;Tt++)C===i.TEXTURE_3D||C===i.TEXTURE_2D_ARRAY?i.texImage3D(Z,0,i.RGBA,1,1,ht,0,i.RGBA,i.UNSIGNED_BYTE,rt):i.texImage2D(Z+Tt,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,rt);return lt}const Et={};Et[i.TEXTURE_2D]=yt(i.TEXTURE_2D,i.TEXTURE_2D,1),Et[i.TEXTURE_CUBE_MAP]=yt(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),Et[i.TEXTURE_2D_ARRAY]=yt(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),Et[i.TEXTURE_3D]=yt(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),mt(i.DEPTH_TEST),a.setFunc(vs),Be(!1),le(Ol),mt(i.CULL_FACE),fe(zi);function mt(C){h[C]!==!0&&(i.enable(C),h[C]=!0)}function kt(C){h[C]!==!1&&(i.disable(C),h[C]=!1)}function oe(C,Z){return u[C]!==Z?(i.bindFramebuffer(C,Z),u[C]=Z,C===i.DRAW_FRAMEBUFFER&&(u[i.FRAMEBUFFER]=Z),C===i.FRAMEBUFFER&&(u[i.DRAW_FRAMEBUFFER]=Z),!0):!1}function Rt(C,Z){let $=g,ht=!1;if(C){$=f.get(Z),$===void 0&&($=[],f.set(Z,$));const rt=C.textures;if($.length!==rt.length||$[0]!==i.COLOR_ATTACHMENT0){for(let lt=0,Tt=rt.length;lt<Tt;lt++)$[lt]=i.COLOR_ATTACHMENT0+lt;$.length=rt.length,ht=!0}}else $[0]!==i.BACK&&($[0]=i.BACK,ht=!0);ht&&i.drawBuffers($)}function jt(C){return y!==C?(i.useProgram(C),y=C,!0):!1}const Kt={[Ni]:i.FUNC_ADD,[pf]:i.FUNC_SUBTRACT,[mf]:i.FUNC_REVERSE_SUBTRACT};Kt[gf]=i.MIN,Kt[_f]=i.MAX;const It={[vf]:i.ZERO,[xf]:i.ONE,[yf]:i.SRC_COLOR,[yh]:i.SRC_ALPHA,[Tf]:i.SRC_ALPHA_SATURATE,[Ef]:i.DST_COLOR,[Mf]:i.DST_ALPHA,[Sf]:i.ONE_MINUS_SRC_COLOR,[Sh]:i.ONE_MINUS_SRC_ALPHA,[wf]:i.ONE_MINUS_DST_COLOR,[bf]:i.ONE_MINUS_DST_ALPHA,[Af]:i.CONSTANT_COLOR,[Rf]:i.ONE_MINUS_CONSTANT_COLOR,[Cf]:i.CONSTANT_ALPHA,[Lf]:i.ONE_MINUS_CONSTANT_ALPHA};function fe(C,Z,$,ht,rt,lt,Tt,Ht,st,Ct){if(C===zi){m===!0&&(kt(i.BLEND),m=!1);return}if(m===!1&&(mt(i.BLEND),m=!0),C!==ff){if(C!==p||Ct!==L){if((S!==Ni||R!==Ni)&&(i.blendEquation(i.FUNC_ADD),S=Ni,R=Ni),Ct)switch(C){case fs:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Fl:i.blendFunc(i.ONE,i.ONE);break;case zl:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Bl:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:qt("WebGLState: Invalid blending: ",C);break}else switch(C){case fs:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Fl:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case zl:qt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Bl:qt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:qt("WebGLState: Invalid blending: ",C);break}A=null,b=null,T=null,_=null,M.set(0,0,0),D=0,p=C,L=Ct}return}rt=rt||Z,lt=lt||$,Tt=Tt||ht,(Z!==S||rt!==R)&&(i.blendEquationSeparate(Kt[Z],Kt[rt]),S=Z,R=rt),($!==A||ht!==b||lt!==T||Tt!==_)&&(i.blendFuncSeparate(It[$],It[ht],It[lt],It[Tt]),A=$,b=ht,T=lt,_=Tt),(Ht.equals(M)===!1||st!==D)&&(i.blendColor(Ht.r,Ht.g,Ht.b,st),M.copy(Ht),D=st),p=C,L=!1}function ge(C,Z){C.side===Pn?kt(i.CULL_FACE):mt(i.CULL_FACE);let $=C.side===We;Z&&($=!$),Be($),C.blending===fs&&C.transparent===!1?fe(zi):fe(C.blending,C.blendEquation,C.blendSrc,C.blendDst,C.blendEquationAlpha,C.blendSrcAlpha,C.blendDstAlpha,C.blendColor,C.blendAlpha,C.premultipliedAlpha),a.setFunc(C.depthFunc),a.setTest(C.depthTest),a.setMask(C.depthWrite),r.setMask(C.colorWrite);const ht=C.stencilWrite;o.setTest(ht),ht&&(o.setMask(C.stencilWriteMask),o.setFunc(C.stencilFunc,C.stencilRef,C.stencilFuncMask),o.setOp(C.stencilFail,C.stencilZFail,C.stencilZPass)),be(C.polygonOffset,C.polygonOffsetFactor,C.polygonOffsetUnits),C.alphaToCoverage===!0?mt(i.SAMPLE_ALPHA_TO_COVERAGE):kt(i.SAMPLE_ALPHA_TO_COVERAGE)}function Be(C){U!==C&&(C?i.frontFace(i.CW):i.frontFace(i.CCW),U=C)}function le(C){C!==hf?(mt(i.CULL_FACE),C!==O&&(C===Ol?i.cullFace(i.BACK):C===df?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):kt(i.CULL_FACE),O=C}function un(C){C!==W&&(G&&i.lineWidth(C),W=C)}function be(C,Z,$){C?(mt(i.POLYGON_OFFSET_FILL),(P!==Z||V!==$)&&(P=Z,V=$,a.getReversed()&&(Z=-Z,$=-$),i.polygonOffset(Z,$))):kt(i.POLYGON_OFFSET_FILL)}function Ke(C){C?mt(i.SCISSOR_TEST):kt(i.SCISSOR_TEST)}function Ze(C){C===void 0&&(C=i.TEXTURE0+Y-1),Q!==C&&(i.activeTexture(C),Q=C)}function Je(C,Z,$){$===void 0&&(Q===null?$=i.TEXTURE0+Y-1:$=Q);let ht=et[$];ht===void 0&&(ht={type:void 0,texture:void 0},et[$]=ht),(ht.type!==C||ht.texture!==Z)&&(Q!==$&&(i.activeTexture($),Q=$),i.bindTexture(C,Z||Et[C]),ht.type=C,ht.texture=Z)}function N(){const C=et[Q];C!==void 0&&C.type!==void 0&&(i.bindTexture(C.type,null),C.type=void 0,C.texture=void 0)}function Qe(){try{i.compressedTexImage2D(...arguments)}catch(C){qt("WebGLState:",C)}}function re(){try{i.compressedTexImage3D(...arguments)}catch(C){qt("WebGLState:",C)}}function ae(){try{i.texSubImage2D(...arguments)}catch(C){qt("WebGLState:",C)}}function pt(){try{i.texSubImage3D(...arguments)}catch(C){qt("WebGLState:",C)}}function _e(){try{i.compressedTexSubImage2D(...arguments)}catch(C){qt("WebGLState:",C)}}function Dt(){try{i.compressedTexSubImage3D(...arguments)}catch(C){qt("WebGLState:",C)}}function Ot(){try{i.texStorage2D(...arguments)}catch(C){qt("WebGLState:",C)}}function E(){try{i.texStorage3D(...arguments)}catch(C){qt("WebGLState:",C)}}function v(){try{i.texImage2D(...arguments)}catch(C){qt("WebGLState:",C)}}function z(){try{i.texImage3D(...arguments)}catch(C){qt("WebGLState:",C)}}function it(C){return d[C]!==void 0?d[C]:i.getParameter(C)}function J(C,Z){d[C]!==Z&&(i.pixelStorei(C,Z),d[C]=Z)}function ot(C){j.equals(C)===!1&&(i.scissor(C.x,C.y,C.z,C.w),j.copy(C))}function ut(C){at.equals(C)===!1&&(i.viewport(C.x,C.y,C.z,C.w),at.copy(C))}function q(C,Z){let $=c.get(Z);$===void 0&&($=new WeakMap,c.set(Z,$));let ht=$.get(C);ht===void 0&&(ht=i.getUniformBlockIndex(Z,C.name),i.uniformBlockBinding(Z,ht,ht),$.set(C,ht))}function K(C,Z,$){const rt=c.get(Z).get(C);l[rt]!==$&&(i.bindBufferBase(i.UNIFORM_BUFFER,rt,$),l[rt]=$)}function ct(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},d={},Q=null,et={},u={},l={},f=new WeakMap,g=[],y=null,m=!1,p=null,S=null,A=null,b=null,R=null,T=null,_=null,M=new Pt(0,0,0),D=0,L=!1,U=null,O=null,W=null,P=null,V=null,j.set(0,0,i.canvas.width,i.canvas.height),at.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:mt,disable:kt,bindFramebuffer:oe,drawBuffers:Rt,useProgram:jt,setBlending:fe,setMaterial:ge,setFlipSided:Be,setCullFace:le,setLineWidth:un,setPolygonOffset:be,setScissorTest:Ke,activeTexture:Ze,bindTexture:Je,unbindTexture:N,compressedTexImage2D:Qe,compressedTexImage3D:re,texImage2D:v,texImage3D:z,pixelStorei:J,getParameter:it,updateUBOMapping:q,uniformBlockBinding:K,texStorage2D:Ot,texStorage3D:E,texSubImage2D:ae,texSubImage3D:pt,compressedTexSubImage2D:_e,compressedTexSubImage3D:Dt,scissor:ot,viewport:ut,reset:ct}}function Lv(i,t,e,n,s,r,a){const o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new At,h=new WeakMap,d=new Set;let u;const f=new WeakMap,g=new Set,y=new FinalizationRegistry(E=>g.delete(E));let m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function p(E,v){return m?new OffscreenCanvas(E,v):wr("canvas")}function S(E,v,z){let it=1;const J=Ot(E);if((J.width>z||J.height>z)&&(it=z/Math.max(J.width,J.height)),it<1)if(typeof HTMLImageElement<"u"&&E instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&E instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&E instanceof ImageBitmap||typeof VideoFrame<"u"&&E instanceof VideoFrame){const ot=Math.floor(it*J.width),ut=Math.floor(it*J.height);u===void 0&&(u=p(ot,ut));const q=v?p(ot,ut):u;return q.width=ot,q.height=ut,q.getContext("2d").drawImage(E,0,0,ot,ut),Ut("WebGLRenderer: Texture has been resized from ("+J.width+"x"+J.height+") to ("+ot+"x"+ut+")."),q}else return"data"in E&&Ut("WebGLRenderer: Image in DataTexture is too big ("+J.width+"x"+J.height+")."),E;return E}function A(E){return E.generateMipmaps}function b(E){i.generateMipmap(E)}function R(E){return E.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:E.isWebGL3DRenderTarget?i.TEXTURE_3D:E.isWebGLArrayRenderTarget||E.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function T(E,v,z,it,J,ot=!1){if(E!==null){if(i[E]!==void 0)return i[E];Ut("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+E+"'")}let ut;it&&(ut=t.get("EXT_texture_norm16"),ut||Ut("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let q=v;if(v===i.RED&&(z===i.FLOAT&&(q=i.R32F),z===i.HALF_FLOAT&&(q=i.R16F),z===i.UNSIGNED_BYTE&&(q=i.R8),z===i.UNSIGNED_SHORT&&ut&&(q=ut.R16_EXT),z===i.SHORT&&ut&&(q=ut.R16_SNORM_EXT)),v===i.RED_INTEGER&&(z===i.UNSIGNED_BYTE&&(q=i.R8UI),z===i.UNSIGNED_SHORT&&(q=i.R16UI),z===i.UNSIGNED_INT&&(q=i.R32UI),z===i.BYTE&&(q=i.R8I),z===i.SHORT&&(q=i.R16I),z===i.INT&&(q=i.R32I)),v===i.RG&&(z===i.FLOAT&&(q=i.RG32F),z===i.HALF_FLOAT&&(q=i.RG16F),z===i.UNSIGNED_BYTE&&(q=i.RG8),z===i.UNSIGNED_SHORT&&ut&&(q=ut.RG16_EXT),z===i.SHORT&&ut&&(q=ut.RG16_SNORM_EXT)),v===i.RG_INTEGER&&(z===i.UNSIGNED_BYTE&&(q=i.RG8UI),z===i.UNSIGNED_SHORT&&(q=i.RG16UI),z===i.UNSIGNED_INT&&(q=i.RG32UI),z===i.BYTE&&(q=i.RG8I),z===i.SHORT&&(q=i.RG16I),z===i.INT&&(q=i.RG32I)),v===i.RGB_INTEGER&&(z===i.UNSIGNED_BYTE&&(q=i.RGB8UI),z===i.UNSIGNED_SHORT&&(q=i.RGB16UI),z===i.UNSIGNED_INT&&(q=i.RGB32UI),z===i.BYTE&&(q=i.RGB8I),z===i.SHORT&&(q=i.RGB16I),z===i.INT&&(q=i.RGB32I)),v===i.RGBA_INTEGER&&(z===i.UNSIGNED_BYTE&&(q=i.RGBA8UI),z===i.UNSIGNED_SHORT&&(q=i.RGBA16UI),z===i.UNSIGNED_INT&&(q=i.RGBA32UI),z===i.BYTE&&(q=i.RGBA8I),z===i.SHORT&&(q=i.RGBA16I),z===i.INT&&(q=i.RGBA32I)),v===i.RGB&&(z===i.UNSIGNED_SHORT&&ut&&(q=ut.RGB16_EXT),z===i.SHORT&&ut&&(q=ut.RGB16_SNORM_EXT),z===i.UNSIGNED_INT_5_9_9_9_REV&&(q=i.RGB9_E5),z===i.UNSIGNED_INT_10F_11F_11F_REV&&(q=i.R11F_G11F_B10F)),v===i.RGBA){const K=ot?Er:$t.getTransfer(J);z===i.FLOAT&&(q=i.RGBA32F),z===i.HALF_FLOAT&&(q=i.RGBA16F),z===i.UNSIGNED_BYTE&&(q=K===ne?i.SRGB8_ALPHA8:i.RGBA8),z===i.UNSIGNED_SHORT&&ut&&(q=ut.RGBA16_EXT),z===i.SHORT&&ut&&(q=ut.RGBA16_SNORM_EXT),z===i.UNSIGNED_SHORT_4_4_4_4&&(q=i.RGBA4),z===i.UNSIGNED_SHORT_5_5_5_1&&(q=i.RGB5_A1)}return(q===i.R16F||q===i.R32F||q===i.RG16F||q===i.RG32F||q===i.RGBA16F||q===i.RGBA32F)&&t.get("EXT_color_buffer_float"),q}function _(E,v){let z;return E?v===null||v===Mn||v===Wi?z=i.DEPTH24_STENCIL8:v===cn?z=i.DEPTH32F_STENCIL8:v===ys&&(z=i.DEPTH24_STENCIL8,Ut("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):v===null||v===Mn||v===Wi?z=i.DEPTH_COMPONENT24:v===cn?z=i.DEPTH_COMPONENT32F:v===ys&&(z=i.DEPTH_COMPONENT16),z}function M(E,v){return A(E)===!0||E.isFramebufferTexture&&E.minFilter!==Le&&E.minFilter!==Ve?Math.log2(Math.max(v.width,v.height))+1:E.mipmaps.length>0?E.mipmaps.length:E.isCompressedTexture&&Array.isArray(E.image)?v.mipmaps.length:1}function D(E){const v=new WeakRef(E);n.get(E).__ref=v,g.add(v),y.register(E,v,v)}function L(E){const v=n.get(E).__ref;v!==void 0&&(g.delete(v),y.unregister(v))}function U(E){W(E.target)}function O(E){P(E.target)}function W(E){E.removeEventListener("dispose",U),L(E),Y(E),E.isVideoTexture&&h.delete(E),E.isHTMLTexture&&d.delete(E)}function P(E){E.removeEventListener("dispose",O),L(E),nt(E)}function V(){for(const E of g){const v=E.deref();v!==void 0&&(v.isRenderTarget===!0?P(v):W(v))}g.clear(),d.clear()}function Y(E){const v=n.get(E);if(v.__webglInit===void 0)return;const z=E.source,it=f.get(z);if(it){const J=it[v.__cacheKey];J.usedTimes--,J.usedTimes===0&&G(E),Object.keys(it).length===0&&f.delete(z)}n.remove(E)}function G(E){const v=n.get(E);i.deleteTexture(v.__webglTexture);const z=E.source,it=f.get(z);delete it[v.__cacheKey],a.memory.textures--}function nt(E){const v=n.get(E);v.__depthDisposeCallback&&v.__depthDisposeCallback();const z=E.depthTexture;if(z&&z.renderTarget===E&&W(z),E.isWebGLCubeRenderTarget)for(let J=0;J<6;J++){if(Array.isArray(v.__webglFramebuffer[J]))for(let ot=0;ot<v.__webglFramebuffer[J].length;ot++)i.deleteFramebuffer(v.__webglFramebuffer[J][ot]);else i.deleteFramebuffer(v.__webglFramebuffer[J]);v.__webglDepthbuffer&&i.deleteRenderbuffer(v.__webglDepthbuffer[J])}else{if(Array.isArray(v.__webglFramebuffer))for(let J=0;J<v.__webglFramebuffer.length;J++)i.deleteFramebuffer(v.__webglFramebuffer[J]);else i.deleteFramebuffer(v.__webglFramebuffer);if(v.__webglDepthbuffer&&i.deleteRenderbuffer(v.__webglDepthbuffer),v.__webglMultisampledFramebuffer&&i.deleteFramebuffer(v.__webglMultisampledFramebuffer),v.__webglColorRenderbuffer)for(let J=0;J<v.__webglColorRenderbuffer.length;J++)v.__webglColorRenderbuffer[J]&&i.deleteRenderbuffer(v.__webglColorRenderbuffer[J]);v.__webglDepthRenderbuffer&&i.deleteRenderbuffer(v.__webglDepthRenderbuffer)}const it=E.textures;for(let J=0,ot=it.length;J<ot;J++){const ut=n.get(it[J]);ut.__webglTexture&&(i.deleteTexture(ut.__webglTexture),a.memory.textures--),n.remove(it[J])}n.remove(E)}let X=0;function Q(){X=0}function et(){return X}function xt(E){X=E}function Nt(){const E=X;return E>=s.maxTextures&&Ut("WebGLTextures: Trying to use "+(E+1)+" texture units while this GPU supports only "+s.maxTextures),X+=1,E}function j(E){const v=[];return v.push(E.wrapS),v.push(E.wrapT),v.push(E.wrapR||0),v.push(E.magFilter),v.push(E.minFilter),v.push(E.anisotropy),v.push(E.internalFormat),v.push(E.format),v.push(E.type),v.push(E.generateMipmaps),v.push(E.mipmapsAutoUpdate),v.push(E.premultiplyAlpha),v.push(E.flipY),v.push(E.unpackAlignment),v.push(E.colorSpace),v.join()}function at(E,v){const z=n.get(E);if(E.isVideoTexture&&_e(E),E.isRenderTargetTexture===!1&&E.isExternalTexture!==!0&&E.version>0&&z.__version!==E.version){const it=E.image;if(it===null)Ut("WebGLRenderer: Texture marked for update but no image data found.");else if(it.complete===!1)Ut("WebGLRenderer: Texture marked for update but image is incomplete");else{ge(z,E,v);return}}else E.isExternalTexture&&(z.__webglTexture=E.sourceTexture?E.sourceTexture:null);e.bindTexture(i.TEXTURE_2D,z.__webglTexture,i.TEXTURE0+v)}function yt(E,v){const z=n.get(E);if(E.isRenderTargetTexture===!1&&E.version>0&&z.__version!==E.version){ge(z,E,v);return}else E.isExternalTexture&&(z.__webglTexture=E.sourceTexture?E.sourceTexture:null);e.bindTexture(i.TEXTURE_2D_ARRAY,z.__webglTexture,i.TEXTURE0+v)}function Et(E,v){const z=n.get(E);if(E.isRenderTargetTexture===!1&&E.version>0&&z.__version!==E.version){ge(z,E,v);return}e.bindTexture(i.TEXTURE_3D,z.__webglTexture,i.TEXTURE0+v)}function mt(E,v){const z=n.get(E);if(E.version>0&&z.__version!==E.version){Be(z,E,v);return}e.bindTexture(i.TEXTURE_CUBE_MAP,z.__webglTexture,i.TEXTURE0+v)}const kt={[za]:i.REPEAT,[Dn]:i.CLAMP_TO_EDGE,[Ba]:i.MIRRORED_REPEAT},oe={[Le]:i.NEAREST,[If]:i.NEAREST_MIPMAP_NEAREST,[Cs]:i.NEAREST_MIPMAP_LINEAR,[Ve]:i.LINEAR,[Jr]:i.LINEAR_MIPMAP_NEAREST,[qn]:i.LINEAR_MIPMAP_LINEAR},Rt={[Of]:i.NEVER,[Fh]:i.ALWAYS,[Ff]:i.LESS,[kh]:i.LEQUAL,[zf]:i.EQUAL,[Oh]:i.GEQUAL,[Bf]:i.GREATER,[Hf]:i.NOTEQUAL};function jt(E,v){if(v.type===cn&&t.has("OES_texture_float_linear")===!1&&(v.magFilter===Ve||v.magFilter===Jr||v.magFilter===Cs||v.magFilter===qn||v.minFilter===Ve||v.minFilter===Jr||v.minFilter===Cs||v.minFilter===qn)&&Ut("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(E,i.TEXTURE_WRAP_S,kt[v.wrapS]),i.texParameteri(E,i.TEXTURE_WRAP_T,kt[v.wrapT]),(E===i.TEXTURE_3D||E===i.TEXTURE_2D_ARRAY)&&i.texParameteri(E,i.TEXTURE_WRAP_R,kt[v.wrapR]),i.texParameteri(E,i.TEXTURE_MAG_FILTER,oe[v.magFilter]),i.texParameteri(E,i.TEXTURE_MIN_FILTER,oe[v.minFilter]),v.compareFunction&&(i.texParameteri(E,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(E,i.TEXTURE_COMPARE_FUNC,Rt[v.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(v.magFilter===Le||v.minFilter!==Cs&&v.minFilter!==qn||v.type===cn&&t.has("OES_texture_float_linear")===!1)return;if(v.anisotropy>1||n.get(v).__currentAnisotropy){const z=t.get("EXT_texture_filter_anisotropic");i.texParameterf(E,z.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(v.anisotropy,s.getMaxAnisotropy())),n.get(v).__currentAnisotropy=v.anisotropy}}}function Kt(E,v){let z=!1;E.__webglInit===void 0&&(E.__webglInit=!0,v.addEventListener("dispose",U),D(v));const it=v.source;let J=f.get(it);J===void 0&&(J={},f.set(it,J));const ot=j(v);if(ot!==E.__cacheKey){J[ot]===void 0&&(J[ot]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,z=!0),J[ot].usedTimes++;const ut=J[E.__cacheKey];ut!==void 0&&(J[E.__cacheKey].usedTimes--,ut.usedTimes===0&&G(v)),E.__cacheKey=ot,E.__webglTexture=J[ot].texture}return z}function It(E,v,z){return Math.floor(Math.floor(E/z)/v)}function fe(E,v,z,it){const ot=E.updateRanges;if(ot.length===0)e.texSubImage2D(i.TEXTURE_2D,0,0,0,v.width,v.height,z,it,v.data);else{ot.sort((C,Z)=>C.start-Z.start);let ut=0;for(let C=1;C<ot.length;C++){const Z=ot[ut],$=ot[C],ht=Z.start+Z.count,rt=It($.start,v.width,4),lt=It(Z.start,v.width,4);$.start<=ht+1&&rt===lt&&It($.start+$.count-1,v.width,4)===rt?Z.count=Math.max(Z.count,$.start+$.count-Z.start):(++ut,ot[ut]=$)}ot.length=ut+1;const q=e.getParameter(i.UNPACK_ROW_LENGTH),K=e.getParameter(i.UNPACK_SKIP_PIXELS),ct=e.getParameter(i.UNPACK_SKIP_ROWS);e.pixelStorei(i.UNPACK_ROW_LENGTH,v.width);for(let C=0,Z=ot.length;C<Z;C++){const $=ot[C],ht=Math.floor($.start/4),rt=Math.ceil($.count/4),lt=ht%v.width,Tt=Math.floor(ht/v.width),Ht=rt,st=1;e.pixelStorei(i.UNPACK_SKIP_PIXELS,lt),e.pixelStorei(i.UNPACK_SKIP_ROWS,Tt),e.texSubImage2D(i.TEXTURE_2D,0,lt,Tt,Ht,st,z,it,v.data)}E.clearUpdateRanges(),e.pixelStorei(i.UNPACK_ROW_LENGTH,q),e.pixelStorei(i.UNPACK_SKIP_PIXELS,K),e.pixelStorei(i.UNPACK_SKIP_ROWS,ct)}}function ge(E,v,z){let it=i.TEXTURE_2D;(v.isDataArrayTexture||v.isCompressedArrayTexture)&&(it=i.TEXTURE_2D_ARRAY),v.isData3DTexture&&(it=i.TEXTURE_3D);const J=Kt(E,v),ot=v.source;e.bindTexture(it,E.__webglTexture,i.TEXTURE0+z);const ut=n.get(ot);if(ot.version!==ut.__version||J===!0){if(e.activeTexture(i.TEXTURE0+z),(typeof ImageBitmap<"u"&&v.image instanceof ImageBitmap)===!1){const st=$t.getPrimaries($t.workingColorSpace),Ct=v.colorSpace===Yn?null:$t.getPrimaries(v.colorSpace),Bt=v.colorSpace===Yn||st===Ct?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,v.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,v.premultiplyAlpha),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Bt)}e.pixelStorei(i.UNPACK_ALIGNMENT,v.unpackAlignment);let K=S(v.image,!1,s.maxTextureSize);K=Dt(v,K);const ct=r.convert(v.format,v.colorSpace),C=r.convert(v.type);let Z=T(v.internalFormat,ct,C,v.normalized,v.colorSpace,v.isVideoTexture);jt(it,v);let $;const ht=v.mipmaps,rt=v.isVideoTexture!==!0,lt=ut.__version===void 0||J===!0,Tt=ot.dataReady,Ht=M(v,K);if(v.isDepthTexture)Z=_(v.format===jn,v.type),lt&&(rt?e.texStorage2D(i.TEXTURE_2D,1,Z,K.width,K.height):e.texImage2D(i.TEXTURE_2D,0,Z,K.width,K.height,0,ct,C,null));else if(v.isDataTexture)if(ht.length>0){rt&&lt&&e.texStorage2D(i.TEXTURE_2D,Ht,Z,ht[0].width,ht[0].height);for(let st=0,Ct=ht.length;st<Ct;st++)$=ht[st],rt?Tt&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,$.width,$.height,ct,C,$.data):e.texImage2D(i.TEXTURE_2D,st,Z,$.width,$.height,0,ct,C,$.data);v.generateMipmaps=!1}else rt?(lt&&e.texStorage2D(i.TEXTURE_2D,Ht,Z,K.width,K.height),Tt&&fe(v,K,ct,C)):e.texImage2D(i.TEXTURE_2D,0,Z,K.width,K.height,0,ct,C,K.data);else if(v.isCompressedTexture)if(v.isCompressedArrayTexture){rt&&lt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Ht,Z,ht[0].width,ht[0].height,K.depth);for(let st=0,Ct=ht.length;st<Ct;st++)if($=ht[st],v.format!==xn)if(ct!==null)if(rt){if(Tt)if(v.layerUpdates.size>0){const Bt=bc($.width,$.height,v.format,v.type);for(const gt of v.layerUpdates){const ee=$.data.subarray(gt*Bt/$.data.BYTES_PER_ELEMENT,(gt+1)*Bt/$.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,gt,$.width,$.height,1,ct,ee)}}else e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,0,$.width,$.height,K.depth,ct,$.data)}else e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,st,Z,$.width,$.height,K.depth,0,$.data,0,0);else Ut("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else rt?Tt&&e.texSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,0,$.width,$.height,K.depth,ct,C,$.data):e.texImage3D(i.TEXTURE_2D_ARRAY,st,Z,$.width,$.height,K.depth,0,ct,C,$.data);v.layerUpdates.size>0&&v.clearLayerUpdates()}else{rt&&lt&&e.texStorage2D(i.TEXTURE_2D,Ht,Z,ht[0].width,ht[0].height);for(let st=0,Ct=ht.length;st<Ct;st++)$=ht[st],v.format!==xn?ct!==null?rt?Tt&&e.compressedTexSubImage2D(i.TEXTURE_2D,st,0,0,$.width,$.height,ct,$.data):e.compressedTexImage2D(i.TEXTURE_2D,st,Z,$.width,$.height,0,$.data):Ut("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):rt?Tt&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,$.width,$.height,ct,C,$.data):e.texImage2D(i.TEXTURE_2D,st,Z,$.width,$.height,0,ct,C,$.data)}else if(v.isDataArrayTexture)if(rt){if(lt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Ht,Z,K.width,K.height,K.depth),Tt)if(v.layerUpdates.size>0){const st=bc(K.width,K.height,v.format,v.type);for(const Ct of v.layerUpdates){const Bt=K.data.subarray(Ct*st/K.data.BYTES_PER_ELEMENT,(Ct+1)*st/K.data.BYTES_PER_ELEMENT);e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,Ct,K.width,K.height,1,ct,C,Bt)}v.clearLayerUpdates()}else e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,K.width,K.height,K.depth,ct,C,K.data)}else e.texImage3D(i.TEXTURE_2D_ARRAY,0,Z,K.width,K.height,K.depth,0,ct,C,K.data);else if(v.isData3DTexture)rt?(lt&&e.texStorage3D(i.TEXTURE_3D,Ht,Z,K.width,K.height,K.depth),Tt&&e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,K.width,K.height,K.depth,ct,C,K.data)):e.texImage3D(i.TEXTURE_3D,0,Z,K.width,K.height,K.depth,0,ct,C,K.data);else if(v.isFramebufferTexture){if(lt)if(rt)e.texStorage2D(i.TEXTURE_2D,Ht,Z,K.width,K.height);else{let st=K.width,Ct=K.height;for(let Bt=0;Bt<Ht;Bt++)e.texImage2D(i.TEXTURE_2D,Bt,Z,st,Ct,0,ct,C,null),st>>=1,Ct>>=1}}else if(v.isHTMLTexture){if("texElementImage2D"in i){const st=i.canvas;if(st.hasAttribute("layoutsubtree")||st.setAttribute("layoutsubtree","true"),K.parentNode!==st){st.appendChild(K),d.add(v),st.onpaint=Ct=>{const Bt=Ct.changedElements;for(const gt of d)Bt.includes(gt.image)&&(gt.needsUpdate=!0)},st.requestPaint();return}if(i.texElementImage2D.length===3)i.texElementImage2D(i.TEXTURE_2D,i.RGBA8,K);else{const Bt=i.RGBA,gt=i.RGBA,ee=i.UNSIGNED_BYTE;i.texElementImage2D(i.TEXTURE_2D,0,Bt,gt,ee,K)}i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(ht.length>0){if(rt&&lt){const st=Ot(ht[0]);e.texStorage2D(i.TEXTURE_2D,Ht,Z,st.width,st.height)}for(let st=0,Ct=ht.length;st<Ct;st++)$=ht[st],rt?Tt&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,ct,C,$):e.texImage2D(i.TEXTURE_2D,st,Z,ct,C,$);v.generateMipmaps=!1}else if(rt){if(lt){const st=Ot(K);e.texStorage2D(i.TEXTURE_2D,Ht,Z,st.width,st.height)}Tt&&e.texSubImage2D(i.TEXTURE_2D,0,0,0,ct,C,K)}else e.texImage2D(i.TEXTURE_2D,0,Z,ct,C,K);A(v)&&v.mipmapsAutoUpdate===!0&&b(it),ut.__version=ot.version,v.onUpdate&&v.onUpdate(v)}E.__version=v.version}function Be(E,v,z){if(v.image.length!==6)return;const it=Kt(E,v),J=v.source;e.bindTexture(i.TEXTURE_CUBE_MAP,E.__webglTexture,i.TEXTURE0+z);const ot=n.get(J);if(J.version!==ot.__version||it===!0){e.activeTexture(i.TEXTURE0+z);const ut=$t.getPrimaries($t.workingColorSpace),q=v.colorSpace===Yn?null:$t.getPrimaries(v.colorSpace),K=v.colorSpace===Yn||ut===q?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,v.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,v.premultiplyAlpha),e.pixelStorei(i.UNPACK_ALIGNMENT,v.unpackAlignment),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,K);const ct=v.isCompressedTexture||v.image[0].isCompressedTexture,C=v.image[0]&&v.image[0].isDataTexture,Z=[];for(let gt=0;gt<6;gt++)!ct&&!C?Z[gt]=S(v.image[gt],!0,s.maxCubemapSize):Z[gt]=C?v.image[gt].image:v.image[gt],Z[gt]=Dt(v,Z[gt]);const $=Z[0],ht=r.convert(v.format,v.colorSpace),rt=r.convert(v.type);let lt=T(v.internalFormat,ht,rt,v.normalized,v.colorSpace);const Tt=v.isVideoTexture!==!0,Ht=ot.__version===void 0||it===!0,st=J.dataReady;let Ct=M(v,$);jt(i.TEXTURE_CUBE_MAP,v);let Bt;if(v.isDepthTexture){if(lt=_(v.format===jn,v.type),Ht)if(Tt)e.texStorage2D(i.TEXTURE_CUBE_MAP,1,lt,$.width,$.height);else for(let gt=0;gt<6;gt++)e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,0,lt,$.width,$.height,0,ht,rt,null)}else if(ct){Tt&&Ht&&e.texStorage2D(i.TEXTURE_CUBE_MAP,Ct,lt,$.width,$.height);for(let gt=0;gt<6;gt++){Bt=Z[gt].mipmaps;for(let ee=0;ee<Bt.length;ee++){const Ee=Bt[ee];v.format!==xn?ht!==null?Tt?st&&e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee,0,0,Ee.width,Ee.height,ht,Ee.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee,lt,Ee.width,Ee.height,0,Ee.data):Ut("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Tt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee,0,0,Ee.width,Ee.height,ht,rt,Ee.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee,lt,Ee.width,Ee.height,0,ht,rt,Ee.data)}}}else{if(Bt=v.mipmaps,Tt&&Ht){Bt.length>0&&Ct++;const gt=Ot(Z[0]);e.texStorage2D(i.TEXTURE_CUBE_MAP,Ct,lt,gt.width,gt.height)}for(let gt=0;gt<6;gt++)if(C){Tt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,0,0,0,Z[gt].width,Z[gt].height,ht,rt,Z[gt].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,0,lt,Z[gt].width,Z[gt].height,0,ht,rt,Z[gt].data);for(let ee=0;ee<Bt.length;ee++){const zn=Bt[ee].image[gt].image;Tt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee+1,0,0,zn.width,zn.height,ht,rt,zn.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee+1,lt,zn.width,zn.height,0,ht,rt,zn.data)}}else{Tt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,0,0,0,ht,rt,Z[gt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,0,lt,ht,rt,Z[gt]);for(let ee=0;ee<Bt.length;ee++){const Ee=Bt[ee];Tt?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee+1,0,0,ht,rt,Ee.image[gt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+gt,ee+1,lt,ht,rt,Ee.image[gt])}}}A(v)&&v.mipmapsAutoUpdate===!0&&b(i.TEXTURE_CUBE_MAP),ot.__version=J.version,v.onUpdate&&v.onUpdate(v)}E.__version=v.version}function le(E,v,z,it,J,ot){const ut=r.convert(z.format,z.colorSpace),q=r.convert(z.type),K=T(z.internalFormat,ut,q,z.normalized,z.colorSpace),ct=n.get(v),C=n.get(z);if(C.__renderTarget=v,!ct.__hasExternalTextures){const Z=Math.max(1,v.width>>ot),$=Math.max(1,v.height>>ot);J===i.TEXTURE_3D||J===i.TEXTURE_2D_ARRAY?e.texImage3D(J,ot,K,Z,$,v.depth,0,ut,q,null):e.texImage2D(J,ot,K,Z,$,0,ut,q,null)}e.bindFramebuffer(i.FRAMEBUFFER,E),pt(v)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,it,J,C.__webglTexture,0,ae(v)):(J===i.TEXTURE_2D||J>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&J<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,it,J,C.__webglTexture,ot),e.bindFramebuffer(i.FRAMEBUFFER,null)}function un(E,v,z){if(i.bindRenderbuffer(i.RENDERBUFFER,E),v.depthBuffer){const it=v.depthTexture,J=it&&it.isDepthTexture?it.type:null,ot=_(v.stencilBuffer,J),ut=v.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;pt(v)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,ae(v),ot,v.width,v.height):z?i.renderbufferStorageMultisample(i.RENDERBUFFER,ae(v),ot,v.width,v.height):i.renderbufferStorage(i.RENDERBUFFER,ot,v.width,v.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,ut,i.RENDERBUFFER,E)}else{const it=v.textures;for(let J=0;J<it.length;J++){const ot=it[J],ut=r.convert(ot.format,ot.colorSpace),q=r.convert(ot.type),K=T(ot.internalFormat,ut,q,ot.normalized,ot.colorSpace);pt(v)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,ae(v),K,v.width,v.height):z?i.renderbufferStorageMultisample(i.RENDERBUFFER,ae(v),K,v.width,v.height):i.renderbufferStorage(i.RENDERBUFFER,K,v.width,v.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function be(E,v,z){const it=v.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(i.FRAMEBUFFER,E),!(v.depthTexture&&v.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");const J=n.get(v.depthTexture);J.__renderTarget=v;const ot=it?v.depthTexture.image[0]:v.depthTexture.image;(!J.__webglTexture||ot.width!==v.width||ot.height!==v.height)&&(ot.width=v.width,ot.height=v.height,v.depthTexture.needsUpdate=!0),it?mt(v.depthTexture,0):at(v.depthTexture,0);const ut=J.__webglTexture,q=ae(v),K=it?i.TEXTURE_CUBE_MAP_POSITIVE_X+z:i.TEXTURE_2D,ct=v.depthTexture.format===jn?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(v.depthTexture.format===Kn)pt(v)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ct,K,ut,0,q):i.framebufferTexture2D(i.FRAMEBUFFER,ct,K,ut,0);else if(v.depthTexture.format===jn)pt(v)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ct,K,ut,0,q):i.framebufferTexture2D(i.FRAMEBUFFER,ct,K,ut,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Ke(E){const v=n.get(E),z=E.isWebGLCubeRenderTarget===!0;if(v.__boundDepthTexture!==E.depthTexture){const it=E.depthTexture;if(v.__depthDisposeCallback&&v.__depthDisposeCallback(),it){const J=()=>{delete v.__boundDepthTexture,delete v.__depthDisposeCallback,it.removeEventListener("dispose",J)};it.addEventListener("dispose",J),v.__depthDisposeCallback=J}v.__boundDepthTexture=it}if(E.depthTexture&&!v.__autoAllocateDepthBuffer)if(z)for(let it=0;it<6;it++)be(v.__webglFramebuffer[it],E,it);else E.texture.mipmaps.length>0?be(v.__webglFramebuffer[0],E,0):be(v.__webglFramebuffer,E,0);else if(z){v.__webglDepthbuffer=[];for(let it=0;it<6;it++)if(e.bindFramebuffer(i.FRAMEBUFFER,v.__webglFramebuffer[it]),v.__webglDepthbuffer[it]===void 0)v.__webglDepthbuffer[it]=i.createRenderbuffer(),un(v.__webglDepthbuffer[it],E,!1);else{const J=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ot=v.__webglDepthbuffer[it];i.bindRenderbuffer(i.RENDERBUFFER,ot),i.framebufferRenderbuffer(i.FRAMEBUFFER,J,i.RENDERBUFFER,ot)}}else if(E.texture.mipmaps.length>0?e.bindFramebuffer(i.FRAMEBUFFER,v.__webglFramebuffer[0]):e.bindFramebuffer(i.FRAMEBUFFER,v.__webglFramebuffer),v.__webglDepthbuffer===void 0)v.__webglDepthbuffer=i.createRenderbuffer(),un(v.__webglDepthbuffer,E,!1);else{const J=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ot=v.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,ot),i.framebufferRenderbuffer(i.FRAMEBUFFER,J,i.RENDERBUFFER,ot)}e.bindFramebuffer(i.FRAMEBUFFER,null)}function Ze(E,v,z){const it=n.get(E);v!==void 0&&le(it.__webglFramebuffer,E,E.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),z!==void 0&&Ke(E)}function Je(E){const v=E.texture,z=n.get(E),it=n.get(v);E.addEventListener("dispose",O),D(E);const J=E.textures,ot=E.isWebGLCubeRenderTarget===!0,ut=J.length>1;if(ut||(it.__webglTexture===void 0&&(it.__webglTexture=i.createTexture()),it.__version=v.version,a.memory.textures++),ot){z.__webglFramebuffer=[];for(let q=0;q<6;q++)if(v.mipmaps.length>0){z.__webglFramebuffer[q]=[];for(let K=0;K<v.mipmaps.length;K++)z.__webglFramebuffer[q][K]=i.createFramebuffer()}else z.__webglFramebuffer[q]=i.createFramebuffer()}else{if(v.mipmaps.length>0){z.__webglFramebuffer=[];for(let q=0;q<v.mipmaps.length;q++)z.__webglFramebuffer[q]=i.createFramebuffer()}else z.__webglFramebuffer=i.createFramebuffer();if(ut)for(let q=0,K=J.length;q<K;q++){const ct=n.get(J[q]);ct.__webglTexture===void 0&&(ct.__webglTexture=i.createTexture(),a.memory.textures++)}if(E.samples>0&&pt(E)===!1){z.__webglMultisampledFramebuffer=i.createFramebuffer(),z.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,z.__webglMultisampledFramebuffer);for(let q=0;q<J.length;q++){const K=J[q];z.__webglColorRenderbuffer[q]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,z.__webglColorRenderbuffer[q]);const ct=r.convert(K.format,K.colorSpace),C=r.convert(K.type),Z=T(K.internalFormat,ct,C,K.normalized,K.colorSpace,E.isXRRenderTarget===!0),$=ae(E);i.renderbufferStorageMultisample(i.RENDERBUFFER,$,Z,E.width,E.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+q,i.RENDERBUFFER,z.__webglColorRenderbuffer[q])}i.bindRenderbuffer(i.RENDERBUFFER,null),E.depthBuffer&&(z.__webglDepthRenderbuffer=i.createRenderbuffer(),un(z.__webglDepthRenderbuffer,E,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(ot){e.bindTexture(i.TEXTURE_CUBE_MAP,it.__webglTexture),jt(i.TEXTURE_CUBE_MAP,v);for(let q=0;q<6;q++)if(v.mipmaps.length>0)for(let K=0;K<v.mipmaps.length;K++)le(z.__webglFramebuffer[q][K],E,v,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+q,K);else le(z.__webglFramebuffer[q],E,v,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+q,0);A(v)?b(i.TEXTURE_CUBE_MAP):v.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,v.mipmaps.length-1),e.unbindTexture()}else if(ut){for(let q=0,K=J.length;q<K;q++){const ct=J[q],C=n.get(ct);let Z=i.TEXTURE_2D;(E.isWebGL3DRenderTarget||E.isWebGLArrayRenderTarget)&&(Z=E.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(Z,C.__webglTexture),jt(Z,ct),le(z.__webglFramebuffer,E,ct,i.COLOR_ATTACHMENT0+q,Z,0),A(ct)&&b(Z)}e.unbindTexture()}else{let q=i.TEXTURE_2D;if((E.isWebGL3DRenderTarget||E.isWebGLArrayRenderTarget)&&(q=E.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(q,it.__webglTexture),jt(q,v),v.mipmaps.length>0)for(let K=0;K<v.mipmaps.length;K++)le(z.__webglFramebuffer[K],E,v,i.COLOR_ATTACHMENT0,q,K);else le(z.__webglFramebuffer,E,v,i.COLOR_ATTACHMENT0,q,0);A(v)?b(q):v.mipmaps.length>0&&i.texParameteri(q,i.TEXTURE_MAX_LEVEL,v.mipmaps.length-1),e.unbindTexture()}E.depthBuffer&&Ke(E)}function N(E){const v=E.textures;for(let z=0,it=v.length;z<it;z++){const J=v[z];if(A(J)&&J.mipmapsAutoUpdate===!0){const ot=R(E),ut=n.get(J).__webglTexture;e.bindTexture(ot,ut),b(ot),e.unbindTexture()}}}const Qe=[];function re(E){if(E.samples>0){if(pt(E)===!1){const v=E.textures,z=E.width,it=E.height;let J=i.COLOR_BUFFER_BIT;const ot=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ut=n.get(E),q=v.length>1;if(q)for(let ct=0;ct<v.length;ct++)e.bindFramebuffer(i.FRAMEBUFFER,ut.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ct,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,ut.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ct,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,ut.__webglMultisampledFramebuffer),E.texture.mipmaps.length>0?e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ut.__webglFramebuffer[0]):e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ut.__webglFramebuffer);for(let ct=0;ct<v.length;ct++){if(E.resolveDepthBuffer&&(E.depthBuffer&&(J|=i.DEPTH_BUFFER_BIT),E.stencilBuffer&&E.resolveStencilBuffer&&(J|=i.STENCIL_BUFFER_BIT)),q){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,ut.__webglColorRenderbuffer[ct]);const C=n.get(v[ct]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,C,0)}i.blitFramebuffer(0,0,z,it,0,0,z,it,J,i.NEAREST),l===!0&&(Qe.length=0,Qe.push(i.COLOR_ATTACHMENT0+ct),E.depthBuffer&&E.storeMultisampledDepthBuffer===!1&&Qe.push(ot),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,Qe))}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),q)for(let ct=0;ct<v.length;ct++){e.bindFramebuffer(i.FRAMEBUFFER,ut.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ct,i.RENDERBUFFER,ut.__webglColorRenderbuffer[ct]);const C=n.get(v[ct]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,ut.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ct,i.TEXTURE_2D,C,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ut.__webglMultisampledFramebuffer)}else if(E.depthBuffer&&E.storeMultisampledDepthBuffer===!1&&l){const v=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[v])}}}function ae(E){return Math.min(s.maxSamples,E.samples)}function pt(E){const v=n.get(E);return E.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&v.__useRenderToTexture!==!1}function _e(E){const v=a.render.frame;h.get(E)!==v&&(h.set(E,v),E.update())}function Dt(E,v){const z=E.colorSpace,it=E.format,J=E.type;return E.isCompressedTexture===!0||E.isVideoTexture===!0||z!==br&&z!==Yn&&($t.getTransfer(z)===ne?(it!==xn||J!==Ye)&&Ut("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):qt("WebGLTextures: Unsupported texture color space:",z)),v}function Ot(E){return typeof HTMLImageElement<"u"&&E instanceof HTMLImageElement?(c.width=E.naturalWidth||E.width,c.height=E.naturalHeight||E.height):typeof VideoFrame<"u"&&E instanceof VideoFrame?(c.width=E.displayWidth,c.height=E.displayHeight):(c.width=E.width,c.height=E.height),c}this.allocateTextureUnit=Nt,this.resetTextureUnits=Q,this.getTextureUnits=et,this.setTextureUnits=xt,this.setTexture2D=at,this.setTexture2DArray=yt,this.setTexture3D=Et,this.setTextureCube=mt,this.rebindTextures=Ze,this.setupRenderTarget=Je,this.updateRenderTargetMipmap=N,this.updateMultisampleRenderTarget=re,this.setupDepthRenderbuffer=Ke,this.setupFrameBufferTexture=le,this.useMultisampledRTT=pt,this.dispose=V}function Pv(i,t){function e(n,s=Yn){let r;const a=$t.getTransfer(s);if(n===Ye)return i.UNSIGNED_BYTE;if(n===zo)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Bo)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Dh)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Ih)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===Lh)return i.BYTE;if(n===Ph)return i.SHORT;if(n===ys)return i.UNSIGNED_SHORT;if(n===Fo)return i.INT;if(n===Mn)return i.UNSIGNED_INT;if(n===cn)return i.FLOAT;if(n===bn)return i.HALF_FLOAT;if(n===Uh)return i.ALPHA;if(n===Nh)return i.RGB;if(n===xn)return i.RGBA;if(n===Kn)return i.DEPTH_COMPONENT;if(n===jn)return i.DEPTH_STENCIL;if(n===Ho)return i.RED;if(n===Go)return i.RED_INTEGER;if(n===ui)return i.RG;if(n===Vo)return i.RG_INTEGER;if(n===Wo)return i.RGBA_INTEGER;if(n===fr||n===pr||n===mr||n===gr)if(a===ne)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===fr)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===pr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===mr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===gr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===fr)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===pr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===mr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===gr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===Ha||n===Ga||n===Va||n===Wa)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===Ha)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===Ga)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Va)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Wa)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Xa||n===$a||n===Ya||n===qa||n===ja||n===Sr||n===Ka)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Xa||n===$a)return a===ne?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Ya)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===qa)return r.COMPRESSED_R11_EAC;if(n===ja)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Sr)return r.COMPRESSED_RG11_EAC;if(n===Ka)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===Za||n===Ja||n===Qa||n===to||n===eo||n===no||n===io||n===so||n===ro||n===ao||n===oo||n===lo||n===co||n===ho)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Za)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Ja)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===Qa)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===to)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===eo)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===no)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===io)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===so)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===ro)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===ao)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===oo)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===lo)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===co)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===ho)return a===ne?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===uo||n===fo||n===po)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(n===uo)return a===ne?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===fo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===po)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===mo||n===go||n===Mr||n===_o)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(n===mo)return r.COMPRESSED_RED_RGTC1_EXT;if(n===go)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Mr)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===_o)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Wi?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:e}}const Dv=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Iv=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class Uv{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){const n=new Kh(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){const e=t.cameras[0].viewport,n=new fi({vertexShader:Dv,fragmentShader:Iv,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new En(new kr(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class Nv extends Qn{constructor(t,e){super();const n=this;let s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,d=null,u=null,f=null,g=null;const y=typeof XRWebGLBinding<"u",m=new Uv,p={},S=e.getContextAttributes();let A=null,b=null;const R=[],T=[],_=new At;let M=null,D=null;const L=new on;L.viewport=new he;const U=new on;U.viewport=new he;const O=[L,U],W=new $p;let P=null,V=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(j){let at=R[j];return at===void 0&&(at=new ra,R[j]=at),at.getTargetRaySpace()},this.getControllerGrip=function(j){let at=R[j];return at===void 0&&(at=new ra,R[j]=at),at.getGripSpace()},this.getHand=function(j){let at=R[j];return at===void 0&&(at=new ra,R[j]=at),at.getHandSpace()};function Y(j){const at=T.indexOf(j.inputSource);if(at===-1)return;const yt=R[at];yt!==void 0&&(yt.update(j.inputSource,j.frame,c||a),yt.dispatchEvent({type:j.type,data:j.inputSource}))}function G(){s.removeEventListener("select",Y),s.removeEventListener("selectstart",Y),s.removeEventListener("selectend",Y),s.removeEventListener("squeeze",Y),s.removeEventListener("squeezestart",Y),s.removeEventListener("squeezeend",Y),s.removeEventListener("end",G),s.removeEventListener("inputsourceschange",nt);for(let j=0;j<R.length;j++){const at=T[j];at!==null&&(T[j]=null,R[j].disconnect(at))}P=null,V=null,m.reset();for(const j in p)delete p[j];if(t.setRenderTarget(A),f=null,u=null,d=null,s=null,b=null,Nt.stop(),n.isPresenting=!1,t.setPixelRatio(M),t.setSize(_.width,_.height,!1),D!==null){const j=D.camera;j.fov=D.fov,j.zoom=D.zoom,j.updateProjectionMatrix(),D=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(j){r=j,n.isPresenting===!0&&Ut("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(j){o=j,n.isPresenting===!0&&Ut("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(j){c=j},this.getBaseLayer=function(){return u!==null?u:f},this.getBinding=function(){return d===null&&y&&(d=new XRWebGLBinding(s,e)),d},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(j){if(s=j,s!==null){if(A=t.getRenderTarget(),s.addEventListener("select",Y),s.addEventListener("selectstart",Y),s.addEventListener("selectend",Y),s.addEventListener("squeeze",Y),s.addEventListener("squeezestart",Y),s.addEventListener("squeezeend",Y),s.addEventListener("end",G),s.addEventListener("inputsourceschange",nt),S.xrCompatible!==!0&&await e.makeXRCompatible(),M=t.getPixelRatio(),t.getSize(_),y&&"createProjectionLayer"in XRWebGLBinding.prototype){let yt=null,Et=null,mt=null;S.depth&&(mt=S.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,yt=S.stencil?jn:Kn,Et=S.stencil?Wi:Mn);const kt={colorFormat:e.RGBA8,depthFormat:mt,scaleFactor:r};d=this.getBinding(),u=d.createProjectionLayer(kt),s.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),b=new Sn(u.textureWidth,u.textureHeight,{format:xn,type:Ye,depthTexture:new Xi(u.textureWidth,u.textureHeight,Et,void 0,void 0,void 0,void 0,void 0,void 0,yt),stencilBuffer:S.stencil,colorSpace:t.outputColorSpace,samples:S.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{const yt={antialias:S.antialias,alpha:!0,depth:S.depth,stencil:S.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,e,yt),s.updateRenderState({baseLayer:f}),t.setPixelRatio(1),t.setSize(f.framebufferWidth,f.framebufferHeight,!1),b=new Sn(f.framebufferWidth,f.framebufferHeight,{format:xn,type:Ye,colorSpace:t.outputColorSpace,stencilBuffer:S.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),Nt.setContext(s),Nt.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function nt(j){for(let at=0;at<j.removed.length;at++){const yt=j.removed[at],Et=T.indexOf(yt);Et>=0&&(T[Et]=null,R[Et].disconnect(yt))}for(let at=0;at<j.added.length;at++){const yt=j.added[at];let Et=T.indexOf(yt);if(Et===-1){for(let kt=0;kt<R.length;kt++)if(kt>=T.length){T.push(yt),Et=kt;break}else if(T[kt]===null){T[kt]=yt,Et=kt;break}if(Et===-1)break}const mt=R[Et];mt&&mt.connect(yt)}}function X(j,at){at===null?j.matrixWorld.copy(j.matrix):j.matrixWorld.multiplyMatrices(at.matrixWorld,j.matrix),j.matrixWorldInverse.copy(j.matrixWorld).invert()}this.updateCamera=function(j){if(s===null)return;let at=j.near,yt=j.far;m.texture!==null&&(m.depthNear>0&&(at=m.depthNear),m.depthFar>0&&(yt=m.depthFar)),W.near=U.near=L.near=at,W.far=U.far=L.far=yt,(P!==W.near||V!==W.far)&&(s.updateRenderState({depthNear:W.near,depthFar:W.far}),P=W.near,V=W.far),W.layers.mask=j.layers.mask|6,L.layers.mask=W.layers.mask&-5,U.layers.mask=W.layers.mask&-3;const Et=j.parent,mt=W.cameras;X(W,Et);for(let kt=0;kt<mt.length;kt++)X(mt[kt],Et);W.projectionMatrix.copy(L.projectionMatrix),W.projectionMatrixInverse.copy(L.projectionMatrixInverse),D===null&&j.isPerspectiveCamera&&(D={camera:j,fov:j.fov,zoom:j.zoom}),Q(j,W,Et)};function Q(j,at,yt){yt===null?j.matrix.copy(at.matrixWorld):(j.matrix.copy(yt.matrixWorld),j.matrix.invert(),j.matrix.multiply(at.matrixWorld)),j.matrix.decompose(j.position,j.quaternion,j.scale),j.updateMatrixWorld(!0),j.projectionMatrix.copy(at.projectionMatrix),j.projectionMatrixInverse.copy(at.projectionMatrixInverse),j.isPerspectiveCamera&&(j.fov=Ms*2*Math.atan(1/j.projectionMatrix.elements[5]),j.zoom=1)}this.getCamera=function(){return W},this.getFoveation=function(){if(!(u===null&&f===null))return l},this.setFoveation=function(j){l=j,u!==null&&(u.fixedFoveation=j),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=j)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(W)},this.getCameraTexture=function(j){return p[j]};let et=null;function xt(j,at){if(h=at.getViewerPose(c||a),g=at,h!==null){const yt=h.views;f!==null&&(t.setRenderTargetFramebuffer(b,f.framebuffer),t.setRenderTarget(b));let Et=!1;yt.length!==W.cameras.length&&(W.cameras.length=0,Et=!0);for(let Rt=0;Rt<yt.length;Rt++){const jt=yt[Rt];let Kt=null;if(f!==null)Kt=f.getViewport(jt);else{const fe=d.getViewSubImage(u,jt);Kt=fe.viewport,Rt===0&&(t.setRenderTargetTextures(b,fe.colorTexture,fe.depthStencilTexture),t.setRenderTarget(b))}let It=O[Rt];It===void 0&&(It=new on,It.layers.enable(Rt),It.viewport=new he,O[Rt]=It),It.matrix.fromArray(jt.transform.matrix),It.matrix.decompose(It.position,It.quaternion,It.scale),It.projectionMatrix.fromArray(jt.projectionMatrix),It.projectionMatrixInverse.copy(It.projectionMatrix).invert(),It.viewport.set(Kt.x,Kt.y,Kt.width,Kt.height),Rt===0&&(W.matrix.copy(It.matrix),W.matrix.decompose(W.position,W.quaternion,W.scale)),Et===!0&&W.cameras.push(It)}const mt=s.enabledFeatures;if(mt&&mt.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&y){d=n.getBinding();const Rt=d.getDepthInformation(yt[0]);Rt&&Rt.isValid&&Rt.texture&&m.init(Rt,s.renderState)}if(mt&&mt.includes("camera-access")&&y){t.state.unbindTexture(),d=n.getBinding();for(let Rt=0;Rt<yt.length;Rt++){const jt=yt[Rt].camera;if(jt){let Kt=p[jt];Kt||(Kt=new Kh,p[jt]=Kt);const It=d.getCameraImage(jt);Kt.sourceTexture=It}}}}for(let yt=0;yt<R.length;yt++){const Et=T[yt],mt=R[yt];Et!==null&&mt!==void 0&&mt.update(Et,at,c||a)}et&&et(j,at),at.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:at}),g=null}const Nt=new id;Nt.setAnimationLoop(xt),this.setAnimationLoop=function(j){et=j},this.dispose=function(){}}}const kv=new Zt,fd=new Ft;fd.set(-1,0,0,0,1,0,0,0,1);function Ov(i,t){function e(m,p){m.matrixAutoUpdate===!0&&m.updateMatrix(),p.value.copy(m.matrix)}function n(m,p){p.color.getRGB(m.fogColor.value,Qh(i)),p.isFog?(m.fogNear.value=p.near,m.fogFar.value=p.far):p.isFogExp2&&(m.fogDensity.value=p.density)}function s(m,p,S,A,b){p.isNodeMaterial?p.uniformsNeedUpdate=!1:p.isMeshBasicMaterial?r(m,p):p.isMeshLambertMaterial?(r(m,p),p.envMap&&(m.envMapIntensity.value=p.envMapIntensity)):p.isMeshToonMaterial?(r(m,p),d(m,p)):p.isMeshPhongMaterial?(r(m,p),h(m,p),p.envMap&&(m.envMapIntensity.value=p.envMapIntensity)):p.isMeshStandardMaterial?(r(m,p),u(m,p),p.isMeshPhysicalMaterial&&f(m,p,b)):p.isMeshMatcapMaterial?(r(m,p),g(m,p)):p.isMeshDepthMaterial?r(m,p):p.isMeshDistanceMaterial?(r(m,p),y(m,p)):p.isMeshNormalMaterial?r(m,p):p.isLineBasicMaterial?(a(m,p),p.isLineDashedMaterial&&o(m,p)):p.isPointsMaterial?l(m,p,S,A):p.isSpriteMaterial?c(m,p):p.isShadowMaterial?(m.color.value.copy(p.color),m.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function r(m,p){m.opacity.value=p.opacity,p.color&&m.diffuse.value.copy(p.color),p.emissive&&m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(m.map.value=p.map,e(p.map,m.mapTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.bumpMap&&(m.bumpMap.value=p.bumpMap,e(p.bumpMap,m.bumpMapTransform),m.bumpScale.value=p.bumpScale,p.side===We&&(m.bumpScale.value*=-1)),p.normalMap&&(m.normalMap.value=p.normalMap,e(p.normalMap,m.normalMapTransform),m.normalScale.value.copy(p.normalScale),p.side===We&&m.normalScale.value.negate()),p.displacementMap&&(m.displacementMap.value=p.displacementMap,e(p.displacementMap,m.displacementMapTransform),m.displacementScale.value=p.displacementScale,m.displacementBias.value=p.displacementBias),p.emissiveMap&&(m.emissiveMap.value=p.emissiveMap,e(p.emissiveMap,m.emissiveMapTransform)),p.specularMap&&(m.specularMap.value=p.specularMap,e(p.specularMap,m.specularMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest);const S=t.get(p),A=S.envMap,b=S.envMapRotation;A&&(m.envMap.value=A,m.envMapRotation.value.setFromMatrix4(kv.makeRotationFromEuler(b)).transpose(),A.isCubeTexture&&A.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(fd),m.reflectivity.value=p.reflectivity,m.ior.value=p.ior,m.refractionRatio.value=p.refractionRatio),p.lightMap&&(m.lightMap.value=p.lightMap,m.lightMapIntensity.value=p.lightMapIntensity,e(p.lightMap,m.lightMapTransform)),p.aoMap&&(m.aoMap.value=p.aoMap,m.aoMapIntensity.value=p.aoMapIntensity,e(p.aoMap,m.aoMapTransform))}function a(m,p){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,p.map&&(m.map.value=p.map,e(p.map,m.mapTransform))}function o(m,p){m.dashSize.value=p.dashSize,m.totalSize.value=p.dashSize+p.gapSize,m.scale.value=p.scale}function l(m,p,S,A){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,m.size.value=p.size*S,m.scale.value=A*.5,p.map&&(m.map.value=p.map,e(p.map,m.uvTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest)}function c(m,p){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,m.rotation.value=p.rotation,p.map&&(m.map.value=p.map,e(p.map,m.mapTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest)}function h(m,p){m.specular.value.copy(p.specular),m.shininess.value=Math.max(p.shininess,1e-4)}function d(m,p){p.gradientMap&&(m.gradientMap.value=p.gradientMap)}function u(m,p){m.metalness.value=p.metalness,p.metalnessMap&&(m.metalnessMap.value=p.metalnessMap,e(p.metalnessMap,m.metalnessMapTransform)),m.roughness.value=p.roughness,p.roughnessMap&&(m.roughnessMap.value=p.roughnessMap,e(p.roughnessMap,m.roughnessMapTransform)),p.envMap&&(m.envMapIntensity.value=p.envMapIntensity)}function f(m,p,S){m.ior.value=p.ior,p.diffuseRoughness>0&&(m.diffuseRoughness.value=p.diffuseRoughness,p.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=p.diffuseRoughnessMap,e(p.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),p.sheen>0&&(m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),m.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(m.sheenColorMap.value=p.sheenColorMap,e(p.sheenColorMap,m.sheenColorMapTransform)),p.sheenRoughnessMap&&(m.sheenRoughnessMap.value=p.sheenRoughnessMap,e(p.sheenRoughnessMap,m.sheenRoughnessMapTransform))),p.clearcoat>0&&(m.clearcoat.value=p.clearcoat,m.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(m.clearcoatMap.value=p.clearcoatMap,e(p.clearcoatMap,m.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,e(p.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(m.clearcoatNormalMap.value=p.clearcoatNormalMap,e(p.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===We&&m.clearcoatNormalScale.value.negate())),p.dispersion>0&&(m.dispersion.value=p.dispersion),p.retroreflectivity>0&&(m.retroreflectivity.value=p.retroreflectivity),p.iridescence>0&&(m.iridescence.value=p.iridescence,m.iridescenceIOR.value=p.iridescenceIOR,m.iridescenceThicknessMinimum.value=p.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=p.iridescenceThicknessMaximum,p.iridescenceMap&&(m.iridescenceMap.value=p.iridescenceMap,e(p.iridescenceMap,m.iridescenceMapTransform)),p.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=p.iridescenceThicknessMap,e(p.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),p.transmission>0&&(m.transmission.value=p.transmission,m.transmissionSamplerMap.value=S.texture,m.transmissionSamplerSize.value.set(S.width,S.height),p.transmissionMap&&(m.transmissionMap.value=p.transmissionMap,e(p.transmissionMap,m.transmissionMapTransform)),m.thickness.value=p.thickness,p.thicknessMap&&(m.thicknessMap.value=p.thicknessMap,e(p.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=p.attenuationDistance,m.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(m.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(m.anisotropyMap.value=p.anisotropyMap,e(p.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=p.specularIntensity,m.specularColor.value.copy(p.specularColor),p.specularColorMap&&(m.specularColorMap.value=p.specularColorMap,e(p.specularColorMap,m.specularColorMapTransform)),p.specularIntensityMap&&(m.specularIntensityMap.value=p.specularIntensityMap,e(p.specularIntensityMap,m.specularIntensityMapTransform))}function g(m,p){p.matcap&&(m.matcap.value=p.matcap)}function y(m,p){const S=t.get(p).light;m.referencePosition.value.setFromMatrixPosition(S.matrixWorld),m.nearDistance.value=S.shadow.camera.near,m.farDistance.value=S.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function Fv(i,t,e,n){let s={},r={};function a(S,A){const b=A.program;n.uniformBlockBinding(S,b,s[S.id])}function o(S,A){let b=s[S.id];b===void 0&&(g(S),b=l(S),s[S.id]=b,S.addEventListener("dispose",m));const R=A.program;n.updateUBOMapping(S,R);const T=t.render.frame;r[S.id]!==T&&(c(S),r[S.id]=T)}function l(S){const A=i.createBuffer(),b=S.__size,R=S.usage;return i.bindBuffer(i.UNIFORM_BUFFER,A),i.bufferData(i.UNIFORM_BUFFER,b,R),i.bindBuffer(i.UNIFORM_BUFFER,null),A}function c(S){const A=s[S.id],b=S.uniforms,R=S.__cache;i.bindBuffer(i.UNIFORM_BUFFER,A);for(let T=0,_=b.length;T<_;T++){const M=b[T];if(Array.isArray(M))for(let D=0,L=M.length;D<L;D++)h(M[D],T,D,R);else h(M,T,0,R)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function h(S,A,b,R){if(u(S,A,b,R)===!0){const T=S.__offset,_=S.value;if(Array.isArray(_)){let M=0;for(let D=0;D<_.length;D++){const L=_[D],U=y(L,!0);d(L,S.__data,M),M+=U.storage/Float32Array.BYTES_PER_ELEMENT}}else d(_,S.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,T,S.__data)}}function d(S,A,b){typeof S=="number"||typeof S=="boolean"?A[b]=S:S.isMatrix3?(A[b]=S.elements[0],A[b+1]=S.elements[1],A[b+2]=S.elements[2],A[b+3]=0,A[b+4]=S.elements[3],A[b+5]=S.elements[4],A[b+6]=S.elements[5],A[b+7]=0,A[b+8]=S.elements[6],A[b+9]=S.elements[7],A[b+10]=S.elements[8],A[b+11]=0):ArrayBuffer.isView(S)?A.set(S.subarray(0,A.length-b),b):S.toArray(A,b)}function u(S,A,b,R){const T=S.value,_=A+"_"+b;if(Array.isArray(T)){R[_]===void 0&&(R[_]=[]);const M=R[_];let D=!1;for(let L=0;L<T.length;L++)f(T[L],M,L)===!0&&(D=!0);return D}return f(T,R,_)}function f(S,A,b){if(A[b]===void 0)return typeof S=="number"||typeof S=="boolean"?A[b]=S:ArrayBuffer.isView(S)?A[b]=S.slice():A[b]=S.clone(),!0;{const R=A[b];if(typeof S=="number"||typeof S=="boolean"){if(R!==S)return A[b]=S,!0}else{if(ArrayBuffer.isView(S))return!0;if(R.equals(S)===!1)return R.copy(S),!0}}return!1}function g(S){const A=S.uniforms;let b=0;const R=16;for(let _=0,M=A.length;_<M;_++){const D=Array.isArray(A[_])?A[_]:[A[_]];for(let L=0,U=D.length;L<U;L++){const O=D[L],W=Array.isArray(O.value)?O.value:[O.value],P=Array.isArray(A[_])||Array.isArray(O.value);let V=b;for(let G=0,nt=W.length;G<nt;G++){const X=W[G],Q=y(X,P),et=b%R,xt=et%Q.boundary,Nt=et+xt;b+=xt,Nt!==0&&R-Nt<Q.storage&&(b+=R-Nt),G===0&&(V=b),b+=Q.storage}const Y=O.type==="int"?Int32Array:O.type==="uint"?Uint32Array:Float32Array;O.__data=new Y((b-V)/Float32Array.BYTES_PER_ELEMENT),O.__offset=V}}const T=b%R;return T>0&&(b+=R-T),S.__size=b,S.__cache={},this}function y(S,A){const b={boundary:0,storage:0};return typeof S=="number"||typeof S=="boolean"?(b.boundary=4,b.storage=4):S.isVector2?(b.boundary=8,b.storage=8):S.isVector3||S.isColor?(b.boundary=16,b.storage=12):S.isVector4?(b.boundary=16,b.storage=16):S.isMatrix3?(b.boundary=16,b.storage=48):S.isMatrix4?(b.boundary=16,b.storage=64):S.isTexture?Ut("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(S)?(b.boundary=16,b.storage=S.byteLength):Ut("WebGLRenderer: Unsupported uniform value type.",S),A===!0&&(b.boundary=16,b.storage=Math.ceil(b.storage/16)*16),b}function m(S){const A=S.target;A.removeEventListener("dispose",m),i.deleteBuffer(s[A.id]),delete s[A.id],delete r[A.id]}function p(){for(const S in s)i.deleteBuffer(s[S]);s={},r={}}return{bind:a,update:o,dispose:p}}const zv=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]);let pn=null;function Bv(){return pn===null&&(pn=new Yh(zv,16,16,ui,bn),pn.name="DFG_LUT",pn.minFilter=Ve,pn.magFilter=Ve,pn.wrapS=Dn,pn.wrapT=Dn,pn.generateMipmaps=!1,pn.needsUpdate=!0),pn}class Hv{constructor(t={}){const{canvas:e=Wf(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:u=!1,outputBufferType:f=Ye}=t;this.isWebGLRenderer=!0;let g;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");g=n.getContextAttributes().alpha}else g=a;const y=f,m=new Set([Wo,Vo,Go]),p=new Set([Ye,Mn,ys,Wi,zo,Bo]),S=new Uint32Array(4),A=new Int32Array(4),b={textures:[],min:[],max:[],resolution:[]};let R=null,T=null;const _=[],M=[];let D=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Un,this.toneMappingExposure=1,this.transmissionResolutionScale=1;const L=this;let U=!1,O=null,W=null,P=null,V=null;this._outputColorSpace=en;let Y=0,G=0,nt=null,X=-1,Q=null;const et=new he,xt=new he;let Nt=null;const j=new Pt(0);let at=0,yt=e.width,Et=e.height,mt=1,kt=null,oe=null;const Rt=new he(0,0,yt,Et),jt=new he(0,0,yt,Et);let Kt=!1;const It=new bs,fe=new Jo;let ge=!1,Be=!1;const le=new Zt,un=new k,be=new he,Ke={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let Ze=!1;function Je(){return nt===null?mt:1}let N=n;function Qe(x,I){return e.getContext(x,I)}let re,ae,pt,_e,Dt,Ot,E,v,z,it,J,ot,ut,q,K,ct,C,Z,$,ht,rt,lt,Tt;try{const x={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${ko}`),e.addEventListener("webglcontextlost",Ct,!1),e.addEventListener("webglcontextrestored",Bt,!1),e.addEventListener("webglcontextcreationerror",gt,!1),N===null){const I="webgl2";if(N=Qe(I,x),N===null)throw Qe(I)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Ht()}catch(x){throw e.removeEventListener("webglcontextlost",Ct,!1),e.removeEventListener("webglcontextrestored",Bt,!1),e.removeEventListener("webglcontextcreationerror",gt,!1),qt("WebGLRenderer: "+x.message),x}function Ht(){re=new W_(N),re.init(),rt=new Pv(N,re),ae=new I_(N,re,t,rt),pt=new Cv(N,re),ae.reversedDepthBuffer&&u&&pt.buffers.depth.setReversed(!0),W=N.createFramebuffer(),P=N.createFramebuffer(),V=N.createFramebuffer(),_e=new Y_(N),Dt=new mv,Ot=new Lv(N,re,pt,Dt,ae,rt,_e),E=new V_(L),v=new jp(N),lt=new P_(N,v),z=new X_(N,v,_e,lt),it=new j_(N,z,v,lt,_e),Z=new q_(N,ae,Ot),K=new U_(Dt),J=new pv(L,E,re,ae,lt,K),ot=new Ov(L,Dt),ut=new _v,q=new bv(re),C=new L_(L,E,pt,it,g,l),ct=new Rv(L,it,ae),Tt=new Fv(N,_e,ae,pt),$=new D_(N,re,_e),ht=new $_(N,re,_e),_e.programs=J.programs,L.capabilities=ae,L.extensions=re,L.properties=Dt,L.renderLists=ut,L.shadowMap=ct,L.state=pt,L.info=_e}y!==Ye&&(D=new Z_(y,e.width,e.height,o,s,r));const st=new Nv(L,N);this.xr=st,this.getContext=function(){return N},this.getContextAttributes=function(){return N.getContextAttributes()},this.forceContextLoss=function(){const x=re.get("WEBGL_lose_context");x&&x.loseContext()},this.forceContextRestore=function(){const x=re.get("WEBGL_lose_context");x&&x.restoreContext()},this.getPixelRatio=function(){return mt},this.setPixelRatio=function(x){x!==void 0&&(mt=x,this.setSize(yt,Et,!1))},this.getSize=function(x){return x.set(yt,Et)},this.setSize=function(x,I,H=!0){if(st.isPresenting){Ut("WebGLRenderer: Can't change size while VR device is presenting.");return}yt=x,Et=I,e.width=Math.floor(x*mt),e.height=Math.floor(I*mt),H===!0&&(e.style.width=x+"px",e.style.height=I+"px"),D!==null&&D.setSize(e.width,e.height),this.setViewport(0,0,x,I)},this.getDrawingBufferSize=function(x){return x.set(yt*mt,Et*mt).floor()},this.setDrawingBufferSize=function(x,I,H){yt=x,Et=I,mt=H,e.width=Math.floor(x*H),e.height=Math.floor(I*H),this.setViewport(0,0,x,I)},this.setEffects=function(x){if(y===Ye){qt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(x){for(let I=0;I<x.length;I++)if(x[I].isOutputPass===!0){Ut("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}D.setEffects(x||[])},this.getCurrentViewport=function(x){return x.copy(et)},this.getViewport=function(x){return x.copy(Rt)},this.setViewport=function(x,I,H,F){x.isVector4?Rt.set(x.x,x.y,x.z,x.w):Rt.set(x,I,H,F),pt.viewport(et.copy(Rt).multiplyScalar(Je()).round())},this.getScissor=function(x){return x.copy(jt)},this.setScissor=function(x,I,H,F){x.isVector4?jt.set(x.x,x.y,x.z,x.w):jt.set(x,I,H,F),pt.scissor(xt.copy(jt).multiplyScalar(Je()).round())},this.getScissorTest=function(){return Kt},this.setScissorTest=function(x){pt.setScissorTest(Kt=x)},this.setOpaqueSort=function(x){kt=x},this.setTransparentSort=function(x){oe=x},this.getClearColor=function(x){return x.copy(C.getClearColor())},this.setClearColor=function(){C.setClearColor(...arguments)},this.getClearAlpha=function(){return C.getClearAlpha()},this.setClearAlpha=function(){C.setClearAlpha(...arguments)},this.clear=function(x=!0,I=!0,H=!0){let F=0;if(x){let B=!1;if(nt!==null){const ft=nt.texture.format;B=m.has(ft)}if(B){const ft=nt.texture.type,St=p.has(ft),dt=C.getClearColor(),vt=C.getClearAlpha(),wt=dt.r,zt=dt.g,Wt=dt.b;St?(S[0]=wt,S[1]=zt,S[2]=Wt,S[3]=vt,N.clearBufferuiv(N.COLOR,0,S)):(A[0]=wt,A[1]=zt,A[2]=Wt,A[3]=vt,N.clearBufferiv(N.COLOR,0,A))}else F|=N.COLOR_BUFFER_BIT}I&&(F|=N.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),H&&(F|=N.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),F!==0&&N.clear(F)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(x){x.setRenderer(this),O=x},this.dispose=function(){e.removeEventListener("webglcontextlost",Ct,!1),e.removeEventListener("webglcontextrestored",Bt,!1),e.removeEventListener("webglcontextcreationerror",gt,!1),C.dispose(),ut.dispose(),q.dispose(),Ot.dispose(),Dt.dispose(),E.dispose(),it.dispose(),z.dispose(),lt.dispose(),Tt.dispose(),J.dispose(),st.dispose(),st.removeEventListener("sessionstart",ol),st.removeEventListener("sessionend",ll),ei.stop()};function Ct(x){x.preventDefault(),Tr("WebGLRenderer: Context Lost."),U=!0}function Bt(){Tr("WebGLRenderer: Context Restored."),U=!1;const x=_e.autoReset,I=ct.enabled,H=ct.autoUpdate,F=ct.needsUpdate,B=ct.type;Ht(),_e.autoReset=x,ct.enabled=I,ct.autoUpdate=H,ct.needsUpdate=F,ct.type=B}function gt(x){qt("WebGLRenderer: A WebGL context could not be created. Reason: ",x.statusMessage)}function ee(x){const I=x.target;I.removeEventListener("dispose",ee),Ee(I)}function Ee(x){zn(x),Dt.remove(x)}function zn(x){const I=Dt.get(x).programs;I!==void 0&&(I.forEach(function(H){J.releaseProgram(H)}),x.isShaderMaterial&&J.releaseShaderCache(x))}this.renderBufferDirect=function(x,I,H,F,B,ft){I===null&&(I=Ke);const St=B.isMesh&&B.matrixWorld.determinantAffine()<0,dt=Nd(x,I,H,F,B);pt.setMaterial(F,St);let vt=H.index,wt=1;if(F.wireframe===!0){if(vt=z.getWireframeAttribute(H),vt===void 0)return;wt=2}const zt=H.drawRange,Wt=H.attributes.position;let Mt=zt.start*wt,Xt=(zt.start+zt.count)*wt;ft!==null&&(Mt=Math.max(Mt,ft.start*wt),Xt=Math.min(Xt,(ft.start+ft.count)*wt)),vt!==null?(Mt=Math.max(Mt,0),Xt=Math.min(Xt,vt.count)):Wt!=null&&(Mt=Math.max(Mt,0),Xt=Math.min(Xt,Wt.count));const pe=Xt-Mt;if(pe<0||pe===1/0)return;lt.setup(B,F,dt,H,vt);let se,ie=$;if(vt!==null&&(se=v.get(vt),ie=ht,ie.setIndex(se)),B.isMesh)F.wireframe===!0?(pt.setLineWidth(F.wireframeLinewidth*Je()),ie.setMode(N.LINES)):ie.setMode(N.TRIANGLES);else if(B.isLine){let Pe=F.linewidth;Pe===void 0&&(Pe=1),pt.setLineWidth(Pe*Je()),B.isLineSegments?ie.setMode(N.LINES):B.isLineLoop?ie.setMode(N.LINE_LOOP):ie.setMode(N.LINE_STRIP)}else B.isPoints?ie.setMode(N.POINTS):B.isSprite&&ie.setMode(N.TRIANGLES);if(B.isBatchedMesh)if(re.get("WEBGL_multi_draw"))ie.renderMultiDraw(B._multiDrawStarts,B._multiDrawCounts,B._multiDrawCount);else{const Pe=B._multiDrawStarts,bt=B._multiDrawCounts,ke=B._multiDrawCount,Jt=vt?v.get(vt).bytesPerElement:1,ni=Dt.get(F).currentProgram.getUniforms();for(let De=0;De<ke;De++)ni.setValue(N,"_gl_DrawID",De),ie.render(Pe[De]/Jt,bt[De])}else if(B.isInstancedMesh)ie.renderInstances(Mt,pe,B.count);else if(H.isInstancedBufferGeometry){const Pe=H._maxInstanceCount!==void 0?H._maxInstanceCount:1/0,bt=Math.min(H.instanceCount,Pe);ie.renderInstances(Mt,pe,bt)}else ie.render(Mt,pe)};function al(x,I,H,F){O!==null&&x.isNodeMaterial&&O.setObject(F,x),ge===!0&&K.setState(x,H,!1),x.transparent===!0&&x.side===Pn&&x.forceSinglePass===!1?(x.side=We,x.needsUpdate=!0,ji(x,I,F),x.side=di,x.needsUpdate=!0,ji(x,I,F),x.side=Pn):ji(x,I,F)}this.compile=function(x,I,H=null){H===null&&(H=x),O!==null&&O.renderStart(x,I,H),T=q.get(H),T.init(I),M.push(T),H.traverseVisible(function(B){B.isLight&&B.layers.test(I.layers)&&(T.pushLight(B),B.castShadow&&T.pushShadow(B))}),x!==H&&x.traverseVisible(function(B){B.isLight&&B.layers.test(I.layers)&&(T.pushLight(B),B.castShadow&&T.pushShadow(B))}),T.setupLights(),O!==null&&O.updateLights(T.state.lightsArray),Be=this.localClippingEnabled,ge=K.init(this.clippingPlanes,Be),ge===!0&&K.setGlobalState(this.clippingPlanes,I),O!==null&&ct.render(T.state.shadowsArray,H,I);const F=new Set;return x.traverse(function(B){if(!(B.isMesh||B.isPoints||B.isLine||B.isSprite))return;const ft=B.material;if(ft)if(Array.isArray(ft))for(let St=0;St<ft.length;St++){const dt=ft[St];al(dt,H,I,B),F.add(dt)}else al(ft,H,I,B),F.add(ft)}),T=M.pop(),O!==null&&O.renderEnd(),F},this.compileAsync=function(x,I,H=null){const F=this.compile(x,I,H);return new Promise(B=>{function ft(){if(F.forEach(function(St){const vt=Dt.get(St).currentProgram;(vt===void 0||vt.isReady())&&F.delete(St)}),F.size===0){B(x);return}setTimeout(ft,10)}re.get("KHR_parallel_shader_compile")!==null?ft():setTimeout(ft,10)})};let Hr=null;function Id(x){Hr&&Hr(x)}function ol(){ei.stop()}function ll(){ei.start()}const ei=new id;ei.setAnimationLoop(Id),typeof self<"u"&&ei.setContext(self),this.setAnimationLoop=function(x){Hr=x,st.setAnimationLoop(x),x===null?ei.stop():ei.start()},st.addEventListener("sessionstart",ol),st.addEventListener("sessionend",ll),this.render=function(x,I){if(I!==void 0&&I.isCamera!==!0){qt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(U===!0)return;O!==null&&O.renderStart(x,I);const H=st.enabled===!0&&st.isPresenting===!0,F=D!==null&&(nt===null||H)&&D.begin(L,nt);if(x.matrixWorldAutoUpdate===!0&&x.updateMatrixWorld(),I.parent===null&&I.matrixWorldAutoUpdate===!0&&I.updateMatrixWorld(),st.enabled===!0&&st.isPresenting===!0&&(D===null||D.isCompositing()===!1)&&(st.cameraAutoUpdate===!0&&st.updateCamera(I),I=st.getCamera()),x.isScene===!0&&x.onBeforeRender(L,x,I,nt),T=q.get(x,M.length),T.init(I),T.state.textureUnits=Ot.getTextureUnits(),M.push(T),le.multiplyMatrices(I.projectionMatrix,I.matrixWorldInverse),I.isArrayCamera?fe.setFromArrayCamera(I):It.setFromProjectionMatrix(le,hn,I.reversedDepth),Be=this.localClippingEnabled,ge=K.init(this.clippingPlanes,Be),R=ut.get(x,_.length),R.init(),_.push(R),this.info.render.frame++,st.enabled===!0&&st.isPresenting===!0){const St=L.xr.getDepthSensingMesh();St!==null&&Gr(St,I,-1/0,L.sortObjects)}Gr(x,I,0,L.sortObjects),R.finish(),O!==null&&O.updateLights(T.state.lightsArray),L.sortObjects===!0&&R.sort(kt,oe),Ze=st.enabled===!1||st.isPresenting===!1||st.hasDepthSensing()===!1,Ze&&C.addToRenderList(R,x),this.info.autoReset===!0&&this.info.reset(),ge===!0&&K.beginShadows();const B=T.state.shadowsArray;if(ct.render(B,x,I),ge===!0&&K.endShadows(),(F&&D.hasRenderPass())===!1){const St=R.opaque,dt=R.transmissive;if(T.setupLights(),I.isArrayCamera){const vt=I.cameras;if(dt.length>0)for(let wt=0,zt=vt.length;wt<zt;wt++){const Wt=vt[wt];hl(St,dt,x,Wt)}Ze&&C.render(x);for(let wt=0,zt=vt.length;wt<zt;wt++){const Wt=vt[wt];cl(R,x,Wt,Wt.viewport)}}else dt.length>0&&hl(St,dt,x,I),Ze&&C.render(x),cl(R,x,I)}nt!==null&&G===0&&(Ot.updateMultisampleRenderTarget(nt),Ot.updateRenderTargetMipmap(nt)),F&&D.end(L),x.isScene===!0&&x.onAfterRender(L,x,I),lt.resetDefaultState(),X=-1,Q=null,M.pop(),M.length>0?(T=M[M.length-1],Ot.setTextureUnits(T.state.textureUnits),ge===!0&&K.setGlobalState(L.clippingPlanes,T.state.camera)):T=null,_.pop(),_.length>0?R=_[_.length-1]:R=null,O!==null&&O.renderEnd()};function Gr(x,I,H,F){if(x.visible===!1)return;if(x.layers.test(I.layers)){if(x.isGroup)H=x.renderOrder;else if(x.isLOD)x.autoUpdate===!0&&x.update(I);else if(x.isLight)T.pushLight(x),x.castShadow&&T.pushShadow(x);else if(x.isSprite){const St=I.isArrayCamera?fe:It;if(!x.frustumCulled||x.intersectsFrustum(St)){F&&be.setFromMatrixPosition(x.matrixWorld).applyMatrix4(le);const dt=it.update(x),vt=x.material;vt.visible&&R.push(x,dt,vt,H,be.z,null,I)}}else if(x.isMesh||x.isLine||x.isPoints){const St=I.isArrayCamera?fe:It;if(!x.frustumCulled||x.intersectsFrustum(St)){const dt=it.update(x),vt=x.material;if(F&&(x.boundingSphere!==void 0?(x.boundingSphere===null&&x.computeBoundingSphere(),be.copy(x.boundingSphere.center)):(dt.boundingSphere===null&&dt.computeBoundingSphere(),be.copy(dt.boundingSphere.center)),be.applyMatrix4(x.matrixWorld).applyMatrix4(le)),Array.isArray(vt)){const wt=dt.groups;for(let zt=0,Wt=wt.length;zt<Wt;zt++){const Mt=wt[zt],Xt=vt[Mt.materialIndex];Xt&&Xt.visible&&R.push(x,dt,Xt,H,be.z,Mt,I)}}else vt.visible&&R.push(x,dt,vt,H,be.z,null,I)}}}const ft=x.children;for(let St=0,dt=ft.length;St<dt;St++)Gr(ft[St],I,H,F)}function cl(x,I,H,F){const{opaque:B,transmissive:ft,transparent:St}=x;T.setupLightsView(H),ge===!0&&K.setGlobalState(L.clippingPlanes,H),F&&pt.viewport(et.copy(F)),B.length>0&&Ts(B,I,H),ft.length>0&&Ts(ft,I,H),St.length>0&&Ts(St,I,H),pt.buffers.depth.setTest(!0),pt.buffers.depth.setMask(!0),pt.buffers.color.setMask(!0),pt.setPolygonOffset(!1)}function hl(x,I,H,F){if((H.isScene===!0?H.overrideMaterial:null)!==null)return;if(T.state.transmissionRenderTarget[F.id]===void 0){const Mt=re.has("EXT_color_buffer_half_float")||re.has("EXT_color_buffer_float");T.state.transmissionRenderTarget[F.id]=new Sn(1,1,{generateMipmaps:!0,type:Mt?bn:Ye,minFilter:qn,samples:Math.max(4,ae.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:$t.workingColorSpace})}const ft=T.state.transmissionRenderTarget[F.id],St=F.viewport||et;ft.setSize(St.z*L.transmissionResolutionScale,St.w*L.transmissionResolutionScale);const dt=L.getRenderTarget(),vt=L.getActiveCubeFace(),wt=L.getActiveMipmapLevel();L.setRenderTarget(ft),L.getClearColor(j),at=L.getClearAlpha(),at<1&&L.setClearColor(16777215,.5),L.clear(),Ze&&C.render(H);const zt=L.toneMapping;L.toneMapping=Un;const Wt=F.viewport;if(F.viewport!==void 0&&(F.viewport=void 0),T.setupLightsView(F),ge===!0&&K.setGlobalState(L.clippingPlanes,F),Ts(x,H,F),Ot.updateMultisampleRenderTarget(ft),Ot.updateRenderTargetMipmap(ft),re.has("WEBGL_multisampled_render_to_texture")===!1){let Mt=!1;for(let Xt=0,pe=I.length;Xt<pe;Xt++){const se=I[Xt],{object:ie,geometry:Pe,material:bt,group:ke}=se;if(bt.side===Pn&&ie.layers.test(F.layers)){const Jt=bt.side;bt.side=We,bt.needsUpdate=!0,dl(ie,H,F,Pe,bt,ke),bt.side=Jt,bt.needsUpdate=!0,Mt=!0}}Mt===!0&&(Ot.updateMultisampleRenderTarget(ft),Ot.updateRenderTargetMipmap(ft))}L.setRenderTarget(dt,vt,wt),L.setClearColor(j,at),Wt!==void 0&&(F.viewport=Wt),L.toneMapping=zt}function Ts(x,I,H){const F=I.isScene===!0?I.overrideMaterial:null;for(let B=0,ft=x.length;B<ft;B++){const St=x[B],{object:dt,geometry:vt,group:wt}=St;let zt=St.material;zt.allowOverride===!0&&F!==null&&(zt=F),dt.layers.test(H.layers)&&dl(dt,I,H,vt,zt,wt)}}function dl(x,I,H,F,B,ft){O!==null&&B.isNodeMaterial&&O.setObject(x,B),x.onBeforeRender(L,I,H,F,B,ft),x.modelViewMatrix.multiplyMatrices(H.matrixWorldInverse,x.matrixWorld),x.normalMatrix.getNormalMatrix(x.modelViewMatrix),B.onBeforeRender(L,I,H,F,x,ft),B.transparent===!0&&B.side===Pn&&B.forceSinglePass===!1?(B.side=We,B.needsUpdate=!0,L.renderBufferDirect(H,I,F,B,x,ft),B.side=di,B.needsUpdate=!0,L.renderBufferDirect(H,I,F,B,x,ft),B.side=Pn):L.renderBufferDirect(H,I,F,B,x,ft),x.onAfterRender(L,I,H,F,B,ft)}function ul(x){let I=0;for(const H of x)H.texture!==null&&I++;return I}function ji(x,I,H){I.isScene!==!0&&(I=Ke);const F=Dt.get(x),B=T.state.lights,ft=T.state.shadowsArray,St=B.state.version,dt=J.getParameters(x,B.state,ft,I,H,T.state.lightProbeGridArray),vt=J.getProgramCacheKey(dt);let wt=F.programs;F.environment=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?I.environment:null,F.fog=I.fog;const zt=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap;F.envMap=E.get(x.envMap||F.environment,zt),F.envMapRotation=F.environment!==null&&x.envMap===null?I.environmentRotation:x.envMapRotation,wt===void 0&&(x.addEventListener("dispose",ee),wt=new Map,F.programs=wt,F.programVariants=new Map);let Wt=wt.get(vt);if(Wt!==void 0){if(F.currentProgram===Wt&&F.lightsStateVersion===St)return pl(x,dt),Wt}else dt.uniforms=J.getUniforms(x),O!==null&&x.isNodeMaterial&&O.build(x,H,dt),x.onBeforeCompile(dt,L),Wt=J.acquireProgram(dt,vt),wt.set(vt,Wt),F.uniforms=dt.uniforms;const Mt=F.uniforms;return(!x.isShaderMaterial&&!x.isRawShaderMaterial||x.clipping===!0)&&(Mt.clippingPlanes=K.uniform),pl(x,dt),F.needsLights=Od(x),F.lightsStateVersion=St,F.needsLights&&(Mt.ambientLightColor.value=B.state.ambient,Mt.lightProbe.value=B.state.probe,Mt.sunLights.value=B.state.sun,Mt.sunLightShadows.value=B.state.sunShadow,Mt.directionalLights.value=B.state.directional,Mt.directionalLightShadows.value=B.state.directionalShadow,Mt.spotLights.value=B.state.spot,Mt.spotLightShadows.value=B.state.spotShadow,Mt.rectAreaLights.value=B.state.rectArea,Mt.ltc_1.value=B.state.rectAreaLTC1,Mt.ltc_2.value=B.state.rectAreaLTC2,Mt.pointLights.value=B.state.point,Mt.pointLightShadows.value=B.state.pointShadow,Mt.hemisphereLights.value=B.state.hemi,Mt.sunShadowMatrix.value=B.state.sunShadowMatrix,Mt.sunShadowCascade.value=B.state.sunShadowCascade,Mt.directionalShadowMatrix.value=B.state.directionalShadowMatrix,Mt.spotLightMatrix.value=B.state.spotLightMatrix,Mt.spotLightMap.value=B.state.spotLightMap,Mt.pointShadowMatrix.value=B.state.pointShadowMatrix),F.numLightProbeGrids=ul(T.state.lightProbeGridArray),F.currentProgram=Wt,F.uniformsList=null,Wt}function Ud(x,I,H,F,B){const ft=Dt.get(x),St=ft.currentProgram.id+","+F+","+B;let dt=ft.programVariants.get(St);return dt===void 0?(dt=ji(x,I,H),ft.programVariants.set(St,dt)):(ft.currentProgram=dt,ft.uniformsList=null,ft.outputColorSpace=F,ft.toneMapping=B),dt}function fl(x){if(x.uniformsList===null){const I=x.currentProgram.getUniforms();x.uniformsList=vr.seqWithValue(I.seq,x.uniforms)}return x.uniformsList}function pl(x,I){const H=Dt.get(x);H.outputColorSpace=I.outputColorSpace,H.batching=I.batching,H.batchingColor=I.batchingColor,H.instancing=I.instancing,H.instancingColor=I.instancingColor,H.instancingMorph=I.instancingMorph,H.skinning=I.skinning,H.morphTargets=I.morphTargets,H.morphNormals=I.morphNormals,H.morphColors=I.morphColors,H.morphTargetsCount=I.morphTargetsCount,H.numClippingPlanes=I.numClippingPlanes,H.numIntersection=I.numClipIntersection,H.vertexAlphas=I.vertexAlphas,H.vertexTangents=I.vertexTangents,H.toneMapping=I.toneMapping}function Nd(x,I,H,F,B){I.isScene!==!0&&(I=Ke),Ot.resetTextureUnits();const ft=I.fog,St=F.isMeshStandardMaterial||F.isMeshLambertMaterial||F.isMeshPhongMaterial?I.environment:null,dt=nt===null?L.outputColorSpace:nt.isXRRenderTarget===!0?nt.texture.colorSpace:$t.workingColorSpace,vt=F.isMeshStandardMaterial||F.isMeshLambertMaterial&&!F.envMap||F.isMeshPhongMaterial&&!F.envMap,wt=E.get(F.envMap||St,vt),zt=F.vertexColors===!0&&!!H.attributes.color&&H.attributes.color.itemSize===4,Wt=!!H.attributes.tangent&&(!!F.normalMap||F.anisotropy>0),Mt=!!H.morphAttributes.position,Xt=!!H.morphAttributes.normal,pe=!!H.morphAttributes.color;let se=Un;F.toneMapped&&(nt===null||nt.isXRRenderTarget===!0)&&(se=L.toneMapping);const ie=H.morphAttributes.position||H.morphAttributes.normal||H.morphAttributes.color,Pe=ie!==void 0?ie.length:0,bt=Dt.get(F),ke=T.state.lights;if(ge===!0&&(Be===!0||x!==Q)){const ce=x===Q&&F.id===X;K.setState(F,x,ce)}let Jt=!1,ni=!1;F.version===bt.__version?bt.needsLights&&bt.lightsStateVersion!==ke.state.version||B.isBatchedMesh&&bt.batching===!1||!B.isBatchedMesh&&bt.batching===!0||B.isBatchedMesh&&bt.batchingColor===!0&&B._colorsTexture===null||B.isBatchedMesh&&bt.batchingColor===!1&&B._colorsTexture!==null||B.isInstancedMesh&&bt.instancing===!1||!B.isInstancedMesh&&bt.instancing===!0||B.isSkinnedMesh&&bt.skinning===!1||!B.isSkinnedMesh&&bt.skinning===!0||B.isInstancedMesh&&bt.instancingColor===!0&&B.instanceColor===null||B.isInstancedMesh&&bt.instancingColor===!1&&B.instanceColor!==null||B.isInstancedMesh&&bt.instancingMorph===!0&&B.morphTexture===null||B.isInstancedMesh&&bt.instancingMorph===!1&&B.morphTexture!==null||bt.envMap!==wt||F.fog===!0&&bt.fog!==ft||bt.numClippingPlanes!==void 0&&(bt.numClippingPlanes!==K.numPlanes||bt.numIntersection!==K.numIntersection)||bt.vertexAlphas!==zt||bt.vertexTangents!==Wt||bt.morphTargets!==Mt||bt.morphNormals!==Xt||bt.morphColors!==pe||bt.morphTargetsCount!==Pe||bt.numLightProbeGrids!==ul(T.state.lightProbeGridArray)?Jt=!0:(bt.outputColorSpace!==dt||bt.toneMapping!==se)&&(ni=!0):(Jt=!0,bt.__version=F.version);let De=bt.currentProgram;(Jt===!0||ni===!0)&&(De=ni===!0?Ud(F,I,B,dt,se):ji(F,I,B),O&&F.isNodeMaterial&&O.onUpdateProgram(F,De,bt));let As=!1,Bn=!1,ii=!1;const Yt=De.getUniforms(),Re=bt.uniforms;if(pt.useProgram(De.program)&&(As=!0,Bn=!0,ii=!0),F.id!==X&&(X=F.id,Bn=!0),As||Q!==x){pt.buffers.depth.getReversed()&&x.reversedDepth!==!0&&(x._reversedDepth=!0,x.updateProjectionMatrix()),Yt.setValue(N,"projectionMatrix",x.projectionMatrix),Yt.setValue(N,"viewMatrix",x.matrixWorldInverse);const we=Yt.map.cameraPosition;we!==void 0&&we.setValue(N,un.setFromMatrixPosition(x.matrixWorld)),ae.logarithmicDepthBuffer&&Yt.setValue(N,"logDepthBufFC",2/(Math.log(x.far+1)/Math.LN2)),(F.isMeshPhongMaterial||F.isMeshToonMaterial||F.isMeshLambertMaterial||F.isMeshBasicMaterial||F.isMeshStandardMaterial||F.isShaderMaterial)&&Yt.setValue(N,"isOrthographic",x.isOrthographicCamera===!0),Q!==x&&(Q=x,Bn=!0,ii=!0)}if(bt.needsLights&&(ke.state.sunShadowMap.length>0&&Yt.setValue(N,"sunShadowMap",ke.state.sunShadowMap,Ot),ke.state.directionalShadowMap.length>0&&Yt.setValue(N,"directionalShadowMap",ke.state.directionalShadowMap,Ot),ke.state.spotShadowMap.length>0&&Yt.setValue(N,"spotShadowMap",ke.state.spotShadowMap,Ot),ke.state.pointShadowMap.length>0&&Yt.setValue(N,"pointShadowMap",ke.state.pointShadowMap,Ot)),B.isSkinnedMesh){Yt.setOptional(N,B,"bindMatrix"),Yt.setOptional(N,B,"bindMatrixInverse");const ce=B.skeleton;ce&&(ce.boneTexture===null&&ce.computeBoneTexture(),Yt.setValue(N,"boneTexture",ce.boneTexture,Ot))}B.isBatchedMesh&&(Yt.setOptional(N,B,"batchingTexture"),Yt.setValue(N,"batchingTexture",B._matricesTexture,Ot),Yt.setOptional(N,B,"batchingIdTexture"),Yt.setValue(N,"batchingIdTexture",B._indirectTexture,Ot),Yt.setOptional(N,B,"batchingColorTexture"),B._colorsTexture!==null&&Yt.setValue(N,"batchingColorTexture",B._colorsTexture,Ot));const nn=H.morphAttributes;if((nn.position!==void 0||nn.normal!==void 0||nn.color!==void 0)&&Z.update(B,H,De),(Bn||bt.receiveShadow!==B.receiveShadow)&&(bt.receiveShadow=B.receiveShadow,Yt.setValue(N,"receiveShadow",B.receiveShadow)),(F.isMeshStandardMaterial||F.isMeshLambertMaterial||F.isMeshPhongMaterial)&&F.envMap===null&&I.environment!==null&&(Re.envMapIntensity.value=I.environmentIntensity),Re.dfgLUT!==void 0&&(Re.dfgLUT.value=Bv()),Bn){if(Yt.setValue(N,"toneMappingExposure",L.toneMappingExposure),bt.needsLights&&kd(Re,ii),ft&&F.fog===!0&&ot.refreshFogUniforms(Re,ft),ot.refreshMaterialUniforms(Re,F,mt,Et,T.state.transmissionRenderTarget[x.id]),bt.needsLights&&bt.numLightProbeGrids>0){const ce=b;let we=0;for(const wn of T.state.lightProbeGridArray)wn.texture!==null&&(ce.textures[we]=wn.texture,ce.min[we]=wn.boundingBox.min,ce.max[we]=wn.boundingBox.max,ce.resolution[we]=wn.resolution,we++);for(const wn in ce)ce[wn].length=we;Re.probesSH.value=ce.textures,Re.probesMin.value=ce.min,Re.probesMax.value=ce.max,Re.probesResolution.value=ce.resolution}vr.upload(N,fl(bt),Re,Ot)}if(F.isShaderMaterial&&F.uniformsNeedUpdate===!0&&(vr.upload(N,fl(bt),Re,Ot),F.uniformsNeedUpdate=!1),F.isSpriteMaterial&&Yt.setValue(N,"center",B.center),Yt.setValue(N,"modelViewMatrix",B.modelViewMatrix),Yt.setValue(N,"normalMatrix",B.normalMatrix),Yt.setValue(N,"modelMatrix",B.matrixWorld),F.uniformsGroups!==void 0){const ce=F.uniformsGroups;for(let we=0,wn=ce.length;we<wn;we++){const gl=ce[we];Tt.update(gl,De),Tt.bind(gl,De)}}return De}function kd(x,I){x.ambientLightColor.needsUpdate=I,x.lightProbe.needsUpdate=I,x.sunLights.needsUpdate=I,x.sunLightShadows.needsUpdate=I,x.directionalLights.needsUpdate=I,x.directionalLightShadows.needsUpdate=I,x.pointLights.needsUpdate=I,x.pointLightShadows.needsUpdate=I,x.spotLights.needsUpdate=I,x.spotLightShadows.needsUpdate=I,x.rectAreaLights.needsUpdate=I,x.hemisphereLights.needsUpdate=I}function Od(x){return x.isMeshLambertMaterial||x.isMeshToonMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isShadowMaterial||x.isShaderMaterial&&x.lights===!0}this.getActiveCubeFace=function(){return Y},this.getActiveMipmapLevel=function(){return G},this.getRenderTarget=function(){return nt},this.setRenderTargetTextures=function(x,I,H){const F=Dt.get(x);F.__autoAllocateDepthBuffer=x.resolveDepthBuffer===!1,F.__autoAllocateDepthBuffer===!1&&(F.__useRenderToTexture=!1),Dt.get(x.texture).__webglTexture=I,Dt.get(x.depthTexture).__webglTexture=F.__autoAllocateDepthBuffer?void 0:H,F.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(x,I){const H=Dt.get(x);H.__webglFramebuffer=I,H.__useDefaultFramebuffer=I===void 0},this.setRenderTarget=function(x,I=0,H=0){nt=x,Y=I,G=H;let F=null,B=!1,ft=!1;if(x){const dt=Dt.get(x);if(dt.__useDefaultFramebuffer!==void 0){pt.bindFramebuffer(N.FRAMEBUFFER,dt.__webglFramebuffer),et.copy(x.viewport),xt.copy(x.scissor),Nt=x.scissorTest,pt.viewport(et),pt.scissor(xt),pt.setScissorTest(Nt),X=-1;return}else if(dt.__webglFramebuffer===void 0)Ot.setupRenderTarget(x);else if(dt.__hasExternalTextures)Ot.rebindTextures(x,Dt.get(x.texture).__webglTexture,Dt.get(x.depthTexture).__webglTexture);else if(x.depthBuffer){const zt=x.depthTexture;if(dt.__boundDepthTexture!==zt){if(zt!==null&&Dt.has(zt)&&(x.width!==zt.image.width||x.height!==zt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Ot.setupDepthRenderbuffer(x)}}const vt=x.texture;(vt.isData3DTexture||vt.isDataArrayTexture||vt.isCompressedArrayTexture)&&(ft=!0);const wt=Dt.get(x).__webglFramebuffer;x.isWebGLCubeRenderTarget?(Array.isArray(wt[I])?F=wt[I][H]:F=wt[I],B=!0):x.samples>0&&Ot.useMultisampledRTT(x)===!1?F=Dt.get(x).__webglMultisampledFramebuffer:Array.isArray(wt)?F=wt[H]:F=wt,et.copy(x.viewport),xt.copy(x.scissor),Nt=x.scissorTest}else et.copy(Rt).multiplyScalar(mt).floor(),xt.copy(jt).multiplyScalar(mt).floor(),Nt=Kt;if(H!==0&&(F=W),pt.bindFramebuffer(N.FRAMEBUFFER,F)&&pt.drawBuffers(x,F),pt.viewport(et),pt.scissor(xt),pt.setScissorTest(Nt),B){const dt=Dt.get(x.texture);N.framebufferTexture2D(N.FRAMEBUFFER,N.COLOR_ATTACHMENT0,N.TEXTURE_CUBE_MAP_POSITIVE_X+I,dt.__webglTexture,H)}else if(ft){const dt=I;for(let vt=0;vt<x.textures.length;vt++){const wt=Dt.get(x.textures[vt]);N.framebufferTextureLayer(N.FRAMEBUFFER,N.COLOR_ATTACHMENT0+vt,wt.__webglTexture,H,dt)}}else if(x!==null&&H!==0){const dt=Dt.get(x.texture);N.framebufferTexture2D(N.FRAMEBUFFER,N.COLOR_ATTACHMENT0,N.TEXTURE_2D,dt.__webglTexture,H)}X=-1};function ml(x){const I=Dt.get(x);return(I.__readFormat!==x.format||I.__readType!==x.type)&&(I.__readFormat=x.format,I.__readType=x.type,I.__formatReadable=ae.textureFormatReadable(x.format),I.__typeReadable=ae.textureTypeReadable(x.type)),I}this.readRenderTargetPixels=function(x,I,H,F,B,ft,St,dt=0){if(!(x&&x.isWebGLRenderTarget)){qt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let vt=Dt.get(x).__webglFramebuffer;if(x.isWebGLCubeRenderTarget&&St!==void 0&&(vt=vt[St],Array.isArray(vt)&&(vt=vt[0])),vt){pt.bindFramebuffer(N.FRAMEBUFFER,vt);try{const wt=x.textures[dt],zt=wt.format,Wt=wt.type;x.textures.length>1&&N.readBuffer(N.COLOR_ATTACHMENT0+dt);const Mt=ml(wt);if(Mt.__formatReadable===!1){qt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Mt.__typeReadable===!1){qt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}I>=0&&I<=x.width-F&&H>=0&&H<=x.height-B&&N.readPixels(I,H,F,B,rt.convert(zt),rt.convert(Wt),ft)}finally{const wt=nt!==null?Dt.get(nt).__webglFramebuffer:null;pt.bindFramebuffer(N.FRAMEBUFFER,wt)}}},this.readRenderTargetPixelsAsync=async function(x,I,H,F,B,ft,St,dt=0){if(!(x&&x.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let vt=Dt.get(x).__webglFramebuffer;if(x.isWebGLCubeRenderTarget&&St!==void 0&&(vt=vt[St],Array.isArray(vt)&&(vt=vt[0])),vt)if(I>=0&&I<=x.width-F&&H>=0&&H<=x.height-B){pt.bindFramebuffer(N.FRAMEBUFFER,vt);const wt=x.textures[dt],zt=wt.format,Wt=wt.type;x.textures.length>1&&N.readBuffer(N.COLOR_ATTACHMENT0+dt);const Mt=ml(wt);if(Mt.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Mt.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");const Xt=N.createBuffer();N.bindBuffer(N.PIXEL_PACK_BUFFER,Xt),N.bufferData(N.PIXEL_PACK_BUFFER,ft.byteLength,N.STREAM_READ),N.readPixels(I,H,F,B,rt.convert(zt),rt.convert(Wt),0),N.bindBuffer(N.PIXEL_PACK_BUFFER,null);const pe=nt!==null?Dt.get(nt).__webglFramebuffer:null;pt.bindFramebuffer(N.FRAMEBUFFER,pe);const se=N.fenceSync(N.SYNC_GPU_COMMANDS_COMPLETE,0);return N.flush(),await Xf(N,se,4),N.bindBuffer(N.PIXEL_PACK_BUFFER,Xt),N.getBufferSubData(N.PIXEL_PACK_BUFFER,0,ft),N.bindBuffer(N.PIXEL_PACK_BUFFER,null),N.deleteBuffer(Xt),N.deleteSync(se),ft}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(x,I=null,H=0){const F=Math.pow(2,-H),B=Math.floor(x.image.width*F),ft=Math.floor(x.image.height*F),St=I!==null?I.x:0,dt=I!==null?I.y:0;Ot.setTexture2D(x,0),N.copyTexSubImage2D(N.TEXTURE_2D,H,0,0,St,dt,B,ft),pt.unbindTexture()},this.copyTextureToTexture=function(x,I,H=null,F=null,B=0,ft=0){let St,dt,vt,wt,zt,Wt,Mt,Xt,pe;const se=x.isCompressedTexture?x.mipmaps[ft]:x.image;if(H!==null)St=H.max.x-H.min.x,dt=H.max.y-H.min.y,vt=H.isBox3?H.max.z-H.min.z:1,wt=H.min.x,zt=H.min.y,Wt=H.isBox3?H.min.z:0;else{const Yt=Math.pow(2,-B);St=Math.floor(se.width*Yt),dt=Math.floor(se.height*Yt),x.isDataArrayTexture?vt=se.depth:x.isData3DTexture?vt=Math.floor(se.depth*Yt):vt=1,wt=0,zt=0,Wt=0}F!==null?(Mt=F.x,Xt=F.y,pe=F.z):(Mt=0,Xt=0,pe=0);const ie=rt.convert(I.format),Pe=rt.convert(I.type);let bt;I.isData3DTexture?(Ot.setTexture3D(I,0),bt=N.TEXTURE_3D):I.isDataArrayTexture||I.isCompressedArrayTexture?(Ot.setTexture2DArray(I,0),bt=N.TEXTURE_2D_ARRAY):(Ot.setTexture2D(I,0),bt=N.TEXTURE_2D),pt.activeTexture(N.TEXTURE0),pt.pixelStorei(N.UNPACK_FLIP_Y_WEBGL,I.flipY),pt.pixelStorei(N.UNPACK_PREMULTIPLY_ALPHA_WEBGL,I.premultiplyAlpha),pt.pixelStorei(N.UNPACK_ALIGNMENT,I.unpackAlignment);const ke=pt.getParameter(N.UNPACK_ROW_LENGTH),Jt=pt.getParameter(N.UNPACK_IMAGE_HEIGHT),ni=pt.getParameter(N.UNPACK_SKIP_PIXELS),De=pt.getParameter(N.UNPACK_SKIP_ROWS),As=pt.getParameter(N.UNPACK_SKIP_IMAGES);pt.pixelStorei(N.UNPACK_ROW_LENGTH,se.width),pt.pixelStorei(N.UNPACK_IMAGE_HEIGHT,se.height),pt.pixelStorei(N.UNPACK_SKIP_PIXELS,wt),pt.pixelStorei(N.UNPACK_SKIP_ROWS,zt),pt.pixelStorei(N.UNPACK_SKIP_IMAGES,Wt);const Bn=x.isDataArrayTexture||x.isData3DTexture,ii=I.isDataArrayTexture||I.isData3DTexture;if(x.isDepthTexture){const Yt=Dt.get(x),Re=Dt.get(I),nn=Dt.get(Yt.__renderTarget),ce=Dt.get(Re.__renderTarget);pt.bindFramebuffer(N.READ_FRAMEBUFFER,nn.__webglFramebuffer),pt.bindFramebuffer(N.DRAW_FRAMEBUFFER,ce.__webglFramebuffer);for(let we=0;we<vt;we++)Bn&&(N.framebufferTextureLayer(N.READ_FRAMEBUFFER,N.COLOR_ATTACHMENT0,Dt.get(x).__webglTexture,B,Wt+we),N.framebufferTextureLayer(N.DRAW_FRAMEBUFFER,N.COLOR_ATTACHMENT0,Dt.get(I).__webglTexture,ft,pe+we)),N.blitFramebuffer(wt,zt,wt+St,zt+dt,Mt,Xt,Mt+St,Xt+dt,N.DEPTH_BUFFER_BIT,N.NEAREST);pt.bindFramebuffer(N.READ_FRAMEBUFFER,null),pt.bindFramebuffer(N.DRAW_FRAMEBUFFER,null)}else if(B!==0||x.isRenderTargetTexture||Dt.has(x)){const Yt=Dt.get(x),Re=Dt.get(I);pt.bindFramebuffer(N.READ_FRAMEBUFFER,P),pt.bindFramebuffer(N.DRAW_FRAMEBUFFER,V);for(let nn=0;nn<vt;nn++)Bn?N.framebufferTextureLayer(N.READ_FRAMEBUFFER,N.COLOR_ATTACHMENT0,Yt.__webglTexture,B,Wt+nn):N.framebufferTexture2D(N.READ_FRAMEBUFFER,N.COLOR_ATTACHMENT0,N.TEXTURE_2D,Yt.__webglTexture,B),ii?N.framebufferTextureLayer(N.DRAW_FRAMEBUFFER,N.COLOR_ATTACHMENT0,Re.__webglTexture,ft,pe+nn):N.framebufferTexture2D(N.DRAW_FRAMEBUFFER,N.COLOR_ATTACHMENT0,N.TEXTURE_2D,Re.__webglTexture,ft),B!==0?N.blitFramebuffer(wt,zt,wt+St,zt+dt,Mt,Xt,Mt+St,Xt+dt,N.COLOR_BUFFER_BIT,N.NEAREST):ii?N.copyTexSubImage3D(bt,ft,Mt,Xt,pe+nn,wt,zt,St,dt):N.copyTexSubImage2D(bt,ft,Mt,Xt,wt,zt,St,dt);pt.bindFramebuffer(N.READ_FRAMEBUFFER,null),pt.bindFramebuffer(N.DRAW_FRAMEBUFFER,null)}else ii?x.isDataTexture||x.isData3DTexture?N.texSubImage3D(bt,ft,Mt,Xt,pe,St,dt,vt,ie,Pe,se.data):I.isCompressedArrayTexture?N.compressedTexSubImage3D(bt,ft,Mt,Xt,pe,St,dt,vt,ie,se.data):N.texSubImage3D(bt,ft,Mt,Xt,pe,St,dt,vt,ie,Pe,se):x.isDataTexture?N.texSubImage2D(N.TEXTURE_2D,ft,Mt,Xt,St,dt,ie,Pe,se.data):x.isCompressedTexture?N.compressedTexSubImage2D(N.TEXTURE_2D,ft,Mt,Xt,se.width,se.height,ie,se.data):N.texSubImage2D(N.TEXTURE_2D,ft,Mt,Xt,St,dt,ie,Pe,se);pt.pixelStorei(N.UNPACK_ROW_LENGTH,ke),pt.pixelStorei(N.UNPACK_IMAGE_HEIGHT,Jt),pt.pixelStorei(N.UNPACK_SKIP_PIXELS,ni),pt.pixelStorei(N.UNPACK_SKIP_ROWS,De),pt.pixelStorei(N.UNPACK_SKIP_IMAGES,As),ft===0&&I.generateMipmaps===!0&&I.mipmapsAutoUpdate===!0&&N.generateMipmap(bt),pt.unbindTexture()},this.initRenderTarget=function(x){Dt.get(x).__webglFramebuffer===void 0&&Ot.setupRenderTarget(x)},this.initTexture=function(x){x.isCubeTexture?Ot.setTextureCube(x,0):x.isData3DTexture?Ot.setTexture3D(x,0):x.isDataArrayTexture||x.isCompressedArrayTexture?Ot.setTexture2DArray(x,0):Ot.setTexture2D(x,0),pt.unbindTexture()},this.resetState=function(){Y=0,G=0,nt=null,pt.reset(),lt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return hn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;const e=this.getContext();e.drawingBufferColorSpace=$t._getDrawingBufferColorSpace(t),e.unpackColorSpace=$t._getUnpackColorSpace()}}function Gv(i){const t=i.lastIndexOf("/");return t<0?"":i.slice(0,t)}function pd(i,t){return i?i.split("/").slice(0,t).join("/"):""}function wo(i,t,e){return Math.max(i,t)*Math.max(e,.25)}function Vv(i,t={}){const e=t.chunkDepth??2,n=t.maxChunk??4096,s=i.buildings,r=s.length,a=new Float32Array(r),o=new Float32Array(r),l=new Float32Array(r),c=new Float32Array(r),h=new Float32Array(r),d=new Array(r),u=new Array(r),f=new Map;let g=0,y=1/0,m=1/0,p=-1/0,S=-1/0;const A=new Map;for(let M=0;M<r;M++){const D=s[M];a[M]=D.x,o[M]=D.z,l[M]=D.w,c[M]=D.d,h[M]=D.height,d[M]=D.path,u[M]=D.district??Gv(D.path),f.set(D.path,M),D.height>g&&(g=D.height),y=Math.min(y,D.x-D.w/2),p=Math.max(p,D.x+D.w/2),m=Math.min(m,D.z-D.d/2),S=Math.max(S,D.z+D.d/2);const L=pd(u[M],e)||"(root)";let U=A.get(L);U||A.set(L,U=[]),U.push(M)}if(r===0){const M=i.bounds;y=M.min_x,m=M.min_z,p=M.max_x,S=M.max_z}const b=[],R=[...A.keys()].sort();for(const M of R){const D=A.get(M);for(const[L,U]of Wv(D,a,o,n))b.push(Xv(L?`${M}#${L}`:M,M,U,a,o,l,c,h))}const T=new Int32Array(r).fill(-1),_=new Int32Array(r).fill(-1);return b.forEach((M,D)=>M.order.forEach((L,U)=>{T[L]=D,_[L]=U})),{count:r,paths:d,x:a,z:o,w:l,d:c,h,district:u,byPath:f,chunks:b,chunkOf:T,slotOf:_,maxHeight:g,bounds:{minX:y,minZ:m,maxX:p,maxZ:S}}}function Wv(i,t,e,n){if(i.length<=n)return[["",i]];let s=1/0,r=-1/0,a=1/0,o=-1/0;for(const u of i)s=Math.min(s,t[u]),r=Math.max(r,t[u]),a=Math.min(a,e[u]),o=Math.max(o,e[u]);const l=Math.ceil(Math.sqrt(i.length/n)*1.5),c=(r-s)/l||1,h=(o-a)/l||1,d=new Map;for(const u of i){const f=Math.min(l-1,Math.floor((t[u]-s)/c)),y=Math.min(l-1,Math.floor((e[u]-a)/h))*l+f;let m=d.get(y);m||d.set(y,m=[]),m.push(u)}return[...d.keys()].sort((u,f)=>u-f).map(u=>[String(u),d.get(u)])}function Xv(i,t,e,n,s,r,a,o){const l=e.slice().sort((g,y)=>{const m=wo(r[g],a[g],o[g]);return wo(r[y],a[y],o[y])-m||g-y});let c=1/0,h=1/0,d=-1/0,u=-1/0,f=0;for(const g of l)c=Math.min(c,n[g]-r[g]/2),d=Math.max(d,n[g]+r[g]/2),h=Math.min(h,s[g]-a[g]/2),u=Math.max(u,s[g]+a[g]/2),f=Math.max(f,o[g]);return{key:i,district:t,order:Uint32Array.from(l),minX:c,minZ:h,maxX:d,maxZ:u,maxY:f}}const Xc={minPixels:1.5,viewportHeight:1080,fovDeg:50,minKeep:8};function $v(i){return i.chunks.map(t=>{const e=new Float32Array(t.order.length);return t.order.forEach((n,s)=>{e[s]=wo(i.w[n],i.d[n],i.h[n])}),e})}function Yv(i,t,e,n,s,r,a,o){const l=Math.max(n-i,0,i-s),c=Math.max(0-t,0,t-r),h=Math.max(a-e,0,e-o);return Math.hypot(l,c,h)}function qv(i,t,e){const n=i.length;if(e.minPixels<=0||t<=0)return n;const s=e.viewportHeight/2/Math.tan(e.fovDeg*Math.PI/360),r=e.minPixels*t/s;let a=0,o=n;for(;a<o;){const l=a+o>>>1;i[l]>=r?a=l+1:o=l}return Math.min(n,Math.max(a,e.minKeep))}class jv{constructor(t,e=8){w(this,"cell");w(this,"nx");w(this,"nz");w(this,"x0");w(this,"z0");w(this,"start");w(this,"items");this.index=t;const{minX:n,minZ:s,maxX:r,maxZ:a}=t.bounds,o=Math.max(r-n,.001),l=Math.max(a-s,.001),c=Math.max(1,Math.min(1<<20,Math.ceil(t.count/e)));this.cell=Math.sqrt(o*l/c)||1,this.nx=Math.max(1,Math.ceil(o/this.cell)),this.nz=Math.max(1,Math.ceil(l/this.cell)),this.x0=n,this.z0=s;const h=this.nx*this.nz,d=new Uint32Array(h+1);this.forEachCell((f,g)=>{d[g+1]++});for(let f=0;f<h;f++)d[f+1]+=d[f];this.start=d,this.items=new Uint32Array(d[h]);const u=d.slice(0,h);this.forEachCell((f,g)=>{this.items[u[g]++]=f})}cellRange(t){const e=this.index,n=this.clampX(Math.floor((e.x[t]-e.w[t]/2-this.x0)/this.cell)),s=this.clampX(Math.floor((e.x[t]+e.w[t]/2-this.x0)/this.cell)),r=this.clampZ(Math.floor((e.z[t]-e.d[t]/2-this.z0)/this.cell)),a=this.clampZ(Math.floor((e.z[t]+e.d[t]/2-this.z0)/this.cell));return[n,s,r,a]}forEachCell(t){for(let e=0;e<this.index.count;e++){const[n,s,r,a]=this.cellRange(e);for(let o=r;o<=a;o++)for(let l=n;l<=s;l++)t(e,o*this.nx+l)}}clampX(t){return Math.min(this.nx-1,Math.max(0,t))}clampZ(t){return Math.min(this.nz-1,Math.max(0,t))}hitBox(t,e,n=1){const s=this.index,r=s.w[t]/2,a=s.d[t]/2;return Kv(e,s.x[t]-r,s.x[t]+r,0,Math.max(s.h[t]*n,.05),s.z[t]-a,s.z[t]+a)}pick(t,e,n=1){const s=Math.max(this.index.maxHeight*n,.05),r=this.nx*this.cell,a=this.nz*this.cell;let o=0,l=1/0;const c=md(t,this.x0,this.x0+r,0,s,this.z0,this.z0+a);if(!c||([o,l]=c,o=Math.max(o,0),o>l))return null;const h=t.ox+t.dx*o,d=t.oz+t.dz*o;let u=this.clampX(Math.floor((h-this.x0)/this.cell)),f=this.clampZ(Math.floor((d-this.z0)/this.cell));const g=t.dx>0?1:-1,y=t.dz>0?1:-1,m=(M,D,L)=>L+(D>0?M+1:M)*this.cell;let p=t.dx!==0?(m(u,g,this.x0)-t.ox)/t.dx:1/0,S=t.dz!==0?(m(f,y,this.z0)-t.oz)/t.dz:1/0;const A=t.dx!==0?this.cell/Math.abs(t.dx):1/0,b=t.dz!==0?this.cell/Math.abs(t.dz):1/0;let R=1/0,T=-1,_=o;for(let M=0;M<this.nx+this.nz+2&&!(_>R||_>l);M++){const D=f*this.nx+u;for(let L=this.start[D];L<this.start[D+1];L++){const U=this.items[L],O=this.hitBox(U,t,n);O>=0&&(O<R||O===R&&U<T)&&(!e||e(U))&&(R=O,T=U)}if(p<S){if(_=p,p+=A,u+=g,u<0||u>=this.nx)break}else if(_=S,S+=b,f+=y,f<0||f>=this.nz)break}return T<0?null:{index:T,t:R,point:[t.ox+t.dx*R,t.oy+t.dy*R,t.oz+t.dz*R]}}pickBrute(t,e){let n=1/0,s=-1;for(let r=0;r<this.index.count;r++){const a=this.hitBox(r,t);a>=0&&(a<n||a===n&&r<s)&&(!e||e(r))&&(n=a,s=r)}return s<0?null:{index:s,t:n,point:[t.ox+t.dx*n,t.oy+t.dy*n,t.oz+t.dz*n]}}}function md(i,t,e,n,s,r,a){let o=-1/0,l=1/0;const c=[[i.ox,i.dx,t,e],[i.oy,i.dy,n,s],[i.oz,i.dz,r,a]];for(const[h,d,u,f]of c){if(d===0){if(h<u||h>f)return null;continue}let g=(u-h)/d,y=(f-h)/d;if(g>y&&([g,y]=[y,g]),o=Math.max(o,g),l=Math.min(l,y),o>l)return null}return[o,l]}function Kv(i,t,e,n,s,r,a){const o=md(i,t,e,n,s,r,a);return!o||o[1]<0?-1:Math.max(o[0],0)}function ue(i){return ch(mn(i))}function Zv(i,t=Ge()){return ch(t.subsystem[Io(i)])}function lb(i,t=Ge()){return t.subsystem[Io(i)]}function $n(i=Ge()){const t=i.scene;return{background:ue(t.background),plotFrom:ue(t.plotFrom),plotTo:ue(t.plotTo),hover:ue(t.hover),selection:ue(t.selection),district:ue(t.district),sky:ue(t.sky),ground:ue(t.ground),sun:t.sun,hemi:t.hemi,jitter:t.jitter}}function cb(i=Ge()){const t=i.scene;return{background:mn(t.background),plotFrom:mn(t.plotFrom),plotTo:mn(t.plotTo),hover:mn(t.hover),selection:mn(t.selection),district:mn(t.district),label:mn(t.label),labelStrong:mn(t.labelStrong),labelBg:typeof t.labelBg=="string"?mn(t.labelBg):i.color["surface-glass"]}}function gd(i,t,e){const n=(r,a)=>r>>a&255,s=r=>Math.round(n(i,r)+(n(t,r)-n(i,r))*e);return s(16)<<16|s(8)<<8|s(0)}function hb(i){return"#"+i.toString(16).padStart(6,"0")}const Fi=.05;function Jv(i){let t=2166136261;for(let e=0;e<i.length;e++)t=Math.imul(t^i.charCodeAt(e),16777619);return t>>>0}function Qv(i){const t=i.getIndex(),e=Array.from(t.array).filter((n,s)=>s<18||s>=24);i.setIndex(e),i.clearGroups(),i.addGroup(0,e.length,0)}const hi={history:10,context:20,config:30};class $c{constructor(t,e={}){w(this,"layout");w(this,"index");w(this,"root",new yn);w(this,"chunkMeshes",[]);w(this,"plots");w(this,"hoverMarker");w(this,"selectMarker");w(this,"districtMarker");w(this,"picker");w(this,"prom");w(this,"visible");w(this,"baseColors");w(this,"geometry");w(this,"material");w(this,"hovered",-1);w(this,"selected",-1);w(this,"selectedDistrict",-1);w(this,"districtByPath",new Map);w(this,"topCache",new Map);w(this,"baseOpt");w(this,"tints",new Map);this.layout=t,t.districts.forEach((o,l)=>this.districtByPath.set(o.path,l)),this.index=Vv(t,e),this.root.name="T4.city";const n=this.index;this.geometry=new dn(1,1,1),this.geometry.translate(0,.5,0),Qv(this.geometry),this.material=new yo({color:16777215}),this.baseColors=new Float32Array(n.count*3),this.baseOpt=e.baseColor,this.computeBaseColors();const s=new yn;s.name="T4.buildings",n.chunks.forEach((o,l)=>{const c=new Cr(this.geometry,this.material,o.order.length);c.name=`T4.chunk:${o.key}`,c.instanceMatrix.setUsage(Gf),c.instanceColor=new Rr(new Float32Array(o.order.length*3),3),c.userData={chunk:l},this.chunkMeshes.push(c),s.add(c)}),this.writeAllMatrices(),this.resetColors(),this.prom=$v(n),this.visible=new Int32Array(n.chunks.length).map((o,l)=>n.chunks[l].order.length),this.plots=this.makePlots(),this.picker=new jv(n),this.hoverMarker=new En(this.geometry,new Zo({color:$n().hover,transparent:!0,opacity:.55,depthWrite:!1})),this.hoverMarker.name="T4.hover",this.hoverMarker.visible=!1,this.hoverMarker.renderOrder=10;const r=new pc(new dn(1,1,1).translate(0,.5,0));this.selectMarker=new xo(r,new Es({color:$n().selection,depthTest:!1})),this.selectMarker.name="T4.selection",this.selectMarker.visible=!1,this.selectMarker.renderOrder=11;const a=new pc(new dn(1,1,1).translate(.5,.5,.5));this.districtMarker=new xo(a,new Es({color:$n().district,depthTest:!1})),this.districtMarker.name="T4.districtSelection",this.districtMarker.visible=!1,this.districtMarker.renderOrder=11,this.root.add(this.plots,s,this.hoverMarker,this.selectMarker,this.districtMarker)}districtIndexOf(t){return this.districtByPath.get(t)??-1}districtAt(t,e){let n=-1,s=0;const r=this.layout.districts;for(let a=0;a<r.length;a++){const o=r[a];o.depth>s&&t>=o.x&&t<=o.x+o.w&&e>=o.z&&e<=o.z+o.d&&(n=a,s=o.depth)}return n}setSelectedDistrict(t){const e=this.layout.districts[t];if(this.selectedDistrict=e?t:-1,this.districtMarker.visible=!!e,!e)return;const n=.02*e.depth;this.districtMarker.position.set(e.x,0,e.z),this.districtMarker.scale.set(e.w,Math.max(n,.05)+.3,e.d)}topDistrict(t){const e=this.index.district[t];let n=this.topCache.get(e);return n===void 0&&this.topCache.set(e,n=this.findTop(t)),n}findTop(t){let e=this.index.district[t];for(;;){const n=this.districtByPath.get(e);if(n!==void 0&&this.layout.districts[n].depth<=1)return e;const s=e.lastIndexOf("/");if(s<0)return pd(this.index.district[t]||this.index.paths[t],1);e=e.slice(0,s)}}defaultColor(t,e=new Pt){const n=this.topDistrict(t);e.set(Zv(n));const s=(Jv(this.index.district[t])%17-8)/8*$n().jitter;return e.offsetHSL(0,0,s),e}computeBaseColors(){const t=this.index,e=new Pt;for(let n=0;n<t.count;n++)this.baseOpt?e.set(this.baseOpt(n,t.paths[n])):this.defaultColor(n,e),this.baseColors[n*3]=e.r,this.baseColors[n*3+1]=e.g,this.baseColors[n*3+2]=e.b}applyTheme(){this.computeBaseColors(),this.composeTints(),this.paintPlots(this.plots);const t=$n();this.hoverMarker.material.color.setHex(t.hover),this.selectMarker.material.color.setHex(t.selection),this.districtMarker.material.color.setHex(t.district)}indexOf(t){return this.index.byPath.get(t)??-1}writeMatrix(t){const e=this.index,s=this.chunkMeshes[e.chunkOf[t]].instanceMatrix.array,r=e.slotOf[t]*16;s.fill(0,r,r+16),s[r]=e.w[t],s[r+5]=Math.max(e.h[t],Fi),s[r+10]=e.d[t],s[r+12]=e.x[t],s[r+14]=e.z[t],s[r+15]=1}writeAllMatrices(){for(let t=0;t<this.index.count;t++)this.writeMatrix(t);for(const t of this.chunkMeshes)t.instanceMatrix.needsUpdate=!0,t.computeBoundingBox(),t.computeBoundingSphere()}setColor(t,e){if(t<0||t>=this.index.count)return;const n=e instanceof Pt?e:new Pt(e),s=this.chunkMeshes[this.index.chunkOf[t]],r=s.instanceColor.array,a=this.index.slotOf[t]*3;r[a]=n.r,r[a+1]=n.g,r[a+2]=n.b,s.instanceColor.needsUpdate=!0}setColors(t){const e=new Pt,n=this.index;for(let s=0;s<n.count;s++){const r=t(s,n.paths[s]);r==null?e.setRGB(this.baseColors[s*3],this.baseColors[s*3+1],this.baseColors[s*3+2]):e.set(r);const a=this.chunkMeshes[n.chunkOf[s]].instanceColor.array,o=n.slotOf[s]*3;a[o]=e.r,a[o+1]=e.g,a[o+2]=e.b}for(const s of this.chunkMeshes)s.instanceColor.needsUpdate=!0}getColor(t,e=new Pt){const n=this.chunkMeshes[this.index.chunkOf[t]].instanceColor.array,s=this.index.slotOf[t]*3;return e.setRGB(n[s],n[s+1],n[s+2])}resetColors(){this.tints.clear(),this.setColors(()=>null)}setTint(t,e,n){if(n)this.tints.set(t,{id:t,priority:e,fn:n});else if(!this.tints.delete(t))return;this.composeTints()}hasTint(t){return this.tints.has(t)}tintOrder(){return[...this.tints.values()].sort((t,e)=>t.priority-e.priority||(t.id<e.id?-1:1)).map(t=>t.id)}composeTints(){const t=this.tintOrder().map(r=>this.tints.get(r)),e=new Pt,n=new Pt,s=this.index;for(let r=0;r<s.count;r++){e.setRGB(this.baseColors[r*3],this.baseColors[r*3+1],this.baseColors[r*3+2]);for(const l of t){const c=l.fn(r,s.paths[r],e,n);c!=null&&e.set(c)}const a=this.chunkMeshes[s.chunkOf[r]].instanceColor.array,o=s.slotOf[r]*3;a[o]=e.r,a[o+1]=e.g,a[o+2]=e.b}for(const r of this.chunkMeshes)r.instanceColor.needsUpdate=!0}setHeights(t){const e=this.index;let n=0;for(let s=0;s<e.count;s++){const r=t(s,e.paths[s],e.h[s]);r!=null&&Number.isFinite(r)&&(e.h[s]=Math.max(0,r)),n=Math.max(n,e.h[s])}e.maxHeight=n,e.chunks.forEach(s=>{s.maxY=0,s.order.forEach(r=>{s.maxY=Math.max(s.maxY,e.h[r])})}),this.writeAllMatrices(),this.refreshMarkers()}updateLod(t,e){let n=0;return this.index.chunks.forEach((s,r)=>{const a=Yv(t.x,t.y,t.z,s.minX,s.maxX,s.maxY,s.minZ,s.maxZ),o=qv(this.prom[r],a,e);this.visible[r]=o,this.chunkMeshes[r].count=o,n+=o}),n}isDrawn(t){const e=this.index.chunkOf[t];return e>=0&&this.index.slotOf[t]<this.visible[e]&&this.chunkMeshes[e].visible}pickRay(t,e){return this.picker.pick(t,n=>this.isDrawn(n)&&(!e||e(n)))}setHovered(t){this.hovered=t>=0&&t<this.index.count?t:-1,this.refreshMarkers()}setSelected(t){this.selected=t>=0&&t<this.index.count?t:-1,this.refreshMarkers()}refreshMarkers(){this.placeMarker(this.hoverMarker,this.hovered,1.04),this.placeMarker(this.selectMarker,this.selected,1.08)}placeMarker(t,e,n){if(t.visible=e>=0,e<0)return;const s=this.index;t.position.set(s.x[e],0,s.z[e]),t.scale.set(s.w[e]*n,Math.max(s.h[e],Fi)*n+.02,s.d[e]*n)}roofOf(t,e=new k){const n=this.index;return e.set(n.x[t],Math.max(n.h[t],Fi),n.z[t])}boxOf(t,e=new Fn){const n=this.index;return e.min.set(n.x[t]-n.w[t]/2,0,n.z[t]-n.d[t]/2),e.max.set(n.x[t]+n.w[t]/2,Math.max(n.h[t],Fi),n.z[t]+n.d[t]/2),e}makePlots(){const t=this.layout.districts,e=new dn(1,1,1).translate(.5,-.5,.5),n=new yo({color:16777215}),s=new Cr(e,n,Math.max(t.length,1));s.name="T4.plots",s.count=t.length;const r=new Zt;return t.forEach((a,o)=>{const l=.02*a.depth;r.makeScale(a.w,.02+l,a.d).setPosition(a.x,l,a.z),s.setMatrixAt(o,r)}),this.paintPlots(s),s.instanceMatrix.needsUpdate=!0,s.computeBoundingSphere(),s}paintPlots(t){const e=$n(),n=new Pt;this.layout.districts.forEach((s,r)=>{n.setHex(gd(e.plotFrom,e.plotTo,Math.min(s.depth,5)/5)),t.setColorAt(r,n)}),t.instanceColor&&(t.instanceColor.needsUpdate=!0)}dispose(){this.geometry.dispose(),this.material.dispose(),this.plots.geometry.dispose(),this.plots.material.dispose(),this.hoverMarker.material.dispose(),this.selectMarker.geometry.dispose(),this.districtMarker.geometry.dispose(),this.districtMarker.material.dispose(),this.selectMarker.material.dispose();for(const t of this.chunkMeshes)t.dispose();this.plots.dispose(),this.root.removeFromParent()}}const Yc={type:"change"},tl={type:"start"},_d={type:"end"},ar=new Nr,qc=new gn,tx=Math.cos(70*lp.DEG2RAD),ve=new k,He=2*Math.PI,Qt={NONE:-1,ROTATE:0,DOLLY:1,PAN:2,TOUCH_ROTATE:3,TOUCH_PAN:4,TOUCH_DOLLY_PAN:5,TOUCH_DOLLY_ROTATE:6},Ta=1e-6;class ex extends Yp{constructor(t,e=null){super(t,e),this.state=Qt.NONE,this.target=new k,this.cursor=new k,this.minDistance=0,this.maxDistance=1/0,this.minZoom=0,this.maxZoom=1/0,this.minTargetRadius=0,this.maxTargetRadius=1/0,this.minPolarAngle=0,this.maxPolarAngle=Math.PI,this.minAzimuthAngle=-1/0,this.maxAzimuthAngle=1/0,this.enableDamping=!1,this.dampingFactor=.05,this.enableZoom=!0,this.zoomSpeed=1,this.enableRotate=!0,this.rotateSpeed=1,this.keyRotateSpeed=1,this.enablePan=!0,this.panSpeed=1,this.screenSpacePanning=!0,this.keyPanSpeed=7,this.zoomToCursor=!1,this.autoRotate=!1,this.autoRotateSpeed=2,this.keys={LEFT:"ArrowLeft",UP:"ArrowUp",RIGHT:"ArrowRight",BOTTOM:"ArrowDown"},this.mouseButtons={LEFT:In.ROTATE,MIDDLE:In.DOLLY,RIGHT:In.PAN},this.touches={ONE:vn.ROTATE,TWO:vn.DOLLY_PAN},this.target0=this.target.clone(),this.position0=this.object.position.clone(),this.zoom0=this.object.zoom,this._cursorStyle="auto",this._domElementKeyEvents=null,this._lastPosition=new k,this._lastQuaternion=new Zn,this._lastTargetPosition=new k,this._quat=new Zn().setFromUnitVectors(t.up,new k(0,1,0)),this._quatInverse=this._quat.clone().invert(),this._spherical=new Mc,this._sphericalDelta=new Mc,this._scale=1,this._panOffset=new k,this._rotateStart=new At,this._rotateEnd=new At,this._rotateDelta=new At,this._panStart=new At,this._panEnd=new At,this._panDelta=new At,this._dollyStart=new At,this._dollyEnd=new At,this._dollyDelta=new At,this._dollyDirection=new k,this._mouse=new At,this._performCursorZoom=!1,this._pointers=[],this._pointerPositions={},this._controlActive=!1,this._onPointerMove=ix.bind(this),this._onPointerDown=nx.bind(this),this._onPointerUp=sx.bind(this),this._onContextMenu=dx.bind(this),this._onMouseWheel=ox.bind(this),this._onKeyDown=lx.bind(this),this._onTouchStart=cx.bind(this),this._onTouchMove=hx.bind(this),this._onMouseDown=rx.bind(this),this._onMouseMove=ax.bind(this),this._interceptControlDown=ux.bind(this),this._interceptControlUp=fx.bind(this),this.domElement!==null&&this.connect(this.domElement),this.update()}set cursorStyle(t){this._cursorStyle=t,t==="grab"?this.domElement.style.cursor="grab":this.domElement.style.cursor="auto"}get cursorStyle(){return this._cursorStyle}connect(t){super.connect(t),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointercancel",this._onPointerUp),this.domElement.addEventListener("contextmenu",this._onContextMenu),this.domElement.addEventListener("wheel",this._onMouseWheel,{passive:!1}),this.domElement.ownerDocument.addEventListener("keydown",this._interceptControlDown,{passive:!0,capture:!0}),this.domElement.style.touchAction="none"}disconnect(){this.state=Qt.NONE,this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.domElement.removeEventListener("pointercancel",this._onPointerUp),this.domElement.removeEventListener("wheel",this._onMouseWheel),this.domElement.removeEventListener("contextmenu",this._onContextMenu),this.stopListenToKeyEvents(),this.domElement.ownerDocument.removeEventListener("keydown",this._interceptControlDown,{capture:!0}),this.domElement.ownerDocument.removeEventListener("keyup",this._interceptControlUp,{capture:!0}),this._controlActive=!1,this._pointers.length=0,this._pointerPositions={},this.domElement.style.touchAction="",this.domElement.style.cursor="auto"}dispose(){this.disconnect()}getPolarAngle(){return this._spherical.phi}getAzimuthalAngle(){return this._spherical.theta}getDistance(){return this.object.position.distanceTo(this.target)}listenToKeyEvents(t){t.addEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=t}stopListenToKeyEvents(){this._domElementKeyEvents!==null&&(this._domElementKeyEvents.removeEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=null)}saveState(){this.target0.copy(this.target),this.position0.copy(this.object.position),this.zoom0=this.object.zoom}reset(){this.target.copy(this.target0),this.object.position.copy(this.position0),this.object.zoom=this.zoom0,this.object.updateProjectionMatrix(),this.dispatchEvent(Yc),this.update(),this.state=Qt.NONE}pan(t,e){this._pan(t,e),this.update()}dollyIn(t){this._dollyIn(t),this.update()}dollyOut(t){this._dollyOut(t),this.update()}rotateLeft(t){this._rotateLeft(t),this.update()}rotateUp(t){this._rotateUp(t),this.update()}update(t=null){const e=this.object.position;ve.copy(e).sub(this.target),ve.applyQuaternion(this._quat),this._spherical.setFromVector3(ve),this.autoRotate&&this.state===Qt.NONE&&this._rotateLeft(this._getAutoRotationAngle(t)),this.enableDamping?(this._spherical.theta+=this._sphericalDelta.theta*this.dampingFactor,this._spherical.phi+=this._sphericalDelta.phi*this.dampingFactor):(this._spherical.theta+=this._sphericalDelta.theta,this._spherical.phi+=this._sphericalDelta.phi);let n=this.minAzimuthAngle,s=this.maxAzimuthAngle;isFinite(n)&&isFinite(s)&&(n<-Math.PI?n+=He:n>Math.PI&&(n-=He),s<-Math.PI?s+=He:s>Math.PI&&(s-=He),n<=s?this._spherical.theta=Math.max(n,Math.min(s,this._spherical.theta)):this._spherical.theta=this._spherical.theta>(n+s)/2?Math.max(n,this._spherical.theta):Math.min(s,this._spherical.theta)),this._spherical.phi=Math.max(this.minPolarAngle,Math.min(this.maxPolarAngle,this._spherical.phi)),this._spherical.makeSafe(),this.enableDamping===!0?this.target.addScaledVector(this._panOffset,this.dampingFactor):this.target.add(this._panOffset),this.target.sub(this.cursor),this.target.clampLength(this.minTargetRadius,this.maxTargetRadius),this.target.add(this.cursor);let r=!1;if(this.zoomToCursor&&this._performCursorZoom||this.object.isOrthographicCamera)this._spherical.radius=this._clampDistance(this._spherical.radius);else{const a=this._spherical.radius;this._spherical.radius=this._clampDistance(this._spherical.radius*this._scale),r=a!=this._spherical.radius}if(ve.setFromSpherical(this._spherical),ve.applyQuaternion(this._quatInverse),e.copy(this.target).add(ve),this.object.lookAt(this.target),this.enableDamping===!0?(this._sphericalDelta.theta*=1-this.dampingFactor,this._sphericalDelta.phi*=1-this.dampingFactor,this._panOffset.multiplyScalar(1-this.dampingFactor)):(this._sphericalDelta.set(0,0,0),this._panOffset.set(0,0,0)),this.zoomToCursor&&this._performCursorZoom){let a=null;if(this.object.isPerspectiveCamera){const o=ve.length();a=this._clampDistance(o*this._scale);const l=o-a;this.object.position.addScaledVector(this._dollyDirection,l),this.object.updateMatrixWorld(),r=!!l}else if(this.object.isOrthographicCamera){const o=new k(this._mouse.x,this._mouse.y,0);o.unproject(this.object);const l=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),this.object.updateProjectionMatrix(),r=l!==this.object.zoom;const c=new k(this._mouse.x,this._mouse.y,0);c.unproject(this.object),this.object.position.sub(c).add(o),this.object.updateMatrixWorld(),a=ve.length()}else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."),this.zoomToCursor=!1;a!==null&&(this.screenSpacePanning?this.target.set(0,0,-1).transformDirection(this.object.matrix).multiplyScalar(a).add(this.object.position):(ar.origin.copy(this.object.position),ar.direction.set(0,0,-1).transformDirection(this.object.matrix),Math.abs(this.object.up.dot(ar.direction))<tx?this.object.lookAt(this.target):(qc.setFromNormalAndCoplanarPoint(this.object.up,this.target),ar.intersectPlane(qc,this.target))))}else if(this.object.isOrthographicCamera){const a=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),a!==this.object.zoom&&(this.object.updateProjectionMatrix(),r=!0)}return this._scale=1,this._performCursorZoom=!1,r||this._lastPosition.distanceToSquared(this.object.position)>Ta||8*(1-this._lastQuaternion.dot(this.object.quaternion))>Ta||this._lastTargetPosition.distanceToSquared(this.target)>Ta?(this.dispatchEvent(Yc),this._lastPosition.copy(this.object.position),this._lastQuaternion.copy(this.object.quaternion),this._lastTargetPosition.copy(this.target),!0):!1}_getAutoRotationAngle(t){return t!==null?He/60*this.autoRotateSpeed*t:He/60/60*this.autoRotateSpeed}_getZoomScale(t){const e=Math.abs(t*.01);return Math.pow(.95,this.zoomSpeed*e)}_rotateLeft(t){this._sphericalDelta.theta-=t}_rotateUp(t){this._sphericalDelta.phi-=t}_panLeft(t,e){ve.setFromMatrixColumn(e,0),ve.multiplyScalar(-t),this._panOffset.add(ve)}_panUp(t,e){this.screenSpacePanning===!0?ve.setFromMatrixColumn(e,1):(ve.setFromMatrixColumn(e,0),ve.crossVectors(this.object.up,ve)),ve.multiplyScalar(t),this._panOffset.add(ve)}_pan(t,e){const n=this.domElement;if(this.object.isPerspectiveCamera){const s=this.object.position;ve.copy(s).sub(this.target);let r=ve.length();r*=Math.tan(this.object.fov/2*Math.PI/180),this._panLeft(2*t*r/n.clientHeight,this.object.matrix),this._panUp(2*e*r/n.clientHeight,this.object.matrix)}else this.object.isOrthographicCamera?(this._panLeft(t*(this.object.right-this.object.left)/this.object.zoom/n.clientWidth,this.object.matrix),this._panUp(e*(this.object.top-this.object.bottom)/this.object.zoom/n.clientHeight,this.object.matrix)):(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."),this.enablePan=!1)}_dollyOut(t){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale/=t:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_dollyIn(t){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale*=t:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_updateZoomParameters(t,e){if(!this.zoomToCursor)return;this._performCursorZoom=!0;const n=this.domElement.getBoundingClientRect(),s=t-n.left,r=e-n.top,a=n.width,o=n.height;this._mouse.x=s/a*2-1,this._mouse.y=-(r/o)*2+1,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize()}_clampDistance(t){return Math.max(this.minDistance,Math.min(this.maxDistance,t))}_handleMouseDownRotate(t){this._rotateStart.set(t.clientX,t.clientY)}_handleMouseDownDolly(t){this._updateZoomParameters(t.clientX,t.clientY),this._dollyStart.set(t.clientX,t.clientY)}_handleMouseDownPan(t){this._panStart.set(t.clientX,t.clientY)}_handleMouseMoveRotate(t){this._rotateEnd.set(t.clientX,t.clientY),this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);const e=this.domElement;this._rotateLeft(He*this._rotateDelta.x/e.clientHeight),this._rotateUp(He*this._rotateDelta.y/e.clientHeight),this._rotateStart.copy(this._rotateEnd),this.update()}_handleMouseMoveDolly(t){this._dollyEnd.set(t.clientX,t.clientY),this._dollyDelta.subVectors(this._dollyEnd,this._dollyStart),this._dollyDelta.y>0?this._dollyOut(this._getZoomScale(this._dollyDelta.y)):this._dollyDelta.y<0&&this._dollyIn(this._getZoomScale(this._dollyDelta.y)),this._dollyStart.copy(this._dollyEnd),this.zoomToCursor&&(this._performCursorZoom=!0,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize()),this.update()}_handleMouseMovePan(t){this._panEnd.set(t.clientX,t.clientY),this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd),this.update()}_handleMouseWheel(t){this._updateZoomParameters(t.clientX,t.clientY),t.deltaY<0?this._dollyIn(this._getZoomScale(t.deltaY)):t.deltaY>0&&this._dollyOut(this._getZoomScale(t.deltaY)),this.update()}_handleKeyDown(t){let e=!1;switch(t.code){case this.keys.UP:t.ctrlKey||t.metaKey||t.shiftKey?this.enableRotate&&this._rotateUp(He*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,this.keyPanSpeed),e=!0;break;case this.keys.BOTTOM:t.ctrlKey||t.metaKey||t.shiftKey?this.enableRotate&&this._rotateUp(-He*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,-this.keyPanSpeed),e=!0;break;case this.keys.LEFT:t.ctrlKey||t.metaKey||t.shiftKey?this.enableRotate&&this._rotateLeft(He*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(this.keyPanSpeed,0),e=!0;break;case this.keys.RIGHT:t.ctrlKey||t.metaKey||t.shiftKey?this.enableRotate&&this._rotateLeft(-He*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(-this.keyPanSpeed,0),e=!0;break}e&&(t.preventDefault(),this.update())}_handleTouchStartRotate(t){if(this._pointers.length===1)this._rotateStart.set(t.pageX,t.pageY);else{const e=this._getSecondPointerPosition(t),n=.5*(t.pageX+e.x),s=.5*(t.pageY+e.y);this._rotateStart.set(n,s)}}_handleTouchStartPan(t){if(this._pointers.length===1)this._panStart.set(t.pageX,t.pageY);else{const e=this._getSecondPointerPosition(t),n=.5*(t.pageX+e.x),s=.5*(t.pageY+e.y);this._panStart.set(n,s)}}_handleTouchStartDolly(t){const e=this._getSecondPointerPosition(t),n=t.pageX-e.x,s=t.pageY-e.y,r=Math.sqrt(n*n+s*s);this._dollyStart.set(0,r)}_handleTouchStartDollyPan(t){this.enableZoom&&this._handleTouchStartDolly(t),this.enablePan&&this._handleTouchStartPan(t)}_handleTouchStartDollyRotate(t){this.enableZoom&&this._handleTouchStartDolly(t),this.enableRotate&&this._handleTouchStartRotate(t)}_handleTouchMoveRotate(t){if(this._pointers.length==1)this._rotateEnd.set(t.pageX,t.pageY);else{const n=this._getSecondPointerPosition(t),s=.5*(t.pageX+n.x),r=.5*(t.pageY+n.y);this._rotateEnd.set(s,r)}this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);const e=this.domElement;this._rotateLeft(He*this._rotateDelta.x/e.clientHeight),this._rotateUp(He*this._rotateDelta.y/e.clientHeight),this._rotateStart.copy(this._rotateEnd)}_handleTouchMovePan(t){if(this._pointers.length===1)this._panEnd.set(t.pageX,t.pageY);else{const e=this._getSecondPointerPosition(t),n=.5*(t.pageX+e.x),s=.5*(t.pageY+e.y);this._panEnd.set(n,s)}this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd)}_handleTouchMoveDolly(t){const e=this._getSecondPointerPosition(t),n=t.pageX-e.x,s=t.pageY-e.y,r=Math.sqrt(n*n+s*s);this._dollyEnd.set(0,r),this._dollyDelta.set(0,Math.pow(this._dollyEnd.y/this._dollyStart.y,this.zoomSpeed)),this._dollyOut(this._dollyDelta.y),this._dollyStart.copy(this._dollyEnd);const a=(t.pageX+e.x)*.5,o=(t.pageY+e.y)*.5;this._updateZoomParameters(a,o)}_handleTouchMoveDollyPan(t){this.enableZoom&&this._handleTouchMoveDolly(t),this.enablePan&&this._handleTouchMovePan(t)}_handleTouchMoveDollyRotate(t){this.enableZoom&&this._handleTouchMoveDolly(t),this.enableRotate&&this._handleTouchMoveRotate(t)}_addPointer(t){this._pointers.push(t.pointerId)}_removePointer(t){delete this._pointerPositions[t.pointerId];for(let e=0;e<this._pointers.length;e++)if(this._pointers[e]==t.pointerId){this._pointers.splice(e,1);return}}_isTrackingPointer(t){for(let e=0;e<this._pointers.length;e++)if(this._pointers[e]==t.pointerId)return!0;return!1}_trackPointer(t){let e=this._pointerPositions[t.pointerId];e===void 0&&(e=new At,this._pointerPositions[t.pointerId]=e),e.set(t.pageX,t.pageY)}_getSecondPointerPosition(t){const e=t.pointerId===this._pointers[0]?this._pointers[1]:this._pointers[0];return this._pointerPositions[e]}_customWheelEvent(t){const e=t.deltaMode,n={clientX:t.clientX,clientY:t.clientY,deltaY:t.deltaY};switch(e){case 1:n.deltaY*=16;break;case 2:n.deltaY*=100;break}return t.ctrlKey&&!this._controlActive&&(n.deltaY*=10),n}}function nx(i){this.enabled!==!1&&(this._pointers.length===0&&(this.domElement.setPointerCapture(i.pointerId),this.domElement.ownerDocument.addEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.addEventListener("pointerup",this._onPointerUp)),!this._isTrackingPointer(i)&&(this._addPointer(i),i.pointerType==="touch"?this._onTouchStart(i):this._onMouseDown(i),this._cursorStyle==="grab"&&(this.domElement.style.cursor="grabbing")))}function ix(i){this.enabled!==!1&&(i.pointerType==="touch"?this._onTouchMove(i):this._onMouseMove(i))}function sx(i){switch(this._removePointer(i),this._pointers.length){case 0:this.domElement.releasePointerCapture(i.pointerId),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.dispatchEvent(_d),this.state=Qt.NONE,this._cursorStyle==="grab"&&(this.domElement.style.cursor="grab");break;case 1:const t=this._pointers[0],e=this._pointerPositions[t];this._onTouchStart({pointerId:t,pageX:e.x,pageY:e.y});break}}function rx(i){let t;switch(i.button){case 0:t=this.mouseButtons.LEFT;break;case 1:t=this.mouseButtons.MIDDLE;break;case 2:t=this.mouseButtons.RIGHT;break;default:t=-1}switch(t){case In.DOLLY:if(this.enableZoom===!1)return;this._handleMouseDownDolly(i),this.state=Qt.DOLLY;break;case In.ROTATE:if(i.ctrlKey||i.metaKey||i.shiftKey){if(this.enablePan===!1)return;this._handleMouseDownPan(i),this.state=Qt.PAN}else{if(this.enableRotate===!1)return;this._handleMouseDownRotate(i),this.state=Qt.ROTATE}break;case In.PAN:if(i.ctrlKey||i.metaKey||i.shiftKey){if(this.enableRotate===!1)return;this._handleMouseDownRotate(i),this.state=Qt.ROTATE}else{if(this.enablePan===!1)return;this._handleMouseDownPan(i),this.state=Qt.PAN}break;default:this.state=Qt.NONE}this.state!==Qt.NONE&&this.dispatchEvent(tl)}function ax(i){switch(this.state){case Qt.ROTATE:if(this.enableRotate===!1)return;this._handleMouseMoveRotate(i);break;case Qt.DOLLY:if(this.enableZoom===!1)return;this._handleMouseMoveDolly(i);break;case Qt.PAN:if(this.enablePan===!1)return;this._handleMouseMovePan(i);break}}function ox(i){this.enabled===!1||this.enableZoom===!1||this.state!==Qt.NONE||(i.preventDefault(),this.dispatchEvent(tl),this._handleMouseWheel(this._customWheelEvent(i)),this.dispatchEvent(_d))}function lx(i){this.enabled!==!1&&this._handleKeyDown(i)}function cx(i){switch(this._trackPointer(i),this._pointers.length){case 1:switch(this.touches.ONE){case vn.ROTATE:if(this.enableRotate===!1){this.state=Qt.NONE;break}this._handleTouchStartRotate(i),this.state=Qt.TOUCH_ROTATE;break;case vn.PAN:if(this.enablePan===!1){this.state=Qt.NONE;break}this._handleTouchStartPan(i),this.state=Qt.TOUCH_PAN;break;default:this.state=Qt.NONE}break;case 2:switch(this.touches.TWO){case vn.DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchStartDollyPan(i),this.state=Qt.TOUCH_DOLLY_PAN;break;case vn.DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchStartDollyRotate(i),this.state=Qt.TOUCH_DOLLY_ROTATE;break;default:this.state=Qt.NONE}break;default:this.state=Qt.NONE}this.state!==Qt.NONE&&this.dispatchEvent(tl)}function hx(i){switch(this._trackPointer(i),this.state){case Qt.TOUCH_ROTATE:if(this.enableRotate===!1)return;this._handleTouchMoveRotate(i),this.update();break;case Qt.TOUCH_PAN:if(this.enablePan===!1)return;this._handleTouchMovePan(i),this.update();break;case Qt.TOUCH_DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchMoveDollyPan(i),this.update();break;case Qt.TOUCH_DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchMoveDollyRotate(i),this.update();break;default:this.state=Qt.NONE}}function dx(i){this.enabled!==!1&&i.preventDefault()}function ux(i){i.key==="Control"&&(this._controlActive=!0,this.domElement.ownerDocument.addEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}function fx(i){i.key==="Control"&&(this._controlActive=!1,this.domElement.ownerDocument.removeEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}const Aa=new gn,or=new Mo,Ii=new At,Ra=new k;class px extends ex{constructor(t,e){super(t,e),this.screenSpacePanning=!1,this.mouseButtons={LEFT:In.PAN,MIDDLE:In.DOLLY,RIGHT:In.ROTATE},this.touches={ONE:vn.PAN,TWO:vn.DOLLY_ROTATE},this._panWorldStart=new k}_handleMouseDownPan(t){if(super._handleMouseDownPan(t),this._panOffset.set(0,0,0),this.screenSpacePanning===!0)return;Aa.setFromNormalAndCoplanarPoint(this.object.up,this.target);const n=this.domElement.getBoundingClientRect();Ii.x=(t.clientX-n.left)/n.width*2-1,Ii.y=-((t.clientY-n.top)/n.height)*2+1,or.setFromCamera(Ii,this.object),or.ray.intersectPlane(Aa,this._panWorldStart)}_handleMouseMovePan(t){if(this.screenSpacePanning===!0){super._handleMouseMovePan(t);return}const n=this.domElement.getBoundingClientRect();Ii.x=(t.clientX-n.left)/n.width*2-1,Ii.y=-((t.clientY-n.top)/n.height)*2+1,or.setFromCamera(Ii,this.object),or.ray.intersectPlane(Aa,Ra)&&(Ra.sub(this._panWorldStart),this._panOffset.copy(Ra).negate(),this.update())}}class mx{constructor(t,e,n={}){w(this,"scene",new Mp);w(this,"camera");w(this,"renderer");w(this,"controls");w(this,"model");w(this,"overlays");w(this,"container");w(this,"lod");w(this,"continuous");w(this,"dirty",!0);w(this,"raf",0);w(this,"listeners",new Map);w(this,"resizeObs");w(this,"frameTimes",[]);w(this,"cpuMs",0);w(this,"lastStats");w(this,"flight",null);w(this,"pendingHover",null);w(this,"downAt",null);w(this,"frameHooks",new Set);w(this,"lastFrame",0);w(this,"opts");w(this,"hoverDistrict",-1);w(this,"lastTap",null);w(this,"fitRadius",100);w(this,"center",new k);w(this,"tick",t=>{this.raf=requestAnimationFrame(this.tick);const e=this.lastFrame?Math.min((t-this.lastFrame)/1e3,.1):0;this.lastFrame=t;let n=!1;if(this.flight){const c=this.flight,h=Math.min(1,(t-c.t0)/c.dur),d=h<.5?4*h*h*h:1-Math.pow(-2*h+2,3)/2;this.camera.position.lerpVectors(c.from,c.to,d),this.controls.target.lerpVectors(c.tFrom,c.tTo,d),this.emit("camera",this.camera),h>=1&&(this.flight=null),n=!0}for(const c of this.frameHooks)c(e)&&(n=!0);if(this.controls.update()&&(n=!0),!(this.dirty||n||this.continuous))return;this.dirty=!1;const s=performance.now();if(this.pendingHover){const c=this.pickAt(this.pendingHover.x,this.pendingHover.y),h=c?-1:this.groundDistrictAt(this.pendingHover.x,this.pendingHover.y);this.pendingHover=null,this.setHover(c?c.index:-1,h)}const r=this.model.updateLod(this.camera.position,this.lod);this.renderer.render(this.scene,this.camera);const a=performance.now();for(this.cpuMs=this.cpuMs*.9+(a-s)*.1,this.frameTimes.push(t);this.frameTimes.length>1&&t-this.frameTimes[0]>500;)this.frameTimes.shift();const o=this.frameTimes.length>1?t-this.frameTimes[0]:0,l=this.renderer.info.render;this.lastStats={fps:o>0?(this.frameTimes.length-1)*1e3/o:0,frameMs:this.cpuMs,drawCalls:l.calls,triangles:l.triangles,instances:r,buildings:this.model.index.count},this.emit("frame",this.lastStats)});w(this,"hemi");w(this,"sun");w(this,"offTheme");this.container=t,this.opts=n,this.continuous=!!n.continuous,this.lod={...Xc,minPixels:n.lodPixels??Xc.minPixels},this.renderer=n.renderer??new Hv({antialias:!0,powerPreference:"high-performance",preserveDrawingBuffer:!!n.preserveDrawingBuffer}),this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),this.renderer.domElement.style.display="block",this.renderer.domElement.style.touchAction="none",t.appendChild(this.renderer.domElement);const s=$n(),r=new Pt(n.background??s.background);this.scene.background=r,this.hemi=new Gp(s.sky,s.ground,s.hemi),this.scene.add(this.hemi);const a=this.sun=new Xp(16777215,s.sun);a.position.set(.5,1,.3),this.scene.add(a),this.offTheme=Do(()=>this.applyTheme()),this.camera=new on(this.lod.fovDeg,1,.1,1e6),this.controls=new px(this.camera,this.renderer.domElement),this.controls.enableDamping=!0,this.controls.dampingFactor=.12,this.controls.screenSpacePanning=!1,this.controls.maxPolarAngle=Math.PI*.47,this.controls.touches={ONE:vn.ROTATE,TWO:vn.DOLLY_PAN},this.controls.addEventListener("change",()=>{this.invalidate(),this.emit("camera",this.camera)}),this.model=new $c(e,n),this.scene.add(this.model.root),this.overlays=n.overlays??new yn,this.overlays.name||(this.overlays.name="T4.overlays"),this.scene.add(this.overlays),this.lastStats={fps:0,frameMs:0,drawCalls:0,triangles:0,instances:0,buildings:this.model.index.count},this.fitScene(),this.resetView(),this.resize(),n.autoResize!==!1&&typeof ResizeObserver<"u"&&(this.resizeObs=new ResizeObserver(()=>this.resize()),this.resizeObs.observe(t)),n.noPointer||this.attachPointer(),this.raf=requestAnimationFrame(this.tick)}on(t,e){let n=this.listeners.get(t);n||this.listeners.set(t,n=new Set);const s=n;return s.add(e),()=>s.delete(e)}emit(t,e){var n;(n=this.listeners.get(t))==null||n.forEach(s=>s(e))}onBeforeFrame(t){return this.frameHooks.add(t),this.invalidate(),()=>this.frameHooks.delete(t)}pickAt(t,e){const n=this.renderer.domElement.getBoundingClientRect(),s=new At((t-n.left)/n.width*2-1,-((e-n.top)/n.height)*2+1);return this.pickNdc(s.x,s.y)}pickNdc(t,e){const n=new Mo;n.setFromCamera(new At(t,e),this.camera);const s=n.ray.origin,r=n.ray.direction,a=this.model.pickRay({ox:s.x,oy:s.y,oz:s.z,dx:r.x,dy:r.y,dz:r.z});return a?this.result(a.index,new k(...a.point)):null}result(t,e){return{index:t,path:this.model.index.paths[t],building:this.model.layout.buildings[t],point:e??this.model.roofOf(t)}}select(t){const e=t===null?-1:typeof t=="number"?t:this.model.indexOf(t);this.model.setSelected(e),this.invalidate();const n=e>=0?this.result(e):null;return this.emit("select",n),n}get selected(){return this.model.selected>=0?this.result(this.model.selected):null}attachPointer(){const t=this.renderer.domElement;t.addEventListener("pointermove",e=>{this.pendingHover={x:e.clientX,y:e.clientY},this.invalidate()}),t.addEventListener("pointerleave",()=>{this.pendingHover=null,this.setHover(-1,-1)}),t.addEventListener("pointerdown",e=>{this.downAt={x:e.clientX,y:e.clientY}}),t.addEventListener("pointerup",e=>{if(!this.downAt||e.button!==0)return;const n=Math.hypot(e.clientX-this.downAt.x,e.clientY-this.downAt.y);if(this.downAt=null,n>(e.pointerType==="touch"?10:4))return;const s=this.pointerPickAt(e.clientX,e.clientY);if(this.emit("click",s),this.opts.selectOnClick!==!1&&this.select(s.file?s.file.index:null),e.pointerType==="touch"){const r=e.timeStamp||performance.now(),a=this.lastTap;this.lastTap={t:r,x:e.clientX,y:e.clientY},a&&r-a.t<350&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<30&&(this.lastTap=null,s.file&&this.flyTo(s.file.index))}}),t.addEventListener("dblclick",e=>{const n=this.pickAt(e.clientX,e.clientY);n&&this.flyTo(n.index)})}setHover(t,e){t>=0&&(e=-1),!(t===this.model.hovered&&e===this.hoverDistrict)&&(this.model.setHovered(t),this.hoverDistrict=e,this.invalidate(),this.emit("hover",{file:t>=0?this.result(t):null,district:e>=0?this.model.layout.districts[e].path:null}))}pointerPickAt(t,e){const n=this.pickAt(t,e);if(n)return{file:n,district:null};const s=this.groundDistrictAt(t,e);return{file:null,district:s>=0?this.model.layout.districts[s].path:null}}groundDistrictAt(t,e){const n=this.renderer.domElement.getBoundingClientRect(),s=new Mo;s.setFromCamera(new At((t-n.left)/n.width*2-1,-((e-n.top)/n.height)*2+1),this.camera);const{origin:r,direction:a}=s.ray;if(a.y>=0)return-1;const o=-r.y/a.y;return this.model.districtAt(r.x+a.x*o,r.z+a.z*o)}fitScene(){const t=this.model.index.bounds;this.center.set((t.minX+t.maxX)/2,0,(t.minZ+t.maxZ)/2),this.fitRadius=Math.max(t.maxX-t.minX,t.maxZ-t.minZ,10)*.75,this.camera.far=this.fitRadius*20,this.camera.near=Math.max(.05,this.fitRadius/2e4),this.controls.maxDistance=this.fitRadius*6,this.controls.minDistance=1,this.camera.updateProjectionMatrix(),this.scene.fog=new Ko(this.scene.background,this.fitRadius*2.5,this.fitRadius*8)}resetView(t=!1){const e=this.center.clone().add(new k(0,1.15,1).multiplyScalar(this.fitRadius*1.45));this.moveCamera(e,this.center.clone(),t?600:0)}flyTo(t,e=700){let n,s;if(t instanceof k)n=t.clone(),s=20;else{const o=typeof t=="number"?t:this.model.indexOf(t);if(o<0)return;const l=this.model.index;n=new k(l.x[o],Math.max(l.h[o],.05)/2,l.z[o]),s=Math.max(l.w[o],l.d[o],l.h[o],4)}const r=this.camera.position.clone().sub(this.controls.target).normalize();r.y<.35&&(r.y=.6,r.normalize());const a=n.clone().add(r.multiplyScalar(s*3.5+10));this.moveCamera(a,n,e)}flyToDistrict(t,e=700){const n=this.model.layout.districts.find(o=>o.path===t);if(!n)return;const s=new k(n.x+n.w/2,0,n.z+n.d/2),r=Math.max(n.w,n.d),a=s.clone().add(new k(0,1,.9).multiplyScalar(r*.9+10));this.moveCamera(a,s,e)}moveCamera(t,e,n){if(n<=0){this.camera.position.copy(t),this.controls.target.copy(e),this.controls.update(),this.flight=null,this.invalidate(),this.emit("camera",this.camera);return}this.flight={from:this.camera.position.clone(),to:t,tFrom:this.controls.target.clone(),tTo:e,t0:performance.now(),dur:n},this.invalidate()}invalidate(){this.dirty=!0}setContinuous(t){this.continuous=t,this.invalidate()}setLodPixels(t){this.lod.minPixels=t,this.invalidate()}stats(){return{...this.lastStats}}resize(t,e){const n=Math.max(1,Math.round(t??this.container.clientWidth)),s=Math.max(1,Math.round(e??this.container.clientHeight));this.renderer.setSize(n,s,!0),this.camera.aspect=n/s,this.camera.updateProjectionMatrix(),this.lod.viewportHeight=s,this.invalidate()}setLayout(t){const e=this.model.selected>=0?this.model.index.paths[this.model.selected]:void 0,n=this.model.selectedDistrict>=0?this.model.layout.districts[this.model.selectedDistrict].path:void 0;this.model.dispose(),this.model=new $c(t,this.opts),n&&this.model.setSelectedDistrict(this.model.districtIndexOf(n)),this.hoverDistrict=-1,this.scene.add(this.model.root),this.fitScene(),e&&this.model.setSelected(this.model.indexOf(e)),this.lastStats.buildings=this.model.index.count,this.invalidate(),this.emit("layout",this.model)}applyTheme(){const t=$n();this.opts.background===void 0&&this.scene.background.setHex(t.background),this.scene.fog&&this.scene.fog.color.copy(this.scene.background),this.hemi.color.setHex(t.sky),this.hemi.groundColor.setHex(t.ground),this.hemi.intensity=t.hemi,this.sun.intensity=t.sun,this.model.applyTheme(),this.invalidate()}dispose(){var t;this.offTheme(),cancelAnimationFrame(this.raf),(t=this.resizeObs)==null||t.disconnect(),this.controls.dispose(),this.model.dispose(),this.overlays.removeFromParent(),this.opts.renderer||this.renderer.dispose(),this.renderer.domElement.remove(),this.listeners.clear()}}function To(i){return i.file?{kind:"file",path:i.file.path}:i.district?{kind:"dir",path:i.district}:null}class el{constructor(t={},e=(n,s,r)=>new mx(n,s,r)){w(this,"id","city");w(this,"overlays",new yn);w(this,"el",null);w(this,"layout",null);w(this,"v",null);w(this,"size",null);w(this,"highlighted",null);w(this,"pickCbs",new Set);w(this,"hoverCbs",new Set);w(this,"viewCbs",new Set);w(this,"lastFrameAt",0);this.opts=t,this.factory=e,this.overlays.name="T4.overlays"}mount(t){this.el=t,this.layout&&this.createView()}unmount(){var t;(t=this.v)==null||t.dispose(),this.v=null,this.el=null}resize(t,e){var n;this.size=[t,e],(n=this.v)==null||n.resize(t,e)}setLayout(t){if(this.layout=t,!!this.el){if(!this.v){this.createView();return}this.v.setLayout(t),this.applyHighlight(),this.viewCbs.forEach(e=>e(this.v))}}highlight(t){this.highlighted=t,this.applyHighlight()}focus(t){this.v&&(t.kind==="file"?this.v.flyTo(t.path):this.v.flyToDistrict(t.path))}home(){var t;(t=this.v)==null||t.resetView(!0)}onPick(t){return this.pickCbs.add(t),()=>{this.pickCbs.delete(t)}}onHover(t){return this.hoverCbs.add(t),()=>{this.hoverCbs.delete(t)}}stats(){if(!this.v)return{note:"city not mounted"};const t=this.v.stats(),e=performance.now()-this.lastFrameAt>1e3;return{fps:e?void 0:Math.round(t.fps),drawCalls:t.drawCalls,objects:t.buildings,note:`${t.instances.toLocaleString()}/${t.buildings.toLocaleString()} buildings drawn${e?", idle (renders on demand)":""}`}}view(){return this.v}onView(t){return this.viewCbs.add(t),this.v&&t(this.v),()=>{this.viewCbs.delete(t)}}createView(){const t=this.factory(this.el,this.layout,{...this.opts,selectOnClick:!1,autoResize:!1,overlays:this.overlays});this.v=t,this.size&&t.resize(this.size[0],this.size[1]),t.on("click",e=>{const n=To(e);this.pickCbs.forEach(s=>s(n))}),t.on("hover",e=>{const n=To(e);this.hoverCbs.forEach(s=>s(n))}),t.on("frame",()=>{this.lastFrameAt=performance.now()}),this.applyHighlight(),this.viewCbs.forEach(e=>e(t))}applyHighlight(){const t=this.v;if(!t)return;const e=this.highlighted;t.model.setSelected((e==null?void 0:e.kind)==="file"?t.model.indexOf(e.path):-1),t.model.setSelectedDistrict((e==null?void 0:e.kind)==="dir"?t.model.districtIndexOf(e.path):-1),t.invalidate()}}function zr(i){return i instanceof el?i:null}function gx(){return new el}const _x=Object.freeze(Object.defineProperty({__proto__:null,CityScene:el,asCityScene:zr,createScene:gx,toScenePick:To},Symbol.toStringTag,{value:"Module"})),lr=.2;function vx(i){let t=2166136261;for(let e=0;e<i.length;e++)t^=i.charCodeAt(e),t=Math.imul(t,16777619);return t>>>0}function jc(i,t=new Pt){const e=vx(i);return t.setHSL(e%360/360,.7,.5+(e>>>9)%10/100)}function xx(i){const t=i.max.x-i.min.x,e=i.max.z-i.min.z,n=i.max.y-i.min.y,s=.4*t+lr,r=.4*e+lr,a=Math.max(.05,Math.min(n*.9,Math.max(n*.45,.5)));return{x:i.max.x+lr-s/2,z:i.max.z+lr-r/2,w:s,d:r,h:a}}function yx(i,t){const e=[],n=new Fn;for(let s=0;s<i.index.count;s++){const r=i.index.paths[s],a=t.moduleOf(r);a&&e.push({building:s,path:r,module:a,...xx(i.boxOf(s,n))})}return e}class Sx{constructor(){w(this,"group",new yn);w(this,"annexes",[]);w(this,"focusModule",null);w(this,"mesh",null);w(this,"links",null);w(this,"geometry",new dn(1,1,1).translate(0,.5,0));w(this,"material",new yo({color:16777215}));w(this,"linkMaterial",new Es({color:16777215,transparent:!0,opacity:.85,depthTest:!1}));this.group.name="T12.config"}build(t,e){if(this.clear(),this.annexes=yx(t,e),!this.annexes.length)return;const n=new Cr(this.geometry,this.material,this.annexes.length);n.name="T12.annexes",n.instanceColor=new Rr(new Float32Array(this.annexes.length*3),3);const s=new Zt;this.annexes.forEach((r,a)=>{s.makeScale(r.w,r.h,r.d).setPosition(r.x,0,r.z),n.setMatrixAt(a,s)}),n.instanceMatrix.needsUpdate=!0,n.computeBoundingSphere(),this.mesh=n,this.group.add(n),this.setFocusModule(this.focusModule)}setFocusModule(t){this.focusModule=t,this.links&&(this.group.remove(this.links),this.links.geometry.dispose(),this.links=null);const e=this.mesh;if(!e)return;const n=new Pt,s=new Pt(16777215),r=[];if(this.annexes.forEach((c,h)=>{jc(c.module,n),t!==null&&(c.module===t?(n.lerp(s,.35),r.push(c)):n.multiplyScalar(.45)),e.setColorAt(h,n)}),e.instanceColor.needsUpdate=!0,r.length<2)return;const a=[],o=r[0];for(const c of r.slice(1))a.push(o.x,o.h+.3,o.z,c.x,c.h+.3,c.z);const l=new je;l.setAttribute("position",new ye(a,3)),this.linkMaterial.color.copy(jc(t,n)).lerp(s,.5),this.links=new xo(l,this.linkMaterial),this.links.name="T12.moduleLinks",this.links.renderOrder=10,this.group.add(this.links)}get linkCount(){return this.links?this.links.geometry.getAttribute("position").count/2:0}clear(){this.mesh&&(this.group.remove(this.mesh),this.mesh.dispose(),this.mesh=null),this.links&&(this.group.remove(this.links),this.links.geometry.dispose(),this.links=null),this.annexes=[]}dispose(){this.clear(),this.geometry.dispose(),this.material.dispose(),this.linkMaterial.dispose()}}const cr=/\s*(\|\||&&|!|\(|\)|[A-Za-z0-9_]+)/y;function Mx(i){const t=[];cr.lastIndex=0;let e=0;for(;e<i.length&&!/^\s*$/.test(i.slice(e));){cr.lastIndex=e;const n=cr.exec(i);if(!n)return null;t.push(n[1]),e=cr.lastIndex}return t}function bx(i){const t={kind:"raw",text:i},e=Mx(i);if(!e||e.length===0)return t;let n=0;const s=()=>e[n],r=()=>{const c=[];for(;;){const h=a();if(!h)return null;if(c.push(h),s()!=="||")break;n++}return c.length===1?c[0]:{kind:"or",args:c}},a=()=>{const c=[];for(;;){const h=o();if(!h)return null;if(c.push(h),s()!=="&&")break;n++}return c.length===1?c[0]:{kind:"and",args:c}},o=()=>{const c=e[n++];if(c===void 0)return null;if(c==="!"){const h=o();return h?{kind:"not",arg:h}:null}if(c==="("){const h=r();return!h||e[n++]!==")"?null:h}return c==="y"||c==="m"||c==="n"?{kind:"const",value:c}:/^[A-Za-z0-9_]+$/.test(c)?{kind:"sym",name:c.replace(/^CONFIG_/,"")}:null},l=r();return l&&n===e.length?l:t}function ki(i){switch(i.kind){case"const":return i.value;case"sym":return i.name;case"raw":return i.text;case"not":return"!"+(i.arg.kind==="and"||i.arg.kind==="or"?`(${ki(i.arg)})`:ki(i.arg));case"and":return i.args.map(t=>t.kind==="or"?`(${ki(t)})`:ki(t)).join(" && ");case"or":return i.args.map(ki).join(" || ")}}function Ex(i){if(i===void 0||i.trim()==="")return null;const t=bx(i);if(t.kind==="const"&&t.value==="y")return"y (obj-y; static Makefile parse, .config not evaluated)";if(t.kind==="raw")return i;const e=n=>{switch(n.kind){case"sym":return{kind:"sym",name:"CONFIG_"+n.name};case"not":return{kind:"not",arg:e(n.arg)};case"and":case"or":return{kind:n.kind,args:n.args.map(e)};default:return n}};return ki(e(t))}function Kc(){return{builtin:0,module:0,not_built:0,unknown:0}}function wx(i){const t=i;return!!t&&t.contract==="overlay"&&t.overlay==="config"&&typeof t.schema_version=="string"&&t.schema_version.split(".")[0]==="1"&&Array.isArray(t.files)&&!!t.build}class Tx{constructor(t){w(this,"doc");w(this,"byPath",new Map);w(this,"mods",new Map);if(!wx(t))throw new Error("not a config overlay (contract 'overlay' 1.x, overlay 'config')");this.doc=t;for(const e of t.files){const n={status:e.status};e.module!==void 0&&(n.module=e.module),e.reason!==void 0&&(n.reason=e.reason),this.byPath.set(e.path,n)}for(const e of t.modules??[])this.mods.set(e.name,{name:e.name,files:[...e.files]});for(const e of t.files){if(e.status!=="module"||!e.module)continue;let n=this.mods.get(e.module);n||(n={name:e.module,files:[]},this.mods.set(e.module,n)),n.files.includes(e.path)||n.files.push(e.path)}}get label(){return`${this.doc.build.arch} ${this.doc.build.config}`}entry(t){return this.byPath.get(t)??{status:"unknown"}}status(t){var e;return((e=this.byPath.get(t))==null?void 0:e.status)??"unknown"}moduleOf(t){const e=this.byPath.get(t);return(e==null?void 0:e.status)==="module"?e.module:void 0}module(t){return this.mods.get(t)}modules(){return this.mods.values()}get moduleCount(){return this.mods.size}count(t){const e=Kc();for(const n of t)e[this.status(n)]++;return e}countUnder(t,e){const n=t?t.replace(/\/$/,"")+"/":"",s=Kc();for(const r of e)r.startsWith(n)&&s[this.status(r)]++;return s}}function Zc(i){return`builtin ${i.builtin.toLocaleString("en-US")}, module ${i.module.toLocaleString("en-US")}, not built ${i.not_built.toLocaleString("en-US")}, unknown ${i.unknown.toLocaleString("en-US")}`}const Ax=2764600,Jc=new Pt(Ax);function Rx(i,t=new Pt,e=Ge().ramps.config.mix){Jc.setHex(ue(Ge().ramps.config.fog));const n=.2126*i.r+.7152*i.g+.0722*i.b;return t.setRGB(n,n,n).lerp(i,.25).lerp(Jc,e)}const Cx={builtin:"built in (vmlinux)",module:"built as a module",not_built:"not built (fog)",unknown:"unknown (not listed: headers and other non-source files)"};function Lx(i,t,e){const n=t.entry(i),s=[`${i}: ${Cx[n.status]}`];if(n.status==="module"&&n.module){const o=t.module(n.module);s.push(`module ${n.module}.ko`+(o?` (${o.files.length} source file${o.files.length===1?"":"s"})`:""))}n.reason&&s.push(`why: ${n.reason}`);const r=e==null?void 0:e.kbuild,a=Ex(r==null?void 0:r.condition);return a&&s.push(`Kbuild: ${a}`+(r!=null&&r.makefile?`  (${r.makefile}${r.object?`, ${r.object}`:""})`:"")),s}function Qc(i,t){return i?i.kind==="symbol"?{kind:"file",path:i.id.slice(0,i.id.indexOf(":"))}:{kind:i.kind,path:i.path}:t??null}class Px{constructor(t){w(this,"id","config");w(this,"label","Config");w(this,"key","B");w(this,"annexes",new Sx);w(this,"cfg",null);w(this,"fogModel",null);w(this,"summary",null);w(this,"error",null);w(this,"loading",null);w(this,"ctx",null);w(this,"city",null);w(this,"view",null);w(this,"offView",null);w(this,"offStore",null);w(this,"legend",null);this.loader=t}ready(){return this.loading??(this.loading=this.loader().then(t=>{this.cfg=new Tx(t)},t=>{this.error=String(t instanceof Error?t.message:t)}).then(()=>{this.ctx&&this.repaint()})),this.loading}setEnabled(t,e){var s;if(this.detachScene(),!t){(s=this.offStore)==null||s.call(this),this.offStore=null,this.ctx=null,this.summary=null;return}this.ctx=e,this.offStore||(this.offStore=e.store.subscribe((r,a)=>{(r.selection!==a.selection||r.hover!==a.hover)&&this.refocus()})),this.ready();const n=zr(e.scene());n&&(this.city=n,n.overlays.add(this.annexes.group),this.offView=n.onView(r=>{this.fogModel!==r.model&&(this.fogModel=null),this.view=r,this.mountLegend(r),this.repaint()}))}repaint(){const t=this.view;if(!t)return;const e=this.cfg;if(e){const n=t.model;let s=0;for(const a of n.index.paths)e.status(a)==="not_built"&&s++;n.setTint("config",hi.config,(a,o,l,c)=>e.status(o)==="not_built"?Rx(l,c):null),this.fogModel=n,this.annexes.build(n,e);const r=n.index.paths;this.summary={label:e.label,counts:e.count(r),fogged:s,annexes:this.annexes.annexes.length,modulesInView:new Set(this.annexes.annexes.map(a=>a.module)).size,modulesInConfig:e.moduleCount}}this.refocus()}refocus(){var n;const t=this.ctx,e=this.cfg;if(t&&e){const s=t.store.get(),r=Qc(s.selection,s.hover),a=(r==null?void 0:r.kind)==="file"?e.moduleOf(r.path)??null:null;a!==this.annexes.focusModule&&this.annexes.setFocusModule(a)}this.renderLegend(),(n=this.view)==null||n.invalidate()}detachScene(){var t,e,n,s;(t=this.offView)==null||t.call(this),this.offView=null,(e=this.fogModel)==null||e.setTint("config",hi.config,null),this.fogModel=null,this.annexes.clear(),this.city&&this.city.overlays.remove(this.annexes.group),(n=this.view)==null||n.invalidate(),this.city=null,this.view=null,(s=this.legend)==null||s.remove(),this.legend=null}legendText(){var r,a;if(this.error)return`Config: could not load the config overlay (${this.error})`;const t=this.cfg,e=this.summary;if(!t||!e)return"Config: loading...";const n=[`Config ${e.label}`+(t.doc.build.compiler?`  (${t.doc.build.compiler})`:""),`buildings: ${Zc(e.counts)}`,`fog = not built   coloured annex = built as a module (${e.modulesInView} of ${e.modulesInConfig} modules have files here)`],s=this.ctx;if(s){const o=s.store.get(),l=Qc(o.selection,o.hover);(l==null?void 0:l.kind)==="file"&&((r=this.view)==null?void 0:r.model.indexOf(l.path))!==-1?n.push("",...Lx(l.path,t,s.data.file(l.path))):(l==null?void 0:l.kind)==="dir"&&n.push("",`${l.path}/: ${Zc(t.countUnder(l.path,((a=this.view)==null?void 0:a.model.index.paths)??[]))}`)}return n.join(`
`)}mountLegend(t){var s,r,a;(s=this.legend)==null||s.remove(),this.legend=null;const e=(a=(r=t.renderer)==null?void 0:r.domElement)==null?void 0:a.parentElement;if(!e||typeof document>"u")return;const n=document.createElement("div");n.className="kc-t12-legend",n.style.cssText="position:absolute;right:8px;bottom:8px;max-width:45%;padding:4px 8px;font:12px/1.4 ui-monospace,monospace;color:#ddd;background:rgba(10,12,16,.78);border-radius:4px;pointer-events:none;white-space:pre-wrap;z-index:2",No(n,this.ctx,e),this.legend=n}renderLegend(){this.legend&&(this.legend.textContent=this.legendText())}}const ln={get may_sleep(){return ue(Ge().ramps.context.may_sleep)},get atomic(){return ue(Ge().ramps.context.atomic)},get mixed(){return ue(Ge().ramps.context.mixed)},get locks(){return ue(Ge().ramps.context.locks)},get none(){return ue(Ge().ramps.context.none)}},Dx={may_sleep:"may sleep",atomic:"atomic (called under a spinlock, RCU, irq/preempt off)",mixed:"mixed (sleeps, and called under a spinlock)",unknown:"takes locks, no context evidence"};function Ix(i){const t=i.lastIndexOf(":");return t<0?i:i.slice(0,t)}class Ux{constructor(t,e){w(this,"byId",new Map);w(this,"byFile",new Map);w(this,"totals",{may_sleep:0,atomic:0,mixed:0,unknown:0});w(this,"dropped",0);var n;this.doc=t;for(const s of t.symbols){if(e&&!e(s.id)){this.dropped++;continue}const r=e?s.evidence.filter(c=>!c.via||e(c.via)):s.evidence,a=r===s.evidence?s:{...s,evidence:r};this.byId.set(s.id,a),this.totals[s.context]++;const o=Ix(s.id);let l=this.byFile.get(o);l||this.byFile.set(o,l={path:o,may_sleep:0,atomic:0,mixed:0,unknown:0,locking:0,locks:0}),l[s.context]++,(n=s.locks)!=null&&n.length&&(l.locking++,l.locks+=s.locks.length)}}file(t){return this.byFile.get(t)}symbol(t){return this.byId.get(t)}}function th(i,t,e){const n=(r,a)=>r>>a&255,s=r=>Math.round(n(i,r)+(n(t,r)-n(i,r))*e);return s(16)<<16|s(8)<<8|s(0)}function vd(i){return i.mixed>0?"mixed":i.may_sleep===0&&i.atomic===0?"locks":i.may_sleep>=i.atomic?"may_sleep":"atomic"}function Nx(i,t){if(!i)return ln.none;const e=i.may_sleep+i.atomic+i.mixed+i.unknown;let n;const s=vd(i);if(s==="mixed")n=ln.mixed;else if(s==="locks")n=ln.locks;else{const a=i.may_sleep+i.atomic;n=th(ln.may_sleep,ln.atomic,i.atomic/a)}const r=t&&t>0?Math.min(1,e/t):1;return th(ln.none,n,.45+.55*r)}async function kx(){const i=await Lt(()=>import("./context-BwjPxJiO.js"),[],import.meta.url);return i.default??i}function Ox(i){const t=i;if((t==null?void 0:t.contract)!=="overlay"||t.overlay!=="context"||!Array.isArray(t.symbols))throw new Error("not a context overlay document");if(!/^1\./.test(String(t.schema_version)))throw new Error(`unsupported schema_version ${t.schema_version}`);return t}const Fx=i=>"#"+i.toString(16).padStart(6,"0");class zx{constructor(t=kx,e=!0){w(this,"id","context");w(this,"label","Context");w(this,"key","X");w(this,"tinted",!1);w(this,"index",null);w(this,"ctx",null);w(this,"view",null);w(this,"offView",null);w(this,"offStore",null);w(this,"legend",null);w(this,"loading",null);w(this,"gen",0);this.load=t,this.complete=e}ready(){return this.loading??Promise.resolve()}setEnabled(t,e){var r;this.detach();const n=++this.gen;if(!t){(r=this.offStore)==null||r.call(this),this.offStore=null,this.ctx=null;return}this.ctx=e,this.offStore||(this.offStore=e.store.subscribe((a,o)=>{(a.selection!==o.selection||a.hover!==o.hover)&&this.renderLegend()}));const s=()=>{if(n!==this.gen)return;const a=zr(e.scene());a&&(this.offView=a.onView(o=>{this.view=o,this.mountLegend(o),this.paint()}))};if(this.index){s();return}this.loading=this.load().then(a=>{this.index=new Ux(Ox(a),this.complete?o=>e.data.symbol(o)!==void 0:void 0),s()}).catch(a=>{console.error("T14 context overlay failed to load",a)})}paint(){const t=this.view,e=this.index,n=this.ctx;if(!t||!e||!n)return;const s=this.complete;t.model.setTint("context",hi.context,(r,a)=>Nx(e.file(a),s&&n.data.symbolsInFile(a).length||void 0)),this.tinted=!0,this.renderLegend(),t.invalidate()}detach(){var t,e,n;(t=this.offView)==null||t.call(this),this.offView=null,this.view&&this.tinted&&this.view.model.setTint("context",hi.context,null),this.tinted=!1,(e=this.view)==null||e.invalidate(),this.view=null,(n=this.legend)==null||n.remove(),this.legend=null}mountLegend(t){var s,r,a;(s=this.legend)==null||s.remove(),this.legend=null;const e=(a=(r=t.renderer)==null?void 0:r.domElement)==null?void 0:a.parentElement;if(!e||typeof document>"u")return;const n=document.createElement("div");n.className="kc-t14-legend",n.style.cssText="position:absolute;right:8px;bottom:8px;max-width:45%;padding:4px 8px;font:12px/1.4 ui-monospace,monospace;color:#ddd;background:rgba(10,12,16,.78);border-radius:4px;pointer-events:none;white-space:pre-wrap;z-index:2",No(n,this.ctx,e),this.legend=n}renderLegend(){var n;if(!this.legend||!this.ctx)return;const t=this.ctx.store.get();this.legend.replaceChildren();const e=(s,r)=>{const a=document.createElement("div");if(r!==void 0){const o=document.createElement("span");o.style.cssText=`display:inline-block;width:10px;height:10px;margin-right:6px;background:${Fx(r)}`,a.append(o)}a.append(s),this.legend.append(a)};for(const s of Bx(this.index,t.selection,((n=t.hover)==null?void 0:n.kind)==="file"?t.hover.path:null))e(s.text,s.color)}}function Bx(i,t,e){var a,o;if(!i)return[{text:"Context: loading..."}];const n=i.totals,s=[{text:`Context (${((a=i.doc.build)==null?void 0:a.arch)??"?"} ${((o=i.doc.build)==null?void 0:o.config)??"?"}, text scan, hints not proofs)`},{text:`may sleep ${n.may_sleep}`,color:ln.may_sleep},{text:`atomic ${n.atomic}`,color:ln.atomic},{text:`mixed ${n.mixed}`,color:ln.mixed},{text:`locks only ${n.unknown}`,color:ln.locks},{text:"no entries",color:ln.none}];if((t==null?void 0:t.kind)==="symbol"){const l=i.symbol(t.id);if(!l)return s.push({text:`${t.id}: no context entry`}),s;s.push({text:`${l.id}: ${Dx[l.context]}`});for(const c of l.evidence.slice(0,6))s.push({text:`  ${c.marker} line ${c.line}${c.via?` via ${c.via}`:""}`});for(const c of(l.locks??[]).slice(0,6))s.push({text:`  lock ${c.primitive}${c.lock?` ${c.lock}`:""} line ${c.line}`});return s}const r=(t==null?void 0:t.kind)==="file"?t.path:e;if(r){const l=i.file(r);if(!l)s.push({text:`${r}: no entries`});else{const c=vd(l);s.push({text:`${r}: may sleep ${l.may_sleep}, atomic ${l.atomic}, mixed ${l.mixed}, locks only ${l.unknown}; ${l.locks} lock calls in ${l.locking} functions (${c==="locks"?"locks only":c.replace("_"," ")})`})}}return s}const Hx=""+new URL("core.json-Dl1L6UCS.gz",import.meta.url).href,Gx=""+new URL("detail.json-DQKNG87v.gz",import.meta.url).href,Vx=""+new URL("drivers.json-BDGwlQeN.gz",import.meta.url).href,Wx=""+new URL("initcalls.json-BHr3X0vP.gz",import.meta.url).href,Xx=""+new URL("kconfig.json-DGUTBXtt.gz",import.meta.url).href,$x=""+new URL("names.json-cVdT979m.gz",import.meta.url).href,Yx=""+new URL("churn.json-DIhReWZn.gz",import.meta.url).href,qx=""+new URL("config-arm64-defconfig.json-_igGaRIp.gz",import.meta.url).href,jx=""+new URL("context.json-cqr4nb5R.gz",import.meta.url).href,Kx=""+new URL("trace-boot-qemu-virt-do_populate_rootfs.json-Bso1J2C7.gz",import.meta.url).href,Zx=""+new URL("trace-boot-qemu-virt-pl011_init.json-c-4KyEeE.gz",import.meta.url).href,Jx=""+new URL("trace-boot-qemu-virt-virtio_blk_init.json-BxCgmyjz.gz",import.meta.url).href,Qx=""+new URL("trace-boot-qemu-virt-virtio_mmio_init.json-K9AH7_0v.gz",import.meta.url).href,ty=""+new URL("trace-boot-qemu-virt.json-DDqxyoF2.gz",import.meta.url).href,ey=""+new URL("0000.json-B66t5fBP.gz",import.meta.url).href,ny=""+new URL("0001.json-CAtGLhit.gz",import.meta.url).href,iy="data:application/gzip;base64,H4sIAAAAAAACA91abY/jthH+K4Y/bRZUbL3b/lggaAOkSHopigaLAyFLtC2s3qIX722D++99hqRsSpb3fHdJYxQWbZEakjPDmWeGlH+b78o6j9r5Zv4s6kJkVpy2r1YVxc9zpp/xo6ibtCzmG5vNm0NUJ/ONg4dpJpr55mke1fFhEdX54oMoFqLI0v2hFcW3MQYYPNrXUdFabbTNxOXDPL9sqxxqfM/mz2mRyKl2XRG3xAoaxYeqrFvZ/N2/f/rx3T/5z7/8/S8//sD/+tMPc1Z0WQaiOIuaRrL5NE/SWsQtJonLYpfWuUhwn6Vb0BR7jPg0xzQ9DSYyqNIibdMoS/8jaquJI8yPsWuxk7MndUoaWhD1S1SLhdilVL6NN/jmdVe0aS54kjYkOg3X9yh3i13Sgq7c8V0GTSctTxsel3kVtSmIr9DuRXuir+qyuoGs6bZFmQi+feVFlAspU5x1iVhETW7tRSHqNF5s07asmkVaNG3d5aJoRWJFbZmn8beHTYPhQGBMFsVVukjrXzEd3fJa7NOmFTXfN6lBJu3iiNEa/cO3UQMb2OABF8c2PhQ8KXlXxVGWoZ+yxEVVp0X7rH9AzdXdUFg1O745BK6iuhE8KhKeRyOlRElSi6ZRitEV3pZguSm7Oh5pWvNHywKbMBaEkxKHtMkrFAoFSXKp46prz1KAtUUeFdGeBtQ2wCtRx1XH8ey6uGASEoudqGtBLBRNedUgyCb7pTaWlhS/E1HbQUosIKlbV0ercyJSa4KV7qqetDEGzNKi+7AA64eyrbJuj0GpUukeTRu15tB4tqvFr/2voQDdMqRNk0z0v0Naarlgg1zsIF1MFL1nDSlo8UAi17AQH3rzzfOFWgBMAi765dBPsFIcdljSipIHwedLLIBsL0q4226kvAGubfZFi1tOiHELXR594PIB39Xwy+aWPkrZUQfz/UBrfuppClaRgUk5zlz36Bp4wNsFsUiEu4JABx7Dc5GX9evZJAm35NezEFVa7In6GGPIZ75vy+Ts70XZprtU1BcrAFuG/XZVi2XAeneiaYfGPyQ/pjXgHR4cH8oaXXSdkAe88SiOebwdI4tEWgklBtpKHd2KQaQJ/v27f4zoSbmC53mnyXQditqSYstCm0XzpsYSyT+1lbskeg28M3UttmVJa3BSZIUpKOryqnxBtdzt3qKGc7ZR3fIDIC+T2jdW2MB3FU0JghQIqAF5V0CWCkLAhrqmHklPHGvBzxrle1rCEcRQvD680rJCLZjib7/89N27f33/84/vzvLIIDVcbBo18EBPN00l4sAjZL6JTiJyLW6ihZsUby/RsxSQnL1tzPUZYLcCmWnr7bWgdUwuhVn3u2JEg2IhwOplONJAxRt6VyqHSUtghZnuyptMVC4sTc8BH/tLLSV5ZKlMB5ygQsxWh9dmkhBDaZ4TcSSkoA5xeRA13OisK7Qumpe0bLMteNF3PBG7qMvg82WZ8Qb506c6SFfMVBgZa1fTWKhrDZ6naVXaBlgDUGwJoihjUKhP0NErQk9OBFj7RQML6Inr6AUeFSVcAhwWuImOt3bpir4T+WRZ39DvpU6xVJ83l+ozNRkEb7KONPlMIU1ltot626JCkLHlogbgXaxwCVPaZeUL5XdYHp532XW7JhwmOyF7yaP4kBZTEyF7FACluMzKy4CgCQ9EiJbnPqEygEvrQBo/WYaKdnhuZgvYhiywpkmZk2t+EHEHxbyk7YGfc3UEKCT25055myy6bbrYdmmWoBvuVeR65SrxfCOsCJK9eQXs5reF9UqHZX60P7eDc2sHuQO5gVbhwWfxM+zi3N5lgqdz+otQ2AGVi+QahXTqSRLkxcc4p2XTdxyJSDNOZE2IiAcQQbxpjLutQ/NaxICsYg/QRwjjKkP8sr5AzjS+nVelyQluUbZdo39o67cVZj6AdokHU/nYdIjayhClPa7vhSH7W04hncPbUqIrRLvY1mmyF/ghbrF1g2igN6t8l2xhBgj9r7yUCHFjv/wL+x2xgUcO09a692f2vJgyhgoXilqKjza1gKZeT4S7dMsNzckeZpumTaujt6BwdCir88CyeiZ9z+bNa74ts2a++U2esMw3T0t268fWH8f4uOYH48vd/+ZpTvam7AwYiuUdpAv0UMa1F7ApE37dOEj/FXbqJzIThcVrP6Gm5HVYVwnsqSJ79OMa6S7VYanS9Lb6ICpp1U5cppl9zJDgHNXZa7/bkj3pIEJmqWYr+l+0XTScRDhlXGfeM5WAnadBPKLtuYFW5+ayaUftlNTJfL3LhUl62XLuJ6sG2tPRmxg/kEs4RQz+u2b0wJRVQ81+J3dJlNIhoNPuJi1OSkOrRLIz/F00n5DtJEAhEHj18Lo9zweqo4MNI4vA9r2Vu07ONSrlEpUo4mIKke5hH05OYlG+Tgd4GZb9yjPOJ7IUSmva9NpTtNMYkkV92vhZbvfJD7m1NPbNU2izcMXWa2Z7DrNDKitmr0LmLJcoPnPsFXN81Fcu82yfeW7IfNdnvmczP8B9sEJZMz9cotjMDUDCPDSiL+59FoZs5bG1y2x7zVyXBagAFUBo+8AIzI156ABViukxoqL5mMdCFgAmPOrleMwBfizZGjyAK0MeHzRUbLTTXSiJATtrugE3tsM8ORBm2WXRno5J/QDsGtfbVdVy7RoRTNKHpyNioVbT/qrPUn/jl1YTdqfO0TZ0atzOrqPpAx2lxu3smMM9BDxHVR+PecRm1LWo2Uw3UmyePT7KM4Vv5tJo2jSeHcs0mV1Ccj/yeas7e2zNfj1jE6Dd9z3Febllmj0WWzYD+EE8kcyystjPXqKGfIYpLh4p+ZqYwkT/h9MA9BQNE/Sn0DBJbAhMEeOBHkH2piwmhtKB5HaJIvkKoRcoidpoSteniPRATea8tO3C2gOpZuNQJTkFQT94VO9HHHMJM7OJgPYw5JKa2IyOfaEWIP/ssaPQrWwmEVV7GEsga3r8YWgcizCmHMXMT5EPgumFes5CDoPsFOHVqPspGzJmOEXm0wSnNRwH6WsURryWK6jvsaxFLLJMDPuYsfzKiG8+HDNDM07H+gdpiBQTZ49qKza25aIG0kw+oYNl86mylUeuhz6xdZFMPChKRXZ9vqucy8TjocMzOnv7esbV6bgalsYbiDDmQNrBxUxXZVGjGraFdEi7tZEgTfrDKGXq4UflQ3BKcWSSht41YUh1RAukp0OWVv6AH9eZldXAQsY51xeNK4oul0QEDVyd9AHyZri7Ppma4Y+YDxiezSbzw8nZZHamp6P7wfy0a6Pb63igk81rcDOdffaMSIdDLigbETzEyzfyZbBpN2aaOrI1POit8kr22k9keIwy8FrsZo9ULavmlBBMUz2Pycy8wbByCZ1lV7Q9T1fz5hFX+vz4PKNqmODsgvL5kvQW7qSJvJG6X+r5AjYum+Dgp1Tq+gQ3DT0ypH67oI2M/gwQvWDL/vEjm5ddS5v3sv490s4/+UP/oEBqI2qIsmbjj23TtaJ037ywo1gOL/erL3/iCk9nHMSrL7cu/QdbkyVth+hay0vucNzl4HKwi3Hkhb7+xSX3Qfqy1dUrhBJ/y2aWwyyXWR6zfPmPk8kvK2BWyKwVs9bMgjosKM2CniwIRq3g1YI4lg06O9R9qJ0KumAPZjk0F7pgv2Vhj2WBcwuyWRDLglwWJLQgkAUmLchDK0OsgRpSWK6vRoOYFrZ6lkv3WD9wTrs5y6M70HskC+g9X9YlJ/6ZIezpLA/dPbrHhNhNqmc++vuO/FU6180Yzifd+KRpC7syCxs1y1+Rdi0fIwRgOUDnAJ0DqWULu9XThLiXP6AOgvPZ1VVNw0XrOK+kr9aZKNRNcWoqVJvxfvJwVK8mrw5565c5qHqN/vuM+7/9MqVokNskZyHMR/LF5afFM7uoECHfGLzd84s6fZ2kt07znt51FWSBDlzBgd85sFgH3uLALRzYuAP/dFw6FgEsrYErS9SXIfPgux6dztApC/zZg6/aIehg/M6KgIgQCmOizQvpFMdnPnzaByb4dAgE5/DWaFviWYC25Rp1PF+CfoX7kOhDFIwNXjy4pufTKYyH/ivQwc8xhw8P9cG7Dxofrun71E6HT4TcQFUJ6SHuPTr3WQfMXgFM1+AWLmrDg+0AeI+RqO4DS8Aw3VHXgK1XbIWAAAqXxljpgoAAWaCqcEmHU87S1kPQcCCEf9sh6tRRnh4FsoMN5QErgCK+Q7hLuQJ0fy1YOcava7S7f3iYdCbqFAadayGVjvd/z/PFP+MDOY5pBDkGyU9anHMfz0e8CeyQlheesV668mYd0BHkKpSHi7Q4MF9YCPTlUbYkv1y2RpMtly5QuYYL80ZtuQwDanZXDnzBZkFA9kvHoDSGK6OaKydyHdnDtcmK4aEr+OkgobFge1aw0mWtSrhUwTVEKAKLqiCOwc6tkNopmIe6rIyCvnBkVdB3hX4riu+eLr4OZ4EuoS4rXdaqwNVUsXVxdHGpmOkHMgkHOQ8Vvz+AtelAlg5vHbpcebbrENSQGoEDS5kKrXQ2RN+UNcn8px/rSrkh+v6ffJ1RHhakgIrQGfmULGTNAVbE9kirHlU9onEJOj0yOQJjmCsd8dONSwf+MCNYgR3Q4T4dtgeEhyiwfDgEKHxZyLQB7TCQFa2LKgECABUXhFQ8OmQnUF37+suRCRb8jcokVDpvAtYX7Qs0iJ0PyG9/R2m+q7w+g4IXCPHbXO0k55v58HSX3gymIkvMB/o/xDKao336/Fu9llURX71lfetf7IpOGYXtrj6+Z0/OVzPV/3ev2H4pJ2ufOHHvUT3e3agHfnGP5hPcj4LW96gg5Md342B3CUDuHSHQXUKQez8Y5N4lBrn3g0HIiO5RQav7UdBdgrR3PyDt3SVIe/cD0t595on3AtLGIcbH/wKMUvujFDsAAA==",sy=""+new URL("0003.json-DvF3nMa-.gz",import.meta.url).href,ry=""+new URL("0004.json-hcjY8MvB.gz",import.meta.url).href,ay=""+new URL("0005.json-CUAu2cOX.gz",import.meta.url).href,oy=""+new URL("0006.json-CSG6txiN.gz",import.meta.url).href,ly=""+new URL("0007.json-CHeCV5dg.gz",import.meta.url).href,cy=""+new URL("0008.json-EnHP_6AB.gz",import.meta.url).href,hy=""+new URL("0009.json-IF5hqnDJ.gz",import.meta.url).href,dy=""+new URL("0010.json-CO4thB43.gz",import.meta.url).href,uy=""+new URL("0011.json-DN3sBwp4.gz",import.meta.url).href,fy=""+new URL("0012.json-CCrn3Nua.gz",import.meta.url).href,py=""+new URL("0013.json-nz634Jqi.gz",import.meta.url).href,my=""+new URL("0014.json-C7--35HG.gz",import.meta.url).href,gy=""+new URL("0015.json-D6-asOJD.gz",import.meta.url).href,_y=""+new URL("0016.json-wNIKBfH9.gz",import.meta.url).href,vy=""+new URL("0017.json-BgfEY3ud.gz",import.meta.url).href,xy=""+new URL("0018.json-DNdfMDTI.gz",import.meta.url).href,yy=""+new URL("0019.json-Y4SbIeEO.gz",import.meta.url).href,Sy=""+new URL("0020.json-BW5o2l0p.gz",import.meta.url).href,My=""+new URL("0021.json-3AgTLaKn.gz",import.meta.url).href,by=""+new URL("0022.json-C2i9fvQ6.gz",import.meta.url).href,Ey=""+new URL("0023.json-C-n-CgbO.gz",import.meta.url).href,wy=""+new URL("0024.json-CM_YSZ7T.gz",import.meta.url).href,Ty=""+new URL("0025.json-DEK_OYH7.gz",import.meta.url).href,Ay=""+new URL("0026.json-BJ3JQcZK.gz",import.meta.url).href,Ry=""+new URL("0027.json-DYE46kS5.gz",import.meta.url).href,Cy=""+new URL("0028.json-CBQGQSMH.gz",import.meta.url).href,Ly=""+new URL("0029.json-Dy6Qv1IG.gz",import.meta.url).href,Py=""+new URL("0030.json-H99b1MF3.gz",import.meta.url).href,Dy=""+new URL("0031.json-4BkV10dA.gz",import.meta.url).href,Iy=""+new URL("0032.json-DV4NpeYo.gz",import.meta.url).href,Uy=""+new URL("0033.json-DYuhQXlb.gz",import.meta.url).href,Ny=""+new URL("0034.json-uNFj-PH_.gz",import.meta.url).href,ky=""+new URL("0035.json-oeAfIMqv.gz",import.meta.url).href,Oy=""+new URL("0036.json-B8xRBktS.gz",import.meta.url).href,Fy=""+new URL("0037.json-5f5MviMp.gz",import.meta.url).href,zy=""+new URL("0038.json-BpNINfdh.gz",import.meta.url).href,By=""+new URL("0039.json-CoT7X1MB.gz",import.meta.url).href,Hy=""+new URL("0040.json-C3VtmRUY.gz",import.meta.url).href,Gy=""+new URL("0041.json-JOKso-FE.gz",import.meta.url).href,Vy=""+new URL("0042.json-CYUMvcyB.gz",import.meta.url).href,Wy=""+new URL("0043.json-JSAT03B7.gz",import.meta.url).href,Xy=""+new URL("0044.json-DgKyZGpV.gz",import.meta.url).href,$y=""+new URL("0045.json-CIIoBdTP.gz",import.meta.url).href,Yy=""+new URL("0046.json-BjU1d52Z.gz",import.meta.url).href,qy=""+new URL("0047.json-CSL4kWsz.gz",import.meta.url).href,jy=""+new URL("0048.json-D-UO1WoM.gz",import.meta.url).href,Ky=""+new URL("0049.json-CMG5EmR0.gz",import.meta.url).href,Zy=""+new URL("0050.json-CrWtC9x6.gz",import.meta.url).href,Jy=""+new URL("0051.json-CUi3SycO.gz",import.meta.url).href,Qy=""+new URL("0052.json-Cus4l8ZY.gz",import.meta.url).href,tS=""+new URL("0053.json-Dru5j05B.gz",import.meta.url).href,eS=""+new URL("0054.json-DrxeKLcW.gz",import.meta.url).href,nS=""+new URL("0055.json-Dl0N5dTr.gz",import.meta.url).href,iS=""+new URL("0056.json-B3Zj4eAA.gz",import.meta.url).href,sS=""+new URL("0057.json-DjlFW-85.gz",import.meta.url).href,rS=""+new URL("0058.json-BuKupuGj.gz",import.meta.url).href,aS=""+new URL("0059.json-DnTxYkMr.gz",import.meta.url).href,oS=""+new URL("0060.json-BAB0LXoG.gz",import.meta.url).href,lS=""+new URL("0061.json-6TvTf_66.gz",import.meta.url).href,cS=""+new URL("0062.json-CYERJQ9X.gz",import.meta.url).href,hS=""+new URL("0063.json-Bj-6D627.gz",import.meta.url).href,dS=""+new URL("0064.json-I1_ktoof.gz",import.meta.url).href,uS=""+new URL("0065.json-DSI3BnDr.gz",import.meta.url).href,fS=""+new URL("0066.json-DO-czj7J.gz",import.meta.url).href,pS=""+new URL("0067.json-Ssoq_4RW.gz",import.meta.url).href,mS=""+new URL("0068.json-dZHLioSp.gz",import.meta.url).href,gS=""+new URL("0069.json-gpnsNqoo.gz",import.meta.url).href,_S=""+new URL("0070.json--hJNiLk2.gz",import.meta.url).href,vS=""+new URL("0071.json-DTqKvfdy.gz",import.meta.url).href,xS=""+new URL("0072.json-Bkhvw4BE.gz",import.meta.url).href,yS=""+new URL("0073.json-kKTO-Ti7.gz",import.meta.url).href,SS=""+new URL("0074.json-Bi6wXi9W.gz",import.meta.url).href,MS=""+new URL("0075.json-D3SCmGqn.gz",import.meta.url).href,bS=""+new URL("0076.json-CDTtXZOD.gz",import.meta.url).href,ES=""+new URL("0077.json-C3ILfjhY.gz",import.meta.url).href,wS=""+new URL("0078.json-5bK9cHmd.gz",import.meta.url).href,TS=""+new URL("0079.json-lO6S2Egb.gz",import.meta.url).href,AS=""+new URL("0080.json-DMhPunSc.gz",import.meta.url).href,RS=""+new URL("0081.json-v2cKXYVX.gz",import.meta.url).href,CS=""+new URL("0082.json-D4HV10dO.gz",import.meta.url).href,LS=""+new URL("0083.json-CbZgeuLB.gz",import.meta.url).href,PS=""+new URL("0084.json-OGTuVy-8.gz",import.meta.url).href,DS=""+new URL("0085.json-DagAj-Ps.gz",import.meta.url).href,IS=""+new URL("0086.json-DBhvznDZ.gz",import.meta.url).href,US=""+new URL("0087.json-BW3pkdUz.gz",import.meta.url).href,NS=""+new URL("0088.json-DSAOliiH.gz",import.meta.url).href,kS=""+new URL("0089.json-CnRQcR_K.gz",import.meta.url).href,OS=""+new URL("0090.json-BNI-zW2u.gz",import.meta.url).href,FS=""+new URL("0091.json-DSC9WHvu.gz",import.meta.url).href,zS=""+new URL("0092.json-C8TAX_Nf.gz",import.meta.url).href,BS=""+new URL("0093.json-DisE0AFV.gz",import.meta.url).href,HS=""+new URL("0094.json-7uaIwZEq.gz",import.meta.url).href,GS=""+new URL("0095.json-DWbCWSud.gz",import.meta.url).href,VS=""+new URL("0096.json-C86Soozp.gz",import.meta.url).href,WS=""+new URL("0097.json-CuM0q64s.gz",import.meta.url).href,XS=""+new URL("0098.json-gWLed2HO.gz",import.meta.url).href,$S=""+new URL("0099.json-DleGvGaS.gz",import.meta.url).href,YS=""+new URL("0100.json-Bf-4EyA8.gz",import.meta.url).href,qS=""+new URL("0101.json-DKRkGhen.gz",import.meta.url).href,jS=""+new URL("0102.json-DeoysDvV.gz",import.meta.url).href,KS=""+new URL("0103.json-DGV8dPjX.gz",import.meta.url).href,ZS=""+new URL("0104.json-DKZfRiQk.gz",import.meta.url).href,JS=""+new URL("0105.json-C4NJj19R.gz",import.meta.url).href,QS=""+new URL("0106.json-DfgYHaPV.gz",import.meta.url).href,tM=""+new URL("0107.json-BANl_XzU.gz",import.meta.url).href,eM=""+new URL("0108.json-CXL7NnJw.gz",import.meta.url).href,nM=""+new URL("0109.json-6bbFH0N5.gz",import.meta.url).href,iM=""+new URL("0110.json-BazM7f0p.gz",import.meta.url).href,sM=""+new URL("0111.json-DORnRg-X.gz",import.meta.url).href,rM=""+new URL("0112.json-vbQCNNC9.gz",import.meta.url).href,aM=""+new URL("0113.json-Dm1wpZod.gz",import.meta.url).href,oM=""+new URL("0114.json-Dy78ubxM.gz",import.meta.url).href,lM=""+new URL("0115.json-BatNdm_9.gz",import.meta.url).href,cM=""+new URL("0116.json-qyIHLgNH.gz",import.meta.url).href,hM=""+new URL("0117.json-DABH2HMC.gz",import.meta.url).href,dM=""+new URL("0118.json-CCHegc1O.gz",import.meta.url).href,uM=""+new URL("0119.json-BhFCYbyz.gz",import.meta.url).href,fM=""+new URL("0120.json-CpDFTKv5.gz",import.meta.url).href,eh="kernel-city-pack",nh=1;function Br(i,t){if(i.format!==eh||i.format_version!==nh)throw new Error(`${t}: not a ${eh} v${nh} part`)}function xd(i){const t=new Array(i.length);let e=0;for(let n=0;n<i.length;n++)t[n]=e+=i[n];return t}function pM(i){let t=0;for(const[,s]of i)t+=s;const e=new Int32Array(t);let n=0;for(const[s,r]of i)e.fill(s,n,n+r),n+=r;return e}function On(i){const t=new Map;for(const e of Object.keys(i))t.set(Number(e),i[e]);return t}function mM(i,t){return i?`${i}/${t}`:t}function Ao(i){return i.slice(0,i.lastIndexOf(":"))}function gM(i){const t=i.slice(i.lastIndexOf(":")+1),e=t.indexOf("@");return e<0?t:t.slice(0,e)}function yd(i,t,e,n){return n?`${i}:${t}@${e}`:`${i}:${t}`}const _M=["Makefile","Kbuild"];function vM(i){const t=i.lastIndexOf(".");return(t>0?i.slice(0,t):i)+".o"}function xM(i){return Math.floor((.25+Math.sqrt(i)*.5)*1e4+.5)}function Ca(i,t,e){Br(i,"core");const n=i.tree,s=On(n.dirs.raw),r=n.dirs.path.map((h,d)=>s.get(d)??{path:h,files:n.dirs.files[d],lines:n.dirs.lines[d]}),a=n.files,o=On(a.raw),l=new Array(a.name.length);for(let h=0;h<a.name.length;h++){const d=o.get(h);if(d){l[h]=d;continue}const u=a.dir[h],f=u>=0?n.dirs.path[u]:"";l[h]={path:mM(f,a.name[h]),dir:f,lines:a.lines[h],bytes:a.bytes[h],language:n.languages[a.lang[h]]}}const c={...n.header,files:l,dirs:r};return n.has_kconfig,{tree:c,layout:SM(i,l)}}function yM(i,t,e){const n=i.tree,s=On(n.dirs.raw),r=On(n.files.raw),a=e.mlists;t.dirs.forEach((c,h)=>{const d=e.dir_maint[h];!s.has(h)&&d>=0&&(c.maintainers=a[d])});const o=e.kbuild,l=new Map;xd(o.file).forEach((c,h)=>{const d=o.makefile[h],u=n.files.dir[c],f=u>=0?n.dirs.path[u]:"",g=o.object[h];l.set(c,{makefile:d<2?`${f}/${_M[d]}`:o.makefiles[d-2],condition:o.conditions[o.condition[h]],object:g??vM(n.files.name[c])})}),t.files.forEach((c,h)=>{if(r.has(h))return;const d=e.file_maint[h];d>=0&&(c.maintainers=a[d]);const u=l.get(h);u&&(c.kbuild=u)}),e.has_maintainers&&(t.maintainers=e.maintainers)}function SM(i,t){const e=i.tree.dirs.path,{buildings:n,districts:s,header:r}=i.layout,a=On(n.raw),o=new Array(n.x8.length);for(let h=0;h<n.x8.length;h++){const d=a.get(h);if(d){o[h]=d;continue}const u=n.district[h],f=u>=0?Math.round(s.x[u]*8):0,g=u>=0?Math.round(s.z[u]*8):0,[y,m]=n.sizes[n.wd[h]],p=n.aligned?t[h].lines:0,S={path:n.aligned?t[h].path:n.path[h],x:(f+n.x8[h])/8,z:(g+n.z8[h])/8,w:y,d:m,height:(xM(p)+n.h[h])/1e4};u>=0&&(S.district=e[u]),o[h]=S}const l=On(s.raw),c=s.x.map((h,d)=>l.get(d)??{path:s.aligned?e[d]:s.path[d],x:h,z:s.z[d],w:s.w[d],d:s.d[d],depth:s.depth[d]});return{...r,districts:c,buildings:o}}function MM(i){Br(i,`shard ${i.shard}`);const t=i.symbols,e=On(t.raw),n=new Map;for(let o=0;o<t.name.length;o++){const l=`${t.file[o]}\0${t.name[o]}`;n.set(l,(n.get(l)??0)+1)}const s=new Array(t.name.length);for(let o=0;o<t.name.length;o++){const l=e.get(o);if(l){s[o]=l;continue}const c=i.files[t.file[o]],h=t.name[o],d=t.flags[o],u=t.start[o],f={id:yd(c,h,u,n.get(`${t.file[o]}\0${h}`)>1),name:h,kind:i.kinds[t.kind[o]],file:c,start_line:u,end_line:u+t.end[o],static:(d&1)!==0};d&8&&(f.inline=(d&2)!==0),f.exported=i.exports[t.exported[o]],d&16&&(f.kernel_doc=(d&4)!==0),d&32&&(f.signature=t.signature[o]),s[o]=f}const r=o=>o===null?null:o>=0?s[o].id:i.refs[-1-o],a=o=>{const l=On(o.raw),c=new Map(o.via),h=new Array(o.ord.length);let d=0;for(let u=0;u<o.ord.length;u++){d+=o.ord[u];const f=l.get(u);if(f){h[u]={ord:d,edge:f};continue}const g=r(o.caller[u]),y=r(o.callee[u]),[m,p,S]=i.classes[o.cls[u]],A={caller:g,callee:y,callee_name:o.name[u]??gM(y),kind:m,confidence:p,file:Ao(g),line:o.line[u],count:o.count[u]};c.has(u)&&(A.via=c.get(u)),A.source=S,h[u]={ord:d,edge:A}}return h};return{shard:i.shard,files:i.files,symbols:s,out:a(i.out),in:a(i.in)}}function bM(i,t){Br(i,"names");const e=xd(i.file),n=new Map;i.name.forEach((r,a)=>{const o=`${e[a]}\0${r}`;n.set(o,(n.get(o)??0)+1)});const s=On(i.ids);return i.name.map((r,a)=>{const o=t[e[a]].path,l=i.start[a];return{id:s.get(a)??yd(o,r,l,n.get(`${e[a]}\0${r}`)>1),name:r,file:o,start_line:l}})}async function EM(i){if(i.length<2||i[0]!==31||i[1]!==139)return i;const t=new Blob([i]).stream().pipeThrough(new DecompressionStream("gzip"));return new Uint8Array(await new Response(t).arrayBuffer())}function Sd(i,t=(...e)=>fetch(...e)){return async e=>{const n=await i(e);if(!n)throw new Error(`pack part ${e} is missing (run make package-T17)`);const s=await t(n);if(!s.ok)throw new Error(`${e}: HTTP ${s.status}`);return new Uint8Array(await s.arrayBuffer())}}const wM=new TextDecoder;class Md{constructor(t,e="data"){w(this,"source");w(this,"corePromise",null);w(this,"shardCache",new Map);w(this,"detailPromise",null);w(this,"namesPromise",null);w(this,"fileShardArr",null);w(this,"fileIndex",null);w(this,"fetched",[]);this.fetchPart=t,this.source=e}async bytes(t){const e=performance.now(),n=await this.fetchPart(t);return this.fetched.push({name:t,bytes:n.length,ms:performance.now()-e}),EM(n)}async json(t){return JSON.parse(wM.decode(await this.bytes(t)))}core(){return this.corePromise??(this.corePromise=this.json("core.json.gz").then(t=>(Br(t,"core.json.gz"),t))),this.corePromise}async docs(){const t=await this.core(),{tree:e,layout:n}=Ca(t),s=t.parts.symbols,r={tree:e,layout:n,source:this.source};return s&&(r.symbols={...s.symbols_header,symbols:[]},r.calls={...s.calls_header,edges:[]}),this.fileIndex=new Map(e.files.map((a,o)=>[a.path,o])),r}detail(t){return this.detailPromise??(this.detailPromise=(async()=>{const e=await this.core();yM(e,t,await this.json(e.parts.detail.file))})()),this.detailPromise}async kconfig(){const t=await this.core();return t.parts.kconfig?this.json(t.parts.kconfig.file):[]}async fileShards(){return this.fileShardArr||(this.fileShardArr=pM((await this.core()).file_shard)),this.fileShardArr}async shardOfFile(t){const e=await this.fileShards(),n=(await this.paths()).get(t);return n===void 0?void 0:e[n]}async shardsUnder(t){const e=await this.fileShards(),n=t?t+"/":"",s=new Set;for(const[r,a]of await this.paths())e[a]>=0&&r.startsWith(n)&&s.add(e[a]);return[...s].sort((r,a)=>r-a)}async paths(){if(!this.fileIndex){const{tree:t}=Ca(await this.core());this.fileIndex=new Map(t.files.map((e,n)=>[e.path,n]))}return this.fileIndex}shard(t){let e=this.shardCache.get(t);return e||(e=this.core().then(async n=>{const s=n.parts.shards[t];if(!s)throw new Error(`no shard ${t}`);return MM(await this.json(s.file))}),e.catch(()=>this.shardCache.delete(t)),this.shardCache.set(t,e)),e}names(){return this.namesPromise??(this.namesPromise=(async()=>{const t=await this.core(),e=t.parts.symbols;if(!e)return[];const{tree:n}=Ca(t);return bM(await this.json(e.names.file),n.files)})()),this.namesPromise}async overlayNames(){return Object.keys((await this.core()).parts.overlays).sort()}async traceOverlays(){const t=(await this.core()).parts.overlays;return Object.entries(t).filter(([,e])=>e.overlay==="trace").map(([e,n])=>({name:e,bytes:n.bytes,info:n.trace??{name:e,synthetic:!0,events:0}})).sort((e,n)=>e.name.localeCompare(n.name))}async overlay(t){const e=(await this.core()).parts.overlays[t];if(!e)throw new Error(`overlay ${t} is not in the pack`);const n=await this.json(e.file);if(!ci(n,"overlay"))throw new Error(`overlay ${t}: wrong contract or major version`);return n}configOverlay(t="arm64",e="defconfig"){return this.overlay(`config-${t}-${e}`)}contextOverlay(){return this.overlay("context")}churnOverlay(){return this.overlay("churn")}async initcalls(){var n;const t=(n=(await this.core()).parts.docs)==null?void 0:n.initcalls;if(!t)return null;const e=await this.json(t.file);if(!ci(e,"initcalls"))throw new Error("initcalls: wrong contract or major version");return e}async drivers(){var n;const t=(n=(await this.core()).parts.docs)==null?void 0:n.drivers;if(!t)return null;const e=await this.json(t.file);if(!ci(e,"drivers"))throw new Error("drivers: wrong contract or major version");return e}fetchedBytes(){return this.fetched.reduce((t,e)=>t+e.bytes,0)}}const bd=Object.assign({"../../../data/pkg/core.json.gz":Hx,"../../../data/pkg/detail.json.gz":Gx,"../../../data/pkg/doc/drivers.json.gz":Vx,"../../../data/pkg/doc/initcalls.json.gz":Wx,"../../../data/pkg/kconfig.json.gz":Xx,"../../../data/pkg/names.json.gz":$x,"../../../data/pkg/overlay/churn.json.gz":Yx,"../../../data/pkg/overlay/config-arm64-defconfig.json.gz":qx,"../../../data/pkg/overlay/context.json.gz":jx,"../../../data/pkg/overlay/trace-boot-qemu-virt-do_populate_rootfs.json.gz":Kx,"../../../data/pkg/overlay/trace-boot-qemu-virt-pl011_init.json.gz":Zx,"../../../data/pkg/overlay/trace-boot-qemu-virt-virtio_blk_init.json.gz":Jx,"../../../data/pkg/overlay/trace-boot-qemu-virt-virtio_mmio_init.json.gz":Qx,"../../../data/pkg/overlay/trace-boot-qemu-virt.json.gz":ty,"../../../data/pkg/sym/0000.json.gz":ey,"../../../data/pkg/sym/0001.json.gz":ny,"../../../data/pkg/sym/0002.json.gz":iy,"../../../data/pkg/sym/0003.json.gz":sy,"../../../data/pkg/sym/0004.json.gz":ry,"../../../data/pkg/sym/0005.json.gz":ay,"../../../data/pkg/sym/0006.json.gz":oy,"../../../data/pkg/sym/0007.json.gz":ly,"../../../data/pkg/sym/0008.json.gz":cy,"../../../data/pkg/sym/0009.json.gz":hy,"../../../data/pkg/sym/0010.json.gz":dy,"../../../data/pkg/sym/0011.json.gz":uy,"../../../data/pkg/sym/0012.json.gz":fy,"../../../data/pkg/sym/0013.json.gz":py,"../../../data/pkg/sym/0014.json.gz":my,"../../../data/pkg/sym/0015.json.gz":gy,"../../../data/pkg/sym/0016.json.gz":_y,"../../../data/pkg/sym/0017.json.gz":vy,"../../../data/pkg/sym/0018.json.gz":xy,"../../../data/pkg/sym/0019.json.gz":yy,"../../../data/pkg/sym/0020.json.gz":Sy,"../../../data/pkg/sym/0021.json.gz":My,"../../../data/pkg/sym/0022.json.gz":by,"../../../data/pkg/sym/0023.json.gz":Ey,"../../../data/pkg/sym/0024.json.gz":wy,"../../../data/pkg/sym/0025.json.gz":Ty,"../../../data/pkg/sym/0026.json.gz":Ay,"../../../data/pkg/sym/0027.json.gz":Ry,"../../../data/pkg/sym/0028.json.gz":Cy,"../../../data/pkg/sym/0029.json.gz":Ly,"../../../data/pkg/sym/0030.json.gz":Py,"../../../data/pkg/sym/0031.json.gz":Dy,"../../../data/pkg/sym/0032.json.gz":Iy,"../../../data/pkg/sym/0033.json.gz":Uy,"../../../data/pkg/sym/0034.json.gz":Ny,"../../../data/pkg/sym/0035.json.gz":ky,"../../../data/pkg/sym/0036.json.gz":Oy,"../../../data/pkg/sym/0037.json.gz":Fy,"../../../data/pkg/sym/0038.json.gz":zy,"../../../data/pkg/sym/0039.json.gz":By,"../../../data/pkg/sym/0040.json.gz":Hy,"../../../data/pkg/sym/0041.json.gz":Gy,"../../../data/pkg/sym/0042.json.gz":Vy,"../../../data/pkg/sym/0043.json.gz":Wy,"../../../data/pkg/sym/0044.json.gz":Xy,"../../../data/pkg/sym/0045.json.gz":$y,"../../../data/pkg/sym/0046.json.gz":Yy,"../../../data/pkg/sym/0047.json.gz":qy,"../../../data/pkg/sym/0048.json.gz":jy,"../../../data/pkg/sym/0049.json.gz":Ky,"../../../data/pkg/sym/0050.json.gz":Zy,"../../../data/pkg/sym/0051.json.gz":Jy,"../../../data/pkg/sym/0052.json.gz":Qy,"../../../data/pkg/sym/0053.json.gz":tS,"../../../data/pkg/sym/0054.json.gz":eS,"../../../data/pkg/sym/0055.json.gz":nS,"../../../data/pkg/sym/0056.json.gz":iS,"../../../data/pkg/sym/0057.json.gz":sS,"../../../data/pkg/sym/0058.json.gz":rS,"../../../data/pkg/sym/0059.json.gz":aS,"../../../data/pkg/sym/0060.json.gz":oS,"../../../data/pkg/sym/0061.json.gz":lS,"../../../data/pkg/sym/0062.json.gz":cS,"../../../data/pkg/sym/0063.json.gz":hS,"../../../data/pkg/sym/0064.json.gz":dS,"../../../data/pkg/sym/0065.json.gz":uS,"../../../data/pkg/sym/0066.json.gz":fS,"../../../data/pkg/sym/0067.json.gz":pS,"../../../data/pkg/sym/0068.json.gz":mS,"../../../data/pkg/sym/0069.json.gz":gS,"../../../data/pkg/sym/0070.json.gz":_S,"../../../data/pkg/sym/0071.json.gz":vS,"../../../data/pkg/sym/0072.json.gz":xS,"../../../data/pkg/sym/0073.json.gz":yS,"../../../data/pkg/sym/0074.json.gz":SS,"../../../data/pkg/sym/0075.json.gz":MS,"../../../data/pkg/sym/0076.json.gz":bS,"../../../data/pkg/sym/0077.json.gz":ES,"../../../data/pkg/sym/0078.json.gz":wS,"../../../data/pkg/sym/0079.json.gz":TS,"../../../data/pkg/sym/0080.json.gz":AS,"../../../data/pkg/sym/0081.json.gz":RS,"../../../data/pkg/sym/0082.json.gz":CS,"../../../data/pkg/sym/0083.json.gz":LS,"../../../data/pkg/sym/0084.json.gz":PS,"../../../data/pkg/sym/0085.json.gz":DS,"../../../data/pkg/sym/0086.json.gz":IS,"../../../data/pkg/sym/0087.json.gz":US,"../../../data/pkg/sym/0088.json.gz":NS,"../../../data/pkg/sym/0089.json.gz":kS,"../../../data/pkg/sym/0090.json.gz":OS,"../../../data/pkg/sym/0091.json.gz":FS,"../../../data/pkg/sym/0092.json.gz":zS,"../../../data/pkg/sym/0093.json.gz":BS,"../../../data/pkg/sym/0094.json.gz":HS,"../../../data/pkg/sym/0095.json.gz":GS,"../../../data/pkg/sym/0096.json.gz":VS,"../../../data/pkg/sym/0097.json.gz":WS,"../../../data/pkg/sym/0098.json.gz":XS,"../../../data/pkg/sym/0099.json.gz":$S,"../../../data/pkg/sym/0100.json.gz":YS,"../../../data/pkg/sym/0101.json.gz":qS,"../../../data/pkg/sym/0102.json.gz":jS,"../../../data/pkg/sym/0103.json.gz":KS,"../../../data/pkg/sym/0104.json.gz":ZS,"../../../data/pkg/sym/0105.json.gz":JS,"../../../data/pkg/sym/0106.json.gz":QS,"../../../data/pkg/sym/0107.json.gz":tM,"../../../data/pkg/sym/0108.json.gz":eM,"../../../data/pkg/sym/0109.json.gz":nM,"../../../data/pkg/sym/0110.json.gz":iM,"../../../data/pkg/sym/0111.json.gz":sM,"../../../data/pkg/sym/0112.json.gz":rM,"../../../data/pkg/sym/0113.json.gz":aM,"../../../data/pkg/sym/0114.json.gz":oM,"../../../data/pkg/sym/0115.json.gz":lM,"../../../data/pkg/sym/0116.json.gz":cM,"../../../data/pkg/sym/0117.json.gz":hM,"../../../data/pkg/sym/0118.json.gz":dM,"../../../data/pkg/sym/0119.json.gz":uM,"../../../data/pkg/sym/0120.json.gz":fM}),La=Object.assign({"./fixture-pkg/core.json.gz":()=>Lt(()=>import("./core.json-sx9dCqjQ.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/detail.json.gz":()=>Lt(()=>import("./detail.json-BMraRhrl.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/doc/drivers.json.gz":()=>Lt(()=>import("./drivers.json-B3NZwY06.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/doc/initcalls.json.gz":()=>Lt(()=>import("./initcalls.json-T91ErzOQ.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/kconfig.json.gz":()=>Lt(()=>import("./kconfig.json-Cr0ImgQQ.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/names.json.gz":()=>Lt(()=>import("./names.json-Ct54UAKt.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/overlay/churn.json.gz":()=>Lt(()=>import("./churn.json-ChjUD7mP.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/overlay/config-arm64-defconfig.json.gz":()=>Lt(()=>import("./config-arm64-defconfig.json-9jMHW4uS.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/overlay/context.json.gz":()=>Lt(()=>import("./context.json-X1zAq0hT.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/sym/0000.json.gz":()=>Lt(()=>import("./0000.json-0r_sDXK0.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/sym/0001.json.gz":()=>Lt(()=>import("./0001.json-DB0blDCc.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/sym/0002.json.gz":()=>Lt(()=>import("./0002.json-C-tDG-oG.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/sym/0003.json.gz":()=>Lt(()=>import("./0003.json-D49qDvD1.js"),[],import.meta.url).then(i=>i.default),"./fixture-pkg/sym/0004.json.gz":()=>Lt(()=>import("./0004.json-CpfcmTjK.js"),[],import.meta.url).then(i=>i.default)});function TM(i,t){return e=>i[t+e]}function AM(){return"../../../data/pkg/core.json.gz"in bd}function RM(){return new Md(Sd(TM(bd,"../../../data/pkg/")),"data")}function CM(){return new Md(Sd(i=>{var t;return(t=La["./fixture-pkg/"+i])==null?void 0:t.call(La)}),"fixtures (packed)")}function Ed(){return AM()?RM():CM()}const ms="pin";class Ro extends Error{}function Co(i){const t=i.generated_by.params;return Array.isArray(t==null?void 0:t.union_of)?t.union_of:null}function ih(i){return i.generated_by.synthetic===!0||/^SYNTHETIC/i.test(i.generated_by.provenance??"")}function wd(i,t){const e=[],n=Co(i);if(!n)return["pin layout has no generated_by.params.union_of (not a T6 union layout)"];i.tag!==void 0&&e.push(`pin layout has tag ${i.tag}; expected none`);const s=JSON.stringify(n);for(const a of t){if(!a.tag){e.push("a tag layout has no 'tag'");continue}const o=Co(a);(!o||JSON.stringify(o)!==s)&&e.push(`${a.tag}: union_of ${JSON.stringify(o)} differs from the pin's ${s}`),n.includes(a.tag)||e.push(`${a.tag}: not in the pin's union_of`),a.kernel.commit!==i.kernel.commit&&e.push(`${a.tag}: kernel.commit differs from the pin's`)}const r=t.map(a=>a.tag);return new Set(r).size!==r.length&&e.push("duplicate tag layouts"),e}function LM(i,t=[],e=[]){const n=s=>{const r=t.indexOf(s);if(r>=0)return r;const a=e.indexOf(s);return t.length+(a>=0?a:e.length)};return i.slice().sort((s,r)=>n(s)-n(r)||(s<r?-1:s>r?1:0))}function PM(i,t,e=[]){const n=wd(i,t);if(n.length)throw new Ro("tag layouts can't be used: "+n.join("; "));const s=new Map(t.map(c=>[c.tag,c])),a=[...LM([...s.keys()],e,Co(i)??[]).map(c=>s.get(c)),i],o=a.map(c=>{const h=new Map;for(const g of c.buildings)h.set(g.path,g.height);const d=ih(c),u=c.tag??ms,f=(u===ms?`pin ${c.kernel.commit.slice(0,12)}`:u)+(d&&u!==ms?" (synthetic)":"");return{step:{id:u,label:f,synthetic:d},heights:h,boxes:null,doc:c}}),l=a.some(ih);return{source:"layouts",synthetic:l,steps:o.map(c=>c.step),heightsFor(c,h,d){const u=o[d].heights,f=new Float32Array(c.length);for(let g=0;g<c.length;g++)f[g]=u.get(c[g])??0;return f},ghostsAt(c,h){const d=o[h],u=[];for(const f of d.doc.buildings)c.has(f.path)||u.push({path:f.path,x:f.x,z:f.z,w:f.w,d:f.d,height:f.height});return u},describe:()=>`${t.length} tag layout${t.length===1?"":"s"} + pin, one union packing${l?" (SYNTHETIC)":""}`}}function Td(i,t){return i?i.first_tag!=null?t.includes(i.first_tag)?"added":"unknown":i.last_tag!=null?"before":"unknown":"before"}function DM(i){if(i.contract!=="overlay"||i.overlay!=="churn")throw new Ro("not a churn overlay");if(Number(String(i.schema_version).split(".")[0])!==1)throw new Ro(`churn schema_version ${i.schema_version} not supported`);const t=i.window.tags??[],e=new Map;let n=0;const s={added:0,before:0,unknown:0};for(const r of i.files)e.set(r.path,r),n=Math.max(n,r.commits),s[Td(r,t)]++;return{doc:i,tags:t,byPath:e,maxCommits:n,counts:s}}function Ad(i,t){return!i||i.first_tag==null?-1:t.indexOf(i.first_tag)}function hr(i){const t=i.tags;return{source:"churn",synthetic:!1,steps:[...t.map(n=>({id:n,label:n,synthetic:!1})),{id:ms,label:`pin ${i.doc.kernel.commit.slice(0,12)}`,synthetic:!1}],heightsFor(n,s,r){const a=new Float32Array(n.length);for(let o=0;o<n.length;o++){const l=Ad(i.byPath.get(n[o]),t);a[o]=l>r?0:s[o]}return a},ghostsAt:()=>[],describe:()=>`churn ${i.doc.window.from}..${i.doc.window.to.slice(0,12)}: files added in the window rise at their first tag; heights are the pin's (no per-tag layouts yet)`}}const sh=Object.assign({});async function IM(i){const t=await fetch(i);if(!t.ok)throw new Error(`${i}: HTTP ${t.status}`);return await t.json()}async function Rd(i=Ed()){const t=await i.churnOverlay();return{churn:DM(t),source:`${i.source} churn (${t.files.length} files)`}}async function Cd(){const i=[];for(const t of Object.keys(sh).sort())i.push(await IM(await sh[t]()));return i}function UM(i,t,e){if(t.length){const n=wd(i,t);if(!n.length){const s=PM(i,t,(e==null?void 0:e.tags)??[]);return{history:s,note:s.describe()}}return e?{history:hr(e),note:`tag layouts ignored (${n[0]}); `+hr(e).describe()}:{history:null,note:"tag layouts ignored: "+n[0]}}return e?{history:hr(e),note:hr(e).describe()}:{history:null,note:"no history data"}}const Ld=[{id:"commits",label:"Commits in window"},{id:"age",label:"Added in window"},{id:"none",label:"No tint"}],Lo=[[0,"0"],[1,"1"],[2,"2-3"],[4,"4-7"],[8,"8-15"],[16,"16-31"],[32,"32-63"],[64,"64+"]];function NM(){const i=Ge().ramps.churn;return Lo.map(([t,e],n)=>[t,ue(i[n]),e])}function kM(i){const t=Ge().ramps.churn;let e=0;for(let n=0;n<Lo.length;n++)i>=Lo[n][0]&&(e=n);return ue(t[e])}const gs=()=>Ge().ramps.age,Gi={get before(){return ue(gs().before)},get unknown(){return ue(gs().unknown)},get newHere(){return ue(gs().newHere)}};function Po(i,t){const e=t<=1?1:Math.min(1,Math.max(0,i/(t-1)));return gd(ue(gs().rampFrom),ue(gs().rampTo),e)}function OM(i,t,e,n){if(i==="none")return null;const s=e.byPath.get(t);if(i==="commits")return kM((s==null?void 0:s.commits)??0);const r=Td(s,e.tags);return r==="before"?Gi.before:r==="unknown"?Gi.unknown:n!==null&&s.first_tag===n?Gi.newHere:Po(Ad(s,e.tags),e.tags.length)}function FM(i){return"#"+i.toString(16).padStart(6,"0")}function zM(i,t){if(i==="commits")return NM().map(([,e,n])=>[e,n+(n==="1"?" commit":" commits")]);if(i==="age"&&t){const e=t.tags.length,n=[[Gi.before,`before ${t.doc.window.from} (${t.counts.before.toLocaleString()} with churn entry)`]];return e&&(n.push([Po(0,e),`added at ${t.tags[0]}`]),e>1&&n.push([Po(e-1,e),`added at ${t.tags[e-1]}`])),n.push([Gi.newHere,"added at the slider's tag"]),n.push([Gi.unknown,`unknown: before ${t.doc.window.from} or after ${t.tags[e-1]??"last tag"} (${t.counts.unknown})`]),n}return[]}function Pd(i){const t=e=>i.setHeights(n=>e[n]);return{kind:"api",begin:()=>{},frame:t,end:t}}function BM(i){const t=i,e=t.index;return!!e&&e.h instanceof Float32Array&&!!e.chunkOf&&!!e.slotOf&&Array.isArray(t.chunkMeshes)&&t.chunkMeshes.every(n=>{var s;return((s=n.instanceMatrix)==null?void 0:s.array)instanceof Float32Array})}function HM(i){if(!BM(i))return Pd(i);const t=i,e=t.index,n=t.chunkMeshes.map(r=>r.instanceMatrix.array),s=r=>{for(let a=0;a<e.count;a++){const o=r[a];e.h[a]=o,n[e.chunkOf[a]][e.slotOf[a]*16+5]=o>Fi?o:Fi}for(const a of t.chunkMeshes)a.instanceMatrix.needsUpdate=!0};return{kind:"fast",begin(r,a){i.setHeights(o=>Math.max(r[o],a[o])),s(r)},frame:s,end:r=>i.setHeights(a=>r[a])}}function rh(i,t){return t==="fast"?HM(i):Pd(i)}function Dd(i){return i<.5?4*i*i*i:1-Math.pow(-2*i+2,3)/2}function dr(i,t,e,n){const s=Dd(Math.min(1,Math.max(0,e)));for(let r=0;r<n.length;r++){const a=i[r],o=Number.isNaN(t[r])?a:t[r];n[r]=a+(o-a)*s}return n}class GM{constructor(t,e,n,s=900,r=.5,a=()=>performance.now()){w(this,"t",0);w(this,"sinceWrite",1/0);w(this,"buf");w(this,"times",[]);w(this,"done",!1);this.from=t,this.to=e,this.writer=n,this.durationMs=s,this.budget=r,this.now=a,this.buf=new Float32Array(t.length),this.timed(()=>n.begin(t,e))}timed(t){const e=this.now();t(),this.times.push(this.now()-e)}tick(t){if(this.done)return!1;if(this.t+=t,this.sinceWrite+=t,this.t>=this.durationMs)return this.finish(),!1;const e=this.times[this.times.length-1]??0;return this.sinceWrite*this.budget>=e&&(dr(this.from,this.to,this.t/this.durationMs,this.buf),this.timed(()=>this.writer.frame(this.buf)),this.sinceWrite=0),!0}finish(){if(this.done)return;this.done=!0;const t=dr(this.from,this.to,1,this.buf);this.timed(()=>this.writer.end(t))}current(){return this.done?dr(this.from,this.to,1,new Float32Array(this.buf.length)):dr(this.from,this.to,this.t/this.durationMs,new Float32Array(this.buf.length))}stats(){const t=this.times.length,e=this.times.reduce((n,s)=>n+s,0);return{writes:t,meanMs:t?e/t:0,maxMs:t?Math.max(...this.times):0,lastMs:this.times[t-1]??0}}}const VM=11581640;function ah(i,t){var r;const e=new Map(i.map(a=>[a.path,a])),n=new Map(t.map(a=>[a.path,a])),s=[];for(const[a,o]of e)s.push({box:n.get(a)??o,h0:o.height,h1:((r=n.get(a))==null?void 0:r.height)??0});for(const[a,o]of n)e.has(a)||s.push({box:o,h0:0,h1:o.height});return s}class WM{constructor(){w(this,"group",new yn);w(this,"mesh",null);w(this,"geometry",new dn(1,1,1).translate(0,.5,0));w(this,"material",new Zo({color:VM,transparent:!0,opacity:.28,depthWrite:!1}));w(this,"moves",[]);w(this,"mat",new Zt);this.group.name="T15.ghosts"}get count(){return this.moves.filter(t=>t.h1>0).length}set(t,e=0){this.moves=t,(!this.mesh||this.mesh.instanceMatrix.count<t.length)&&(this.mesh&&(this.group.remove(this.mesh),this.mesh.dispose(),this.mesh=null),t.length&&(this.mesh=new Cr(this.geometry,this.material,Math.max(64,t.length)),this.mesh.name="T15.ghostMesh",this.mesh.renderOrder=5,this.group.add(this.mesh))),this.setT(e)}setT(t){const e=this.mesh;if(!e)return;const n=Dd(Math.min(1,Math.max(0,t)));this.moves.forEach((s,r)=>{const a=s.h0+(s.h1-s.h0)*n;this.mat.makeScale(s.box.w,Math.max(a,.001),s.box.d).setPosition(s.box.x,0,s.box.z),e.setMatrixAt(r,this.mat)}),e.count=this.moves.length,e.instanceMatrix.needsUpdate=!0,e.computeBoundingSphere()}settle(){this.set(this.moves.filter(t=>t.h1>0).map(t=>({box:t.box,h0:t.h1,h1:t.h1})),1)}clear(){this.set([]),this.mesh&&(this.mesh.count=0)}dispose(){var t;(t=this.mesh)==null||t.dispose(),this.geometry.dispose(),this.material.dispose()}}class XM{constructor(t,e,n={}){w(this,"ghosts",new WM);w(this,"view",null);w(this,"paths",[]);w(this,"pathSet",new Set);w(this,"base",new Float32Array(0));w(this,"shown",new Float32Array(0));w(this,"targets",new Map);w(this,"anim",null);w(this,"offFrame",null);w(this,"stepIx");w(this,"mode");w(this,"playTimer",null);w(this,"listeners",new Set);w(this,"settledCbs",new Set);w(this,"lastStats",null);w(this,"writerKind");w(this,"durationMs");w(this,"playStepMs");this.history=t,this.churn=e,this.stepIx=t?t.steps.length-1:0,this.mode=n.mode??(e?"commits":"none"),this.writerKind=n.writer??"fast",this.durationMs=n.durationMs??900,this.playStepMs=n.playStepMs??1600}attach(t){if(this.view===t)return;this.detach(!1),this.view=t;const e=t.model.index;this.paths=Array.from(e.paths),this.pathSet=new Set(this.paths),this.base=Float32Array.from(t.model.layout.buildings.map(n=>n.height)),this.targets.clear(),this.shown=this.target(this.stepIx),t.model.setHeights(n=>this.shown[n]),t.overlays.add(this.ghosts.group),this.ghosts.set(ah([],this.ghostsAt(this.stepIx)),1),this.applyColors(),t.invalidate(),this.emit()}detach(t=!0){var n,s;(n=this.anim)==null||n.finish(),this.anim=null,(s=this.offFrame)==null||s.call(this),this.offFrame=null;const e=this.view;e&&(t&&(e.model.setHeights(r=>this.base[r]),e.model.setTint("history",hi.history,null)),e.overlays.remove(this.ghosts.group),this.ghosts.clear(),e.invalidate(),this.view=null)}dispose(){this.pause(),this.detach(!0),this.ghosts.dispose()}get step(){return this.stepIx}get stepId(){var t,e;return((e=(t=this.history)==null?void 0:t.steps[this.stepIx])==null?void 0:e.id)??null}state(){var e;let t=0;for(let n=0;n<this.shown.length;n++)this.shown[n]<=0&&this.base[n]>0&&t++;return{step:this.stepIx,steps:((e=this.history)==null?void 0:e.steps.length)??0,mode:this.mode,playing:this.playTimer!==null,animating:!!this.anim&&!this.anim.done,absent:t,ghosts:this.ghosts.count,lastAnimation:this.lastStats}}onChange(t){return this.listeners.add(t),()=>{this.listeners.delete(t)}}onSettled(t){return this.settledCbs.add(t),()=>{this.settledCbs.delete(t)}}emit(){const t=this.state();this.listeners.forEach(e=>e(t))}setMode(t){var e;this.mode=t,this.applyColors(),(e=this.view)==null||e.invalidate(),this.emit()}setStep(t,e=!0){var u,f;if(!this.history)return;const n=this.history.steps.length,s=Math.max(0,Math.min(n-1,Math.round(t))),r=this.stepIx;this.stepIx=s;const a=this.view;if(!a){this.emit();return}const o=this.anim&&!this.anim.done?this.anim.current():this.shown;(u=this.anim)==null||u.finish(),(f=this.offFrame)==null||f.call(this),this.offFrame=null;const l=this.target(s),c=ah(this.ghostsAt(r),this.ghostsAt(s));if(this.mode==="age"&&this.applyColors(),!e||this.durationMs<=0){this.anim=null,rh(a.model,this.writerKind).end(l),this.shown=l,this.ghosts.set(c,1),this.ghosts.settle(),a.invalidate(),this.settled();return}const h=new GM(o,l,rh(a.model,this.writerKind),this.durationMs);this.anim=h,this.ghosts.set(c,0);let d=0;this.offFrame=a.onBeforeFrame(g=>{if(h!==this.anim)return!1;const y=g*1e3;d+=y;const m=h.tick(y);return this.ghosts.setT(d/this.durationMs),m||(this.shown=l,this.lastStats=h.stats(),this.ghosts.settle(),this.offFrame=null,this.anim=null,this.settled()),m}),this.emit()}next(){this.setStep(this.stepIx+1)}prev(){this.setStep(this.stepIx-1)}play(){!this.history||this.playTimer||(this.stepIx>=this.history.steps.length-1&&this.setStep(0),this.playTimer=setInterval(()=>{if(!this.history||this.stepIx>=this.history.steps.length-1){this.pause();return}this.next()},this.playStepMs),this.emit())}pause(){this.playTimer&&clearInterval(this.playTimer),this.playTimer=null,this.emit()}togglePlay(){this.playTimer?this.pause():this.play()}finishNow(){var e;const t=this.anim;!t||t.done||(t.finish(),this.shown=t.to,this.lastStats=t.stats(),(e=this.offFrame)==null||e.call(this),this.offFrame=null,this.ghosts.setT(1),this.ghosts.settle(),this.settled())}settled(){var t;(t=this.view)==null||t.invalidate(),this.settledCbs.forEach(e=>e()),this.emit()}target(t){let e=this.targets.get(t);if(!e){e=this.history?this.history.heightsFor(this.paths,this.base,t):Float32Array.from(this.base);for(let n=0;n<e.length;n++)Number.isNaN(e[n])&&(e[n]=this.base[n]);this.targets.set(t,e)}return e}ghostsAt(t){return this.history?this.history.ghostsAt(this.pathSet,t):[]}applyColors(){const t=this.view;if(!t)return;const e=this.churn;if(!e||this.mode==="none"){t.model.setTint("history",hi.history,null);return}const n=this.stepId,s=n&&n!==ms?n:null,r=this.mode;t.model.setTint("history",hi.history,(a,o)=>OM(r,o,e,s))}}const $M=`
.kc-t15-panel { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 5;
  width: min(760px, calc(100% - 24px)); box-sizing: border-box; padding: 10px 14px 8px; border-radius: var(--kc-radius-lg, 10px);
  background: var(--kc-surface-glass, rgba(12, 16, 22, 0.88)); color: var(--kc-text-primary, #d8dee9);
  border: 1px solid var(--kc-border-subtle, transparent); box-shadow: var(--kc-elev-2, none);
  font: var(--kc-fs-xs, 12px)/1.5 var(--kc-font-mono, ui-monospace, monospace); }
.kc-ovh-item.kc-t15-panel { position: relative; left: auto; bottom: auto; transform: none; width: 100%; }
.kc-t15-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.kc-t15-row + .kc-t15-row { margin-top: 4px; }
.kc-t15-panel input[type=range] { flex: 1; min-width: 160px; accent-color: var(--kc-accent, #ffb454); }
.kc-t15-tag { min-width: 12em; text-align: right; color: var(--kc-accent-text, #ffe08a); font-weight: 600; }
.kc-t15-ticks { display: flex; justify-content: space-between; color: var(--kc-text-muted, #7d8899); font-size: 10px; margin: 0 4px; }
.kc-t15-legend { display: flex; flex-wrap: wrap; gap: 2px 12px; color: var(--kc-text-secondary, #aab4c3); }
.kc-t15-legend i { display: inline-block; width: 10px; height: 10px; margin-right: 4px; vertical-align: -1px; border-radius: 3px;
  box-shadow: 0 0 0 1px var(--kc-border-subtle, transparent); }
.kc-t15-note { color: var(--kc-text-muted, #7d8899); }
.kc-t15-synth { color: var(--kc-danger-fg, #fff); background: var(--kc-danger-fill, #8a2f2f); padding: 0 6px; border-radius: 3px; font-weight: bold; }
`;function Ae(i,t,e){const n=document.createElement(i);return t&&(n.className=t),e!==void 0&&(n.textContent=e),n}class YM{constructor(t,e,n=""){w(this,"root");w(this,"range");w(this,"tag");w(this,"play");w(this,"mode");w(this,"legend");w(this,"note");w(this,"perf");w(this,"ticks");w(this,"off");if(this.ctl=t,!document.getElementById("kc-t15-style")){const u=Ae("style");u.id="kc-t15-style",u.textContent=$M,document.head.append(u)}const s=t.history;this.root=Ae("div","kc-t15-panel"),this.root.addEventListener("pointerdown",u=>u.stopPropagation()),this.root.addEventListener("keydown",u=>u.stopPropagation());const r=Ae("div","kc-t15-row");this.play=Ae("button",void 0,"Play"),this.play.title="Play through the tags (Shift+Y)",this.play.onclick=()=>t.togglePlay(),this.range=Ae("input","ds-slider"),this.range.type="range",this.range.setAttribute("aria-label","Tag"),this.range.min="0",this.range.max=String(Math.max(0,((s==null?void 0:s.steps.length)??1)-1)),this.range.step="1",this.range.disabled=!s,this.range.oninput=()=>t.setStep(Number(this.range.value)),this.tag=Ae("span","kc-t15-tag"),r.append(this.play,this.range,this.tag),this.ticks=Ae("div","kc-t15-ticks");const a=(s==null?void 0:s.steps)??[],o=Math.max(1,Math.ceil(a.length/8));a.forEach((u,f)=>{(f%o===0||f===a.length-1)&&this.ticks.append(Ae("span",void 0,u.id==="pin"?"pin":u.id))});const l=Ae("div","kc-t15-row");this.mode=Ae("select");for(const u of Ld){const f=Ae("option",void 0,u.label);f.value=u.id,u.id!=="none"&&!t.churn&&(f.disabled=!0),this.mode.append(f)}this.mode.onchange=()=>t.setMode(this.mode.value),this.legend=Ae("div","kc-t15-legend"),l.append(this.mode,this.legend);const c=Ae("div","kc-t15-row kc-t15-note");s!=null&&s.synthetic&&c.append(Ae("span","kc-t15-synth","SYNTHETIC tags: invented history, not kernel data")),c.append(Ae("span",void 0,e)),this.note=c,this.perf=Ae("div","kc-t15-row kc-t15-note"),this.perf.dataset.extra=n,this.root.append(r,this.ticks,l,this.note,this.perf);const h=t.onChange(u=>this.update(u)),d=Do(()=>this.update(t.state()));this.off=()=>{h(),d()},this.update(t.state())}update(t){const e=this.ctl.history,n=e==null?void 0:e.steps[t.step];document.activeElement!==this.range?this.range.value=String(t.step):Number(this.range.value)!==t.step&&!t.animating&&(this.range.value=String(t.step)),this.tag.textContent=n?`${n.label}  ${t.step+1}/${t.steps}`:"no history",this.play.textContent=t.playing?"Pause":"Play",this.mode.value=t.mode,this.legend.replaceChildren(...zM(t.mode,this.ctl.churn).map(([r,a])=>{const o=Ae("span"),l=Ae("i");return l.style.background=FM(r),o.append(l,document.createTextNode(a)),o}));const s=t.lastAnimation;this.perf.textContent=`${t.absent.toLocaleString()} buildings not present at this step`+(t.ghosts?`, ${t.ghosts.toLocaleString()} ghost buildings (deleted before the pin)`:"")+(s?` | last rise/sink: ${s.writes} height writes, mean ${s.meanMs.toFixed(1)} ms, max ${s.maxMs.toFixed(1)} ms (${this.ctl.writerKind})`:"")+(this.perf.dataset.extra?` | ${this.perf.dataset.extra}`:"")}dispose(){this.off(),this.root.remove()}}function qM(i,t){var e;return((e=i.overlay)==null?void 0:e.call(i,t))??null}function Pa(i){if(!i.store.get().overlays.roads)return!1;const t=qM(i,"roads");return!t||typeof t.rebuild!="function"?!1:(t.rebuild(),!0)}class jM{constructor(t=KM){w(this,"id","history");w(this,"label","History");w(this,"key","Y");w(this,"ctl",null);w(this,"ctlLayout",null);w(this,"panel",null);w(this,"ctx",null);w(this,"city",null);w(this,"offView",null);w(this,"offCmds",[]);w(this,"data",null);w(this,"enabled",!1);this.load=t}setEnabled(t,e){var s;if(this.enabled=t,(s=this.offView)==null||s.call(this),this.offView=null,!t){this.offCmds.forEach(r=>r()),this.offCmds=[],this.teardown(),Pa(e),this.ctx=null;return}this.ctx=e,this.offCmds.length||(this.offCmds=this.commands().map(r=>e.registerCommand(r)));const n=zr(e.scene());n!==this.city&&this.teardown(),n&&(this.city=n,this.data??(this.data=this.load().catch(r=>({churn:null,tags:[],error:String(r)}))),this.data.then(r=>{!this.enabled||this.city!==n||this.offView||(this.offView=n.onView(a=>this.attach(a,r)))}))}async ready(){await this.data,await Promise.resolve()}attach(t,e){var a,o,l;const n=t.model.layout;if(this.ctl&&this.ctlLayout!==n&&this.teardown(!1),!this.ctl){const c=((a=e.churn)==null?void 0:a.churn)??null,{history:h,note:d}=UM(n,e.tags,c);this.ctl=new XM(h,c),this.ctlLayout=n,this.ctl.onSettled(()=>{this.ctx&&Pa(this.ctx)});const u=e.churn?`colours: ${e.churn.source}`:`colours: none (${e.error??"no churn data"})`;typeof document<"u"&&(this.panel=new YM(this.ctl,`${d}. ${u}`))}this.ctl.attach(t);const s=t.renderer.domElement.parentElement,r=((l=(o=this.ctx)==null?void 0:o.overlayHost)==null?void 0:l.call(o))??s;r&&this.panel&&this.panel.root.parentElement!==r&&No(this.panel.root,this.ctx,s,{wide:!0}),this.ctx&&Pa(this.ctx)}teardown(t=!0){var e,n,s;t?(e=this.ctl)==null||e.dispose():(n=this.ctl)==null||n.detach(!1),this.ctl=null,this.ctlLayout=null,(s=this.panel)==null||s.dispose(),this.panel=null,t&&(this.city=null)}commands(){const t=()=>{var e;return!!((e=this.ctl)!=null&&e.history)};return[{id:"history-prev",title:"History: previous tag",key:"Shift+ArrowLeft",group:"Overlays",enabled:t,run:()=>{var e;return(e=this.ctl)==null?void 0:e.prev()}},{id:"history-next",title:"History: next tag",key:"Shift+ArrowRight",group:"Overlays",enabled:t,run:()=>{var e;return(e=this.ctl)==null?void 0:e.next()}},{id:"history-play",title:"History: play / pause",key:"Shift+Y",group:"Overlays",enabled:t,run:()=>{var e;return(e=this.ctl)==null?void 0:e.togglePlay()}},{id:"history-mode",title:"History: next colour mode",group:"Overlays",enabled:()=>!!this.ctl,run:()=>{const e=this.ctl;if(!e)return;const n=Ld.map(s=>s.id).filter(s=>s==="none"||!!e.churn);e.setMode(n[(n.indexOf(e.state().mode)+1)%n.length])}}]}}async function KM(){const[i,t]=await Promise.all([Rd().catch(()=>null),Cd().catch(()=>[])]);return{churn:i,tags:t}}class oh extends dh{constructor(e,n){super(e);w(this,"symsL",new Map);w(this,"byFileL",new Map);w(this,"outL",new Map);w(this,"inL",new Map);w(this,"allL",[]);w(this,"done",new Set);w(this,"pending",new Map);w(this,"listeners",new Set);this.pack=n}symbol(e){return this.symsL.get(e)}allSymbols(){return this.allL}symbolsInFile(e){return this.byFileL.get(e)??[]}callees(e){return this.outL.get(e)??[]}callers(e){return this.inL.get(e)??[]}fileCallStats(e){const n=this.symbolsInFile(e);let s=0,r=0,a=0;for(const o of n)s+=this.callees(o.id).length,r+=this.callers(o.id).filter(l=>Ao(l.caller)!==e).length,o.exported&&a++;return{functions:n.length,callsOut:s,callsIn:r,exported:a}}loadedShards(){return[...this.done].sort((e,n)=>e-n)}async isLoaded(e){const n=await this.pack.shardOfFile(e);return n===void 0||n<0||this.done.has(n)}onChange(e){return this.listeners.add(e),()=>this.listeners.delete(e)}async ensureShards(e,n={}){const s=[...new Set(e)].filter(l=>l>=0&&!this.done.has(l)).sort((l,c)=>l-c),r=n.maxShards??1/0,a=s.slice(0,r),o=s.slice(a.length);if(await Promise.all(a.map(l=>this.loadShard(l))),a.length)for(const l of this.listeners)l(a);return{loaded:a,skipped:o}}async ensureFiles(e,n){const s=[];for(const r of e){const a=await this.pack.shardOfFile(r);a!==void 0&&a>=0&&s.push(a)}return this.ensureShards(s,n)}ensureSymbols(e,n){return this.ensureFiles([...e].map(Ao),n)}async ensureDir(e,n){return this.ensureShards(await this.pack.shardsUnder(e),n)}async ensureAround(e,n=1,s={}){if(!e)return{loaded:[],skipped:[]};const r={loaded:[],skipped:[]},a=l=>{r.loaded.push(...l.loaded),r.skipped.push(...l.skipped)};if(e.kind==="dir")return a(await this.ensureDir(e.path,s)),r;let o;e.kind==="file"?(a(await this.ensureFiles([e.path],s)),o=this.symbolsInFile(e.path).map(l=>l.id)):(a(await this.ensureSymbols([e.id],s)),o=[e.id]);for(let l=0;l<n&&o.length;l++){const c=new Set;for(const h of o){for(const d of this.callees(h))d.callee&&c.add(d.callee);for(const d of this.callers(h))c.add(d.caller)}a(await this.ensureSymbols(c,s)),o=[...c]}return r}loadShard(e){let n=this.pending.get(e);return n||(n=this.pack.shard(e).then(s=>this.addShard(s)),n.catch(()=>this.pending.delete(e)),this.pending.set(e,n)),n}addShard(e){var r;if(this.done.has(e.shard))return;for(const a of e.symbols){this.symsL.set(a.id,a);const o=this.byFileL.get(a.file);o?o.push(a):this.byFileL.set(a.file,[a]),this.allL.push(a)}for(const a of e.files)(r=this.byFileL.get(a))==null||r.sort((o,l)=>o.start_line-l.start_line);const n=new Set(e.symbols.map(a=>a.id)),s=new Map;for(const a of e.out){const o=this.outL.get(a.edge.caller);o?o.push(a.edge):this.outL.set(a.edge.caller,[a.edge]),a.edge.callee&&n.has(a.edge.callee)&&lh(s,a.edge.callee,a)}for(const a of e.in)a.edge.callee&&lh(s,a.edge.callee,a);for(const[a,o]of s)o.sort((l,c)=>l.ord-c.ord),this.inL.set(a,o.map(l=>l.edge));for(const a of n){const o=this.outL.get(a);o&&this.applyConfirmed(o);const l=this.inL.get(a);l&&this.applyConfirmed(l)}this.done.add(e.shard),this.touch()}edgeMaps(){return[this.outL,this.inL]}}function lh(i,t,e){const n=i.get(t);n?n.push(e):i.set(t,[e])}const ZM=Object.assign({"./T10/slot.ts":()=>Lt(()=>import("./slot-BqjZlzOu.js"),__vite__mapDeps([0,1,2,3,4]),import.meta.url),"./T11/slot.ts":()=>Lt(()=>import("./slot-DY0GL9Mv.js"),__vite__mapDeps([5,4,2,3]),import.meta.url),"./T12/slot.ts":()=>Lt(()=>import("./slot-BZwtNDVS.js"),__vite__mapDeps([6,2,3]),import.meta.url),"./T13/slot.ts":()=>Lt(()=>import("./slot-BJcSAeWq.js"),__vite__mapDeps([7,1,2,3,4]),import.meta.url),"./T14/slot.ts":()=>Lt(()=>import("./slot-C9B8pGHY.js"),__vite__mapDeps([8,2,3]),import.meta.url),"./T15/slot.ts":()=>Lt(()=>import("./slot-lUYuvUDA.js"),__vite__mapDeps([9,2,3]),import.meta.url),"./T16/slot.ts":()=>Lt(()=>import("./slot-Bu6ue0G2.js"),__vite__mapDeps([10,2,3]),import.meta.url),"./T21/slot.ts":()=>Lt(()=>import("./slot-BE7cgS0R.js"),__vite__mapDeps([11,12,2,3]),import.meta.url),"./T22/slot.ts":()=>Lt(()=>import("./slot-CKWZi-xh.js"),__vite__mapDeps([13,2,3]),import.meta.url),"./T24/slot.ts":()=>Lt(()=>import("./slot-Bk0FjtZT.js"),__vite__mapDeps([14,2,3]),import.meta.url),"./T4/slot.ts":()=>Lt(()=>Promise.resolve().then(()=>_x),void 0,import.meta.url),"./T9/slot.ts":()=>Lt(()=>import("./slot-D6jQzgFB.js"),__vite__mapDeps([15,2,3]),import.meta.url)}),JM=new URLSearchParams(location.search),QM=12;function tb(){let i=null;const t={label:"pack:data/pkg/src",has:()=>{},async load(e){i??(i=Lt(()=>import("./srcpack-B_5iF15h.js"),__vite__mapDeps([16,2,3]),import.meta.url).then(s=>s.dataSrcProvider()));const n=await i;return n?n.load(e):null}};return _h(ku([gh(),t]))}async function eb(i,t){const e=await i.initcalls();if(!e)return 0;const{installEdges:n,toCallEdges:s}=await Lt(async()=>{const{installEdges:r,toCallEdges:a}=await import("./model-B9Ho9t_J.js");return{installEdges:r,toCallEdges:a}},[],import.meta.url);return n(t,s(e))}async function nb(){const i=document.getElementById("app");if(!i)throw new Error("#app missing");i.textContent="Loading Kernel City...";const e=JM.has("fixtures")?null:Ed(),n=e?new oh(await e.docs(),e):new dh(await jd()),s=n instanceof oh?n:null,r={},a=[],o=[],l=[];for(const[m,p]of Object.entries(ZM).sort())try{const S=await p();m.startsWith("./T4/")&&S.createScene?r.city=S.createScene():S.createScenes&&Object.assign(r,S.createScenes()),e&&m.startsWith("./T9/")?a.push(af({provider:tb()})):S.createPane&&a.push(S.createPane()),e&&m.startsWith("./T12/")?o.push(new Px(()=>e.configOverlay())):e&&m.startsWith("./T14/")?o.push(new zx(()=>e.contextOverlay(),!1)):e&&m.startsWith("./T15/")?o.push(new jM(async()=>({churn:await Rd(e).catch(()=>null),tags:await Cd().catch(()=>[])}))):S.createOverlay&&o.push(S.createOverlay()),S.attachShell&&l.push(S.attachShell)}catch(S){console.error(`slot ${m} failed to load`,S)}r.city??(r.city=new Tu),a.some(m=>m.id==="source")||a.push(Au());const c={mode:e?"pack":"fixtures",pack:e,data:n,shell:null,firstView:null,detail:!e,pending:0},h=m=>(c.pending++,m.finally(()=>c.pending--)),d=wu({root:i,data:n,scenes:r,panes:a,overlays:o,prepare:s?m=>(m==null?void 0:m.kind)==="symbol"?h(s.ensureSymbols([m.id])):Promise.resolve():void 0,symbolNames:e?()=>e.names():void 0});c.shell=d;const u=window;u.kernelCity=d,u.kernelCityApp=c;for(const m of l)try{m(d)}catch(p){console.error("slot attach failed",p)}if(!e||!s)return;let f=!1;const g=()=>{f||(f=!0,requestAnimationFrame(()=>{f=!1,d.refreshData()}))};s.onChange(g);const y=m=>{m&&h(s.ensureAround(m,1,{maxShards:QM})).catch(p=>console.error("shard load failed",p))};d.store.subscribe((m,p)=>{m.selection!==p.selection&&y(m.selection)}),y(d.store.get().selection),requestAnimationFrame(()=>requestAnimationFrame(()=>{const m=performance.getEntriesByType("resource");c.firstView={ms:Math.round(performance.now()),transferBytes:m.reduce((p,S)=>p+S.transferSize,0),resources:m.map(p=>({name:p.name,transfer:p.transferSize}))},h(e.detail(n.tree)).then(()=>{var p,S;c.detail=!0,d.refreshData(),(S=(p=d.overlay("owners"))==null?void 0:p.refresh)==null||S.call(p)},p=>console.error("detail failed",p)),h(eb(e,n)).then(p=>{p&&d.refreshData()},p=>console.error("initcall edges failed",p))}))}nb().catch(i=>{console.error(i);const t=document.getElementById("app");t&&(t.textContent="Kernel City failed to start: "+String(i))});export{af as A,je as B,Px as C,Br as D,Du as E,Pu as F,yn as G,jM as H,EM as I,Sd as J,Es as L,Zo as M,Jh as S,At as V,Lt as _,Zv as a,$n as b,wx as c,ci as d,En as e,Zh as f,k as g,lp as h,hb as i,lb as j,zr as k,No as l,gd as m,ob as n,xo as o,Pt as p,kn as q,ue as r,cb as s,zx as t,rb as u,Lp as v,ab as w,en as x,Ve as y,Ed as z};
