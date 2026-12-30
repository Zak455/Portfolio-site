// tiny seekable timeline: every animation is a paused WAAPI animation
const seen=new Map();
function A(sel,kf,at,dur=.7,ease='cubic-bezier(.2,.8,.2,1)',stag=0){
  document.querySelectorAll(sel).forEach((el,i)=>{
    const first=!seen.has(el);seen.set(el,1);
    const a=el.animate(kf,{delay:(at+i*stag)*1000,duration:dur*1000,fill:first?'both':'forwards',easing:ease});a.pause();
  });
}
const rise=[{opacity:0,transform:'translateY(40px)'},{opacity:1,transform:'none'}],fade=[{opacity:0},{opacity:1}],out=[{opacity:1},{opacity:0}];
function cap(n,at,end){A('#c'+n,[{opacity:0,transform:'translateY(26px)'},{opacity:1,transform:'none'}],at,.6);if(end)A('#c'+n,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-18px)'}],end,.35,'ease-in');}
window.seek=t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t*1000});
document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))).then(()=>{seek(+(new URLSearchParams(location.search).get('t')||0));window.ok=1});
