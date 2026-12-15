// Phone test. Run it in the browser on either board at 390 px wide: the phone shows a list and a search, never the room.
async()=>{const w=t=>new Promise(r=>setTimeout(r,t)),set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set,o={};await w(900);
const inp=()=>document.querySelector('input[type=search]'),ask=async q=>{set.call(inp(),q);inp().dispatchEvent(new Event('input',{bubbles:true}));await w(250);const s=document.querySelector('section');return s?s.innerText.split('\n').filter(Boolean).join(' | '):''},btn=t=>[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith(t));
o.room=!!document.querySelector('[data-stage]');o.wide=document.documentElement.scrollWidth>innerWidth;
for(const q of ['berserk 9','berserk 3','frieren','fulmetal 3','dracula','the','zzz'])o[q]=await ask(q);
o.lines=(await ask('jujutsu'),[...document.querySelectorAll('[role=listitem]')].length+' volumes');btn('Clear').click();await w(250);o.cleared=inp().value==='';
btn('Missing').click();await w(250);o.missing=document.querySelector('[data-page]').innerText.split('\n').filter(x=>/up to|^Missing\./.test(x)).length;btn('Everything').click();await w(250);btn('Vinland Saga').click();await w(250);o.opened=document.querySelectorAll('[role=listitem]').length;btn('Vinland Saga').click();await w(250);o.closed=document.querySelectorAll('[role=listitem]').length;
o.small=[...document.querySelectorAll('button,input')].filter(b=>b.getBoundingClientRect().height<44).length;return o}
