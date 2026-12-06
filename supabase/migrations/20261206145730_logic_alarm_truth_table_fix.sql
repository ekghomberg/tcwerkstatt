do $migration$
declare
  v_rows integer;
begin
  update logic_private.training_solutions
     set answer_key = '["0","0","0","1","0","1","0","1"]'::jsonb
   where level = 2
     and activity = 'alarm'
     and solution->>'equation' = 'Y = (A + B)C';

  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'Expected one alarm answer key to correct, updated %', v_rows;
  end if;
end
$migration$;
