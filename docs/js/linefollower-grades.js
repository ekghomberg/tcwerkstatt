'use strict';
(() => {
 const $=TW.$;
 let course=null,courses=[],lessons=[],lesson=null,levels=[],selected=null,busy=false;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
 const grade=p=>[[98,'1+'],[95,'1'],[90,'1−'],[85,'2+'],[80,'2'],[75,'2−'],[70,'3+'],[65,'3'],[60,'3−'],[55,'4+'],[50,'4'],[45,'4−'],[40,'5+'],[30,'5'],[20,'5−'],[0,'6']].find(x=>p+1e-8>=x[0])?.[1]||'6';
 const fmt=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:2});
 const percent=(n,max)=>max?100*n/max:0;
 const completed=(state,m)=>m===8?state?.readyForReview===true:state?.completed?.includes(m);
 const blank={answers:{},attempts:{},scores:{},applications:{},completed:[]};
 const missionState=(state,m)=>({answers:Array.from({length:4},(_,i)=>state?.answers?.['l'+m+'q'+(i+1)]??null),attempts:state?.attempts?.[m]||0,score:state?.scores?.[m]??null,app:state?.applications?.[m]||null,completed:completed(state,m),reflection:m===8?state?.reflection||'':''});
 function flags(text){
   const t=String(text||'').trim(),words=t.match(/[\p{L}\p{N}]+/gu)||[],letters=t.match(/\p{L}/gu)||[];
   if(!t)return 'Keine Begründung';
   const lower=t.toLowerCase(),unique=new Set(words.map(w=>w.toLowerCase()));
   if(/(.)\1{7,}/u.test(lower)||/(asdf|qwer|hjkl|abcde|testtest)/i.test(lower)||words.some(w=>w.length>35)||unique.size<=2||letters.length<10||words.length<5)return 'Auffällig: Wiederholungen, sehr wenig Text oder mögliche Zufallseingabe';
   return 'Inhalt fachlich prüfen';
 }
 function missionResult(item,m,record){
   const state=item.state||blank, base=record.baseline?.find(x=>x.id===item.id)?.state||blank;
   const now=missionState(state,m),before=missionState(base,m);
   const changed=record.retrospective?now.answers.some(a=>a!==null)||now.attempts>0||!!now.app||!!now.completed:JSON.stringify(now)!==JSON.stringify(before);
   const excluded=!record.retrospective&&before.completed&&!changed;
   const level=levels.find(l=>l.id===m),task=TW.lineApplications.build(m,item.seed||item.id);
   const qCorrect=level.questions.filter((q,i)=>now.answers[i]===q.correct).length;
   const appCorrect=task.fields.filter(f=>TW.lineApplications.clean(f,now.app?.values?.[f.key])===task.expected[f.key]).length;
   const qAttempts=Math.max(0,now.attempts-(record.retrospective?0:before.attempts));
   const aAttempts=Math.max(0,(now.app?.attempts||0)-(record.retrospective?0:(before.app?.attempts||0)));
   const quiz=qCorrect*1.25,application=appCorrect/task.fields.length*10;
   // At most 4 of 20 points per mission. No penalty for the first check in each area.
   const penalty=Math.min(4,Math.max(0,qAttempts-1)*.5+Math.max(0,aAttempts-1)*.5);
   const reason=now.app?.reason?.trim()||(m===8?now.reflection.trim():'');
   const review=record.reviews?.[item.id+':'+m];
   const pending=!!reason&&!Number.isInteger(review?.points);
   const reasonPoints=Number.isInteger(review?.points)?review.points:0;
   const earned=Math.max(0,quiz+application+reasonPoints-penalty);
   const possible=Math.min(20,Math.max(0,quiz+application+(pending?5:reasonPoints)-penalty));
   return {m,level,task,now,before,changed,excluded,qCorrect,appCorrect,qAttempts,aAttempts,quiz,application,penalty,reason,review,pending,reasonPoints,earned,possible,flag:flags(reason)};
 }
 function result(item,record){
   const all=record.missions.map(m=>missionResult(item,m,record));
   const parts=all.filter(p=>!p.excluded),activity=parts.some(p=>p.changed);
   const max=parts.length*20,earned=parts.reduce((s,p)=>s+p.earned,0),possible=parts.reduce((s,p)=>s+p.possible,0);
   const pending=parts.filter(p=>p.pending).length;
   return {parts,all,activity,max,earned,possible,pending,grade:activity&&max?grade(percent(earned,max)):null,upper:activity&&max?grade(percent(possible,max)):null};
 }
 const rpc=(action,payload={})=>TW.api('linefollower/lessons',{action,payload});
 const status=t=>{$('lessonStatus').textContent=t};
 function setLogged(ok){$('login').hidden=ok;$('dashboard').hidden=!ok;$('logout').hidden=!ok;if(!ok){$('detail').hidden=true;$('lessonList').replaceChildren();}}
 function showCourses(){
   $('courses').replaceChildren();
   for(const c of courses){const b=btn(c.title,()=>switchCourse(c));b.setAttribute('aria-pressed',String(c.id===course?.id));$('courses').append(b);}
 }
 async function loadCourses(){
   courses=(await TW.api('teacher/courses')).filter(c=>c.module==='blackbox');
   if(!courses.length){status('Kein EF-Technik-Kurs vorhanden.');return;}
   await switchCourse(courses.find(c=>c.id===course?.id)||courses[0]);
 }
 async function switchCourse(c){if(busy)return;course=c;TW.cloud.setCourse(c.id);lesson=null;selected=null;$('detail').hidden=true;showCourses();await loadList();}
 async function loadList(){
   if(!course)return;
   try{lessons=await rpc('list');renderList();status('Kurs: '+course.title+' · '+lessons.length+' gespeicherte Stunden');}catch(e){status(e.message);}
 }
 function renderList(){
   const root=$('lessonList');root.replaceChildren();
   if(!lessons.length){root.append(el('p','Noch keine Stunden gespeichert. Starte die nächste Stunde oder sichere die bisherigen Ergebnisse als Momentaufnahme.','lf-small'));return;}
   for(const l of lessons){
     const card=el('article',undefined,'lf-hour-card');
     const left=el('div');left.append(el('strong',l.title),el('p',l.lesson_date+' · Mission '+l.missions.join(', ')+' · '+(l.retrospective?'Momentaufnahme':l.closed_at?'Abgeschlossen':'Läuft')+' · '+l.student_count+' erfasste Schüler','lf-small'));
     card.append(left,btn(l.closed_at?'Bewertung öffnen':'Laufende Stunde öffnen',()=>openLesson(l.id)));root.append(card);
   }
 }
 async function create(action){
   if(!course||busy)return;
   const missions=[...document.querySelectorAll('#missions input:checked')].map(e=>Number(e.value));
   const title=$('title').value.trim(),date=$('date').value;
   if(!title||!date||!missions.length){status('Bitte Titel, Datum und mindestens eine Mission auswählen.');return;}
   if(action==='archive'&&!confirm('Aktuellen kumulierten Lernstand speichern? Das rekonstruiert keine vergangene Einzelstunde.'))return;
   busy=true;
   try{const x=await rpc(action,{title,date,missions});await loadList();await openLesson(x.id);$('title').value='';}catch(e){status(e.message);}finally{busy=false;}
 }
 async function openLesson(id){
   try{lesson=await rpc('detail',{id});selected=null;renderDetail();$('detail').scrollIntoView({block:'start',behavior:'smooth'});}catch(e){status(e.message);}
 }
 function showDetailStatus(t){$('detailStatus').textContent=t;}
 function renderDetail(){
   $('detail').hidden=false;
   $('detailTitle').textContent=lesson.title+' · '+lesson.lesson_date;
   $('detailMeta').textContent='Missionen '+lesson.missions.join(', ')+' · '+(lesson.retrospective?'Kumulierter Stand bei Sicherung; keine historische Stundenmessung.':lesson.closed_at?'Gesichert '+new Date(lesson.closed_at).toLocaleString('de-DE'):'Laufend · Versuche ab Stundenstart; noch keine endgültigen Noten.');
   $('closeHour').hidden=!!lesson.closed_at;$('refreshHour').hidden=!!lesson.closed_at;
   const body=$('gradeRows');body.replaceChildren();
   let graded=0,review=0,none=0;
   const search=$('studentSearch').value.toLowerCase().trim();
   for(const item of lesson.snapshot||[]){
     const x=result(item,lesson);
     if(!x.activity)none++;else if(x.pending)review++;else graded++;
     if(search&&!item.name.toLowerCase().includes(search))continue;
     const tr=el('tr');
     tr.append(el('td',item.name),el('td',x.activity?fmt(x.earned)+(x.pending?'–'+fmt(x.possible):'')+' / '+x.max:'–'),el('td',x.activity?String(x.parts.reduce((n,p)=>n+p.qAttempts+p.aAttempts,0)):'–'));
     const g=el('td',!x.activity?'–':x.pending?'Offen':x.grade,!x.activity?'':x.pending?'lf-grade-pending':'lf-grade-final');tr.append(g);
     const flagged=x.parts.filter(p=>p.pending&&p.flag.startsWith('Auffällig')).length;
     tr.append(el('td',!x.activity?'Keine Aktivität':x.pending?(flagged?flagged+' auffällig · ':'')+x.pending+' Text(e) offen':lesson.closed_at?'Geprüft':'Vorläufig'));
     const td=el('td');td.append(btn('Details',()=>{selected=item.id;renderStudent(item);$('studentDetail').scrollIntoView({block:'start',behavior:'smooth'});}));tr.append(td);body.append(tr);
   }
   $('kpi').textContent=(lesson.snapshot||[]).length+' Schüler · '+graded+' berechnet · '+review+' zur Prüfung · '+none+' ohne Aktivität';
   if(selected){const item=lesson.snapshot.find(x=>x.id===selected);if(item)renderStudent(item);}else $('studentDetail').hidden=true;
 }
 function renderStudent(item){
   const x=result(item,lesson);$('studentDetail').hidden=false;$('studentName').textContent=item.name;
   $('studentGrade').textContent=!x.activity?'Keine bewertbare Aktivität.':fmt(x.earned)+(x.pending?' bis '+fmt(x.possible):'')+' / '+x.max+' Punkte · '+(x.pending?'Notenspanne '+x.upper+' bis '+x.grade+' (noch nicht bewertet)':'Note '+x.grade);
   const root=$('studentMissions');root.replaceChildren();
   for(const p of x.all){
     const d=el('details',undefined,'lf-hour-mission');d.open=p.pending||x.all.length===1;
     const sum=el('summary','Mission '+p.m+' · '+p.level.title+' · '+(p.excluded?'Bereits vor der Stunde abgeschlossen':fmt(p.earned)+(p.pending?'–'+fmt(p.possible):'')+' / 20'));d.append(sum);
     if(p.excluded){d.append(el('p','Dieser Lernstand wird nicht noch einmal benotet.'));root.append(d);continue;}
     d.append(el('p','Wissen: '+fmt(p.quiz)+'/5 · Anwendung: '+fmt(p.application)+'/10 · Begründung: '+(p.pending?'offen':p.reasonPoints+'/5')+' · Versuchsabzug: '+fmt(p.penalty)+' Punkte','lf-score-line'));
     d.append(el('p','Wissenscheck: '+p.qAttempts+' Versuche · Anwendung: '+p.aAttempts+' Versuche'+(!lesson.retrospective?' seit Stundenstart':' kumuliert')));
     const questions=el('details');questions.append(el('summary','Wissenscheck: '+p.qCorrect+'/4 richtig'));const qlist=el('ul');
     p.level.questions.forEach((q,i)=>{const a=p.now.answers[i];qlist.append(el('li',q.q+' — '+(a===null?'Keine Antwort':q.choices[a])+' · Erwartet: '+q.choices[q.correct],a===q.correct?'lf-answer-ok':a===null?'':'lf-answer-wrong'));});questions.append(qlist);d.append(questions);
     const app=el('details');app.append(el('summary','Anwendungsaufgabe: '+p.appCorrect+'/'+p.task.fields.length+' richtig'),el('p',p.task.caseText));const alist=el('ul');
     p.task.fields.forEach(f=>{const a=p.now.app?.values?.[f.key];alist.append(el('li',f.label+' — '+(a===undefined||a===''?'Keine Eingabe':TW.lineApplications.labelValue(f,a))+' · Erwartet: '+TW.lineApplications.labelValue(f,p.task.expected[f.key]),TW.lineApplications.clean(f,a)===p.task.expected[f.key]?'lf-answer-ok':'lf-answer-wrong'));});app.append(alist);d.append(app);
     d.append(el('h4','Schriftliche Begründung'),el('p',p.task.reason),el('p',p.reason||'Keine Begründung abgegeben.','lf-app-reason'),el('p',p.flag,p.flag.startsWith('Auffällig')?'lf-grade-pending':'lf-small'));
     if(p.reason){const review=TW.lfReason.assess(p.task,p.reason);d.append(el('p','Automatische Stichwortprüfung (keine Note): '+(review.ok?'Erwartete Aspekte erkannt.':review.issues.join(' · ')),review.ok?'lf-answer-ok':'lf-grade-pending'));}
     if(p.m===8&&p.now.reflection&&p.now.reflection!==p.reason)d.append(el('p','Zusätzlicher Sicherheitscheck: '+p.now.reflection,'lf-app-reason'));
     const wrap=el('div',undefined,'lf-review-form'),label=el('label','Fachliche Qualität (0–5 Punkte)'),select=el('select');select.className='formfield';select.append(new Option('Bitte bewerten',''));
     const names=['0 · Unsinnig, leer oder fachlich falsch','1 · Einzelne richtige Begriffe','2 · Teilweise richtig','3 · Grundsätzlich richtig, Lücken','4 · Weitgehend vollständig','5 · Fachlich vollständig und nachvollziehbar'];
     names.forEach((s,i)=>select.append(new Option(s,String(i))));select.value=Number.isInteger(p.review?.points)?String(p.review.points):'';
     label.append(select);wrap.append(label);const nl=el('label','Kommentar (optional)'),note=el('textarea');note.className='formfield';note.rows=2;note.maxLength=1000;note.value=p.review?.note||'';nl.append(note);wrap.append(nl);
     const save=btn('Bewertung speichern',async()=>{if(select.value===''){showDetailStatus('Bitte Punkte auswählen.');return;}save.disabled=true;try{lesson=await rpc('review',{id:lesson.id,student:item.id,mission:p.m,points:Number(select.value),note:note.value});renderDetail();showDetailStatus('Bewertung gespeichert.');}catch(e){showDetailStatus(e.message);save.disabled=false;}},'');
     save.disabled=!lesson.closed_at;select.disabled=!lesson.closed_at;note.disabled=!lesson.closed_at;wrap.append(save);d.append(wrap);root.append(d);
   }
 }
 $('start').onclick=()=>create('start');$('archive').onclick=()=>create('archive');$('reload').onclick=loadList;
 $('refreshHour').onclick=()=>openLesson(lesson.id);$('closeHour').onclick=async()=>{if(!confirm('Stunde abschließen und den aktuellen Stand dauerhaft sichern?'))return;try{lesson=await rpc('close',{id:lesson.id});renderDetail();await loadList();showDetailStatus('Stunde abgeschlossen.');}catch(e){showDetailStatus(e.message);}};
 $('studentSearch').oninput=renderDetail;$('closeDetail').onclick=()=>{$('detail').hidden=true;selected=null;};
 $('loginForm').onsubmit=async e=>{e.preventDefault();try{await TW.api('teacher/login',{email:$('email').value.trim(),password:$('password').value});$('password').value='';setLogged(true);await loadCourses();}catch(e){$('loginStatus').textContent=e.message;}};
 $('logout').onclick=async()=>{try{await TW.api('teacher/logout',{});}finally{course=null;lesson=null;selected=null;setLogged(false);}};
 async function init(){
   const d=new Date();$('date').value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
   try{const resp=await fetch('../module/linienfolger/levels.json',{cache:'no-cache'});if(!resp.ok)throw Error('Missionsdaten fehlen');levels=(await resp.json()).levels;
     for(const l of levels){const label=el('label'),input=el('input');input.type='checkbox';input.value=l.id;label.append(input,document.createTextNode(' '+l.id+' · '+l.title));$('missions').append(label);}
     if(TW.cloud.hasSession()){await TW.api('teacher/courses');setLogged(true);await loadCourses();}else setLogged(false);
   }catch(e){setLogged(false);$('loginStatus').textContent=e.message;}
 }
 // Test hook is not exposed in production.
 init();
})();