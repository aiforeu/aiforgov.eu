/* The tip is projected from the same camera as the real 3D performance.
   Rays are drawn at display resolution behind its transparent silhouette. */
(() => {
  'use strict';
  const field=document.querySelector('.vc-light');
  if(!field) return;
  const canvas=field.querySelector('canvas'), ctx=canvas.getContext('2d');
  const film=field.querySelector('video'), still=field.querySelector('img');
  const audio=document.querySelector('.demo-audio'), sample=document.querySelector('.vc-sample');
  const quiet=matchMedia('(prefers-reduced-motion: reduce)'), link=navigator.connection;
  if(!ctx || !audio || !sample || !('IntersectionObserver' in window)){
    field.dataset.state='still';return;
  }
  const tracked=[[8240,5031],[8246,5027],[8252,5023],[8257,5019],[8263,5016],[8269,5012],[8275,5009],[8280,5000],[8283,4985],[8285,4964],[8285,4938],[8284,4906],[8282,4869],[8279,4828],[8274,4783],[8268,4735],[8262,4683],[8254,4628],[8245,4571],[8235,4511],[8223,4449],[8210,4385],[8196,4319],[8180,4252],[8162,4183],[8143,4113],[8122,4042],[8099,3971],[8075,3900],[8049,3829],[8023,3761],[7997,3694],[7972,3632],[7948,3573],[7926,3520],[7907,3473],[7892,3433],[7880,3399],[7873,3374],[7870,3355],[7870,3344],[7874,3340],[7881,3343],[7890,3353],[7902,3369],[7914,3389],[7924,3408],[7933,3426],[7941,3443],[7946,3458],[7949,3471],[7950,3482],[7948,3491],[7945,3498],[7939,3503],[7932,3506],[7922,3507],[7910,3506],[7897,3504],[7882,3499],[7865,3493],[7847,3486],[7827,3478],[7806,3468],[7785,3458],[7762,3447],[7740,3435],[7717,3424],[7694,3413],[7672,3402],[7650,3391],[7629,3380],[7608,3370],[7588,3361],[7569,3352],[7551,3343],[7534,3335],[7518,3328],[7503,3321],[7489,3314],[7477,3308],[7465,3303],[7455,3298],[7446,3293],[7438,3289],[7432,3285],[7427,3282],[7423,3279],[7421,3276],[7420,3275],[7421,3273],[7423,3272],[7426,3272],[7431,3272],[7438,3273],[7446,3275],[7455,3277],[7466,3279],[7477,3282],[7491,3286],[7505,3290],[7520,3295],[7537,3300],[7555,3306],[7573,3312],[7592,3319],[7612,3327],[7633,3335],[7654,3344],[7676,3353],[7698,3363],[7720,3373],[7742,3384],[7764,3395],[7787,3407],[7809,3420],[7830,3433],[7852,3446],[7872,3460],[7893,3474],[7912,3489],[7931,3503],[7949,3517],[7966,3531],[7982,3545],[7997,3557],[8011,3569],[8024,3579],[8035,3588],[8045,3595],[8054,3600],[8062,3604],[8068,3605],[8073,3605],[8076,3602],[8078,3598],[8079,3592],[8078,3585],[8076,3576],[8073,3567],[8068,3557],[8062,3546],[8055,3534],[8047,3523],[8037,3511],[8027,3500],[8015,3488],[8002,3477],[7989,3466],[7974,3455],[7959,3444],[7943,3434],[7926,3424],[7909,3414],[7892,3405],[7874,3396],[7856,3387],[7837,3379],[7819,3371],[7800,3363],[7782,3356],[7763,3350],[7745,3343],[7728,3338],[7710,3333],[7693,3328],[7677,3324],[7661,3321],[7646,3318],[7631,3316],[7618,3314],[7605,3313],[7592,3312],[7581,3312],[7571,3312],[7561,3313],[7553,3314],[7545,3316],[7538,3318],[7533,3323],[7531,3332],[7530,3345],[7533,3363],[7537,3384],[7544,3409],[7552,3438],[7563,3470],[7575,3505],[7589,3543],[7604,3583],[7621,3627],[7639,3673],[7658,3721],[7679,3771],[7700,3822],[7722,3876],[7744,3931],[7767,3987],[7790,4044],[7814,4101],[7837,4159],[7861,4217],[7885,4276],[7908,4334],[7931,4391],[7954,4448],[7976,4503],[7998,4558],[8019,4610],[8039,4661],[8059,4710],[8078,4756],[8096,4800],[8113,4841],[8129,4879],[8144,4913],[8159,4944],[8172,4971],[8184,4993],[8195,5012],[8205,5026],[8214,5035],[8222,5039],[8228,5039],[8234,5035],[8240,5031]];
  const voices=field.dataset.contours.split(';').map(samples=>samples.split(',').map(Number));
  const mask=document.createElement('canvas'), sprite=document.createElement('canvas');
  const size=384;
  mask.width=2*size;mask.height=sprite.width=sprite.height=size;
  const packed=mask.getContext('2d',{willReadFrequently:true}), cut=sprite.getContext('2d');
  let prior=-1;
  function figure(frame) {
    if(frame===prior)return;
    // A single H.264 stream holds both plates so the matte cannot drift.
    packed.drawImage(film,0,0,size*2,size);
    const image=packed.getImageData(0,0,size,size);
    const rgba=image.data, a=packed.getImageData(size,0,size,size).data;
    for(let i=0;i<rgba.length;i+=4)rgba[i+3]=a[i]<5?0:a[i]>250?255:a[i];
    cut.putImageData(image,0,0);
    prior=frame;
  }
  let seed=1051847;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const rays=Array.from({length:1100},(_,i)=>{
    const angle=(random()-.5)*Math.PI*1.061;
    return {dx:Math.sin(angle),dy:Math.cos(angle),t:random()*Math.PI*2,
      reach:.54+random()*.46,r:.43+random()**3*1.73,ink:.13+random()*.42,speed:1+Math.floor(random()*4)};
  });
  let w=0,h=0,n=0,ratio=1,visible=false,raf=0,failed=false,playing=false,attempt=0;
  let strength=0,elapsed=0;
  const resting=()=>quiet.matches||link?.saveData||failed;
  function layout(){
    const rect=field.getBoundingClientRect();
    w=rect.width;h=rect.height;
    if(!w||!h)return;
    ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(2950000/(w*h)));
    n=Math.min(rays.length,Math.round(235+w*.52));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    paint();
  }
  function shade(x,y,r,ink,end) {
    const gl=ctx.createRadialGradient(x,y,0,x,y,r);
    gl.addColorStop(0,ink);gl.addColorStop(1,end);
    ctx.fillStyle=gl;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function paint(time) {
    if(!w||!h||(!still.naturalWidth&&!playing))return;
    const animated=playing&&film.readyState>=2&&!resting();
    const t=animated?(time??film.currentTime):44/30;
    const f=animated?Math.round(t*30)%225:44;
    const point=tracked[f];
    const a=2*Math.PI*t/7.5;
    const side=Math.min(196,Math.max(125,h*(w<630?.50:.46)),w*.44);
    const left=w*.5-side*.772,top=h*.982-side;
    const x=left+point[0]*side/1e4,y=top+point[1]*side/1e4;
    const lift=smooth((.510-point[1]/1e4)*5.6);
    const extent=.78+.22*lift;
    const speaking=animated&&!audio.paused&&!audio.ended&&audio.duration>0;
    const peaks=voices[Number(sample.dataset.track)||0];
    const playhead=speaking?audio.currentTime/audio.duration*(peaks.length-1):0;
    const p0=Math.floor(playhead),v=playhead-p0;
    const value=speaking?((peaks[p0]||0)*(1-v)+(peaks[p0+1]||0)*v)/46:0;
    strength+=(value-strength)*(value>strength?.57:.28);
    ctx.clearRect(0,0,w,h);
    // Straight filaments, each with a separate length and a pinprick of light.
    // The sample envelope runs from the centre of the fan to its outer edge.
    const rx=Math.min(w*.51,1340),ry=y*.977;
    const soft=Math.min(1,w/710);
    ctx.lineWidth=w<=540?.52:.64;
    ctx.strokeStyle='#e3edff';ctx.fillStyle='#f6fbff';
    for(let i=0;i<n;i++) {
      const o=rays[i];
      const drift=Math.sin(o.t+a*o.speed);
      const pulse=speaking?strength*(.5+.5*Math.cos(audio.currentTime*8-11*Math.abs(o.dx))):0;
      const len=(o.reach+drift*.019+.054*pulse)*extent;
      const xx=x+rx*o.dx*len,yy=y-ry*o.dy*len;
      const contrast=(.34+.75*lift+strength*.38)*o.ink*(.32+.68*smooth((o.dy+.1)*4.15));
      ctx.globalAlpha=contrast*(.35+.08*drift+.30*pulse);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
      ctx.globalAlpha=contrast*(.75+.18*drift+.42*pulse);
      ctx.beginPath();ctx.arc(xx,yy,Math.max(.4,o.r*(.64+.4*soft+.26*pulse)),0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    ctx.save();ctx.translate(left+side*.435,top+side*.92);ctx.scale(1,.125);
    shade(0,0,.435*side,'rgba(0,0,0,.78)','rgba(0,0,0,0)');ctx.restore();
    if(animated)figure(f);
    ctx.drawImage(animated?sprite:still,left,top,side,side);
    shade(x,y,side*(.136+.065*strength),'rgba(185,218,255,.55)','rgba(143,187,255,0)');
    shade(x,y,side*.048,'rgba(255,255,255,.99)','rgba(225,237,255,0)');
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,side*.011,0,2*Math.PI);ctx.fill();
    if(!field.hasAttribute('data-ready'))field.dataset.ready='';
  }
  const watch=typeof film.requestVideoFrameCallback==='function';
  function stop(){
    if(raf) watch?film.cancelVideoFrameCallback(raf):cancelAnimationFrame(raf);
    raf=0;
  }
  function frame(now,meta) {
    if(!visible||!playing||document.hidden||resting())return;
    if(meta||now-elapsed>29){paint(meta?.mediaTime);elapsed=now}
    raf=watch?film.requestVideoFrameCallback(frame):requestAnimationFrame(frame);
  }
  function refresh(){
    const id=++attempt;
    stop();
    if(!visible||document.hidden||resting()){
      if(!film.paused)film.pause();
      if(resting()){
        playing=false;
        if(film.hasAttribute('src')){film.removeAttribute('src');film.load()}
        field.dataset.state='still';paint();
      }
      return;
    }
    if(!film.hasAttribute('src'))film.src=film.dataset.src;
    film.muted=true;
    film.play().then(()=>{
      if(id!==attempt)return;
      playing=true;field.dataset.state='running';frame(performance.now());
    },()=>{if(id===attempt){failed=true;refresh()}});
  }
  film.addEventListener('error',()=>{if(film.hasAttribute('src')){failed=true;refresh()}});
  still.addEventListener('load',layout,{once:true});
  new ResizeObserver(layout).observe(field);
  new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;refresh();
  }).observe(field);
  for(const item of [quiet,link])item?.addEventListener?.('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  layout();
})();
