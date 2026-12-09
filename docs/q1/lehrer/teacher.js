'use strict';
(()=>{
const $=id=>document.getElementById(id),loginPanel=$('loginPanel'),app=$('teacherApp');
let courses=[],course=null,overview=null,reviewContext=null,detail=null,feedbackSerial=0;
const notes=['6','5−','5','5+','4−','4','4+','3−','3','3+','2−','2','2+','1−','1','1+'];
function say(id,msg,kind){const n=$(id);n.textContent=msg;n.className='status'+(kind?' '+kind:'')}
function noteLabel(n){return notes[Number(n)]||'—'}
function makeLevelChecks(){
 const root=$('levelChecks');root.replaceChildren();
 [1,2,3,4].forEach(n=>{const label=document.createElement('label');label.className='choice';label.style.flex='0 0 auto';const input=document.createElement('input');input.type='checkbox';input.value=n;input.name='levels';input.checked=n<4;label.append(input,document.createTextNode('Level '+n));root.append(label)});
}
function currentLevels(){return Array.from(document.querySelectorAll('input[name=levels]:checked')).map(x=>Number(x.value))}
function updateShareLinks(){
 const target=new URL('index.html',location.href);target.search='';target.hash='';$('teacherShareLink').value=target.href;
 const available=!!(course&&course.code&&course.open);
 const url=new URL('../index.html',location.href);url.search='';url.hash=available?new URLSearchParams({kurs:String(course.code).toUpperCase()}).toString():'';
 $('studentShareLink').value=available?url.href:'';$('copyStudentLink').disabled=!available;
 $('studentLinkHint').textContent=available?'Kurs '+course.title+' · Kurscode bereits im Link enthalten.':'Öffne zuerst einen Kurs für Schüleranmeldungen.';
 $('shareStatus').textContent='';
}
async function copyShare(inputId){const input=$(inputId);if(!input.value)return;try{await navigator.clipboard.writeText(input.value);$('shareStatus').textContent='Anmeldelink kopiert.'}catch{input.focus();input.select();$('shareStatus').textContent='Link markiert. Bitte manuell kopieren.'}}
$('copyStudentLink').onclick=()=>copyShare('studentShareLink');
$('copyTeacherLink').onclick=()=>copyShare('teacherShareLink');
updateShareLinks();
function fillCourse(){
 $('allSolutions').replaceChildren();$('allSolutionsStatus').textContent='';
 updateShareLinks();
 if(!course){window.TWQR?.clear();return;}
 window.TWQR?.setCourse(course,'../index.html','courseSelect');
 $('courseCode').value=course.code||'';$('courseOpen').checked=!!course.open;
 document.querySelectorAll('input[name=levels]').forEach(x=>x.checked=(course.levels||[]).includes(Number(x.value)));
 window.TW.cloud.setCourse(course.id);loadOverview();loadFeedback(true);
}
async function loadCourses(chooseId){
 courses=await window.TW.api('logic/courses');const select=$('courseSelect');select.replaceChildren();
 if(!Array.isArray(courses)||!courses.length){window.TWQR?.clear();course=null;updateShareLinks();app.classList.remove('hidden');loginPanel.classList.add('hidden');say('overviewStatus','Es ist noch kein eigener Kurs angelegt.','');return}
 courses.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.title+' · '+c.code;select.append(o)});
 course=courses.find(c=>c.id===chooseId)||courses[0];select.value=course.id;fillCourse();
 loginPanel.classList.add('hidden');app.classList.remove('hidden');
}
function renderLessons(){
 const root=$('lessonsList');root.replaceChildren();
 (overview?.lessons||[]).forEach(l=>{
  const card=document.createElement('article');card.className='card';
  const tag=document.createElement('span');tag.className='leveltag';tag.textContent='LEVEL 0'+l.level+(l.open?' · OFFEN':' · GESCHLOSSEN');card.append(tag);
  const h=document.createElement('h3');h.textContent=l.title;card.append(h);
  const meta=document.createElement('p');meta.className='muted';meta.textContent=(l.date?new Date(l.date+'T12:00:00').toLocaleDateString('de-DE')+' · ':'')+'Gewichtung '+l.weight+' · '+(l.competencies||[]).join(' · ');card.append(meta);
  const b=document.createElement('button');b.type='button';b.className=l.open?'quiet':'';b.textContent=l.open?'Stunde schließen':'Stunde starten';b.onclick=async()=>{b.disabled=true;try{await window.TW.api('logic/lessonOpen',{lesson:l.id,open:!l.open});await loadOverview()}catch(e){say('overviewStatus',e.message||'Status konnte nicht geändert werden.','error')}finally{b.disabled=false}};card.append(b);root.append(card);
 });
 if(!(overview?.lessons||[]).length){const p=document.createElement('p');p.className='muted';p.textContent='Noch keine Unterrichtsstunde angelegt.';root.append(p)}
}
function openReview(row){
 reviewContext=row;
 return window.TW.api('logic/attemptDetail',{lesson:row.lesson,student:row.student}).then(d=>{detail=d;showReview(row,d)}).catch(e=>say('overviewStatus',e.message||'Abgabe konnte nicht geladen werden.','error'));
}
function answerLabel(task,value){
 if(value===undefined||value===null)return '—';
 if(task.type==='choice'){
  const c=(task.choices||[]).find(x=>(typeof x==='string'?x:x.id)===value);
  return c?(typeof c==='string'?c:c.label):String(value);
 }
 if(task.type==='vector'||task.type==='kv')return String(value).split('').join(' ');
 if(task.type==='packages')return Array.isArray(value)?value.join(', '):'—';
 if(task.type==='circuit')return JSON.stringify(value);
 return String(value);
}
function showReview(row,d){
 $('reviewPanel').classList.remove('hidden');$('reviewTitle').textContent=d.student.name+' · '+d.lesson.title;
 const root=$('attemptDetails');root.replaceChildren();
 (d.attempts||[]).forEach(a=>{
  const card=document.createElement('article');card.className='card';card.style.margin='12px 0';
  const h=document.createElement('h3');h.textContent='Versuch '+a.attempt+' · '+(a.score===null?'Noch nicht abgegeben':a.score+' %');card.append(h);
  if(a.submitted_at){const p=document.createElement('p');p.className='muted';p.textContent='Abgegeben: '+new Date(a.submitted_at).toLocaleString('de-DE');card.append(p)}
  (a.items||[]).forEach(task=>{
   const line=document.createElement('div');line.className='task';
   const q=document.createElement('strong');q.textContent=task.title||'Aufgabe';line.append(q);
   const p=document.createElement('p');p.textContent=task.prompt||'';line.append(p);
   const studentAnswer=answerLabel(task,a.answers?.[task.id]??(task.id==='packages'?a.answers?.packages:task.id==='circuit'?a.answers?.circuit:null));
   let key=a.answer_key?.[task.id];
   if(task.id==='packages')key=a.answer_key?.packages;
   const good=answerLabel(task,key);
   const av=document.createElement('p');av.textContent='Antwort: '+studentAnswer;line.append(av);
   if(a.score!==null){const k=document.createElement('p');k.className='muted';k.textContent='Lösungsschlüssel: '+good;line.append(k)}
   card.append(line);
  });
  root.append(card);
 });
 const history=$('history');history.replaceChildren();
 const h=document.createElement('h3');h.textContent='Notenhistorie';history.append(h);
 if(!(d.history||[]).length){history.append(document.createTextNode('Noch keine Bewertung gespeichert.'))}
 else (d.history||[]).forEach(item=>{const p=document.createElement('p');p.className='muted';p.textContent=new Date(item.changed).toLocaleString('de-DE')+' · '+noteLabel(item.new_grade)+' · '+(item.published?'freigegeben':'Entwurf')+(item.feedback?' · '+item.feedback:'');history.append(p)});
 const select=$('gradeSelect');select.replaceChildren();notes.forEach((name,points)=>{const o=document.createElement('option');o.value=points;o.textContent='Note '+name+' · '+points+' Punkte';select.append(o)});
 const current=d.grade?.grade??row.suggestion??0;select.value=String(current);$('feedback').value=d.grade?.feedback||'';
 $('withdrawGrade').classList.toggle('hidden',!d.grade?.published);
 $('reviewPanel').scrollIntoView({behavior:'smooth',block:'start'});
}
function renderProgress(){
 const anchor=$('resultTable');let root=$('levelProgress');if(!root){root=document.createElement('div');root.id='levelProgress';anchor.before(root)}root.replaceChildren();
 const h=document.createElement('h3');h.textContent='Lernpfad · Fortschritt aller Schüler';root.append(h);
 const hint=document.createElement('p');hint.className='muted';hint.textContent='Kernpfad: 3 Pflichtstationen. XP unabhängig von der Note. Versuche und geschätzte aktive Bearbeitungszeit werden seit der neuen Erfassung gezählt. Frühere XP bleiben erhalten; ältere Fehlversuche und Zeiten sind nicht rekonstruierbar.';root.append(hint);
 const wrap=document.createElement('div');wrap.className='tablewrap';const t=document.createElement('table');t.className='data';
 const levels=['1','2','2plus','3','4'];const head=t.insertRow();['Schüler/in','Level 01','Level 02','Level 02+','Level 03','Level 04','XP gesamt','Notenvorschlag'].forEach(x=>{const th=document.createElement('th');th.textContent=x;head.append(th)});
 (overview.students||[]).forEach(s=>{const row=t.insertRow();row.insertCell().textContent=s.name;const pp=(overview.progress||[]).filter(p=>p.student===s.id);
 levels.forEach(l=>{const c=row.insertCell(),p=pp.find(v=>v.level===l);if(!p){c.textContent='Keine Daten';return}
 const title=document.createElement('strong');title.textContent=l==='2plus'?(p.stations?'Bestanden':p.attempts?'In Bearbeitung':'Offen'):(p.core>=3?'Kernpfad fertig':p.stations||p.attempts?'In Bearbeitung':'Offen');title.className=(l==='2plus'?p.stations:p.core>=3)?'good':'muted';c.append(title);
 const info=document.createElement('p');info.textContent=(l==='2plus'?(p.best==null?'Noch keine Abgabe':p.best+' % Bestwert'):p.core+'/3 Pflicht · '+p.stations+'/5 gesamt')+' · '+p.xp+' XP';c.append(info);
 if(l==='1'){const gates=(overview.gate_practice||[]).filter(g=>g.student===s.id);const count=gates.filter(g=>g.best===100).length;const practice=document.createElement('p');practice.textContent='Gattertabellen: '+count+'/7 vollständig richtig';c.append(practice);}
 const more=document.createElement('details');const sum=document.createElement('summary');sum.textContent='Details';more.append(sum);const d=document.createElement('p');d.textContent='Erfasste Versuche: '+p.attempts+' · '+(l==='2plus'?'Nicht vollständig richtig: ':'Falsch: ')+p.wrong+(p.duration!=null?' · Zeit ca. '+Math.round(p.duration/60)+' min':' · Zeit nicht erfasst')+(p.last_at?' · zuletzt '+new Date(p.last_at).toLocaleString('de-DE'):'');more.append(d);
 (p.station_details||[]).forEach(x=>{const line=document.createElement('p');line.textContent=['Discover','Training','Challenge','Deep Dive','Boss Mission'][x.station]+': '+(x.done?'✓':'offen')+' · '+x.attempts+' erfasste Versuche';more.append(line)});if(l==='1'){const gates=(overview.gate_practice||[]).filter(g=>g.student===s.id);gates.forEach(g=>{const x=document.createElement('details');const summary=document.createElement('summary');summary.textContent=g.gate+': '+(g.best==null?'offen':g.best+' %')+' · '+g.attempts+' Versuche';x.append(summary);(g.recent||[]).forEach(a=>{const line=document.createElement('p');line.textContent=new Date(a.created).toLocaleString('de-DE')+' · '+a.score+' % · Antworten '+(a.outputs||[]).join(' / ')+' · ca. '+Math.round(a.duration_seconds||0)+' s';x.append(line)});more.append(x)});}
 if(l==='2plus'){const list=(overview.kv_attempts||[]).find(a=>a.student===s.id)?.recent||[];list.forEach(a=>{const x=document.createElement('details');const summary=document.createElement('summary');summary.textContent=new Date(a.created).toLocaleString('de-DE')+' · '+a.score+' %';x.append(summary);const res=a.response||{};const line=document.createElement('p');line.textContent='Zeit ca. '+Math.round(a.duration_seconds||0)+' s · '+(res.wires==null?'Kosten nicht erfasst':res.wires*5+' €')+' · Abdeckung '+(res.coverage_correct?'✓':'–')+' · DNF '+(res.terms_correct?'✓':'–')+' · Kontrollfragen '+(res.questions_correct??'–')+'/4';x.append(line);if(res.terms){const term=p=>[...p].map((v,i)=>v==='-'?'':(v==='0'?'¬':'')+'ABCD'[i]).filter(Boolean).join('·')||'1';const dnf=document.createElement('p');dnf.textContent='DNF: '+res.terms.map(term).join(' + ');x.append(dnf);const group=document.createElement('p');group.textContent='Blöcke: '+res.groups.map(term).join(' | ')+' · Antworten (interne Kennungen): '+res.answers.join(', ');x.append(group)}more.append(x)});}
 c.append(more);
 });
 row.insertCell().textContent=pp.reduce((a,p)=>a+Number(p.xp||0),0)+' XP';
 const c=row.insertCell();const assessed=(overview.results||[]).filter(r=>r.student===s.id&&r.best_score!=null).map(r=>({score:r.best_score,weight:Number((overview.lessons||[]).find(l=>l.id===r.lesson)?.weight||1)}));const kv=pp.find(p=>p.level==='2plus');if(kv?.best!=null)assessed.push({score:kv.best,weight:1});const w=assessed.reduce((a,v)=>a+v.weight,0);if(!w){const practice=(overview.gate_practice||[]).filter(g=>g.student===s.id&&g.best!=null);if(practice.length!==7){c.textContent='Noch nicht bewertbar';return}const p=Math.round(practice.reduce((a,g)=>a+g.best,0)/7);const thresholds=[95,90,85,80,75,70,65,60,55,50,45,40,33,27,20];const i=thresholds.findIndex(v=>p>=v);c.textContent='Übungswert '+noteLabel(i<0?0:15-i)+' · '+p+' % (vorläufig)';return}const score=Math.round(assessed.reduce((a,v)=>a+v.score*v.weight,0)/w);const thresholds=[95,90,85,80,75,70,65,60,55,50,45,40,33,27,20];const i=thresholds.findIndex(v=>score>=v);c.textContent=noteLabel(i<0?0:15-i)+' · '+score+' %';});
 wrap.append(t);root.append(wrap);
}
function renderResults(){
 renderProgress();
 const root=$('resultTable');root.replaceChildren();
 const students=overview?.students||[],lessons=overview?.lessons||[],results=overview?.results||[];
 if(!students.length){const p=document.createElement('p');p.className='muted';p.textContent='Noch keine Schüler angemeldet. Teile den Kurscode LOGIC-Q1 nach deiner Freigabe.';root.append(p);return}
 const table=document.createElement('table');table.className='data';
 const head=table.insertRow();['Schüler/in',...lessons.map(l=>l.title),'XP separat'].forEach(v=>{const th=document.createElement('th');th.textContent=v;head.append(th)});
 students.forEach(s=>{
  const tr=table.insertRow(),name=tr.insertCell();name.textContent=s.name;
  lessons.forEach(l=>{
   const cell=tr.insertCell(),r=results.find(x=>x.student===s.id&&x.lesson===l.id);
   if(!r||!r.attempts){cell.textContent='Offen · keine Abgabe';cell.className='muted';return}
   const status=document.createElement('span');status.textContent=r.published?'Freigegeben':r.grade!==null?'Entwurf':'Prüfung offen';status.className=r.published?'good':'muted';cell.append(status);
   const p=document.createElement('p');p.textContent='Versuche: '+r.attempts+' · Bestwert: '+r.best_score+' %';cell.append(p);
   const g=document.createElement('p');g.textContent='Vorschlag '+noteLabel(r.suggestion)+(r.grade!==null?' · Note '+noteLabel(r.grade):'');g.style.fontWeight='800';cell.append(g);
   const b=document.createElement('button');b.type='button';b.className='quiet';b.textContent='Abgabe prüfen';b.onclick=()=>openReview(r);cell.append(b);
  });
  const xp=tr.insertCell();xp.textContent=((overview.progress||[]).filter(p=>p.student===s.id).reduce((a,p)=>a+Number(p.xp||0),0))+' XP';
 });
 root.append(table);
}
async function loadOverview(){
 if(!course)return;
 try{overview=await window.TW.api('logic/overview',{course:course.id});renderLessons();renderResults();say('overviewStatus','Übersicht aktualisiert.','success')}
 catch(e){say('overviewStatus',e.message||'Übersicht konnte nicht geladen werden.','error')}
}

function feedbackPageLabel(row){
 const names={home:'Kursübersicht','level-1':'Level 1 · Logikgatter','level-2':'Level 2 · Schaltnetze','level-3':'Level 3 · Operation Lockdown','level-4':'Level 4 · Speicher',assessment:'Wissenscheck'};
 return (names[row.page]||row.page)+(row.level?' · Level '+row.level:'');
}
function renderFeedback(items){
 const root=$('studentFeedbackList');root.replaceChildren();
 if(!items.length){const p=document.createElement('p');p.className='muted';p.textContent='Noch keine Rückmeldungen. Neue Meldungen werden hier automatisch angezeigt.';root.append(p);return}
 items.forEach(item=>{
  const card=document.createElement('article');card.className='card';
  const head=document.createElement('div');head.className='sectionhead';
  const left=document.createElement('div'),kind=document.createElement('div');kind.className='eyebrow small';kind.textContent=item.category;
  const place=document.createElement('p');place.className='muted';place.textContent=feedbackPageLabel(item);
  left.append(kind,place);
  const state=document.createElement('span');state.className='pill';state.textContent=item.reviewed?'Bearbeitet':'Offen';head.append(left,state);card.append(head);
  const message=document.createElement('p');message.textContent=item.message||'';message.style.whiteSpace='pre-wrap';card.append(message);
  const meta=document.createElement('p');meta.className='muted';meta.textContent=item.created_at?new Date(item.created_at).toLocaleString('de-DE'):'Zeit unbekannt';card.append(meta);
  const action=document.createElement('button');action.type='button';action.className='quiet';action.textContent=item.reviewed?'Wieder öffnen':'Als bearbeitet markieren';
  action.onclick=async()=>{action.disabled=true;try{await window.TW.api('logic/feedbackReview',{course:course.id,feedback:item.id,reviewed:!item.reviewed});await loadFeedback(false)}catch(e){say('studentFeedbackStatus',e.message||'Status konnte nicht gespeichert werden.','error')}finally{action.disabled=false}};
  card.append(action);root.append(card);
 });
}
async function loadFeedback(silent=false){
 if(!course)return;
 const courseId=course.id,serial=++feedbackSerial;
 try{
  const items=await window.TW.api('logic/feedbackList',{course:courseId});
  if(serial!==feedbackSerial||course?.id!==courseId)return;
  const list=Array.isArray(items)?items:[];
  renderFeedback(list);
  const open=list.filter(item=>!item.reviewed).length;
  say('studentFeedbackStatus',list.length+' Rückmeldung'+(list.length===1?'':'en')+' · '+open+' offen.','success');
 }catch(e){if(serial===feedbackSerial)say('studentFeedbackStatus',e.message||'Rückmeldungen konnten nicht geladen werden.','error')}
}
async function saveReview(publish){
 if(!reviewContext)return;
 if(publish&&!window.confirm('Diese Note jetzt für den Schüler freigeben?'))return;
 const grade=Number($('gradeSelect').value),feedback=$('feedback').value;
 try{await window.TW.api('logic/review',{lesson:reviewContext.lesson,student:reviewContext.student,grade,publish,feedback});say('reviewStatus',publish?'Note gespeichert und freigegeben.':'Entwurf gespeichert.','success');await loadOverview();await openReview(reviewContext)}
 catch(e){say('reviewStatus',e.message||'Bewertung konnte nicht gespeichert werden.','error')}
}
function exportCsv(){
 const rows=overview?.results||[];if(!rows.length&&!(overview?.progress||[]).length){say('overviewStatus','Noch keine Einträge zum Export.');return}
 const fields=['Schüler/in','Mission','Level','Versuche','Bestwert Prozent','Notenvorschlag','Note','Freigabe','Rückmeldung','XP'];
 const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const lines=[fields.map(quote).join(';'),...rows.map(r=>[r.student_name,r.lesson_title,'Level 0'+r.level,r.attempts,r.best_score,noteLabel(r.suggestion),r.grade===null?'':noteLabel(r.grade),r.published?'Freigegeben':r.grade!==null?'Entwurf':'Offen',r.feedback,r.xp].map(quote).join(';'))];
 lines.push('','Lernpfad-Fortschritt', ['Schüler/in','Level','XP','Pflichtstationen','Stationen gesamt','Versuche neu','Fehlversuche neu','Zeit geschätzt (s)','Bestwert %'].map(quote).join(';'),...(overview.progress||[]).map(p=>[(overview.students||[]).find(s=>s.id===p.student)?.name,p.level==='2plus'?'02+':p.level,p.xp,p.core,p.stations,p.attempts,p.wrong,p.duration??'',p.best??''].map(quote).join(';')),'','Gatterübungen',['Schüler/in','Gatter','Versuche','Bestwert %','Zeit geschätzt (s)'].map(quote).join(';'),...(overview.gate_practice||[]).map(g=>[(overview.students||[]).find(s=>s.id===g.student)?.name,g.gate,g.attempts,g.best??'',g.duration??''].map(quote).join(';')));
 const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='LogicWerkstatt_Kursuebersicht.csv';a.click();URL.revokeObjectURL(url);
}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const b=$('loginButton');b.disabled=true;say('loginStatus','Anmeldung läuft …');try{await window.TW.api('teacher/login',{email:$('email').value.trim(),password:$('password').value});await loadCourses()}catch(err){say('loginStatus',err.message||'Anmeldung fehlgeschlagen.','error')}finally{b.disabled=false}});
$('courseSelect').addEventListener('change',()=>{course=courses.find(c=>c.id===$('courseSelect').value)||null;fillCourse()});
$('settingsForm').addEventListener('submit',async e=>{e.preventDefault();if(!course)return;const b=e.submitter;b.disabled=true;say('settingsStatus','Speichern …');try{await window.TW.api('logic/manage',{course:course.id,code:$('courseCode').value.trim(),levels:currentLevels(),open:$('courseOpen').checked});await loadCourses(course.id);say('settingsStatus','Kurs gespeichert.','success')}catch(err){say('settingsStatus',err.message||'Kurs konnte nicht gespeichert werden.','error')}finally{b.disabled=false}});
$('createCourseForm').addEventListener('submit',async e=>{e.preventDefault();try{await window.TW.api('logic/createCourse',{title:$('newTitle').value.trim(),code:$('newCode').value.trim()});$('newTitle').value='';$('newCode').value='';await loadCourses();say('overviewStatus','Kurs angelegt.','success')}catch(err){say('overviewStatus',err.message||'Kurs konnte nicht angelegt werden.','error')}});
$('lessonForm').addEventListener('submit',async e=>{e.preventDefault();if(!course)return;const b=e.submitter;b.disabled=true;say('lessonStatus','Stunde wird angelegt …');try{const competencies=$('competencies').value.split(/\n|,/).map(x=>x.trim()).filter(Boolean).slice(0,12);await window.TW.api('logic/createLesson',{course:course.id,title:$('lessonTitle').value.trim(),date:$('lessonDate').value||null,level:Number($('lessonLevel').value),competencies,weight:Number($('lessonWeight').value||1)});$('lessonTitle').value='';await loadOverview();say('lessonStatus','Stunde angelegt. Öffne sie, wenn die Klasse starten soll.','success')}catch(err){say('lessonStatus',err.message||'Stunde konnte nicht angelegt werden.','error')}finally{b.disabled=false}});
$('refreshButton').onclick=loadOverview;$('exportButton').onclick=exportCsv;$('refreshFeedbackButton').onclick=()=>loadFeedback(false);$('closeReview').onclick=()=>{$('reviewPanel').classList.add('hidden');reviewContext=null};
$('allSolutionsButton').onclick=async()=>{if(!course){$('allSolutionsStatus').textContent='Wähle zuerst einen Kurs.';return}const button=$('allSolutionsButton'),root=$('allSolutions'),id=course.id;button.disabled=true;$('allSolutionsStatus').textContent='Lösungen werden geladen …';try{const d=await window.TW.api('logic/teacherMaterial',{course:id,activity:'all-levels'});if(course?.id!==id)return;root.replaceChildren();const make=(tag,txt)=>{const x=document.createElement(tag);x.textContent=txt;return x};const list=(root,lines)=>{const ul=make('ul','');lines.forEach(x=>ul.append(make('li',String(x))));root.append(ul)};const detail=(root,title)=>{const x=make('details','');x.className='card';x.append(make('summary',title));root.append(x);return x};const names={'1':'Logikgatter','2':'Schaltnetze','2plus':'100-Euro-Schaltung','3':'KV-Diagramme / Operation Lockdown','4':'Flipflops & Speicher'};for(const level of ['1','2','2plus','3','4']){const part=detail(root,'Level '+(level==='2plus'?'02+':'0'+level)+' · '+names[level]);(d.extra||[]).filter(x=>String(x.level)===level).forEach(x=>{part.append(make('h3',x.title));list(part,x.lines)});(d.training||[]).filter(x=>String(x.level)===level).forEach(x=>{const title={motor:'Maschinenfreigabe',irrigation:'Bewässerung',alarm:'Alarm',transfer:'Transfer','teacher-key':'Operation Lockdown'}[x.activity]||x.solution?.label||x.activity;const item=detail(part,title);if(x.answer_key) item.append(make('p','Wahrheitstabelle Y: '+x.answer_key.join(' · ')));Object.entries(x.solution||{}).forEach(([k,v])=>{if(k==='label'||k==='title')return;item.append(make('p',k+': '+(Array.isArray(v)?v.map(a=>Array.isArray(a)?a.join(', '):a).join(' | '):String(v))))})});const xp=(d.xp||[]).filter(x=>String(x.level)===level);if(xp.length){const item=detail(part,'Lernpfad · '+xp.length+' Fragen');xp.forEach(q=>{item.append(make('h3',q.question),make('p','Lösung: '+q.answer),make('p',q.explanation||''))})}const qs=(d.questions||[]).filter(x=>String(x.level)===level);if(qs.length){const item=detail(part,'Bewerteter Aufgabenpool · '+qs.length+' Fragen');qs.forEach(q=>{const answer=Array.isArray(q.choices)?q.choices.find(c=>typeof c==='object'&&String(c.id)===String(q.answer))?.label??q.answer:q.answer;item.append(make('h3',q.prompt),make('p','Lösung: '+(typeof answer==='object'?JSON.stringify(answer):String(answer))))})}}$('allSolutionsStatus').textContent='Lösungssammlung geladen.'}catch(e){$('allSolutionsStatus').textContent='Lösungen konnten nicht geladen werden: '+e.message}finally{button.disabled=false}};
$('lockdownSolutionButton').addEventListener('click',async()=>{const b=$('lockdownSolutionButton');if(!course){say('teacherMaterialStatus','Wähle zuerst einen Kurs.','error');return}b.disabled=true;say('teacherMaterialStatus','Musterlösung wird geladen …');try{const key=await window.TW.api('logic/teacherMaterial',{course:course.id,activity:'teacher-key'});const box=$('lockdownSolution');box.replaceChildren();const h=document.createElement('h3');h.textContent=key.title;box.append(h);const lines=['Minterme: Σm('+key.minterms.join(', ')+')',key.equation,'Gruppen: '+key.groups.join(' · '),'Schaltung: '+key.circuit.join(' → '),key.sequence];lines.forEach(text=>{const p=document.createElement('p');p.textContent=text;box.append(p)});const list=document.createElement('ol');(key.flow||[]).forEach(text=>{const li=document.createElement('li');li.textContent=text;list.append(li)});box.append(list);box.classList.remove('hidden');say('teacherMaterialStatus','Musterlösung geladen.','success')}catch(err){say('teacherMaterialStatus',err.message||'Musterlösung konnte nicht geladen werden.','error')}finally{b.disabled=false}});
$('saveDraft').onclick=()=>saveReview(false);$('publishGrade').onclick=()=>saveReview(true);$('withdrawGrade').onclick=async()=>{if(!reviewContext||!window.confirm('Freigabe dieser Note zurücknehmen?'))return;await saveReview(false)};
$('logoutButton').onclick=async()=>{$('allSolutions').replaceChildren();$('allSolutionsStatus').textContent='';window.TWQR?.clear();try{await window.TW.api('teacher/logout')}catch{}app.classList.add('hidden');loginPanel.classList.remove('hidden');$('password').value=''};
window.setInterval(()=>{if(course&&!app.classList.contains('hidden'))loadFeedback(true)},15000);
makeLevelChecks();
const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());$('lessonDate').value=d.toISOString().slice(0,10);
if(window.TW.cloud.hasSession())loadCourses().catch(e=>say('loginStatus',e.message||'Sitzung abgelaufen.','error'));
})();
