import {lines,levels,calendar,answer,followUps,bookingTopics,choices} from './antworten.js';

const base=new URL('./',import.meta.url);
const launch=document.querySelector('button.browser-call');
const slot=launch?.closest('.demo-line-slot');
const voice=document.querySelector('#demo.pickup');
const sheet=document.createElement('dialog');
sheet.className='call-sheet';
sheet.lang='de';
sheet.dataset.i18nIgnore='';
sheet.setAttribute('aria-labelledby','line-title');
sheet.innerHTML=[
  '<div class="line-body">',
  '<div class="line-head"><div class="line-brand"><img src="/assets/aiforeu-mark.svg" width="32" height="22" alt="">AIFOREU</div>',
  '<span class="line-clock" aria-label="Gesprächsdauer">0:00</span></div>',
  '<h2 id="line-title" tabindex="-1" autofocus>KI-Telefonassistent</h2>',
  '<div class="line-levels" aria-hidden="true"></div>',
  '<div class="line-conversation"><p class="line-question" hidden></p><p class="line-answer" role="status" aria-atomic="true"></p></div>',
  '<div class="line-appointment" hidden><a data-terminwahl class="line-calendar" rel="noopener noreferrer" target="_blank">Freie Termine',
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M3.5 3H13v9.5"/></svg></a>',
  '<span>25 Minuten · Google Meet</span></div>',
  '<a class="line-mail" href="mailto:contact@aiforgov.eu" hidden>contact@aiforgov.eu</a>',
  '<div class="line-offers" role="group" aria-label="Fragen zum Ausprobieren"></div>',
  '<form class="line-form" autocomplete="off"><input type="text" inputmode="text" maxlength="280" enterkeyhint="send" placeholder="Frage eintippen" aria-label="Frage eintippen" autocomplete="off" spellcheck="false">',
  '<button type="submit" class="line-send" aria-label="Frage stellen" disabled>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7"/></svg></button></form>',
  '<div class="line-footer"><div class="line-actions"><button type="button" class="line-mic" aria-pressed="false">',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/></svg>',
  '<span>Mikrofon einschalten</span></button>',
  '<button type="button" class="line-end" aria-label="Auflegen" title="Auflegen">',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 14.8C1.5 11 6 8.6 12 8.6s10.5 2.4 11 6.2a1.7 1.7 0 0 1-1.6 1.9l-3.4-.2c-.9-.1-1.4-.6-1.5-1.3l-.2-2.1a14 14 0 0 0-8.6 0l-.2 2.1C7.4 15.9 6.9 16.4 6 16.5l-3.4.2A1.7 1.7 0 0 1 1 14.8Z"/></svg></button></div>',
  '<p class="line-note" role="status"></p></div><audio preload="none"></audio></div>'
].join('');
const find=selector=>sheet.querySelector(selector);
const audio=find('audio'), reply=find('.line-answer'), question=find('.line-question');
const clock=find('.line-clock'),offers=find('.line-offers'),input=find('input');
const mic=find('.line-mic'),micLabel=mic.querySelector('span'),note=find('.line-note');
const send=find('.line-send'),appointment=find('.line-appointment'),mail=find('.line-mail');
const timerFormat=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const bars=Array.from({length:39},()=>find('.line-levels').appendChild(document.createElement('i')));
const canSpeak=!!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.AudioContext && window.Worker && window.WebAssembly);
const calendarURL=new URL(calendar);
calendarURL.searchParams.set('lang','de');
calendarURL.searchParams.set('hl','de');
find('.line-calendar').href=calendarURL.href;
let current='hallo',timer,session=0,capture=0,generation=0,stream,context,gate;
let worker,waiting,serial=0,loading='';
let listenTimer,endTimer,timeout,watchdog,frame,previous=0;
let state='idle',live=[],source,starting=false,micIssue='';
const plain=()=>micIssue||loading||(canSpeak?'Spracherkennung auf Ihrem Gerät · ca. 37 MB beim ersten Start':'Bitte geben Sie Ihre Frage als Text ein.');
const micText=canSpeak?'Mikrofon einschalten':'Kein Mikrofon verfügbar';
function showNote(message){if(note.textContent!==message)note.textContent=message}
function holdInput(){
  clearTimeout(listenTimer);
  gate?.port.postMessage('pause');
  live=[];
}
function renderBar(i,v){bars[i].style.height=(3+Math.max(0,Math.min(v,1))*39)+'px'}
function idleBars(){
  cancelAnimationFrame(frame);
  frame=0;
  bars.forEach((bar,i)=>renderBar(i,(.09+.2*(.5+.5*Math.cos(i*1.5)))*Math.sin(i*Math.PI/38)));
}
function draw(now){
  if(!sheet.open||state!=='speaking'||reduced.matches){idleBars();return}
  if(now-previous>=38){
    const peaks=levels[current],center=Math.floor(audio.currentTime*25);
    for(let i=0;i<bars.length;i++){
      const n=center+i-19;
      const weight=.45+.55*Math.sin(i*Math.PI/38);
      renderBar(i,weight*(parseInt(peaks[n]||'0',16)/15));
    }
    previous=now;
  }
  frame=requestAnimationFrame(draw);
}
function stopSpeech(){
  clearTimeout(watchdog);
  audio.onpause=audio.onended=audio.onplaying=audio.onerror=null;
  audio.pause();
  idleBars();
}
function resetTimeout(){
  clearTimeout(timeout);
  if(sheet.open)timeout=setTimeout(end,180000);
}
function listen(){
  if(!sheet.open||!gate||!stream||state==='thinking'||state==='speaking')return;
  holdInput();
  state='listening';
  showNote('Sie können jetzt sprechen.');
  gate.port.postMessage('listen');
}
function ready(message){
  if(!sheet.open)return;
  state='idle';
  idleBars();
  if(current==='ende'){
    mute();
    clearTimeout(endTimer);
    endTimer=setTimeout(end,850);
    return;
  }
  showNote(message||plain());
  clearTimeout(listenTimer);
  if(gate)listenTimer=setTimeout(listen,message?1800:220);
}
function stopWaiting(){
  const task=waiting;
  waiting=null;
  if(task){clearTimeout(task.timeout);task.reject(Error('cancelled'))}
}
function recognize(buffer){
  return new Promise((resolve,reject)=>{
    const id=++serial;
    waiting={id,resolve,reject,timeout:setTimeout(stopWaiting,buffer?25000:90000)};
    if(buffer)worker.postMessage({id,buffer},[buffer]);
  });
}
function prepareRecognition(token){
  const local=worker=new Worker(new URL('erkennen.js',base),{type:'module'});
  const fail=()=>{
    if(token!==capture)return;
    micIssue='Spracherkennung nicht verfügbar. Sie können tippen.';
    mute();
  };
  local.onerror=local.onmessageerror=fail;
  local.onmessage=({data})=>{
    if(token!==capture)return;
    if(data.failed){fail();return}
    if(data.percent){
      loading=data.percent<100?'Spracherkennung lädt · '+data.percent+' %':'Spracherkennung startet …';
      showNote(loading);
      return;
    }
    if(!waiting||(!data.ready&&data.id!==waiting.id))return;
    clearTimeout(waiting.timeout);
    waiting.resolve(data.text);
    waiting=null;
  };
  return recognize();
}
function mute(){
  capture++;
  holdInput();
  starting=false;
  loading='';
  stopWaiting();
  worker?.terminate();worker=null;
  if(stream)for(const track of stream.getTracks())track.stop();
  stream=null;
  if(gate){gate.port.onmessage=null;gate.disconnect();gate=null}
  source?.disconnect();source=null;
  if(context){context.close().catch(()=>{});context=null}
  if(state==='thinking'||state==='listening')state='idle';
  mic.setAttribute('aria-pressed','false');
  micLabel.textContent=micText;
  idleBars();
  showNote(plain());
}
async function transcribe(buffer,turn){
  if(!sheet.open||turn!==capture||state!=='listening')return;
  state='thinking';
  holdInput();idleBars();resetTimeout();
  showNote('Ihre Frage wird auf Ihrem Gerät erkannt …');
  const step=generation;
  try{
    const text=await recognize(buffer);
    if(turn!==capture||step!==generation||!sheet.open)return;
    if(!text.trim()){ready('Bitte sagen Sie das noch einmal.');return}
    // Keep a guessed transcript out of the page. Display the matched topic,
    // just as when the caller uses one of the suggested questions.
    const topic=answer(text,current);
    respond(topic,topic==='hilfe'?'':choices[topic]);
  }catch{
    if(turn!==capture||step!==generation||!sheet.open)return;
    micIssue='Spracherkennung nicht verfügbar. Sie können tippen.';
    mute();ready();
  }
}
async function unmute(){
  if(!canSpeak||starting||!sheet.open)return;
  const token=++capture;
  starting=true;
  micIssue='';
  const valid=()=>sheet.open&&token===capture&&!document.hidden;
  mic.setAttribute('aria-pressed','true');
  micLabel.textContent='Abbrechen';
  loading='Bitte erlauben Sie den Mikrofonzugriff.';
  showNote(loading);
  try{
    const ctx=context=new AudioContext();
    const resuming=ctx.resume().catch(()=>{});
    const tracks=await navigator.mediaDevices.getUserMedia({video:false,audio:{
      channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true
    }});
    if(!valid()){tracks.getTracks().forEach(t=>t.stop());return}
    stream=tracks;
    stream.getAudioTracks()[0].addEventListener('ended',()=>{if(token===capture)mute()},{once:true});
    await resuming;
    if(!valid())return;
    loading='Spracherkennung lädt …';
    showNote(loading);
    await Promise.all([ctx.audioWorklet.addModule(new URL('mikrofon.js',base).href),prepareRecognition(token)]);
    if(!valid())return;
    loading='';
    if(ctx.state!=='running')throw Error('audio not ready');
    const node=gate=new AudioWorkletNode(ctx,'local-caller',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
    source=ctx.createMediaStreamSource(stream);
    // The processor never forwards input to the output. The silent node keeps
    // the graph active in WebKit without playing the caller back to themselves.
    const sink=ctx.createGain();sink.gain.value=0;
    source.connect(node).connect(sink).connect(ctx.destination);
    node.port.onmessage=({data})=>{
      if(!valid()||state!=='listening')return;
      if(data.audio){transcribe(data.audio,token);return}
      if(data.voice){showNote('Ich höre zu …');resetTimeout()}
      if(!reduced.matches){
        live.push(Math.min(1,data.peak*8));
        if(live.length>bars.length)live.shift();
        bars.forEach((bar,i)=>renderBar(i,live[i+live.length-bars.length]||0));
      }
    };
    starting=false;
    micLabel.textContent='Mikrofon ausschalten';
    if(state==='speaking')showNote('Nach der Antwort können Sie sprechen.');
    else listen();
  }catch(err){
    if(token!==capture)return;
    micIssue=err.name==='NotAllowedError'?'Mikrofon gesperrt. Sie können Ihre Frage tippen.':
      stream?'Spracherkennung nicht verfügbar. Sie können tippen.':'Mikrofon nicht verfügbar. Sie können tippen.';
    mute();
  }
}
function respond(key,spoken=''){
  if(!sheet.open||!Object.hasOwn(lines,key))return;
  resetTimeout();
  const turn=++generation;
  if(state==='thinking')stopWaiting();
  clearTimeout(endTimer);
  holdInput();stopSpeech();
  current=key;
  state='speaking';
  sheet.dataset.topic=key;
  question.textContent=spoken;
  question.hidden=!spoken;
  reply.textContent=lines[key];
  appointment.hidden=!bookingTopics.has(key);
  mail.hidden=key!=='kontakt';
  const restore=offers.contains(document.activeElement);
  offers.replaceChildren();
  for(const [next,title] of followUps(key)){
    const control=document.createElement('button');
    control.type='button';control.textContent=title;control.dataset.topic=next;
    control.addEventListener('click',()=>respond(next,title));
    offers.append(control);
  }
  if(restore)(appointment.hidden?find('#line-title'):find('.line-calendar')).focus({preventScroll:true});
  if(sheet.scrollHeight>sheet.clientHeight&&document.activeElement!==input)sheet.scrollTop=0;
  showNote(gate?'Nach der Antwort können Sie sprechen.':plain());
  const done=message=>{
    if(turn!==generation||!sheet.open||state!=='speaking')return;
    stopSpeech();ready(message);
  };
  const failed=()=>done('Ton nicht verfügbar. Sie können hier weiterlesen.');
  audio.onplaying=()=>{
    clearTimeout(watchdog);
    if(!frame)frame=requestAnimationFrame(draw);
  };
  audio.onended=()=>done();
  audio.onpause=()=>{if(!audio.ended&&audio.paused)done()};
  audio.onerror=failed;
  audio.src=new URL('antwort/'+key+'.mp3',base).href;
  watchdog=setTimeout(failed,6000);
  audio.play().catch(err=>{if(err.name!=='AbortError')failed()});
}
function finish(){
  clearInterval(timer);clearTimeout(timeout);clearTimeout(endTimer);
  generation++;session++;
  mute();stopSpeech();
  audio.removeAttribute('src');audio.load();
  document.documentElement.classList.remove('in-browser-call');
  sheet.removeAttribute('data-topic');
  input.value=question.textContent=reply.textContent='';
  send.disabled=true;
  state='idle';
}
function end(){
  if(!sheet.open)return;
  finish();
  sheet.close();
  launch.focus({preventScroll:true});
}
function start(){
  if(sheet.open)return;
  const started=performance.now();
  const id=++session;
  micIssue='';
  document.documentElement.classList.add('in-browser-call');
  sheet.showModal();
  sheet.scrollTop=0;
  clock.textContent='0:00';
  timer=setInterval(()=>{if(id===session)clock.textContent=timerFormat(Math.floor((performance.now()-started)/1000))},500);
  respond('hallo');
}
sheet.addEventListener('cancel',e=>{e.preventDefault();end()});
sheet.addEventListener('close',()=>{if(!sheet.open&&state!=='idle')finish()});
sheet.addEventListener('click',e=>{if(e.target===sheet)end()});
sheet.addEventListener('pointerdown',resetTimeout);
find('.line-form').addEventListener('submit',e=>{
  e.preventDefault();
  const text=input.value.trim();
  if(!text)return;
  input.value='';send.disabled=true;
  if(innerWidth<=700)input.blur();
  respond(answer(text,current),text);
});
input.addEventListener('input',()=>{resetTimeout();send.disabled=!input.value.trim()});
find('.line-end').addEventListener('click',end);
find('.line-calendar').addEventListener('click',()=>{mute();stopSpeech();state='idle'});
mail.addEventListener('click',()=>{mute();stopSpeech();state='idle'});
mic.addEventListener('click',()=>{if(starting||stream)mute();else unmute()});
mic.disabled=!canSpeak;
micLabel.textContent=micText;
window.addEventListener('pagehide',end);
document.addEventListener('visibilitychange',()=>{
  if(sheet.open&&document.hidden){mute();stopSpeech();state='idle'}
});
window.addEventListener('aiforeu:language-ready',end);
function attach(){
  if(!launch||!slot||!window.HTMLDialogElement||!sheet.showModal||window.top!==window)return;
  document.body.append(sheet);
  launch.addEventListener('click',start);
  // The voice is German. Label it in other locales.
  const language=document.createElement('span');
  language.className='call-language';
  language.lang='de';
  language.dataset.i18nIgnore='';
  language.textContent='DE';
  launch.append(language);
  const updateLanguage=()=>{language.hidden=document.documentElement.lang==='de'};
  updateLanguage();
  window.addEventListener('aiforeu:language-ready',updateLanguage);
  // Separate recorded audio (play/pause) from initiating a conversation.
  if(voice){
    const play=voice.querySelector('.demo-play'),tabs=voice.querySelector('.demo-tabs');
    const row=document.createElement('div');
    row.className='call-samples';
    const triangle=document.createElementNS('http://www.w3.org/2000/svg','path');
    triangle.setAttribute('class','sample-start');
    triangle.setAttribute('fill','currentColor');
    triangle.setAttribute('d','M25 10L91 50 25 90Z');
    play.querySelector('.pickup-bell').append(triangle);
    tabs.before(row);play.before(slot);row.append(play,tabs);
  }
  slot.hidden=false;
}
const css=document.createElement('link');
css.rel='stylesheet';css.href=new URL('sprecher.css',base).href;
css.onload=attach;
document.head.append(css);
