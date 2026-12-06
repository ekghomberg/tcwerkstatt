begin;
create table if not exists tw_private.wp_purchase_plans (
 course_id uuid primary key references tw_private.courses(id) on delete cascade,
 roster jsonb not null default '[]'::jsonb,
 baseline jsonb not null default '{}'::jsonb,
 baseline_at timestamptz not null default now(),
 cart jsonb not null default '[]'::jsonb,
 revision integer not null default 0,
 saved_at timestamptz,
 check(jsonb_typeof(roster)='array' and jsonb_typeof(baseline)='object' and jsonb_typeof(cart)='array')
);
alter table tw_private.wp_purchase_plans enable row level security;
revoke all on tw_private.wp_purchase_plans from public,anon,authenticated;
create table if not exists tw_private.wp_material_changes (
 student_id uuid primary key references public.tw_students(id) on delete cascade,
 changed_at timestamptz not null default now()
);
alter table tw_private.wp_material_changes enable row level security;
revoke all on tw_private.wp_material_changes from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.tw_wp_material_overview(p_course uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare plan tw_private.wp_purchase_plans%rowtype;
begin
 if auth.uid() is null or not tw_private.owns_course(p_course) or not exists(select 1 from tw_private.courses where id=p_course and module='energie') then raise exception 'TW_FORBIDDEN'; end if;
 select * into plan from tw_private.wp_purchase_plans where course_id=p_course;
 return jsonb_build_object('roster',coalesce(plan.roster,'[]'::jsonb),'baseline',coalesce(plan.baseline,'{}'::jsonb),'baseline_at',plan.baseline_at,'cart',coalesce(plan.cart,'[]'::jsonb),'revision',coalesce(plan.revision,0),'saved_at',plan.saved_at,
 'metadata',coalesce((select jsonb_object_agg(s.id::text,jsonb_build_object('material_changed_at',m.changed_at,'photos',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'phase',f.phase,'caption',f.caption,'created_at',f.created_at) order by f.created_at) from tw_private.wp_photos f where f.student_id=s.id),'[]'::jsonb))) from public.tw_students s left join tw_private.wp_material_changes m on m.student_id=s.id where s.course_id=p_course),'{}'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.tw_wp_purchase_save(p_course uuid, p_cart jsonb, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb; rev integer; saved timestamptz;
begin
 if auth.uid() is null or not tw_private.owns_course(p_course) or not exists(select 1 from tw_private.courses where id=p_course and module='energie') then raise exception 'TW_FORBIDDEN';end if;
 if p_cart is null or jsonb_typeof(p_cart)<>'array' or octet_length(p_cart::text)>250000 or p_revision is null or p_revision<0 then raise exception 'TW_INVALID';end if;
 if jsonb_array_length(p_cart)>500 then raise exception 'TW_INVALID';end if;
 for r in select value from jsonb_array_elements(p_cart) loop
  if jsonb_typeof(r)<>'object' then raise exception 'TW_INVALID';end if;
  if not (r ?& array['id','name','quantity','unit','status','price']) or (r - array['id','name','quantity','unit','status','price','url','source'])<>'{}'::jsonb then raise exception 'TW_INVALID';end if;
  if jsonb_typeof(r->'id')<>'string' or length(r->>'id') not between 1 and 100 or jsonb_typeof(r->'name')<>'string' or length(r->>'name')>600 or jsonb_typeof(r->'unit')<>'string' or length(r->>'unit')>50 or coalesce(r->>'status','') not in ('open','stock','buy','ordered') then raise exception 'TW_INVALID';end if;
  if jsonb_typeof(r->'quantity') not in ('number','null') or jsonb_typeof(r->'price') not in ('number','null') then raise exception 'TW_INVALID';end if;
  if jsonb_typeof(r->'quantity')='number' and (r->>'quantity')::numeric not between 0 and 100000 then raise exception 'TW_INVALID';end if;
  if jsonb_typeof(r->'price')='number' and (r->>'price')::numeric not between 0 and 100000 then raise exception 'TW_INVALID';end if;
  if r ? 'url' and (jsonb_typeof(r->'url')<>'string' or length(r->>'url')>1000 or ((r->>'url')<>'' and (r->>'url') !~ '^https?://')) then raise exception 'TW_INVALID';end if;
  if r ? 'source' and (jsonb_typeof(r->'source')<>'string' or length(r->>'source')>500) then raise exception 'TW_INVALID';end if;
 end loop;
 if (select count(distinct value->>'id') from jsonb_array_elements(p_cart))<>jsonb_array_length(p_cart) then raise exception 'TW_INVALID';end if;
 insert into tw_private.wp_purchase_plans(course_id) values(p_course) on conflict do nothing;
 update tw_private.wp_purchase_plans set cart=p_cart,revision=revision+1,saved_at=now() where course_id=p_course and revision=p_revision returning revision,saved_at into rev,saved;
 if not found then raise exception 'TW_CONFLICT';end if;
 return jsonb_build_object('revision',rev,'saved_at',saved);
end $function$;

CREATE OR REPLACE FUNCTION tw_private.wp_track_material_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_op='INSERT' then
  if coalesce(new.state->'notes'->>2,'')='' then return new; end if;
 elsif coalesce(new.state->'notes'->>2,'') is not distinct from coalesce(old.state->'notes'->>2,'') then return new;
 end if;
 insert into tw_private.wp_material_changes(student_id,changed_at) values(new.student_id,now())
 on conflict(student_id) do update set changed_at=excluded.changed_at;
 return new;
end $function$;
revoke all on function tw_private.wp_track_material_change() from public,anon,authenticated;
drop trigger if exists wp_track_material_change on tw_private.wp_projects;
create trigger wp_track_material_change after insert or update of state on tw_private.wp_projects
for each row execute function tw_private.wp_track_material_change();
revoke all on function public.tw_wp_material_overview(uuid) from public,anon,authenticated;
grant execute on function public.tw_wp_material_overview(uuid) to authenticated;
revoke all on function public.tw_wp_purchase_save(uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function public.tw_wp_purchase_save(uuid,jsonb,integer) to authenticated;
commit;
-- Course rosters and baseline values are private database data; never commit them to GitHub.
