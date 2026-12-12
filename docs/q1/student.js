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
function levelArt(l){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 280 105');svg.setAttribute('aria-hidden','true');svg.classList.add('q1-level-art');
 const base='<rect width="280" height="105" rx="8" fill="#eaf1ec"/><g stroke="#426653" stroke-width="2" fill="none" stroke-linejoin="round">';
 const end='</g>';
 if(l.plus)svg.innerHTML=base+'<path d="M22 30H116M22 43H116M22 56H116M22 69H116M116 24V76M160 53H251"/><rect x="116" y="24" width="44" height="52" fill="#fff"/><path d="M145 87H236" stroke="#28805c" stroke-width="5"/></g><text x="20" y="19" font-size="12" fill="#426653">56 Leitungen</text><text x="127" y="56" font-size="15" fill="#174d36">≥1</text><text x="178" y="42" font-size="23" font-weight="700" fill="#174d36">100 €</text><text x="178" y="70" font-size="12" fill="#426653">Zielkosten</text>';
 else if(l.n===3){let s=base;for(let r=0;r<4;r++)for(let k=0;k<4;k++)s+='<rect x="'+(80+k*29)+'" y="'+(7+r*22)+'" width="29" height="22" fill="'+((r<2||k===1)?'#c2e3cd':'#fff')+'"/>';s+='<rect x="81" y="8" width="114" height="42" rx="9" stroke="#268857" stroke-width="3"/><rect x="110" y="8" width="27" height="86" rx="8" stroke="#cc8b2d" stroke-width="3"/>'+end;svg.innerHTML=s;}
 else if(l.n===2)svg.innerHTML=base+'<path d="M14 30H62M14 69H62M112 50H150V35H178M14 86H163V69H178M228 52H264"/><rect x="62" y="20" width="50" height="59" fill="#fff"/><rect x="178" y="25" width="50" height="54" fill="#fff"/><circle cx="264" cy="52" r="8" fill="#68b77d"/>'+end+'<text x="82" y="56" font-size="19" fill="#174d36">&amp;</text><text x="191" y="56" font-size="18" fill="#174d36">≥1</text>';
 else svg.innerHTML=base+'<path d="M20 30H103" stroke="#28905e" stroke-width="4"/><path d="M20 74H103" stroke="#c76767" stroke-width="4"/><rect x="103" y="15" width="74" height="74" fill="#fff"/><path d="M177 52H254" stroke="#28905e" stroke-width="4"/>'+end+'<text x="132" y="60" font-size="24" fill="#174d36">≥1</text><text x="19" y="22" font-size="12" fill="#174d36">A = 1</text><text x="19" y="95" font-size="12" fill="#174d36">B = 0</text><text x="230" y="44" font-size="12" fill="#174d36">Y = 1</text>';
 return svg;
}
function renderLevels(){
 const root=$('levelCards');root.replaceChildren();
 levels.filter(l=>l.n!==4||(data.levels||[]).includes(4)).forEach(l=>{
  const enabled=(data.configuredLevels||data.levels||[]).includes(l.n),unlocked=(data.levels||[]).includes(l.n)&&(!l.plus||data.trainingReady?.['2']!==false),a=document.createElement(unlocked?'a':'article');
  a.className='card cardlink';if(unlocked)a.href=l.href;
  const tag=document.createElement('span');tag.className='leveltag';tag.textContent='LEVEL 0'+l.n+(l.plus?'+':'')+(unlocked?' · FREI':enabled?' · 🔒 NÄCHSTES LEVEL':' · 🔒 GESPERRT');a.append(tag,levelArt(l));
  const title=document.createElement('h3');title.textContent=l.title;a.append(title);
  const text=document.createElement('p');text.className='muted';text.textContent=l.sub;a.append(text);
  const push=document.createElement('strong');push.className='push';push.textContent=unlocked?(l.plus?(data.kvPlus?.done?'Bestanden · 300 XP':data.kvPlus?.attempts?'Weiter üben · Bestwert '+data.kvPlus.best+' %':'Mission starten · 300 XP'):'Training öffnen'):enabled?(l.plus&&(data.levels||[]).includes(2)?'Zuerst das Training in Level 02 bestehen':'Schließe zuerst den Kernpfad von Level 0'+String(l.n-1)+' ab'):'Noch nicht für den Kurs freigegeben';a.append(push);root.append(a);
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
  if(!l.published&&data.trainingReady?.[String(l.level)]===false){const p=document.createElement('p');p.className='muted';p.textContent='🔒 Zuerst das Training dieses Levels bestehen.';card.append(p)}else if(l.published){const done=document.createElement('strong');done.className='good';done.textContent='Bewertet · Ergebnis siehe Notenbereich';card.append(done)}else{const b=document.createElement('button');b.type='button';b.textContent=l.submitted?'Weiterer Versuch':'Mission starten';b.onclick=()=>location.href='assessment.html?lesson='+encodeURIComponent(l.id);card.append(b)}root.append(card);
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
 const p=document.createElement('p');p.className='muted';p.textContent='Trainiere im jeweiligen Level. Ab 80 % und nach Bearbeitung aller Trainingsaufgaben werden die XP-Missionen dort nacheinander freigeschaltet.';
 root.append(p);
 const a=document.createElement('a');a.href='#levels';a.className='button quiet';a.textContent='Zum Training und Lernpfad ↑';root.append(a);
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
