/* One audible example per origin. Muted product loops are independent.
   Messages carry only the time of the request, never a URL, text or recording. */
(() => {
  'use strict';
  let bus,latest=0,owner=null;
  function pauseOthers(keep) {
    for(const media of document.querySelectorAll('audio,video')) {
      if(media!==keep && !media.muted && !media.paused) media.pause();
    }
    if(owner!==keep)stopProbe();
    owner=keep;
  }
  function connect() {
    if(bus || !window.BroadcastChannel) return;
    try {
      bus=new BroadcastChannel('aiforeu-playback');
      bus.onmessage=({data})=>{
        if(typeof data==='number' && data>=latest) {
          latest=data;
          pauseOthers(null);
        }
      };
    } catch { /* Local exclusivity also works in storage-restricted windows. */ }
  }
  function focus({target:media}) {
    if(!(media instanceof HTMLMediaElement) || media.paused || media.muted || media===owner) return;
    if(document.hidden){media.pause();return}
    pauseOthers(media);
    latest=Math.max(latest+.001,performance.timeOrigin+performance.now());
    bus?.postMessage(latest);
  }
  function clear({target}) {
    if(target===owner&&(target.paused||target.muted)){stopProbe();owner=null;}
  }
  connect();
  // play() changes paused immediately, but the browser can deliver 'play'
  // later. Claim the sound in the gesture itself, after the player handlers.
  function afterControl(){
    for(const media of document.querySelectorAll('audio,video')) {
      if(media!==owner && !media.muted && !media.paused) {
        focus({target:media});
        break;
      }
    }
  }
  window.addEventListener('click',afterControl);
  window.addEventListener('keydown',e=>{
    if(e.key===' ' || e.key==='Enter' || e.key.toLowerCase()==='m') afterControl();
  });
  for(const name of ['play','playing','volumechange']) document.addEventListener(name,focus,true);
  for(const name of ['pause','volumechange','ended','emptied']) document.addEventListener(name,clear,true);
  // An audio device may disappear between taps or even after 'playing'.
  // Give an unbuffered file a longer grace period, renewed on download
  // progress. Only these calls have a matching readable fallback.
  let probe;
  function stopProbe(){clearTimeout(probe)}
  function watchCall({target:media}){
    if(!(media instanceof HTMLAudioElement)||media!==owner||media.paused||media.ended)return;
    const src=media.src, at=media.currentTime, buffered=media.readyState>=3&&!media.seeking;
    if(!src.includes('/voice/assets/audio/demo-'))return;
    stopProbe();
    probe=setTimeout(()=>{
      if(media!==owner || !media.isConnected || document.hidden || media.src!==src ||
         media.ended || media.paused || media.error || media.playbackRate<=0)return;
      if(Math.abs(media.currentTime-at)>.025 || buffered!==(media.readyState>=3&&!media.seeking)){
        watchCall({target:media});
        return;
      }
      media.pause();
      media.dispatchEvent(new Event('aiforeu:audio-stopped'));
    },buffered?3000:8000);
  }
  for(const name of ['play','playing','waiting','seeking','seeked','progress'])
    document.addEventListener(name,watchCall,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseOthers(null)});
  window.addEventListener('pagehide',()=>{pauseOthers(null);bus?.close();bus=null});
  window.addEventListener('pageshow',connect);
  let language=document.documentElement.lang;
  window.addEventListener('aiforeu:language-ready',()=>{
    const active=document.documentElement.lang;
    if(active!==language)pauseOthers(null);
    language=active;
  });
})();
