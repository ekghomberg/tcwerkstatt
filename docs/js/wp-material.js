'use strict';
(()=>{
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,action,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=action;return b};
const norm=s=>String(s??'').trim().normalize('NFKC').toLocaleLowerCase('de-DE').replace(/\s+/g,' ');
const split=s=>String(s??'').replace(/\\n/g,'\n').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const material=r=>String(r.state?.notes?.[2]??'');
const money=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n);
const date=s=>s?new Date(s).toLocaleString('de-DE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'}):'–';
const materialLines=s=>split(s).flatMap(line=>line.length>100&&!isHint(line)?line.split(/,\s+(?=ein(?:e[rmns]?)?\s)|\s+sowie\s+(?=ein(?:e[rmns]?)?\s)/i).map(x=>x.trim()).filter(Boolean):[line]);
const isHint=x=>/^(?:arbeitsauftrag|noch prüfen|noch ergänzen|ergänzung|mengen und maße|bestand |wichtig:|hinweis:|sicherheit:)/i.test(x);
const groupHint=r=>{const m=String(r.state?.notes?.[0]??'').match(/Gemeinsames\s+(?:Projekt|Modell|Solarauto|Solarwindrad)\s+von\s+([^.:;\n]{2,100})[.:;]/i);return m?m[1].trim():''};
function groupRows(rows,roster=[]){
 const groups=roster.map(g=>({id:g.id,title:g.title,label:g.members.map(m=>m[0]).join(' & '),members:g.members,rows:[]}));
 const unmatched=[];
 for(const r of rows){
   const full=norm(r.name),first=full.split(' ')[0];
   const matches=groups.filter(g=>g.members.some(m=>m.some(a=>norm(a)===full||norm(a)===first)));
   if(matches.length===1)matches[0].rows.push(r);else unmatched.push(r);
 }
 const inferred=new Map(),rest=[];
 for(const r of unmatched){const hint=groupHint(r);if(!hint){rest.push(r);continue}const key='g:'+norm(hint);if(!inferred.has(key))inferred.set(key,{id:key,label:hint,rows:[],members:[]});inferred.get(key).rows.push(r)}
 for(const r of rest){const full=norm(r.name),first=full.split(' ')[0],matches=[...inferred.values()].filter(g=>g.label.split(/\s*(?:,|&|\+|\bund\b)\s*/i).some(n=>norm(n)===full||norm(n)===first));if(matches.length===1)matches[0].rows.push(r);else inferred.set('s:'+r.id,{id:'s:'+r.id,label:r.name,rows:[r],members:[]})}
 return [...groups,...inferred.values()].map(g=>({...g,title:[...new Set(g.rows.map(r=>r.state?.title).filter(Boolean))].join(' / ')||g.title||'Noch kein Projekt',lists:[...new Map(g.rows.filter(r=>material(r).trim()).map(r=>[norm(material(r)),material(r)])).values()]}))
}
function aggregate(groups){const found=new Map();for(const g of groups){const seen=new Set();for(const list of g.lists)for(const line of materialLines(list)){if(isHint(line)||/^https?:\/\//i.test(line)||line.length>500)continue;const k=norm(line);if(seen.has(k))continue;seen.add(k);if(!found.has(k))found.set(k,{name:line,groups:[]});found.get(k).groups.push(g.label)}}return [...found.values()].sort((a,b)=>a.name.localeCompare(b.name,'de'))}
function groupStatus(g,meta){
 const changed=g.rows.some(r=>Object.hasOwn(meta.baseline||{},r.id)?material(r)!==meta.baseline[r.id]:!!material(r).trim());
 const photos=g.rows.flatMap(r=>meta.metadata?.[r.id]?.photos||[]);
 const newPhoto=photos.some(p=>p.phase===2&&meta.baseline_at&&new Date(p.created_at)>new Date(meta.baseline_at));
 if(!g.rows.length)return {text:'Nicht angemeldet',kind:'warn',changed,newPhoto};
 if(!meta.baseline_at)return {text:g.lists.length?'Materialliste vorhanden · kein Vergleichsstand':'Liste fehlt',kind:'warn',changed:false,newPhoto:false};
 if(changed&&newPhoto)return {text:'Text + neues Materialfoto',kind:'ok',changed,newPhoto};
 if(newPhoto)return {text:'Neues Materialfoto · Text prüfen',kind:'warn',changed,newPhoto};
 if(changed)return {text:'Text geändert · Foto fehlt',kind:'warn',changed,newPhoto};
 return {text:g.lists.length?'Aktualisierung ausstehend':'Liste fehlt',kind:'warn',changed,newPhoto};
}
const css=el('style');css.textContent='.wp-tabs,.mat-tabs,.mat-actions,.mat-nav{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.wp-tabs button[aria-pressed=true],.mat-tabs button[aria-pressed=true]{background:#17634a;color:white}.wp-material [hidden]{display:none!important}.wp-material .mat-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.wp-material .mat-stat{background:#edf5ef;border:1px solid #d5e4d9;border-radius:10px;padding:10px;font-size:13px}.wp-material .mat-stat strong{display:block;color:#194e37;font-size:23px}.wp-material .mat-groups{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.wp-material .mat-group{text-align:left;white-space:normal;display:flex;flex-direction:column;gap:4px;padding:12px;min-width:0;background:white;color:#243b31;border:1px solid #cadbd0;border-radius:10px;overflow-wrap:anywhere;line-height:1.3}.wp-material .mat-group[aria-pressed=true]{border:2px solid #17634a;background:#edf5ef;padding:11px}.wp-material .mat-group strong{font-size:15px}.wp-material .mat-group small{font-size:12px;font-weight:400}.wp-material .mat-ok{color:#216743}.wp-material .mat-warn{color:#87540a}.wp-material .mat-muted{color:#596e62;font-size:13px;overflow-wrap:anywhere}.wp-material .mat-nav{justify-content:space-between}.wp-material .mat-nav div{flex:1;min-width:140px;text-align:center}.wp-material .mat-detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:12px;align-items:start}.wp-material .mat-pane{border:1px solid #d4e1d7;border-radius:10px;padding:12px;min-width:0;background:white}.wp-material .mat-pane h3{margin:0 0 8px;font-size:18px}.wp-material .mat-doc{display:block;width:100%;height:clamp(210px,42vh,440px);object-fit:contain;background:#f2f5f2;border-radius:8px;cursor:zoom-in}.wp-material .mat-doc-picker{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0}.wp-material .mat-doc-picker button{font-size:12px;padding:7px}.wp-material .mat-doc-picker button[aria-pressed=true]{background:#17634a;color:white}.wp-material .mat-text{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f6f3;padding:10px;border-radius:8px}.wp-material .mat-line{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #e1e9e3;overflow-wrap:anywhere}.wp-material .mat-line>div{min-width:0;flex:1}.wp-material .mat-line button{flex-shrink:0;padding:7px 10px}.wp-material .mat-input{width:100%;min-width:65px;font:inherit;padding:7px;border:1px solid #c6d6cb;border-radius:7px}.wp-material .mat-cart{min-width:880px}.wp-material .mat-cart td:first-child{min-width:180px}.wp-material .mat-cart td{vertical-align:middle}.wp-material .mat-cart td:nth-child(2){min-width:75px}.wp-material .mat-cart td:nth-child(4){min-width:125px}.wp-material .mat-cart td:nth-child(5){min-width:95px}.wp-material .mat-cart td:nth-child(6){min-width:155px}.wp-material .mat-money{font-size:20px;font-weight:700}.wp-material .mat-save{font-size:13px;font-weight:600;white-space:pre-wrap}.wp-material dialog{width:min(94vw,1100px);max-height:92vh;padding:12px;border:1px solid #bcd0c1;border-radius:12px}.wp-material dialog::backdrop{background:#10231dc0}.wp-material dialog img{display:block;max-width:100%;max-height:78vh;object-fit:contain;margin:auto}.wp-material .mat-empty{padding:18px 8px;color:#60756a}.wp-material .mat-member{display:flex;justify-content:space-between;align-items:center;gap:7px;border-bottom:1px solid #e1e9e3;padding:6px 0;font-size:13px}@media(max-width:1050px){.wp-material .mat-groups{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:750px){.wp-material .mat-detail{grid-template-columns:1fr}.wp-material .mat-groups{grid-template-columns:repeat(2,minmax(0,1fr))}.wp-material .mat-stat{padding:7px}.wp-material .mat-stat strong{font-size:19px}}';document.head.append(css);
function mount({host,openStudent,refresh}){
 let courseId='',courseTitle='',rows=[],meta={roster:[],baseline:{},metadata:{}},cart=[],revision=0,loaded=false,dirty=false,saving=false,conflict=false,fetching=false,lastFetch=0,loadGeneration=0,activeGroup='',activeTab='groups',signature='',docGeneration=0,docsCache=new Map(),docKey='',docItems=[],docIndex=0,loadError='';
 const drafts=new Map();
 const root=el('div',null,'wp-material');host.replaceChildren(root);
 const heading=el('div',null,'grade-heading');heading.append(el('h2','Materialzentrale'),btn('Aktualisieren',()=>{refresh();loadMeta(true)}));root.append(heading);
 root.append(el('p','Dienstag, 08.12.2026: Materialtext aktualisieren, Bestand, Mengen und Maße ergänzen und die neue Liste als Foto in Phase 3 hochladen.','taskbox'));
 const info=el('p','','mat-muted'),summary=el('div',null,'mat-summary'),baseline=el('p','','mat-muted'),tabs=el('nav',null,'mat-tabs');root.append(info,summary,baseline,tabs);
 const panels={},tabButtons={};for(const [id,title] of [['groups','Projektgruppen'],['materials','Materialübersicht'],['cart','Einkaufsliste']]){tabButtons[id]=btn(title,()=>showTab(id));tabs.append(tabButtons[id]);panels[id]=el('section');root.append(panels[id])}
 const groupHost=el('div',null,'mat-groups'),nav=el('div',null,'mat-nav'),detail=el('div',null,'mat-detail'),docPane=el('div',null,'mat-pane'),textPane=el('div',null,'mat-pane');detail.append(docPane,textPane);panels.groups.append(groupHost,nav,detail);
 const search=el('input');search.className='formfield';search.type='search';search.placeholder='Material oder Gruppe suchen …';const candidateHost=el('div');panels.materials.append(el('h3','Materialien aller Gruppen'),el('p','Nur exakt gleichlautende Angaben werden zusammengefasst. Ähnliche Bauteile mit unterschiedlichen Spannungen oder Maßen bleiben getrennt. Mengen selbst prüfen.','mat-muted'),search,candidateHost);
 const cartInfo=el('p','','mat-muted'),saveInfo=el('p','','mat-save'),total=el('p','','mat-money'),cartActions=el('div',null,'mat-actions');
 const add=btn('+ Material',()=>{if(!loaded||saving)return;cart.push({id:uuid(),name:'',quantity:null,unit:'Stück',status:'open',price:null,url:'',source:''});touch();renderCart()});
 const saveBtn=btn('Einkaufsliste speichern',save,'');const importBtn=btn('Alte lokale Liste übernehmen',importLocal);const discard=btn('Serverstand neu laden',()=>{if(dirty&&!confirm('Ungespeicherte Änderungen verwerfen?'))return;dirty=false;conflict=false;drafts.delete(courseId);loaded=false;loadMeta(true)});
 const xls=btn('Excel · Bestellliste',()=>TW.exportGrade.xlsx('WP1-Bestellliste.xlsx',exportRows())),pdf=btn('PDF · Bestellliste',()=>TW.exportGrade.print('WP1 · Bestellliste · '+courseTitle,exportRows()));
 cartActions.append(saveBtn,add,importBtn,discard,xls,pdf);panels.cart.append(el('h3','Bestellplanung'),cartInfo,saveInfo,cartActions);
 const wrap=el('div',null,'tablewrap'),table=el('table',null,'teacher-table mat-cart'),thead=el('thead'),tr=el('tr');for(const h of ['Material / Gruppe','Menge','Einheit','Status','Einzelpreis €','Produktlink','Kosten €',''])tr.append(el('th',h));thead.append(tr);const tbody=el('tbody');table.append(thead,tbody);wrap.append(table);panels.cart.append(wrap,total);
 const dialog=el('dialog'),zoom=el('img'),closeZoom=btn('Schließen',()=>dialog.close());dialog.append(closeZoom,zoom);root.append(dialog);
 const uuid=()=>crypto.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
 const groups=()=>groupRows(rows,meta.roster||[]);
 function remember(){if(courseId&&dirty)drafts.set(courseId,{cart:JSON.parse(JSON.stringify(cart)),revision})}
 function touch(){dirty=true;remember();renderSave()}
 function showTab(id){activeTab=id;for(const k of Object.keys(panels)){panels[k].hidden=k!==id;tabButtons[k].setAttribute('aria-pressed',String(k===id))}if(id==='groups')renderGroups();else if(id==='materials')renderCandidates();else renderCart()}
 function resetCourse(course){remember();courseId=course.id;courseTitle=course.title;rows=[];meta={roster:[],baseline:{},metadata:{}};cart=[];revision=0;loaded=false;dirty=false;saving=false;conflict=false;fetching=false;lastFetch=0;loadGeneration++;docGeneration++;docsCache.clear();docKey='';docItems=[];activeGroup='';signature='';loadError='';showTab('groups')}
 async function loadMeta(force=false){
   if(!courseId||fetching||(!force&&Date.now()-lastFetch<15000))return;
   const id=courseId,gen=++loadGeneration;fetching=true;lastFetch=Date.now();
   try{
    const out=await TW.api('wp/materialOverview',{courseId:id});
    if(id!==courseId||gen!==loadGeneration)return;
    const prev=JSON.stringify([meta.roster,meta.baseline_at,meta.metadata]);const wasLoaded=loaded;
    meta=out;loadError='';
    if(!loaded){
      const draft=drafts.get(id);cart=draft?draft.cart:out.cart||[];revision=draft?draft.revision:Number(out.revision)||0;dirty=!!draft;conflict=!!draft&&revision!==Number(out.revision);loaded=true;renderCart()
    }else if(Number(out.revision)>revision&&!saving){
      if(dirty)conflict=true;else{cart=out.cart||[];revision=Number(out.revision)||0;conflict=false;renderCart()}
    }
    renderSave();if(!wasLoaded||prev!==JSON.stringify([meta.roster,meta.baseline_at,meta.metadata]))renderSource()
   }catch(e){if(id===courseId&&gen===loadGeneration){loadError=e.message;renderSave();renderSource()}}
   finally{if(id===courseId&&gen===loadGeneration){fetching=false;renderSave()}}
 }
 function update(course,nextRows){
   if(!course)return;
   if(course.id!==courseId)resetCourse(course);
   rows=Array.isArray(nextRows)?nextRows:[];
   const sig=JSON.stringify(rows.map(r=>[r.id,r.name,r.state?.title,r.state?.notes?.[0],material(r),r.state?.done?.[2],r.photo_count,r.revision,r.updated_at]));
   if(sig!==signature){signature=sig;renderSource()}
   if(!host.hidden)loadMeta(false);
 }
 function renderSource(){
   const gs=groups(),list=gs.filter(g=>g.lists.length).length,complete=gs.filter(g=>{const s=groupStatus(g,meta);return s.changed&&s.newPhoto}).length;
   info.textContent=rows.length+' registrierte Schüler · '+gs.length+' Projektgruppen'+(loaded?' · Live-Daten':' · Gruppendaten werden geladen …');
   summary.replaceChildren();for(const [n,l] of [[list+'/'+gs.length,'Mit Materialtext'],[complete,'Text + neues Foto'],[gs.filter(g=>!g.rows.length).length,'Nicht angemeldet']]){const c=el('div',null,'mat-stat');c.append(el('strong',n),el('span',l));summary.append(c)}
   baseline.textContent=loadError?'Abruf fehlgeschlagen: '+loadError:meta.baseline_at?'Vergleichsstand: '+date(meta.baseline_at)+' Uhr. Nur neuer Materialtext und neues Foto in Phase 3 zählen als Aktualisierung. Fachliche Vollständigkeit bleibt zu prüfen.':'Noch kein zentraler Vergleichsstand für diesen Kurs.';
   if(activeTab==='groups')renderGroups();else if(activeTab==='materials')renderCandidates();renderSave()
 }
 function renderGroups(){
   const gs=groups();if(!gs.some(g=>g.id===activeGroup))activeGroup=gs[0]?.id||'';
   groupHost.replaceChildren();nav.replaceChildren();const idx=gs.findIndex(g=>g.id===activeGroup);
   gs.forEach(g=>{const s=groupStatus(g,meta),b=btn('',()=>{activeGroup=g.id;docKey='';renderGroups()},'mat-group');b.setAttribute('aria-pressed',String(g.id===activeGroup));b.append(el('strong',g.title),el('small',g.label),el('small',s.text,'mat-'+s.kind));groupHost.append(b)});
   if(idx<0){docPane.replaceChildren(el('p','Noch keine Gruppen im Kurs.','mat-empty'));textPane.replaceChildren();return}
   const g=gs[idx],prev=btn('← Zurück',()=>{activeGroup=gs[idx-1].id;docKey='';renderGroups()}),next=btn('Weiter →',()=>{activeGroup=gs[idx+1].id;docKey='';renderGroups()});prev.disabled=idx===0;next.disabled=idx===gs.length-1;
   const label=el('div');label.append(el('strong',g.title),el('p',g.label+' · '+(idx+1)+' / '+gs.length,'mat-muted'));nav.append(prev,label,next);
   renderText(g);renderDocs(g)
 }
 function candidates(){return aggregate(groups())}
 function inCart(name){return cart.some(r=>norm(r.name)===norm(name))}
 function addMaterial(name,source){if(!loaded||saving||inCart(name))return;cart.push({id:uuid(),name:name.slice(0,600),quantity:null,unit:'Stück',status:'open',price:null,url:'',source:source.slice(0,500)});touch();if(activeTab==='groups')renderText(groups().find(g=>g.id===activeGroup));else if(activeTab==='materials')renderCandidates()}
 function materialLine(name,source,sub){const r=el('div',null,'mat-line'),copy=el('div');copy.append(el('strong',name));if(sub)copy.append(el('div',sub,'mat-muted'));const b=btn(inCart(name)?'In Liste':'+ Einkauf',()=>addMaterial(name,source));b.disabled=!loaded||saving||inCart(name);r.append(copy,b);return r}
 function renderText(g){
   if(!g)return;textPane.replaceChildren(el('h3','Digitale Materialliste'));
   const state=groupStatus(g,meta);textPane.append(el('p',state.text,'mat-'+state.kind));
   if(g.lists.length>1)textPane.append(el('p','Abweichende Listen der Partner – bitte gemeinsam abgleichen.','mat-warn'));
   if(!g.lists.length)textPane.append(el('p','Keine digitale Liste vorhanden.','mat-empty'));
   const all=candidates();
   g.lists.forEach((list,i)=>{const sources=g.rows.filter(r=>norm(material(r))===norm(list)).map(r=>r.name).join(', ');textPane.append(el('p','Quelle: '+sources,'mat-muted'));const hints=[];for(const line of materialLines(list)){if(isHint(line)||/^https?:\/\//i.test(line)){hints.push(line);continue}const a=all.find(x=>norm(x.name)===norm(line));textPane.append(materialLine(line,a?a.groups.join(', '):g.label,a&&a.groups.length>1?a.groups.length+' Gruppen':null))}if(hints.length){textPane.append(el('h4','Hinweise aus der Liste'),el('div',hints.join('\n'),'mat-text'))}const original=el('details');original.append(el('summary','Unveränderter Originaltext'),el('div',split(list).join('\n'),'mat-text'));textPane.append(original)});
   if(/klimagerät|heizgerät/i.test(g.title))textPane.append(el('p','Vor Beschaffung: elektrische Auslegung, Temperatur und Brandschutz mit der Lehrkraft klären.','mat-warn'));
   textPane.append(el('h4','Abgabekontrolle'));
   for(const aliases of g.members||[]){const matches=g.rows.filter(r=>aliases.some(a=>norm(a)===norm(r.name)||norm(a)===norm(r.name).split(' ')[0]));if(!matches.length)textPane.append(el('p',aliases[0]+' · nicht angemeldet','mat-warn'))}
   for(const r of g.rows){const m=meta.metadata?.[r.id]||{},files=m.photos||[],last=files.filter(p=>p.phase===2).at(-1);const l=el('div',null,'mat-member'),info=el('div');info.append(el('strong',r.name),el('div',(r.state?.done?.[2]?'Materialphase abgehakt':'Materialphase offen')+' · Textänderung: '+date(m.material_changed_at)+' · letztes Materialfoto: '+date(last?.created_at),'mat-muted'));l.append(info,btn('Mappe',()=>openStudent(r.id)));textPane.append(l)}
 }
 async function renderDocs(g){
   const key=courseId+':'+g.id+':'+g.rows.map(r=>r.id+':'+r.revision).join(',');
   if(docKey===key)return;
   docKey=key;docItems=[];docIndex=0;const gen=++docGeneration;
   docPane.replaceChildren(el('h3','Originaldokumente'),el('p',g.rows.length?'Dokumente werden geladen …':'Noch keine Anmeldung / Dokumente.','mat-muted'));
   if(!g.rows.length)return;
   try{
     const loadedDocs=await Promise.all(g.rows.map(async r=>{const k=r.id+':'+r.revision;if(!docsCache.has(k)){const d=await TW.api('wp/detail',{id:r.id});docsCache.set(k,d?.photos||[]);if(docsCache.size>30)docsCache.delete(docsCache.keys().next().value)}return docsCache.get(k).map(p=>({...p,owner:r.name}))}));
     if(gen!==docGeneration||docKey!==key)return;
     const seen=new Set();docItems=loadedDocs.flat().filter(p=>p.phase===1||p.phase===2||/skizze|materialliste/i.test(p.caption||'')).filter(p=>{if(typeof p.jpeg!=='string'||!p.jpeg.startsWith('/9j/'))return false;if(seen.has(p.jpeg))return false;seen.add(p.jpeg);return true}).sort((a,b)=>Number(b.phase===2)-Number(a.phase===2)||new Date(b.created_at)-new Date(a.created_at));
     drawDoc()
   }catch(e){if(gen!==docGeneration)return;docPane.replaceChildren(el('h3','Originaldokumente'),el('p','Dokumente nicht geladen: '+e.message,'mat-warn'),btn('Erneut laden',()=>{docKey='';renderDocs(g)}))}
 }
 function drawDoc(){
   docPane.replaceChildren(el('h3','Originaldokumente'));if(!docItems.length){docPane.append(el('p','Keine Skizzen oder Materialfotos hinterlegt.','mat-empty'));return}
   const picker=el('div',null,'mat-doc-picker');docItems.forEach((p,i)=>{const b=btn((p.phase===2?'Materialliste':'Skizze / Dokument')+' '+(i+1),()=>{docIndex=i;drawDoc()});b.setAttribute('aria-pressed',String(i===docIndex));picker.append(b)});docPane.append(picker);
   const p=docItems[docIndex],img=el('img',null,'mat-doc');img.alt=p.caption||'Projektdokument';img.src='data:image/jpeg;base64,'+p.jpeg;
   const zoomIt=()=>{zoom.src=img.src;zoom.alt=img.alt;if(typeof dialog.showModal==='function')dialog.showModal();else window.open(img.src,'_blank')};img.onclick=zoomIt;docPane.append(img,el('p',p.caption||'Ohne Beschreibung'),el('p','Hochgeladen: '+date(p.created_at)+' · '+p.owner+(meta.baseline_at&&p.phase===2&&new Date(p.created_at)>new Date(meta.baseline_at)?' · NEU':' · Original / Bestand'),'mat-muted'),btn('Vergrößern',zoomIt))
 }
 function renderCandidates(){candidateHost.replaceChildren();const q=norm(search.value),a=candidates().filter(x=>norm(x.name+' '+x.groups.join(' ')).includes(q));for(const i of a)candidateHost.append(materialLine(i.name,i.groups.join(', '),i.groups.length+' Gruppe(n) · '+i.groups.join(', ')));if(!a.length)candidateHost.append(el('p','Keine passenden Materialien.','mat-empty'))}
 search.oninput=renderCandidates;
 const amount=r=>Number.isFinite(r.price)&&Number.isFinite(r.quantity)&&r.quantity>=0&&r.price>=0?Math.round(r.quantity*r.price*100)/100:null;
 function totals(){const buying=cart.filter(r=>r.status==='buy'&&r.name.trim()),unknown=buying.filter(r=>amount(r)===null).length;total.textContent='Bekannte Bestellkosten: '+money(buying.reduce((s,r)=>s+(amount(r)||0),0))+(unknown?' · '+unknown+' Position(en) ohne vollständige Mengen-/Preisangabe':'');cartInfo.textContent=cart.length+' Positionen · '+buying.length+' zu bestellen · '+cart.filter(r=>r.status==='open').length+' ungeprüft. Mengen werden nicht geraten.';xls.disabled=pdf.disabled=!buying.length;renderSave()}
 function renderSave(){saveBtn.disabled=!loaded||!dirty||saving||conflict;add.disabled=!loaded||saving;importBtn.disabled=!loaded||saving;discard.disabled=saving||fetching;saveInfo.textContent=saving?'Speichert in Supabase …':conflict?'Konflikt: Auf einem anderen Gerät wurde gespeichert. Exportiere deine Liste zur Sicherung und lade den Serverstand neu.':loadError?'Cloud-Fehler: '+loadError:!loaded?'Einkaufsliste wird aus Supabase geladen …':dirty?'Ungespeicherte Änderungen – bitte speichern.':meta.saved_at?'In Supabase gespeichert: '+date(meta.saved_at):'Bereit · Einkaufsliste wird geräteübergreifend in Supabase gespeichert.'}
 function renderCart(){
   tbody.replaceChildren();for(const r of cart){
     const tr=el('tr');let cost;
     function input(type,value,aria,onChange,max){const t=el('input');t.type=type;t.className='mat-input';t.value=value??'';t.setAttribute('aria-label',aria);t.disabled=!loaded||saving;if(type==='number'){t.min='0';t.max='100000';t.step='any'}else if(max)t.maxLength=max;t.oninput=()=>{onChange(t.value);touch();cost.textContent=r.status==='buy'&&amount(r)!==null?money(amount(r)):'–';totals()};const td=el('td');td.append(t);tr.append(td);return td}
     const cell=input('text',r.name,'Material',v=>r.name=v,600);if(r.source)cell.append(el('div',r.source,'mat-muted'));input('number',r.quantity,'Menge',v=>r.quantity=v===''?null:Number(v));input('text',r.unit,'Einheit',v=>r.unit=v,50);
     const td=el('td'),sel=el('select');sel.className='mat-input';sel.disabled=!loaded||saving;for(const [k,l] of [['open','Unklar'],['stock','Vorhanden'],['buy','Bestellen'],['ordered','Bestellt']])sel.append(new Option(l,k));sel.value=r.status;sel.onchange=()=>{r.status=sel.value;touch();cost.textContent=r.status==='buy'&&amount(r)!==null?money(amount(r)):'–';totals()};td.append(sel);tr.append(td);
     input('number',r.price,'Einzelpreis EUR',v=>r.price=v===''?null:Number(v));input('url',r.url,'Produktlink',v=>r.url=v,1000);cost=el('td',r.status==='buy'&&amount(r)!==null?money(amount(r)):'–');tr.append(cost);
     const del=el('td'),b=btn('Entfernen',()=>{cart=cart.filter(x=>x!==r);touch();renderCart()});b.disabled=saving;del.append(b);tr.append(del);tbody.append(tr)
   }if(!cart.length){const tr=el('tr'),td=el('td','Noch keine Materialien übernommen.');td.colSpan=8;tr.append(td);tbody.append(tr)}totals()
 }
 async function save(){
   if(!loaded||saving||conflict||!dirty)return;
   if(cart.some(r=>!r.name.trim()||[r.quantity,r.price].some(n=>n!==null&&(!Number.isFinite(n)||n<0||n>100000))||(r.url&&!/^https?:\/\//i.test(r.url)))){alert('Bitte Materialbezeichnung, Zahlen und Produktlinks prüfen.');return}
   if(cart.length>500){alert('Maximal 500 Positionen.');return}
   const id=courseId,rev=revision,copy=JSON.parse(JSON.stringify(cart));saving=true;renderCart();
   try{const out=await TW.api('wp/purchaseSave',{courseId:id,cart:copy,revision:rev});if(id!==courseId){drafts.delete(id);return}revision=Number(out.revision);meta.saved_at=out.saved_at;dirty=false;conflict=false;drafts.delete(id);loadError=''}
   catch(e){if(id===courseId){if(e.status===409||String(e.message).includes('TW_CONFLICT'))conflict=true;else loadError=e.message}}
   finally{if(id===courseId){saving=false;renderCart()}}
 }
 function importLocal(){
   try{const old=JSON.parse(localStorage.getItem('tw.wp.purchase.v1:'+courseId)||'null');if(!old?.cart?.length){alert('Keine ältere lokale Liste auf diesem Gerät.');return}if(!confirm('Alte lokale Liste ergänzen? Bestehende gleichnamige Einträge bleiben unverändert.'))return;for(const r of old.cart){if(!r?.name?.trim()||inCart(r.name))continue;cart.push({id:uuid(),name:String(r.name).slice(0,600),quantity:Number.isFinite(r.quantity)?r.quantity:null,unit:String(r.unit||'Stück').slice(0,50),status:['open','stock','buy','ordered'].includes(r.status)?r.status:'open',price:Number.isFinite(r.price)?r.price:null,url:'',source:''})}touch();renderCart()}catch{alert('Alte Liste konnte nicht gelesen werden.')}
 }
 function exportRows(){const selected=cart.filter(r=>r.status==='buy'&&r.name.trim());return [['Material','Gruppe(n)','Menge','Einheit','Einzelpreis EUR','Gesamt EUR','Produktlink'],...selected.map(r=>[r.name,r.source||'',r.quantity??'',r.unit,r.price??'',amount(r)??'offen',r.url||'']),['Bekannte Bestellkosten','','','','',selected.reduce((s,r)=>s+(amount(r)||0),0)],['Positionen ohne vollständigen Preis / Menge',selected.filter(r=>amount(r)===null).length]]}
 window.addEventListener('beforeunload',e=>{if(dirty||drafts.size){e.preventDefault();e.returnValue=''}});
 showTab('groups');renderCart();
 return {update,isSaving:()=>saving,hasUnsaved:()=>dirty||drafts.size>0,clear:()=>{courseId='';rows=[];cart=[];meta={roster:[],baseline:{},metadata:{}};loaded=false;dirty=false;drafts.clear();docsCache.clear();docGeneration++;loadGeneration++;docKey='';docItems=[];zoom.removeAttribute('src');if(dialog.open)dialog.close();root.replaceChildren()}}
}
window.TW.wpMaterial={mount,groupRows,split,aggregate,groupStatus};
})();