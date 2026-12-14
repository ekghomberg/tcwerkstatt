create table if not exists tw_private.ef_unlock_passwords(course_id uuid primary key references tw_private.courses(id) on delete cascade, password_hash text not null);
create table if not exists tw_private.ef_mission_unlocks(student_id uuid references public.tw_students(id) on delete cascade, mission int not null check(mission between 1 and 8), primary key(student_id,mission));
create table if not exists tw_private.ef_unlock_attempts(student_id uuid primary key references public.tw_students(id) on delete cascade, window_start timestamptz not null default now(), n int not null default 0);
alter table tw_private.ef_unlock_passwords enable row level security;
alter table tw_private.ef_mission_unlocks enable row level security;
alter table tw_private.ef_unlock_attempts enable row level security;
revoke all on tw_private.ef_unlock_passwords,tw_private.ef_mission_unlocks,tw_private.ef_unlock_attempts from public,anon,authenticated;
create or replace function public.tw_ef_unlock(p_action text,p_course uuid default null,p_student uuid default null,p_mission int default null,p_password text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid:=auth.uid();cid uuid;sid uuid;teacher boolean;hash text;tries int;
begin
 if uid is null then raise exception 'TW_FORBIDDEN';end if;
 teacher:=p_course is not null and coalesce(tw_private.owns_course(p_course),false);
 if teacher then cid:=p_course;sid:=p_student;else sid:=uid;select course_id into cid from public.tw_students where id=uid;end if;
 if cid is null or not exists(select 1 from tw_private.courses where id=cid and module='blackbox') then raise exception 'TW_FORBIDDEN';end if;
 if p_action='configure' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 if p_password is null or length(p_password)<6 or octet_length(p_password)>72 then raise exception 'Passwort: mindestens 6 Zeichen, höchstens 72 Bytes';end if;
 insert into tw_private.ef_unlock_passwords values(cid,extensions.crypt(p_password,extensions.gen_salt('bf',10))) on conflict(course_id) do update set password_hash=excluded.password_hash;
 delete from tw_private.ef_unlock_attempts a using public.tw_students st where a.student_id=st.id and st.course_id=cid;
 elsif p_action='grant' or p_action='unlock' then
 if p_mission is null or p_mission not between 1 and 8 or not exists(select 1 from public.tw_students where id=sid and course_id=cid) then raise exception 'TW_FORBIDDEN';end if;
 if p_action='grant' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 else
 if teacher then raise exception 'TW_FORBIDDEN';end if;
 if exists(select 1 from tw_private.ef_mission_unlocks where student_id=sid and mission=p_mission) then return jsonb_build_object('ok',true,'missions',(select coalesce(jsonb_agg(mission order by mission),'[]') from tw_private.ef_mission_unlocks where student_id=sid));end if;
 insert into tw_private.ef_unlock_attempts as a(student_id,window_start,n) values(sid,now(),1)
 on conflict(student_id) do update set n=case when a.window_start<now()-interval '10 minutes' then 1 else a.n+1 end,window_start=case when a.window_start<now()-interval '10 minutes' then now() else a.window_start end returning n into tries;
 if tries>5 then return jsonb_build_object('ok',false,'message','Zu viele Versuche. Bitte in 10 Minuten erneut versuchen.');end if;
 select password_hash into hash from tw_private.ef_unlock_passwords where course_id=cid;
 if hash is null or p_password is null or octet_length(p_password)>72 or extensions.crypt(p_password,hash) is distinct from hash then return jsonb_build_object('ok',false,'message','Freischaltpasswort falsch oder noch nicht eingerichtet.');end if;
 delete from tw_private.ef_unlock_attempts where student_id=sid;
 end if;
 insert into tw_private.ef_mission_unlocks values(sid,p_mission) on conflict do nothing;
 elsif p_action<>'status' then raise exception 'TW_FORBIDDEN';end if;
 if teacher and sid is not null and not exists(select 1 from public.tw_students where id=sid and course_id=cid) then raise exception 'TW_FORBIDDEN';end if;
 return jsonb_build_object('ok',true,'configured',exists(select 1 from tw_private.ef_unlock_passwords where course_id=cid),'missions',(select coalesce(jsonb_agg(mission order by mission),'[]') from tw_private.ef_mission_unlocks where student_id=sid));
end $$;
revoke execute on function public.tw_ef_unlock(text,uuid,uuid,int,text) from public,anon;
grant execute on function public.tw_ef_unlock(text,uuid,uuid,int,text) to authenticated;
CREATE OR REPLACE FUNCTION tw_private.valid_linefollower_state(s jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  k text;
  v jsonb;
  completed_count integer := 0;
  object_count integer;
begin
  if jsonb_typeof(s) is distinct from 'object' or octet_length(s::text) > 65536 then
    return false;
  end if;
  if s ? 'retakes' then
    if not tw_private.valid_linefollower_state(s-'retakes') or jsonb_typeof(s->'retakes') is distinct from 'object' then return false; end if;
    for k,v in select * from jsonb_each(s->'retakes') loop
      if k !~ '^[1-8]$' or jsonb_typeof(v) is distinct from 'object' or not (v ? 'count') or jsonb_typeof(v->'count') is distinct from 'number' or (v->>'count')::int not between 0 and 1000 or exists(select 1 from jsonb_object_keys(v) x where x not in ('count','draft','last','previous')) then return false; end if;
      if exists(select 1 from jsonb_each(v) e where e.key in ('draft','last','previous') and (
        jsonb_typeof(e.value) is distinct from 'object' or e.value ? 'retakes' or not tw_private.valid_linefollower_state(e.value) or (e.value->>'activeLevel')::int<>k::int or
        exists(select 1 from jsonb_object_keys(e.value->'answers') a where a !~ ('^l'||k||'q[1-4]$')) or
        exists(select 1 from jsonb_object_keys(e.value->'attempts') a where a<>k) or
        exists(select 1 from jsonb_object_keys(e.value->'scores') a where a<>k) or
        exists(select 1 from jsonb_object_keys(coalesce(e.value->'applications','{}'::jsonb)) a where a<>k)
      )) then return false; end if;
    end loop;
    return true;
  end if;
  select count(*) into object_count from jsonb_object_keys(s);
  if object_count <> (case when s ? 'applications' then 9 else 8 end) or not (s ?& array[
    'version','activeLevel','completed','answers','attempts','scores','readyForReview','reflection'
  ]) then
    return false;
  end if;
  if jsonb_typeof(s->'version') is distinct from 'number' or (s->>'version')::integer <> 1 then
    return false;
  end if;
  if jsonb_typeof(s->'activeLevel') is distinct from 'number'
     or (s->>'activeLevel')::integer not between 1 and 8 then
    return false;
  end if;
  if jsonb_typeof(s->'completed') is distinct from 'array'
     or jsonb_array_length(s->'completed') > 7 then
    return false;
  end if;
  for v in select value from jsonb_array_elements(s->'completed') loop
    if jsonb_typeof(v) is distinct from 'number' or (v#>>'{}')::integer not between 1 and 7 then
      return false;
    end if;
    completed_count := completed_count + 1;
  end loop;
  if completed_count <> (
    select count(distinct value) from jsonb_array_elements_text(s->'completed')
  ) then
    return false;
  end if;
  if jsonb_typeof(s->'answers') is distinct from 'object' then return false; end if;
  select count(*) into object_count from jsonb_object_keys(s->'answers');
  if object_count > 32 then return false; end if;
  for k,v in select * from jsonb_each(s->'answers') loop
    if k !~ '^l[1-8]q[1-4]$' or jsonb_typeof(v) is distinct from 'number'
       or (v#>>'{}')::integer not between 0 and 3 then
      return false;
    end if;
  end loop;
  if jsonb_typeof(s->'attempts') is distinct from 'object' then return false; end if;
  select count(*) into object_count from jsonb_object_keys(s->'attempts');
  if object_count > 8 then return false; end if;
  for k,v in select * from jsonb_each(s->'attempts') loop
    if k !~ '^[1-8]$' or jsonb_typeof(v) is distinct from 'number'
       or (v#>>'{}')::integer not between 0 and 100 then
      return false;
    end if;
  end loop;
  if jsonb_typeof(s->'scores') is distinct from 'object' then return false; end if;
  select count(*) into object_count from jsonb_object_keys(s->'scores');
  if object_count > 8 then return false; end if;
  for k,v in select * from jsonb_each(s->'scores') loop
    if k !~ '^[1-8]$' or jsonb_typeof(v) is distinct from 'number'
       or (v#>>'{}')::integer not between 0 and 4 then
      return false;
    end if;
  end loop;
  if jsonb_typeof(s->'readyForReview') is distinct from 'boolean'
     or jsonb_typeof(s->'reflection') is distinct from 'string'
     or length(s->>'reflection') > 1000 then
    return false;
  end if;
  if s ? 'applications' then
    if jsonb_typeof(s->'applications') is distinct from 'object' then return false; end if;
    for k,v in select * from jsonb_each(s->'applications') loop
      if k !~ '^[1-8]$' or jsonb_typeof(v) is distinct from 'object' or not (v ?& array['values','reason','attempts','passed']) or (select count(*) from jsonb_object_keys(v))<>4 then return false; end if;
      if jsonb_typeof(v->'values') is distinct from 'object' or jsonb_typeof(v->'reason') is distinct from 'string' or length(v->>'reason')>1200 or jsonb_typeof(v->'attempts') is distinct from 'number' or (v->>'attempts')::int not between 0 and 1000 or jsonb_typeof(v->'passed') is distinct from 'boolean' then return false; end if;
      if exists(select 1 from jsonb_each(v->'values') e where e.key !~ '^[a-d]$' or jsonb_typeof(e.value) is distinct from 'string' or length(e.value#>>'{}')>80) then return false; end if;
    end loop;
  end if;
  return true;
exception when others then
  return false;
end
$function$
;
CREATE OR REPLACE FUNCTION public.tw_linefollower_save(p_state jsonb, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  sid uuid := auth.uid();
  cid uuid;
  p tw_private.linefollower_progress;
  new_revision integer;
begin
  if sid is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'TW_FORBIDDEN';
  end if;
  select s.course_id into cid
  from public.tw_students s
  join tw_private.courses c on c.id = s.course_id and c.module = 'blackbox'
  where s.id = sid;
  if cid is null then raise exception 'TW_FORBIDDEN'; end if;
  if p_revision is null or not tw_private.valid_linefollower_state(p_state) then
    raise exception 'Ungültiger Lernstand';
  end if;
  if coalesce((p_state->>'readyForReview')::boolean, false)
     and (
       not coalesce((p_state->'completed') @> '[1,2,3,4,5,6,7]'::jsonb, false)
       or coalesce((p_state#>>'{scores,8}')::integer, 0) < 3
       or length(btrim(p_state->>'reflection')) < 30
     ) then
    raise exception 'Bitte alle Missionen, den Sicherheitscheck und die Erklärung abschließen.';
  end if;

  insert into tw_private.linefollower_progress(student_id)
  values (sid) on conflict (student_id) do nothing;
  select * into p from tw_private.linefollower_progress where student_id = sid for update;
  if p.revision is distinct from p_revision then
    raise exception 'TW_CONFLICT: Neuerer Lernstand vorhanden';
  end if;
  if p.state ? 'retakes' and not (p_state ? 'retakes') then
    raise exception 'Bitte Seite aktualisieren: Wiederholungen wurden bereits gespeichert.';
  end if;
  if not ((p_state->'completed') @> (p.state->'completed')) or (p.state->>'readyForReview'='true' and p_state->>'readyForReview'<>'true') then
    raise exception 'Abgeschlossene Missionen bleiben erhalten. Bitte die Wiederholungsfunktion verwenden.';
  end if;
  if exists(select 1 from jsonb_each(coalesce(p_state->'retakes','{}'::jsonb)) r
    cross join lateral jsonb_each(r.value) e where e.key in ('draft','last') and e.value#>array['applications',r.key,'passed']='true'::jsonb and not tw_private.linefollower_application_ok(sid,r.key::int,e.value#>array['applications',r.key])) then
    raise exception 'Wiederholung: Anwendung ist nicht vollständig oder korrekt.';
  end if;
  if exists(select 1 from jsonb_array_elements_text(p_state->'completed') c
    where not (p.state->'completed' @> jsonb_build_array(c.value::int))
    and exists(select 1 from generate_series(1,c.value::int-1) i where not (p_state->'completed' @> jsonb_build_array(i)))
    and not exists(select 1 from tw_private.ef_mission_unlocks u where u.student_id=sid and u.mission=c.value::int)) then
    raise exception 'Mission noch nicht freigeschaltet.';
  end if;
  if p.state ? 'applications' and not (p_state ? 'applications') then
    raise exception 'Bitte Seite aktualisieren: Anwendungsaufgaben wurden bereits gespeichert.';
  end if;
  if exists(select 1 from jsonb_each(coalesce(p_state->'applications','{}'::jsonb)) e where e.value->'passed'='true'::jsonb and not tw_private.linefollower_application_ok(sid,e.key::int,e.value)) then
    raise exception 'Anwendungsaufgabe ist nicht vollständig oder nicht korrekt.';
  end if;
  if exists(select 1 from jsonb_each(coalesce(p.state->'applications','{}'::jsonb)) e where e.value->'passed'='true'::jsonb and not tw_private.linefollower_application_ok(sid,e.key::int,p_state->'applications'->e.key)) then
    raise exception 'Bereits abgeschlossene Anwendungsaufgaben bleiben erhalten.';
  end if;
  if exists(select 1 from jsonb_array_elements_text(p_state->'completed') c where not (p.state->'completed' @> jsonb_build_array(c.value::int)) and not tw_private.linefollower_application_ok(sid,c.value::int,p_state->'applications'->c.value)) then
    raise exception 'Schließe zuerst die Anwendungsaufgabe der Mission ab. Bitte ggf. Seite aktualisieren.';
  end if;
  if coalesce((p_state->>'readyForReview')::boolean,false) and not coalesce((p.state->>'readyForReview')::boolean,false) and not tw_private.linefollower_application_ok(sid,8,p_state->'applications'->'8') then
    raise exception 'Schließe zuerst die Anwendungsaufgabe des Sicherheitschecks ab.';
  end if;
  if p.state = p_state then
    return jsonb_build_object('revision', p.revision);
  end if;
  update tw_private.linefollower_progress
  set state = p_state, revision = revision + 1, updated_at = now()
  where student_id = sid returning revision into new_revision;
  return jsonb_build_object('revision', new_revision);
end
$function$
;