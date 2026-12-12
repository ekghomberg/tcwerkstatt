create table if not exists tw_private.ef_antestat (
 student_id uuid primary key references public.tw_students(id) on delete cascade,
 scores jsonb not null, history jsonb not null default '[]', repeat_missions integer[] not null default '{}',
 passed boolean not null default false, feedback text not null default '', updated_at timestamptz not null default now()
);
create table if not exists tw_private.ef_reason_reviews (
 student_id uuid references public.tw_students(id) on delete cascade, mission integer check(mission between 1 and 8),
 reason text not null, points numeric not null check(points between 0 and 5), feedback text not null default '',
 primary key(student_id,mission)
);
alter table tw_private.ef_antestat enable row level security;
alter table tw_private.ef_reason_reviews enable row level security;
revoke all on tw_private.ef_antestat,tw_private.ef_reason_reviews from public,anon,authenticated;
create or replace function public.tw_ef_competency(p_action text,p_course uuid default null,p_student uuid default null,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid:=auth.uid(); cid uuid; sid uuid; teacher boolean; rec tw_private.ef_antestat; scores jsonb; total integer; passed boolean; repeats integer[]; m integer; reason text; result jsonb;
begin
 if uid is null then raise exception 'TW_FORBIDDEN';end if;
 teacher:=p_course is not null and coalesce(tw_private.owns_course(p_course),false);
 if teacher then cid:=p_course;sid:=p_student;else sid:=uid;select course_id into cid from public.tw_students where id=uid;end if;
 if cid is null or not exists(select 1 from tw_private.courses where id=cid and module='blackbox') then raise exception 'TW_FORBIDDEN';end if;
 if p_action='list' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 return coalesce((select jsonb_object_agg(s.id,jsonb_build_object('antestat',to_jsonb(a)-'student_id','reviews',coalesce((select jsonb_object_agg(r.mission,to_jsonb(r)-'student_id') from tw_private.ef_reason_reviews r where r.student_id=s.id),'{}'))) from public.tw_students s left join tw_private.ef_antestat a on a.student_id=s.id where s.course_id=cid),'{}');
 end if;
 if not exists(select 1 from public.tw_students where id=sid and course_id=cid) then raise exception 'TW_FORBIDDEN';end if;
 if p_action='record' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 if not exists(select 1 from tw_private.linefollower_progress where student_id=sid and state->>'readyForReview'='true') then raise exception 'Erst Lernpfad abschließen';end if;
 perform pg_advisory_xact_lock(hashtextextended('antestat:'||sid::text,0));
 scores:=p_data->'scores';
 if scores is null or jsonb_typeof(scores)<>'array' or jsonb_array_length(scores)<>8 then raise exception 'Acht Bewertungen erforderlich';end if;
 if exists(select 1 from jsonb_array_elements(scores) x where x::text not in ('0','1','2')) then raise exception 'Nur 0, 1 oder 2 Punkte';end if;
 select sum(x::text::integer) into total from jsonb_array_elements(scores) x;
 passed:=total>=12 and (scores->>1)::integer=2 and (scores->>7)::integer=2;
 select coalesce(array_agg(i order by i),'{}') into repeats from generate_series(1,8) i where (scores->>(i-1))::integer<2;
 if passed then repeats:='{}';end if;
 insert into tw_private.ef_antestat(student_id,scores,history,repeat_missions,passed,feedback)
 values(sid,scores,jsonb_build_array(jsonb_build_object('scores',scores,'passed',passed,'at',now(),'variant',left(coalesce(p_data->>'variant','A'),10))),repeats,passed,left(coalesce(p_data->>'feedback',''),1000))
 on conflict(student_id) do update set scores=excluded.scores,history=tw_private.ef_antestat.history||excluded.history,repeat_missions=excluded.repeat_missions,passed=excluded.passed,feedback=excluded.feedback,updated_at=now();
 elsif p_action='review' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 m:=(p_data->>'mission')::integer;
 select state->'applications'->m::text->>'reason' into reason from tw_private.linefollower_progress where student_id=sid;
 if reason is null or reason is distinct from p_data->>'reason' then raise exception 'TW_CONFLICT: Begründung inzwischen geändert';end if;
 insert into tw_private.ef_reason_reviews(student_id,mission,reason,points,feedback) values(sid,m,reason,(p_data->>'points')::numeric,left(coalesce(p_data->>'feedback',''),1000)) on conflict(student_id,mission) do update set reason=excluded.reason,points=excluded.points,feedback=excluded.feedback;
 elsif p_action<>'status' then raise exception 'TW_FORBIDDEN';end if;
 select * into rec from tw_private.ef_antestat where student_id=sid;
 return jsonb_build_object('antestat',case when rec.student_id is null then null else to_jsonb(rec)-'student_id' end,'reviews',case when teacher then coalesce((select jsonb_object_agg(r.mission,to_jsonb(r)-'student_id') from tw_private.ef_reason_reviews r where r.student_id=sid),'{}') else '{}'::jsonb end);
end $$;
revoke execute on function public.tw_ef_competency(text,uuid,uuid,jsonb) from public,anon;
grant execute on function public.tw_ef_competency(text,uuid,uuid,jsonb) to authenticated;
create or replace function tw_private.ef_require_antestat() returns trigger language plpgsql set search_path to '' security definer as $$
begin
 if new.project_released and not old.project_released and not exists(select 1 from tw_private.ef_antestat where student_id=new.student_id and passed) then raise exception 'Antestat muss zuerst bestanden werden';end if;
 return new;
end $$;
revoke execute on function tw_private.ef_require_antestat() from public,anon,authenticated;
drop trigger if exists ef_require_antestat on tw_private.linefollower_progress;
create trigger ef_require_antestat before update of project_released on tw_private.linefollower_progress for each row execute function tw_private.ef_require_antestat();