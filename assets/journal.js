(() => {
 function follow(){
  const topic=document.getElementById(location.hash.slice(1));
  if(!topic?.matches('details.journal'))return;
  topic.open=true;
  requestAnimationFrame(()=>topic.scrollIntoView({block:'start',behavior:'instant'}));
 }
 for(const topic of document.querySelectorAll('details.journal')){
   topic.addEventListener('toggle',event=>{
     if(!topic.open||event.oldState==='closed'&&!location.hash&&!topic.matches(':focus-within'))return;
     if(topic.matches(':focus-within'))history.replaceState(history.state,'','#'+topic.id);
   });
 }
 window.addEventListener('hashchange',follow);
 window.addEventListener('load',follow,{once:true});
 follow();
})();
