'use strict';
(()=>{
const $=TW.$,api=TW.api,role=document.body.dataset.role,phases=['Projektidee','Planung','Material & Kosten','Konstruktion','Erprobung','Dokumentation'],caps=[10,15,10,30,20,15];
const tasks=[
'Beschreibe dein Projekt: Welches Problem löst es? Welche Energieform wird aufgenommen und in welche Energieform wird sie umgewandelt? Zeichne eine erste Skizze und formuliere dein Ziel.',
'Erstelle eine beschriftete Konstruktionsskizze mit Maßen. Erkläre das Funktionsprinzip, die Energieumwandlung und die Reihenfolge deiner Arbeitsschritte. Kläre offene Fragen vor dem Bau.',
'Liste Materialien, Bauteile, Stückzahlen, Werkzeuge und geschätzte Kosten auf. Begründe deine Auswahl und nenne wichtige Sicherheitsregeln. Elektrische Versuche nur mit freigegebener Kleinspannung und nach Anweisung der Lehrkraft.',
'Dokumentiere deine Arbeitsschritte und Veränderungen gegenüber der Planung. Begründe technische Entscheidungen. Achte auf saubere Verarbeitung, Stabilität, Funktion und sicheres Arbeiten. Das fertige Werkstück wird durch die Lehrkraft begutachtet.',
'Plane mindestens drei sinnvolle Funktionsprüfungen. Halte Bedingungen und Ergebnisse fest, z. B. Fahrstrecke, Drehzahl oder Ausgangsspannung, soweit messbar. Erkläre Fehler und dokumentiere mindestens eine Verbesserung.',
'Stelle dein fertiges Werkstück und die Energieumwandlung verständlich vor. Bewerte Zielerreichung, Wirkungsweise, Grenzen und Verbesserungsmöglichkeiten. Reflektiere deinen eigenen Arbeitsprozess.'
];
const rubric=['Ziel, eigene Idee, Energieumwandlung (10)','Skizze, Maße, Funktionsprinzip, Arbeitsplanung (15)','Vollständigkeit, sinnvolle Auswahl, Kosten und Sicherheit (10)','Funktion (12), Verarbeitung (8), Stabilität/Sicherheit (5), selbstständige Umsetzung (5)','Prüfplanung, nachvollziehbare Ergebnisse, Optimierung (20)','Vollständigkeit, Fachsprache, Reflexion und Präsentation (15)'];
const blank=()=>({title:'',type:'',notes:Array(6).fill(''),done:Array(6).fill(false)});
const el=(tag,txt,cls)=>{let x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x};
const msg=t=>$('status').textContent=t;
const note=n=>n>=90?1:n>=75?2:n>=60?3:n>=45?4:n>=20?5:6;
const complete=p=>p.every(x=>Number.isInteger(x));
const sum=p=>p.reduce((a,b)=>a+(b??0),0);
const done=s=>s.done.filter(Boolean).length;
const escapeText=t=>String(t??'');
let dirty=false,busy=false;
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
function photoCard(p,remove){const box=el('div',null,'photo-card'),im=el('img');im.alt=p.caption||'Werkstückfoto';im.src='data:image/jpeg;base64,'+p.jpeg;box.append(im,el('div',p.caption||'Ohne Beschreibung','small'));if(remove){const b=el('button','Foto löschen','secondary');b.onclick=()=>remove(p.id);box.append(b)}return box}
function student(){
 let d=null,s=blank(),phase=0,timer=null,conflict=false,photoBusy=false,starting=false,resuming=false,lastResume=0;
 const retry=el('button','Verbindung erneut versuchen','secondary');retry.type='button';retry.hidden=true;$('status').after(retry);retry.onclick=()=>start();$('logout').hidden=true;

 const key=()=> 'tw70:wp:'+d.id;
 const dashboard=el('section',null,'station wp-dashboard');
 dashboard.setAttribute('aria-label','Dein Projekt-Dashboard');
 const heading=el('h2','Dein Projekt auf einen Blick');
 const overview=el('p','','wp-overview');
 const cards=el('div',null,'wp-status-grid');
 const focus=el('div',null,'wp-focus');
 dashboard.append(heading,overview,cards,focus);
 $('workspace').prepend(dashboard);
 const style=el('style');style.textContent=`
.wp-dashboard .wp-overview{margin:0 0 10px;color:#42564d;font-size:14px}
.wp-dashboard .wp-status-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}
.wp-dashboard .wp-step{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;white-space:normal;overflow-wrap:anywhere;min-height:64px;text-align:left;background:#f4f6f5;color:#34443d;border:1px solid #d5ded8;border-radius:9px;padding:8px;font-size:13px;font-weight:600;line-height:1.25}
.wp-dashboard .wp-step small{font-size:11px;font-weight:500;line-height:1.3}
.wp-dashboard .wp-step[data-status="done"]{background:#e8f5eb;color:#195c39;border-color:#94c6a2}
.wp-dashboard .wp-step[data-status="prepared"]{background:#fff7e2;color:#68480d;border-color:#e4ca85}
.wp-dashboard .wp-step[aria-current="step"]{outline:2px solid #17634a;outline-offset:1px}
.wp-dashboard .wp-focus{background:#eef5ef;border:1px solid #c9ded0;border-radius:9px;margin-top:10px;padding:10px 12px;color:#183d2e;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.wp-dashboard .wp-focus strong{display:block;font-size:15px}.wp-dashboard .wp-focus p{margin:4px 0;font-size:13px;line-height:1.45}
.wp-dashboard .wp-focus button{margin-left:auto;white-space:normal}
@media(max-width:900px){.wp-dashboard .wp-status-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:480px){.wp-dashboard .wp-status-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.wp-dashboard .wp-focus button{margin-left:0;width:100%}}
`;document.head.append(style);
 function goToPhase(i){if(photoBusy)return;phase=i;draw();$('phaseTitle').scrollIntoView({block:'start',behavior:'smooth'})}
 function renderDashboard(){
   const n=done(s),hasSketch=d.photos.some(p=>/skizze|zeichnung|konstruktion/i.test(p.caption||'')||p.phase===1),hasMaterial=!!s.notes[2].trim()||d.photos.some(p=>p.phase===2||/materialliste/i.test(p.caption||''));
   overview.textContent=n+' von 6 Phasen abgeschlossen · '+(6-n)+' offen. Hinterlegte Entwürfe sind vorbereitet, aber noch nicht automatisch abgeschlossen.';
   cards.replaceChildren();
   for(let i=0;i<6;i++){
     const prepared=!!s.notes[i].trim()||d.photos.some(p=>p.phase===i),b=el('button',null,'wp-step');
     b.type='button';b.dataset.status=s.done[i]?'done':prepared?'prepared':'open';if(i===phase)b.setAttribute('aria-current','step');
     b.append(el('span',(i+1)+'. '+phases[i]),el('small',s.done[i]?'✓ Abgeschlossen':prepared?'● Vorbereitet / prüfen':'○ Noch offen'));b.onclick=()=>goToPhase(i);cards.append(b);
   }
   const copy=el('div');let next=s.done.findIndex(v=>!v);
   if(n===6){copy.append(el('strong','Alle sechs Phasen als abgeschlossen markiert'),el('p','Prüfe deine Dokumentation und besprich das Ergebnis mit deiner Lehrkraft.'));focus.replaceChildren(copy);return}
   let lines=[];
   if(new Date()<new Date('2026-12-09T00:00:00+01:00'))lines.push('Auftrag für Dienstag, 08.12.: Aktualisiert die gemeinsame Materialliste, prüft den Bestand, ergänzt Mengen und Maße und ladet die aktualisierte Liste als Foto in Phase 3 hoch.');
   if(!s.title.trim())lines.push('Projektidee und Titel festlegen.');
   if(!hasSketch&&!s.done[1])lines.push('Beschriftete Skizze mit Maßen erstellen oder als Foto hinzufügen.');
   if(!hasMaterial)lines.push('Materialliste mit Mengen und Maßen erstellen.');
   if(!s.done[2]){lines.push('Materialliste mit der Sammlung im Technikraum abgleichen: vorhanden / fehlt / unklar. Mengen, Maße und passende Bauteile ergänzen. Fehlendes mit der Lehrkraft absprechen.');next=hasMaterial?2:(!s.title.trim()?0:2)}
   else if(!s.done[1])next=1;
   if(/solarauto/i.test(s.title+' '+s.type)&&!s.done[2])lines.push('Beim Solarauto besonders Räder, Achsen, Chassis und Antrieb prüfen.');
   if(/klimagerät|heiz|thermo/i.test(s.title+' '+s.type)&&!s.done[3])lines.push('Wärmequelle, Stromversorgung und Sicherheit vor dem Bau mit der Lehrkraft klären.');
   if(!lines.length)lines.push(tasks[next]);
   copy.append(el('strong','Dein nächster Auftrag'),...lines.map(t=>el('p',t)));
   const action=el('button','Weiter zu '+phases[next]);action.type='button';action.onclick=()=>goToPhase(next);focus.replaceChildren(copy,action);
 }

 function cache(){try{localStorage.setItem(key(),JSON.stringify({state:s,revision:d.revision,dirty}));return true}catch{return false}}
 function progress(){const n=done(s);$('progress').textContent=n+' / 6 Phasen abgeschlossen';$('bar').style.width=n/6*100+'%';for(const [i,b] of [...$('phases').children].entries()){b.textContent=(s.done[i]?'✓ ':('0'+(i+1)+' · '))+phases[i];b.setAttribute('aria-pressed',String(i===phase))}renderDashboard()}
 function draw(){ $('title').value=s.title;if(s.type&&![...$('type').options].some(o=>o.value===s.type))$('type').append(new Option(s.type,s.type));$('type').value=s.type;$('phaseTitle').textContent=(phase+1)+' · '+phases[phase];$('phaseTask').textContent=tasks[phase]+(phase===2&&new Date()<new Date('2026-12-09T00:00:00+01:00')?'\n\nAuftrag Dienstag, 08.12.: Materialliste aktualisieren, vorhandene / fehlende / unklare Teile kennzeichnen, Mengen und Maße ergänzen. Aktualisierte Liste als Foto hochladen und Textliste entsprechend anpassen.':'');$('notes').value=s.notes[phase];$('done').checked=s.done[phase];$('photos').replaceChildren(...d.photos.filter(p=>p.phase===phase).map(p=>photoCard(p,removePhoto)));progress();grade();}
 function grade(){const g=d.published;$('myGrade').textContent=g?g.total+'/100 Punkte · Note '+g.note+'\n'+g.feedback:'Noch nicht freigegeben.';$('myGrade').style.whiteSpace='pre-wrap'}
 function capture(){s.title=$('title').value;s.type=$('type').value;s.notes[phase]=$('notes').value;s.done[phase]=$('done').checked&&!!s.title.trim()&&!!s.notes[phase].trim();if(!s.title.trim())s.done.fill(false);$('done').checked=s.done[phase];dirty=true;const ok=cache();progress();msg((conflict?'Versionskonflikt · bitte Projektmappe sichern und neu laden':'Änderungen werden gespeichert …')+(ok?'':' · lokaler Zwischenspeicher nicht verfügbar'));clearTimeout(timer);timer=setTimeout(save,750)}
 async function save(){if(!d||conflict)return false;if(busy)return false;if(!dirty)return true;busy=true;const snapshot=JSON.parse(JSON.stringify(s));try{d.revision=await api('wp/save',{state:snapshot,revision:d.revision});dirty=JSON.stringify(snapshot)!==JSON.stringify(s);cache();msg(dirty?'Weitere Änderungen warten':'Gespeichert · '+new Date().toLocaleTimeString('de-DE'));return !dirty}catch(e){if(e.status===409)conflict=true;msg(e.message+' · Projektmappe lokal sichern');cache();return false}finally{busy=false;if(dirty&&!conflict){clearTimeout(timer);timer=setTimeout(save,5000)}}}
 async function flush(){while(busy)await new Promise(r=>setTimeout(r,80));return await save()}
 function lock(v){for(const id of ['title','type','notes','done','addPhoto','save','logout'])$(id).disabled=v;for(const b of $('phases').children)b.disabled=v;for(const b of dashboard.querySelectorAll('button'))b.disabled=v}
 async function compress(file){if(!file||file.size>25*1024*1024)throw Error('Bitte ein Bild bis 25 MB wählen.');const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();let scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas'),ctx=c.getContext('2d');for(let i=0;i<8;i++){c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',Math.max(.45,.82-i*.06));const b=data.split(',')[1];if(b&&b.length<=238000)return b;scale*=.8}throw Error('Foto zu groß. Bitte kleineres Bild auswählen.')}catch(e){throw Error('Foto konnte nicht verarbeitet werden. Bitte JPEG oder PNG verwenden.')}finally{URL.revokeObjectURL(url)}}
 async function photoAction(action){if(conflict||photoBusy)return;photoBusy=true;lock(true);try{if(!await flush())throw Error('Bitte zuerst die Projektmappe erfolgreich speichern.');busy=true;const old=JSON.stringify(s);d.revision=await action(d.revision);const fresh=await api('wp/detail');d=fresh;s=JSON.parse(old);dirty=false;cache();draw();msg('Fotoänderung gespeichert.')}catch(e){if(e.status===409)conflict=true;msg(e.message+' · bei unklarer Übertragung Seite neu laden.')}finally{busy=false;photoBusy=false;lock(false)}}
 function removePhoto(id){if(confirm('Foto endgültig löschen?'))photoAction(revision=>api('wp/photoDelete',{id,revision}))}
 $('addPhoto').onclick=()=>{const file=$('photoFile').files[0],caption=$('caption').value,ph=phase;if(!file){msg('Bitte zuerst ein Bild auswählen.');return}if(d.photos.length>=6){msg('Maximal sechs Fotos pro Projekt.');return}photoAction(async revision=>{const jpeg=await compress(file);const v=await api('wp/photoAdd',{phase:ph,caption,jpeg,revision});$('photoFile').value='';$('caption').value='';return v})};
 $('save').onclick=flush;['title','type','notes','done'].forEach(id=>$(id).addEventListener('input',capture));
 $('report').onclick=()=>{if(!d)return;TW.download('EnergieWerkstatt-Projektmappe.txt',[d.name,s.title,s.type,...phases.flatMap((p,i)=>['\n'+p+(s.done[i]?' (abgeschlossen)':''),s.notes[i],...d.photos.filter(f=>f.phase===i).map(f=>'Foto: '+f.caption)]),'\nFreigegebene Bewertung: '+(d.published?d.published.total+'/100 · Note '+d.published.note+' · '+d.published.feedback:'–')].join('\n'))};
 $('gradeRefresh').onclick=async()=>{try{const fresh=await api('wp/detail');d.published=fresh.published;grade()}catch(e){msg(e.message)}};
 $('logout').onclick=async()=>{if(!confirm('Auf diesem Gerät bleibst du normalerweise angemeldet. Wirklich abmelden und lokale Projektmappe entfernen? Bei einer erneuten Anmeldung kann eine neue Projektmappe entstehen. Bei einem Gerätewechsel bitte zuerst deine Lehrkraft fragen.'))return;if(dirty&&!await flush()&&!confirm('Nicht übertragene Änderungen gehen verloren. Trotzdem abmelden?'))return;try{await api('student/logout');if(d)localStorage.removeItem(key());dirty=false;location.replace('./')}catch(e){msg(e.message)}};
 async function start(){
  if(starting||d)return;starting=true;retry.hidden=true;msg('Deine bestehende Anmeldung wird geprüft …');
  try{
   if(!TW.cloud.hasSession()){location.replace('./');return}
   if(await api('student/module')!=='energie'){location.replace('./');return}
   d=await api('wp/detail');if(!d?.id||!d.state){d=null;throw Error('Projektmappe nicht gefunden. Bitte Lehrkraft fragen.')}
   s=d.state;try{const l=JSON.parse(localStorage.getItem(key())||'null');if(l?.dirty){if(JSON.stringify(l.state)===JSON.stringify(d.state)){dirty=false;cache()}else if(l.revision===d.revision){s=l.state;dirty=true}else{conflict=true;s=l.state;dirty=true}}}catch{}
   $('who').textContent=d.name+' · angemeldet';$('logout').hidden=false;$('phases').replaceChildren();for(let i=0;i<6;i++){const b=el('button');b.type='button';b.onclick=()=>{phase=i;draw()};$('phases').append(b)}
   $('workspace').hidden=false;draw();msg(conflict?'Versionskonflikt · lokale Projektmappe sichern, bevor du neu lädst.':'Projektmappe geladen · du bleibst auf diesem Gerät angemeldet.');
   void TW.cloud.rememberDevice?.();if(dirty&&!conflict)save()
  }catch(e){msg((e.message||'Verbindung fehlgeschlagen.')+' · Bitte erneut versuchen, nicht neu registrieren.');retry.hidden=false}
  finally{starting=false}
 }
 async function resume(){
  if(!TW.cloud.hasSession()||document.hidden||starting||resuming||busy||photoBusy)return;
  if(!d){await start();return}
  if(Date.now()-lastResume<20000)return;lastResume=Date.now();resuming=true;
  try{await TW.cloud.resumeSession?.();if(dirty&&!conflict)await save()}
  catch(e){if(!busy)msg(e.message+' · Deine lokale Projektmappe bleibt erhalten.')}
  finally{resuming=false}
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void resume()});
 window.addEventListener('online',()=>void resume());
 window.addEventListener('pageshow',e=>{if(e.persisted)void resume()});
 start();
}
function teacher(){
 let courses=[],course=null,rows=[],detail=null,points=[],rev=0,request=0,feedback='';
 const find=id=>rows.find(r=>r.id===id);
 let currentTab='projects';
 const materials=TW.wpMaterial&&$('materialPanel')?TW.wpMaterial.mount({host:$('materialPanel'),openStudent:id=>open(id),refresh:()=>refresh()}):null;
 function setTab(tab){currentTab=tab;$('overview').hidden=tab!=='projects';$('detail').hidden=tab!=='detail';if($('materialPanel'))$('materialPanel').hidden=tab!=='material';if($('tabProjects'))$('tabProjects').setAttribute('aria-pressed',String(tab!=='material'));if($('tabMaterial'))$('tabMaterial').setAttribute('aria-pressed',String(tab==='material'));if(tab==='material'&&materials&&course)materials.update(course,rows)}
 function switchTab(tab){if(!leave())return;dirty=false;detail=null;setTab(tab);if(tab==='material')refresh()}
 if($('tabProjects'))$('tabProjects').onclick=()=>switchTab('projects');
 if($('tabMaterial'))$('tabMaterial').onclick=()=>switchTab('material');
 const status=r=>r.published?(r.published.project_revision!==r.revision||r.draft?.revision&&JSON.stringify(r.draft.points)!==JSON.stringify(r.published.points)||r.draft?.feedback!==r.published.feedback?'Erneut prüfen':'Freigegeben'):'Offen / Entwurf';
 function leave(){return !busy&&!materials?.isSaving()&&(!dirty||confirm('Nicht gespeicherte Bewertung verwerfen?'))}
 async function select(id){if(!leave())return;const c=courses.find(x=>x.id===id);if(!c)return;if(c.module!=='energie'){dirty=false;location.href='./?course='+encodeURIComponent(id);return}request++;course=c;rows=[];TW.cloud.setCourse(c.id);detail=null;dirty=false;setTab('projects');render();$('courseSelect').value=c.id;$('code').textContent='Kurscode: '+c.code+' · '+(c.is_open?'Offen':'Geschlossen');window.TWQR?.setCourse(c,'../schueler/index.html','code');$('close').textContent=c.is_open?'Kurs schließen':'Kurs öffnen';setTab('projects');await refresh()}
 async function load(preferred){courses=await api('teacher/courses');$('courseSelect').replaceChildren(...courses.map(c=>new Option(c.title+(c.module==='energie'?' · WP1':' · EF'),c.id)));const c=courses.find(c=>c.id===preferred)||courses.find(c=>c.module==='energie')||courses[0];if(!c){location.replace('./');return}await select(c.id)}
 function assessment(r){return TW.wpOverview.assess(r,TW.wpAIReview?.getSuggestion(course.id,r))}
 function render(){
  const q=$('search').value.trim().toLowerCase(),sort=$('wpSort')?.value||'name',filter=$('wpFilter')?.value||'';
  const all=rows.map(r=>({r,a:assessment(r)}));
  $('total').textContent=rows.length;$('finished').textContent=rows.filter(r=>done(r.state)===6).length;$('pending').textContent=rows.filter(r=>status(r)!=='Freigegeben').length;
  $('wpRated').textContent=all.filter(x=>x.a.coverage>0).length+'/'+rows.length;
  const items=all.filter(({r,a})=>(r.name+' '+r.state.title+' '+r.state.type).toLowerCase().includes(q)&&(!filter||(filter==='unrated'?!a.coverage:filter==='partial'?a.coverage>0&&a.coverage<100:filter==='rated'?a.coverage===100:filter==='stale'?a.stale:true)));
  items.sort((x,y)=>(sort==='grade'?(y.a.percent??-1)-(x.a.percent??-1):sort==='progress'?done(y.r.state)-done(x.r.state):sort==='coverage'?y.a.coverage-x.a.coverage:0)||x.r.name.localeCompare(y.r.name,'de'));
  const body=$('rows');body.replaceChildren();
  for(const {r,a} of items){
   const tr=el('tr'),cell=(txt,cls)=>{const td=el('td',txt,cls);tr.append(td);return td};
   const name=cell(null,'wp-name'),b=el('button',r.name,'grade-name');b.type='button';b.onclick=()=>open(r.id);b.title='Projektmappe öffnen';name.append(b);
   cell(r.state.title||r.state.type||'–','wp-project');
   const p=cell(null,'wp-progress'),n=done(r.state),track=el('div',null,'wp-progress-track'),bar=el('span');bar.style.width=n/6*100+'%';track.append(bar);p.append(el('span',n+'/6'),track,el('small',(r.photo_count||0)+' Fotos'));
   for(const phase of a.parts)cell().append(TW.wpOverview.phaseButton(phase,i=>open(r.id,i)));
   cell().append(TW.wpOverview.suggestionCell(a));
   const final=cell(null,'wp-final'),published=r.published;final.append(el('strong',published?'Note '+published.note:'–'));if(published)final.append(el('small',published.total+'/100 P.'),el('small',published.project_revision===r.revision?'freigegeben':'alter Stand'));else final.append(el('small','nicht freigegeben'));
   const state=status(r);cell(null,'wp-status').append(el('span',state,'grade-pill '+(state==='Freigegeben'?'good':state==='Erneut prüfen'?'warn':'')));
   body.append(tr)
  }
  if(!body.children.length){const tr=el('tr'),td=el('td','Noch keine passenden Projekte.');td.colSpan=12;tr.append(td);body.append(tr)}
 }

 async function refresh(){if(!course)return;const id=++request,c=course.id;try{const out=await api('wp/list');if(id!==request||course.id!==c)return;rows=out;render();if(materials)materials.update(course,rows);if(detail){const r=find(detail.id);if(!r||r.revision!==detail.revision||(r.draft?.revision??0)!==rev)$('detailStatus').textContent='Daten geändert. Bitte zur Übersicht zurückkehren und Projekt erneut öffnen.'}msg('Live · '+new Date().toLocaleTimeString('de-DE'))}catch(e){msg(e.message)}}
 function preview(){const n=sum(points);$('preview').textContent=n+'/100 Punkte · '+(complete(points)?'Note '+note(n):'Bewertung noch offen');$('publish').disabled=!complete(points)||busy}
 async function open(id,phaseIndex=null){if(!leave())return;try{const c=course.id;const d=await api('wp/detail',{id});if(course.id!==c||!leave())return;detail=d;points=d.draft?.points?.slice()||Array(6).fill(null);rev=d.draft?.revision??0;feedback=d.draft?.feedback||'';dirty=false;$('detailTitle').textContent=d.name+' · '+(d.state.title||'Noch kein Projekttitel');$('detailStatus').textContent=(d.published?'Zuletzt freigegeben: '+d.published.total+'/100 · Note '+d.published.note:'Noch nicht freigegeben')+(d.draft&&d.draft.project_revision!==d.revision?' · Entwurf bitte erneut prüfen':'');$('feedback').value=feedback;$('withdraw').disabled=!d.published;const root=$('detailBody');root.replaceChildren();for(let i=0;i<6;i++){const sec=el('section',null,'grade-section');sec.append(el('h3',(i+1)+' · '+phases[i]+' · max. '+caps[i]+' P.'),el('p',d.state.notes[i]||'Noch keine Dokumentation.','grade-response'),el('p',rubric[i],'small'));const photos=el('div',null,'photo-grid');photos.append(...d.photos.filter(p=>p.phase===i).map(p=>photoCard(p)));sec.append(photos);const lab=el('label','Punkte: ','field'),sel=el('select');sel.append(new Option('Offen',''),...Array.from({length:caps[i]+1},(_,x)=>new Option(x+' / '+caps[i],String(x))));sel.value=points[i]==null?'':String(points[i]);sel.onchange=()=>{points[i]=sel.value===''?null:Number(sel.value);dirty=true;preview()};lab.append(sel);const suggestion=el('div',null,'ai-inline');suggestion.dataset.phase=String(i);suggestion.append(el('strong','KI-Vorschlag: noch offen'));sec.append(suggestion,lab);root.append(sec)}if(TW.wpAIReview&&$('wpAiHost'))TW.wpAIReview.mount({host:$('wpAiHost'),detail:d,courseId:c,names:rows.map(r=>r.name),isCurrent:()=>detail===d&&course?.id===c&&find(d.id)?.revision===d.revision&&!busy,showSuggestions:out=>{if(detail!==d||course?.id!==c)return;for(const area of root.querySelectorAll('.ai-inline')){const i=Number(area.dataset.phase);area.replaceChildren();if(!out){area.append(el('strong','KI-Vorschlag: noch offen'));continue}const p=TW.wpAIReview.phaseSummary(out,i);area.append(el('strong',p.maximum?'KI-Vorschlag: '+p.points+' / '+p.maximum+' belegbare Punkte':'KI-Vorschlag: nicht beurteilbar'));if(!p.full)area.append(el('p','Weitere Kriterien offen – durch Lehrkraft prüfen. Keine automatische Nullwertung.','small'));for(const [j,item] of out.phases[i].criteria.entries()){const line=el('p',out.criteria[i][j]+': '+(item.points===null?'offen':item.points+' / '+out.limits[i][j]+' P.')+' – '+item.reason,'small');area.append(line)}if(p.full){const b=el('button','Geprüften Vorschlag übernehmen','secondary');b.type='button';b.onclick=()=>{if(detail!==d||course?.id!==c||find(d.id)?.revision!==d.revision||busy){alert('Projektstand geändert. Bitte neu öffnen.');return}if(!confirm('Geprüften KI-Vorschlag von '+p.points+' Punkten in den Entwurf übernehmen?'))return;const sel=root.querySelectorAll('select')[i];sel.value=String(p.points);sel.dispatchEvent(new Event('change'))};area.append(b)}}render()},applyPhase:(i,p)=>{const selects=$('detailBody').querySelectorAll('select');if(!selects[i])return;selects[i].value=String(p);selects[i].dispatchEvent(new Event('change'));},appendFeedback:t=>{const f=$('feedback'),old=f.value;const merged=(old?old+'\n\n':'')+t;if(merged.length>4000){alert('Rückmeldung wäre zu lang. Bitte Hinweise einzeln übernehmen.');return}if(old&&!confirm('KI-Hinweise an die bestehende Rückmeldung anhängen?'))return;f.value=merged;f.dispatchEvent(new Event('input'))}});setTab('detail');preview();if(Number.isInteger(phaseIndex)&&phaseIndex>=0&&phaseIndex<6){const sec=root.querySelectorAll('.grade-section')[phaseIndex];if(sec){sec.classList.add('wp-graded-phase');sec.scrollIntoView({block:'start',behavior:'smooth'})}}else $('detail').scrollIntoView()}catch(e){msg(e.message)}}
 async function grade(publish){if(!detail||busy)return;if(publish&&!confirm('Bewertung für den Schüler freigeben?'))return;busy=true;const id=detail.id;const controls=[$('feedback'),...$('detailBody').querySelectorAll('select'),$('draft'),$('publish'),$('withdraw'),$('deleteStudent'),$('back'),$('courseSelect')];controls.forEach(b=>b.disabled=true);try{const out=await api('wp/grade',{id,points:points.slice(),feedback:$('feedback').value,projectRevision:detail.revision,revision:rev,publish});rev=out.revision;detail.published=out.published;dirty=false;$('detailStatus').textContent=publish?'Bewertung freigegeben.':'Entwurf gespeichert.';await refresh()}catch(e){$('detailStatus').textContent=e.message}finally{busy=false;controls.forEach(b=>b.disabled=false);$('withdraw').disabled=!detail?.published;preview()}}
 async function action(fn){if(busy)return;try{await fn()}catch(e){msg(e.message)}}
 $('courseSelect').onchange=()=>{const id=$('courseSelect').value;if(!leave()){$('courseSelect').value=course.id;return}select(id)};
 $('create').onsubmit=e=>{e.preventDefault();if(!leave())return;action(async()=>{const c=await api('teacher/create',{title:$('courseName').value,module:$('module').value});$('courseName').value='';dirty=false;await load(c.id)})};
 $('copyCode').onclick=()=>action(async()=>{await navigator.clipboard.writeText(course.code);msg('Kurscode kopiert.')});
 $('editCode').onclick=async()=>{
 if(!course||!leave())return;
 const value=prompt('Eigenen Kurscode eingeben. Der bisherige Code gilt danach nicht mehr.',course.code);
 if(value===null)return;
 const code=value.trim(),status=$('courseCodeStatus'),button=$('editCode');
 if(!code||code.length>100||/[\u0000-\u001f\u007f]/.test(code)){status.textContent='Bitte einen nicht leeren Code mit maximal 100 Zeichen eingeben.';return;}
 const id=course.id;
 button.disabled=true;status.textContent='Kurscode wird gespeichert …';
 try{await api('teacher/setCode',{code});await load(id);status.textContent='Kurscode gespeichert. Die QR-Anmeldung ist aktualisiert.';}
 catch(e){status.textContent='Kurscode konnte nicht geändert werden: '+e.message;}
 finally{button.disabled=false;}
 };
 $('rotate').onclick=()=>{if(leave()&&confirm('Kurscode erneuern?'))action(async()=>{await api('teacher/rotate',{});dirty=false;await load(course.id)})};
 $('close').onclick=()=>{if(leave())action(async()=>{await api('teacher/close',{open:!course.is_open});dirty=false;await load(course.id)})};
 $('deleteCourse').onclick=()=>{if(leave()&&confirm('Kurs und alle Projekte, Fotos und Bewertungen endgültig löschen?'))action(async()=>{await api('teacher/deleteCourse');dirty=false;await load()})};
 $('search').oninput=render;if($('wpSort'))$('wpSort').onchange=render;if($('wpFilter'))$('wpFilter').onchange=render;$('refresh').onclick=refresh;$('feedback').oninput=()=>{dirty=true;feedback=$('feedback').value};$('draft').onclick=()=>grade(false);$('publish').onclick=()=>grade(true);
 $('withdraw').onclick=()=>{if(detail&&leave()&&confirm('Freigabe zurückziehen?'))action(async()=>{await api('wp/withdraw',{id:detail.id,revision:rev});const id=detail.id;dirty=false;await refresh();await open(id)})};
 $('deleteStudent').onclick=()=>{if(detail&&leave()&&confirm('Schülerdatensatz samt Projekt, Fotos und Bewertung löschen?'))action(async()=>{await api('teacher/delete',{id:detail.id});dirty=false;detail=null;setTab('projects');await refresh()})};
 $('back').onclick=()=>{if(leave()){dirty=false;detail=null;setTab('projects');refresh()}};
 $('logout').onclick=()=>{if(leave()&&(!materials?.hasUnsaved()||confirm('Ungespeicherte Einkaufsplanung verwerfen und abmelden?')))action(async()=>{await api('teacher/logout');window.TWQR?.clear();materials?.clear();TW.wpAIReview?.clear();dirty=false;location.replace('./')})};
 function courseExport(){return [['Name','Projekt','Fortschritt',...phases,'Vorschlag Punkte','Beurteilbar (max. 100)','Notenvorschlag (vorläufig)','Freigegebene Note','Status'],...rows.map(r=>{const a=assessment(r);return [r.name,r.state.title||r.state.type,done(r.state)+'/6',...a.parts.map(p=>p.points===null?'':p.points+'/'+p.max+' ('+p.source+')'),a.coverage?a.total:'',a.coverage||'',a.grade??'',r.published?.note??'',status(r)]})]}
 function singleExport(){return [['Schüler',detail.name],['Projekt',detail.state.title],['Status','Aktuelle Bewertung / Entwurf'],['Phase','Dokumentation','Punkte','Maximum'],...phases.map((p,i)=>[p,detail.state.notes[i],points[i],caps[i]]),['Gesamt',sum(points),100],['Note',complete(points)?note(sum(points)):'Offen'],['Feedback',$('feedback').value],['Fotos (Anzahl / Beschreibungen)',detail.photos.length,detail.photos.map(p=>p.caption).join(' · ')],['Freigabe',detail.published?detail.published.total+'/100 · Note '+detail.published.note:'–']]}
 $('excel').onclick=()=>TW.exportGrade.xlsx('EnergieWerkstatt-Kurs.xlsx',courseExport());$('pdf').onclick=()=>TW.exportGrade.print('EnergieWerkstatt · '+course.title,courseExport());$('singleExcel').onclick=()=>TW.exportGrade.xlsx('EnergieWerkstatt-Einzelbewertung.xlsx',singleExport());$('singlePdf').onclick=()=>TW.exportGrade.print('EnergieWerkstatt · '+detail.name,singleExport());
 setInterval(()=>{if(course&&!document.hidden)refresh()},5000);
 (async()=>{try{await load(new URLSearchParams(location.search).get('course'));$('workspace').hidden=false;$('who').textContent='Lehrkräftebereich'}catch(e){if(e.status===401||e.status===403)location.replace('./'+location.search);else msg(e.message)}})()
}
if(role==='student')student();else teacher();
})();
