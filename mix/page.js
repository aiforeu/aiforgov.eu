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

(() => {
  const logos=[...document.querySelectorAll('.brand-reveal')];
  for(const button of logos){
    button.addEventListener('click',ev=>{
      // A mouse already has hover. Make the same reveal available on touch and keyboard.
      if(ev.detail&&ev.pointerType!=='touch'&&matchMedia('(hover:hover)').matches)return;
      const on=button.getAttribute('aria-pressed')!=='true';
      for(const logo of logos)logo.setAttribute('aria-pressed',String(logo===button&&on));
    });
    button.addEventListener('blur',()=>button.setAttribute('aria-pressed','false'));
    button.addEventListener('keydown',e=>{if(e.key==='Escape')button.setAttribute('aria-pressed','false')});
  }
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.brand-reveal'))for(const logo of logos)logo.setAttribute('aria-pressed','false');
  });
})();

/* Add the glass and the drawing to the original page. Keep React's text nodes,
   language keys, event targets, route state and accessible heading intact. */
(() => {
  'use strict';
  // The same pressure nib as "ÜBERNIMMT". Pen centres, advances & pressure breaks
// are written by hand. Repeated letters tilt and land a little differently.
function lettered(text) {
  const chisel=[.85,1.04,1,.98,.71], flick=[.65,.96,1,.81,.21], oval=[.6,.9,1,1,.9,.85,.98,.46];
  const glyphs={
    A:[98,['M4 96 C21 78 44 14 49 14 C66 25 86 69 88 100',22,[.87,1.05,1,.87,.88,1,.89]],['M0 90 Q64 50 117 50',22,[.73,.95,1,.93,.69]]],
    B:[85,['M17 24 Q13 52 21 104',20],['M6 34 C43 -2 112 19 29 56 C106 36 95 76 16 103',18,[.83,1,.83,.77,1,.91,.77,.32]]],
    C:[89,['M73 33 C76 2 38 25 14 60 C-7 99 23 119 95 76',23,[.74,1,1.09,1.03,1,.83,.47,.11]]],
    D:[92,['M17 25 Q10 62 25 106',20],['M6 31 C66 -15 139 44 15 101',20,oval]],
    E:[82,['M70 19 C56 15 37 17 10 29 Q20 68 24 106 Q58 80 94 64',20,[.68,1.14,1.04,.97,1,1.02,1,.86,.37]],['M6 69 Q35 50 62 52',18,[.9,1,1,.57]]],
    F:[77,['M15 31 Q14 60 26 106',20],['M4 37 Q45 12 96 18',21,[.71,1,.99,.93,.6]],['M7 68 Q45 51 71 53',17,[.95,.99,.93,.48]]],
    G:[91,['M73 20 C61 2 17 33 11 67 C4 108 49 116 84 54 Q58 56 41 66',20,[.46,.86,1,.93,1,.93,.87,1,.76,.35]]],
    H:[88,['M12 17 Q25 60 26 96',21,[1,1,.95,.6]],['M74 8 Q92 62 78 102',20,[.79,.98,1,.64]],['M8 70 Q48 44 108 49',20,[.95,1,.96,.58]]],
    I:[36,['M18 25 Q11 61 24 101',22,[.94,1.05,1,.72]]],
    J:[69,['M54 20 C47 59 53 100 28 103 Q12 106 4 82',21,[.75,1,1,.89,.98,.42]],['M19 30 Q51 18 80 19',17,flick]],
    K:[88,['M19 22 Q4 65 22 104',22],['M82 12 Q50 27 17 64 Q60 72 102 110',20,[.44,.88,1,.87,.93,1,.08]]],
    L:[74,['M21 18 Q2 59 20 103 Q43 87 86 82',21,[.65,.98,1,.87,.96,.82,.22]]],
    M:[119,['M8 106 Q10 65 30 14 Q32 42 51 77 Q68 39 104 10 C91 57 96 81 110 102',22,[.58,1,.86,.92,.85,.69,.97,.98,1,.53]]],
    N:[106,['M18 98 C15 76 9 23 18 17 Q56 77 93 89 C90 64 95 17 95 9',24,[1.02,1.18,1.13,.97,1.04,1.15,.85,.82,.59,.32]]],
    O:[83,['M31 22 C4 23 9 95 40 98 C83 103 83 16 28 33',22,[.59,.98,1.13,1.01,.92,.93,.89,1,.87]]],
    P:[83,['M15 29 Q9 65 25 108',21],['M5 35 C67 -16 123 44 17 72',19,oval]],
    Q:[94,['M60 14 C28 13 -25 115 44 102 C90 88 109 10 48 23',21,oval],['M39 71 Q70 79 105 115',18,flick]],
    R:[89,['M14 30 Q12 76 22 107',20,[.83,.98,1,.9,.57]],['M6 38 C54 -17 143 37 23 54 Q65 78 104 117',21,[.85,1,.94,.81,.9,1,1,.88,.62]]],
    S:[86,['M78 20 C66 8 9 29 7 51 C9 68 87 43 81 67 C78 82 35 108 5 99',20,[.49,.95,1,.94,.71,.83,1,1,.94,1,.27]]],
    T:[95,['M41 23 Q34 55 54 109',23,[1,.98,1.02,.76]],['M-4 31 Q47 14 91 18',23,[1,1.12,1.02,.84,.59]]],
    U:[91,['M19 23 C13 62 6 108 28 103 C54 99 76 23 81 20 Q73 63 84 101',22,[.92,1.04,1,.75,.9,.99,.69]]],
    V:[87,['M8 20 Q8 65 29 105 Q50 56 91 8',21,[.55,1,.92,.82,1,.91,.31]]],
    W:[118,['M13 21 Q5 69 23 106 Q39 71 59 34 C57 73 63 85 75 98 Q96 43 122 8',21,[.53,.97,1,.9,.94,.82,1,.93,.87,.94,.34]]],
    X:[94,['M10 28 C33 47 65 95 92 103',20,flick],['M89 12 Q39 43 4 109',20,[.43,.95,1,.91,.37]]],
    Y:[91,['M11 22 Q18 53 40 66',21],['M87 7 Q39 47 24 109',21,flick]],
    Z:[91,['M2 32 Q45 14 84 19 Q43 54 11 104 Q66 79 101 88',20,[.56,1,.89,.86,.97,1,.72,.92,.24]]],
    '?':[65,['M4 35 C37 -4 98 18 29 62 L30 71',18,[.47,.96,1,.99,.81,.46]],['M28 94 L25 102',20]],
    '.':[26,['M14 92 L9 98',20]],
    '-':[68,['M7 67 Q38 54 62 56',16,flick]],
    '+':[84,['M40 25 Q34 52 43 92',18],['M6 68 Q48 53 78 53',17,flick]],
    ' ':[46]
  };
  const lines=[];
  let x=12, n=0, previous='';
  for(const char of text.toUpperCase()){
    const umlaut='ÄÖÜ'.includes(char);
    const key=umlaut ? 'AOU'['ÄÖÜ'.indexOf(char)] : char;
    if(!glyphs[key])throw Error('Missing pen drawing '+char);
    const [advance,...strokes]=glyphs[key];
    if(umlaut)strokes.push(['M32 -8 L28 1',17],['M63 -13 L58 -2',18]);
    const kern={TE:2,TI:1,AT:1,UT:3,IT:4,LA:-6,LR:3,RT:1,LT:-7,VA:-9,WA:-9,ET:4,EI:4,LL:4,AU:4,ST:5,ER:-2,HT:4,CH:6,FT:12,SI:4,SE:2,NT:5,EN:5,TY:5,AN:5,AR:2,NO:4,OT:1,TH:-10,HE:-3,CA:-7,FF:10,FI:17,IC:6,TR:3,TA:-11,TT:8,AV:-13,ON:7,RA:10,RR:10,RE:10,UN:6,RO:10,ND:8,DI:5,IN:6,NE:4,TO:0,PR:5,KT:7,HA:4,RI:9,MI:8,MM:4,AI:6,NU:5};
    x+=kern[previous+key]||0;
    const dx=Math.cos(n*16.5+text.length*.31)*2.5;
    const skew=.045*Math.cos(n*3.47+key.charCodeAt(0));
    const dy=(n===0?2:Math.sin(n*5.2)*3.3);
    const sy=1+Math.sin(n*1.67+text.length)*.032;
    for(const [d,weight,pressure=chisel] of strokes){
      let step=0;
      const path=d.replace(/(-?[0-9]+) (-?[0-9]+)/g,(_,a,b)=>{
        const snap=number=>Math.round(number*10)/10;
        return snap(x+dx+Number(a)+(65-b)*skew)+' '+snap(dy+b*sy+Math.sin(++step*1.8+n)*1.3);
      });
      lines.push([path,weight,pressure,10]);
    }
    x+=advance+.9;previous=key;n++;
  }
  return {box:[-5,-25,Math.round(x+39),158],lines};
}

// Build a contour around each gesture. A chisel nib leaves a wider stroke on the
// downstroke and splits into individual fibres as the pressure drops.
function drawLettering(drawing,key){
 let seed=8665063;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const f=n=>Math.round(n*10)/10;
 const xy=(x,y)=>f(x)+' '+f(y);
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 const outlines=drawing.lines.map(([d,w,pressure,pause])=>{
  path.setAttribute('d',d);
  const length=path.getTotalLength(), n=Math.max(9,Math.ceil(length/1.53));
  const track=[],left=[],right=[],scuffs=[];
  const point=distance=>path.getPointAtLength(Math.min(length,Math.max(0,distance)));
  const phase=rand()*6.28;
  for(let i=0;i<=n;i++){
    const t=i/n,s=t*length,q=t*(pressure.length-1),k=Math.min(Math.floor(q),pressure.length-2);
    const strength=pressure[k]+(pressure[k+1]-pressure[k])*(q-k);
    // A broad flat brush. Pressure governs the belly of the mark,
    // a few separate tufts remain visible where the painter lifts off.
    const short=length<23;
    const gain=short?1.13:1.145;
    const radius=w*.5*gain*(strength*.84+.16)*(1+.024*Math.sin(.124*s+phase)+.013*Math.sin(.33*s+phase));
    const a=point(s-3.1),b=point(s+3.1),p=point(s);
    const theta=Math.atan2(b.y-a.y,b.x-a.x);
    const dx=Math.cos(theta),dy=Math.sin(theta);
    const nib=short?.89:.897+.175*Math.cos(2*(theta-1.35));
    const j=.33*Math.sin(s*.295+phase)+.11*Math.sin(s*.57);
    const x=p.x-j*dy,y=p.y+j*dx;
    const edge=factor=>({x:x-radius*nib*factor*dy,y:y+radius*nib*factor*dx});
    const spread=.028+.10*(1-strength);
    left.push(edge(1+spread*(rand()-.49)));right.push(edge(-1+spread*(rand()-.49)));
    track.push({x,y,theta,radius:radius*nib,edge});
  }
  function cap(q,dir){
    const ang=q.theta+Math.PI*.5*dir, start=dir<0;
    const tip=start? .54:.42, shear=(rand()-.55)*.49;
    const shag=length<22?.04:(start?.116:.37);
    return Array.from({length:13},(_,i)=>{
      const u=(i+1)/14, z=1-2*u;
      const x=z*q.radius;
      const tuft=(rand()-.5)*shag+(i===5&&!start?shag*.42:0);
      const y=-q.radius*((tip+shear*z)*Math.pow(1-z*z,start?.52:.32)+tuft);
      return {x:q.x+Math.cos(ang)*x-Math.sin(ang)*y,y:q.y+Math.sin(ang)*x+Math.cos(ang)*y};
    });
  }
  function line(points){return 'M'+points.map(p=>xy(p.x,p.y)).join(' ')}
  const out=line([...left,...cap(track.at(-1),1),...right.reverse(),...cap(track[0],-1)])+'Z';
  // Lay a few long fine hairs along a dry edge. Keep most of each
  // silhouette solid so the hand still reads at navigation sizes.
  const dry=pressure.at(-1)<.47;
  for(let j=0;j<Math.floor(length*.007)+(dry?3:0);j++){
   const sign=rand()>.5?1:-1;
   const start=Math.floor((dry?.6+.26*rand():.75*rand())*n);
   const span=Math.min(n-start,4+Math.floor(rand()*20));
   const dist=1.026+rand()*(dry?.17:.048);
   const p=[track[start].edge(sign*.81)];
   for(let i=1;i<=span;i+=2)p.push(track[start+i].edge(sign*(dist+.027*rand())));
   for(let i=span;i>=1;i-=2)p.push(track[start+i].edge(sign*(dist-.09*rand()-.05)));
   scuffs.push(line(p)+'Z');
  }
  return {d,length,w,outline:out,scuffs:scuffs.join(''),pause:pause??12+Math.floor(rand()*11)};
 });
 const total=outlines.reduce((s,o)=>s+o.length,0);
 let ms=0;
 const ink=outlines.map(({d,w,length,outline,scuffs,pause},i)=>{
   const dur=Math.round(1150*length/total)+11;
   const id=key+'-'+i;
   const shape='<path d="'+outline+'"/><path opacity=".93" d="'+scuffs+'"/>';
   const result='<mask maskUnits="userSpaceOnUse" x="-30" y="-90" width="'+Math.max(1000,drawing.box[2]+60)+'" height="285" id="ink-'+id+'"><path class="write" d="'+d+'" pathLength="1" stroke="white" fill="none" stroke-width="'+Math.ceil(w*1.88)+'" stroke-linecap="round" stroke-linejoin="round" style="--delay:'+ms+'ms;--duration:'+dur+'ms"/></mask><g class="stroke" mask="url(#ink-'+id+')">'+shape+'</g>';
   ms+=dur+pause;return result;
 });
 return '<svg class="hand" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" fill="currentColor" viewBox="'+drawing.box.join(' ')+'">'+ink.join('')+'</svg>';
}

  const root=document.documentElement;
  const type=root.dataset.page;
  const pen=document.querySelector('#mix-script');
  const faces=document.querySelector('#mix-faces');
  const shader="precision highp float;\nvarying vec2 uv;\nuniform vec2 size, cursor, viewport;\nuniform float time,focusX;\nuniform vec4 paper;\nuniform sampler2D pane;\nfloat bell(float x,float w){float v=x/w;return exp(-v*v);}\n// Move two pieces of the same, extended glass upwards. Nothing reverses\n// at the join. The second sample becomes the first without a jump.\nvec3 slide(vec2 p,float t){\n  float lead=.0421875*t;\n  vec3 c=texture2D(pane,vec2(p.x,(p.y+.177+lead)/1.6)).rgb;\n  if(t>6.86){\n    // The return travels slightly faster and meets its first sample\n    // exactly one film frame before the splice.\n    float incoming=(t-9.92)*.05;\n    vec3 second=texture2D(pane,vec2(p.x,(p.y+.177+incoming)/1.6)).rgb;\n    float weight=clamp((t-6.86)/(9.92-6.86),.0,1.);\n    c=mix(c,second,weight);\n  }\n  return c;\n}\nvoid main(){\n  float t=time;\n  float ar=viewport.x/viewport.y;\n  vec2 span=min(vec2(1.),vec2(ar/1.6,1.6/ar));\n  vec2 p=(vec2(uv.x,1.-uv.y)-.5)*span+.5;\n  // Match object-position when the tall screen crops a landscape plate.\n  p.x+=(focusX-.5)*(1.-span.x);\n  vec3 c=slide(p,t);\n  // Roll off bright reflections specifically under the lettering. The\n  // graphite troughs stay untouched as the reflection crosses the ink.\n  if(paper.z>0.){\n    vec2 gap=max(abs(uv-paper.xy)-paper.zw,vec2(0.))*viewport;\n    float ink=1.-smoothstep(.0,clamp(viewport.y*.16,72.,164.),length(gap));\n    float l=dot(c,vec3(.2126,.7152,.0722));\n    float excess=max(l-.164,0.);\n    float soft=min(l,.164)+.116*excess/(.116+excess);\n    c*=mix(1.,soft/max(l,.001),ink);\n  }\n  gl_FragColor=vec4(clamp(c,.0,1.),1.);\n}\n";
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  const stageSelector=document.querySelector('#mix-stage').dataset.stage;
  const titleOf=h=>Array.from(h.childNodes).filter(el=>!el.classList?.contains('m-lettered')).map(el=>el.textContent).join('').replace(/\s+/g,' ').trim();
  let active=null,glass=null;
  function paint(){
    if(type!=='traffic')return;
    const mark=active?.querySelector('h1 .m-stroke');
    if(!mark)return;
    mark.classList.remove('in-motion');
    if(quiet.matches||navigator.connection?.saveData)return;
    void mark.offsetWidth;
    mark.classList.add('in-motion');
  }
  // Other languages keep the release's actual translated words. Only write
  // a suffix the pen can spell exactly. Everything else stays in the serif.
  function translatedArt(text){
    const parts=/^(?:(.*?)\s+)?([A-Za-zÄÖÜäöüß-]{2,19}[?.]?)$/.exec(text);
    if(!parts)return null;
    let lead=parts[1]||'',word=parts[2];
    if(root.lang==='en'&&/ (by hand\?|customer service|phone support)$/i.test(text)){
      const term=text.match(/ (by hand\?|customer service|phone support)$/i)[1];
      lead=text.slice(0,-term.length).trim();word=term;
    }
    try{
      const data=lettered(word);
      const buf=document.createElement('template');
      buf.innerHTML=drawLettering(data,'native');
      return {lead,word,image:buf.content,advance:data.box[2]};
    }catch{return null}
  }
  function drawing(art){
    const mark=document.createElement('span');
    mark.setAttribute('aria-hidden','true');
    mark.setAttribute('data-i18n-ignore','');
    mark.className='m-stroke';
    mark.style.setProperty('--extent', Math.round(Number(art.advance)/1.07)/100+'em');
    mark.append(art.image||pen.content.cloneNode(true));
    return mark;
  }

  // Leave native headings to the product and translation code. Only these
  // two titles have a brush ending. The German home title is already inline.
  function lettering(section){
    if(type!=='traffic'&&type!=='home')return;
    const h=section.querySelector('h1');
    if(!h||h.dataset.inkLocale===root.lang&&h.querySelector('.m-lettered'))return;
    h.querySelector('.m-lettered')?.remove();
    h.classList.remove('m-drawn');
    h.dataset.inkLocale=root.lang;
    const home=type==='home',de=root.lang.split('-')[0]==='de';
    if(home&&de)return;
    const source=home?h.querySelector('.mix-translated').textContent.trim():titleOf(h);
    const art=home?translatedArt(source):pen.dataset;
    if(!art||!source.endsWith(art.word))return;
    const wrapper=document.createElement('span');
    wrapper.className=home?'m-lettered m-native':'m-lettered';
    wrapper.setAttribute('aria-hidden','true');
    wrapper.setAttribute('data-i18n-ignore','');
    const plain=document.createElement('span');
    plain.className='m-line';
    plain.dataset.say=art.lead||source.slice(0,-art.word.length).trim();
    wrapper.append(plain,drawing(art));
    h.append(wrapper);
    h.classList.add('m-drawn');
    paint();
  }

  // The text node remains intact for translation, search and screen readers.
  // Generated copy is aria-hidden and only present when the exact word fits.
  let marked=null;
  function accent(){
    if(!pen||pen.dataset.position==='title')return;
    const {target,word,position}=pen.dataset;
    if(marked){
      if(marked.isConnected&&marked.textContent.includes(word)&&marked.querySelector('.m-phrase')&&root.matches(':lang(de)'))return;
      marked.querySelector('.m-phrase')?.remove();
      marked.classList.remove('m-accent');
      marked=null;
    }
    if(!root.matches(':lang(de)'))return;
    const h=[...document.querySelectorAll(target)].find(el=>el.textContent.includes(word));
    if(!h)return;
    const text=h.textContent.trim(),start=text.indexOf(word);
    const phrase=document.createElement('span');
    phrase.className='m-phrase';
    phrase.setAttribute('aria-hidden','true');
    phrase.setAttribute('data-i18n-ignore','');
    phrase.dataset.before=text.slice(0,start);
    phrase.dataset.after=text.slice(start+word.length);
    phrase.dataset.position=position;
    phrase.append(drawing(pen.dataset));
    h.append(phrase);
    h.classList.add('m-accent');
    marked=h;
  }

  // A direct link can open delivery or scheduling in place of the invoice.
  // Keep the explanation tied to the example in the browser.
  const examples={
    lieferung:{
      de:['Was passiert ohne Bestätigung?', 'Fehlt die Rückmeldung aus dem Lager, fragt die Workforce beim Team nach. Erst wenn das Lager den Donnerstag bestätigt, nennt sie ihn am Telefon als Liefertermin.'],
      en:['What if the warehouse hasn’t confirmed?', 'The Workforce checks with the team first. It only promises Thursday delivery over the phone once the warehouse confirms the date.']
    },
    termin:{
      de:['Wann erscheint der Termin im Kalender?', 'Herr Müller hat für Donnerstag um 14:30 Uhr zugesagt. Die Workforce trägt den Termin ein, sobald Sie ihn freigeben.'],
      en:['When does the meeting appear on the calendar?', 'Mr Müller agreed to Thursday at 2:30 pm. The Workforce adds the appointment to the calendar as soon as you approve it.']
    }
  };
  function explain(){
    if(type!=='workflows')return;
    const example=new URLSearchParams(location.search).get('beispiel');
    const copy=examples[example]?.[root.lang.split('-')[0]];
    const section=document.querySelector('main > .praxis');
    if(!copy||!section)return;
    const heading=section.querySelector('h2'),description=section.querySelector('p');
    if(heading&&description){
      if(heading.textContent!==copy[0])heading.textContent=copy[0];
      if(description.textContent!==copy[1])description.textContent=copy[1];
    }
  }
  function onPage(){
    explain();
    accent();
    if(type==='home'){
      const stage=document.querySelector('.prism');
      if(stage){active=stage;lettering(stage)}
      return;
    }
    const section=document.querySelector(stageSelector);
    if(!section)return;
    if(active!==section){
      active=section;
      section.classList.add('m-stage');
      const plate=document.createElement('span');
      plate.className='m-optics';plate.setAttribute('aria-hidden','true');
      const canvas=document.createElement('canvas');
      canvas.className='m-lens';
      plate.append(canvas);
      section.append(plate);
      if(!quiet.matches&&!navigator.connection?.saveData)try{glass=makeGlass(canvas,shader)}catch{/* Ribbed still is the fallback. */}
    }
    lettering(section);
  }
  function portraits(node){
    if(!node.querySelectorAll)return;
    const links=node.matches?.('a,button')?[node]:node.querySelectorAll('a,button');
    for(const a of links){
      if(a.querySelector('.team-faces')||!a.textContent.trim().match(/^(Demo buchen|Book (?:a )?[Dd]emo)(\s*↗)?$/i))continue;
      if(a.closest('.aif-language-dialog'))continue;
      const mount=a.matches('.wf-onward')?a.querySelector('strong'):a;
      mount?.prepend(faces.content.cloneNode(true));
    }
  }
  function contents(){
    const main=document.querySelector('main');
    const sections=[...main.querySelectorAll('h2[id]')];
    if(sections.length<3)return;
    const guide=document.createElement('details');
    guide.className='reading-guide';
    guide.innerHTML='<summary id="reading-label">Auf dieser Seite</summary><nav aria-labelledby="reading-label" data-i18n-ignore></nav>';
    const list=guide.querySelector('nav');
    const wide=matchMedia('(min-width:1060px)');
    const labels=sections.map(h=>{
      const a=document.createElement('a');
      a.href='#'+h.id;
      a.addEventListener('click',e=>{
        if(wide.matches||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        guide.open=false;
      });
      list.append(a);
      return a;
    });
    const copy=()=>labels.forEach((a,i)=>a.textContent=sections[i].textContent);
    copy();
    window.addEventListener('aiforeu:language-ready',copy);
    main.querySelector('.mix-legal').after(guide);
    const layout=()=>{guide.open=wide.matches};
    wide.addEventListener('change',layout);layout();
    let current, frame;
    function select(){
      frame=0;
      if(!guide.open)return;
      const i=sections.findLastIndex(h=>h.getBoundingClientRect().top<=Math.min(190,innerHeight*.28));
      const next=labels[Math.max(i,0)];
      if(current===next)return;
      current?.removeAttribute('aria-current');
      current=next;
      current.setAttribute('aria-current','location');
      if(wide.matches){
        const edge=current.getBoundingClientRect(),box=guide.getBoundingClientRect();
        if(edge.bottom>box.bottom)guide.scrollTop+=edge.bottom-box.bottom;
        if(edge.top<box.top)guide.scrollTop+=edge.top-box.top;
      }
    }
    const sync=()=>{if(!frame)frame=requestAnimationFrame(select)};
    window.addEventListener('scroll',sync,{passive:true});
    window.addEventListener('resize',sync);
    guide.addEventListener('toggle',sync);
    select();
  }
  function init(){
    onPage();portraits(document);
    if(type==='privacy'||type==='voice-privacy')contents();
    const outlet=document.getElementById('root');
    if(outlet){
      let queued=false;
      new MutationObserver(changes=>{
        for(const change of changes){
          for(const node of change.addedNodes)if(node.nodeType===1)portraits(node);
        }
        if(!queued&&(!active?.isConnected||(pen&&!marked?.isConnected&&changes.some(c=>c.addedNodes.length)))){
          queued=true;
          requestAnimationFrame(()=>{queued=false;onPage()});
        }
      }).observe(outlet,{subtree:true,childList:true,characterData:true});
    }
  }
  window.addEventListener('aiforeu:language-ready',()=>{onPage();portraits(document)});
  document.addEventListener('mix:replay',()=>{if(active){paint();if(type!=='home')glass?.reset()}});
  init();
})();
