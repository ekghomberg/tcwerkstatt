'use strict';
(()=> {
 const $=s=>document.querySelector(s);
 const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 function start(){
  const body=document.body,main=$('main');if(!main)return;
  if(!body.classList.contains('q1-level-page')){const feedback=$('.qfb-open'),nav=$('header.bar nav');if(feedback&&nav)nav.append(feedback);return;}
  const strip=$('.tw-teacher-strip'),h=$('.gate-head h1,.kv-header h1,body>header h1,main>h1');
  if(!strip||!h||$('.q1-ipad-toolbar'))return;
  const teacher=strip.querySelector('.tw-teacher-link'),oldHead=h.closest('header'),feedback=$('.qfb-open');
  const back=$('.q1-back')||main.querySelector('a.button.quiet[href="index.html"]')||mk('a','button quiet q1-back','← Übersicht');
  back.classList.add('q1-back');back.textContent='← Übersicht';back.href=body.classList.contains('q1-lockdown')?'../index.html':'index.html';
  strip.classList.remove('tw-teacher-strip');strip.classList.add('q1-ipad-toolbar');strip.setAttribute('role','banner');
  const title=mk('h1','q1-title',h.textContent.trim());h.classList.add('q1-original-title');
  strip.prepend(back,title);
  if(feedback)strip.append(feedback);
  if(teacher)strip.append(teacher);
  if(body.classList.contains('q1-lockdown')&&oldHead){
   oldHead.classList.add('q1-old-head');
   const nav=oldHead.querySelector('nav');
   if(nav){const tools=mk('details','q1-extra-tools');tools.append(mk('summary','','Extras'),nav);strip.append(tools);}
  }
  if(body.classList.contains('q1-gates')){
   const p=$('.gate-head p');if(p)p.textContent='Gatter testen · Wahrheitstabelle ausfüllen · je vollständig richtigem Gatter 25 XP.';
  }
  if(body.classList.contains('q1-circuits')){
   const select=$('#task'),heading=select?.previousElementSibling;
   if(select&&heading?.tagName==='H2'){const row=mk('div','q1-task-heading');heading.before(row);row.append(heading,select);}
   const section=select?.closest('section'),grid=section?.querySelector('.q1-exercise-grid'),right=grid?.lastElementChild;
   if(section&&right){const example=$('#scenarioExample'),refs=[...section.querySelectorAll(':scope > details.task-steps')];if(example)right.append(example);refs.forEach(d=>right.append(d));}
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();