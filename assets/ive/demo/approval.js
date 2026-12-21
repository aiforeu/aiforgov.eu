/* Run the public Orbit demo in its own document so its stylesheet and shortcuts
   stay inside IVE. The compact view is derived from the same live sessions. */
import {SESSIONS, FOUR, WS} from './r5/lib/data.js';
import {providerLogo} from './r5/lib/board.js';

const labels={
 de:{
  board:'Übersicht', pipelines:'Pipelines', review:'Änderungen', expand:'IVE vergrößern', close:'IVE verkleinern',
  frame:'IVE ausprobieren', session:'Sessions', view:'Ansicht', running:'Läuft', waiting:'Freigabe nötig', done:'Fertig', idle:'Bereit',
  interface:'Oberfläche bauen', api:'API anbinden', checks:'Anmeldung testen', change:'Änderungen prüfen'
 },
 en:{
  board:'Overview', pipelines:'Pipelines', review:'Changes', expand:'Expand IVE', close:'Exit expanded view',
  frame:'Try IVE', session:'Sessions', view:'View', running:'Running', waiting:'Needs your reply', done:'Done', idle:'Ready',
  interface:'Build the workspace', api:'Connect the API', checks:'Check sign-in', change:'Review changes'
 }
};
const copy=()=>labels[document.documentElement.lang]||labels.en;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const element=(tag,cls,label)=>{
 const n=document.createElement(tag); n.className=cls;
 if(tag==='button')n.type='button';
 if(label)n.textContent=label;
 return n;
};
const initial=FOUR.map(id=>SESSIONS.find(s=>s.id===id));
function mark(row){
 const t=document.createElement('template');
 t.innerHTML=providerLogo(row.cli).__raw;
 return t.content;
}
const title=(t,row)=>t[row.id==='review'?'change':row.id]||row.name;
function status(node,t,state){
 node.dataset.state=state;
 node.textContent=t[state]||t.idle;
}

// This decorative miniature is a single link, with no nested controls.
function cover(host){
 const box=element('div','iv-overview');
 box.dataset.i18nIgnore='';
 function paint(){
  const t=copy();
  const bar=element('div','iv-identity');
  const img=element('img','iv-logo'); img.src='/assets/ive-network/ive-lockup-mark-light.svg';img.alt='';
  bar.append(img,element('span','iv-project',WS.name));box.replaceChildren(bar);
  for(const s of initial){
   const line=element('div','iv-summary'),badge=element('span','iv-indicator');
   status(badge,t,s.state);
   line.append(mark(s),element('span','iv-summary-task',title(t,s)),badge); box.append(line);
  }
  host.replaceChildren(box);
 }
 paint();window.addEventListener('aiforeu:language-ready',paint);
}
function board(host,open){
 let last='';
 return (t,sessions)=>{
  const key=JSON.stringify([t.board,...sessions.map(s=>[s.id,s.state,s.name])]);
  if(key===last)return;
  last=key;
  const items=element('div','iv-cells');
  const focus=document.activeElement?.dataset.session;
  for(const s of sessions){
   const entry=element('button','iv-cell'),label=element('span','iv-name',title(t,s));
   entry.dataset.session=s.id;
   const by=element('span','iv-by'),tag=element('span','iv-indicator');
   status(tag,t,s.state);
   by.append(mark(s),element('span','iv-provider',s.cli==='codex'?'Codex':'Claude Code'));
   entry.append(by,label,tag);
   entry.addEventListener('click',()=>open(s.id));
   items.append(entry);
  }
  const header=element('div','iv-board-title');
  header.append(element('strong','iv-ws',WS.name),element('span','iv-count',sessions.length+' '+t.session));
  host.replaceChildren(header,items);
  // A state change should never drop keyboard focus.
  if(focus)Array.from(items.children).find(b=>b.dataset.session===focus)?.focus({preventScroll:true});
 };
}

// Follow IVE's own run, including its second verification pass. Only the
// connectors and coordinates change. These are the app's original nodes.
function loopLayout(w,h,plane,run,paused){
 const mobile=w<625&&h>249;
 const gap=mobile?Math.min(76,Math.max(28,Math.round(w*.108))):Math.min(121,Math.round(w*.09));
 const bw=mobile?Math.min(188,Math.floor((w-gap-26)/2)):Math.min(237,Math.floor((w-2*gap-42)/3));
 const bh=Math.min(mobile?79:99,Math.floor(h*(mobile ? .216 : .255)));
 const x=Math.floor((w-(mobile?2:3)*bw-(mobile?1:2)*gap)/2);
 const y=Math.max(16,Math.floor((h-(mobile?393:356))/2));
 const step=Math.floor((h-2*y-bh)/(mobile?2:1));
 const points=mobile?
   [[x,y],[x,y+step],[x,y+2*step],[x+bw+gap,y+1.5*step]]:
   [[x,y],[x+bw+gap,y],[x+2*(bw+gap),y],[x+1.5*(bw+gap),y+step]];
 const [ex,v,e,f]=points;
 const X=pt=>pt[0]+bw/2,Y=pt=>pt[1]+bh/2;
 const paths=mobile?[
  'M'+X(ex)+' '+(y+bh)+'V'+(v[1]-3),
  'M'+X(v)+' '+(v[1]+bh)+'V'+(e[1]-3),
  'M'+(e[0]+bw)+' '+Y(e)+'H'+(X(f)-12)+'q12 0 12 -12V'+(f[1]+bh+3),
  'M'+X(f)+' '+f[1]+'V'+(Y(v)+12)+'q0 -12 -12 -12H'+(v[0]+bw+3)
 ]:[
  'M'+(x+bw)+' '+Y(ex)+'H'+(v[0]-3),
  'M'+(v[0]+bw)+' '+Y(v)+'H'+(e[0]-3),
  'M'+X(e)+' '+(y+bh)+'V'+(Y(f)-18)+'q0 18 -18 18H'+(f[0]+bw+3),
  'M'+f[0]+' '+Y(f)+'H'+(X(v)+18)+'q-18 0 -18 -18V'+(y+bh+3)
 ];
 const ids=['execute','verify','evaluate','fix'];
 const states=ids.map(id=>run?.stages?.[id]?.status);
 const active=run?.status==='running'?states.indexOf('running'):-1;
 const incoming=active===1&&run.iteration===2?3:active-1;
 const motion=!(reduced.matches||paused);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+
   '<defs><marker id="a" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path fill="#50629a" d="M0 0L6 3L0 6Z"/></marker></defs>'+
   paths.map((path,i)=>{
     let line='<path fill="none" stroke="#8593bf" stroke-width="1.5" marker-end="url(#a)" d="'+path+'"/>';
     if(i===incoming||(i===1&&active===3))line+='<path d="'+path+'" stroke="#2b4dba" stroke-width="2" fill="none"'+(motion?' stroke-dasharray="6 7"><animate attributeName="stroke-dashoffset" from="13" to="0" dur="0.62s" repeatCount="indefinite"/></path>':'/>');
     return line;
   }).join('')+'</svg>';
 let css=plane+'{width:'+w+'px;height:'+h+'px;transform:none!important;background:url("data:image/svg+xml,'+encodeURIComponent(svg)+'") no-repeat}'+
   plane+'>svg,'+plane+'>[data-demo]>div.absolute{display:none}'+
   plane+'>[data-demo]>div:first-child{padding:6px '+(bw<155?8:16)+'px;border-radius:8px;transition:background .25s,border-color .25s}'+
   plane+'>[data-demo]>div:first-child>div{gap:'+(bw<160?4:8)+'px}'+
   plane+'>[data-demo]>div:first-child>div>span{font-size:'+(bw<147?12:bw<200?14:16)+'px}';
 return css+ids.map((id,i)=>{
   const selector='[data-demo="node-'+id+'"]';
   const position=selector+'{left:'+points[i][0]+'px!important;top:'+points[i][1]+'px!important;width:'+bw+'px!important;height:'+bh+'px!important}';
   return position+(active===i?selector+'>div:first-child{background:#e5ebff!important;border-color:#3053bb!important;box-shadow:0 0 0 1px #3053bb}':'');
 }).join('');
}
function graph(doc,style,pipeline){
 const canvas=doc.querySelector('[data-demo="canvas"]');
 if(!canvas)return;
 const nodes=Array.from(canvas.querySelectorAll('[data-demo^="node-"]'));
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!nodes.length||!w||!h)return;
 const plane='[data-demo="canvas"]>div:has(>[data-demo^="node-"])';
 const val=(n,k)=>parseFloat(n.style[k]);
 const left=Math.min(...nodes.map(n=>val(n,'left'))),top=Math.min(...nodes.map(n=>val(n,'top')));
 const width=Math.max(...nodes.map(n=>val(n,'left')+val(n,'width')))-left;
 const height=Math.max(...nodes.map(n=>val(n,'top')+val(n,'height')))-top;
 const z=Math.min(1.17,(w-54)/width,(h-42)/height);
 let css;
 if(nodes.length===4&&canvas.querySelector('[data-demo="node-fix"]')){
  css=loopLayout(w,h,plane,pipeline.run,pipeline.paused);
 }else{
  const x=(w-width*z)/2-left*z,y=(h-height*z)/2-top*z;
  css=plane+'{transform:translate('+x+'px,'+y+'px) scale('+z+')!important}';
 }
 if(style.textContent!==css)style.textContent=css;
}

function workspace(host){
 const stage=element('dialog','iv-stage'), menu=element('div','iv-tools');
 stage.open=true; stage.dataset.i18nIgnore='';
 const frame=element('iframe','iv-frame'), deck=element('div','iv-deck'), tiles=element('div','iv-board');
 frame.title=copy().frame; frame.referrerPolicy='no-referrer';
 const toggle=element('button','iv-toggle');
 const modes=['board','pipelines','review'];
 const choices=modes.map(mode=>{
  const b=element('button','iv-view');
  b.dataset.mode=mode; b.addEventListener('click',()=>select(mode));menu.append(b);return b;
 });
 menu.setAttribute('role','group');
 menu.append(toggle);deck.append(frame,tiles);stage.append(menu,deck);
 host.append(stage);
 let app,doc,active=false,expanded=false,compact=false,anim=0,timer=0,style;
 let inView=false,originFocus,focused=null,observed=null;
 const canvasWatch=new ResizeObserver(queued);
 const paintBoard=board(tiles,id=>{select('session',id);frame.focus({preventScroll:true})});
 function sync(){
  anim=0;
  if(!app)return;
  const st=app.state;
  if(focused&&(st.view!=='board'||st.tabs[0]!==focused||!st.permission[focused])){
   const resume=st.view==='board'&&st.tabs[0]===focused;
   const sid=focused;focused=null;
   st.tabs=[...new Set([...FOUR,...st.tabs])];
   if(resume)app.go('session',sid);else app.render();
  }
  const view=st.pipelines.open?'pipelines':(st.review.full||(st.view==='session'&&st.review.panel))?'review':focused?'session':st.view;
  const small=deck.clientWidth<(expanded?690:870)||deck.clientHeight<450, t=copy();
  compact=small&&view==='board';
  stage.dataset.view=view;
  stage.toggleAttribute('data-small',small);
  stage.toggleAttribute('data-tiles',compact);
  frame.inert=compact;tiles.hidden=!compact;
  for(const btn of choices){
   const pressed=btn.dataset.mode===view;
   btn.setAttribute('aria-pressed',String(pressed));
   if(btn.textContent!==t[btn.dataset.mode])btn.textContent=t[btn.dataset.mode];
  }
  if(compact)paintBoard(t,st.tabs.map(id=>st.sessions.find(s=>s.id===id)).filter(s=>s&&!s.hidden));
  const canvas=view==='pipelines'?doc.querySelector('[data-demo="canvas"]'):null;
  if(observed!==canvas){
   canvasWatch.disconnect();observed=canvas;
   if(canvas)canvasWatch.observe(canvas);
  }
  if(canvas)graph(doc,style,st.pipelines);
  // A finished loop already has a status in the editor. Its generic
  // notification used to cover Run Detail for nine seconds on small screens.
  const key=st.toasts.findIndex(t=>t.text.startsWith('Sign-in checks loop completed'));
  if(key>=0){st.toasts.splice(key,1);app.render()}
 }
 function queued(){if(!anim)anim=requestAnimationFrame(sync)}
 function activity(){
  const show=(inView||expanded)&&!document.hidden;
  if(!app||show===active)return;
  app.setVisible(show); active=show;
  if(timer)clearInterval(timer);timer=0;
  if(show){
    queued();
    // In the small board, mirror changes after an approval or a pipeline run.
    let previous='';
    timer=setInterval(()=>{
     const p=app.state.pipelines;
     const key=p.open?[p.open,p.run?.iteration,p.run?.current?.[0],p.run?.status,p.paused,p.run?.stages?.verify?.status].join('|'):'';
     if(compact||previous!==key)queued();
     previous=key;
    },330);
  }
 }
 function tools(){
  const t=copy();
  stage.setAttribute('aria-label',t.frame);menu.setAttribute('aria-label',t.view);
  frame.title=t.frame;
  toggle.title=expanded?t.close:t.expand;
  toggle.setAttribute('aria-label',toggle.title);
  toggle.innerHTML='<svg width="17" height="17" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+
   (expanded?'M3 3l14 14M17 3L3 17':'M7.5 3H3v4.5M12.5 3H17v4.5M3 12.5V17h4.5M12.5 17H17v-4.5')+'"/></svg>';
  queued();
 }
 function select(view,id){
  const st=app.state,p=st.pipelines;
  if(focused){st.tabs=[...new Set([...FOUR,...st.tabs])];focused=null}
  st.review.panel=st.reviewOpen=view==='review'; st.review.full=false;
  p.open=null;p.detail=false;
  if(view==='review')app.go('session','review');
  else if(view==='pipelines'){
   p.open='chooser';
   app.render();
   doc.querySelector('[data-demo="open-signin"]')?.click();
   if(!p.run&&!reduced.matches)doc.querySelector('[data-demo="run"]')?.click();
  }else if(view==='session'&&st.permission[id]){
   // IVE puts pending requests in board panes. Isolate that actual pane,
   // then open its transcript once the visitor has answered the question.
   focused=id;st.tabs=[id];app.go('board',id);
  }else{
   if(view==='board'){
    // Reopen any panes closed inside a session on returning to Overview.
    st.tabs=[...new Set([...FOUR,...st.tabs])];
   }
   app.go(view,id);
  }
  sync();
 }
 function resize(){
  if(!app)return;
  app.relayout();queued();
 }
 function expand(next){
  if(expanded===next||!app)return;
  if(next)originFocus=document.activeElement;
  if(next)host.style.setProperty('--resting-size',stage.offsetHeight+'px');
  expanded=next;
  // Changing the same dialog's mode keeps the iframe and its session intact.
  stage.close();
  if(next)stage.showModal();else stage.show();
  tools();activity();resize();
  const focus=(!next&&originFocus?.isConnected)?originFocus:toggle;
  focus.focus({preventScroll:true});
 }
 toggle.addEventListener('click',()=>expand(!expanded));
 stage.addEventListener('cancel',e=>{e.preventDefault();expand(false)});
 stage.addEventListener('click',e=>{if(expanded&&e.target===stage)expand(false)});
 function connect(){
  if(app||!frame.contentWindow?.IVE_DEMO?.ready)return;
  app=frame.contentWindow.IVE_DEMO; doc=frame.contentDocument;
  app.setVisible(false);
  const css=doc.createElement('link'); css.rel='stylesheet';css.href='/assets/ive/demo/embed.css?v=1cb931847861'; css.onload=resize;
  style=doc.createElement('style');doc.head.append(css,style);
  doc.addEventListener('click',queued);doc.addEventListener('dblclick',queued);
  doc.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
    if(expanded){e.preventDefault();e.stopImmediatePropagation();expand(false);return}
    if(!app.state.pipelines.open&&!app.state.review.full){
     e.preventDefault();e.stopImmediatePropagation();select('board');choices[0].focus({preventScroll:true});
    }
   }
   queued();
  },true);
  host.classList.add('has-ive');tools();resize();sync();activity();
  if(host.dataset.iveTask==='workbench'&&new URLSearchParams(location.search).get('ansicht')==='pipelines')select('pipelines');
  new ResizeObserver(resize).observe(deck);
  window.removeEventListener('message',onMessage);
 }
 function onMessage(e){
  if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='ready')connect();
 }
 function load(){
  window.addEventListener('message',onMessage);
  frame.addEventListener('load',connect);
  const url=new URL('./r5/frame.html',import.meta.url);
  url.search='mode=app&scene=board&theme=light&minScale=0.9';
  frame.src=url.href;
 }
 window.addEventListener('aiforeu:language-ready',tools);
 document.addEventListener('visibilitychange',activity);
 if(!('IntersectionObserver' in window)){inView=true;load();return}
 // Skip the heavy app when visitors only pass through this page or section.
 let start=0;
 const near=new IntersectionObserver(events=>{
  clearTimeout(start);
  if(events.at(-1).isIntersecting)start=setTimeout(()=>{near.disconnect();load()},180);
 },{rootMargin:'480px'});
 near.observe(host);
 new IntersectionObserver(es=>{inView=es.at(-1).isIntersecting;activity()}).observe(host);
}
document.querySelectorAll('[data-ive-cover]').forEach(cover);
document.querySelectorAll('[data-ive-task]').forEach(workspace);
