'use strict';
(async()=>{
const $=id=>document.getElementById(id), query=new URLSearchParams(location.search), lessonId=query.get('lesson'), courseId=localStorage.getItem('logic:q1-course'), participant=window.TW.cloud?.participantKey?.()||'device';
const status=$('submitStatus');let payload=null,assignment=null,answers={},draftKey='';
function say(msg,kind){status.textContent=msg;status.className='status'+(kind?' '+kind:'')}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function draftSave(){try{localStorage.setItem(draftKey,JSON.stringify(answers));window.Q1Draft?.label('✓ Eingaben auf diesem Gerät gespeichert')}catch{window.Q1Draft?.label('Speicher nicht verfügbar – diese Seite nicht schließen!',true)}}
function exampleFor(task){
 const examples={
  'l1-and':{text:'A=1 und B=1 ergibt Y=1. Sobald einer der beiden Eingänge 0 ist, wird Y=0.',gate:'AND'},
  'l1-demorgan':{text:'A=1, B=0: ¬(A·B)=¬0=1 und ¬A+¬B=0+1=1. Das NAND-Gatter und die umgeformte Schaltung sind gleichwertig.',visual:'demorgan'},
  'l1-halfadder':{text:'A=1, B=1: Summe = XOR = 0; Übertrag = AND = 1. Die beiden Ausgänge berechnen unterschiedliche Ergebnisse.',visual:'half-adder'},
  'l1-nand':{text:'Bei A=1 und B=1 gibt das AND 1 aus; NAND dreht diesen Wert zu 0 um.',gate:'NAND'},
  'l1-nor':{text:'Nur A=0 und B=0 ergibt beim NOR-Ausgang eine 1.',gate:'NOR'},
  'l1-not':{text:'A=0 wird durch NOT zu Y=1. Bei A=1 ist Y=0.',gate:'NOT'},
  'l1-table':{text:'Bei OR und A=0, B=1 reicht die eine 1: Y=1.',gate:'OR'},
  'l1-universal':{text:'NOT A geht mit NAND(A,A): Beide Eingänge desselben NAND-Gatters bekommen A. So lassen sich weitere Gatter schrittweise aus NAND aufbauen.',visual:'nand-inverter'},
  'l1-xnor':{text:'A=1, B=1 sind gleich: XNOR=1. Bei A=1, B=0 ist XNOR=0.',gate:'XNOR'},
  'l1-xor':{text:'A=1, B=0: genau ein Eingang ist 1, also XOR=1.',gate:'XOR'},
  'l2-application':{text:'Für eine Lampe, die nur bei A=1 und B=1 leuchtet, passt Y=A·B.',gate:'AND'},
  'l2-boolean':{text:'A·B bedeutet UND: bei A=1, B=0 ist das Ergebnis 0.',gate:'AND'},
  'l2-circuit':{text:'Ein AND-Schaltnetz berechnet Y nur aus A und B; es speichert keinen vorherigen Wert.',gate:'AND'},
  'l2-dnf':{text:'DNF bedeutet ODER aus UND-Termen. Beispiel Y=A ODER B: ¬A·B + A·¬B + A·B; vereinfacht A+B.',visual:'dnf'},
  'l2-halfadder':{text:'Beim Halbaddierer ist die Summe A XOR B, der Übertrag A AND B.',visual:'half-adder'},
  'l2-knf':{text:'Für Y=A·B ist eine kanonische KNF (A+B)(A+¬B)(¬A+B); vereinfacht bleibt A·B. In der KNF werden ODER-Klammern mit UND verknüpft.',visual:'and-of-ors'},
  'l2-not':{text:'A=0, B=0: NOT A wird 1; danach 1 ODER 0 ergibt Y=1.',visual:'not-or'},
  'l2-sequence':{text:'Beispiel: erst Ziel beschreiben, dann Tabelle ausfüllen, Gleichung ableiten und daraus Gatter zeichnen.'},
  'l2-terms':{text:'Ein 4er-Paket umfasst vier Nachbarfelder. Zwei wechselnde Variablen entfallen im Term.',visual:'pair'},
  'l2-verify':{text:'Bei drei Eingängen gibt es 2³=8 Fälle. Prüfe jede Zeile gegen den Schaltplan.'},
  truth:{text:'Mini-Beispiel: Y=A·B ist nur bei A=1 und B=1 gleich 1. Übertrage dieses Prinzip Zeile für Zeile.'},
  kv:{text:'Zwei benachbarte KV-Zellen unterscheiden sich in genau einer Variable. Diese Variable fällt im vereinfachten Term weg.'},
  packages:{text:'In einem 2×2-Beispiel dürfen zwei benachbarte Einsen ein 2er-Paket bilden. Diagonale Felder sind keine Nachbarn.',visual:'pair'},
  equation:{text:'Beispiel für eine andere Funktion: Z=A·B + C. A und B bilden einen UND-Term; C wird mit ODER ergänzt.'},
  circuit:{text:'Beispiel: G1=A AND B; G2=G1 OR C; Ausgang Y=G2. Ein späteres Gatter darf ein früheres Ergebnis nutzen.',visual:'chain'}
 };
 if(examples[task.id])return examples[task.id];
 if(task.type==='vector'||task.type==='kv')return {text:'Mini-Beispiel: Für Y=A·B wird bei A=1, B=0 der Wert 0 eingetragen; arbeite jede Zeile der Tabelle ab.'};
 if(task.type==='packages')return {text:'Eine Gruppe muss nur Einsen enthalten und 1, 2, 4, 8 oder 16 Zellen groß sein.',visual:'pair'};
 if(task.type==='circuit')return {text:'G1=A AND B; G2=G1 OR C. So wird das Ergebnis eines Gatters zum Eingang des nächsten.',visual:'chain'};
 return {text:'Setze passende Eingangswerte ein und prüfe das Ergebnis Schritt für Schritt.'};
}
function specialGraphic(kind){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text)n.textContent=text;svg.append(n);return n};
 const wire=d=>add('path',{d,stroke:'#557660','stroke-width':'2',fill:'none'});
 const block=(x,y,w,h,label)=>{const neg=label==='NOT',bw=w-(neg?10:0),symbol=({AND:'&',NAND:'&',OR:'≥1',NOR:'≥1',XOR:'=1',XNOR:'=1',NOT:'1'})[label]||label;add('rect',{x,y,width:bw,height:h,fill:'#e2eee1',stroke:'#174d36','stroke-width':'2'});add('text',{x:x+bw/2,y:y+h/2+5,'text-anchor':'middle',fill:'#174d36','font-size':'13','font-weight':'700'},symbol);if(neg)add('circle',{cx:x+w-5,cy:y+h/2,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'})};
 const text=(x,y,value,size=12)=>add('text',{x,y,fill:'#345b41','font-size':size},value);
 svg.setAttribute('class','mission-example-svg wide-example');svg.setAttribute('role','img');
 if(kind==='nand-inverter'){
  svg.setAttribute('viewBox','0 0 270 82');svg.setAttribute('aria-label','A teilt sich auf beide Eingänge eines NAND-Gatters auf; der Ausgang ist nicht A');
  wire('M12 41 H42 V23 H82 M42 41 V59 H82');block(82,13,80,56,'NAND');
  add('circle',{cx:167,cy:41,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'});wire('M172 41 H244');text(7,37,'A');text(207,34,'¬A',13);return svg;
 }
 if(kind==='demorgan'){
  svg.setAttribute('viewBox','0 0 440 118');svg.setAttribute('aria-label','Gleichwertige Darstellung von nicht A UND B und nicht A ODER nicht B');
  text(10,14,'NAND: ¬(A·B)');text(222,14,'NOT A + NOT B');
  wire('M10 44 H51 M10 82 H51');text(10,40,'A');text(10,96,'B');block(51,34,72,58,'AND');
  add('circle',{cx:128,cy:63,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'});wire('M133 63 H204');text(165,53,'Y');
  wire('M220 42 H256 M220 82 H256');text(220,38,'A');text(220,96,'B');block(256,29,44,28,'NOT');block(256,68,44,28,'NOT');
  wire('M300 43 H322 V52 H332 M300 82 H322 V74 H332');block(332,40,58,46,'OR');wire('M390 63 H428');text(402,53,'Y');return svg;
 }
 if(kind==='half-adder'){
  svg.setAttribute('viewBox','0 0 370 126');svg.setAttribute('aria-label','Halbaddierer: XOR bildet die Summe, AND den Übertrag');
  wire('M12 32 H80 M12 56 H80 M12 82 H80 M12 106 H80');text(8,28,'A');text(8,52,'B');text(8,78,'A');text(8,102,'B');
  block(80,17,84,54,'XOR');block(80,76,84,42,'AND');wire('M164 44 H280');wire('M164 97 H280');text(286,48,'S · Summe');text(286,101,'C · Übertrag');return svg;
 }
 if(kind==='dnf'){
  svg.setAttribute('viewBox','0 0 380 126');svg.setAttribute('aria-label','Mehrere UND-Terme werden mit einem ODER-Gatter verknüpft');
  wire('M10 29 H75 M10 52 H75 M10 77 H75 M10 100 H75');text(4,25,'A');text(4,48,'B');text(4,73,'C');text(4,96,'D');
  block(75,16,76,50,'AND');block(75,70,76,50,'AND');wire('M151 41 H198 V55 H228 M151 95 H198 V70 H228');block(228,47,68,48,'OR');wire('M296 71 H367');text(346,61,'Y');return svg;
 }
 if(kind==='not-or'){
  svg.setAttribute('viewBox','0 0 350 88');svg.setAttribute('aria-label','A wird zuerst negiert; danach verknüpft ein OR-Gatter nicht A mit B');
  wire('M10 29 H70');text(6,23,'A');block(70,10,70,38,'NOT');wire('M140 29 H207');wire('M10 70 H207');text(6,84,'B');
  block(207,17,70,50,'OR');wire('M277 42 H344');text(320,33,'Y');return svg;
 }
 if(kind==='and-of-ors'){
  svg.setAttribute('viewBox','0 0 380 110');svg.setAttribute('aria-label','Zwei ODER-Klammern werden mit UND verknüpft; das ist die Struktur einer KNF');
  wire('M10 31 H76 M10 52 H76 M10 75 H76 M10 96 H76');text(4,27,'A');text(4,48,'B');text(4,71,'C');text(4,92,'D');
  block(76,17,76,50,'OR');block(76,67,76,36,'OR');wire('M152 42 H198 V52 H224 M152 85 H198 V68 H224');block(224,40,72,48,'AND');wire('M296 64 H367');text(345,54,'Y');return svg;
 }
 return svg;
}
function exampleGraphic(kind){
 if(['nand-inverter','demorgan','half-adder','dnf','not-or','and-of-ors'].includes(kind))return specialGraphic(kind);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('class','mission-example-svg');svg.setAttribute('role','img');
 const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text)n.textContent=text;svg.append(n);return n};
 if(kind==='pair'){
  svg.setAttribute('viewBox','0 0 310 78');svg.setAttribute('aria-label','Beispiel: zwei benachbarte Einsen bilden ein 2er-Paket');
  for(let i=0;i<4;i++){const x=28+(i%2)*56,y=10+Math.floor(i/2)*34;add('rect',{x,y,width:52,height:30,rx:4,fill:i<2?'#d4ead4':'#f3f6f0',stroke:i<2?'#44845b':'#a6bba8','stroke-width':i<2?'3':'1'});add('text',{x:x+26,y:y+20,'text-anchor':'middle',fill:'#174d36','font-size':'14'},i<2?'1':'0')}
  add('text',{x:155,y:45,fill:'#345b41','font-size':'14'},'zwei benachbarte Einsen = 2er-Paket');
  return svg;
 }
 if(['AND','OR','NOT','NAND','NOR','XOR','XNOR'].includes(kind)){
  svg.setAttribute('viewBox','0 0 280 78');svg.setAttribute('aria-label',kind+'-Gatter-Beispiel');
  const inv=['NOT','NAND','NOR','XNOR'].includes(kind),one=kind==='NOT';
  add('path',{d:one?'M8 38 H78':'M8 22 H78 M8 54 H78',stroke:'#557660','stroke-width':'2',fill:'none'});
  add('rect',{x:78,y:10,width:82,height:56,fill:'#e2eee1',stroke:'#174d36','stroke-width':'2'});
  add('text',{x:119,y:43,'text-anchor':'middle',fill:'#174d36','font-size':'14','font-weight':'700'},({AND:'&',NAND:'&',OR:'≥1',NOR:'≥1',XOR:'=1',XNOR:'=1',NOT:'1'})[kind]||kind);
  if(inv)add('circle',{cx:165,cy:38,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'});
  add('path',{d:'M'+(inv?170:160)+' 38 H246',stroke:'#557660','stroke-width':'2',fill:'none'});
  add('text',{x:8,y:one?33:17,fill:'#345b41','font-size':'11'},'A');
  if(!one)add('text',{x:8,y:70,fill:'#345b41','font-size':'11'},'B');
  add('text',{x:249,y:34,fill:'#345b41','font-size':'11'},'Y');
  return svg;
 }
 svg.setAttribute('viewBox','0 0 310 78');svg.setAttribute('aria-label','Beispiel einer Schaltung mit zwei Gattern');
 add('path',{d:'M8 22 H74 M8 54 H74 M142 38 H196 M260 38 H300',stroke:'#557660','stroke-width':'2',fill:'none'});
 add('rect',{x:74,y:10,width:68,height:56,fill:'#e2eee1',stroke:'#174d36','stroke-width':'2'});
 add('text',{x:108,y:43,'text-anchor':'middle',fill:'#174d36','font-size':'13','font-weight':'700'},'&');
 add('rect',{x:196,y:16,width:64,height:44,fill:'#e2eee1',stroke:'#174d36','stroke-width':'2'});
 add('text',{x:228,y:43,'text-anchor':'middle',fill:'#174d36','font-size':'13','font-weight':'700'},'≥1');
 add('text',{x:8,y:17,fill:'#345b41','font-size':'11'},'A');
 add('text',{x:8,y:70,fill:'#345b41','font-size':'11'},'B');
 add('text',{x:162,y:28,fill:'#345b41','font-size':'11'},'C');
 add('text',{x:298,y:34,fill:'#345b41','font-size':'11'},'Y');
 return svg;
}
function shuffledChoices(task){
 const choices=task.choices||[];
 if(choices.length<2)return choices;
 const idOf=c=>String(typeof c==='string'?c:c.id);
 const key='logic:choice-order:'+participant+':'+assignment.id+':'+task.id;
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null');
  if(Array.isArray(saved)&&saved.length===choices.length&&new Set(saved).size===choices.length&&saved.every(id=>choices.some(c=>idOf(c)===id)))return saved.map(id=>choices.find(c=>idOf(c)===id));
 }catch{}
 const mixed=choices.slice();
 for(let i=mixed.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[mixed[i],mixed[j]]=[mixed[j],mixed[i]]}
 try{localStorage.setItem(key,JSON.stringify(mixed.map(idOf)))}catch{}
 return mixed;
}
function taskCard(task){
 const section=el('section','panel task'),head=el('div','sectionhead');
 head.append(el('div','eyebrow small',task.title||'Aufgabe'));
 if(task.weight)head.append(el('span','pill',task.weight+(payload.lesson.level===3?' %':' Punkt(e)')));
 section.append(head,el('p','muted',task.prompt||''));
 const example=exampleFor(task),card=el('aside','example-box'),title=el('strong','','Beispiel · '+(task.title||'zur Frage')),copy=el('p','',example.text);
 card.append(title,copy);
 if(example.gate)card.append(exampleGraphic(example.gate));
 if(example.visual)card.append(exampleGraphic(example.visual));
 const details=el('details','q1-reference'),summary=el('summary','','Beispiel nachschlagen');details.append(summary,card);section.append(details);return section;
}
function renderChoice(task,root){
 const holder=taskCard(task);
 shuffledChoices(task).forEach(choice=>{
  const value=typeof choice==='string'?choice:choice.id,label=typeof choice==='string'?choice:choice.label;
  const row=el('label','choice'),input=el('input');input.type='radio';input.name=task.id;input.value=value;input.checked=answers[task.id]===value;
  input.addEventListener('change',()=>{answers[task.id]=value;draftSave()});row.append(input,el('span','',label));holder.append(row);
 });root.append(holder);
}
function renderVector(task,root){
 const holder=taskCard(task),order=task.order||[];
 let vals=Array.isArray(answers[task.id])?answers[task.id]:Array(16).fill('?');
 const table=el('table',task.type==='kv'?'q1-assessment-kv':'q1-mini-truth q1-assessment-truth');
 function cell(n,index,parent){const b=el('button','cellbtn',vals[index]);b.type='button';b.dataset.value=vals[index];b.setAttribute('aria-label','Minterm '+n+', Wert '+vals[index]);b.title='Zeile '+n+' · antippen zum Ändern';b.onclick=()=>{const next=vals[index]==='?'?'0':vals[index]==='0'?'1':'?';vals[index]=next;b.textContent=next;b.dataset.value=next;b.setAttribute('aria-label','Minterm '+n+', Wert '+next);answers[task.id]=vals;draftSave()};parent.append(b)}
 const head=table.insertRow();
 if(task.type==='kv'){
  // Keep the assignment's existing order; derive Gray-code labels from its actual minterms.
  const bits=n=>n.toString(2).padStart(4,'0'),pair=(n,i,j)=>bits(n)[i]+bits(n)[j];
  head.append(el('th','','BD / AC'));order.slice(0,4).forEach(n=>head.append(el('th','',pair(n,0,2))));
  for(let r=0;r<4;r++){const row=table.insertRow();row.append(el('th','',pair(order[r*4],1,3)));for(let c=0;c<4;c++){const i=r*4+c;cell(order[i],i,row.insertCell())}}
 }else{
  ['Nr.','A','B','C','D','Y'].forEach(v=>head.append(el('th','',v)));
  order.forEach((n,i)=>{const row=table.insertRow();[n,...n.toString(2).padStart(4,'0')].forEach(v=>row.insertCell().textContent=v);cell(n,i,row.insertCell())});
 }
 holder.append(table,el('p','muted','Antippen ändert den Wert: offen → 0 → 1.'));root.append(holder);
}
function renderPackages(task,root){
 const holder=taskCard(task),choices=task.candidates||[],selected=new Set(answers.packages||[]);
 choices.forEach(c=>{const row=el('label','package'),input=el('input');input.type='checkbox';input.value=c.id;input.checked=selected.has(c.id);input.addEventListener('change',()=>{if(input.checked)selected.add(c.id);else selected.delete(c.id);answers.packages=Array.from(selected);draftSave()});row.append(input,el('span','',c.label));holder.append(row)});
 root.append(holder);
}
function renderCircuit(task,root){
 const holder=taskCard(task),spec=Array.isArray(answers.circuit)?answers.circuit:[{},{},{}],types=task.gateTypes||['AND','OR'];
 for(let i=0;i<3;i++){
  const row=el('div','gate-row');row.append(el('strong','','Gatter '+(i+1)));
  const sources=['A','B','C','D'];for(let j=0;j<i;j++)sources.push('G'+(j+1));
  const makeSelect=(label,opts,value,field)=>{
   const s=el('select');s.setAttribute('aria-label',label);
   const p=el('option','','Bitte wählen');p.value='';s.append(p);
   opts.forEach(o=>{const q=el('option','',o);q.value=o;s.append(q)});
   s.value=value||'';s.addEventListener('change',()=>{spec[i]=spec[i]||{};spec[i][field]=s.value;answers.circuit=spec;draftSave()});return s;
  };
  row.append(makeSelect('Gatter '+(i+1)+' Funktion',types,spec[i]?.op,'op'),
   makeSelect('Gatter '+(i+1)+' Eingang A',sources,spec[i]?.a,'a'),
   makeSelect('Gatter '+(i+1)+' Eingang B',sources,spec[i]?.b,'b'));
  holder.append(row);
 }
 holder.append(el('p','muted','Ein NOT-Gatter verwendet nur Eingang A. Ein späteres Gatter darf den Ausgang eines früheren Gatters nutzen.'));
 root.append(holder);
}
function validAnswers(){
 for(const task of assignment.items){
  if(task.type==='choice'&&(!answers[task.id]||!task.choices.some(c=>(typeof c==='string'?c:c.id)===answers[task.id])))return false;
  if(task.type==='vector'||task.type==='kv'){const v=answers[task.id];if(!Array.isArray(v)||v.length!==16||v.some(x=>x!=='0'&&x!=='1'))return false}
  if(task.type==='packages'&&(!Array.isArray(answers.packages)||answers.packages.length===0))return false;
  if(task.type==='circuit'){
   if(!Array.isArray(answers.circuit)||answers.circuit.length!==3)return false;
   if(answers.circuit.some(g=>!g.op||!g.a||(g.op!=='NOT'&&!g.b)))return false;
  }
 }
 return true;
}
function makeSubmission(){
 const out={};
 for(const task of assignment.items){
  if(task.type==='choice')out[task.id]=answers[task.id];
  if(task.type==='vector'||task.type==='kv')out[task.id]=(answers[task.id]||[]).join('');
  if(task.type==='packages')out.packages=answers.packages||[];
  if(task.type==='circuit')out.circuit=answers.circuit||[];
 }
 return out;
}
function render(){
 assignment=payload.assignment;draftKey='logic:draft:'+participant+':'+lessonId+':'+assignment.attempt;
 const legacyDraftKey='logic:draft:'+lessonId+':'+assignment.attempt;
 try{
  const saved=localStorage.getItem(draftKey),legacy=localStorage.getItem(legacyDraftKey);
  answers=JSON.parse(saved||legacy||'{}');
  if(!saved&&legacy)localStorage.setItem(draftKey,legacy);if(saved||legacy)window.Q1Draft?.restored();
 }catch{answers={}}
 $('missionTitle').textContent=payload.lesson.title;
 $('missionMeta').textContent='Level 0'+payload.lesson.level+' · Versuch '+assignment.attempt+(payload.lesson.date?' · '+new Date(payload.lesson.date+'T12:00:00').toLocaleDateString('de-DE'):'');
 $('rubric').textContent=payload.lesson.level===3?'Wahrheitstabelle 20 % · KV-Zellen 20 % · Paketbildung 25 % · minimierte Gleichung 20 % · Schaltungsfunktion 15 %.':'Acht zufällig ausgewählte Fragen aus dem Aufgabenpool. Jede Frage zählt gleich viel.';
 $('competencies').textContent=Array.isArray(payload.lesson.competencies)&&payload.lesson.competencies.length?'Kompetenzen: '+payload.lesson.competencies.join(' · '):'';
 const root=$('tasks');root.replaceChildren();
 assignment.items.forEach(task=>{if(task.type==='choice')renderChoice(task,root);else if(task.type==='vector'||task.type==='kv')renderVector(task,root);else if(task.type==='packages')renderPackages(task,root);else if(task.type==='circuit')renderCircuit(task,root)});
 if(payload.lesson.level===3&&root.children.length===5){root.classList.add('q1-kv-assessment');const cards=[...root.children],col=el('div','q1-assessment-terms');cards[2].before(col);col.append(cards[2],cards[3]);const d=el('details','q1-reference q1-assessment-circuit');d.append(el('summary','','Schaltungsentwicklung · 15 %'));cards[4].before(d);d.append(cards[4]);}
 $('loading').classList.add('hidden');$('missionApp').classList.remove('hidden');
}
$('answerForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!validAnswers()){say('Bitte fülle zuerst jede Teilaufgabe aus.','error');return}
 if(!window.confirm('Alle Aufgaben sind ausgefüllt. Diesen Versuch verbindlich abgeben?'))return;
 draftSave();const b=$('submitButton');b.disabled=true;say('Abgabe wird sicher gespeichert …');
 try{
  const result=await window.TW.api('logic/submit',{assignment:assignment.id,answers:makeSubmission()});
  try{localStorage.removeItem(draftKey)}catch{}$('missionApp').classList.add('hidden');$('submitted').classList.remove('hidden');
  $('submittedText').textContent=result.message||'Die Lehrkraft prüft deine Abgabe. Eine Note erscheint erst nach der Freigabe.';
 }catch(err){const released=String(err.message||'').includes('GRADE_RELEASED');say(released?'Diese Note wurde bereits freigegeben. Weitere Versuche sind geschlossen.':(err.status===401?'Deine Sitzung ist abgelaufen. Melde dich auf der Kursübersicht erneut an. ':'Speichern fehlgeschlagen. Deine Antworten bleiben auf diesem Gerät als Entwurf erhalten. ')+(err.message||''),'error');b.disabled=false}
});
try{
 if(!lessonId||!courseId||!window.TW.cloud.hasSession()){location.replace('index.html?login=1');return}
 payload=await window.TW.api('logic/start',{lesson:lessonId});
 render();
}catch(err){$('loading').textContent=String(err.message||'').includes('LEVEL_LOCKED')?'Schließe zuerst das Training dieses Levels (mindestens 80 %) und den Kernpfad des vorherigen Levels ab.':err.status===401||err.status===403?'Diese Mission ist nicht verfügbar. Prüfe deine Anmeldung, Kursfreigabe und den Status der Stunde.':err.message||'Die Mission konnte nicht geladen werden.'}
})();
