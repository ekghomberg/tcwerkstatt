'use strict';
(()=>{
const phaseNames=['Projektidee','Planung','Material & Kosten','Konstruktion','Erprobung','Dokumentation'];
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,action)=>{const b=el('button',text,'secondary');b.type='button';b.onclick=action;return b};
const css=el('style');css.textContent='.wp-ai{border:1px solid #b5cfc4;border-radius:12px;padding:14px;background:#f2f8f5;margin:12px 0}.wp-ai summary{font-weight:750;cursor:pointer}.wp-ai textarea{width:100%;margin:4px 0 8px;box-sizing:border-box}.wp-ai .ai-photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.wp-ai .ai-photo{border:1px solid #c5d5cc;background:white;padding:8px;border-radius:8px;min-width:0}.wp-ai canvas{width:100%;height:auto;max-height:300px;object-fit:contain;touch-action:none;display:block;background:white}.wp-ai .ai-result{background:white;border:1px solid #c5d5cc;border-radius:9px;padding:10px;margin:9px 0}.wp-ai .ai-result p{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0}.wp-ai .ai-criterion{padding:9px 0;border-bottom:1px solid #e1e9e4}.wp-ai .ai-status{font-weight:650;white-space:pre-wrap}';css.textContent+='.wp-ai.ai-overview h3{margin:0 0 7px}.ai-score-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0}.ai-score{background:#fff;border:1px solid #c5d5cc;border-radius:8px;padding:9px;min-width:0}.ai-score strong,.ai-score small{display:block;overflow-wrap:anywhere}.ai-score-num{font-size:17px;font-weight:700;color:#17634a;margin:5px 0}.ai-inline{background:#eef5ef;border:1px solid #c9ded0;border-radius:8px;padding:9px;margin:8px 0}.ai-inline p{margin:4px 0}.ai-inline button{margin-top:5px}@media(max-width:700px){.ai-score-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}';document.head.append(css);
const cache=new Map();
const keyOf=(courseId,d)=>courseId+':'+d.id+':'+d.revision;
const phaseSummary=(out,i)=>{const cs=out.phases[i].criteria;return {points:cs.reduce((n,c)=>n+(c.points??0),0),maximum:cs.reduce((n,c,j)=>n+(c.points===null?0:out.limits[i][j]),0),full:cs.every(c=>c.points!==null)}};
function getSuggestion(courseId,d){return cache.get(keyOf(courseId,d))||null}
function mount({host,detail,courseId,names,isCurrent,applyPhase,appendFeedback,showSuggestions,getPoints}){
 const key=keyOf(courseId,detail);
 host.replaceChildren();
 const summary=el('section',null,'wp-ai ai-overview');
 summary.append(el('h3','KI-Punktvorschläge je Projektphase'));
 const startButton=btn('KI-Punktvorschläge berechnen',()=>{panel.open=true;panel.scrollIntoView({block:'start',behavior:'smooth'});check()});summary.append(startButton);
 const scoreGrid=el('div',null,'ai-score-grid'),scoreStatus=el('p','Noch keine KI-Analyse für diesen Projektstand.','ai-status');
 const all=btn('Alle vollständigen Vorschläge in Entwurf übernehmen',()=>{
   const out=cache.get(key);if(!out||!isCurrent())return;
   const available=out.phases.map((_,i)=>({i,...phaseSummary(out,i)})).filter(p=>p.full);
   if(!available.length)return;
   if(!confirm('Geprüfte KI-Vorschläge für '+available.length+' vollständig beurteilbare Phasen übernehmen? Vorhandene Punkte in diesen Phasen werden ersetzt. Keine automatische Speicherung oder Freigabe.'))return;
   for(const p of available)applyPhase(p.i,p.points)
 });
 all.disabled=true;summary.append(scoreStatus,scoreGrid,all);host.append(summary);
 function updateSummary(out){
  scoreGrid.replaceChildren();
  for(let i=0;i<6;i++){const c=el('div',null,'ai-score'),p=out?phaseSummary(out,i):null;c.append(el('strong',phaseNames[i]),el('div',p?(p.maximum?p.points+' / '+p.maximum+' P.':'Nicht beurteilbar'):'–','ai-score-num'),el('small',p?(p.full?'Vollständiger Vorschlag':p.maximum?'Teilvorschlag · Rest offen':'Nachweise fehlen'):'Noch nicht analysiert'));scoreGrid.append(c)}
  const ps=out?out.phases.map((_,i)=>phaseSummary(out,i)):[];
  scoreStatus.textContent=out?'KI-Empfehlung: '+ps.reduce((a,p)=>a+p.points,0)+' / '+ps.reduce((a,p)=>a+p.maximum,0)+' belegbare Punkte (100 insgesamt). Keine Note.':'Noch keine KI-Analyse für diesen Projektstand.';
  all.disabled=!out||!ps.some(p=>p.full);showSuggestions?.(out)
 }
 updateSummary(cache.get(key)||null);
 const panel=el('details',null,'wp-ai');host.append(panel);
 panel.append(el('summary','✦ Unterlagen prüfen und KI-Analyse starten'));
 const intro=el('p','Echte KI-Analyse durch einen externen KI-Dienst. Prüfe die anonymisierte Vorschau vor dem Senden. Nur ausgewählte Unterlagen werden übermittelt; keine automatische Note oder Freigabe.','small');panel.append(intro);
 panel.open=!cache.has(key);
 const status=el('p','KI-Verfügbarkeit wird geprüft …','ai-status');status.setAttribute('role','status');panel.append(status);
 const body=el('div');body.hidden=true;panel.append(body);
 const escapeRx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const tokens=[...new Set((names||[]).flatMap(n=>[n,...String(n).split(/\s+/)]).filter(n=>typeof n==='string'&&n.trim().length>=2))].sort((a,b)=>b.length-a.length);
 const redact=s=>{let v=String(s||'');for(const n of tokens)v=v.replace(new RegExp('(^|[^\\p{L}\\p{N}])'+escapeRx(n)+'(?=$|[^\\p{L}\\p{N}])','giu'),'$1[Name entfernt]');return v.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[E-Mail entfernt]').replace(/https?:\/\/[^\s]+/g,'[Link entfernt]')};
 function field(parent,label,value,max,rows){const l=el('label',label,'field'),t=el('textarea');t.value=value;t.maxLength=max;t.rows=rows;l.append(t);parent.append(l);return t}
 const title=field(body,'Anonymisierter Projekttitel',redact(detail.state.title).slice(0,80),80,2);
 const fields=phaseNames.map((n,i)=>field(body,n+' · Vorschau / bei Bedarf schwärzen',redact(detail.state.notes[i]).slice(0,4000),4000,3));
 const obs=field(body,'Eigene Beobachtung (optional, ohne Namen; praktische/individuelle Leistungen nur mit Belegen)','',2000,3);
 body.append(el('h3','Skizzen und Fotos (optional, maximal 3)'),el('p','Wähle nur geeignete technische Unterlagen aus. Ziehe auf einem Bild ein Rechteck, um Namen oder andere identifizierende Angaben zu schwärzen. Unleserliche oder nicht sicher anonymisierbare Bilder nicht auswählen.','small'));
 const photoGrid=el('div',null,'ai-photos');body.append(photoGrid);
 const photos=[];
 for(const p of detail.photos||[]){
   const wrap=el('div',null,'ai-photo'),select=el('input');select.type='checkbox';select.disabled=true;
   const label=el('label','');label.append(select,document.createTextNode(' Bild zur Phase '+(p.phase+1)+' senden'));wrap.append(label);
   const cv=el('canvas'),ctx=cv.getContext('2d');wrap.append(cv);const image=new Image();let start=null,loaded=false;
   const rec={select,cv,phase:p.phase};photos.push(rec);
   function reset(){if(!loaded)return;const ratio=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));cv.width=Math.max(1,Math.round(image.naturalWidth*ratio));cv.height=Math.max(1,Math.round(image.naturalHeight*ratio));ctx.drawImage(image,0,0,cv.width,cv.height);select.checked=false;confirmed.checked=false}
   function coord(e){const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]}
   cv.addEventListener('pointerdown',e=>{if(!loaded)return;start=coord(e);cv.setPointerCapture(e.pointerId)});
   cv.addEventListener('pointerup',e=>{if(!start)return;const end=coord(e);ctx.fillStyle='#000';ctx.fillRect(Math.min(start[0],end[0]),Math.min(start[1],end[1]),Math.max(3,Math.abs(end[0]-start[0])),Math.max(3,Math.abs(end[1]-start[1])));start=null;confirmed.checked=false});
   cv.addEventListener('pointercancel',()=>start=null);
   image.onload=()=>{loaded=true;reset();select.disabled=false};image.onerror=()=>wrap.append(el('p','Bild konnte nicht geladen werden.','small'));
   image.src='data:image/jpeg;base64,'+p.jpeg;
   wrap.append(btn('Schwärzung zurücksetzen',reset));photoGrid.append(wrap);
 }
 const confLabel=el('label',null,'field'),confirmed=el('input');confirmed.type='checkbox';confLabel.append(confirmed,document.createTextNode(' Ich habe Text und ausgewählte Bilder geprüft, personenbezogene Angaben entfernt und die Nutzung des externen KI-Dienstes für diesen Vorgang freigegeben.'));body.append(confLabel);
 body.addEventListener('input',e=>{if(e.target!==confirmed)confirmed.checked=false});
 const results=el('div');let running=false;
 const run=btn('Punktvorschläge jetzt berechnen',async()=>{
   if(running||!isCurrent())return;
   if(!confirmed.checked){status.textContent='Bitte Anonymisierung und Freigabe bestätigen.';return}
   const chosen=photos.filter(p=>p.select.checked);if(chosen.length>3){status.textContent='Maximal drei Bilder auswählen.';return}
   const images=[];
   for(const p of chosen){let jpeg='';for(const quality of [.82,.68,.55,.42]){jpeg=p.cv.toDataURL('image/jpeg',quality).split(',')[1]||'';if(jpeg.length<=360000)break}if(jpeg.length>360000){status.textContent='Ein Bild ist zu groß. Bitte weniger bzw. ein kleineres Bild verwenden.';return}images.push({phase:p.phase,jpeg})}
   running=true;run.disabled=true;results.replaceChildren();status.textContent='KI analysiert die ausgewählten Unterlagen …';
   try{
    const out=await TW.cloud.wpAI({action:'analyse',courseId,confirmed:true,title:title.value,notes:fields.map(f=>f.value),observation:obs.value,images});
    if(!isCurrent()){status.textContent='Projektstand inzwischen geändert. Bitte neu öffnen und erneut prüfen.';return}
    cache.set(key,out);if(cache.size>40)cache.delete(cache.keys().next().value);
    updateSummary(out);renderResults(out);

   }catch(e){status.textContent=e.message||'KI-Analyse fehlgeschlagen.'}finally{running=false;run.disabled=false;confirmed.checked=false}
 });
 function renderResults(out){
    results.replaceChildren();
    status.textContent='KI-Vorschlag · '+out.model+' · Lehrkraft muss prüfen';
    results.append(el('p',out.summary));
    const total=out.phases.flatMap(p=>p.criteria).filter(c=>c.points!==null).reduce((a,c)=>a+c.points,0);
    const assessable=out.phases.reduce((a,p,i)=>a+p.criteria.reduce((v,c,j)=>v+(c.points===null?0:out.limits[i][j]),0),0);
    results.append(el('strong','Vorgeschlagene Punkte: '+total+' / '+assessable+' belegbare Punkte (von 100 insgesamt). Keine Note.'));
    const feedback=[];
    out.phases.forEach((phase,i)=>{
      const sec=el('section',null,'ai-result'),p=phase.criteria,full=p.every(x=>x.points!==null),sum=p.reduce((a,c)=>a+(c.points??0),0);
      sec.append(el('h3',phaseNames[i]+' · '+(full?sum+' / '+out.caps[i]:sum+' belegte Punkte, weitere Kriterien offen')));
      const notes=[phaseNames[i]+':'];
      p.forEach((c,j)=>{
        const div=el('div',null,'ai-criterion');div.append(el('strong',out.criteria[i][j]+' – '+(c.points===null?'nicht beurteilbar':c.points+' / '+out.limits[i][j])),el('p','Beleg: '+c.evidence,'small'),el('p','Begründung: '+c.reason),el('p','Verbesserung: '+c.next));sec.append(div);notes.push(c.next)
      });
      if(full)sec.append(btn('Phasenvorschlag als Entwurf übernehmen',()=>{if(!isCurrent()){status.textContent='Projektstand geändert. Bitte erneut öffnen.';return}if(confirm('KI-Vorschlag geprüft? '+sum+' Punkte für '+phaseNames[i]+' in den Entwurf übernehmen?'))applyPhase(i,sum)}));
      feedback.push(notes.join('\n'));results.append(sec)
    });
    results.append(btn('Verbesserungshinweise zur Rückmeldung hinzufügen',()=>{if(isCurrent())appendFeedback('KI-Vorschläge (durch Lehrkraft prüfen):\n'+feedback.join('\n\n'))}));
 }
 body.append(run,results);
 let checked=false;
 async function check(){if(checked)return;checked=true;status.textContent='KI-Verfügbarkeit wird geprüft …';try{const r=await TW.cloud.wpAI({action:'status',courseId});status.textContent=r.enabled?'KI bereit · '+r.model:'KI noch nicht aktiviert. API-Schlüssel und schulische Freigabe in Supabase erforderlich.';body.hidden=!r.enabled;const saved=cache.get(key);if(saved&&r.enabled)renderResults(saved)}catch(e){status.textContent=e.message;checked=false}}
 panel.addEventListener('toggle',()=>{if(panel.open)check()});
 check();
}
window.TW.wpAIReview={mount,getSuggestion,phaseSummary,clear:()=>cache.clear()};
})();
