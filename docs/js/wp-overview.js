'use strict';
(()=>{
const caps=[10,15,10,30,20,15],labels=['Idee','Planung','Material','Bau','Erprobung','Doku'],names=['Projektidee','Planung & Skizze','Material & Kosten','Konstruktion & Bau','Erprobung & Optimierung','Dokumentation & Reflexion'];
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const quality=p=>p==null?'unrated':p>=75?'good':p>=60?'medium':p>=45?'weak':'poor';
const grade=p=>p==null?null:p>=90?1:p>=75?2:p>=60?3:p>=45?4:p>=20?5:6;
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
function assess(row,ai){
 const current=g=>g&&g.project_revision===row.revision;
 const draft=current(row.draft)?row.draft:null,pub=current(row.published)?row.published:null;
 const parts=caps.map((cap,i)=>{
  const d=draft?.points?.[i],p=pub?.points?.[i];let points=null,max=0,source='';
  if(valid(d,cap)){points=d;max=cap;source='Entwurf'}
  else if(valid(p,cap)){points=p;max=cap;source='Freigabe'}
  else if(ai&&window.TW.wpAIReview){
   const a=window.TW.wpAIReview.phaseSummary(ai,i);
   if(Number.isInteger(a.maximum)&&a.maximum>0&&a.maximum<=cap&&valid(a.points,a.maximum)){points=a.points;max=a.maximum;source='KI'}
  }
  return {i,cap,points,max,source,done:!!row.state?.done?.[i],percent:max?points/max*100:null}
 });
 const total=parts.reduce((n,p)=>n+(p.points??0),0),coverage=parts.reduce((n,p)=>n+p.max,0),percent=coverage?total/coverage*100:null;
 return {parts,total,coverage,percent,grade:grade(percent),usesAI:parts.some(p=>p.source==='KI'),stale:!!((row.draft&&!current(row.draft))||(row.published&&!current(row.published)))};
}
function phaseButton(p,onOpen){
 const b=el('button',null,'wp-phase quality-'+quality(p.percent)+(p.done?' done':' unfinished'));b.type='button';
 b.append(el('span',p.points===null?'–':p.points+'/'+p.max+(p.max<p.cap?'*':''),'wp-phase-points'),el('small',(p.done?'✓ ':'')+(p.source||'offen')));
 const msg=names[p.i]+': '+(p.points===null?'unbewertet':p.points+' von '+p.max+' beurteilbaren Punkten, maximal '+p.cap+'; '+p.source)+(p.done?'; als abgeschlossen markiert':'')+'. Details öffnen.';
 b.title=msg;b.setAttribute('aria-label',msg);b.onclick=()=>onOpen(p.i);return b
}
function suggestionCell(a){
 const c=el('div',null,'wp-suggestion quality-'+quality(a.percent));
 c.append(el('strong',a.grade===null?'–':'Note '+a.grade),el('small',a.coverage?a.total+'/'+a.coverage+' P. · '+Math.round(a.percent)+' %':'Keine Bewertung'),el('small',a.coverage?(a.coverage<100?'vorläufig · '+a.coverage+'/100 beurteilt':a.usesAI?'KI / Entwurf · prüfen':'100/100 beurteilt'):'Nachweise prüfen'));
 c.title='Notenvorschlag aus aktuell beurteilbaren Punkten; fehlende Leistungen werden nicht mit null bewertet. Keine automatische Note.';
 return c
}
window.TW.wpOverview={caps,labels,names,quality,grade,assess,phaseButton,suggestionCell};
})();