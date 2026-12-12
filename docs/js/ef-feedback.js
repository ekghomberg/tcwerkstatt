(function feedback(TW){
'use strict';
const E=(t,s,c)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(c)n.className=c;return n};
const B=(s,fn)=>{const b=E('button',s,'secondary');b.type='button';b.onclick=fn;return b};
function dialog(title){const d=E('dialog',undefined,'ef-feedback-dialog'),head=E('div',undefined,'ef-feedback-head'),body=E('div','Lädt …');head.append(E('h2',title),B('Schließen',()=>d.close()));d.append(head,body);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return {d,body}}
const criteria=['Konkrete Beobachtung (0–1 P.)','Nachvollziehbares Beispiel und Begründung (0–2 P.)','Umsetzbarer Verbesserungsvorschlag oder begründete Empfehlung, was erhalten bleiben sollte (0–2 P.)'];
const labels=['Was hat dir geholfen oder was war schwierig?','An welcher konkreten Aufgabe ist dir das aufgefallen? Warum?','Was sollte verändert werden oder warum sollte etwas so bleiben?'];
const keys=['observation','example','improvement'];
function rubric(body){const ul=E('ul');criteria.forEach(c=>ul.append(E('li',c)));body.append(ul)}
async function student(active,levels){
 const {d,body}=dialog('Rückmeldung zur TechnikWerkstatt');
 let f;try{f=await TW.api('feedback/status')}catch(e){body.textContent=e.message;return}
 if(!d.isConnected)return;
 body.replaceChildren(E('p','Freiwillig: Bis zu 5 Zusatzpunkte für eine hilfreiche, nachvollziehbare Rückmeldung. Kritik und Lob werden gleich bewertet. Keine Namen oder persönlichen Daten anderer Personen angeben.'));
 rubric(body);
 const form=E('form'),sel=E('select');sel.setAttribute('aria-label','Mission');for(const l of levels)sel.append(new Option(l.id+' · '+l.title,String(l.id)));sel.value=String(f?.mission||active);const label=E('label','Bezug zur Mission');label.append(sel);form.append(label);
 const controls={};for(const [i,k] of keys.entries()){const l=E('label',labels[i]),t=E('textarea');t.maxLength=1500;t.required=true;t.value=f?.[k]||'';l.append(t);controls[k]=t;form.append(l)}
 const status=E('p');status.setAttribute('role','status');
 if(f?.reviewed_at){sel.disabled=true;Object.values(controls).forEach(t=>t.readOnly=true);form.append(E('strong','Bewertet: +'+f.points+'/5 Zusatzpunkte'),E('p',f.teacher_note||'Keine weitere Rückmeldung der Lehrkraft.'))}
 else {const save=E('button',f?'Änderungen speichern':'Rückmeldung abgeben');save.type='submit';form.append(save);if(f)status.textContent='Bereits eingereicht · noch nicht bewertet. Du kannst sie bis zur Bewertung ändern.';
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await TW.api('feedback/submit',{payload:{mission:Number(sel.value),...Object.fromEntries(keys.map(k=>[k,controls[k].value.trim()]))}});status.textContent='Gespeichert. Deine Lehrkraft bewertet die Rückmeldung.';save.textContent='Änderungen speichern'}catch(e){status.textContent=e.message}finally{save.disabled=false}}}
 form.append(status);body.append(form);
}
async function teacher(item,onSaved){
 const {d,body}=dialog('Rückmeldung · '+item.name);
 let f;try{f=await TW.api('feedback/status',{course:item.courseId,id:item.id})}catch(e){body.textContent=e.message;return}
 if(!d.isConnected)return;
 if(!f){body.textContent='Noch keine Rückmeldung eingereicht.';return}
 body.replaceChildren(E('p','Mission '+f.mission+' · '+new Date(f.updated_at).toLocaleString('de-DE')));
 for(const [i,k] of keys.entries()){body.append(E('h3',labels[i]),E('p',f[k]||'–','ef-feedback-text'))}
 body.append(E('h3','Bewertung · 0–5 Zusatzpunkte'),E('p','Bewerte die Qualität der Begründung, nicht ob die Meinung positiv oder negativ ist. Keine Punkte allein für Textlänge.'));
 rubric(body);
 const sel=E('select');sel.setAttribute('aria-label','Zusatzpunkte');sel.append(new Option('Punkte auswählen',''));for(let i=0;i<=5;i++)sel.append(new Option(i+' / 5',String(i)));if(f.points!==null)sel.value=String(f.points);
 const note=E('textarea');note.maxLength=1000;note.placeholder='Kurze Begründung der Punkte (für Schüler sichtbar)';note.value=f.teacher_note||'';note.setAttribute('aria-label','Bewertungsbegründung');
 const status=E('p');status.setAttribute('role','status');
 const save=B('Zusatzpunkte speichern',async()=>{if(sel.value===''){status.textContent='Bitte Punkte auswählen.';return}save.disabled=true;try{f=await TW.api('feedback/review',{course:item.courseId,id:item.id,payload:{points:Number(sel.value),note:note.value,updated_at:f.updated_at}});item.feedback=f;status.textContent='Gespeichert: +'+f.points+'/5 Zusatzpunkte.';onSaved?.()}catch(e){status.textContent=e.message}finally{save.disabled=false}});
 body.append(sel,note,save,status);
}
function rowButton(item){const f=item.feedback;if(!f)return null;const b=B(f.reviewed_at?'Feedback +'+f.points:'Feedback offen',()=>teacher(item));b.classList.add('ef-feedback-review');if(!f.reviewed_at)b.classList.add('pending');b.title='Rückmeldung lesen und bewerten';return b}
TW.efFeedback={student,teacher,rowButton};
})(window.TW);
