// A single sound source drives the handset, current line, wand and the result below it.
(() => {
  const panel=document.querySelector('#demo[data-demo]');
  if(!panel)return;
  const audio=panel.querySelector('.demo-audio');
  const handset=panel.querySelector('.demo-play');
  const tabs=[...panel.querySelectorAll('[data-demo-scene]')];
  const scenes=[...document.querySelectorAll('[data-product-scene]')];
  const hero=panel.closest('.landing-hero'), intro=hero.querySelector('.hero-copy > p');
  const calls=JSON.parse(document.getElementById('demo-data').textContent);
  const slot=document.createElement('div');
  slot.className='vc-phrases';
  slot.setAttribute('aria-hidden','true');
  const dialogue=calls.map(call=>call.lines.map(line=>{
    const q=document.createElement('q');
    q.textContent=line.text;
    slot.append(q);
    return q;
  }));
  intro.after(slot);
  const kind=['calendar','knowledge','handoff'];
  const booking=panel.querySelector('.pickup-sound a:not([data-continue-call])');
  const onward=[...panel.querySelectorAll('[data-continue-call]')];
  const example=new URLSearchParams(location.search).get('beispiel');
  const guided=['termin','uebergabe','auskunft'].includes(example);
  let active=-1,current=null;
  function connectScenario(){
    // A caller can also read the transcript. No successful audio playback
    // or specific device is required to continue the example.
    const ready=guided||panel.dataset.callPhase==='complete'||panel.dataset.callPhase==='failed'||panel.classList.contains('reading');
    const next=ready&&onward.find(link=>Number(link.dataset.continueCall)===active);
    for(const link of onward)link.hidden=link!==next;
    booking.hidden=!!next;
  }
  function paint(){
    const next=Number(tabs.find(t=>t.getAttribute('aria-pressed')==='true').dataset.demoScene);
    if(next!==active){
      active=next;
      handset.dataset.track=String(active);
      scenes.forEach(scene=>{scene.hidden=scene.dataset.productScene!==kind[active]});
      window.dispatchEvent(new Event('aiforeu:call-scene'));
    }
    connectScenario();
    const turn=calls[active].lines.findLastIndex(c=>c.start<=audio.currentTime+.02);
    const line=panel.dataset.callPhase!=='failed'&&audio.hasAttribute('src')&&!audio.ended&&!audio.error&&turn>=0&&!panel.classList.contains('reading')?dialogue[active][turn]:null;
    if(current===line)return;
    if(current)current.classList.remove('said');
    current=line;
    if(current)current.classList.add('said');
    hero.dataset.speaker=!current?'':turn%2?'caller':'voice';
    intro.setAttribute('aria-hidden',String(!!current));
    slot.setAttribute('aria-hidden',String(!current));
  }
  function select(index){
    tabs.find(t=>Number(t.dataset.demoScene)===index)?.click();
    paint();
  }
  const jump=()=>{
    const hash=location.hash.slice(1);
    const index=kind.findIndex(name=>'idee-'+name===hash);
    if(index>=0||hash==='idee-journey'){
      select(index>=0?index:0);
      requestAnimationFrame(()=>document.getElementById('idee-'+kind[active])?.scrollIntoView({block:'start',behavior:'instant'}));
      return true;
    }
  };
  if(!jump()){
    const q=new URLSearchParams(location.search);
    const index=['termin','auskunft','uebergabe'].indexOf(q.get('beispiel'));
    if(index>=0)select(index);
    if(q.get('text')==='1')panel.querySelector('.demo-read').click();
    paint();
  }
  const observer=new MutationObserver(paint);
  observer.observe(panel,{subtree:true,attributes:true,attributeFilter:['aria-pressed','data-call-phase','aria-expanded']});
  for(const name of ['playing','pause','timeupdate','seeked','ended','error','emptied','loadedmetadata'])audio.addEventListener(name,paint);
  window.addEventListener('hashchange',jump);
})();
