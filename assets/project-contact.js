(() => {
  'use strict';
  const form=document.querySelector('[data-project-form]');
  if(!form)return;
  const topic=form.querySelector('#project-topic');
  const task=form.querySelector('#project-task');
  const draft=form.querySelector('[data-project-draft]');
  const mail=form.querySelector('[data-project-mail]');
  const copy=form.querySelector('[data-project-copy]');
  const text=form.querySelector('[data-project-text]');
  const status=form.querySelector('[data-project-status]');
  if(!topic||!task||!draft||!mail||!copy||!text||!status)return;
  const t=value=>window.AiforeuLanguage?.t(value,'de')||value;
  const params=new URLSearchParams(location.search);
  const integration=params.get('integration')?.trim().replace(/[\r\n]/g,' ').slice(0,80);
  const offer=params.get('angebot')==='kreuzung';
  const topicName=params.get('thema');
  const name=/^voice(?: besprechen)?$/i.test(topicName) ? 'Telefonie' : topicName;
  const requested=offer||['VerkehrsOS','VerkehrsAI'].includes(name)?'AIFOREU Traffic':name;
  if(requested){
    const option=[...topic.options].find(o=>o.value.toLowerCase().startsWith(requested.toLowerCase()));
    if(option)topic.value=option.value;
  }

  // Only generated suggestions follow the selected subject or language.
  // Never replace, transmit or persist what the visitor has typed.
  let suggested='',edited=task.value.length>0;
  function suggest(){
    if(edited||task.value!==suggested)return;
    const value=topic.value;
    if(offer&&value==='AIFOREU Traffic besprechen'){
      suggested=t('Ich möchte die Pläne einer Kreuzung kostenlos auswerten lassen. Es geht um diesen Knotenpunkt:')+' ';
    }else if(integration&&value==='AIFOREU Workforce besprechen'){
      suggested=t('Ich möchte {0} mit AIFOREU Workforce verbinden. Unser gewünschter Ablauf:').replace('{0}',()=>integration)+' ';
    }else suggested='';
    task.value=suggested;
  }
  function invalidate(){
    draft.hidden=true;
    status.textContent='';
    text.value='';
    mail.href='mailto:contact@aiforgov.eu';
    task.setCustomValidity('');
  }
  function refresh(){invalidate();suggest()}
  if(window.AiforeuLanguage?.ready)suggest();
  window.addEventListener('aiforeu:language-ready',refresh);
  topic.addEventListener('change',refresh);
  task.addEventListener('input',()=>{edited=true;invalidate()});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    task.setCustomValidity(task.value.trim().length<10?t('Bitte beschreiben Sie die Aufgabe mit mindestens zehn Zeichen.'):'');
    if(!form.reportValidity())return;
    text.value=[t('Hallo AIFOREU-Team,'),task.value.trim(),t('Ich möchte mit Ihnen über die passende Umsetzung sprechen.'),t('Viele Grüße')].join('\n\n');
    mail.href='mailto:contact@aiforgov.eu?subject='+encodeURIComponent(t(topic.value))+'&body='+encodeURIComponent(text.value);
    draft.hidden=false;
    status.textContent='Es wurde noch nichts versendet.';
    mail.focus();
  });
  copy.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(t(topic.value)+'\n\n'+text.value);
      status.textContent='Anfragetext kopiert.';
    }catch{
      text.focus();text.select();
      status.textContent='Bitte den markierten Text kopieren.';
    }
  });
})();
