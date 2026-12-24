/* The wizard keeps his own clock. Reveal the real workflow only on request. */
(() => {
  'use strict';
  const stage=document.querySelector('.opening-showcase');
  if(!stage || new URLSearchParams(location.search).get('wizzi')==='solo')return;
  const wizard=stage.querySelector('.opening-vignette'), canvas=stage.querySelector('.wizard-sweep');
  const cue=stage.querySelector('.wizard-cue'), preview=stage.querySelector('.workforce-preview');
  const still=preview.querySelector('.workflow-still');
  const cards=[...preview.querySelectorAll('.workflow-path img')];
  const quiet=matchMedia('(prefers-reduced-motion: reduce)'),link=navigator.connection;
  const rest=()=>quiet.matches||link?.saveData;
  const samples={"de-auskunft":["assets/workflow-samples/de-auskunft/johanna.webp?v=6d95f82eebb6","assets/workflow-samples/de-auskunft/listening.webp?v=a544f9b810c3","assets/workflow-samples/de-auskunft/request.webp?v=bdc6727b858c","assets/workflow-samples/de-auskunft/time.webp?v=7e4c98112a44","assets/workflow-samples/de-auskunft/calendar.webp?v=8ec2fbc1dfcc","assets/workflow-samples/de-auskunft/booked.webp?v=d26b306d1868"],"de-uebergabe":["assets/workflow-samples/de-uebergabe/johanna.webp?v=1ed0a027c399","assets/workflow-samples/de-uebergabe/listening.webp?v=ec36dac818f7","assets/workflow-samples/de-uebergabe/request.webp?v=f9de05b341f3","assets/workflow-samples/de-uebergabe/time.webp?v=391d05ce5b1c","assets/workflow-samples/de-uebergabe/calendar.webp?v=ddbd239e7326","assets/workflow-samples/de-uebergabe/booked.webp?v=7d4a3cfc5150"],"en-termin":["assets/workflow-samples/en-termin/johanna.webp?v=b68a83293dde","assets/workflow-samples/en-termin/listening.webp?v=a8465a4dadeb","assets/workflow-samples/en-termin/request.webp?v=20c32c4b3edf","assets/workflow-samples/en-termin/time.webp?v=bf9cafe17786","assets/workflow-samples/en-termin/calendar.webp?v=f9274d433d49","assets/workflow-samples/en-termin/booked.webp?v=f16db80fe598"],"en-auskunft":["assets/workflow-samples/en-auskunft/johanna.webp?v=3dff3e7f58f6","assets/workflow-samples/en-auskunft/listening.webp?v=0054f0fecb65","assets/workflow-samples/en-auskunft/request.webp?v=1ea15933311a","assets/workflow-samples/en-auskunft/time.webp?v=6d6f93e6fb95","assets/workflow-samples/en-auskunft/calendar.webp?v=3bd9c2e73a5b","assets/workflow-samples/en-auskunft/booked.webp?v=0588ce308245"],"en-uebergabe":["assets/workflow-samples/en-uebergabe/johanna.webp?v=257c4e8e5c45","assets/workflow-samples/en-uebergabe/listening.webp?v=86f7d2dc6cc9","assets/workflow-samples/en-uebergabe/request.webp?v=aeb14b3f9e02","assets/workflow-samples/en-uebergabe/time.webp?v=11242d127217","assets/workflow-samples/en-uebergabe/calendar.webp?v=4bb458e2ea07","assets/workflow-samples/en-uebergabe/booked.webp?v=7c9959098eea"]};
  const slots=[still,...cards], stock=slots.map(image=>image.dataset.src);
  const names=['termin','auskunft','uebergabe'];
  const captions=["Die Workforce übernimmt die Gesprächsdaten und trägt den Termin für Donnerstag um 14:30 Uhr im Kalender ein.", "Die Workforce prüft die Öffnungszeiten für Donnerstag und antwortet am Telefon.", "Die Workforce gibt die Frage zum Liefertermin an den Service weiter."];
  const locale=()=>document.documentElement.lang==='de'?'de':'en';
  let live=true,shown=false,frame=0,request=0,loaded='',selected=-1,deck=[];
  function choose(){
    // A shuffled round of three. Never repeat the last card at the boundary.
    if(!deck.length){
      const bag=names.map((_,i)=>i);
      while(bag.length)deck.push(bag.splice(Math.floor(Math.random()*bag.length),1)[0]);
      if(deck[0]===selected)deck.push(deck.shift());
    }
    selected=deck.shift();
  }
  function updateCopy(){
    cue.setAttribute('aria-label',shown?'Nächstes Beispiel':'Workflow zeigen');
    preview.setAttribute('aria-label',captions[Math.max(0,selected)]);
  }
  function prepare(){
    const code=locale()+'-'+names[selected],simple=!!rest();
    const key=code+(simple?'-still':'');
    if(loaded===key)return;
    const token=++request;
    loaded=key;
    const files=samples[code]||stock;
    preview.dataset.example=code;
    preview.removeAttribute('data-ready');
    preview.toggleAttribute('data-static',simple);
    // Restart only the small preview. Wizzi keeps moving with his own video clock.
    stage.removeAttribute('data-preview');
    void preview.offsetWidth;
    stage.dataset.preview='';
    const show=(el,url)=>{if(el.getAttribute('src')!==url)el.src=url;};
    show(still,simple?files.at(-1):files[0]);
    still.onerror=()=>{
      if(token!==request)return;
      still.onerror=null;
      show(still,files.at(-1));
    };
    if(simple)return;
    Promise.all(cards.map((el,i)=>{
       show(el,files[i+1]);
       return el.decode();
    })).then(()=>{
       if(request===token&&shown)preview.dataset.ready='';
    }).catch(()=>{
       // A partially loaded example still has an end, even on a slow connection.
       if(request===token&&shown&&still.complete&&!still.naturalWidth)show(still,files.at(-1));
    });
  }
  function refresh(){
    const active=shown&&live&&!document.hidden;
    preview.toggleAttribute('data-paused',!active);
    if(!active||rest())clearWave();
    if(active)prepare();
  }
  // A pair of fine silver-blue waves echo the threads in the studio render.
  // Anchor them to the *moving* figure, fading to zero behind the silhouette.
  function clearWave() {
    if(!frame)return;
    cancelAnimationFrame(frame);
    frame=0;
    canvas.hidden=true;
  }
  function sweep(){
    clearWave();
    if(rest()||document.hidden)return;
    const c=canvas.getContext('2d');
    if(!c)return;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    const resolution=Math.min(devicePixelRatio||1,2.5,2048/w);
    canvas.width=Math.round(w*resolution);
    canvas.height=Math.round(h*resolution);
    canvas.hidden=false;
    const {sin,cos,exp,PI}=Math;
    const pulse=x=>exp(-x*x);
    const start=performance.now();
    const cadence=[1,.94,1.08][selected], bend=(Math.random()-.5)*.11;
    const width=24+Math.random()*5, intensity=.87+Math.random()*.24;
    const twist=[1,-1,1][selected], angle=Math.random()*2*PI;
    function draw(now){
      const t=Math.max(0,(now-start)/(2270*cadence));
      if(t>=1){clearWave();return}
      const r=wizard.getBoundingClientRect(),area=stage.getBoundingClientRect();
      const cx=(r.left+r.width*.5-area.left)/area.width;
      const cy=(r.top+r.height*.54-area.top)/area.height;
      const energy=Math.min(1,t*9)*Math.pow(1-t,1.1);
      const front=.07+.96*(1-(1-t)**1.55);
      c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      c.clearRect(0,0,w,h);
      c.globalCompositeOperation='lighter';
      for(const side of [-1,1]){
        const span=side<0?cx:1-cx;
        const ink=c.createLinearGradient(cx*w,0,(cx+side*span)*w,0);
        for(let i=0;i<=36;i++){
          const u=i/36, d=u*span;
          const fade=Math.min(1,Math.max(0,(d-.105)/.087),(1-u)*5);
          const light=pulse((d-front)/.078);
          const tail=pulse((d-front+.1)/.22);
          const a=fade*energy*(.76*light+.48*tail);
          const tone=side<0?[161,148,239]:[142,186,244];
          ink.addColorStop(u,'rgba('+tone.map(n=>Math.round(n+(251-n)*.66*light)).join(',')+','+a+')');
        }
        c.strokeStyle=ink;
        for(let k=0;k<26;k++){
          const f=k/25,q=f-.5;
          c.lineWidth=Math.max(.48,Math.min(1,w/980))*(.92+.32*cos(4*PI*q));
          c.globalAlpha=.42+.17*sin(f*5.21+t*3);
          c.beginPath();
          for(let j=0;j<=138;j++){
            const d=span*j/138;
            const phase=width*d-9.2*t+angle+.45*side*cos(t*4+d*3+angle);
            const wave=sin(phase+2.7*f)*(.47+.76*d)+q*sin(phase*.51+f*.42+t*2.7)*1.3;
            const height=.105+.092*pulse((d-front+.04)/.171);
            const y=cy+.028*sin(6*d-3*t)+twist*wave*height*intensity+(.04+bend)*side*d;
            const x=cx+side*d;
            if(j)c.lineTo(x*w,y*h);else c.moveTo(x*w,y*h);
          }
          c.stroke();
        }
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  const trigger=document.querySelector('.opening-example');
  const controls=[cue,trigger].filter(Boolean);
  for(const control of controls){
    control.hidden=false;
    control.addEventListener('click',showPreview);
    control.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!shown)return;
      event.preventDefault();
      closePreview();
    });
  }
  if(trigger)document.querySelector('[data-discover]').hidden=true;
  function expanded(value){
    for(const control of controls)control.setAttribute('aria-expanded',String(value));
  }
  function showPreview(event){
    event.currentTarget.focus({preventScroll:true});
    choose();
    shown=true;
    stage.toggleAttribute('data-choreography',!rest());
    stage.dataset.point='';
    expanded(true);
    updateCopy();
    refresh();
    sweep();
  }
  function closePreview(){
    if(!shown)return;
    shown=false;
    loaded='';
    request++;
    preview.removeAttribute('data-ready');
    delete stage.dataset.preview;
    delete stage.dataset.point;
    expanded(false);
    refresh();updateCopy();
  }
  // The animation clock pauses offscreen. Let the last visible frame finish.
  preview.addEventListener('animationend',event=>{
    if(event.animationName==='follow-workflow'||event.animationName==='read-still')closePreview();
  });
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      live=entries.at(-1).isIntersecting;
      refresh();
    },{threshold:0}).observe(stage);
  }
  for(const item of [quiet,link])item?.addEventListener?.('change',()=>{updateCopy();refresh()});
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('aiforeu:language-ready',()=>{updateCopy();refresh()});
  window.addEventListener('pageshow',refresh);
  updateCopy();
})();
