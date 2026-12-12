create table if not exists tw_private.ef_feedback (
student_id uuid primary key references public.tw_students(id) on delete cascade,
mission integer not null check(mission between 1 and 8),
observation text not null check(length(observation) between 1 and 1500),
example text not null check(length(example)<=1500),
improvement text not null check(length(improvement)<=1500),
points integer check(points between 0 and 5),
teacher_note text not null default '',
updated_at timestamptz not null default now(), reviewed_at timestamptz
);
alter table tw_private.ef_feedback enable row level security;
revoke all on tw_private.ef_feedback from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.tw_ef_feedback(p_action text, p_course uuid DEFAULT NULL::uuid, p_student uuid DEFAULT NULL::uuid, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid();cid uuid;sid uuid;teacher boolean;f tw_private.ef_feedback;obs text;ex text;imp text;pts integer;
begin
 if uid is null then raise exception 'TW_FORBIDDEN';end if;
 teacher:=p_course is not null and coalesce(tw_private.owns_course(p_course),false);
 if teacher then cid:=p_course;sid:=p_student;else sid:=uid;select course_id into cid from public.tw_students where id=uid;end if;
 if cid is null or not exists(select 1 from tw_private.courses where id=cid and module='blackbox') then raise exception 'TW_FORBIDDEN';end if;
 if p_action='list' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 return coalesce((select jsonb_object_agg(fb.student_id,to_jsonb(fb)-'student_id') from tw_private.ef_feedback fb join public.tw_students s on s.id=fb.student_id where s.course_id=cid),'{}');
 end if;
 if not exists(select 1 from public.tw_students where id=sid and course_id=cid) then raise exception 'TW_FORBIDDEN';end if;
 perform pg_advisory_xact_lock(hashtextextended('ef-feedback:'||sid::text,0));
 if p_action='submit' then
 if teacher then raise exception 'TW_FORBIDDEN';end if;
 obs:=btrim(coalesce(p_data->>'observation',''));ex:=btrim(coalesce(p_data->>'example',''));imp:=btrim(coalesce(p_data->>'improvement',''));
 if length(obs)<1 or length(obs)>1500 or length(ex)>1500 or length(imp)>1500 then raise exception 'Bitte gültige Rückmeldung eingeben (maximal 1500 Zeichen pro Feld)';end if;
 if exists(select 1 from tw_private.ef_feedback where student_id=sid and reviewed_at is not null) then raise exception 'Diese Rückmeldung wurde bereits bewertet';end if;
 insert into tw_private.ef_feedback(student_id,mission,observation,example,improvement) values(sid,(p_data->>'mission')::integer,obs,ex,imp)
 on conflict(student_id) do update set mission=excluded.mission,observation=excluded.observation,example=excluded.example,improvement=excluded.improvement,updated_at=now();
 elsif p_action='review' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 pts:=(p_data->>'points')::integer;
 if pts is null or pts not between 0 and 5 then raise exception '0 bis 5 Zusatzpunkte erforderlich';end if;
 update tw_private.ef_feedback set points=pts,teacher_note=left(coalesce(p_data->>'note',''),1000),reviewed_at=now() where student_id=sid and updated_at=(p_data->>'updated_at')::timestamptz;
 if not found then raise exception 'Rückmeldung geändert oder nicht vorhanden. Bitte erneut öffnen.';end if;
 elsif p_action<>'status' then raise exception 'TW_FORBIDDEN';end if;
 select * into f from tw_private.ef_feedback where student_id=sid;
 return case when f.student_id is null then 'null'::jsonb else to_jsonb(f)-'student_id' end;
end $function$
;
revoke execute on function public.tw_ef_feedback(text,uuid,uuid,jsonb) from public,anon;
grant execute on function public.tw_ef_feedback(text,uuid,uuid,jsonb) to authenticated;