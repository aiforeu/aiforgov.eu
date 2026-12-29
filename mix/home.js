// Word entrance shared by the hero and the display headlines. There is
// no residual transform or filter on the text after the animation.
function enterWord(el,delay){
  const tween=el.animate([
    {opacity:.001,filter:'blur(3px)',transform:'translateY(5px)'},
    {opacity:1,filter:'blur(0px)',transform:'translateY(0px)'}
  ],{duration:800,delay,easing:'cubic-bezier(.6,0,.4,1)',fill:'backwards'});
  tween.id='type-arrival';
  return tween;
}
// Screen-space optics. Limit pixel count and cadence on high-density screens.
function makeGlass(canvas, source) {
  const gl=canvas.getContext('webgl',{alpha:false, antialias:false,depth:false,stencil:false,
      powerPreference:'low-power', preserveDrawingBuffer:false});
  if (!gl) return null;
  let program, buffer, uni, texture, lit=false;
  const sheet=new Image();
  sheet.decoding='async';
  function illuminate(){
    if(!sheet.naturalWidth||gl.isContextLost())return;
    gl.activeTexture(gl.TEXTURE0);
    texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,sheet);
    gl.uniform1i(uni.pane,0);
    lit=true;
    fit();update();
  }
  function link(){
    program=gl.createProgram();
    function attach(type, code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
    attach(gl.FRAGMENT_SHADER,source);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const v=gl.getAttribLocation(program,'p');
    gl.enableVertexAttribArray(v);
    gl.vertexAttribPointer(v,2,gl.FLOAT,false,0,0);
    uni=Object.fromEntries(['size','time','cursor','viewport','pane','paper','focusX'].map(n=>[n,gl.getUniformLocation(program,n)]));
  }
  link();
  let time=0,visible=false,frame=0,last=0,playing=true,x=0,y=0,toX=0,toY=0;
  const host=canvas.parentElement,events=host.closest('.m-stage')||host;
  // A 25 fps camera on the illumination. Animation time is absolute so
  // a 60 Hz display naturally holds a frame for two or three refreshes.
  const period=9.902031;
  const filmFrame=()=>Math.floor(((time+exposure)%period)*25+1e-6);
  let presented=-1;
  // A different exposure of the same moving light for type and for objects.
  const exposure=Number(getComputedStyle(host).getPropertyValue('--glass-time'))||0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const active=()=>lit&&visible&&playing&&!document.hidden&&!reduce.matches&&!gl.isContextLost();
  const draw=()=>{
    if(!lit||!canvas.width||!canvas.height||gl.isContextLost())return;
    gl.uniform2f(uni.size,canvas.width,canvas.height);
    presented=filmFrame();
    gl.uniform1f(uni.time,presented/25);
    gl.uniform2f(uni.cursor,x,y);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
  function meter(){
    if(!lit||!canvas.width||gl.isContextLost())return;
    const mark=events.querySelector('.m-stroke')||events.querySelector('.takes');
    const frame=host.getBoundingClientRect();
    const area=mark?.getBoundingClientRect();
    if(area?.width&&frame.width){
      gl.uniform4f(uni.paper,
        (area.left-frame.left+area.width*.5)/frame.width,
        1-(area.top-frame.top+area.height*.5)/frame.height,
        (area.width*.5+4)/frame.width,(area.height*.5+4)/frame.height);
    }else gl.uniform4f(uni.paper,0,0,0,0);
    draw();
  }
  function fit(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!lit||!w||!h)return;
    const density=Math.min(devicePixelRatio||1,2,Math.sqrt(2350000/(w*h)));
    canvas.width=Math.round(w*density);
    canvas.height=Math.round(h*density);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uni.viewport,w,h);
    gl.uniform1f(uni.focusX,parseFloat(getComputedStyle(host).getPropertyValue('--glass-focus'))||.5);
    meter();
    canvas.style.opacity='1';
  }
  function tick(now){
    if(!active()){frame=0;last=0;return;}
    const dt=last?(now-last)/1000:0;
    time+=dt;
    last=now;
    if(filmFrame()!==presented){
      const follow=1-Math.exp(-dt*2.35);
      x+=(toX-x)*follow;y+=(toY-y)*follow;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function update(){
    if(active()&&!frame)frame=requestAnimationFrame(tick);
    else if(!active()){cancelAnimationFrame(frame);frame=0;last=0}
  }
  events.addEventListener('pointermove',ev=>{
    if(ev.pointerType!=='mouse'||!active())return;
    const r=host.getBoundingClientRect();
    toX=(ev.clientX-r.left)/r.width-.5;toY=.5-(ev.clientY-r.top)/r.height;
  });
  events.addEventListener('pointerleave',()=>{toX=toY=0});
  document.addEventListener('visibilitychange',update);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.style.opacity='0';update()});
  canvas.addEventListener('webglcontextrestored',()=>{lit=false;link();illuminate()});
  new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;update()}).observe(host);
  new ResizeObserver(fit).observe(host);
  const title=events.querySelector('h1');
  if(title)new ResizeObserver(meter).observe(title);
  document.fonts?.ready.then(meter);
  window.addEventListener('aiforeu:language-ready',()=>requestAnimationFrame(meter));
  reduce.addEventListener('change',update);
  sheet.src=document.getElementById('glass-sheet')?.href||'/mix/ribbed.webp';
  const ready=sheet.decode().then(illuminate).catch(()=>{canvas.style.opacity='0'});
  return {ready,render(t){time=t;draw()},play(on){playing=on;update()},reset(){time=x=y=toX=toY=0;last=0;fit();update()}};
}

// One transparent puppet in the hero. The interaction stays on this stage.
// The left half of the silent H.264 is premultiplied sRGB. The right half
// contains its matte. Because both come from the same frame they never drift.
function makeActor(node,video) {
  'use strict';
  const canvas=node.querySelector('.ice-movie');
  const rest=matchMedia('(prefers-reduced-motion: reduce)'),link=navigator.connection;
  const quiet=()=>rest.matches || link?.saveData;
  const standby={play(){}};
  if(!video.dataset.src||!video.canPlayType('video/mp4'))return standby;
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,
    depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)return standby;
  let program,texture;
  function linkProgram(){
    program=gl.createProgram();
    function attach(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,`
      attribute vec2 point;
      varying vec2 uv;
      void main(){
        gl_Position=vec4(point,0.,1.);
        uv=vec2(.25+.25*point.x,.5-.5*point.y);
      }`);
    attach(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec2 uv;
      uniform sampler2D frames, cloth;
      uniform vec2 rampUV;
      void main(){
        float a=texture2D(frames,uv+vec2(.5,0.)).r;
        a=clamp((a-.010)/.98,0.,1.);
        vec3 col=texture2D(frames,uv).rgb;
        // Dye only the cool fabric in the premultiplied plate. Skin, boots
        // and neutral highlights keep their original light and opacity.
        float light=dot(col.gb,vec2(.72,.28));
        float inv=1./max(.01,a);
        float mask=clamp(13.*(light-col.r)*inv-.96,0.,1.);
        vec3 tone=texture2D(cloth,vec2(light*inv*rampUV.x+rampUV.y,.5)).rgb;
        col=mix(col,tone*a,mask);
        gl_FragColor=vec4(min(col,vec3(a)),a);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    function sampler(name,unit){
      const tex=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
      return tex;
    }
    // Interpolate the same colour stops as the poster, from texel centre
    // to texel centre. Upload once per WebGL context, never per frame.
    const channels=Array.from(document.querySelectorAll('#mix-dye [tableValues]'),
      el=>el.getAttribute('tableValues').split(' ').map(value=>Math.round(value*255)));
    const n=channels[0].length;
    const rgba=new Uint8Array(n*4);
    for(let i=0;i<n;i++)rgba.set([channels[0][i],channels[1][i],channels[2][i],255],4*i);
    sampler('cloth',1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,1,0,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    gl.uniform2f(gl.getUniformLocation(program,'rampUV'),(n-1)/n,.5/n);
    texture=sampler('frames',0);
  }
  try{linkProgram()}catch(error){console.warn('Wizzi im Standbildmodus',error.message);return standby}
  // The source is an exact four-second loop. It contains only the seated take.
  let enabled=false,visible=false,failed=false,job=0,generation=0;
  const active=()=>enabled&&visible&&!document.hidden&&!quiet()&&!failed&&!gl.isContextLost();
  function draw(){
    if(video.readyState<2||video.seeking||!active())return;
    if(canvas.width!==video.videoHeight){
      canvas.width=canvas.height=video.videoHeight;
      gl.viewport(0,0,canvas.width,canvas.height);
    }
    try{
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(!node.hasAttribute('data-rolling'))node.dataset.rolling='';
    }catch{fallback()}
  }
  function tick(){
    job=0;
    if(!active()||video.paused)return;
    draw();
    schedule();
  }
  function schedule(){
    if(!job&&active()&&!video.paused){
      job=video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    }
  }
  function stop(){
    ++generation;
    if(job){
      if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(job);
      else cancelAnimationFrame(job);
      job=0;
    }
    video.pause();
    node.removeAttribute('data-rolling');
  }
  function fallback(){failed=true;stop()}
  function refresh(){
    if(!active())return stop();
    if(!video.hasAttribute('src')){
      video.muted=true;
      video.src=video.dataset.src;
    }
    if(video.paused){
      const id=++generation;
      video.play().then(()=>{if(id===generation)schedule()},()=>{if(id===generation)stop()});
    }
    schedule();
  }
  video.addEventListener('playing',schedule);
  video.addEventListener('seeked',draw);
  video.addEventListener('error',fallback);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop()});
  canvas.addEventListener('webglcontextrestored',()=>{
    try{linkProgram();gl.viewport(0,0,canvas.width,canvas.height);refresh()}catch{fallback()}
  });
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('pagehide',stop);
  rest.addEventListener('change',refresh);
  link?.addEventListener('change',refresh);
  new IntersectionObserver(items=>{
    visible=items.at(-1).isIntersecting;refresh();
  }).observe(node);
  return {play(on){enabled=on;refresh()}};
}

(() => {
  'use strict';
  const one=selector=>document.querySelector(selector);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const html=document.documentElement;
  const spot=one('#spot'), player=one('.wiz-play');
  const actor=makeActor(one('.ice-actor'),one('#ice-source'));
  let glass=null;
  try { glass=makeGlass(one('.glass-light'),one('#fragment').textContent); }
  catch(e) {console.warn('Glas im Standbildmodus',e.message)}
  // Warm up the same light just before the workflow enters the viewport.
  // makeGlass handles visibility, reduced motion and context loss after that.
  const field=one('.home-field');
  if(field&&glass&&!navigator.connection?.saveData){
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const near=new IntersectionObserver(entries=>{
      if(!entries.at(-1).isIntersecting||motion.matches)return;
      near.disconnect();
      motion.removeEventListener('change',observe);
      const light=document.createElement('canvas');
      light.className='workflow-light';
      light.setAttribute('aria-hidden','true');
      field.prepend(light);
      try {
        if(!makeGlass(light,one('#fragment').textContent))light.remove();
      }catch{light.remove()}
    },{rootMargin:'320px 0px'});
    function observe(){
      if(motion.matches)near.disconnect();
      else near.observe(field);
    }
    motion.addEventListener('change',observe);
    observe();
  }
  const triggers=all('[aria-controls="spot"]');
  const examples=[
    ['Kalender','„Geht Donnerstag um 14:30 Uhr?“','Termin eingetragen','M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm2-3v6m10-6v6M3 11h18m-14 5h4'],
    ['Auftrag 1042','„Wann kommt meine Lieferung?“','Donnerstag bestätigt','M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v4'],
    ['Postausgang','„Schicken Sie mir das Angebot?“','Angebot versendet','M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 6l9 7 9-7']
  ];
  const local=(text)=>window.AiforeuLanguage?.t(text,'de')||text;
  function message(index){
    const lang=html.lang.split('-')[0];
    if(lang==='de')return examples[index];
    if(lang==='en')return [
      ['Calendar','“Does Thursday at 2:30 pm work?”','Appointment booked'],
      ['Order 1042','“When will my order arrive?”','Thursday confirmed'],
      ['Outbox','“Could you send me the quote?”','Quote sent']
    ][index];
    // Use the short labels in the original site catalogue in other languages.
    const day=local('Donnerstag'),ok=local('Bestätigt');
    return [
      [local('Kalender'),day+' · 14:30?',local('Termin')+' · '+ok],
      [local('Auftrag')+' 1042',local('„Kommt die Lieferung noch diese Woche?“'),day+' · '+ok],
      ['E-Mail',local('Angebot')+' → E-Mail?',local('Antwort')+' · '+ok]
    ][index];
  }
  let step=0, opener=null;
  function showExample(){
    const [app,request,result]=message(step),icon=examples[step][3];
    spot.classList.remove('show-result');
    one('.moment-app').textContent=app;
    one('.moment-symbol path').setAttribute('d',icon);
    one('.moment-request').textContent=request;
    one('.moment-answer span').textContent=result;
    void spot.offsetWidth;
    spot.classList.add('show-result');
  }
  function localLabels(){
    const lang=html.lang.split('-')[0];
    const label=lang==='de'?'Wizzi in Aktion':lang==='en'?'See Wizzi in action':'Wizzi · '+local('Beispiel ansehen');
    player.setAttribute('aria-label',label);
    spot.setAttribute('aria-label',label);
    one('#spot .dismiss').setAttribute('aria-label',local('Schließen'));
    const next=one('#spot .next');
    next.title=local('Nächstes Beispiel');next.setAttribute('aria-label',next.title);
    if(!spot.hidden)showExample();
  }
  window.addEventListener('aiforeu:language-ready',localLabels);
  localLabels();
  function closeExample(focus=false){
    if(spot.hidden)return;
    spot.hidden=true;
    triggers.forEach(b=>b.setAttribute('aria-expanded','false'));
    if(focus)opener?.focus({preventScroll:true});
  }
  for(const trigger of triggers){
    trigger.hidden=false;
    trigger.setAttribute('aria-expanded','false');
    trigger.addEventListener('click',()=>{
      if(!spot.hidden){closeExample(true);return}
      one('#delivery-audio')?.pause();
      opener=trigger;step=0;
      spot.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      showExample();
      one('#spot .dismiss').focus({preventScroll:true});
    });
  }
  one('#spot .dismiss').addEventListener('click',()=>closeExample(true));
  one('#spot .next').addEventListener('click',()=>{step=(step+1)%examples.length;showExample()});
  document.addEventListener('pointerdown',e=>{
    if(!spot.contains(e.target)&&!e.target.closest('[aria-controls="spot"]'))closeExample();
  });
  document.addEventListener('focusin',e=>{
    // WebKit can focus the enclosing <main tabindex="-1"> between pointerdown
    // and click on a dialog button. Pointerdown already handles outside clicks.
    if(!spot.contains(e.target)&&!e.target.contains(spot)&&!e.target.closest('[aria-controls="spot"]'))closeExample();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!spot.hidden){e.preventDefault();closeExample(true)}
  });
  one('.glass-in').append(spot);
  glass?.play(true);
  actor.play(true);
})();

// The last question draws once. Its two lines then move with the scroll
// position, independently of the film in the first viewport.
(() => {
  const section=document.querySelector('#kontakt.story-dawn');
  if(!section||!window.IntersectionObserver||!CSS.supports('position','sticky'))return;
  const heading=section.querySelector('#landing-contact-title');
  const booking=section.querySelector('.landing-button');
  const rail=document.createElement('div');
  rail.className='contact-scroll';
  section.replaceWith(rail);
  rail.append(section);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(max-width: 700px)');
  const room=matchMedia('(min-height: 530px)');
  const ease=(v,start,end)=>{
    const x=Math.max(0,Math.min(1,(v-start)/(end-start)));
    return x*x*(3-2*x);
  };
  let frame=0,travel=0,top=0,dy=0,grow=0,drawn=false,progress=-1;
  const arrival=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting&&entry.target.isConnected){
        arrival.unobserve(entry.target);
        drawn=true;
        entry.target.classList.replace('pen-ready','in-motion');
      }
    }
  },{threshold:.12});
  function render(){
    frame=0;
    if(!travel)return;
    const pos=Math.min(1,Math.max(0,(top-rail.getBoundingClientRect().top)/travel));
    if(pos===progress)return;
    progress=pos;
    // Keep the stroke complete when jumping down to the footer.
    const ink=heading.querySelector('.m-stroke');
    if(pos>.26&&ink){
      arrival.unobserve(ink);
      ink.classList.remove('in-motion','pen-ready');
      drawn=true;
    }
    const lead=ease(pos,.035,.60),brush=ease(pos,.30,.87);
    const lift=ease(pos,.52,.94);
    const vars=heading.style;
    vars.setProperty('--first-scale',1+(compact.matches ? .24 : .56)*lead);
    vars.setProperty('--first-y',-1.42*lead+'em');
    vars.setProperty('--first-opacity',1-ease(pos,.30,.57));
    vars.setProperty('--last-scale',1+(compact.matches ? .30 : .65)*brush);
    vars.setProperty('--last-y',-1.6*brush+'em');
    vars.setProperty('--last-opacity',1-ease(pos,.63,.86));
    booking.style.transform=lift?'translateY('+dy*lift+'px) scale('+(1+grow*lift)+')':'';
  }
  function queue(){
    if(travel&&!frame)frame=requestAnimationFrame(render);
  }
  function measure(){
    travel=0;progress=-1;
    const ink=heading.querySelector('.m-stroke');
    const animate=!!ink&&!reduce.matches&&!navigator.connection?.saveData;
    rail.classList.toggle('has-zoom',animate&&room.matches);
    booking.style.transform='';
    arrival.disconnect();
    if(!animate){
      ink?.classList.remove('in-motion','pen-ready');
      return;
    }
    if(!drawn){
      ink.classList.add('pen-ready');
      arrival.observe(ink);
    }
    if(!room.matches)return;
    const rect=section.getBoundingClientRect(),button=booking.getBoundingClientRect();
    top=parseFloat(getComputedStyle(section).top)||0;
    dy=rect.top+rect.height/2-(button.top+button.height/2);
    grow=Math.min(.3,Math.max(0,(rect.width-48)/button.width-1));
    travel=rail.offsetHeight-section.offsetHeight;
    render();
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('pageshow',measure);
  window.addEventListener('aiforeu:language-ready',measure);
  reduce.addEventListener('change',measure);
  room.addEventListener('change',measure);
  if(window.ResizeObserver){
    const resize=new ResizeObserver(measure);
    resize.observe(rail);resize.observe(booking);
  }else window.addEventListener('resize',measure);
  measure();
})();
