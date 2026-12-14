'use strict';
(() => {
  const $ = TW.$;
  let courses = [];
  let course = null;
  let rows = [];
  let levels = [];
  let selected = null;
  let busy = false;

  function setLogged(value) {
    $('teacherLogin').classList.toggle('lf-hidden', value);
    $('dashboard').classList.toggle('lf-hidden', !value);
    $('logout').hidden = !value;
  }

  function cell(row, text) {
    const td = document.createElement('td');
    td.textContent = text;
    row.append(td);
    return td;
  }

  function coursePicker() {
    const root = $('courses');
    root.replaceChildren();
    const available = courses.filter(c => c.module === 'blackbox');
    for (const item of available) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = item.title;
      button.setAttribute('aria-pressed', String(course?.id === item.id));
      button.onclick = () => selectCourse(item);
      root.append(button);
    }
    $('courseInfo').textContent = course
      ? 'Ausgewählt: ' + course.title + ' · Kurscode ' + String(course.code || '').toUpperCase() + ' · ' + (course.is_open ? 'offen' : 'geschlossen')
      : available.length ? 'Bitte einen Kurs auswählen.' : 'Kein EF-Kursmodul EVA & Blackbox gefunden.';
  }

  async function loadCourses() {
    courses = await TW.api('teacher/courses');
    const eligible = courses.filter(c => c.module === 'blackbox');
    course = eligible.find(c => c.id === (course?.id||new URLSearchParams(location.search).get('course'))) || eligible[0] || null;
    TW.cloud.setCourse(course?.id || null);
    coursePicker();
    if (course){await refresh();const id=new URLSearchParams(location.search).get('student');if(id&&rows.some(r=>r.id===id))showDetail(id);}
    else paintRows([]);
  }

  async function selectCourse(item) {
    TW.lfOverview.closeMission();
    course = item;
    TW.cloud.setCourse(item.id);
    coursePicker();
    selected = null;
    $('studentDetail').hidden = true;
    await refresh();
  }

  function paintRows(list) {
    rows = list;
    const root = $('students');
    root.replaceChildren();
    if (!rows.length) {
      const row = document.createElement('tr');
      const td = cell(row, 'Für diesen Kurs sind noch keine Schülerdaten eingegangen.');
      td.colSpan = 8;
      root.append(row);
      return;
    }
    for (const item of rows) {
      const row = document.createElement('tr');
      const data=TW.lfOverview.cells(item,levels);
      row.append(...data.cells);

      const review = item.state.readyForReview === true;
      const reviewCell = cell(row, '');
      const reviewPill = document.createElement('span');
      reviewPill.className = 'lf-pill ' + (review ? 'ready' : 'blocked');
      reviewPill.textContent = review ? 'Bereit zur Prüfung' : item.state.completed?.length === 7 ? 'Sicherheitscheck offen' : 'Lernpfad offen';
      reviewCell.append(reviewPill);
      const projectCell = cell(row, '');
      const projectPill = document.createElement('span');
      projectPill.className = 'lf-pill ' + (item.project_released ? 'unlocked' : 'blocked');
      projectPill.textContent = item.project_released ? 'Freigegeben' : 'Gesperrt';
      projectCell.append(projectPill);
      const actionCell = cell(row, '');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = selected === item.id ? 'Ausgewählt' : 'Antworten prüfen';
      button.onclick = () => showDetail(item.id);
      actionCell.append(button);
      const del=document.createElement('button');del.type='button';del.className='danger tw-delete-row';del.textContent='Löschen';del.setAttribute('aria-label',item.name+' löschen');del.onclick=async()=>{if(busy||!course||!confirm('„'+item.name+'“ ('+item.id.slice(0,6)+') endgültig aus diesem Kurs löschen? Lernstände und zugehörige Bewertungen können verloren gehen.'))return;const cid=course.id;busy=true;del.disabled=true;try{await TW.api('teacher/delete',{id:item.id});if(course?.id!==cid)return;if(selected===item.id){selected=null;$('studentDetail').hidden=true;}paintRows(rows.filter(r=>r.id!==item.id));$('teacherStatus').textContent='Schülerdatensatz gelöscht.';}catch(e){$('teacherStatus').textContent='Löschen fehlgeschlagen: '+e.message;}finally{busy=false;del.disabled=false;}};actionCell.append(del);
      root.append(row);
    }
  }

  function showDetail(id,scroll=true) {
    selected = id;
    const item = rows.find(row => row.id === id);
    if (!item) return;
    $('studentDetail').hidden = false;
    $('detailTitle').textContent = item.name + ' · Linienfolger-Lernpfad';
    $('detailSummary').textContent = item.state.completed.length + ' von 7 Missionen · Revision ' + item.revision +
      (item.updated_at ? ' · zuletzt gespeichert ' + new Date(item.updated_at).toLocaleString('de-DE') : '');
    const body = $('detailBody');
    body.replaceChildren();
    const recovery=document.createElement('button');recovery.type='button';recovery.className='secondary';recovery.textContent='Zugang wiederherstellen';recovery.onclick=()=>TW.efMissionAccess.recover(item);body.append(recovery);
    for (const level of levels) {
      const section = document.createElement('section');
      section.className = 'lf-answer-review';
      const heading = document.createElement('h3');
      const score = item.state.scores?.[String(level.id)];
      heading.textContent = 'Mission ' + level.id + ': ' + level.title + (Number.isInteger(score) ? ' · ' + score + '/4' : '');
      section.append(heading);
      const list = document.createElement('ol');
      level.questions.forEach((question, index) => {
        const li = document.createElement('li');
        const key = 'l' + level.id + 'q' + (index + 1);
        const answer = item.state.answers?.[key];
        const answerText = Number.isInteger(answer) ? question.choices[answer] : 'Noch nicht beantwortet';
        const expected = question.choices[question.correct];
        const correct = answer === question.correct;
        li.className = correct ? 'lf-answer-ok' : Number.isInteger(answer) ? 'lf-answer-wrong' : '';
        li.textContent = question.q + ' — Antwort: ' + answerText + (Number.isInteger(answer) ? ' · Erwartet: ' + expected : '');
        list.append(li);
      });
      section.append(list);
      if (TW.lineApplications) {
        const task=TW.lineApplications.build(level.id,item.seed||item.id);
        const app=item.state.applications?.[String(level.id)];
        const lab=document.createElement('div');lab.className='lf-application lf-application-review';
        const title=document.createElement('h4');title.textContent='Anwendung · '+task.title+' · Variante '+task.variant;lab.append(title);
        const context=document.createElement('p');context.textContent=task.caseText;lab.append(context);
        const status=document.createElement('p');status.className=app?.passed?'lf-answer-ok':'';
        status.textContent=app?.passed?'Bestanden · '+app.attempts+' Versuch(e)':app?'In Bearbeitung · '+app.attempts+' Versuch(e)':'Noch keine Anwendungsdaten (ggf. früherer Missionsabschluss).';lab.append(status);
        const details=document.createElement('ul');
        for(const f of task.fields){
          const li=document.createElement('li'),value=app?.values?.[f.key];
          const present=value!==undefined&&value!=='';
          li.className=present?(TW.lineApplications.clean(f,value)===task.expected[f.key]?'lf-answer-ok':'lf-answer-wrong'):'';
          li.textContent=f.label+': '+(present?TW.lineApplications.labelValue(f,value):'–')+' · Erwartet: '+TW.lineApplications.labelValue(f,task.expected[f.key]);
          details.append(li);
        }
        lab.append(details);
        const prompt=document.createElement('p');prompt.textContent=task.reason;lab.append(prompt);
        const reason=document.createElement('p');reason.className='lf-app-reason';reason.textContent=app?.reason||'Noch keine Begründung.';lab.append(reason);
        if(app?.reason){const review=TW.lfReason.assess(task,app.reason);const hint=document.createElement('p');hint.className=review.ok?'lf-answer-ok':'lf-answer-wrong';hint.textContent='Automatische Stichwortprüfung (keine Note): '+(review.ok?'Erwartete Aspekte erkannt.':review.issues.join(' · '));lab.append(hint);}
        section.append(lab);
      }
      body.append(section);
    }
    const reflection = document.createElement('section');
    reflection.className = 'lf-answer-review';
    const reflectionHeading = document.createElement('h3');
    reflectionHeading.textContent = 'Erklärung vor dem Bau';
    const reflectionText = document.createElement('p');
    reflectionText.textContent = item.state.reflection || 'Noch keine Erklärung eingereicht.';
    reflection.append(reflectionHeading, reflectionText);
    body.append(reflection);

    const ready = item.state.readyForReview === true;
    $('releaseButton').disabled = !ready || item.project_released || !item.competency?.antestat?.passed;
    const ant=document.createElement('button');ant.type='button';ant.className='secondary';ant.textContent=TW.efCompetency.label(item.competency?.antestat);ant.disabled=!ready;ant.onclick=()=>TW.efCompetency.open(item,course.id,refresh);body.prepend(ant);
    $('releaseButton').hidden = item.project_released;
    $('withdrawButton').hidden = !item.project_released;
    $('detailStatus').textContent = item.project_released
      ? 'Praxisbau freigegeben' + (item.released_at ? ' am ' + new Date(item.released_at).toLocaleString('de-DE') : '')
      : ready ? 'Der Lernpfad ist eingereicht. Du entscheidest über die Praxisfreigabe.' : 'Freigabe erst möglich, wenn alle Missionen und der Sicherheitscheck abgeschlossen sind.';
    if(scroll)$('studentDetail').scrollIntoView({behavior:'smooth', block:'start'});
  }

  async function refresh() {
    if (!course || busy) return;
    busy = true;
    $('teacherStatus').textContent = 'Lernstände werden geladen …';
    try {
      const cid=course.id;const [data,competencies,feedbacks] = await Promise.all([TW.api('linefollower/list'),TW.api('competency/list',{course:cid}),TW.api('feedback/list',{course:cid})]);if(course?.id!==cid)return;
      paintRows(Array.isArray(data) ? data.map(x=>({...x,courseId:cid,competency:competencies[x.id],feedback:feedbacks[x.id]})) : []);
      $('teacherStatus').textContent = 'Live · zuletzt aktualisiert ' + new Date().toLocaleTimeString('de-DE');
      if (selected) showDetail(selected,false);
    } catch (e) {
      $('teacherStatus').textContent = 'Lernstände konnten nicht geladen werden: ' + e.message;
    } finally {
      busy = false;
    }
  }

  async function release(value) {
    const item = rows.find(row => row.id === selected);
    if (!item || !course) return;
    const action = value ? 'Den praktischen Bau für ' + item.name + ' freigeben?' : 'Die Praxisfreigabe für ' + item.name + ' zurückziehen?';
    if (!confirm(action)) return;
    $('releaseButton').disabled = true;
    $('withdrawButton').disabled = true;
    try {
      await TW.api('linefollower/release', {
        id: item.id,
        release: value,
        revision: item.revision
      });
      $('detailStatus').textContent = value ? 'Praxisbau freigegeben.' : 'Freigabe zurückgezogen.';
      await refresh();
    } catch (e) {
      $('detailStatus').textContent = e.message;
    } finally {
      $('releaseButton').disabled = !rows.find(r=>r.id===selected)?.competency?.antestat?.passed;
      $('withdrawButton').disabled = false;
    }
  }

  $('teacherForm').onsubmit = async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    try {
      await TW.api('teacher/login', {email:$('email').value.trim(), password:$('password').value});
      $('password').value = '';
      setLogged(true);
      await loadCourses();
    } catch (e) {
      $('loginStatus').textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };

  $('refresh').onclick = refresh;
  $('closeDetail').onclick = () => { selected = null; $('studentDetail').hidden = true; };
  $('releaseButton').onclick = () => release(true);
  $('withdrawButton').onclick = () => release(false);
  $('logout').onclick = async () => {
    try {
      await TW.api('teacher/logout', {});
    } catch {
      TW.cloud.forgetLocal();
    }
    TW.lfOverview.closeMission();
    course=null;rows=[];$('students').replaceChildren();$('studentDetail').hidden=true;
    setLogged(false);
    $('loginStatus').textContent = 'Abgemeldet.';
  };

  async function init() {
    try {
      const response = await fetch('../module/linienfolger/levels.json', {cache:'no-cache'});
      if (!response.ok) throw new Error('Missionsdaten fehlen.');
      levels = (await response.json()).levels;
      $('lfLegend').textContent=TW.lfOverview.legend;
      if (TW.cloud.configured && TW.cloud.hasSession()) {
        await TW.api('teacher/courses');
        setLogged(true);
        await loadCourses();
      } else {
        setLogged(false);
      }
    } catch (e) {
      setLogged(false);
      $('loginStatus').textContent = e.message === 'Missionsdaten fehlen.' ? e.message : 'Bitte als zugelassene Lehrkraft anmelden.';
    }
  }

  setInterval(() => {
    if (course && !document.hidden) refresh();
  }, 10000);
  init();
})();
