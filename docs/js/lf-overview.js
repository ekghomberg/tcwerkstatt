(function lfOverview(TW){
'use strict';
const E=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const thresholds=[20,30,40,45,50,55,60,65,70,75,80,85,90,95,98];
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
   const task=TW.lineApplications.build(id,item.id);
   const correct=l.questions.filter((question,i)=>s.answers?.['l'+id+'q'+(i+1)]===question.correct).length;
   const ac=task.fields.filter(f=>TW.lineApplications.clean(f,a?.values?.[f.key])===task.expected[f.key]).length;
   const reason=String(a?.reason||(id===8?s.reflection:'')||'').trim();
   const r=TW.lfReason.assess(task,reason);
   // Rubric check is only an estimate, never a saved grade.
   const checks=r.matched.length+r.issues.length;
   const reasonPoints=reason&&checks?Math.round(5*r.matched.length/checks*2)/2:0;
   const penalty=Math.min(4,Math.max(0,q-1)*.5+Math.max(0,ap-1)*.5);
   p=Math.max(0,correct/l.questions.length*5+ac/task.fields.length*10+reasonPoints-penalty);
   points+=p;max+=20;
  }
  return {id,title:l.title,q,ap,finished,started,p};
 });
 const any=parts.some(p=>p.started);
 const pct=max?points/max*100:null;
 return {current:any?current:null,done,qTotal,aTotal,parts,pct,np:pct===null?null:thresholds.filter(t=>pct+1e-8>=t).length,points,max};
}
function cells(item,levels){
 const m=metrics(item,levels),name=E('td',item.name,'tw-lf-name');
 const active=E('td',m.done===8?'Abgeschlossen':m.current===null?'Noch nicht begonnen':'M'+m.current,'tw-lf-active');
 if(m.current!==null&&m.done!==8)active.append(E('small',levels.find(l=>l.id===m.current)?.title||''));
 const path=E('td'),grid=E('div',undefined,'tw-lf-segments');
 for(const p of m.parts){
  const seg=E('span',String(p.id), 'tw-lf-segment '+(p.finished?'done':p.started?'started':'waiting')+(m.current===p.id&&m.done!==8?' current':''));
  seg.title='Mission '+p.id+' · '+p.title+' · Wissen '+p.q+' / Anwendung '+p.ap+' Versuche';seg.setAttribute('aria-label',seg.title);grid.append(seg);
 }path.append(grid,E('small',m.done+'/8 abgeschlossen'));
 const attempts=E('td',String(m.qTotal+m.aTotal),'tw-lf-attempts');attempts.append(E('small','W '+m.qTotal+' · A '+m.aTotal));
 const grade=E('td',m.np===null?'–':m.np+' NP','tw-lf-grade');if(m.pct!==null)grade.append(E('small',Math.round(m.pct)+' % · '+m.max/20+' M.'));
 return {m,cells:[name,active,path,attempts,grade]};
}
TW.lfOverview={metrics,cells,legend:'Grün = abgeschlossen · Gelb = begonnen · Rahmen = zuletzt geöffnete Mission. W = Wissenscheck, A = Anwendung. Notenvorschlag: bisher geprüfte oder abgeschlossene Missionen, je 20 P. (5 Wissen, 10 Anwendung, 5 geschätzte Begründung; −0,5 je zusätzlichem Versuch, max. −4). Ungeprüfte Teile zählen dabei als offen bzw. 0 P.; keine Note ohne Prüfversuch oder Abschluss. 0–15 NP nach dem Linienfolger-Notenschlüssel. Textprüfung ist vorläufig; keine automatische Notenfreigabe.'};
})(window.TW);
