create or replace function public.logic_training_preview(p_course uuid, p_inputs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_student uuid;
  v_minterms jsonb;
  v_index integer;
  v_value text;
  v_expected integer;
  v_i integer;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false then
    raise exception 'STUDENT_SESSION_REQUIRED';
  end if;

  select s.id into v_student
  from logic_private.students as s
  where s.uid = auth.uid() and s.course = p_course;
  if not found or not (3 = any(logic_private.student_unlocked_levels(v_student, p_course))) then
    raise exception 'LEVEL_LOCKED';
  end if;

  if p_inputs is null or pg_catalog.jsonb_typeof(p_inputs) is distinct from 'array' then
    raise exception 'INPUT_REQUIRED';
  end if;
  if pg_catalog.jsonb_array_length(p_inputs) <> 4 then
    raise exception 'INPUT_REQUIRED';
  end if;

  for v_i in 0..3 loop
    v_value := p_inputs->>v_i;
    if v_value is null or v_value not in ('0','1') then
      raise exception 'INPUT_REQUIRED';
    end if;
  end loop;

  v_index := (p_inputs->>0)::integer * 8
           + (p_inputs->>1)::integer * 4
           + (p_inputs->>2)::integer * 2
           + (p_inputs->>3)::integer;

  select s.solution->'minterms' into v_minterms
  from logic_private.training_solutions as s
  where s.level = 3 and s.activity = 'teacher-key';
  if not found or pg_catalog.jsonb_typeof(v_minterms) is distinct from 'array' then
    raise exception 'NOT_FOUND';
  end if;

  select case when exists (
    select 1
    from pg_catalog.jsonb_array_elements_text(v_minterms) as item(value)
    where item.value = v_index::text
  ) then 1 else 0 end
  into v_expected;

  return pg_catalog.jsonb_build_object('ok', true, 'y', v_expected);
end
$function$;

revoke all on function public.logic_training_preview(uuid, jsonb) from public, anon;
grant execute on function public.logic_training_preview(uuid, jsonb) to authenticated, service_role;
