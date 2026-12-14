'use strict';
(() => {
  const $ = TW.$;
  const KEY = 'tw51:linefollower:student';
  let levels = [];
  let state = null;
  let revision = 0;
  let released = false;
  let releasedAt = null;
  let saveTimer = null;
  let saving = false;
  let dirty = false;
  let conflict = false;
  let activeLevel = 1;
  let studentSeed = '';
  let competency=null;
  let unlockedMissions=[];
  const completedMission=(n,source=state)=>n===8?source.readyForReview===true:source.completed.includes(n);
  const retakeFor=n=>state?.retakes?.[n];
  const lessonState=n=>retakeFor(n)?.draft||state;
  const clone=o=>JSON.parse(JSON.stringify(o));

  // Stable per-student permutations. Original question and answer indices
  // remain the canonical identifiers for storage, grading and teacher review.
  function shuffleIndices(count, seed) {
    let h = 2166136261;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const indices = Array.from({length: count}, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(h / 4294967296 * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices;
  }

  function rotatedIndices(count,seed,attempt=0,correct=null,slot=null){
    const order=shuffleIndices(count,seed);
    if(!count)return order;
    const shift=slot===null?attempt%count:((order.indexOf(correct)-slot-attempt)%count+count)%count;
    return order.slice(shift).concat(order.slice(0,shift));
  }
  function quizOrder(level,question,index,displayIndex){
    const count=question.choices.length;
    const offset=shuffleIndices(count,studentSeed+'|slots|'+level.id)[0];
    return rotatedIndices(count,studentSeed+'|lf|'+level.id+'|'+index,(Number(lessonState(level.id).attempts[String(level.id)])||0)+(retakeFor(level.id)?.draft?retakeFor(level.id).count:0),question.correct,(displayIndex+offset)%count);
  }
  const blankState = () => ({
    version: 1,
    activeLevel: 1,
    completed: [],
    answers: {},
    attempts: {},
    scores: {},
    readyForReview: false,
    reflection: '',
    applications: {}
  });

  function showGate(message, needsLogin = false) {
    $('studentApp').classList.add('lf-hidden');
    $('studentTools').classList.add('lf-hidden');
    $('loginGate').classList.remove('lf-hidden');
    $('gateMessage').textContent = message || '';
    $('gateIntro').textContent = needsLogin ? 'Bitte melde dich im EF-Schülerbereich mit deinem Kurscode an.' : 'Der Lernpfad konnte gerade nicht geöffnet werden. Deine bestehende Anmeldung bleibt erhalten.';
    $('gateRetry').classList.toggle('lf-hidden', needsLogin);
  }

  function normalizeState(raw) {
    const base = blankState();
    if (!raw || typeof raw !== 'object') return base;
    return {
      ...base,
      ...raw,
      completed: Array.isArray(raw.completed) ? raw.completed.filter(n => Number.isInteger(n) && n >= 1 && n <= 7) : [],
      answers: raw.answers && typeof raw.answers === 'object' ? raw.answers : {},
      attempts: raw.attempts && typeof raw.attempts === 'object' ? raw.attempts : {},
      scores: raw.scores && typeof raw.scores === 'object' ? raw.scores : {},
      readyForReview: raw.readyForReview === true,
      reflection: typeof raw.reflection === 'string' ? raw.reflection : '',
      applications: raw.applications && typeof raw.applications === 'object' && !Array.isArray(raw.applications) ? raw.applications : {},
      retakes: raw.retakes && typeof raw.retakes==='object'&&!Array.isArray(raw.retakes)?raw.retakes:{}
    };
  }

  function firstIncomplete() {
    for (let i = 1; i <= 7; i++) {
      if (!state.completed.includes(i)) return i;
    }
    return 8;
  }

  function levelIsOpen(n) {
    return n <= firstIncomplete() || completedMission(n) || unlockedMissions.includes(n);
  }

  function saveSoon() {
    if (!state || conflict) return;
    dirty = true;
    $('syncStatus').textContent = 'Speichert Lernstand …';
    try {
      localStorage.setItem(KEY, JSON.stringify({state, revision}));
    } catch {
      $('syncStatus').textContent = 'Lokale Sicherung nicht verfügbar.';
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(sync, 450);
  }

  async function sync() {
    if (!dirty || saving || conflict || !state) return;
    saving = true;
    const snapshot = JSON.stringify(state);
    const baseRevision = revision;
    try {
      const out = await TW.api('linefollower/save', {state: JSON.parse(snapshot), revision: baseRevision});
      revision = out.revision;
      dirty = JSON.stringify(state) !== snapshot;
      $('syncStatus').textContent = dirty ? 'Weitere Änderungen werden gespeichert …' : 'Live gespeichert';
      try {
        localStorage.setItem(KEY, JSON.stringify({state, revision}));
      } catch {}
    } catch (e) {
      dirty = true;
      if (e.status === 409) {
        conflict = true;
        $('syncStatus').textContent = 'Der Lernstand wurde in einem anderen Tab geändert. Lade die Seite neu, bevor du weiterarbeitest.';
      } else {
        $('syncStatus').textContent = 'Noch nicht übertragen: ' + e.message;
      }
    } finally {
      saving = false;
      if (dirty && !conflict) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(sync, 1800);
      }
    }
  }

  async function saveNow() {
    clearTimeout(saveTimer);
    if (!dirty) return true;
    await sync();
    return !dirty && !conflict;
  }

  function renderProgress() {
    const completed = state.completed.length;
    const percent = Math.round(completed / 7 * 100);
    $('progressTitle').textContent = completed === 7 ? 'Alle sieben Missionen abgeschlossen' : 'Mission ' + Math.min(firstIncomplete(), 7) + ' von 7 wartet auf dich';
    $('progressCopy').textContent = 'Missionen abgeschlossen: ' + completed + ' von 7';
    $('progressBar').style.width = percent + '%';
    document.querySelector('.lf-progress-track').setAttribute('aria-valuenow', String(percent));
  }

  const mapPrefKey='tw:ef:mission-map-collapsed';
  function setMapCollapsed(collapsed,remember=true){
    $('missionMap').hidden=collapsed;
    $('missionGrid').classList.toggle('map-collapsed',collapsed);
    const toggle=$('toggleMissionMap');
    toggle.setAttribute('aria-expanded',String(!collapsed));
    toggle.textContent=collapsed?'▶ Missionskarte öffnen':'◀ Missionskarte einklappen';
    if(remember)try{localStorage.setItem(mapPrefKey,collapsed?'1':'0')}catch{}
  }
  function initMapPreference(){
    let pref=null;try{pref=localStorage.getItem(mapPrefKey)}catch{}
    setMapCollapsed(pref===null?window.matchMedia('(max-width:1050px)').matches:pref==='1',false);
    $('toggleMissionMap').onclick=()=>setMapCollapsed(!$('missionMap').hidden);
  }
  function missionSnapshot(n,source=state){
    const out=blankState(),key=String(n);
    out.activeLevel=n;
    for(const [k,v] of Object.entries(source.answers||{}))if(k.startsWith('l'+n+'q'))out.answers[k]=v;
    for(const field of ['attempts','scores','applications'])if(source[field]?.[key]!==undefined)out[field][key]=clone(source[field][key]);
    if(n===8){out.readyForReview=!!source.readyForReview;out.reflection=source.reflection||'';}else if(source.completed.includes(n))out.completed=[n];
    return out;
  }
  function missionPoints(n,source){
    return TW.lfOverview.metrics({id:studentSeed,state:source},levels).parts.find(p=>p.id===n)?.p??0;
  }
  function startRetake(n){
    if(conflict||!levelIsOpen(n))return;
    if(!confirm(retakeFor(n)?.draft?'Diese laufende Wiederholung zurücksetzen? Die bisherige gewertete Leistung bleibt erhalten.':'Mission neu bearbeiten? Antworten und Versuche werden für den neuen Durchgang zurückgesetzt. Deine bisherige gewertete Leistung bleibt erhalten.'))return;
    state.retakes||={};
    const r=state.retakes[n]||{count:0};
    r.count=Math.min(1000,r.count+1);
    r.draft=blankState();r.draft.activeLevel=n;state.retakes[n]=r;
    render();saveSoon();missionTop();
  }
  function finishRetake(level){
    const n=level.id,key=String(n),r=retakeFor(n),draft=r.draft;
    if(n===8){draft.readyForReview=true;draft.reflection=String(draft.applications[key].reason||'').slice(0,1000);}else draft.completed=[n];
    const old=missionSnapshot(n),better=!completedMission(n)||missionPoints(n,draft)>missionPoints(n,old)+1e-8;
    r.last=clone(draft);
    if(better){
      r.previous=old;
      for(const k of Object.keys(state.answers))if(k.startsWith('l'+n+'q'))delete state.answers[k];
      Object.assign(state.answers,draft.answers);
      for(const field of ['attempts','scores','applications'])state[field][key]=clone(draft[field][key]);
      if(n===8){state.readyForReview=true;state.reflection=draft.reflection;}else if(!state.completed.includes(n)){state.completed.push(n);state.completed.sort((a,b)=>a-b);}
    }
    delete r.draft;
    saveSoon();render();
    const box=document.createElement('p');box.className='lf-result pass';box.textContent=better?'Wiederholung bestanden. Die neue Leistung wird gewertet.':'Wiederholung bestanden. Deine bisherige bessere oder gleichwertige Leistung bleibt gewertet.';
    $('lessonContent').prepend(box);
    missionTop();
  }
  async function unlockMission(n){
    await TW.efMissionAccess.student(n,missions=>{unlockedMissions=missions;activeLevel=n;state.activeLevel=n;render();saveSoon();missionTop()});
  }
  function renderMap() {
    const current=levels.find(l=>l.id===activeLevel);
    $('currentMissionCompact').textContent=current?'Mission '+current.id+' · '+current.title:'';
    const root = $('levelMap');
    root.replaceChildren();
    for (const level of levels) {
      const done = completedMission(level.id);
      const open = levelIsOpen(level.id);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lf-level-button' + (done ? ' completed' : '') + (activeLevel === level.id ? ' active' : '') + (competency?.repeat_missions?.includes(level.id)?' ef-repeat':'');
      button.disabled = false;
      if(!open){button.classList.add('lf-locked-access');button.title='Lehrkraft: Mission mit Freischaltpasswort öffnen';}
      button.setAttribute('aria-current', activeLevel === level.id ? 'step' : 'false');
      const number = document.createElement('span');
      number.className = 'lf-level-number';
      number.textContent = done ? '✓' : String(level.id).padStart(2, '0');
      const label = document.createElement('span');
      label.className = 'lf-level-name';
      label.textContent = level.title;
      const tag = document.createElement('span');
      tag.className = 'lf-level-tag';
      tag.textContent = level.tag;
      label.append(tag);
      const status = document.createElement('span');
      status.className = 'lf-level-state';
      status.textContent = retakeFor(level.id)?.draft?'↻':competency?.repeat_missions?.includes(level.id)?'↻':done ? '🏅' : open ? '›' : '🔒';
      button.append(number, label, status);
      button.onclick = () => {
        if (!open){void unlockMission(level.id);return;}
        activeLevel = level.id;
        state.activeLevel = level.id;
        render();
        saveSoon();
        missionTop();
      };
      root.append(button);
    }
    renderProgress();
  }

  function makeQuestion(level, question, index, displayIndex) {
    const work=lessonState(level.id);
    const card = document.createElement('article');
    card.className = 'lf-question';
    const title = document.createElement('p');
    title.className = 'lf-question-title';
    title.textContent = (displayIndex + 1) + '. ' + question.q;
    const options = document.createElement('div');
    options.className = 'lf-options';
    const key = 'l' + level.id + 'q' + (index + 1);
    const saved = work.answers[key];
    const isLocked = work.completed.includes(level.id) || (level.id === 8 && work.readyForReview);
    quizOrder(level,question,index,displayIndex).forEach(optionIndex => {
      const choice = question.choices[optionIndex];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lf-option';
      button.textContent = choice;
      button.setAttribute('aria-pressed', String(saved === optionIndex));
      if (saved === optionIndex && Number.isInteger(work.scores[String(level.id)])) {
        button.classList.add(saved === question.correct ? 'correct' : 'incorrect');
      }
      button.disabled = isLocked;
      button.onclick = () => {
        work.answers[key] = optionIndex;
        delete work.scores[String(level.id)];
        const prior = $('resultBox');
        if (prior) prior.remove();
        options.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',String(b===button));b.classList.remove('correct','incorrect')});
        card.querySelector('.lf-field-feedback')?.remove();
        saveSoon();
      };
      options.append(button);
    });
    const hint = document.createElement('details');
    hint.className = 'lf-hint';
    const summary = document.createElement('summary');
    summary.textContent = 'Hinweis ansehen';
    const hintText = document.createElement('p');
    hintText.textContent = question.hint;
    hint.append(summary, hintText);
    hint.open=Number.isInteger(work.scores[String(level.id)])&&saved!==question.correct;
    card.append(title, options, hint);
    if(Number.isInteger(work.scores[String(level.id)]) && Number.isInteger(saved)){
      const feedback=document.createElement('div');feedback.className='lf-field-feedback '+(saved===question.correct?'ok':'wrong');feedback.setAttribute('role','status');
      const heading=document.createElement('strong');heading.textContent=saved===question.correct?'✓ Richtig':'✗ Deine Antwort ist nicht richtig';feedback.append(heading);
      const explanation=document.createElement('p');explanation.textContent=(saved===question.correct?'':('Deine Auswahl: '+question.choices[saved]+'. '+(question.whyWrong||question.hint||'')+' Richtig ist: '+question.choices[question.correct]+'. '))+question.why;feedback.append(explanation);
      card.append(feedback);
    }
    return card;
  }

  function renderSensorDemo(demo) {
    const lightInput = demo.querySelector('#lightLevel');
    const thresholdInput = demo.querySelector('#thresholdLevel');
    const light = Number(lightInput.value);
    const threshold = Number(thresholdInput.value);
    demo.querySelector('#lightValue').textContent = light + ' %';
    demo.querySelector('#thresholdValue').textContent = threshold + ' %';
    const active = light < threshold;
    demo.querySelector('#sensorLed').classList.toggle('on', active);
    demo.querySelector('#sensorOutput').textContent = active ? 'Steuersignal aktiv · die Schaltung würde reagieren' : 'Steuersignal inaktiv · die Schaltung wartet';
    demo.querySelector('#sensorCaption').textContent = active ? 'Dunkle Spur erkannt' : 'Heller Untergrund erkannt';
    lightInput.oninput = () => renderSensorDemo(demo);
    thresholdInput.oninput = () => renderSensorDemo(demo);
  }

  const missionGuides={"1":{"steps":["Lies ab, welcher Sensor hell oder dunkel erkennt.","Wähle die Eingabe, die Verarbeitung und den Fahrbefehl aus.","Erkläre die drei Schritte als Wirkungskette."],"reason":["Welche Information erfassen die Sensoren?","Wie verarbeitet die Steuerung diese Information?","Wie bewegt sich das Fahrzeug in deiner Situation?"],"starter":"Der Sensor erkennt … . Die Steuerung … . Deshalb fährt der Roboter … ."},"2":{"steps":["Experimentiere oben mit Spannung, Widerstand und Messgeräten.","Berechne den Strom für die angegebenen Werte. Der Rechner hilft dir.","Wähle die Anschlüsse beider Messgeräte."],"reason":["Notiere Formel, eingesetzte Werte und Ergebnis mit Einheit.","Warum muss der Strom durch das Amperemeter fließen?","Was misst das Voltmeter zwischen den Anschlüssen?"],"starter":"Ich berechne I = … . Das Amperemeter …, weil … . Das Voltmeter …, weil … ."},"3":{"steps":["Berechne die Spannung am Vorwiderstand.","Berechne den Mindestwiderstand. Rechne den maximalen Strom zuvor in Ampere um.","Wähle den kleinsten sicheren Lagerwiderstand und teste ihn."],"reason":["Wie entsteht die Spannung am Vorwiderstand?","Welche Formel und Stromstärke nutzt du?","Warum wäre ein kleinerer Widerstand ungeeignet?"],"starter":"Am Widerstand fallen … V ab. Für R rechne ich … . Ein kleinerer Widerstand …, weil … ."},"4":{"steps":["Berechne die Mittelwerte der drei Messungen für Schwarz und Weiß.","Ziehe den kleineren Mittelwert vom größeren ab. Gib den Abstand in Prozentpunkten ein.","Vergleiche ihn mit der Mindestgrenze und wähle den nächsten Versuch."],"reason":["Welche Mittelwerte und welchen Abstand hast du ermittelt?","Ist der Kontrast nach der Mindestgrenze ausreichend?","Welche Messbedingung kann das Ergebnis beeinflussen?"],"starter":"Die Mittelwerte sind … und … . Ihr Abstand beträgt … Prozentpunkte. Verglichen mit der Grenze … . Die Messung kann sich ändern, wenn … ."},"5":{"steps":["Lies den oberen Dunkelwert und unteren Hellwert ab.","Berechne die Mitte und stelle den Schwellenregler darauf ein.","Vergleiche den Testmesswert mit der Schwelle."],"reason":["Wo liegt die Schwelle im Verhältnis zu Schwarz und Weiß?","Welchen Vorteil hat der Abstand zu beiden Bereichen bei Messschwankungen?"],"starter":"Meine Schwelle liegt bei … %. Bei schwankenden Messwerten … ."},"6":{"steps":["Lies das Steuersignal ab und entscheide, ob der Motor läuft.","Teile Motorstrom durch maximalen Steuerstrom. Das Ergebnis ist ein Faktor ohne Einheit.","Wähle das Schutzbauteil und probiere das Schalten aus."],"reason":["Warum kann der Steuerausgang den Motor nicht direkt versorgen? Vergleiche die Stromstärken.","Was passiert beim Abschalten des Motors und wozu dient die Freilaufdiode?"],"starter":"Der Motor benötigt …, der Steuerausgang verträgt … . Deshalb … . Beim Abschalten … . Die Freilaufdiode … ."},"7":{"steps":["Wähle für jede Sensorkombination einen Fahrbefehl.","Teste eine Kurvensituation.","Erkläre, weshalb eine einmalige Messung nicht genügt."],"reason":["Beschreibe eine Kurve oder eine Abweichung von der Spur.","Wie verändert die Korrektur die Position?","Warum muss danach erneut gemessen werden?"],"starter":"Wenn die Spur …, erkennt der Sensor … . Der Roboter … . Danach muss er erneut messen, weil … ."},"8":{"steps":["Lies den Fehlerfall und wähle die erste gezielte Prüfung.","Entscheide, was vor dem Umstecken und nach der Korrektur zu tun ist.","Erkläre Wirkungskette, Sicherheitsmaßnahmen und Fehlerprüfung."],"reason":["Wie gelangen Informationen vom Sensor über die Steuerung zum Motor?","Welche zwei Sicherheitsmaßnahmen führst du vor dem Einschalten durch?","Wie prüfst du den konkreten Fehler und erkennst, dass er behoben ist?"],"starter":"Der Sensor …, die Steuerung …, der Motor … . Vor dem Einschalten … und … . Ich prüfe … . Danach kontrolliere ich … ."}};
  function renderApplication(level) {
    const work=lessonState(level.id);
    const task = TW.lineApplications.build(level.id, studentSeed);
    const key = String(level.id);
    const entry = work.applications[key] || {values:{}, reason:'', attempts:0, passed:false};
    const oldComplete = work.completed.includes(level.id) || (level.id===8 && work.readyForReview);
    const section = document.createElement('section');
    section.className = 'lf-application';
    const el = (tag, text, cls) => {const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
    section.append(el('div','ANWENDUNGSLABOR · Variante '+task.variant,'lf-level-label'),el('h3',task.title),el('p',task.caseText));
    const guide=missionGuides[level.id];
    const how=el('div',undefined,'lf-work-guide');
    how.append(el('strong','Dein Arbeitsauftrag – so gehst du vor:'));
    const steps=el('ol');for(const line of guide.steps)steps.append(el('li',line));how.append(steps);
    section.append(how);
    const graphic=el('div',undefined,'lf-app-graphic');
    const v=task.visual;
    if(v.type==='robot'){
      graphic.innerHTML='<div class="lf-app-robot"><span class="lf-app-sensor '+(v.left?'dark':'light')+'">L · '+(v.left?'dunkel':'hell')+'</span><span class="lf-app-sensor '+(v.right?'dark':'light')+'">R · '+(v.right?'dunkel':'hell')+'</span><div class="lf-app-chassis">◀ &nbsp; Roboter &nbsp; ▶</div></div>';
    }else if(v.type==='circuit'||v.type==='led'){
      graphic.innerHTML='<svg viewBox="0 0 320 110" role="img" aria-label="Vereinfachte Reihenschaltung"><path d="M45 45V18H132 M188 18H275V92H45V62" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M29 45H61M36 62H54" stroke="currentColor" stroke-width="3"/><rect x="132" y="6" width="56" height="24" rx="3" fill="#f3d9a1" stroke="#70562e"/><text x="160" y="22" text-anchor="middle" font-size="12" fill="#172d2a">'+(v.type==='circuit'?v.r+' Ω':'R ?')+'</text><text x="8" y="82" font-size="13" fill="currentColor">'+v.u+' V</text>'+(v.type==='led'?'<path d="M263 40L287 40L275 61Z M263 62H287 M290 44L301 33M291 54L302 43" fill="#e2bb51" stroke="#70562e" stroke-width="2"/><text x="217" y="79" font-size="12" fill="currentColor">LED '+v.led+' V</text>':'')+'</svg>';
    }else if(v.type==='bars'){
      const table=el('table',undefined,'lf-app-measurements');
      const header=el('tr');for(const t of ['Messung','Schwarz','Weiß'])header.append(el('th',t));table.append(header);
      [-2,1,1].forEach((delta,i)=>{const row=el('tr');row.append(el('td',String(i+1)),el('td',(v.dark+delta)+' %'),el('td',(v.light-delta)+' %'));table.append(row);});
      graphic.append(el('strong','Drei Messungen · berechne zunächst die Mittelwerte'),table);
    }else if(v.type==='calibrate'){
      for(const [name,value] of [['Dunkel',v.dark],['Hell',v.light]]){
        const row=el('div',undefined,'lf-app-meter-row'),bar=el('div',undefined,'lf-app-meter'),fill=el('span');fill.style.width=value+'%';bar.append(fill);row.append(el('span',name),bar,el('strong',value+' %'));graphic.append(row);
      }
    }else if(v.type==='switch'){
      graphic.append(el('strong','Steuersignal '+(v.high?'HIGH':'LOW')+' → Transistor → Motor'),el('p','Steuerstrom max. '+v.control+' mA · Motorstrom '+v.motor+' mA'));
    }else if(v.type==='drive'){
      graphic.append(el('strong','Sensor links + Sensor rechts → Fahrbefehl → erneute Messung'));
    }else{graphic.append(el('strong','Fehler beobachten → gezielt prüfen → sicher korrigieren → erneut testen'));}
    section.append(graphic,TW.lfExtras.calculator());
    const fields=el('div',undefined,'lf-app-fields');
    const controls=new Map(), fieldFeedback=new Map();
    const update=(field,value)=>{entry.values[field]=value;work.applications[key]=entry;saveSoon();};
    for(const f of task.fields){
      const label=el('label',f.label+(f.unit?' ('+f.unit+')':''),'lf-app-field');
      let input;
      if(f.type==='select'){
        input=el('select');input.append(new Option('Bitte auswählen …',''));
        rotatedIndices(f.choices.length,studentSeed+'|application|'+key+'|'+f.key,(Number(entry.attempts)||0)+(retakeFor(level.id)?.draft?retakeFor(level.id).count:0)).forEach(i=>{const [value,name]=f.choices[i];input.append(new Option(name,value));});
        input.value=entry.values[f.key]??'';
      }else{
        input=el('input');input.type=f.type==='range'?'range':'text';
        if(f.type==='range'){input.min='0';input.max='100';input.step='1';input.value=entry.values[f.key]??'50';}
        else {input.inputMode='decimal';input.maxLength=20;input.placeholder='Wert eingeben';input.value=entry.values[f.key]??'';}
      }
      input.className='formfield';input.disabled=entry.passed;label.append(input);controls.set(f.key,input);
      if(f.type==='range'){
        const output=el('span',undefined,'lf-app-range-output');
        const preview=()=>{const t=Number(input.value);output.textContent=t+' % · Dunkelwert '+(v.dark<t?'erkannt':'nicht erkannt')+' · Hellwert '+(v.light<t?'falsch als dunkel erkannt':'richtig als hell erkannt');};
        preview();label.append(output);input.oninput=()=>{update(f.key,input.value);preview();};
      }else input.oninput=()=>update(f.key,input.value);
      const feedback=el('span',undefined,'lf-field-feedback');feedback.hidden=true;feedback.setAttribute('role','status');label.append(feedback);fieldFeedback.set(f.key,feedback);
      fields.append(label);
    }
    section.append(fields);
    if(['circuit','led','switch','drive'].includes(v.type)){
      const experiment=el('div',undefined,'lf-app-experiment');
      const preview=el('div','Wähle deine Einstellungen und starte einen virtuellen Versuch.','lf-app-preview');preview.setAttribute('role','status');
      const button=el('button','Virtuellen Versuch starten','secondary');button.type='button';
      let signal=null,scenario=null;
      if(v.type==='switch'){
        const l=el('label','Steuersignal im Experiment','lf-app-field');signal=el('select');signal.className='formfield';signal.append(new Option('LOW','low'),new Option('HIGH','high'));signal.value=v.high?'high':'low';l.append(signal);experiment.append(l);
      }
      if(v.type==='drive'){
        const l=el('label','Testsituation wählen','lf-app-field');scenario=el('select');scenario.className='formfield';
        for(const [k,t] of [['a','Beide hell'],['b','Links dunkel'],['c','Rechts dunkel'],['d','Beide dunkel']])scenario.append(new Option(t,k));
        l.append(scenario);experiment.append(l);
      }
      button.onclick=()=>{
        preview.replaceChildren();
        const value=k=>controls.get(k)?.value;
        if(v.type==='circuit'){
          const amp=value('b'),volt=value('c');
          if(!amp||!volt){preview.append(el('p','Wähle zuerst beide Messgeräteanschlüsse.'));return;}
          if(amp==='parallel'){preview.append(el('strong','Versuch abgebrochen: Ein Amperemeter parallel zur Spannung kann einen Kurzschluss verursachen.'));return;}
          if(amp==='none'||volt==='none'){preview.append(el('p','Mindestens ein Messgerät hat keine Verbindung.'));return;}
          const layout=el('div',undefined,'lf-app-wiring');
          layout.append(el('span','Quelle '+v.u+' V'),el('span',amp==='series'?'A in Reihe':'A offen'),el('span','R '+v.r+' Ω'),el('span',volt==='parallel'?'V parallel':'V in Reihe'));preview.append(layout);
          preview.append(el('p',volt==='series'?'Das hochohmige Voltmeter in Reihe behindert den Stromfluss.':'Die Messgeräte sind im idealisierten Modell richtig angeschlossen. Vergleiche deinen berechneten Strom mit dem Messprinzip.'));
        }else if(v.type==='led'){
          const resistance=Number(value('c'));if(!resistance){preview.append(el('p','Wähle zuerst einen Widerstand aus dem Lager.'));return;}
          const ma=(v.u-v.led)/resistance*1000;
          const line=el('div',undefined,'lf-app-led-test');const lamp=el('span',ma>v.ma?'!':'●',ma>v.ma?'lf-app-lamp overload':'lf-app-lamp');line.append(lamp,el('strong',ma.toFixed(2).replace('.',',')+' mA · '+(ma>v.ma?'Überlastung':'LED leuchtet im sicheren Bereich')));preview.append(line);
          preview.append(el('p','Vergleiche den simulierten Strom mit dem erlaubten Maximalstrom. Wähle den kleinsten sicheren Lagerwiderstand.'));
        }else if(v.type==='switch'){
          const running=signal.value==='high';const line=el('div',undefined,'lf-app-led-test');line.append(el('span',running?'↻':'■',running?'lf-app-motor running':'lf-app-motor'),el('strong',running?'Transistor leitet · Motor läuft':'Transistor sperrt · Motor steht'));preview.append(line);preview.append(el('p','Schalte das Signal um und vergleiche die beiden Zustände.'));
        }else if(v.type==='drive'){
          const command=value(scenario.value);if(!command){preview.append(el('p','Fülle den entsprechenden Eintrag der Entscheidungstabelle aus.'));return;}
          const road=el('div',undefined,'lf-app-drive');const bot=el('div','▰','lf-app-drive-bot');bot.dataset.command=command;road.append(bot);preview.append(road);
          const wheels={left:'Linkes Rad langsamer, rechtes Rad schneller',right:'Rechtes Rad langsamer, linkes Rad schneller',straight:'Beide Räder gleich schnell',stop:'Beide Räder stehen'};preview.append(el('strong',wheels[command]||'Keine Reaktion'));preview.append(el('p','Das ist die Wirkung deiner gewählten Regel, nicht automatisch die richtige Lösung.'));
        }
      };
      experiment.append(button,preview);section.append(experiment);
    }
    const help=el('div',undefined,'lf-work-guide');
    help.append(el('strong','Was gehört in deine Begründung?'));
    const criteria=el('ul');for(const line of guide.reason)criteria.append(el('li',line));help.append(criteria,el('p','Formulierungshilfe: '+guide.starter,'lf-reason-starter'));
    help.append(el('p','Nutze deine eigenen Messwerte und vollständige Sätze. Die Stichwortprüfung gibt dir Hinweise; sie ersetzt keine fachliche Bewertung.','lf-small'));
    section.append(help);
    const reasonLabel=el('label',task.reason,'lf-app-field'),reason=el('textarea');
    reason.className='formfield';reason.rows=3;reason.maxLength=level.id===8?1000:1200;reason.placeholder='Beantworte die Leitfragen oben in eigenen Worten …';reason.value=entry.reason||(level.id===8?work.reflection:'')||'';reason.disabled=entry.passed;reason.oninput=()=>{entry.reason=reason.value;work.applications[key]=entry;saveSoon();};reasonLabel.append(reason);section.append(reasonLabel);
    const status=el('p',entry.passed?'✓ Anwendungsaufgabe bestanden · Begründung zur Lehrkraft gespeichert':oldComplete?'Dein früherer Missionsabschluss bleibt gültig. Du kannst diese neue Aufgabe zusätzlich bearbeiten.':entry.attempts?'Noch nicht bestanden. Prüfe deine Eingaben und Begründung.':'Alle Eingaben und eine fachlich nachvollziehbare Begründung sind erforderlich.','lf-app-status');
    status.setAttribute('role','status');
    const reasonFeedback=el('div',undefined,'lf-field-feedback');reasonFeedback.hidden=true;reasonLabel.append(reasonFeedback);
    const paintFeedback=()=>{
      let failures=0;
      for(const f of task.fields){
        const result=TW.lineApplications.explain(task,f,controls.get(f.key).value),msg=fieldFeedback.get(f.key),input=controls.get(f.key);
        if(!result.ok)failures++;
        msg.hidden=false;msg.className='lf-field-feedback '+(result.ok?'ok':'wrong');
        msg.textContent=(result.ok?'✓ Richtig. ':'✗ '+(input.value?'Deine Eingabe: '+TW.lineApplications.labelValue(f,input.value)+'. ':'Noch nicht ausgefüllt. ')+'💡 Hilfe: ')+result.why;
        input.setAttribute('aria-invalid',String(!result.ok));input.classList.toggle('lf-input-error',!result.ok);input.classList.toggle('lf-input-ok',result.ok);
      }
      const review=TW.lfReason.assess(task,reason.value);
      reasonFeedback.hidden=false;reasonFeedback.className='lf-field-feedback '+(review.ok?'ok':'wrong');reasonFeedback.replaceChildren();
      reasonFeedback.append(el('strong',review.ok?'✓ Fachliche Aspekte erkannt – die Lehrkraft prüft den Inhalt.':'✗ Begründung überarbeiten'));
      if(review.matched.length)reasonFeedback.append(el('p','Erkannte Aspekte: '+review.matched.join(' · ')));
      for(const issue of review.issues)reasonFeedback.append(el('p','💡 '+issue));
      for(const caution of review.cautions||[])reasonFeedback.append(el('p','🔎 Prüfe: '+caution));
      if(entry.passed&&!review.ok)reasonFeedback.append(el('p','Dein bereits gespeicherter Abschluss bleibt erhalten.'));
      reason.setAttribute('aria-invalid',String(!review.ok&&!entry.passed));reason.classList.toggle('lf-input-error',!review.ok&&!entry.passed);reason.classList.toggle('lf-input-ok',review.ok);
      return failures+(review.ok?0:1);
    };
    if(entry.passed||entry.attempts)paintFeedback();
    const button=el('button',entry.passed?'Anwendung bestanden ✓':'Anwendung prüfen');button.type='button';button.disabled=entry.passed;
    button.onclick=async()=>{
      if(conflict)return;
      for(const f of task.fields)entry.values[f.key]=TW.lineApplications.clean(f,controls.get(f.key).value);
      entry.reason=reason.value.trim();entry.attempts=Math.min(1000,entry.attempts+1);
      entry.passed=TW.lineApplications.check(task,entry.values,entry.reason)&&TW.lfReason.assess(task,entry.reason).ok;
      work.applications[key]=entry;
      const failures=paintFeedback();
      if(entry.passed){
        if(level.id===8&&!work.readyForReview&&entry.reason.length<=1000)work.reflection=entry.reason;
        renderLesson();saveSoon();await saveNow();
      }else{for(const f of task.fields){if(f.type!=='select')continue;const input=controls.get(f.key),selected=input.value;const order=rotatedIndices(f.choices.length,studentSeed+'|application|'+key+'|'+f.key,entry.attempts);input.replaceChildren(new Option('Bitte auswählen …',''));for(const i of order){const [value,name]=f.choices[i];input.append(new Option(name,value));}input.value=selected;}status.textContent='Noch '+failures+' Eingabe(n) zu überarbeiten · Versuch '+entry.attempts+'. Die markierten Felder zeigen dir, was fehlt.';saveSoon();}
    };
    section.append(button,status);return section;
  }

  function missionTop(){window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}

  function renderLesson() {
    const root = $('lessonContent');
    root.replaceChildren();
    const level = levels.find(item => item.id === activeLevel) || levels[0];
    const work=lessonState(level.id),redo=work!==state;
    const passed = completedMission(level.id,work);
    const header = document.createElement('div');
    header.className = 'lf-lesson-header';
    const info = document.createElement('div');
    const label = document.createElement('div');
    label.className = 'lf-level-label';
    label.textContent = 'MISSION ' + String(level.id).padStart(2, '0') + (level.id === 8 ? ' · GATE' : '');
    const title = document.createElement('h2');
    title.textContent = level.title;
    const tag = document.createElement('p');
    tag.className = 'lf-lesson-tag';
    tag.textContent = level.tag;
    info.append(label, title, tag);
    const badge = document.createElement('span');
    badge.className = 'lf-badge';
    badge.textContent = passed ? (level.id === 8 ? 'Freigabe angefragt' : 'Mission geschafft') : 'Wissenscheck + Anwendung';
    header.append(info, badge);
    const theory = document.createElement('div');
    theory.className = 'lf-theory';
    const intro = document.createElement('p');
    intro.textContent = level.intro;
    theory.append(intro);
    const prompt = document.createElement('p');
    prompt.className = 'lf-mission-prompt';
    prompt.textContent = level.mission;
    root.append(header);
    const reset=document.createElement('button');reset.type='button';reset.className='secondary lf-reset-mission';reset.textContent=redo?'↻ Wiederholung zurücksetzen':'↻ Mission zurücksetzen / neu bearbeiten';reset.onclick=()=>startRetake(level.id);
    const resetRow=document.createElement('div');resetRow.className='lf-retake-row';resetRow.append(reset);
    if(redo){const note=document.createElement('span');note.textContent='Wiederholung '+retakeFor(level.id).count+' · bisherige Wertung bleibt bis zum Abschluss erhalten';resetRow.append(note);const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary';cancel.textContent='Abbrechen';cancel.onclick=()=>{if(confirm('Laufende Wiederholung verwerfen?')){delete retakeFor(level.id).draft;render();saveSoon()}};resetRow.append(cancel);}
    root.append(resetRow);
    if(passed && level.id<8){const next=document.createElement('button');next.type='button';next.textContent='Nächste Mission →';next.onclick=()=>{if(!levelIsOpen(level.id+1)){void unlockMission(level.id+1);return;}activeLevel=level.id+1;state.activeLevel=activeLevel;render();saveSoon();missionTop();};root.append(next);}
    if(!passed){
      const route=document.createElement('div');route.className='lf-work-guide lf-route';
      const strong=document.createElement('strong');strong.textContent='So schließt du die Mission ab';route.append(strong);
      const list=document.createElement('ol');
      for(const line of ['Probiere das interaktive Experiment aus und beobachte die Wirkung.','Beantworte die vier Wissensfragen und prüfe sie (mindestens drei richtig).','Löse das Anwendungslabor und begründe deine Antwort.','Klicke auf „Mission abschließen“.']){const li=document.createElement('li');li.textContent=line;list.append(li);}
      route.append(list);root.append(route);
    }
    root.append(TW.lfExperiments.render(level.id));
    root.append(theory,prompt);

    const quiz = document.createElement('div');
    quiz.className = 'lf-quiz';
    // Mission order is fixed; only independent questions within a mission move.
    shuffleIndices(level.questions.length, studentSeed + '|lf|mission|' + level.id).forEach((index, displayIndex) => {
      quiz.append(makeQuestion(level, level.questions[index], index, displayIndex));
    });
    root.append(quiz);
    if(!passed){const quizCheck=document.createElement('button');quizCheck.type='button';quizCheck.className='secondary';quizCheck.textContent='Wissenscheck prüfen';quizCheck.onclick=()=>checkLevel(level,true);root.append(quizCheck);}
    if (TW.lineApplications) root.append(renderApplication(level));

    if(level.id===8 && work.readyForReview && work.reflection){
      const safety=document.createElement('p');safety.className='lf-safety-note';safety.textContent='Gespeicherte Erklärung vor dem Bau: '+work.reflection;root.append(safety);
    }

    const actions = document.createElement('div');
    actions.className = 'lf-lesson-actions';
    const check = document.createElement('button');
    check.type = 'button';
    check.textContent = redo?'Wiederholung abschließen':level.id === 8 ? 'Sicherheitscheck einreichen' : 'Mission abschließen';
    check.disabled = passed || work.completed.includes(level.id);
    check.onclick = () => checkLevel(level);
    const status = document.createElement('span');
    status.className = 'lf-check-status';
    status.textContent = work.attempts[String(level.id)] ? 'Versuche: ' + work.attempts[String(level.id)] : 'Hinweise kosten keine Punkte.';
    actions.append(check, status);
    if (passed && level.id < 8) {
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'secondary';
      next.textContent = 'Nächste Mission';
      next.onclick = () => {
        if(!levelIsOpen(level.id+1)){void unlockMission(level.id+1);return;}
        activeLevel = Math.min(8, level.id + 1);
        state.activeLevel = activeLevel;
        render();
        saveSoon();
        missionTop();
      };
      actions.append(next);
    }
    root.append(actions);

    const previousScore = work.scores[String(level.id)];
    if (Number.isInteger(previousScore)) {
      const result = document.createElement('div');
      result.id = 'resultBox';
      result.className = 'lf-result ' + (previousScore >= 3 ? 'pass' : 'retry');
      result.textContent = previousScore >= 3
        ? 'Wissenscheck bestanden: ' + previousScore + ' von 4 richtig. ' + (passed ? (level.id === 8 ? 'Deine Lehrkraft kann den Praxisbau jetzt prüfen.' : 'Die nächste Mission ist freigeschaltet.') : 'Anwendungslabor prüfen und anschließend Mission abschließen.')
        : previousScore + ' von 4 richtig. Du brauchst mindestens 3. Ändere deine Antworten und prüfe noch einmal.';
      root.append(result);
    }
    if (level.id === 8 && work.readyForReview) {
      const result = document.createElement('div');
      result.id = 'resultBox';
      result.className = 'lf-result pass';
      result.textContent = 'Dein Lernstand ist zur Prüfung eingereicht. Warte auf die Freigabe deiner Lehrkraft.';
      root.append(result);
    }
  }

  async function checkLevel(level, quizOnly=false) {

    if(conflict)return;
    const work=lessonState(level.id),redo=work!==state;
    const keys = level.questions.map((q, i) => 'l' + level.id + 'q' + (i + 1));
    if (keys.some(key => !Number.isInteger(work.answers[key]))) {
      showMessage('Beantworte zuerst alle vier Fragen.');
      return;
    }
    const score = level.questions.reduce((sum, q, i) => sum + (work.answers[keys[i]] === q.correct ? 1 : 0), 0);
    const attemptKey = String(level.id);
    if(!Number.isInteger(work.scores[attemptKey])||quizOnly)work.attempts[attemptKey] = Math.min(100,(work.attempts[attemptKey] || 0) + 1);
    work.scores[attemptKey] = score;
    if(quizOnly||score<3||!work.applications?.[attemptKey]?.passed){saveSoon();renderLesson();if(!quizOnly&&score>=3)showMessage('Wissenscheck bestanden. Prüfe jetzt noch das Anwendungslabor.');else showMessage('Wissenscheck: '+score+' von 4 richtig. Die Erklärungen stehen direkt bei den Fragen.');await saveNow();return;}
    if(level.id===8&&state.completed.length!==7){saveSoon();showMessage('Sicherheitscheck erst einreichen, wenn Missionen 1–7 abgeschlossen sind.');return;}
    if(redo){finishRetake(level);await saveNow();return;}
    if (level.id <= 7 && score >= 3) {
      if (!work.completed.includes(level.id)) work.completed.push(level.id);
      work.completed.sort((a, b) => a - b);
      state.activeLevel = activeLevel;
    }
    if (level.id === 8) {
      if(!work.readyForReview && String(work.reflection||'').trim().length<30)work.reflection=String(work.applications['8'].reason||'').slice(0,1000);
      if (score >= 3 && String(work.reflection || '').trim().length >= 30 && work.completed.length === 7) {
        work.readyForReview = true;
      } else {
        work.readyForReview = false;
      }
    }
    saveSoon();
    render();
    await saveNow();
    if(work.completed.includes(level.id)||(level.id===8&&work.readyForReview))missionTop();
  }

  function showMessage(message) {
    $('syncStatus').textContent = message;
  }

  function renderProject() {
    const card = $('projectCard');
    const icon = card.querySelector('.lf-project-icon');
    const unlocked = $('projectUnlocked');
    card.classList.toggle('unlocked', released);
    card.classList.toggle('locked', !released);
    icon.textContent = released ? '🔓' : '🔒';
    $('projectTitle').textContent = released ? 'Praxisprojekt freigegeben' : 'Praktisches Projekt: noch gesperrt';
    $('projectText').textContent = released
      ? 'Deine Lehrkraft hat den Bau freigegeben.' + (releasedAt ? ' Freigabe: ' + new Date(releasedAt).toLocaleString('de-DE') : '')
      : state && state.readyForReview
        ? 'Dein Sicherheitscheck ist eingereicht. Deine Lehrkraft prüft den Lernstand und kann den Bau freigeben.'
        : 'Schließe alle Missionen und den Sicherheitscheck ab. Danach prüft deine Lehrkraft deinen Lernstand und gibt den Bau frei.';
    unlocked.classList.toggle('lf-hidden', !released);
    const host=$('competencyStatus');host.replaceChildren();host.hidden=!competency&&!state?.readyForReview;
    if(competency){const p=document.createElement('p');p.textContent=competency.passed?'✓ Antestat bestanden.':'Antestat noch nicht bestanden. Wiederhole die Missionen: '+competency.repeat_missions.join(', ')+'.';host.append(p);if(competency.feedback){const q=document.createElement('p');q.textContent=competency.feedback;host.append(q)}
    if(!competency.passed)for(const id of competency.repeat_missions){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Mission '+id+' wiederholen';b.onclick=()=>TW.efCompetency.practice(id,levels);host.append(b)}
    }else if(state?.readyForReview){host.textContent='Nächster Schritt: persönliches Antestat bei deiner Lehrkraft.';}

  }

  function render() {
    renderMap();
    renderLesson();
    renderProject();
  }

  async function refreshProject() {
    try {
      const data = await TW.api('linefollower/load');
      try{unlockedMissions=(await TW.api('missionAccess/status')).missions||[]}catch{}
      try{competency=(await TW.api('competency/status')).antestat}catch{}
      released = data.project_released === true;
      releasedAt = data.released_at || null;
      renderProject();renderMap();
      if (released) $('syncStatus').textContent = 'Praxisfreigabe liegt vor.';
      else $('syncStatus').textContent = 'Live gespeichert';
    } catch (e) {
      $('syncStatus').textContent = 'Freigabe konnte nicht geladen werden: ' + e.message;
    }
  }

  async function init() {
    if (!TW.cloud.configured || !TW.cloud.hasSession()) {
      showGate('Melde dich zuerst über den EF-Schülerbereich an.', true);
      return;
    }
    try {
      const identity = await TW.api('student/me');
      studentSeed = String(identity.identity.id);
      const module = await TW.api('student/module');
      if (module !== 'blackbox') {
        showGate('Dieser Lernpfad gehört zum EF-Technik-Kurs. Öffne den EF-Kurscode deiner Lehrkraft.');
        return;
      }
      const response = await fetch('../module/linienfolger/levels.json', {cache:'no-cache'});
      if (!response.ok) throw new Error('Die Missionsdaten konnten nicht geladen werden.');
      const data = await response.json();
      levels = data.levels;
      if (!Array.isArray(levels) || levels.length !== 8) throw new Error('Der Lernpfad ist unvollständig.');
      const progress = await TW.api('linefollower/load');
      studentSeed=String(progress.seed||studentSeed);
      try{competency=(await TW.api('competency/status')).antestat}catch{}
      state = normalizeState(progress.state);
      try{unlockedMissions=(await TW.api('missionAccess/status')).missions||[]}catch{}
      revision = Number(progress.revision) || 0;
      released = progress.project_released === true;
      releasedAt = progress.released_at || null;
      activeLevel = levelIsOpen(Number(state.activeLevel)) ? Number(state.activeLevel) : firstIncomplete();
      if (!levelIsOpen(activeLevel)) activeLevel = firstIncomplete();
      $('studentName').textContent = identity.identity.name;
      $('studentTools').classList.remove('lf-hidden');
      $('loginGate').classList.add('lf-hidden');
      $('studentApp').classList.remove('lf-hidden');
      $('syncStatus').textContent = 'Live · Lernstand geladen';
      render();
    } catch (e) {
      showGate(e.message || 'Der Lernpfad konnte nicht geladen werden.', e.status === 401);
    }
  }

  $('efFeedbackOpen').onclick=()=>{if(state&&levels.length)TW.efFeedback.student(activeLevel,levels);};
  $('efArenaOpen').onclick=async()=>{if(!state||!studentSeed)return;await saveNow();TW.efArena.openStudent({id:studentSeed,active:activeLevel,levels,state,repeat:competency?.repeat_missions||[]});};
  $('gateRetry').onclick = () => location.reload();
  $('refreshRelease').onclick = refreshProject;
  $('levelPickerBack').onclick = async event => {
    event.preventDefault();
    await saveNow();
    location.href = $('levelPickerBack').href;
  };
  $('logout').onclick = async () => {
    if (!confirm('Abmelden? Deine gespeicherten Missionsergebnisse bleiben erhalten.')) return;
    try {
      await saveNow();
      await TW.api('student/logout', {});
    } catch {}
    TW.cloud.forgetLocal();
    location.href = 'index.html';
  };
  initMapPreference();
  init();
})();
