// Speed test. Paste into the browser console of an open board as (<this file>)(). The tab must be in front.
async(el)=>{
const doc=(el&&el.ownerDocument)||document,win=doc.defaultView,pg=doc.querySelector('[data-page]'),st=()=>doc.querySelector('[data-stage]');
let dead=0;const raf=()=>new Promise(r=>{const t=win.setTimeout(()=>{dead=9;r(win.performance.now())},700);win.requestAnimationFrame(x=>{win.clearTimeout(t);r(x)})}),wait=t=>new Promise(r=>win.setTimeout(r,t));
const btn=(re)=>[...doc.querySelectorAll('button')].find(b=>re.test(b.textContent.trim()));
const pct=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?+s[Math.min(s.length-1,Math.floor(s.length*p))].toFixed(1):0};
let long=[];const po=new win.PerformanceObserver(l=>l.getEntries().forEach(e=>long.push(e.duration)));try{po.observe({entryTypes:['longtask']})}catch(e){}
const ev=(t,x,y,o={})=>new win.PointerEvent(t,{bubbles:true,cancelable:true,composed:true,pointerId:1,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y,buttons:t==='pointerup'?0:1,button:0,...o});
const run=async(n,step)=>{const d=[],js=[];long=[];let l=await raf();for(let k=0;k<n&&dead<4;k++){const a=win.performance.now();step(k);js.push(win.performance.now()-a);const t=await raf();d.push(t-l);l=t}return {fps:Math.round(1000*d.length/d.reduce((a,b)=>a+b,0)),mid:pct(d,.5),p95:pct(d,.95),worst:pct(d,1),handler:pct(js,.5),slow:d.filter(x=>x>25).length+'/'+n,long:long.length}};
if(doc.hidden)return 'hidden';const out={dom:doc.querySelectorAll('*').length,w:win.innerWidth,h:win.innerHeight,dpr:win.devicePixelRatio,things:st().querySelectorAll('button[aria-pressed]').length};
const R=()=>st().getBoundingClientRect();const tell=btn(/^Whole wall$/);
if(!tell){const c=btn(/^Come closer$/);c&&c.click();await wait(1300)}
out.idle=await run(60,()=>{});
{const r=R(),x=r.left+r.width/2,y=r.top+6;st().dispatchEvent(ev('pointerdown',x,y));out.pan=await run(120,k=>pg.dispatchEvent(ev('pointermove',x-60-Math.sin(k/19)*r.width*.45,y)));pg.dispatchEvent(ev('pointerup',x,y));await wait(400)}
{const r=R();const b=[...st().querySelectorAll('button[aria-pressed]')].filter(q=>{const z=q.getBoundingClientRect();return /leaning|shelf\.$/i.test(q.ariaLabel||q.getAttribute('aria-label')||'')&&z.width>10&&z.left>r.left+300&&z.right<r.right-500&&z.top>r.top+60&&z.bottom<r.bottom-60})[0];if(b){const z=b.getBoundingClientRect(),x=z.left+z.width/2,y=z.top+z.height/2;out.book=b.getAttribute('aria-label');b.dispatchEvent(ev('pointerdown',x,y));out.drag=await run(120,k=>pg.dispatchEvent(ev('pointermove',x+10+k*2.4,y+Math.sin(k/12)*90)));pg.dispatchEvent(ev('pointercancel',x,y));await wait(300)}}
{const w=btn(/^Whole wall$/);if(w){w.click();out.zoomOut=await run(60,()=>{});btn(/^Come closer$/).click();out.zoomIn=await run(60,()=>{})}}
{const r=R();out.wheel=await run(60,k=>st().dispatchEvent(new win.WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:k<30?60:-60,clientX:r.left+300,clientY:r.top+200})))}
po.disconnect();out.valid=dead<4&&!doc.hidden;out.mb=win.performance.memory?Math.round(win.performance.memory.usedJSHeapSize/1048576):0;return out}
