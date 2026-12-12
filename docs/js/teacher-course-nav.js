'use strict';
(()=>{
const script=document.currentScript, base=new URL('../',script.src);
const path=location.pathname, q1=path.includes('/q1/lehrer/'), wp=path.endsWith('/energie.html');
const root=document.createElement('section');root.style.cssText='margin:10px 0;padding:12px;border:1px solid #c9d8ce;border-radius:12px;background:#f4f8f4;color:#174d36';
const title=document.createElement('strong');title.textContent='Alle Technikkurse';root.append(title);
const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:8px';root.append(row);
const status=document.createElement('small');root.append(status);
const main=document.querySelector('main');if(!main)return;main.prepend(root);
function link(label,url,active){const a=document.createElement('a');a.textContent=label;a.href=url.href;a.style.cssText='display:inline-block;padding:8px 12px;border:1px solid #a7bfb0;border-radius:8px;color:#174d36;text-decoration:none;background:'+(active?'#d8eadd':'white');if(active)a.setAttribute('aria-current','page');row.append(a)}
let busy=false,loaded=false;
async function refresh(){if(busy)return; if(!window.TW?.cloud?.hasSession()){root.hidden=true;loaded=false;return}root.hidden=false;if(loaded)return;busy=true;
try{const results=await Promise.allSettled([TW.api('teacher/courses'),TW.api('logic/courses')]);row.replaceChildren();const current=new URLSearchParams(location.search).get('course')||(q1?document.getElementById('courseSelect')?.value:null);
for(let i=0;i<2;i++){if(results[i].status!=='fulfilled'||!Array.isArray(results[i].value))continue;for(const c of results[i].value){const type=i===1?'Q1':c.module==='energie'?'WP1':'EF';const u=new URL(type==='Q1'?'q1/lehrer/index.html':type==='WP1'?'lehrer/energie.html':'lehrer/index.html',base);u.searchParams.set('course',c.id);link(type+' · '+c.title,u,current===c.id)}}
link('+ Kurs erstellen',new URL('lehrer/index.html?create=1',base),false);status.textContent=results.some(x=>x.status==='rejected')?'Ein Kursbereich konnte nicht geladen werden.':'Ein Zugang · alle Unterrichtsmodule';loaded=results.every(x=>x.status==='fulfilled');
}finally{busy=false}}
root.hidden=true;refresh();setInterval(refresh,2000);window.addEventListener('focus',()=>{loaded=false;refresh()});if(new URLSearchParams(location.search).has('create')){const d=document.querySelector('.tw-create');if(d)d.open=true}
})();
