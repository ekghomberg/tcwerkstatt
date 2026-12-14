'use strict';
(() => {
const TW=window.TW=window.TW||{};
const cfg=window.TW_CLOUD||{}, url=(cfg.url||'').replace(/\/$/,''),key=cfg.key||'';
const configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&key.startsWith('sb_publishable_');
const role=location.pathname.includes('/lehrer/')?'teacher':'student', storage=role==='teacher'?sessionStorage:localStorage, authKey='tw51:auth:'+role+':'+url;
let session=null, refreshTask=null, course=null, questionCache=null;
const error=(message,status)=>Object.assign(new Error(message),{status});
function read(){try{return JSON.parse(storage.getItem(authKey)||'null')}catch{return null}}
function store(s){session=s;try{if(s)storage.setItem(authKey,JSON.stringify(s));else storage.removeItem(authKey)}catch{throw error('Browserspeicher nicht verfügbar. Bitte normales Browserfenster verwenden.',503)}}
async function request(path,{method='GET',body,token}={}){if(!configured)throw error('Cloud noch nicht eingerichtet.',503);let res;try{res=await fetch(url+path,{method,headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)})}catch{throw error('Cloud nicht erreichbar.',503)}let data;try{data=await res.json()}catch{data={}}if(!res.ok){const msg=data.msg||data.message||data.error_description||'Anfrage fehlgeschlagen.';throw error(msg,msg.includes('TW_CONFLICT')?409:msg.includes('TW_SESSION')?401:msg.includes('TW_FORBIDDEN')?403:res.status)}return data}
async function sign(path,body){const data=await request('/auth/v1/'+path,{method:'POST',body});if(!data.access_token||!data.refresh_token)throw error('Keine gültige Anmeldung.',401);store({...data,expires_at:Math.floor(Date.now()/1000)+(data.expires_in||3600)});return session}
async function auth(){
 if(refreshTask)return refreshTask;
 const refresh=async()=>{
  let saved=read();if(!saved)throw error('Bitte anmelden.',401);
  session=saved;
  if(saved.expires_at>Date.now()/1000+60)return saved;
  try{return await sign('token?grant_type=refresh_token',{refresh_token:saved.refresh_token})}
  catch(e){
   // A concurrent tab may already have rotated the refresh token. Never discard it.
   const latest=read();
   if(latest&&latest.refresh_token!==saved.refresh_token){
    session=latest;
    if(latest.expires_at>Date.now()/1000+60)return latest;
    try{return await sign('token?grant_type=refresh_token',{refresh_token:latest.refresh_token})}catch(next){e=next}
   }
   if([400,401,403].includes(e.status)){
    if(role==='teacher'){store(null);throw error('Sitzung abgelaufen. Bitte erneut anmelden.',401)}
    // Keep the anonymous pupil identity. A replacement signup would create a different account.
    throw Object.assign(error('Deine bestehende Anmeldung konnte nicht erneuert werden. Versuche es erneut oder wende dich an deine Lehrkraft. Nicht neu registrieren.',401),{code:'TW_STUDENT_SESSION'})
   }
   throw e
  }
 };
 refreshTask=(navigator.locks?navigator.locks.request(authKey,refresh):refresh()).finally(()=>refreshTask=null);
 return refreshTask
}
async function rememberDevice(){if(role!=='student')return false;try{if(!navigator.storage?.persist)return false;return (await navigator.storage.persisted?.())||await navigator.storage.persist()}catch{return false}}
async function rest(path,method='GET',body){const s=await auth();return request('/rest/v1/'+path,{method,body,token:s.access_token})}
const rpc=(name,body={})=>rest('rpc/'+name,'POST',body);
async function logout(){const s=read();if(s){try{const a=await auth();await request('/auth/v1/logout?scope=local',{method:'POST',token:a.access_token})}catch(e){if(e.status!==401)throw e}}store(null);course=null}
async function questions(){if(!questionCache){const res=await fetch('../module/blackbox/questions.json');if(!res.ok)throw error('Aufgaben fehlen.',503);const {groups}=await res.json();questionCache=Object.fromEntries(groups.flatMap(g=>g.items.map((q,i)=>[g.id+'-'+i,{question:q[0],correct:q[1],choices:q[3]||g.choices,station:g.station,topic:g.topic}])))}return questionCache}
function metrics(s,q){const entries=Object.entries(q), correct=n=>entries.filter(([k,m])=>m.station===n).every(([k,m])=>s.answers[k]===m.correct);return {done:[correct(1),Object.values(s.labs).every(l=>l.records.length>=4&&l.hypothesis.trim()&&l.conclusion.trim()),correct(3),Object.values(s.models).some(m=>m.built&&m.entry.trim()&&m.exit.trim()&&m.process.trim()),correct(5)].map(Boolean),firstCorrect:entries.filter(([k,m])=>s.first[k]===m.correct).length,firstAnswered:Object.keys(s.first).length,currentCorrect:entries.filter(([k,m])=>s.answers[k]===m.correct).length,currentAnswered:Object.keys(s.answers).length}}
const studentRow=r=>({identity:{id:r.id,name:r.name,labVariant:r.lab_variant??0},state:r.state,revision:r.revision});
async function wpAI(body){if(role!=='teacher')throw error('Nur Lehrkräfte.',403);const a=await auth();let res;try{res=await fetch(url+'/functions/v1/tw-wp-ai-review',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+a.access_token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(105000)})}catch{throw error('KI-Dienst nicht erreichbar.',503)}let data;try{data=await res.json()}catch{throw error('Ungültige KI-Antwort.',502)}if(!res.ok)throw error(data.error||data.message||'KI-Anfrage fehlgeschlagen.',res.status);return data}
TW.cloud={wpAI,configured,rememberDevice,resumeSession:async()=>{await auth();return true},hasSession:()=>!!read(),participantKey:()=>{const id=read()?.user?.id;return typeof id==='string'?id:''},forgetLocal:()=>store(null),setCourse:id=>course=id,metrics,questions};
TW.api=async(path,data)=>{switch(path){
case 'status':return {live:configured};
case 'student/login':{if(!read())await sign('signup',{data:{}});const r=data.recovery?await rpc('tw_ef_recover',{p_name:data.name,p_code:data.code,p_token:data.recovery}):await rpc('tw_join_v53',{p_name:data.name,p_code:data.code});if(!r)throw error(data.recovery?'Wiederherstellung fehlgeschlagen: Prüfe Name, aktuellen Kurscode und Gültigkeit des persönlichen Links.':'Kurscode ungültig, Kurs geschlossen oder zu viele Versuche.',403);void rememberDevice();return studentRow(r)}
case 'student/me':{const s=await auth();const r=await rest('tw_students?select=id,name,state,revision,lab_variant&id=eq.'+encodeURIComponent(s.user.id));if(r.length!==1)throw error('Keine aktive Schülersitzung.',401);return studentRow(r[0])}
case 'student/save':return rpc('tw_save',{p_state:data.state,p_revision:data.revision});
case 'student/logout':return logout();
case 'teacher/inviteManage':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_teacher_invites',{p_action:data.action,p_email:data.email||null,p_id:data.id||null});
case 'teacher/inviteSignup':{if(role!=='teacher')throw error('Nur Lehrkräfte.',403);await request('/auth/v1/signup',{method:'POST',body:{email:data.email,password:data.password}});return true;}
case 'teacher/inviteRedeem':{if(role!=='teacher')throw error('Nur Lehrkräfte.',403);await sign('token?grant_type=password',{email:data.email,password:data.password});try{await rpc('tw_teacher_invite_redeem',{p_token:data.token});await rpc('tw_my_courses');return true}catch(e){await logout().catch(()=>store(null));throw e}}
case 'teacher/login':{await sign('token?grant_type=password',{email:data.email,password:data.password});try{await rpc('tw_my_courses')}catch(e){await logout().catch(()=>store(null));throw e}return {ok:true}}
case 'teacher/courses':return rpc('tw_my_courses');
case 'teacher/create':return rpc('tw_create_course_v70',{p_title:data.title,p_module:data.module||'blackbox'});
case 'teacher/setCode':return rpc('tw_set_course_code',{p_course:course,p_code:data.code});
case 'teacher/rotate':return rpc('tw_rotate_code',{p_course:course});
case 'teacher/close':return rpc('tw_set_open',{p_course:course,p_open:data.open});
case 'teacher/deleteCourse':return rpc('tw_delete_course',{p_course:course});
case 'teacher/students':{const q=await questions();if(!course)return {students:[],questions:q};const r=await rest('tw_students?select=id,name,state,revision,updated_at,lab_variant&course_id=eq.'+encodeURIComponent(course)+'&order=name.asc,id.asc&limit=1000');return {students:r.map(x=>({...x,updated:Date.parse(x.updated_at)/1000,metrics:metrics(x.state,q)})),questions:q}}
case 'teacher/grades':return rpc('tw_grade_list',{p_course:course});
case 'teacher/weights':return rpc('tw_grade_weights',{p_course:course,p_weights:data.weights,p_version:data.version});
case 'teacher/gradeSave':return rpc('tw_grade_save',{p_course:course,p_student:data.id,p_manual:data.manual,p_model:data.model,p_feedback:data.feedback,p_revision:data.revision,p_settings:data.settings,p_version:data.version,p_publish:data.publish});
case 'teacher/gradeWithdraw':return rpc('tw_grade_withdraw',{p_course:course,p_student:data.id,p_version:data.version});
case 'student/grade':return rpc('tw_grade_my');
case 'student/module':return rpc('tw_student_module');
case 'arena/duel':if(role!=='student')throw error('Nur Schüler.',403);return rpc('tw_ef_arena_duel',{p_action:data.action,p_mission:data.mission||1,p_answers:data.answers||[]});
case 'feedback/list':case 'feedback/status':case 'feedback/submit':case 'feedback/review':return rpc('tw_ef_feedback',{p_action:path.split('/')[1],p_course:role==='teacher'?data?.course||course:null,p_student:data?.id||null,p_data:data?.payload||{}});
case 'student/recoveryIssue':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_ef_recovery_issue',{p_course:data.course||course,p_student:data.id});
case 'missionAccess/status':case 'missionAccess/configure':case 'missionAccess/unlock':case 'missionAccess/grant':return rpc('tw_ef_unlock',{p_action:path.split('/')[1],p_course:role==='teacher'?data?.course||course:null,p_student:data?.id||null,p_mission:data?.mission||null,p_password:data?.password||null});
case 'competency/list':return rpc('tw_ef_competency',{p_action:'list',p_course:data?.course||course});
case 'competency/status':return rpc('tw_ef_competency',{p_action:'status',p_course:role==='teacher'?data?.course||course:null,p_student:data?.id||null});
case 'competency/record':case 'competency/review':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_ef_competency',{p_action:path.split('/')[1],p_course:data.course||course,p_student:data.id,p_data:data.payload});
case 'arena/live':return rpc('tw_ef_live',{p_action:data.action,p_course:role==='teacher'?data.course||course:null,p_data:data.payload||{}});
case 'arena/status':return rpc('tw_ef_arena',{p_action:'status',p_course:role==='teacher'?data?.course||course:null,p_data:{}});
case 'arena/settings':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_ef_arena',{p_action:'settings',p_course:data.course||course,p_data:{enabled:data.enabled,difficulty:data.difficulty,boss:data.boss}});
case 'arena/submit':if(role!=='student')throw error('Nur Schüler.',403);return rpc('tw_ef_arena',{p_action:'submit',p_course:null,p_data:data});
case 'linefollower/load':return rpc('tw_linefollower_get');
case 'linefollower/save':return rpc('tw_linefollower_save',{p_state:data.state,p_revision:data.revision});
case 'linefollower/list':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_linefollower_list',{p_course:course});
case 'linefollower/lessons':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_lf_lessons',{p_course:course,p_action:data.action,p_data:data.payload||{}});
case 'linefollower/release':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('tw_linefollower_release',{p_course:course,p_student:data.id,p_release:data.release,p_revision:data.revision});
case 'wp/detail':return rpc('tw_wp_detail',{p_student:data?.id||null});
case 'wp/list':return rpc('tw_wp_list',{p_course:course});
case 'wp/materialOverview':return rpc('tw_wp_material_overview',{p_course:data?.courseId||course});
case 'wp/purchaseSave':return rpc('tw_wp_purchase_save',{p_course:data.courseId,p_cart:data.cart,p_revision:data.revision});
case 'wp/save':return rpc('tw_wp_save',{p_state:data.state,p_revision:data.revision});
case 'wp/photoAdd':return rpc('tw_wp_photo_add',{p_phase:data.phase,p_caption:data.caption,p_jpeg:data.jpeg,p_revision:data.revision});
case 'wp/photoDelete':return rpc('tw_wp_photo_delete',{p_photo:data.id,p_revision:data.revision});
case 'wp/grade':return rpc('tw_wp_grade',{p_course:course,p_student:data.id,p_points:data.points,p_feedback:data.feedback,p_project_revision:data.projectRevision,p_revision:data.revision,p_publish:data.publish});
case 'wp/withdraw':return rpc('tw_wp_withdraw',{p_course:course,p_student:data.id,p_revision:data.revision});
case 'teacher/delete':return rpc('tw_delete_student',{p_id:data.id,p_course:course});
case 'logic/join':{if(!read())await sign('signup',{data:{}});return rpc('logic_join',{p_name:data.name,p_code:data.code})}
case 'logic/studentDashboard':return rpc('logic_student_dashboard',{p_course:data.course||null});
case 'logic/gradeMy':return rpc('logic_grade_my',{p_course:data.course||null});
case 'logic/start':return rpc('logic_start',{p_lesson:data.lesson});
case 'logic/submit':return rpc('logic_submit',{p_assignment:data.assignment,p_answers:data.answers});
case 'logic/xpQuestion':return rpc('logic_xp_question',{p_level:data.level,p_station:data.station,p_course:data.course});
case 'logic/xpAnswer':{const args={p_level:data.level,p_station:data.station,p_answer:data.answer,p_course:data.course};return Number.isFinite(data.seconds)?rpc('logic_xp_answer_timed',{...args,p_seconds:Math.max(0,Math.min(7200,Math.round(data.seconds)))}):rpc('logic_xp_answer',args)}
case 'logic/kvChallenge':return rpc('logic_kv_challenge',{p_course:data.course,p_groups:data.groups,p_terms:data.terms,p_answers:data.answers,p_seconds:data.seconds});
case 'logic/gateCheck':return rpc('logic_gate_check',{p_course:data.course,p_gate:data.gate,p_outputs:data.outputs,p_seconds:data.seconds});
case 'logic/trainingSolution':return rpc('logic_training_solution',{p_level:data.level,p_activity:data.activity,p_course:data.course,p_response:data.response});
case 'logic/trainingCheck':return rpc('logic_training_check',{p_level:data.level,p_activity:data.activity,p_course:data.course,p_response:data.response});
case 'logic/trainingPreview':return rpc('logic_training_preview',{p_course:data.course,p_inputs:data.inputs});
case 'logic/teacherMaterial':if(role!=='teacher')throw error('Nur Lehrkräfte.',403);return rpc('logic_teacher_material',{p_course:data.course,p_activity:data.activity});
case 'logic/courses':return rpc('logic_courses');
case 'logic/createCourse':return rpc('logic_create',{p_title:data.title,p_code:data.code});
case 'logic/manage':return rpc('logic_manage',{p_course:data.course,p_code:data.code,p_levels:data.levels,p_open:data.open});
case 'logic/createLesson':return rpc('logic_lesson_create_v2',{p_course:data.course,p_title:data.title,p_date:data.date,p_level:data.level,p_competencies:data.competencies,p_weight:data.weight});
case 'logic/lessonOpen':return rpc('logic_lesson_set_open',{p_lesson:data.lesson,p_open:data.open});
case 'logic/deleteStudents':return rpc('logic_delete_students',{p_course:data.course,p_students:data.students});
case 'logic/overview':return rpc('logic_overview',{p_course:data.course});
case 'logic/attemptDetail':return rpc('logic_attempt_detail',{p_lesson:data.lesson,p_student:data.student});
case 'logic/review':return rpc('logic_review',{p_lesson:data.lesson,p_student:data.student,p_grade:data.grade,p_publish:data.publish,p_feedback:data.feedback});
case 'logic/feedbackSubmit':return rpc('logic_feedback_submit',{p_course:data.course,p_page:data.page,p_level:data.level,p_category:data.category,p_message:data.message});
case 'logic/feedbackList':return rpc('logic_feedback_list',{p_course:data.course});
case 'logic/feedbackReview':return rpc('logic_feedback_review',{p_course:data.course,p_feedback:data.feedback,p_reviewed:data.reviewed});
case 'teacher/logout':return logout();
default:throw error('Unbekannte Schnittstelle.',404)}};

function mountQ1Feedback(){
 if(role!=='student'||!location.pathname.toLowerCase().includes('/q1/'))return;
 let page='home',level=null,pageName='Kursübersicht';
 const path=location.pathname.toLowerCase();
 if(path.includes('/lockdown/')){page='level-3';level=3;pageName='Level 3 · Operation Lockdown'}
 else if(path.endsWith('/gatter.html')){page='level-1';level=1;pageName='Level 1 · Logikgatter'}
 else if(path.endsWith('/anwendung.html')){page='level-2';level=2;pageName='Level 2 · Schaltnetze'}
 else if(path.endsWith('/speicher.html')){page='level-4';level=4;pageName='Level 4 · Speicher'}
 else if(path.includes('assessment')){page='assessment';pageName='Wissenscheck'}
 const style=document.createElement('style');
 style.textContent='.qfb-open{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:1000;min-height:46px;padding:10px 16px;border:1px solid #64c8e4;border-radius:999px;background:#15516a;color:#effaff;font:700 15px/1.2 system-ui,sans-serif;box-shadow:0 6px 24px #0007;cursor:pointer;touch-action:manipulation}.qfb-open:hover{filter:brightness(1.12)}.qfb-dialog{box-sizing:border-box;width:min(520px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);margin:auto;padding:20px;border:1px solid #38536f;border-radius:18px;background:#102038;color:#eef5ff;font:16px/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-shadow:0 24px 70px #0009;overflow:auto}.qfb-dialog::backdrop{background:#020811c9}.qfb-dialog *{box-sizing:border-box}.qfb-dialog h2{margin:0 0 6px;font-size:1.35rem}.qfb-dialog p{color:#b4c7dc}.qfb-dialog label{display:block;margin:12px 0 6px;font-weight:700}.qfb-dialog select,.qfb-dialog textarea{display:block;width:100%;min-height:46px;padding:10px 12px;border:1px solid #526c88;border-radius:10px;background:#091525;color:#f5f8ff;font:inherit}.qfb-dialog textarea{min-height:120px;resize:vertical}.qfb-actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:14px}.qfb-actions button{min-height:44px;padding:9px 14px;border:1px solid #4f7394;border-radius:10px;background:#1a304a;color:#f4f8ff;font:700 15px system-ui,sans-serif;touch-action:manipulation}.qfb-actions button[type=submit]{background:#246d89;border-color:#59b8d5}.qfb-actions button:disabled{opacity:.55}.qfb-status{min-height:1.45em;margin:.7rem 0 0;color:#9be5be}.qfb-status.error{color:#ff9ba2}.qfb-note{font-size:.92rem}.qfb-context{font-weight:700;color:#70dbf3!important}@media print{.qfb-open,.qfb-dialog{display:none!important}}';
 document.head.append(style);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='qfb-open';trigger.textContent='💡 Rückmeldung';
 trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-label','Rückmeldung zur LogicWerkstatt geben');
 const dialog=document.createElement('dialog');dialog.className='qfb-dialog';dialog.setAttribute('aria-labelledby','qfb-title');
 dialog.innerHTML='<h2 id="qfb-title">Hilf mit, die LogicWerkstatt zu verbessern</h2><p class="qfb-context" id="qfb-page"></p><p class="qfb-note">Melde Fehler, unklare Aufgaben oder Ideen. Deine Rückmeldung wird ohne deinen Namen an die Lehrkraft gesendet. Bitte keine Namen oder persönlichen Angaben eintragen.</p><form><label for="qfb-category">Worum geht es?</label><select id="qfb-category" name="category" required><option value="">Bitte auswählen</option><option>Fehler entdeckt</option><option>Aufgabe unklar</option><option>Verbesserungsidee</option><option>Das gefällt mir</option></select><label for="qfb-message">Deine Rückmeldung</label><textarea id="qfb-message" name="message" minlength="8" maxlength="1000" required placeholder="Was ist passiert oder was würdest du ändern?"></textarea><div class="qfb-actions"><button type="button" data-qfb-close>Schließen</button><button type="submit">Rückmeldung senden</button></div><p class="qfb-status" role="status" aria-live="polite"></p></form>';
 const host=document.querySelector("header")||document.querySelector("main")||document.body;trigger.style.cssText="position:static;display:inline-flex;align-items:center;margin:8px 0;box-shadow:none;justify-self:end";host.append(trigger);document.body.append(dialog);
 const form=dialog.querySelector('form'),status=dialog.querySelector('.qfb-status'),send=form.querySelector('button[type=submit]');
 dialog.querySelector('#qfb-page').textContent='Seite: '+pageName;
 const close=()=>{if(typeof dialog.close==='function'&&dialog.open)dialog.close();else dialog.removeAttribute('open')};
 trigger.addEventListener('click',()=>{
  const ready=!!(TW.cloud&&TW.cloud.hasSession()&&localStorage.getItem('logic:q1-course'));
  form.querySelectorAll('select,textarea,button[type=submit]').forEach(el=>el.disabled=!ready);
  status.className='qfb-status'+(ready?'':' error');
  status.textContent=ready?'':'Bitte melde dich zuerst auf der Kursübersicht mit deinem Vornamen und Kurscode an.';
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 });
 dialog.querySelector('[data-qfb-close]').addEventListener('click',close);
 dialog.addEventListener('click',event=>{if(event.target===dialog)close()});
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const courseId=localStorage.getItem('logic:q1-course');
  if(!courseId||!TW.cloud.hasSession()){status.className='qfb-status error';status.textContent='Bitte melde dich zuerst auf der Kursübersicht an.';return}
  send.disabled=true;status.className='qfb-status';status.textContent='Wird gesendet …';
  try{
   const result=await TW.api('logic/feedbackSubmit',{course:courseId,page,level,category:form.elements.category.value,message:form.elements.message.value.trim()});
   if(!result||!result.ok)throw error('Deine Rückmeldung konnte nicht gespeichert werden.',400);
   status.className='qfb-status';status.textContent='Danke! Deine Rückmeldung wurde an die Lehrkraft gesendet.';form.reset();
  }catch(err){status.className='qfb-status error';status.textContent=err.message||'Senden fehlgeschlagen. Prüfe bitte die Verbindung.'}
  finally{send.disabled=false}
 });
}
mountQ1Feedback();
})();
