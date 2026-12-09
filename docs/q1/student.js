'use strict';
(() => {
const $=id=>document.getElementById(id), storageKey='logic:q1-course';
const login=$('loginPanel'), dashboard=$('dashboard'), status=$('loginStatus');
let courseId=localStorage.getItem(storageKey)||'', data=null, paused=false;
const linkedCode=$('courseCode').value.trim().toUpperCase();
const normalizeName=value=>String(value||'').trim().normalize('NFC').toLocaleLowerCase('de-DE');
function showLogin(){document.body.classList.remove('student-active');login.classList.remove('hidden');dashboard.classList.add('hidden')}
const levels=[
 {n:1,title:'Logikgatter',sub:'AND · OR · NOT · NAND · NOR · XOR · XNOR',href:'gatter.html',xp:0},
 {n:2,title:'Schaltnetze',sub:'Anforderung · Wahrheitstabelle · Gleichung · Schaltung',href:'anwendung.html',xp:1},
 {n:2,plus:true,title:'Die 100-Euro-Schaltung',sub:'KV-Blöcke · DNF · Kostenchallenge · 300 XP',href:'kv-budget.html',xp:0},
 {n:3,title:'KV-Diagramme',sub:'Operation Lockdown · Pakete · Minimierung',href:'lockdown/index.html',xp:2},
 {n:4,title:'Flipflops & Speicher',sub:'RS · D-Flipflop · Zustandsautomaten',href:'speicher.html',xp:3}
];
function say(el,msg,kind){el.textContent=msg;el.className='status'+(kind?' '+kind:'')}
function noteLabel(points){return ['6','5−','5','5+','4−','4','4+','3−','3','3+','2−','2','2+','1−','1','1+'][Number(points)]||'—'}
function mixedChoices(choices,level,station){
 const result=Array.isArray(choices)?choices.slice():[];
 if(result.length<2)return result;
 const participant=window.TW.cloud.participantKey()||'session';
 const key=[participant,courseId,level,station].join('|');
 let seed=2166136261;
 for(let i=0;i<key.length;i++)seed=Math.imul(seed^key.charCodeAt(i),16777619)>>>0;
 const next=()=>{seed=(seed+0x6D2B79F5)>>>0;let x=seed;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return((x^(x>>>14))>>>0)/4294967296};
 for(let i=result.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
 return result;
}
function renderLevels(){
 const root=$('levelCards');root.replaceChildren();
 levels.filter(l=>l.n!==4||(data.levels||[]).includes(4)).forEach(l=>{
  const enabled=(data.configuredLevels||data.levels||[]).includes(l.n),unlocked=(data.levels||[]).includes(l.n),a=document.createElement(unlocked?'a':'article');
  a.className='card cardlink';if(unlocked)a.href=l.href;
  const tag=document.createElement('span');tag.className='leveltag';tag.textContent='LEVEL 0'+l.n+(l.plus?'+':'')+(unlocked?' · FREI':enabled?' · NÄCHSTES LEVEL':' · GESPERRT');a.append(tag);
  const title=document.createElement('h3');title.textContent=l.title;a.append(title);
  const text=document.createElement('p');text.className='muted';text.textContent=l.sub;a.append(text);
  const push=document.createElement('strong');push.className='push';push.textContent=unlocked?(l.plus?(data.kvPlus?.done?'Bestanden · 300 XP':data.kvPlus?.attempts?'Weiter üben · Bestwert '+data.kvPlus.best+' %':'Mission starten · 300 XP'):'Training öffnen'):enabled?'Schließe zuerst den Kernpfad von Level 0'+String(l.n-1)+' ab':'Noch nicht für den Kurs freigegeben';a.append(push);root.append(a);
 });
}
function renderLessons(){
 const root=$('lessons');root.replaceChildren();
 const lessons=data.lessons||[], available=lessons.filter(l=>l.open&&(data.levels||[]).includes(l.level));
 const pending=available.filter(l=>!l.published&&!l.submitted).length;$('lessonCount').textContent=pending?'('+pending+' offen)':'('+available.length+')';$('lessonCount').classList.toggle('has-pending',pending>0);
 if(!available.length){const p=document.createElement('p');p.className='muted';p.textContent='Zurzeit ist keine bewertete Mission geöffnet. Deine Lehrkraft gibt sie hier frei.';root.append(p);return}
 available.forEach(l=>{
  const card=document.createElement('article');card.className='card';
  const tag=document.createElement('span');tag.className='leveltag';tag.textContent='LEVEL 0'+l.level;card.append(tag);
  const h=document.createElement('h3');h.textContent=l.title;card.append(h);
  const meta=document.createElement('p');meta.className='muted';meta.textContent=(l.date?new Date(l.date+'T12:00:00').toLocaleDateString('de-DE')+' · ':'')+(l.published?'Note freigegeben · weitere Versuche geschlossen':'Versuche: '+(l.attempts||0)+' · beste vollständige Abgabe zählt');card.append(meta);
  if(Array.isArray(l.competencies)&&l.competencies.length){const c=document.createElement('p');c.textContent=l.competencies.join(' · ');card.append(c)}
  if(l.published){const done=document.createElement('strong');done.className='good';done.textContent='Bewertet · Ergebnis siehe Notenbereich';card.append(done)}else{const b=document.createElement('button');b.type='button';b.textContent=l.submitted?'Weiterer Versuch':'Mission starten';b.onclick=()=>location.href='assessment.html?lesson='+encodeURIComponent(l.id);card.append(b)}root.append(card);
 });
}
function renderGrades(){
 const root=$('grades');root.replaceChildren();const arr=data.grades||[];$('gradeCount').textContent='('+arr.length+')';
 if(!arr.length){const p=document.createElement('p');p.className='muted';p.textContent='Noch keine Note freigegeben.';root.append(p);return}
 const table=document.createElement('div');table.className='tablewrap';const t=document.createElement('table');t.className='data';
 const head=t.insertRow();['Mission','Level','Note','Rückmeldung'].forEach(x=>{const th=document.createElement('th');th.textContent=x;head.append(th)});
 arr.forEach(g=>{const tr=t.insertRow();[g.lesson,'Level 0'+g.level,noteLabel(g.grade),g.feedback||''].forEach((v,i)=>{const td=tr.insertCell();td.textContent=v;if(i===2){td.className='good';td.style.fontWeight='900';td.style.fontSize='1.25rem'}})});
 table.append(t);root.append(table);
}
async function loadChallenge(){
 const root=$('challengeBox');root.replaceChildren();
 for(const level of data.levels||[]){
  for(let station=0;station<5;station++){
   const q=await window.TW.api('logic/xpQuestion',{level,station,course:courseId});
   if(q.done)continue;
   const tag=document.createElement('span');tag.className='leveltag';tag.textContent='LEVEL 0'+level+' · '+(['Discover','Training','Challenge','Deep Dive','Boss Mission'][station])+' · '+q.xp+' XP';
   let activeSeconds=0, lastTick=performance.now();const tick=setInterval(()=>{if(!root.contains(h)){clearInterval(tick);return}const now=performance.now();if(!document.hidden&&document.hasFocus())activeSeconds+=Math.min(2,(now-lastTick)/1000);lastTick=now},1000);
   const h=document.createElement('h3');h.textContent=q.question;
   root.append(tag,h);
   mixedChoices(q.choices,level,station).forEach(choice=>{const b=document.createElement('button');b.className='quiet';b.style.margin='6px 6px 0 0';b.textContent=choice;b.onclick=async()=>{b.disabled=true;try{const result=await window.TW.api('logic/xpAnswer',{level,station,answer:choice,course:courseId,seconds:Math.round(activeSeconds)});activeSeconds=0;if(!result.correct){b.disabled=false;const m=document.createElement('p');m.className='bad';m.textContent='Noch nicht richtig. Lies die Frage und versuche es erneut.';root.append(m);window.Q1Hints?.xp(level,station,false,m);return}window.Q1Hints?.xp(level,station,true,null);const m=document.createElement('p');m.className='good';m.textContent=result.awarded?'+'+result.xp+' XP · '+(result.explanation||'Mission geschafft!'):'Diese Lernmission ist bereits in deinem Fortschritt gespeichert.';root.append(m);await refresh()}catch(e){b.disabled=false;say(status,e.message||'Die Mission konnte nicht gespeichert werden.','error')}};root.append(b)});
   const hint=document.createElement('p');hint.className='muted';hint.textContent=station<3?'Kernpfad':'Wahlmission · freiwillige Vertiefung';root.append(hint);return;
  }
 }
 const done=document.createElement('p');done.className='good';done.textContent='Alle Lernmissionen der freigeschalteten Level sind abgeschlossen. Du kannst deine Simulationen weiter trainieren.';root.append(done);
}
function render(){
 $('welcome').textContent='Willkommen, '+data.student.name;
 $('courseTitle').textContent=data.course.title+' · Kurscode '+data.course.code;
 $('xpTotal').textContent=String(data.xp||0);
 const max=Math.max(1,(data.levels||[]).length*800+((data.levels||[]).includes(1)?175:0)+((data.levels||[]).includes(2)?300:0)),pct=Math.min(100,(data.xp||0)/max*100);
 $('xpFill').style.width=pct+'%';$('xpCaption').textContent=(data.xp||0)+' / '+max+' Kurs-XP';
 const badges=$('badges');badges.replaceChildren();
 const earned=new Set(data.badges||[]);
 [['Signalstarter',150],['Schaltungsprofi',500],['Logic-Champion',1200]].forEach(([name,threshold])=>{const b=document.createElement('span');b.className='badge'+(earned.has(name)?'':' locked');b.textContent=(earned.has(name)?'✦ ':'◇ ')+name+(earned.has(name)?'':' · '+threshold+' XP');badges.append(b)});
 renderLessons();renderLevels();renderGrades();loadChallenge().catch(e=>{const p=document.createElement('p');p.className='bad';p.textContent='XP-Mission konnte nicht geladen werden: '+(e.message||'Verbindung fehlgeschlagen.');$('challengeBox').replaceChildren(p)});
}
async function refresh(){
 if(!courseId||!window.TW.cloud.hasSession()||paused){showLogin();return}
 try{data=await window.TW.api('logic/studentDashboard',{course:courseId});if(linkedCode&&linkedCode!==String(data.course.code).toUpperCase()&&!$('loginForm').dataset.joined){showLogin();$('studentName').value=data.student.name;say(status,'Dieser Link führt zu einem anderen Kurs. Bestätige deinen Namen, um ihm beizutreten.','');return}login.classList.add('hidden');dashboard.classList.remove('hidden');document.body.classList.add('student-active');render()}
 catch(e){if(e.status===401||e.status===403||String(e.message).includes('NOT_JOINED')){courseId='';localStorage.removeItem(storageKey);document.body.classList.remove('student-active');login.classList.remove('hidden');dashboard.classList.add('hidden');say(status,'Melde dich bitte mit deinem Vornamen und dem Kurscode an.','')}else {showLogin();say(status,e.message||'Deine Daten konnten nicht geladen werden.','error')}}
}
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();const button=$('joinButton');button.disabled=true;say(status,'Anmeldung wird geprüft …');
 try{
  const name=$('studentName').value.trim(),code=$('courseCode').value.trim().toUpperCase();
  if(data&&window.TW.cloud.hasSession()&&String(data.course.code).toUpperCase()===code){if(normalizeName(name)!==normalizeName(data.student.name)){say(status,'Auf diesem Gerät ist ein anderer Schülerzugang gespeichert. Gib deinen eigenen gespeicherten Namen ein oder wende dich an die Lehrkraft.','error');return}paused=false;$('loginForm').dataset.joined='1';await refresh();return}
  const result=await window.TW.api('logic/join',{name,code});
  if(!result||!result.ok){say(status,result?.message||'Kurscode oder Vorname stimmt nicht.','error');return}
  courseId=result.course.id;localStorage.setItem(storageKey,courseId);if(normalizeName(name)!==normalizeName(result.student?.name)){say(status,'Für diesen Browser existiert bereits ein anderer Zugang. Bitte verwende deinen gespeicherten Namen.','error');return}paused=false;$('loginForm').dataset.joined='1';say(status,'Du bist im Kurs.','success');await refresh()
 }catch(err){say(status,err.message||'Anmeldung fehlgeschlagen. Prüfe deine Verbindung.','error')}
 finally{button.disabled=false}
});
$('pauseButton').addEventListener('click',()=>{if(!data)return;paused=true;$('studentName').value='';$('courseCode').value=data.course.code;$('loginForm').dataset.joined='1';showLogin();say(status,'Dein Zugang bleibt in diesem Browser gespeichert. Gib deinen Namen ein, um weiterzumachen.','');$('studentName').focus()});
$('logoutButton').addEventListener('click',async()=>{if(!confirm('Nur auf gemeinsam genutzten Geräten sicher abmelden. Danach ist die Wiederherstellung des bisherigen Zugangs ohne Hilfe der Lehrkraft nicht garantiert. Wirklich abmelden?'))return;try{await window.TW.api('student/logout')}catch(e){alert('Abmeldung fehlgeschlagen: '+(e.message||'Bitte erneut versuchen.'));return}courseId='';data=null;paused=false;localStorage.removeItem(storageKey);$('studentName').value='';delete $('loginForm').dataset.joined;showLogin();say(status,'Du wurdest sicher abgemeldet.','success')});
if(linkedCode&&!courseId){$('studentName').focus()}
if(new URLSearchParams(location.search).get('login')==='1')say(status,'Melde dich an, um das angeforderte Level zu öffnen.');
refresh();
})();
