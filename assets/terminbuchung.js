(() => {
  'use strict';
  const section=document.querySelector('[data-terminbuchung]');
  if (!section) return;
  const open=section.querySelector('[data-terminwahl]');
  const alternate=section.querySelector('[data-buchungslink]');
  const actions=section.querySelector('[data-buchungsaktionen]');
  const retry=section.querySelector('[data-buchung-neuladen]');
  const close=section.querySelector('[data-buchung-schliessen]');
  const stage=section.querySelector('.contact-booking-stage');
  const status=section.querySelector('.contact-booking-loading');
  let frame=section.querySelector('iframe');
  const prototype=frame.cloneNode(false);
  let timer;

  function setLanguage(){
    const language=document.documentElement.lang||'de';
    const url=new URL(open.href);
    url.searchParams.set('lang',language);
    url.searchParams.set('hl',language);
    open.href=url.href;
    alternate.href=url.href;
    return url;
  }

  function replaceFrame(next){
    const previous=frame;
    frame=next;
    previous.replaceWith(next);
  }

  function dismiss(){
    clearTimeout(timer);
    replaceFrame(prototype.cloneNode(false));
    actions.hidden=stage.hidden=status.hidden=true;
    open.hidden=false;
    open.focus({preventScroll:true});
    section.scrollIntoView({block:'nearest',behavior:'instant'});
  }

  function loadFrame(url,focus){
    clearTimeout(timer);
    const current=prototype.cloneNode(false);
    current.setAttribute('aria-busy','true');
    current.addEventListener('load',()=>{
      if(current!==frame)return;
      clearTimeout(timer);
      current.removeAttribute('aria-busy');
      status.hidden=true;
    },{once:true});
    function unavailable(){
      if(current!==frame)return;
      clearTimeout(timer);
      const lostFocus=document.activeElement===current;
      replaceFrame(prototype.cloneNode(false));
      stage.hidden=status.hidden=true;
      if(lostFocus)retry.focus();
    }
    current.addEventListener('error',unavailable,{once:true});
    timer=setTimeout(unavailable,20000);
    current.src=url.href;
    current.hidden=stage.hidden=status.hidden=false;
    actions.hidden=false;
    open.hidden=true;
    replaceFrame(current);
    if(focus){
      section.scrollIntoView({block:'start',behavior:'instant'});
      current.focus({preventScroll:true});
    }
  }

  open.addEventListener('click',event=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    loadFrame(setLanguage(),true);
  });
  retry.addEventListener('click',()=>loadFrame(setLanguage(),true));
  close.addEventListener('click',dismiss);
  window.addEventListener('aiforeu:language-ready',()=>{
    const url=setLanguage();
    if(!frame.hidden&&frame.src!==url.href)loadFrame(url,false);
  });
  setLanguage();
})();
