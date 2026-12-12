'use strict';
(() => {
  const root=document.querySelector('[id^="depthCards"]');
  if(!root||!window.TW?.api)return;
  const suffix=Number(root.id.slice('depthCards'.length));
  if(!Number.isFinite(suffix))return;
  const level=suffix+1;
  const course=localStorage.getItem('logic:q1-course')||'';
  const participant=window.TW.cloud?.participantKey?.()||'device';
  const xpLine=document.getElementById('xp'+suffix);
  const names=['Discover','Training','Challenge','Deep Dive','Boss Mission'];
  let activeStation=-1, seconds=Array(5).fill(0), lastTick=performance.now(), lastAction=Date.now();
  ['pointerdown','keydown','touchstart'].forEach(n=>document.addEventListener(n,()=>lastAction=Date.now(),{passive:true}));
  setInterval(()=>{const now=performance.now();if(activeStation>=0&&!document.hidden&&document.hasFocus()&&Date.now()-lastAction<60000)seconds[activeStation]=Math.min(7200,seconds[activeStation]+Math.min(2,(now-lastTick)/1000));lastTick=now},1000);
  const paths={1:'anwendung.html',2:'lockdown/index.html'};
  const examples={
    '1-0':{title:'NAND-Beispiel',text:'Bei A=1 und B=1 liefert AND eine 1. NAND kehrt genau diesen Ausgang um: Y=0.',gate:'NAND'},
    '1-1':{title:'XOR-Beispiel',text:'Bei A=1 und B=0 ist genau ein Eingang 1, also Y=1. Bei A=1 und B=1 ist Y=0.',gate:'XOR'},
    '1-2':{title:'NOT mit NAND',text:'Verbinde beide NAND-Eingänge mit A. Für A=0 wird Y=1; für A=1 wird Y=0. Das Gatter arbeitet so wie ein NOT.',visual:'nand-inverter'},
    '1-3':{title:'De-Morgan-Beispiel',text:'A=1, B=0: ¬(A·B)=¬0=1 und ¬A+¬B=0+1=1. NAND und NOT-vor-beiden-Eingängen-mit-OR ergeben dieselbe Funktion.',visual:'demorgan'},
    '1-4':{title:'Halbaddierer-Beispiel',text:'A=1, B=1: Die Summe ist XOR=0, der Übertrag ist AND=1. Deshalb braucht der Halbaddierer zwei Ausgänge.',visual:'half-adder'},
    '2-0':{title:'Entwicklungsweg',text:'Beispiel Türsignal: erst festlegen, wann die Tür öffnen soll; dann alle Eingabefälle notieren; daraus Gleichung und Schaltplan ableiten.'},
    '2-1':{title:'DNF-Beispiel',text:'DNF heißt: UND-Terme werden mit ODER verbunden. Für Y=A ODER B lautet die kanonische DNF ¬A·B + A·¬B + A·B; vereinfacht Y=A+B.',visual:'dnf'},
    '2-2':{title:'NOT-und-OR-Beispiel',text:'A=0, B=0: NOT macht aus A eine 1; danach gilt 1 ODER 0, also Y=1.',visual:'not-or'},
    '2-3':{title:'Schaltnetz-Beispiel',text:'Bei einem AND-Gatter hängt Y nur von den aktuellen Werten A und B ab. Es merkt sich nicht, was vorher geschah.',gate:'AND'},
    '2-4':{title:'Vollständiger Test',text:'Bei drei binären Eingängen gibt es 2³=8 Kombinationen. Vergleiche jede Tabellenzeile mit dem Ausgang der Schaltung.'},
    '3-0':{title:'Paketgrößen',text:'Ein KV-Paket umfasst 1, 2, 4, 8 oder 16 Zellen. Ein Dreierpaket ist nicht zulässig.'},
    '3-1':{title:'4er-Paket',text:'In einem 4er-Paket wechseln zwei von vier Variablen. Diese beiden Variablen verschwinden im vereinfachten Term.'},
    '3-2':{title:'Überlappung',text:'Eine Eins darf in zwei Paketen liegen, wenn dadurch alle Einsen mit größeren Gruppen abgedeckt werden.'},
    '3-3':{title:'Don’t-Care',text:'Ein Don’t-Care-Wert bedeutet: 0 oder 1 ist beides zulässig. Wähle den Wert, der die größeren Gruppen ermöglicht.'},
    '3-4':{title:'Große Gruppen',text:'Ein 8er-Paket lässt nur eine von vier Variablen übrig. Es ist meist günstiger als mehrere kleinere Pakete.'},
    '4-0':{title:'RS-Latch-Beispiel',text:'Nach S=1 und R=0 steht Q auf 1. Werden anschließend S=0 und R=0, hält die Rückkopplung den gespeicherten Wert.'},
    '4-1':{title:'D-Flipflop-Beispiel',text:'Wenn D=1 ist und CLK von 0 auf 1 steigt, übernimmt Q den Wert 1. Danach bleibt Q auch bei D=0 bis zur nächsten steigenden Flanke 1.'},
    '4-2':{title:'Zustände kodieren',text:'Ein Bit unterscheidet 2 Zustände: 0 und 1. Zwei Bits unterscheiden 4: 00, 01, 10 und 11.'},
    '4-3':{title:'JK-Flipflop-Beispiel',text:'Bei J=K=1 wird Q an der aktiven Taktflanke umgeschaltet: 0 wird 1, 1 wird 0.'},
    '4-4':{title:'Zähler-Beispiel',text:'Bei einem 2-Bit-Aufwärtszähler kippt das niedrige Bit bei jedem Takt. Das obere Bit kippt, wenn das niedrige Bit zuvor 1 war.'}
  };
  const score=q=>q.reduce((n,x,i)=>n+(x.done&&i<3?x.xp:0),0);
  function button(label,fn,cls='depth-choice'){
    const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;
  }
  function shuffledChoices(choices,station){
    if(!Array.isArray(choices))return [];
    const key='logic:xp-choice-order:'+participant+':'+course+':'+level+':'+station;
    try{
      const saved=JSON.parse(localStorage.getItem(key)||'null');
      if(Array.isArray(saved)&&saved.length===choices.length&&new Set(saved).size===choices.length&&saved.every(x=>choices.includes(x)))return saved;
    }catch{}
    const mixed=choices.slice();
    for(let i=mixed.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[mixed[i],mixed[j]]=[mixed[j],mixed[i]]}
    try{localStorage.setItem(key,JSON.stringify(mixed))}catch{}
    return mixed;
  }
  function gateDiagram(gate){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 250 76');svg.setAttribute('class','gate-example');svg.setAttribute('role','img');svg.setAttribute('aria-label',gate+'-Gatter-Beispiel');
    const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text)n.textContent=text;svg.append(n);return n};
    const neg=['NAND','NOR','XNOR','NOT'].includes(gate),one=gate==='NOT',sym={AND:'&',NAND:'&',OR:'≥1',NOR:'≥1',XOR:'=1',XNOR:'=1',NOT:'1'}[gate]||gate;
    add('path',{d:(one?'M8 38 H84':'M8 22 H84 M8 54 H84')+(neg?' M176 38 H232':' M164 38 H232'),stroke:'#47775b','stroke-width':'2',fill:'none'});
    add('rect',{x:84,y:10,width:80,height:56,fill:'#e5f1e5',stroke:'#174d36','stroke-width':'2'});
    add('text',{x:124,y:43,'text-anchor':'middle',fill:'#174d36','font-size':'15','font-weight':'700'},sym);
    add('text',{x:8,y:one?33:17,fill:'#174d36','font-size':'12'},'A');
    if(!one)add('text',{x:8,y:70,fill:'#174d36','font-size':'12'},'B');
    add('text',{x:233,y:42,fill:'#174d36','font-size':'12'},'Y');
    if(neg)add('circle',{cx:170,cy:38,r:6,fill:'#fff',stroke:'#174d36','stroke-width':'2'});
    return svg;
  }
  function specialDiagram(kind){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text)n.textContent=text;svg.append(n);return n};
    const wire=d=>add('path',{d,stroke:'#557660','stroke-width':'2',fill:'none'});
    const block=(x,y,w,h,label)=>{const neg=label==='NOT',bw=w-(neg?10:0),symbol=({AND:'&',NAND:'&',OR:'≥1',NOR:'≥1',XOR:'=1',XNOR:'=1',NOT:'1'})[label]||label;add('rect',{x,y,width:bw,height:h,fill:'#e2eee1',stroke:'#174d36','stroke-width':'2'});add('text',{x:x+bw/2,y:y+h/2+5,'text-anchor':'middle',fill:'#174d36','font-size':'13','font-weight':'700'},symbol);if(neg)add('circle',{cx:x+w-5,cy:y+h/2,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'})};
    const text=(x,y,value,size=12)=>add('text',{x,y,fill:'#345b41','font-size':size},value);
    svg.setAttribute('class','gate-example wide-example');svg.setAttribute('role','img');
    if(kind==='nand-inverter'){
      svg.setAttribute('viewBox','0 0 270 82');svg.setAttribute('aria-label','A teilt sich auf beide Eingänge eines NAND-Gatters auf; der Ausgang ist nicht A');
      wire('M12 41 H42 V23 H82 M42 41 V59 H82');block(82,13,80,56,'NAND');
      add('circle',{cx:167,cy:41,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'});wire('M172 41 H244');text(7,37,'A');text(207,34,'¬A',13);
      return svg;
    }
    if(kind==='demorgan'){
      svg.setAttribute('viewBox','0 0 440 118');svg.setAttribute('aria-label','Vergleich der gleichwertigen Schaltungen NAND mit A und B sowie NOT A oder NOT B');
      text(10,14,'NAND: ¬(A·B)',12);text(222,14,'NOT A + NOT B',12);
      wire('M10 44 H51 M10 82 H51');text(10,40,'A');text(10,96,'B');block(51,34,72,58,'AND');
      add('circle',{cx:128,cy:63,r:5,fill:'#ffffff',stroke:'#174d36','stroke-width':'2'});wire('M133 63 H204');text(165,53,'Y');
      wire('M220 42 H256 M220 82 H256');text(220,38,'A');text(220,96,'B');block(256,29,44,28,'NOT');block(256,68,44,28,'NOT');
      wire('M300 43 H322 V52 H332 M300 82 H322 V74 H332');block(332,40,58,46,'OR');wire('M390 63 H428');text(402,53,'Y');
      return svg;
    }
    if(kind==='half-adder'){
      svg.setAttribute('viewBox','0 0 370 126');svg.setAttribute('aria-label','Halbaddierer mit XOR-Ausgang Summe S und AND-Ausgang Übertrag');
      wire('M12 32 H80 M12 56 H80 M12 82 H80 M12 106 H80');text(8,28,'A');text(8,52,'B');text(8,78,'A');text(8,102,'B');
      block(80,17,84,54,'XOR');block(80,76,84,42,'AND');
      wire('M164 44 H280');wire('M164 97 H280');text(286,48,'S · Summe',12);text(286,101,'C · Übertrag',12);
      return svg;
    }
    if(kind==='dnf'){
      svg.setAttribute('viewBox','0 0 380 126');svg.setAttribute('aria-label','Zwei UND-Terme werden mit ODER verknüpft; das ist die Struktur einer DNF');
      wire('M10 29 H75 M10 52 H75 M10 77 H75 M10 100 H75');text(4,25,'A');text(4,48,'B');text(4,73,'C');text(4,96,'D');
      block(75,16,76,50,'AND');block(75,70,76,50,'AND');wire('M151 41 H198 V55 H228 M151 95 H198 V70 H228');block(228,47,68,48,'OR');wire('M296 71 H367');text(346,61,'Y');
      return svg;
    }
    if(kind==='not-or'){
      svg.setAttribute('viewBox','0 0 350 88');svg.setAttribute('aria-label','A wird zuerst negiert; danach verknüpft ein OR-Gatter nicht A mit B');
      wire('M10 29 H70');text(6,23,'A');block(70,10,70,38,'NOT');wire('M140 29 H207');wire('M10 70 H207');text(6,84,'B');
      block(207,17,70,50,'OR');wire('M277 42 H344');text(320,33,'Y');
      return svg;
    }
    return svg;
  }
  function addExample(box,station){
    const example=examples[level+'-'+station];
    if(!example)return;
    const card=document.createElement('aside');card.className='example-box';
    const title=document.createElement('strong');title.textContent='Beispiel · '+example.title;
    const text=document.createElement('p');text.textContent=example.text;
    card.append(title,text);
    if(example.gate)card.append(gateDiagram(example.gate));
    if(example.visual)card.append(specialDiagram(example.visual));
    box.append(card);
  }
  function progress(questions,message=''){
    const core=questions.slice(0,3).filter(q=>q.done).length;
    const earned=score(questions);
    if(xpLine)xpLine.textContent=message||earned+' / 300 Kernpfad-XP · '+core+'/3 Pflichtstationen · '+(core===3?'Kernpfad bestanden':'Kernpfad offen');
  }
  async function refreshUnlock(questions){
    progress(questions);
    if(!questions.slice(0,3).every(q=>q.done)||!paths[level])return;
    try{
      const data=await window.TW.api('logic/studentDashboard',{course});
      const next=level+1;
      if((data.levels||[]).includes(next)){
        progress(questions,'Kernpfad bestanden · Level 0'+next+' ist freigeschaltet.');
        if(root.querySelector('a.q1-next-level'))return;
        const a=document.createElement('a');a.className='button quiet q1-next-level';a.href=paths[level];a.textContent='Weiter zu Level 0'+next+' →';
        root.append(a);
      }else if((data.configuredLevels||[]).includes(next)){
        progress(questions,'Kernpfad bestanden · Level 0'+next+' wird jetzt freigeschaltet.');
      }else{
        progress(questions,'Kernpfad bestanden · Die Lehrkraft hat Level 0'+next+' noch nicht für den Kurs geöffnet.');
      }
    }catch{}
  }
  let requestNo=0;
  async function start(){
    const request=++requestNo;activeStation=-1;root.replaceChildren();
    if(!course){progress([],'Melde dich auf der Kursübersicht an, um den Lernpfad zu öffnen.');return}
    try{
      const questions=await Promise.all(names.map((_,station)=>window.TW.api('logic/xpQuestion',{level,station,course})));
      if(request!==requestNo)return;
      const reload=button('Trainingsstand aktualisieren',()=>start(),'button quiet');
      root.append(reload);
      const training=questions.find(q=>q.trainingRequired);
      if(training){const p=document.createElement('p');p.className='muted';p.textContent='🔒 Alle Trainingsaufgaben bearbeiten und mindestens 80 % im Durchschnitt erreichen. Danach werden die Missionen nacheinander freigegeben.';root.append(p);}
      progress(questions);
      questions.forEach((q,station)=>{
        const box=document.createElement('details');box.className='card depth-station';box.open=!q.done&&station===questions.findIndex(x=>!x.done);
        if(box.open)activeStation=station;
        box.addEventListener('toggle',()=>{if(box.open)activeStation=station;else if(activeStation===station)activeStation=-1});
        box.addEventListener('pointerdown',()=>{if(box.open)activeStation=station});box.addEventListener('focusin',()=>{if(box.open)activeStation=station});
        const summary=document.createElement('summary');summary.textContent=names[station]+' · '+q.xp+' XP'+(q.done?' ✓':q.locked?' · 🔒':'');box.append(summary);
        if(q.locked&&!q.done){
          const p=document.createElement('p');p.className='muted';p.textContent=q.reason||'Diese Mission wird nach der vorherigen Pflichtstation freigeschaltet.';box.append(p);
          if(q.reason==='TRAINING_REQUIRED'||q.trainingRequired){
            box.append(button('Zum Training ↑',()=>{const t=document.querySelector('#quiz,#table,#truth');if(t)t.scrollIntoView({block:'center'});else window.scrollTo(0,0)},'button quiet'));
          }
        }else if(q.done){
          const p=document.createElement('p');p.className='good';p.textContent='Station abgeschlossen.';box.append(p);
        }else{
          const prompt=document.createElement('p');prompt.className='depth-question';prompt.textContent=q.question;box.append(prompt);
          addExample(box,station);
          const feedback=document.createElement('p');feedback.className='muted depth-feedback';feedback.setAttribute('aria-live','polite');box.append(feedback);
          const choices=document.createElement('div');choices.className='depth-choices';
          shuffledChoices(q.choices||[],station).forEach(choice=>choices.append(button(choice,async event=>{
            const target=event.currentTarget;
            choices.querySelectorAll('button').forEach(b=>b.disabled=true);
            feedback.textContent='Antwort wird geprüft …';
            try{
              const result=await window.TW.api('logic/xpAnswer',{level,station,answer:choice,course,seconds:Math.round(seconds[station])});
              seconds[station]=0;
              if(!result.correct){feedback.textContent='Noch nicht richtig. Vergleiche deine Antwort mit dem Beispiel und probiere es erneut.';window.Q1Hints?.xp(level,station,false,feedback);choices.querySelectorAll('button').forEach(b=>b.disabled=false);return}
              window.Q1Hints?.xp(level,station,true,feedback);
              target.classList.add('answer-good');
              q.done=true;
              feedback.textContent=(result.awarded?'+'+result.xp+' XP · ':'Bereits abgeschlossen · ')+(result.explanation||'Richtig.');
              summary.textContent=names[station]+' · '+q.xp+' XP ✓';
              const completed=questions.slice(0,3).every(x=>x.done);
              if(completed)await refreshUnlock(questions);else progress(questions);
              if(questions.some(x=>!x.done))box.append(button('Weitere Mission öffnen →',()=>start(),'button quiet'));
            }catch(err){
              feedback.textContent=err.message||'Die Antwort konnte nicht gespeichert werden.';
              choices.querySelectorAll('button').forEach(b=>b.disabled=false);
            }
          })));
          box.append(choices);
        }
        root.append(box);
      });
      await refreshUnlock(questions);
    }catch(err){
      if(request!==requestNo)return;
      root.append(button('Erneut laden',()=>start(),'button quiet'));
      progress([],'Lernpfad konnte nicht geladen werden: '+(err.message||'Melde dich erneut auf der Kursübersicht an.'));
    }
  }
  window.addEventListener('q1-training-updated',()=>{if(root.querySelector('.depth-station')&&!root.querySelector('.depth-choice:not(:disabled)'))start()});
  start();
})();