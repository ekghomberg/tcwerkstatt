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
function fold(node,title){if(!node)return;const d=mk('details',null,'q1-reference');d.append(mk('summary',title));node.before(d);d.append(node);return d}
function panel(title){const p=mk('section',null,'q1-work-panel');p.append(mk('h2',title));return p}
function compactBudget(){const root=$('#lesson');if(!root)return;const sections=[...root.children].filter(n=>n.tagName==='SECTION');if(sections.length!==5)return;
 const [intro,reference,blocks,dnf,quiz]=sections;
 const brief=mk('div',null,'q1-brief');brief.textContent='Auftrag: Gleiche Funktion für höchstens 100 € statt 280 € (5 € pro Kabel).';
 intro.before(brief);
 fold(intro,'Auftrag & ursprünglicher Schaltplan (56 Kabel)');fold(reference,'Gatter-Tafel & Regeln');
 const workspace=mk('div',null,'q1-three-work');blocks.before(workspace);
 const truth=panel('Wahrheitstabelle');const t=mk('table',null,'q1-mini-truth');const header=t.insertRow();['A','B','C','D','Y'].forEach(v=>{const h=mk('th',v);header.append(h)});
 const fill=()=>{const cells=[...$('#introMap').children];if(cells.length!==25)return false;const gray=['00','01','11','10'];for(let n=0;n<16;n++){const bit=n.toString(2).padStart(4,'0'),r=gray.indexOf(bit.slice(0,2)),c=gray.indexOf(bit.slice(2)),row=t.insertRow();[...bit,cells[(r+1)*5+c+1].textContent].forEach((v,j)=>{const td=row.insertCell();td.textContent=v;if(j===4&&v==='1')td.className='q1-one'})}return true};
 if(!fill()){const o=new MutationObserver(()=>{if(fill())o.disconnect()});o.observe($('#introMap'),{childList:true})}truth.append(t);
 const kv=panel('KV-Diagramm & Blöcke');const work=blocks.querySelector('.kv-work');kv.append(...work.children);
 const term=panel('DNF & Schaltung');term.append($('#terms'),$('#formula'),$('#preview'));const note=mk('p','Je Block: A, B, C, D positiv, negiert oder entfällt.','muted');term.insertBefore(note,$('#terms'));
 workspace.append(truth,kv,term);blocks.remove();dnf.remove();fold(quiz,'Kontrollfragen & Abgabe');
}
function compactLockdown(main){const sections=[...main.children].filter(n=>n.tagName==='SECTION');if(sections.length!==8)return;const [intro,truth,training,kv,circuit,end,exit,depth]=sections;
 const brief=mk('div',null,'q1-brief');const pp=intro.querySelectorAll(':scope > p');brief.append(pp[1].cloneNode(true),pp[2].cloneNode(true));intro.before(brief);
 fold(intro,'Einsatzmeldung & Türsimulation');fold(training,'KV-Regeln & Paketbeispiele');
 const w=mk('div',null,'q1-three-work');truth.before(w);const a=panel('Wahrheitstabelle'),b=panel('KV-Diagramm & Pakete'),c=panel('DNF & Vereinfachung');
 const aside=truth.querySelector('.truth-result-card');a.append($('#truth'),$('#truthCheck'),$('#truthResult'));c.append(aside.querySelector('label'));
 b.append($('#kv'),$('#kvCheck'),$('#kvResult'));const mode=$('#mode'),save=$('#save'),undo=$('#undo'),clear=$('#clearP');const controls=mk('div',null,'q1-inline-controls');controls.append(mode,save,undo,clear);b.append(controls,$('#feedback'));c.append($('#packages'),kv.querySelector(':scope > label'));const hint=kv.querySelector(':scope > details');if(hint)c.append(hint);
 w.append(a,b,c);truth.remove();kv.remove();
 // Move the reference after the main workspace so the task starts above the fold.
 w.after(training.parentElement);
 fold(circuit,'Schaltungstest');fold(end,'Endmission');fold(exit,'Exit-Ticket');fold(depth,'Lernpfad & XP');
}
function start(){const body=document.body,main=$('main');if(!main)return;
 if(body.classList.contains('q1-teacher')){
   const root=$('#teacherApp');if(!root)return;
   const sections=Array.from(root.children).filter(n=>n.tagName==='SECTION'&&n.id!=='reviewPanel');
   mount(root,sections,['Kurs & Anmeldelinks','Lösungen','Unterrichtsstunden','Leistungen & XP','Rückmeldungen'],{initial:3});return;
 }
 if(body.classList.contains('q1-assessment')){
   const root=$('#tasks');if(root)root.classList.add('q1-assessment-all');return;
 }
 if(body.classList.contains('q1-budget')){compactBudget();return}
 if(body.classList.contains('q1-lockdown')){compactLockdown(main);return}
 if(body.classList.contains('q1-gates')){fold($('#depth'),'Lernpfad & XP');return}
 if(body.classList.contains('q1-circuits')){fold($('.concept-panel'),'Begriffe & Kurzbeispiele');fold($('#depth'),'Lernpfad & XP');return}
 if(body.classList.contains('q1-memory')){
   const stages=Array.from(main.children).filter(n=>n.tagName==='SECTION'||n.classList.contains('memory-grid'));
   mount(main,stages,['Begriffe','Speicherlabor','Transfer','Lernpfad'],{initial:1});return;
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();