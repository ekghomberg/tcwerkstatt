CREATE OR REPLACE FUNCTION public.tw_ef_recover(p_name text, p_code text, p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid();cid uuid;prior public.tw_students;outrow public.tw_students;tries integer;stable_seed uuid;oldid uuid;
begin
 if uid is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'TW_FORBIDDEN';end if;
 if exists(select 1 from public.tw_students where id=uid) then raise exception 'Auf diesem Gerät ist bereits ein Schülerkonto aktiv. Bitte zuerst regulär abmelden.';end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 40 or p_code is null or length(p_code)>100 or p_token is null or lower(btrim(p_token)) !~ '^[a-f0-9]{64}$' then return null;end if;
 insert into tw_private.attempts as a(id,window_start,n) values(uid,now(),1) on conflict(id) do update set n=case when a.window_start<now()-interval '10 minutes' then 1 else a.n+1 end,window_start=case when a.window_start<now()-interval '10 minutes' then now() else a.window_start end returning n into tries;
 if tries>8 then return null;end if;
 select id into cid from tw_private.courses where code=lower(btrim(p_code)) and module='blackbox' and is_open for share;
 if cid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ef-identity:'||cid::text,0));
 select st.* into prior from public.tw_students st join tw_private.ef_recovery_tokens rt on rt.student_id=st.id where st.course_id=cid and lower(btrim(st.name))=lower(btrim(p_name)) and rt.expires_at>now() and rt.token_hash=encode(sha256(convert_to(lower(btrim(p_token)),'UTF8')),'hex') for update of st,rt;
 if prior.id is null then return null;end if;
 oldid:=prior.id;
 -- Refuse unknown dependencies rather than silently losing records if the schema has changed.
 if exists(select 1 from pg_constraint where confrelid='public.tw_students'::regclass and contype='f' and conname not in ('ef_antestat_student_id_fkey','ef_arena_duels_p1_fkey','ef_arena_duels_p2_fkey','ef_arena_rounds_student_id_fkey','ef_feedback_student_id_fkey','ef_live_members_student_id_fkey','ef_mission_unlocks_student_id_fkey','ef_reason_reviews_student_id_fkey','ef_unlock_attempts_student_id_fkey','grades_student_id_fkey','linefollower_progress_student_id_fkey','wp_grades_student_id_fkey','wp_material_changes_student_id_fkey','wp_projects_student_id_fkey','ef_identity_seeds_student_id_fkey','ef_recovery_tokens_student_id_fkey')) then raise exception 'Kontowiederherstellung benötigt eine Schema-Prüfung';end if;
 if exists(select 1 from tw_private.wp_projects where student_id=oldid) or exists(select 1 from tw_private.wp_grades where student_id=oldid) or exists(select 1 from tw_private.wp_material_changes where student_id=oldid) then raise exception 'Konto enthält fachfremde Projektdaten. Keine automatische Übertragung.';end if;
 stable_seed:=coalesce((select e.seed from tw_private.ef_identity_seeds e where e.student_id=oldid),oldid);
 insert into public.tw_students(id,course_id,name,state,revision,updated_at,lab_variant) values(uid,prior.course_id,prior.name,prior.state,prior.revision,prior.updated_at,prior.lab_variant);
 insert into tw_private.ef_identity_seeds values(uid,stable_seed);
 update tw_private.grades set student_id=uid where student_id=oldid;
 update tw_private.linefollower_progress set student_id=uid where student_id=oldid;
 update tw_private.ef_antestat set student_id=uid where student_id=oldid;
 update tw_private.ef_reason_reviews set student_id=uid where student_id=oldid;
 update tw_private.ef_feedback set student_id=uid where student_id=oldid;
 update tw_private.ef_mission_unlocks set student_id=uid where student_id=oldid;
 update tw_private.ef_unlock_attempts set student_id=uid where student_id=oldid;
 update tw_private.ef_arena_rounds set student_id=uid where student_id=oldid;
 update tw_private.ef_arena_duels set p1=uid where p1=oldid;
 update tw_private.ef_arena_duels set p2=uid where p2=oldid;
 insert into tw_private.ef_live_members(game_id,student_id) select game_id,uid from tw_private.ef_live_members where student_id=oldid;
 update tw_private.ef_live_answers set student_id=uid where student_id=oldid;
 delete from tw_private.ef_live_members where student_id=oldid;
 -- The old anonymous login no longer owns a student row. All moved records remain intact.
 update tw_private.linefollower_lessons l set
 baseline=coalesce((select jsonb_agg(case when x->>'id'=oldid::text then x||jsonb_build_object('id',uid,'seed',stable_seed) else x end order by ord) from jsonb_array_elements(l.baseline) with ordinality t(x,ord)),'[]'::jsonb),
 snapshot=case when l.snapshot is null then null else coalesce((select jsonb_agg(case when x->>'id'=oldid::text then x||jsonb_build_object('id',uid,'seed',stable_seed) else x end order by ord) from jsonb_array_elements(l.snapshot) with ordinality t(x,ord)),'[]'::jsonb) end,
 reviews=coalesce((select jsonb_object_agg(case when split_part(e.key,':',1)=oldid::text then uid::text||':'||split_part(e.key,':',2) else e.key end,e.value) from jsonb_each(l.reviews) e),'{}'::jsonb)
 where l.course_id=cid and (l.baseline @> jsonb_build_array(jsonb_build_object('id',oldid)) or l.snapshot @> jsonb_build_array(jsonb_build_object('id',oldid)));
 delete from public.tw_students where id=oldid;
 select * into outrow from public.tw_students where id=uid;
 return to_jsonb(outrow);
end $function$
;
