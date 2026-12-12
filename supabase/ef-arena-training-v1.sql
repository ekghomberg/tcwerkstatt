create table if not exists tw_private.ef_arena_settings (
 course_id uuid primary key references tw_private.courses(id) on delete cascade,
 enabled boolean not null default false,
 difficulty integer not null default 1 check(difficulty between 1 and 3),
 boss integer not null default 0 check(boss between 0 and 4)
);
create table if not exists tw_private.ef_arena_rounds (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.tw_students(id) on delete cascade,
 mode text not null check(mode in ('sprint','fault','led','wire','sensor','race','quiz','boss')),
 mission integer not null check(mission between 1 and 8),
 score integer not null check(score between 0 and 6),
 avatar integer not null check(avatar between 0 and 39),
 created_at timestamptz not null default now()
);
create index if not exists ef_arena_rounds_student_date on tw_private.ef_arena_rounds(student_id,created_at desc);
alter table tw_private.ef_arena_settings enable row level security;
alter table tw_private.ef_arena_rounds enable row level security;
revoke all on tw_private.ef_arena_settings,tw_private.ef_arena_rounds from public,anon,authenticated;
create or replace function public.tw_ef_arena(p_action text,p_course uuid default null,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare cid uuid; uid uuid:=auth.uid(); cfg jsonb; result jsonb; isteacher boolean; n integer;
begin
 if uid is null then raise exception 'TW_FORBIDDEN'; end if;
 isteacher:=p_course is not null and coalesce(tw_private.owns_course(p_course),false);
 if isteacher then cid:=p_course; else select course_id into cid from public.tw_students where id=uid; end if;
 if cid is null or not exists(select 1 from tw_private.courses where id=cid and module='blackbox') then raise exception 'TW_FORBIDDEN'; end if;
 if p_action='settings' then
  if not isteacher then raise exception 'TW_FORBIDDEN'; end if;
  insert into tw_private.ef_arena_settings(course_id,enabled,difficulty,boss) values(cid,coalesce((p_data->>'enabled')::boolean,false),(p_data->>'difficulty')::integer,(p_data->>'boss')::integer)
  on conflict(course_id) do update set enabled=excluded.enabled,difficulty=excluded.difficulty,boss=excluded.boss;
 end if;
 select jsonb_build_object('enabled',enabled,'difficulty',difficulty,'boss',boss) into cfg from tw_private.ef_arena_settings where course_id=cid;
 cfg:=coalesce(cfg,'{"enabled":false,"difficulty":1,"boss":0}'::jsonb);
 if p_action='submit' then
  if isteacher or not (cfg->>'enabled')::boolean then raise exception 'Arena nicht freigegeben'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  select count(*) into n from tw_private.ef_arena_rounds where student_id=uid and created_at>now()-interval '1 minute';
  if n>=8 then raise exception 'Zu viele Ergebnisse. Bitte später erneut versuchen.'; end if;
  insert into tw_private.ef_arena_rounds(id,student_id,mode,mission,score,avatar) values((p_data->>'id')::uuid,uid,p_data->>'mode',(p_data->>'mission')::integer,(p_data->>'score')::integer,(p_data->>'avatar')::integer) on conflict(id) do nothing;
 elsif p_action not in ('status','settings') then raise exception 'TW_FORBIDDEN';
 end if;
 if isteacher then
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select s.name,count(r.id) as rounds,coalesce(sum(r.score)*10,0) as xp,coalesce(sum(r.score),0) as correct,max(r.created_at) as last_play from public.tw_students s left join tw_private.ef_arena_rounds r on r.student_id=s.id where s.course_id=cid group by s.id,s.name order by xp desc,s.name) x;
  return cfg||jsonb_build_object('students',result);
 end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select 'Bot-'||substr(md5(cid::text||s.id::text),1,6) as alias,coalesce(sum(r.score)*10,0) as xp,coalesce(sum(r.score) filter(where r.created_at>=date_trunc('week',now()))*10,0) as week_xp,(s.id=uid) as me from public.tw_students s join tw_private.ef_arena_rounds r on r.student_id=s.id where s.course_id=cid group by s.id order by xp desc limit 100) x;
 return cfg||jsonb_build_object('ranking',case when (cfg->>'enabled')::boolean then result else '[]'::jsonb end,'xp',coalesce((select sum(score)*10 from tw_private.ef_arena_rounds where student_id=uid),0),'rounds',(select count(*) from tw_private.ef_arena_rounds where student_id=uid),'best',(select coalesce(jsonb_object_agg(mode,best),'{}'::jsonb) from (select mode,max(score) best from tw_private.ef_arena_rounds where student_id=uid group by mode) b));
end $$;
revoke execute on function public.tw_ef_arena(text,uuid,jsonb) from public,anon;
grant execute on function public.tw_ef_arena(text,uuid,jsonb) to authenticated;