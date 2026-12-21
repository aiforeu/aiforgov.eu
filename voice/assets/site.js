(function(){
'use strict';
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function changed(el){if(reduced.matches)return;el.classList.remove('was-changed');void el.offsetWidth;el.classList.add('was-changed');}
// Shared navigation and keyboard focus.
const burger=$('#nav-burger'), menu=$('#mobile-menu');
function closeMenu(){menu.hidden=true;burger.setAttribute('aria-expanded','false');burger.setAttribute('aria-label','Menü öffnen');}
if(burger&&menu){
 burger.addEventListener('click',()=>{if(!menu.hidden){closeMenu();return;}menu.hidden=false;burger.setAttribute('aria-expanded','true');burger.setAttribute('aria-label','Menü schließen');$('a',menu).focus();});
 menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
 document.addEventListener('keydown',e=>{if(menu.hidden)return;if(e.key==='Escape'){closeMenu();burger.focus();}if(e.key==='Tab'){const items=[burger,...$$('a',menu)],first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
 window.addEventListener('resize',()=>{if(innerWidth>800)closeMenu();},{passive:true});
}
// The handset and the captions follow one media element. Ringing is visual only.
const demo=$('[data-demo]');
if(demo){
 const calls=JSON.parse($('#demo-data').textContent),tabs=$$('[data-demo-scene]',demo);
 const audio=$('.demo-audio',demo),play=$('.demo-play',demo),label=$('.demo-play-label',play);
 const read=$('.demo-read',demo),stage=$('.demo-stage',demo),list=$('.demo-conversation',demo),error=$('.demo-error',demo);
 let scene=Number(tabs.find(tab=>tab.getAttribute("aria-pressed")==="true").dataset.demoScene),reading=false,token=0,action='',last=-1;
 function transcript(){
   list.replaceChildren(...calls[scene].lines.map(cue=>{
    const row=document.createElement('li'),speaker=document.createElement('span'),copy=document.createElement('p');
    row.className='demo-line';
    speaker.className='demo-speaker';
    speaker.textContent=cue.speaker;
    copy.textContent=cue.text; row.append(speaker,copy);
    return row;
   }));
   last=-1;
 }
 function sync(){
   const playing=!audio.paused&&!audio.ended,started=audio.hasAttribute('src'),done=audio.ended;
   const next=!error.hidden?'Erneut versuchen':playing?'Pausieren':done?'Erneut anhören':started?'Fortsetzen':'Anruf anhören';
   if(next!==action){action=next;label.textContent=action}
   demo.classList.toggle('is-playing',playing);
   demo.classList.toggle('reading',reading);
   demo.dataset.callPhase=!error.hidden?'failed':done?'complete':!started?'idle':playing?'connected':'paused';
   const turn=calls[scene].lines.findLastIndex(c=>c.start<=audio.currentTime+.02);
   if(last!==turn){
     for(const [i,row] of [...list.children].entries())row.classList.toggle('is-speaking',i===turn);
     last=turn;
   }
   read.setAttribute('aria-expanded',String(reading));
   stage.hidden=!reading;
   stage.tabIndex=reading?0:-1;
 }
 function fail(){audio.pause();reading=true;error.hidden=false;sync()}
 function start(){
   if(reading)reading=false;
   const id=++token;
   const data=calls[scene];
   if(!audio.hasAttribute('src'))audio.src=data.audio.src+'?v='+data.audio.script_sha256.slice(0,12);
   const replay=audio.ended;
   if((replay&&!audio.paused)||audio.error||(!error.hidden&&audio.readyState===0))audio.load();
   error.hidden=true;
   // The handset has already been answered. Skip the recorded dialling.
   if(replay||audio.currentTime<data.lines[0].start-.1)audio.currentTime=Math.max(0,data.lines[0].start-.04);
   audio.play().catch(e=>{if(id===token&&e.name!=='AbortError')fail()});
   sync()
 }
 function pause(){token++;audio.pause();sync()}
 function choose(i,manual=false){
   if(i===scene)return;
   pause();
   scene=i;reading=false;error.hidden=true;
   if(manual){
     const u=new URL(location.href);
     if(u.searchParams.has('beispiel')||u.searchParams.has('text')||u.hash.startsWith('#idee-')){
       u.searchParams.set('beispiel',['termin','auskunft','uebergabe'][i]);
       u.searchParams.delete('text');
       if(u.hash.startsWith('#idee-'))u.hash='demo';
       history.replaceState(history.state,'',u.href);
     }
   }
   if(audio.hasAttribute('src')){audio.removeAttribute('src');audio.load()}
   tabs.forEach(b=>b.setAttribute("aria-pressed",String(i===Number(b.dataset.demoScene))));
   transcript();sync()
 }
 tabs.forEach((button,i)=>{
   button.addEventListener('click',e=>choose(Number(button.dataset.demoScene),e.isTrusted));
   button.addEventListener('keydown',e=>{
    const next={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
    if(next==null)return;
    e.preventDefault();choose(Number(tabs[next].dataset.demoScene),true);tabs[next].focus()
   })
 });
 play.addEventListener('click',()=>audio.paused||audio.ended?start():pause());
 read.addEventListener('click',()=>{
   if(!reading)pause();
   reading=!reading;sync();stage.scrollTop=0;
   if(reading)stage.focus({preventScroll:true})
 });
 document.addEventListener('keydown',e=>{
   // A pointer tap does not always focus the handset in Safari. Leave
   // focus alone while listening, including when a transcript auto-opens.
   if(!reading||e.defaultPrevented||e.key!=='Escape')return;
   if(!e.target.contains(demo)&&!demo.contains(e.target))return;
   reading=false;sync();
   if(demo.contains(e.target))read.focus({preventScroll:true})
 });
 for(const name of ['playing','pause','timeupdate','seeked','ended','loadedmetadata'])audio.addEventListener(name,sync);
 audio.addEventListener('aiforeu:audio-stopped',()=>{reading=true;stage.scrollTop=0;fail()});
 audio.addEventListener('error',()=>{if(audio.hasAttribute('src'))fail()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('pagehide',pause);
 transcript();sync()
}

const languages=$('[data-languages]');
if(languages){const phrases=[['de','„I hätt gern no an Termin am Freidog. Geht da no wos?“'],['en','“Could I book an appointment for Friday, please?”'],['tr','“Cuma günü için bir randevu alabilir miyim?”'],['uk','«Чи можна записатися на п’ятницю?»'],['ar','«هل يمكنني حجز موعد يوم الجمعة؟»']];$$('[data-language]',languages).forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.language),p=$('.language-quote',languages);p.textContent=phrases[i][1];p.lang=phrases[i][0];p.dir=i===4?'rtl':'ltr';$$('[data-language]',languages).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));changed($('.language-example',languages));}));}
const sources=$('[data-sources]');
if(sources){const examples=[['Antwort aus Ihrer Website','„Am Donnerstag sind wir von 8 bis 18 Uhr für Sie da.“','Quelle: Öffnungszeiten · freigegeben'],['Antwort aus Ihrem Leistungskatalog','„Ja, wir bieten Beratungstermine an. Soll ich nach einer freien Zeit schauen?“','Quelle: Leistungen · freigegeben'],['Antwort nach Ihren Vorgaben','„Bei dieser Frage hilft Ihnen unser Service-Team persönlich. Ich verbinde Sie.“','Quelle: Interne Hinweise · Übergaberegel']];$$('[data-source]',sources).forEach(b=>b.addEventListener('click',()=>{const data=examples[Number(b.dataset.source)],out=$('.source-answer',sources);['span','p','small'].forEach((s,i)=>$(s,out).textContent=data[i]);$$('[data-source]',sources).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));changed(out);}));}
const booking=$('[data-booking]');
if(booking)$$('[data-slot]',booking).forEach(b=>b.addEventListener('click',()=>{$$('[data-slot]',booking).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const out=$('.booking-result',booking);$('span',out).textContent=b.dataset.slot+' vorgemerkt.';$('p',out).textContent='Im echten Gespräch bestätigt die Anruferin. Danach wird gebucht.';changed(out);}));
function revealVoiceSection(){
 const target=document.getElementById(location.hash.slice(1));
 const panel=target?.closest('.voice-more > details');
 if(!panel)return;
 panel.open=true;
 requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}))
}
window.addEventListener('hashchange',revealVoiceSection);
window.addEventListener('aiforeu:language-ready',revealVoiceSection,{once:true});
window.addEventListener('load',revealVoiceSection,{once:true});
revealVoiceSection();

// Revenue potential. Costs and margin remain outside this estimate.
const roi=$('#roi-form');
if(roi){const inputs=['missed','value','conversion','recovery'].map(id=>$('#roi-'+id)),format={format:value=>new Intl.NumberFormat(document.documentElement.lang||'de',{maximumFractionDigits:0}).format(value)};function update(){const [missed,value,conv,recovery]=inputs.map(e=>Number(e.value));const calls=missed*4.33,answered=calls*recovery/100,customers=answered*conv/100,revenue=customers*value;['missed','value','conversion','recovery'].forEach((id,i)=>{$('#out-'+id).value=format.format(inputs[i].value)+['',' €',' %',' %'][i];inputs[i].style.setProperty('--fill',((inputs[i].value-inputs[i].min)/(inputs[i].max-inputs[i].min)*100)+'%');});$('#roi-rev').textContent=format.format(revenue)+' €';$('#roi-sub').textContent='Rund '+format.format(revenue*12)+' € im Jahr – vor Kosten.';$('#fact-calls').textContent=format.format(calls);$('#fact-answered').textContent=format.format(answered);$('#fact-customers').textContent=format.format(customers);$('#roi-chart-bar').style.width=recovery+'%';window.dispatchEvent(new CustomEvent('aiforeu:roi',{detail:{calls,answered,customers,revenue,recovery,conversion:conv}}));}inputs.forEach(e=>e.addEventListener('input',update));roi.addEventListener('submit',e=>e.preventDefault());window.addEventListener('aiforeu:language-ready',update);update();}
// One FAQ source drives list, structured data and the text assistant.
const faqData=$('#faq-data');
if(faqData){const data=JSON.parse(faqData.textContent),search=$('#faq-search'),items=$$('.faq-item'),empty=$('.faq-empty'),count=$('#faq-count');const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');function filter(){const term=normalize(search.value.trim());let n=0;items.forEach((item,i)=>{item.hidden=!normalize((window.AiforeuLanguage?.t(data[i].q,'de')||data[i].q)+' '+(window.AiforeuLanguage?.t(data[i].a,'de')||data[i].a)).includes(term);if(!item.hidden)n++;});empty.hidden=n!==0;count.classList.toggle('sr-only',!term);count.textContent=term?n+' passende '+(n===1?'Frage':'Fragen'):data.length+' Fragen zu AIFOREU Voice';}search.addEventListener('input',filter);filter();
 const log=$('#chatlog');function message(text,user=false,fallback=false){const p=document.createElement('p');p.className='chat-bubble '+(user?'user':'bot');if(user)p.dataset.i18nUser='';p.textContent=text;if(fallback){const a=document.createElement('a');a.href='/kontakt.html?thema=Voice#termin';a.textContent='Frage mit dem Team besprechen';p.append(document.createElement('br'),a);}log.appendChild(p);log.scrollTop=log.scrollHeight;return p;}
 function answer(question,index){message(question,true);if(index>=0)changed(message(data[index].a));else{try{sessionStorage.setItem('gvFrage',(window.AiforeuLanguage?.t('Meine Frage:','de')||'Meine Frage:')+' '+question);}catch{}changed(message('Diese Frage beantworten wir Ihnen persönlich. Ich habe sie für Ihre Pilotanfrage vorgemerkt.',false,true));}}
 $$('[data-question]').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.question);answer(window.AiforeuLanguage?.t(data[i].q,'de')||data[i].q,i);}));
 function route(s){const t=normalize(s);if(window.AiforeuLanguage?.language!=='de'){const words=t.split(/[^\p{L}]+/u).filter(w=>w.length>3);const ranked=data.map((item,index)=>{const localized=normalize(window.AiforeuLanguage?.t(item.q,'de')+' '+window.AiforeuLanguage?.t(item.a,'de'));return {index,score:words.filter(w=>localized.includes(w)).length};}).sort((a,b)=>b.score-a.score);return ranked[0]?.score>=Math.min(2,words.length)&&words.length?ranked[0].index:-1;}const rules=[[/kalender|\bcrm\b|integration|fachverfahren|bestandskontakt/,10],[/kosten|preis|paket|lizenz|monatlich/,9],[/datenschutz|dsgvo|daten|hosting|server|sicher|training|losch/,4],[/nummer|telefonanlage|anlage|ruckfall/,5],[/dauer|schnell|wann|wie lange|start|pilot/,1],[/quelle|wissen|website|inhalt|bereitstell/,2],[/fur wen|branche|geeignet|organisation|unternehmen/,0],[/nicht beantworten|weiss nicht|mensch|mitarbeiter|ubergabe|eskalation|keine antwort/,3],[/naturlich|roboter|stimme|klingt|unterbrech/,6],[/parallel|gleichzeitig|besetzt|warteschleife|ansturm/,7],[/auswert|transkript|statistik|protokoll|report/,8]];for(const [re,i]of rules)if(re.test(t))return i;return -1;}
 $('#chatform').addEventListener('submit',e=>{e.preventDefault();const input=$('#chatinput'),text=input.value.trim();if(!text)return;input.value='';answer(text,route(text));});
}
const cf=$('#cf-msg');
if(cf){
 try{const question=sessionStorage.getItem('gvFrage');if(question&&!cf.value)cf.value=question;}catch{}
 const form=cf.closest('form'),error=$('#cf-error'),submit=$('.cf-submit',form);
 const errors={invalid:'Bitte prüfen Sie Ihre Angaben.',unavailable:'Der Versand ist noch nicht eingerichtet. Bitte schreiben Sie an contact@aiforgov.eu.',delivery:'Die Anfrage konnte nicht versendet werden. Bitte versuchen Sie es später erneut.'};
 function showError(message){error.textContent=message;error.hidden=false;error.focus({preventScroll:true});}
 const code=new URLSearchParams(location.search).get('form-error');if(errors[code])showError(errors[code]);
 // E-mail draft: the request is put together in the browser and sent by the visitor's own mail program.
 const draft=$('[data-pilot-draft]',form),mail=$('[data-pilot-mail]',form),copy=$('[data-pilot-copy]',form),draftText=$('[data-pilot-text]',form),note=$('[data-pilot-status]',form);
 const tr=value=>window.AiforeuLanguage?.t(value,'de')||value;
 const labelOf=field=>{const label=$('label[for="'+field.id+'"]',form);return label?label.textContent.replace(/\s*\([^)]*\)\s*$/,'').trim():'';};
 function requestText(){
  const name=$('#cf-name',form).value.trim();
  const facts=['cf-org','cf-email','cf-tel','cf-einsatz'].map(id=>$('#'+id,form)).filter(field=>field&&field.value.trim()).map(field=>{const label=labelOf(field),value=(field.tagName==='SELECT'?field.options[field.selectedIndex].textContent:field.value).trim();return label+(/[?:]$/.test(label)?' ':': ')+value;});
  return [tr('Hallo AIFOREU-Team,'),facts.join('\n'),cf.value.trim(),[tr('Viele Grüße'),name].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
 }
 if(draft){
  const hide=()=>{draft.hidden=true;note.textContent='';};
  form.addEventListener('input',hide);window.addEventListener('aiforeu:language-ready',hide);
  copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(draftText.value);note.textContent='Anfragetext kopiert.';}catch{draftText.focus();draftText.select();note.textContent='Bitte den markierten Text kopieren.';}});
 }
 form.addEventListener('submit',async event=>{
  if(!form.checkValidity())return;
  if(draft&&form.action.startsWith('mailto:')){event.preventDefault();error.hidden=true;const body=requestText();draftText.value=body;mail.href='mailto:contact@aiforgov.eu?subject='+encodeURIComponent('AIFOREU Voice – Pilotanfrage')+'&body='+encodeURIComponent(body);draft.hidden=false;draftText.style.height='auto';draftText.style.height=Math.min(draftText.scrollHeight+2,480)+'px';note.textContent='Es wurde noch nichts versendet.';mail.focus();return;}
  if(new URL(form.action).pathname!=='/api/pilot')return;
  event.preventDefault();if(submit.disabled)return;error.hidden=true;submit.disabled=true;submit.textContent='Wird gesendet …';
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);let serverMessage;
  try{
   const response=await fetch(form.action,{method:'POST',headers:{'Accept':'application/json','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:new URLSearchParams(new FormData(form)),signal:controller.signal});
   const result=await response.json();if(!response.ok||!result.ok){serverMessage=typeof result.message==='string'?result.message:errors.delivery;throw new Error('requestFailed');}
   try{sessionStorage.removeItem('gvFrage');}catch{}
   location.assign(window.AiforeuLanguage?.localizedURL('danke.html')?.href||'danke.html');
  }catch(reason){showError(reason.name==='AbortError'?'Der Versand konnte nicht bestätigt werden. Ihre Angaben bleiben erhalten. Bitte versuchen Sie es später erneut.':serverMessage||errors.delivery);}
  finally{clearTimeout(timeout);submit.disabled=false;submit.textContent='Pilotanfrage senden';}
 });
}
})();
