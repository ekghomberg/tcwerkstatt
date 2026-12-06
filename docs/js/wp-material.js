'use strict';
(()=>{
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,action,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=action;return b};
const norm=s=>String(s??'').trim().normalize('NFKC').toLocaleLowerCase('de-DE').replace(/\s+/g,' ');
const split=s=>String(s??'').replace(/\\n/g,'\n').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const material=r=>String(r.state?.notes?.[2]??'');
const money=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n);
const stamp=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)};
const groupHint=r=>{const line=String(r.state?.notes?.[0]??'');const m=line.match(/Gemeinsames\s+(?:Projekt|Modell|Solarauto|Solarwindrad)\s+von\s+([^.:;\n]{2,100})[.:;]/i);return m?m[1].trim():''};
const isMaterialLine=x=>!(/^(?:arbeitsauftrag|noch prüfen|noch ergänzen|ergänzung|mengen und maße|bestand |wichtig:|hinweis:|sicherheit:|https?:\/\/)/i.test(x));
function groupRows(rows){
 const groups=new Map(),remaining=[];
 for(const r of rows){const hint=groupHint(r);if(!hint){remaining.push(r);continue}const key='g:'+norm(hint);if(!groups.has(key))groups.set(key,{label:hint,rows:[]});groups.get(key).rows.push(r)}
 for(const r of remaining){const name=norm(r.name),first=name.split(' ')[0];const matches=[...groups.values()].filter(g=>g.label.split(/\s*(?:,|&|\+|\bund\b)\s*/i).some(n=>norm(n)===name||norm(n)===first));if(matches.length===1)matches[0].rows.push(r);else groups.set('s:'+r.id,{label:r.name,rows:[r]})}
 return [...groups.values()].map(g=>({...g,title:[...new Set(g.rows.map(r=>r.state?.title).filter(Boolean))].join(' / ')||'Noch kein Projekt',lists:[...new Map(g.rows.filter(r=>material(r).trim()).map(r=>[norm(material(r)),material(r)])).values()]}));
}
const css=el('style');css.textContent='.wp-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.wp-tabs button[aria-pressed=true]{background:#17634a;color:#fff}.wp-material .mat-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}.wp-material .mat-stat{background:#eef5ef;padding:12px;border:1px solid #d5e4d9;border-radius:10px;font-size:13px}.wp-material .mat-stat strong{display:block;font-size:24px;color:#194e37}.wp-material .mat-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.wp-material .mat-group{border:1px solid #d2e0d7;border-radius:10px;padding:10px;background:white;min-width:0}.wp-material .mat-group summary{cursor:pointer;font-weight:700;overflow-wrap:anywhere}.wp-material .mat-text{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;background:#f4f7f5;padding:9px;border-radius:7px}.wp-material .mat-actions{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}.wp-material .mat-candidate{display:flex;align-items:center;gap:8px;justify-content:space-between;border-bottom:1px solid #e0e8e2;padding:6px 0;overflow-wrap:anywhere}.wp-material .mat-candidate span{min-width:0}.wp-material .mat-candidate button{flex-shrink:0}.wp-material .mat-input{min-width:64px;width:100%;padding:7px;border:1px solid #c6d6cb;border-radius:7px;font:inherit}.wp-material td{vertical-align:middle}.wp-material .mat-cart{min-width:800px}.wp-material .mat-cart td:first-child{min-width:180px}.wp-material .mat-cart td:nth-child(2){min-width:75px}.wp-material .mat-cart td:nth-child(3){min-width:85px}.wp-material .mat-cart td:nth-child(4){min-width:130px}.wp-material .mat-cart td:nth-child(5){min-width:90px}.wp-material .mat-muted{color:#5d7167;font-size:13px}.wp-material .mat-status{font-size:13px;font-weight:650}.wp-material .mat-warn{color:#87540a}.wp-material .mat-ok{color:#216743}.wp-material .mat-empty{padding:10px;color:#667970}.wp-material .mat-candidates{max-height:420px;overflow:auto}.wp-material h3{margin-top:18px}.wp-material .mat-money{font-size:20px;font-weight:750}.wp-material .mat-save{font-size:12px;color:#52685b}@media(max-width:750px){.wp-material .mat-grid{grid-template-columns:1fr}.wp-material .mat-stat{padding:8px}.wp-material .mat-stat strong{font-size:19px}}';document.head.append(css);
function mount({host,openStudent,refresh}){
 let courseId='',courseTitle='',rows=[],data={cart:[],base:null,baseAt:null},last='',storageOk=true;
 const root=el('div',null,'wp-material');host.replaceChildren(root);
 const heading=el('div',null,'grade-heading'),title=el('h2','Material & Einkauf');heading.append(title,btn('Materiallisten neu laden',refresh));root.append(heading);
 root.append(el('p','Dienstag, 08.12.2026: Materiallisten aktualisieren, vorhandene / fehlende Teile, Mengen und Maße ergänzen und die aktualisierte Liste bei Bedarf als Foto hochladen.','taskbox'));
 const info=el('p','','mat-muted'),summary=el('div',null,'mat-summary'),baseline=el('p','','mat-muted'),baseBtn=btn('Vergleichsstand jetzt speichern',()=>{if(!rows.length)return;if(data.base&&!confirm('Bisherigen Vergleichsstand ersetzen?'))return;capture();renderSource()});
 root.append(info,summary,baseline,baseBtn,el('h3','Materiallisten nach Projektgruppen'));
 const groupsHost=el('div',null,'mat-grid');root.append(groupsHost,el('h3','Materialvorschläge aus den Listen'),el('p','Gleiche Einträge werden pro Gruppe nur einmal vorgeschlagen. Bitte Mengen und Varianten selbst prüfen. Ungeprüfte Vorschläge werden nicht automatisch bestellt.','mat-muted'));
 const search=el('input');search.className='formfield';search.type='search';search.placeholder='Material suchen …';root.append(search);const candidateHost=el('div',null,'mat-candidates');root.append(candidateHost);
 root.append(el('h3','Meine Einkaufsliste'));
 const cartInfo=el('p','','mat-muted'),saveInfo=el('p','','mat-save'),total=el('p','','mat-money');
 root.append(cartInfo);
 const add=btn('+ Material manuell hinzufügen',()=>{data.cart.push({id:crypto.randomUUID?.()||String(Date.now()),name:'',quantity:1,unit:'Stück',status:'open',price:null});persist();renderCart()});
 const xls=btn('Excel · Bestellliste',()=>TW.exportGrade.xlsx('WP1-Bestellliste.xlsx',exportRows()));
 const pdf=btn('PDF · Bestellliste',()=>TW.exportGrade.print('WP1 · Bestellliste · '+courseTitle,exportRows()));
 const actions=el('div',null,'mat-actions');actions.append(add,xls,pdf);root.append(actions);
 const tableWrap=el('div',null,'tablewrap'),table=el('table',null,'teacher-table mat-cart'),thead=el('thead'),header=el('tr');
 for(const h of ['Material / Spezifikation','Menge','Einheit','Status','Einzelpreis €','Kosten €',''])header.append(el('th',h));thead.append(header);
 const tbody=el('tbody');table.append(thead,tbody);tableWrap.append(table);root.append(tableWrap,total,saveInfo);
 function key(){return 'tw.wp.purchase.v1:'+courseId}
 function persist(){if(!courseId)return;try{localStorage.setItem(key(),JSON.stringify(data));storageOk=true;saveInfo.textContent='Einkaufsplanung lokal auf diesem Gerät gespeichert. Excel/PDF zur Sicherung exportieren.'}catch{storageOk=false;saveInfo.textContent='Lokale Speicherung nicht verfügbar. Bitte Excel exportieren.'}}
 function restore(){data={cart:[],base:null,baseAt:null};try{const d=JSON.parse(localStorage.getItem(key())||'null');if(d&&Array.isArray(d.cart)){data.cart=d.cart.filter(r=>r&&typeof r.name==='string').slice(0,500);data.base=d.base&&typeof d.base==='object'?d.base:null;data.baseAt=d.baseAt||null}}catch{}}
 function capture(){data.base=Object.fromEntries(rows.map(r=>[r.id,{text:stamp(material(r)),photos:Number(r.photo_count)||0}]));data.baseAt=new Date().toISOString();persist()}
 function changed(r){const b=data.base?.[r.id];return !!b&&b.text!==stamp(material(r))}
 function photoChanged(r){const b=data.base?.[r.id];return !!b&&b.photos!==(Number(r.photo_count)||0)}
 function ready(r){return !!r.state?.done?.[2]}
 function update(course,nextRows){
   if(!course)return;
   const newCourse=course.id!==courseId;if(newCourse){courseId=course.id;courseTitle=course.title;last='';restore();renderCart()}
   rows=Array.isArray(nextRows)?nextRows:[];
   const signature=JSON.stringify(rows.map(r=>[r.id,r.name,r.state?.title,r.state?.notes?.[0],material(r),ready(r),r.photo_count,r.updated_at]));
   if(last===signature&&!newCourse)return;last=signature;
   if(!data.base&&rows.length)capture();
   renderSource();
 }
 function renderSource(){
   const groups=groupRows(rows),nonempty=groups.filter(g=>g.lists.length).length,updated=groups.filter(g=>g.rows.some(changed)).length;
   info.textContent='Live aus den Projektmappen · '+rows.length+' registrierte Schüler · '+groups.length+' erkennbare Gruppen/Einträge. Nicht angemeldete Gruppen erscheinen erst nach Anmeldung. Gruppen anhand vorhandener Partnerangaben zusammengeführt; abweichende Listen bleiben sichtbar.';
   summary.replaceChildren();for(const [v,l] of [[nonempty+'/'+groups.length,'Gruppen mit Liste'],[updated,'Gruppen mit geändertem Listentext'],[groups.filter(g=>!g.lists.length).length,'Ohne Materialliste']]){const card=el('div',null,'mat-stat');card.append(el('strong',v),el('span',l));summary.append(card)}
   baseline.textContent=data.baseAt?'Vergleichsstand dieses Browsers: '+new Date(data.baseAt).toLocaleString('de-DE')+'. Änderungen am Materialtext werden verglichen; geänderte Fotoanzahl bedeutet nicht automatisch neue Materialliste.':'Vergleichsstand wird beim ersten Laden von Schülerdaten erstellt.';
   groupsHost.replaceChildren();
   for(const g of groups){
      const d=el('details',null,'mat-group'),s=el('summary',g.label+' · '+g.title);d.append(s);
      const different=g.rows.some(changed),newPhoto=g.rows.some(photoChanged),has=g.lists.length>0;
      d.append(el('p',!has?'Keine Materialliste':different?'Materialtext seit Vergleich geändert':data.base?'Materialtext unverändert / neu angemeldet':'Materialliste vorhanden',different?'mat-status mat-ok':'mat-status mat-warn'));
      if(newPhoto)d.append(el('p','Fotoanzahl verändert – Upload bitte in Projektmappe prüfen.','mat-muted'));
      if(g.lists.length>1)d.append(el('p','Mehrere abweichende Listen – gemeinsam abgleichen.','mat-status mat-warn'));
      for(const text of g.lists)d.append(el('div',split(text).join('\n'),'mat-text'));
      for(const r of g.rows){const line=el('div',null,'mat-candidate');const copy=el('span',r.name+' · '+(ready(r)?'Materialphase abgehakt':'Materialphase offen')+' · '+(Number(r.photo_count)||0)+' Fotos insgesamt'+(changed(r)?' · Text geändert':'')+(data.base&&!data.base[r.id]?' · Neu angemeldet':''));line.append(copy,btn('Mappe / Fotos',()=>openStudent(r.id)));d.append(line)}
      groupsHost.append(d)
   }
   if(!groups.length)groupsHost.append(el('p','Noch keine Einträge im ausgewählten Kurs.','mat-empty'));
   renderCandidates()
 }
 function candidates(){const items=new Map();for(const g of groupRows(rows)){const seen=new Set();for(const list of g.lists)for(const line of split(list)){if(!isMaterialLine(line)||line.length>500)continue;const key=norm(line);if(seen.has(key))continue;seen.add(key);if(!items.has(key))items.set(key,{name:line,count:0,groups:[]});const i=items.get(key);i.count++;i.groups.push(g.label)}}return [...items.values()].sort((a,b)=>a.name.localeCompare(b.name,'de'))}
 function renderCandidates(){candidateHost.replaceChildren();const q=norm(search.value);for(const i of candidates().filter(i=>norm(i.name+' '+i.groups.join(' ')).includes(q))){const row=el('div',null,'mat-candidate'),copy=el('span');copy.append(el('strong',i.name),el('div',i.count+' Gruppe(n) · '+i.groups.join(', '),'mat-muted'));const exists=data.cart.some(c=>norm(c.name)===norm(i.name)),b=btn(exists?'In Liste':'+ Übernehmen',()=>{data.cart.push({id:crypto.randomUUID?.()||String(Date.now()),name:i.name,quantity:i.count,unit:'Stück',status:'open',price:null});persist();renderCart();renderCandidates()});b.disabled=exists;row.append(copy,b);candidateHost.append(row)}if(!candidateHost.children.length)candidateHost.append(el('p','Keine passenden Materialvorschläge.','mat-empty'))}
 search.oninput=renderCandidates;
 const amount=r=>Number.isFinite(r.price)&&Number.isFinite(r.quantity)&&r.quantity>=0&&r.price>=0?Math.round(r.quantity*r.price*100)/100:null;
 function totals(){const buying=data.cart.filter(r=>r.status==='buy'&&r.name.trim()),unpriced=buying.filter(r=>amount(r)===null).length,overall=buying.reduce((s,r)=>s+(amount(r)||0),0);total.textContent='Bestellkosten (bekannt): '+money(overall)+(unpriced?' · '+unpriced+' Position(en) ohne Preis':'');cartInfo.textContent=data.cart.length+' Positionen · '+buying.length+' zu bestellen · '+data.cart.filter(r=>r.status==='open').length+' ungeprüft. Menge 1 pro Gruppe ist ein editierbarer Platzhalter, kein bestätigter Bedarf.';xls.disabled=pdf.disabled=!buying.length}
 function renderCart(){tbody.replaceChildren();for(const r of data.cart){
   const tr=el('tr');let cost;
   function input(type,value,aria,onChange){const t=el('input');t.type=type;t.className='mat-input';t.value=value??'';t.setAttribute('aria-label',aria);if(type==='number'){t.min='0';t.step='any'}t.oninput=()=>{onChange(t.value);persist();cost.textContent=r.status==='buy'&&amount(r)!==null?money(amount(r)):'–';totals()};const td=el('td');td.append(t);tr.append(td);return t}
   input('text',r.name,'Material',v=>r.name=v);input('number',r.quantity,'Menge',v=>r.quantity=v===''?null:Number(v));input('text',r.unit,'Einheit',v=>r.unit=v);
   const td=el('td'),sel=el('select');sel.className='mat-input';for(const [k,l] of [['open','Unklar'],['stock','Vorhanden'],['buy','Bestellen'],['ordered','Bestellt']])sel.append(new Option(l,k));sel.value=r.status;sel.onchange=()=>{r.status=sel.value;persist();cost.textContent=r.status==='buy'&&amount(r)!==null?money(amount(r)):'–';totals()};td.append(sel);tr.append(td);
   input('number',r.price,'Einzelpreis EUR',v=>r.price=v===''?null:Number(v));cost=el('td',r.status==='buy'&&amount(r)!==null?money(amount(r)):'–');tr.append(cost);
   const del=el('td');del.append(btn('Entfernen',()=>{data.cart=data.cart.filter(x=>x!==r);persist();renderCart();renderCandidates()}));tr.append(del);tbody.append(tr)
 }if(!data.cart.length){const tr=el('tr'),td=el('td','Noch keine Materialien übernommen.');td.colSpan=7;tr.append(td);tbody.append(tr)}totals()}
 function exportRows(){const selected=data.cart.filter(r=>r.status==='buy'&&r.name.trim()),out=[['Material / Spezifikation','Menge','Einheit','Einzelpreis EUR','Gesamt EUR'],...selected.map(r=>[r.name,r.quantity??'',r.unit,r.price??'',amount(r)??'offen'])];out.push(['Bekannte Bestellkosten','','','',selected.reduce((s,r)=>s+(amount(r)||0),0)],['Positionen ohne Preis',selected.filter(r=>amount(r)===null).length]);return out}
 return {update,clear:()=>{courseId='';rows=[];last='';data={cart:[],base:null,baseAt:null};root.querySelectorAll('input').forEach(e=>e.value='');groupsHost.replaceChildren();candidateHost.replaceChildren();renderCart()}}
}
window.TW.wpMaterial={mount,groupRows,split};
})();