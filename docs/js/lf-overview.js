(function lfOverview(TW){
'use strict';
const E=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const thresholds=[20,30,40,45,50,55,60,65,70,75,80,85,90,95,98];
const gradeLabels=['6','5−','5','5+','4−','4','4+','3−','3','3+','2−','2','2+','1−','1','1+'];
const gradeLabel=p=>p===null?'–':gradeLabels[thresholds.filter(t=>p+1e-8>=t).length];
const quality=p=>p===null?{key:'unrated',label:'Noch nicht bewertet'}:p+1e-8>=75?{key:'good',label:'Gut'}:p+1e-8>=60?{key:'medium',label:'Mittel'}:p+1e-8>=45?{key:'weak',label:'Schwach'}:{key:'poor',label:'Schlecht'};
const count=x=>Math.max(0,Number(x)||0);
const completed=(s,id)=>id===8?s.readyForReview===true:Array.isArray(s.completed)&&s.completed.includes(id);
function metrics(item,levels){
 const s=item.state||{},current=Math.min(8,Math.max(1,Number(s.activeLevel)||1));
 let qTotal=0,aTotal=0,done=0,points=0,max=0;
 const parts=levels.map(l=>{
  const id=l.id,a=s.applications?.[id],q=count(s.attempts?.[id]),ap=count(a?.attempts),finished=completed(s,id);
  qTotal+=q;aTotal+=ap;done+=Number(finished);
  const started=finished||q>0||ap>0||Object.keys(s.answers||{}).some(k=>k.startsWith('l'+id+'q'))||!!a;
  const assessed=q>0||ap>0||finished;
  let p=null;
  if(assessed){
   const task=TW.lineApplications.build(id,item.seed||item.id);
   const correct=l.questions.filter((question,i)=>s.answers?.['l'+id+'q'+(i+1)]===question.correct).length;
   const ac=task.fields.filter(f=>TW.lineApplications.clean(f,a?.values?.[f.key])===task.expected[f.key]).length;
   const reason=String(a?.reason||(id===8?s.reflection:'')||'').trim();
   const r=TW.lfReason.assess(task,reason);
   // Rubric check is only an estimate, never a saved grade.
   const checks=r.matched.length+r.issues.length;
   const manual=item.competency?.reviews?.[id];const reasonPoints=manual?.reason===reason?Number(manual.points):reason&&checks?Math.round(5*r.matched.length/checks*2)/2:0;
   const penalty=Math.min(4,Math.max(0,q-1)*.5+Math.max(0,ap-1)*.5);
   p=Math.max(0,correct/l.questions.length*5+ac/task.fields.length*10+reasonPoints-penalty);
   points+=p;max+=20;
  }
  return {id,title:l.title,q,ap,finished,started,p};
 });
 const any=parts.some(p=>p.started);
 const bonus=item.feedback?.reviewed_at?Math.max(0,Math.min(5,Number(item.feedback.points)||0)):0;
 const bonusApplied=done===8?bonus:0;
 const pct=max?Math.min(100,(points+bonusApplied)/max*100):null;
 return {current:any?current:null,done,qTotal,aTotal,parts,bonus,bonusApplied,pct,np:pct===null?null:thresholds.filter(t=>pct+1e-8>=t).length,points,max};
}
const sRetake=(item,id)=>item.state?.retakes?.[id];
function cells(item,levels){
 const m=metrics(item,levels),name=E('td',item.name,'tw-lf-name');
 const active=E('td',m.done===8?'Abgeschlossen':m.current===null?'Noch nicht begonnen':'M'+m.current,'tw-lf-active');
 if(m.current!==null&&m.done!==8)active.append(E('small',levels.find(l=>l.id===m.current)?.title||''));
 const path=E('td'),grid=E('div',undefined,'tw-lf-segments');
 for(const p of m.parts){
  const pct=p.p===null?null:p.p/20*100,band=quality(pct);
  const seg=E('button',String(p.id)+(p.finished?' ✓':''), 'tw-lf-segment quality-'+band.key+(!p.finished&&p.started?' unfinished':'')+(m.current===p.id&&m.done!==8?' current':''));
  seg.type='button';seg.onclick=()=>openMission(item,levels,p.id,seg);seg.dataset.mission=String(p.id);seg.title='Mission '+p.id+' · '+p.title+' · '+band.label+(pct===null?'':' · '+gradeLabel(pct)+' ('+Math.round(pct)+' %)')+' · '+(p.finished?'Abgeschlossen':p.started?'In Bearbeitung':'Nicht begonnen')+' · Wissen '+p.q+' / Anwendung '+p.ap+' Versuche';seg.setAttribute('aria-label',seg.title);seg.append(E('small',p.started?'W'+p.q+' · A'+p.ap:'–'));if(sRetake(item,p.id)?.draft){seg.classList.add('tw-retake-active');seg.title+=' · Wiederholung läuft';}grid.append(seg);
 }path.append(grid,E('small',m.done+'/8 abgeschlossen','tw-lf-progress'));
 const attempts=E('td',String(m.qTotal+m.aTotal),'tw-lf-attempts');attempts.append(E('small','W '+m.qTotal+' · A '+m.aTotal));
 const grade=E('td',gradeLabel(m.pct),'tw-lf-grade');if(m.pct!==null)grade.append(E('small',Math.round(m.pct)+' % · '+m.max/20+' M.'));
 if(item.feedback&&TW.efFeedback){const b=TW.efFeedback.rowButton(item);if(b)grade.append(b);}
 return {m,cells:[name,active,path,attempts,grade]};
}
let activeDialog=null;
function closeMission(){if(activeDialog){activeDialog.close();}}
function openMission(item,levels,id,trigger){
 closeMission();
 const l=levels.find(x=>x.id===id);if(!l)return;
 const s=item.state||{},a=s.applications?.[id],m=metrics(item,levels).parts.find(p=>p.id===id),task=TW.lineApplications.build(id,item.seed||item.id);
 const d=E('dialog',undefined,'tw-mission-dialog'),head=E('div',undefined,'tw-mission-head'),title=E('h2',item.name+' · Mission '+id+' – '+l.title),close=E('button','Schließen','secondary');
 close.type='button';close.onclick=()=>d.close();head.append(title,close);d.append(head);
 d.append(E('p',(m.finished?'Abgeschlossen':m.started?'Begonnen':'Noch nicht begonnen')+' · Wissenscheck: '+m.q+' Versuche · Anwendung: '+m.ap+' Versuche · Notenvorschlag: '+gradeLabel(m.p===null?null:m.p/20*100)+(m.p===null?'':' · '+quality(m.p/20*100).label+' · '+Math.round(m.p/20*100)+' % · '+Number(m.p.toFixed(2)).toLocaleString('de-DE')+'/20 P.')+(!m.finished&&m.p!==null?' (laufender Stand)':''),'tw-mission-summary'));
 const qs=E('section');qs.append(E('h3','Wissenscheck – gespeicherte Antworten'));
 for(const [i,q] of l.questions.entries()){
  const v=s.answers?.['l'+id+'q'+(i+1)],answered=Number.isInteger(v)&&typeof q.choices[v]==='string',ok=answered&&v===q.correct;
  const row=E('div',undefined,'tw-mission-answer '+(answered?(ok?'good':'bad'):'neutral'));
  row.append(E('strong',(i+1)+'. '+q.q),E('p','Schülerantwort: '+(answered?q.choices[v]:'Noch nicht beantwortet')),E('p','Erwartet: '+q.choices[q.correct]));qs.append(row);
 }d.append(qs);
 const app=E('section');app.append(E('h3','Anwendung · '+task.title+' · Variante '+task.variant),E('p',task.caseText));
 for(const f of task.fields){
  const v=a?.values?.[f.key],present=v!==undefined&&v!==null&&String(v).trim()!=='',ok=present&&TW.lineApplications.clean(f,v)===task.expected[f.key];
  const row=E('div',undefined,'tw-mission-answer '+(present?(ok?'good':'bad'):'neutral'));
  row.append(E('strong',f.label),E('p','Schülereingabe: '+(present?TW.lineApplications.labelValue(f,v):'Noch keine Eingabe')),E('p','Erwartet: '+TW.lineApplications.labelValue(f,task.expected[f.key])));app.append(row);
 }d.append(app);
 const reason=E('section');reason.append(E('h3','Begründung'),E('p',task.reason),E('p',a?.reason||'Noch keine Begründung gespeichert.','tw-mission-text'));
 if(a?.reason){const r=TW.lfReason.assess(task,a.reason);reason.append(E('p',r.ok?'Stichwortprüfung: erwartete Aspekte erkannt.':'Stichwortprüfung: '+r.issues.join(' · ')));if(r.cautions?.length)reason.append(E('p','Mögliche fachliche Widersprüche (manuell prüfen): '+r.cautions.join(' · ')));if(item.courseId&&TW.efCompetency)reason.append(TW.efCompetency.reviewControl(item,id,a.reason,item.courseId,null));}
 if(id===8&&s.reflection&&s.reflection!==a?.reason)reason.append(E('h3','Zusätzlicher Sicherheitscheck'),E('p',s.reflection,'tw-mission-text'));d.append(reason);
 const ret=sRetake(item,id);
 if(ret){const section=E('section');section.append(E('h3','Wiederholungen · '+ret.count+' Neustarts'));
 for(const [key,label] of [['draft','Laufende Wiederholung'],['last','Letzte abgeschlossene Wiederholung'],['previous','Vorherige gewertete Fassung']]){
 const attempt=ret[key];if(!attempt)continue;const det=E('details');det.append(E('summary',label));const p=metrics({...item,state:attempt,competency:null,feedback:null},levels).parts.find(x=>x.id===id);det.append(E('p','Wissen: '+p.q+' · Anwendung: '+p.ap+' · '+(p.p===null?'noch unbewertet':gradeLabel(p.p/20*100)+' · '+p.p.toFixed(2)+'/20 P.')));
 for(const [i,q] of l.questions.entries()){const v=attempt.answers?.['l'+id+'q'+(i+1)];det.append(E('p',q.q+' — '+(Number.isInteger(v)?q.choices[v]:'offen')))}
 for(const field of task.fields){const value=attempt.applications?.[id]?.values?.[field.key];det.append(E('p',field.label+' — '+(value===undefined?'offen':TW.lineApplications.labelValue(field,value))))}
 det.append(E('p',attempt.applications?.[id]?.reason||'Keine Begründung','tw-mission-text'));section.append(det)}
 d.append(section);}
 if(item.courseId&&TW.efMissionAccess){const b=E('button','Mission '+id+' vorzeitig freischalten','secondary');b.type='button';b.onclick=()=>TW.efMissionAccess.grant(item,id,b);d.append(b);}
 d.append(E('p','Angezeigt werden die gewertete Fassung sowie die zuletzt gespeicherte Wiederholung. Nicht jeder einzelne frühere Prüfversuch wird gespeichert.','small'));
 d.addEventListener('close',()=>{if(activeDialog===d)activeDialog=null;d.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
 document.body.append(d);activeDialog=d;d.showModal();
}
TW.lfOverview={metrics,cells,gradeLabel,quality,closeMission,legend:'Leistungsampel: Grün = gut (ab 75 %, 1+ bis 2−), Gelb = mittel (60 bis unter 75 %, 3+ bis 3−), Orange = schwach (45 bis unter 60 %, 4+ bis 4−), Rot = schlecht (unter 45 %, 5+ bis 6). Grau = noch nicht bewertet. Haken = abgeschlossen, gestrichelter Rand = in Bearbeitung, dunkler Rahmen = zuletzt geöffnete Mission. Farben laufender Missionen sind vorläufig. W = Wissenscheck, A = Anwendung. Notenvorschlag: bisher geprüfte oder abgeschlossene Missionen, je 20 P. (5 Wissen, 10 Anwendung, 5 geschätzte Begründung; −0,5 je zusätzlichem Versuch, max. −4). Ungeprüfte Teile zählen dabei als offen bzw. 0 P.; keine Note ohne Prüfversuch oder Abschluss. Noten 1+ bis 6 nach dem bestehenden Linienfolger-Notenschlüssel (1+ ab 98 %, 1 ab 95 %, 1− ab 90 %, 2+ ab 85 %, 2 ab 80 %, 2− ab 75 %, 3+ ab 70 %, 3 ab 65 %, 3− ab 60 %, 4+ ab 55 %, 4 ab 50 %, 4− ab 45 %, 5+ ab 40 %, 5 ab 30 %, 5− ab 20 %, darunter 6). Klick auf eine Mission öffnet ihre gespeicherten Antworten. Feedback: bis zu 5 von der Lehrkraft vergebene Zusatzpunkte, nach Abschluss aller acht Missionen auf die 160 Basispunkte angerechnet (maximal 100 %). Die einzelnen Missionsfarben bleiben unverändert. Textprüfung ist vorläufig; keine automatische Notenfreigabe.'};
})(window.TW);
