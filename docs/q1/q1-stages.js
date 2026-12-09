'use strict';
(()=>{const $=s=>document.querySelector(s),mk=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function mount(root,stages,labels,{initial=0,after=null,assessment=false}={}){
 if(!root||stages.length<2||root.dataset.stageMounted)return;
 root.dataset.stageMounted='1';stages.forEach((s,i)=>{s.classList.add('q1-stage');if(!s.id)s.id='q1-stage-'+(i+1)});
 const nav=mk('nav',null,'q1-stage-nav');nav.setAttribute('aria-label',assessment?'Aufgaben auswählen':'Lernabschnitte auswählen');
 const controls=mk('div',null,'q1-stage-controls'),prev=mk('button','← Zurück','quiet'),next=mk('button','Weiter →'),info=mk('span');
 prev.type=next.type='button';controls.append(prev,info,next);
 const scope='stage:'+location.pathname+(assessment?':'+new URLSearchParams(location.search).get('lesson'):'');let active=initial;const buttons=stages.map((s,i)=>{const b=mk('button',labels[i]||'Abschnitt '+(i+1));b.type='button';b.setAttribute('aria-controls',s.id);b.onclick=()=>show(i,true);nav.append(b);return b});
 function show(i,scroll){active=Math.max(0,Math.min(stages.length-1,i));stages.forEach((s,j)=>{s.classList.toggle('q1-stage-hidden',j!==active);buttons[j].setAttribute('aria-current',j===active?'step':'false')});prev.disabled=active===0;next.disabled=active===stages.length-1;info.textContent=(assessment?'Aufgabe ':'Abschnitt ')+(active+1)+' von '+stages.length;if(scroll){window.Q1Draft?.write(scope,active,{quiet:true})}if(scroll)nav.scrollIntoView({block:'nearest',behavior:'auto'})}
 prev.onclick=()=>show(active-1,true);next.onclick=()=>show(active+1,true);
 root.insertBefore(nav,stages[0]);if(after&&after.parentNode===root)root.insertBefore(controls,after);else stages[stages.length-1].after(controls);
 const hash=decodeURIComponent(location.hash.slice(1));const match=stages.findIndex(s=>s.id===hash);show(match>=0?match:(window.Q1Draft?.read(scope,initial)??initial),false);
 // A direct link from a screen reader or bookmark can still open the section.
 window.addEventListener('hashchange',()=>{const index=stages.findIndex(s=>s.id===decodeURIComponent(location.hash.slice(1)));if(index>=0)show(index,true)});
}
function start(){const body=document.body,main=$('main');if(!main)return;
 if(body.classList.contains('q1-teacher')){
   const root=$('#teacherApp');if(!root)return;
   const sections=Array.from(root.children).filter(n=>n.tagName==='SECTION'&&n.id!=='reviewPanel');
   mount(root,sections,['Kurs & Anmeldelinks','Lösungen','Unterrichtsstunden','Leistungen & XP','Rückmeldungen'],{initial:3});return;
 }
 if(body.classList.contains('q1-assessment')){
   const root=$('#tasks');if(!root)return;
   const attach=()=>{const tasks=Array.from(root.children).filter(n=>n.classList.contains('task'));if(tasks.length>1)mount(root,tasks,tasks.map((_,i)=>String(i+1)),{assessment:true})};
   const observer=new MutationObserver(attach);observer.observe(root,{childList:true});attach();return;
 }
 if(body.classList.contains('q1-budget')){
   const root=$('#lesson');if(!root)return;const sections=Array.from(root.children).filter(n=>n.tagName==='SECTION');
   mount(root,sections,['Auftrag','Gatter-Tafel','1 · KV-Blöcke','2 · DNF','3 · Kontrollfragen']);return;
 }
 if(body.classList.contains('q1-lockdown')){
   const sections=Array.from(main.children).filter(n=>n.tagName==='SECTION');
   mount(main,sections,['01 · Einsatz','02 · Tabelle','KV-Training','03 · Pakete','04 · Schaltung','05 · Endmission','06 · Exit-Ticket','Lernpfad']);return;
 }
 if(body.classList.contains('q1-gates')){
   mount(main,[$('.gate-work'),$('#depth')].filter(Boolean),['Gatterlabor & Challenge','Lernpfad']);return;
 }
 if(body.classList.contains('q1-circuits')){
   const sections=Array.from(main.children).filter(n=>n.tagName==='SECTION');
   mount(main,sections,['Begriffe','Entwicklungsauftrag','Lernpfad'],{initial:1});return;
 }
 if(body.classList.contains('q1-memory')){
   const stages=Array.from(main.children).filter(n=>n.tagName==='SECTION'||n.classList.contains('memory-grid'));
   mount(main,stages,['Begriffe','Speicherlabor','Transfer','Lernpfad'],{initial:1});return;
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();