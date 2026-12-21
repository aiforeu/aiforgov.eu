(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  for (const figure of document.querySelectorAll('[data-ive-network]')) {
    const stage = figure.querySelector('.ive-net-stage');
    const pets = [...stage.querySelectorAll('.ive-net-pet')];
    const paths = [...stage.querySelectorAll('.ive-net-wires path')];
    const models = figure.querySelector('.ive-models');

    if (models) {
      function select(agent) {
        models.dataset.agent = agent;
        pets.forEach((pet, index) => {
          const selected = pet.dataset.agent === agent;
          pet.querySelector('button').setAttribute('aria-pressed', String(selected));
          pet.classList.toggle('is-selected', selected);
          paths[index].classList.toggle('is-selected', selected);
        });
      }
      pets.forEach(pet => {
        const choose = document.createElement('button');
        choose.type = 'button';
        choose.className = 'ive-net-choose';
        choose.setAttribute('data-i18n-ignore', '');
        choose.setAttribute('aria-label', pet.querySelector('.ive-net-name').textContent.trim());
        choose.setAttribute('aria-controls', 'ive-models-result');
        choose.addEventListener('click', () => select(pet.dataset.agent));
        pet.append(choose);
      });
      select(pets[0].dataset.agent);
    }
    const actor = stage.querySelector('.conductor');
    const ns = 'http://www.w3.org/2000/svg';
    const traces = stage.querySelector('.ive-net-trace');
    const reducedMotion = () => reduced.matches || navigator.connection?.saveData;
    // The four wrist gestures in the render. All animation shares the movie clock.
    const cues = [.64,1.22,1.88,2.50];
    // Palm positions projected at the four beats, relative to the centre.
    const palms = [[-.22737,.085865],[-.151843,.147785],[.157129,.145519],[.222458,.086374]];
    const clamp = x => Math.max(0, Math.min(1, x));
    const smooth = x => { x = clamp(x); return x*x*(3-2*x); };
    const pieces = pets.map((pet,index) => {
      const group = document.createElementNS(ns,'g');
      const trail = document.createElementNS(ns,'path');
      trail.setAttribute('pathLength','1');
      trail.setAttribute('stroke','#8b81c8');
      trail.setAttribute('stroke-width','1.25');
      const spark = document.createElementNS(ns,'polygon');
      spark.setAttribute('points','0,-9 2,-2 8,0 2,2 0,9 -2,2 -8,0 -2,-2');
      spark.setAttribute('fill','#8970c2');
      group.append(trail,spark);
      group.style.display = 'none';
      traces.append(group);
      const sprite = pet.querySelector('.ive-net-symbol');
      const wire = paths[index];
      // Keep the underlying diagram in place while one light moves along each connection.
      const pulse = document.createElementNS(ns,'path');
      pulse.setAttribute('pathLength','1');
      pulse.setAttribute('stroke','#7860b0');
      pulse.setAttribute('stroke-width','2.1');
      pulse.style.display = 'none';
      traces.append(pulse);
      const n = 96, length = wire.getTotalLength();
      const route = Array.from({length:n+1},(_,j)=>wire.getPointAtLength(j*length/n));
      return {group,trail,spark,sprite,wire,pulse,route};
    });
    let gestures = [];
    function measure() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      const arm = actor.offsetWidth;
      const originY = actor.parentNode.offsetTop;
      traces.setAttribute('viewBox','0 0 '+w+' '+h);
      gestures = pieces.map(({trail,pulse,route},i) => {
        pulse.setAttribute('d',route.map(({x,y},j)=>(j?'L':'M')+x*w/100+' '+y*h/100).join(' '));
        const s = i < 2 ? -1 : 1;
        const x = actor.parentNode.offsetLeft + arm*palms[i][0];
        const y = originY + arm*palms[i][1];
        const tx = pets[i].offsetLeft, ty = pets[i].offsetTop;
        const cx = x + s*Math.min(w*.135,54), cy = y - Math.abs(x-tx)*.28;
        trail.setAttribute('d','M'+x+' '+y+' Q'+cx+' '+cy+' '+tx+' '+ty);
        return f=>[x*(1-f)**2+2*(1-f)*f*cx+tx*f*f,y*(1-f)**2+2*(1-f)*f*cy+ty*f*f];
      });
    }
    const hub = stage.querySelector('.ive-net-hub img');
    function restore() {
      for (const {group,sprite,wire,pulse} of pieces) {
        group.style.display = pulse.style.display = 'none';
        sprite.style.removeProperty('transform');
        wire.style.removeProperty('opacity');
      }
      hub.style.removeProperty('transform');
    }
    function draw(i,t) {
      const {group,trail,spark,sprite,wire,pulse} = pieces[i];
      if (!gestures[i]) return;
      const f = clamp(t/.45);
      if (f>0 && f<1) {
        group.style.display = '';
        const [x,y] = gestures[i](f);
        const tail = Math.min(f*.7,.5*(1-f));
        trail.style.strokeDasharray = tail+' 1.1';
        trail.style.strokeDashoffset = String(tail-f);
        trail.style.opacity = String(.76*Math.sin(Math.PI*f));
        spark.setAttribute('transform','translate('+x+' '+y+') scale('+Math.sin(Math.PI*f)**.52+')');
      } else group.style.display = 'none';
      const landing = clamp((t-.35)/.48);
      const bob = Math.sin(landing*2*Math.PI)*(1-landing)*.22;
      const scale = 1+.09*Math.sin(Math.PI*landing);
      const angle = -bob*(i<2?1:-1)*36;
      sprite.style.transform = landing>0 && landing<1
        ? 'translate(-50%,'+(-50-bob*100)+'%) rotate('+angle+'deg) scale('+scale+')' : '';
      const sweep = smooth((t-.435)/.78);
      wire.style.opacity = String(1-.72*smooth((t+cues[i])/.42)*(1-sweep));
      if (sweep>0 && sweep<1) {
        const tail=Math.min(sweep, .28, 1-sweep);
        pulse.style.display='';
        pulse.style.strokeDasharray=tail+' 1.1';
        pulse.style.strokeDashoffset=String(tail-sweep);
        pulse.style.opacity=String(Math.sin(Math.PI*sweep)**.52);
      } else pulse.style.display='none';
    }
    let selectedBeat=0, previous=0;
    actor.addEventListener('wizard:time', e=>{
      if (reducedMotion()) return;
      const time = e.detail;
      if (time < previous) selectedBeat=0;
      previous=time;
      for(let i=selectedBeat;i<4;i++)draw(i,time-cues[i]);
      const pulse = Math.sin(Math.PI*clamp((time-3.52)/.46));
      hub.style.transform = 'translate(-50%,-50%) scale('+(1+.125*pulse)+')';
    });
    actor.addEventListener('wizard:rest',restore);
    // Continue from the corresponding hand gesture when an agent is picked.
    // The animation never changes the selected model or the user's keyboard focus.
    const picture = actor.querySelector('img');
    pets.forEach((pet,i)=>pet.querySelector('button')?.addEventListener('click',()=>{
      restore();
      selectedBeat=i;
      previous=0;
      if (pet.dataset.pose) picture.src=pet.dataset.pose;
      actor.dispatchEvent(new CustomEvent('wizard:cue',{detail:cues[i]}));
    }));
    if(window.ResizeObserver)new ResizeObserver(measure).observe(stage);
    else window.addEventListener('resize',measure);
    measure();
  }
})();
