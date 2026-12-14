create table if not exists tw_private.ef_identity_seeds(student_id uuid primary key references public.tw_students(id) on delete cascade,seed uuid not null);
create table if not exists tw_private.ef_recovery_tokens(student_id uuid primary key references public.tw_students(id) on delete cascade,token_hash text not null unique,expires_at timestamptz not null);
alter table tw_private.ef_identity_seeds enable row level security;
alter table tw_private.ef_recovery_tokens enable row level security;
revoke all on tw_private.ef_identity_seeds,tw_private.ef_recovery_tokens from public,anon,authenticated;
create or replace function public.tw_ef_recovery_issue(p_course uuid,p_student uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare token text; expiry timestamptz:=now()+interval '15 minutes';
begin
 if auth.uid() is null or not coalesce(tw_private.owns_course(p_course),false) or not exists(select 1 from public.tw_students s join tw_private.courses c on c.id=s.course_id where s.id=p_student and c.id=p_course and c.module='blackbox') then raise exception 'TW_FORBIDDEN';end if;
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into tw_private.ef_recovery_tokens values(p_student,encode(sha256(convert_to(token,'UTF8')),'hex'),expiry) on conflict(student_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at;
 return jsonb_build_object('token',token,'expires_at',expiry);
end $$;
create or replace function public.tw_ef_recover(p_name text,p_code text,p_token text)
returns jsonb language plpgsql security definer set search_path to '' as $$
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
 delete from public.tw_students where id=oldid;
 select * into outrow from public.tw_students where id=uid;
 return to_jsonb(outrow);
end $$;
revoke execute on function public.tw_ef_recovery_issue(uuid,uuid),public.tw_ef_recover(text,text,text) from public,anon;
grant execute on function public.tw_ef_recovery_issue(uuid,uuid),public.tw_ef_recover(text,text,text) to authenticated;
CREATE OR REPLACE FUNCTION tw_private.linefollower_application_ok(sid uuid, mission integer, app jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare v integer; a jsonb := app->'values'; expected jsonb;
begin
 v:=(strpos('0123456789abcdef',left(coalesce((select e.seed from tw_private.ef_identity_seeds e where e.student_id=sid),sid)::text,1))-1)%4+1;
 if app is null or app->'passed' is distinct from 'true'::jsonb or length(btrim(coalesce(app->>'reason',''))) < 30 or coalesce((app->>'attempts')::int,0)<1 then return false; end if;
 case mission
 when 1 then expected:=jsonb_build_object('a','sensor','b','compare','c',(array['left','right','straight','stop'])[v]);
 when 2 then expected:=jsonb_build_object('a',(array['20','15','30','50'])[v],'b','series','c','parallel');
 when 3 then expected:=jsonb_build_object('a',(array['3','4','7','9'])[v],'b',(array['300','400','350','600'])[v],'c',(array['330','470','390','680'])[v]);
 when 4 then expected:=jsonb_build_object('a',(array['54','40','28','12'])[v],'b',(array['good','good','good','bad'])[v],'c',(array['repeat','repeat','repeat','adjust'])[v]);
 when 5 then expected:=jsonb_build_object('a',(array['44','50','58','64'])[v],'b',(array['44','50','58','64'])[v],'c',(array['dark','light','dark','light'])[v]);
 when 6 then expected:=jsonb_build_object('a',(array['on','off','on','off'])[v],'b',(array['30','20','20','40'])[v],'c','diode');
 when 7 then expected:='{"a":"straight","b":"left","c":"right","d":"stop"}'::jsonb;
 when 8 then expected:=jsonb_build_object('a',(array['wire','polarity','sensor','short'])[v],'b','off','c','controlled');
 else return false;
 end case;
 return a is not distinct from expected;
 exception when others then return false;
end; $function$
;
CREATE OR REPLACE FUNCTION public.tw_linefollower_get()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  sid uuid := auth.uid();
  cid uuid;
  p tw_private.linefollower_progress;
begin
  if sid is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'TW_FORBIDDEN';
  end if;
  select s.course_id into cid
  from public.tw_students s
  join tw_private.courses c on c.id = s.course_id and c.module = 'blackbox'
  where s.id = sid;
  if cid is null then raise exception 'TW_FORBIDDEN'; end if;

  insert into tw_private.linefollower_progress(student_id)
  values (sid) on conflict (student_id) do nothing;
  select * into p from tw_private.linefollower_progress where student_id = sid;
  return jsonb_build_object(
    'seed', coalesce((select e.seed from tw_private.ef_identity_seeds e where e.student_id=sid),sid),
    'state', p.state,
    'revision', p.revision,
    'project_released', p.project_released,
    'released_at', p.released_at
  );
end
$function$
;
CREATE OR REPLACE FUNCTION public.tw_linefollower_list(p_course uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not tw_private.owns_course(p_course)
     or not exists(select 1 from tw_private.courses where id = p_course and module = 'blackbox') then
    raise exception 'TW_FORBIDDEN';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'seed', coalesce((select e.seed from tw_private.ef_identity_seeds e where e.student_id=s.id),s.id),
      'name', s.name,
      'state', coalesce(p.state,
        '{"version":1,"activeLevel":1,"completed":[],"answers":{},"attempts":{},"scores":{},"readyForReview":false,"reflection":""}'::jsonb),
      'revision', coalesce(p.revision, 0),
      'project_released', coalesce(p.project_released, false),
      'released_at', p.released_at,
      'updated_at', coalesce(p.updated_at, s.updated_at)
    ) order by s.name, s.id)
    from public.tw_students s
    left join tw_private.linefollower_progress p on p.student_id = s.id
    where s.course_id = p_course
  ), '[]'::jsonb);
end
$function$
;
CREATE OR REPLACE FUNCTION public.tw_ef_live(p_action text, p_course uuid DEFAULT NULL::uuid, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid();cid uuid;teacher boolean;g tw_private.ef_live_games;game_kind text:=coalesce(p_data->>'kind','duel');m integer:=coalesce((p_data->>'mission')::integer,1);b integer:=coalesce((p_data->>'boss')::integer,1);qs jsonb;idx integer;nowtime timestamptz:=clock_timestamp();elapsed numeric;pts integer;others integer;members integer;done boolean;ans integer;bank constant jsonb:='[{"mission":1,"prompt":"Welche Information muss der Linienfolger aufnehmen?","choices":["Den Kontrast zwischen Spur und Untergrund","Die Raumtemperatur","Die Lautstärke der Räder","Die Farbe der Batterie"],"correct":0},{"mission":1,"prompt":"Was ist eine passende Ausgangsgröße des Systems?","choices":["Die Helligkeit des Raumes","Die Bewegung der Antriebsräder","Die Spannung der Batterie","Die Breite der schwarzen Linie"],"correct":1},{"mission":1,"prompt":"Welche Blackbox-Beschreibung passt am besten?","choices":["Spurkontrast hinein, Motorbewegung heraus","Motorbewegung hinein, Spurfarbe heraus","Batterie hinein, Sensordaten heraus","Radgröße hinein, Temperatur heraus"],"correct":0},{"mission":1,"prompt":"Welche drei Teile könnten sich im Inneren befinden?","choices":["Sensor, Steuerung und Motor","Nur Räder, Farbe und Klebstoff","Tastatur, Bildschirm und Lautsprecher","Wasserpumpe, Filter und Tank"],"correct":0},{"mission":2,"prompt":"Wann kann in einem einfachen Stromkreis dauerhaft Strom fließen?","choices":["Wenn der Stromkreis geschlossen ist","Wenn eine Leitung lose danebenliegt","Wenn die Batterie entfernt wurde","Wenn ein Bauteil keinen Kontakt hat"],"correct":0},{"mission":2,"prompt":"Was beschreibt die Spannung U?","choices":["Den elektrischen Antrieb zwischen zwei Punkten","Die Anzahl der Räder","Die Länge des Kabels","Die Farbe einer LED"],"correct":0},{"mission":2,"prompt":"Wie wird die Stromstärke mit einem Multimeter gemessen?","choices":["In Reihe im Stromkreis","Parallel zum Bauteil","Ohne Verbindung zum Stromkreis","Nur am ausgeschalteten Gerät"],"correct":0},{"mission":2,"prompt":"Welche Beziehung gilt für einen ohmschen Widerstand?","choices":["U = R · I","U = R + I","I = U · R","R = U · I"],"correct":0},{"mission":3,"prompt":"Was ist bei einer LED wichtig?","choices":["Sie hat eine Polung","Sie funktioniert nur ohne Leitungen","Sie darf nie in einem Stromkreis liegen","Sie ersetzt immer die Batterie"],"correct":0},{"mission":3,"prompt":"Welche Aufgabe hat der Vorwiderstand?","choices":["Er begrenzt den Strom durch die LED","Er speichert die gesamte Energie","Er macht aus Gleichstrom Wechselstrom","Er ersetzt den Schalter"],"correct":0},{"mission":3,"prompt":"Wie werden LED und Vorwiderstand typischerweise verbunden?","choices":["In Reihe","Beide parallel zur Batterie ohne weitere Bauteile","Nur mit einem offenen Kabel","Die LED wird nicht angeschlossen"],"correct":0},{"mission":3,"prompt":"Die LED bleibt trotz richtiger Batterie dunkel. Was prüfst du zuerst?","choices":["Polung und geschlossenen Stromkreis","Die Farbe des Gehäuses","Die Länge des Tisches","Den Namen des Herstellers"],"correct":0},{"mission":4,"prompt":"Was soll der Sensor des Linienfolgers unterscheiden?","choices":["Spur und Untergrund","Links und rechts am Rad","Batterie und Schalter","Laut und leise"],"correct":0},{"mission":4,"prompt":"Warum misst man Schwarz und Weiß unter möglichst gleichen Bedingungen?","choices":["Damit der Unterschied auf den Untergrund zurückgeführt werden kann","Damit die Batterie voller wird","Damit der Motor schneller dreht","Damit das Kabel kürzer wirkt"],"correct":0},{"mission":4,"prompt":"Was macht ein Sensor grundsätzlich?","choices":["Er wandelt eine physikalische Größe in ein elektrisches Signal um","Er erzeugt die gesamte Energie des Roboters","Er ersetzt alle Leitungen","Er dreht die Räder direkt von Hand"],"correct":0},{"mission":4,"prompt":"Die Messwerte für Linie und Untergrund sind fast gleich. Was ist ein sinnvoller nächster Schritt?","choices":["Sensorabstand und Beleuchtung kontrollieren und erneut messen","Sofort alle Bauteile austauschen","Den Motor dauerhaft einschalten","Die Messwerte verwerfen und raten"],"correct":0},{"mission":5,"prompt":"Was ist ein Potentiometer?","choices":["Ein einstellbarer Widerstand","Eine Batterie mit drei Polen","Eine besondere LED","Ein Messgerät für Temperatur"],"correct":0},{"mission":5,"prompt":"Wozu kann das Potentiometer im Linienfolger dienen?","choices":["Den Schaltpunkt oder die Empfindlichkeit einstellen","Die Spur auf den Boden malen","Die Batterie aufladen","Die Räder mechanisch verlängern"],"correct":0},{"mission":5,"prompt":"Was kann passieren, wenn die Schwelle ungünstig eingestellt ist?","choices":["Der Roboter reagiert zu früh, zu spät oder gar nicht","Der Sensor wird automatisch zu einem Motor","Die Spur verschwindet","Der Stromkreis braucht keine Energiequelle mehr"],"correct":0},{"mission":5,"prompt":"Wie findest du eine passende Einstellung am zuverlässigsten?","choices":["Messwerte vergleichen und das Potentiometer schrittweise einstellen","Den Regler blind ganz herumdrehen","Gleichzeitig alle Kabel ändern","Die Batterie während des Drehens kurzschließen"],"correct":0},{"mission":6,"prompt":"Welche Rolle kann ein Transistor im Linienfolger übernehmen?","choices":["Als elektronischer Schalter ein Signal weitergeben","Als Energiequelle die Batterie ersetzen","Als mechanisches Rad dienen","Als Sensor die Linie direkt berühren"],"correct":0},{"mission":6,"prompt":"Was bewirkt ein Steuersignal am Transistor?","choices":["Es steuert den Strom durch den Lastpfad","Es erzeugt ohne Batterie Energie","Es verändert die Farbe der Linie","Es macht einen offenen Draht leitend"],"correct":0},{"mission":6,"prompt":"Warum ist der Transistor für einen Motor nützlich?","choices":["Ein Sensorsignal kann eine stärkere Last schalten","Der Motor braucht dann keine Energie","Der Transistor macht den Motor zu einem Sensor","Die Batterie wird dadurch überflüssig"],"correct":0},{"mission":6,"prompt":"Was ist vor dem Anschluss eines Transistors zu prüfen?","choices":["Anschlüsse und Polung laut Schaltplan","Nur die Gehäusefarbe","Ob die Räder sauber sind","Ob die Linie gerade ist"],"correct":0},{"mission":7,"prompt":"Welche Reihenfolge beschreibt die Informationsverarbeitung passend?","choices":["Sensor → Steuerung → Motorreaktion","Motor → Batterie → Sensor","Widerstand → Spur → Batterie","Rad → LED → Untergrund"],"correct":0},{"mission":7,"prompt":"Warum muss der Linienfolger nach einer Bewegung erneut messen?","choices":["Damit er Abweichungen erkennt und korrigieren kann","Damit die Batterie ihre Farbe wechselt","Damit die LED den Weg beleuchtet","Damit das Potentiometer von allein dreht"],"correct":0},{"mission":7,"prompt":"Der Roboter fährt immer geradeaus, obwohl er die Linie verlässt. Was untersuchst du zuerst?","choices":["Ob sich das Sensorsignal bei Schwarz und Weiß unterscheidet","Ob die Räder eine andere Farbe haben","Ob der Kurscode stimmt","Ob die Spur länger ist"],"correct":0},{"mission":7,"prompt":"Welcher Test hilft beim Fehlersuchen am meisten?","choices":["Eine Änderung vornehmen und danach erneut messen","Alle Bauteile gleichzeitig umstecken","Ohne Schaltplan raten","Den Roboter unbeaufsichtigt laufen lassen"],"correct":0},{"mission":8,"prompt":"Was machst du, bevor du Leitungen umsteckst?","choices":["Stromversorgung ausschalten oder Batterie entfernen","Den Motor festhalten und weiterarbeiten","Das Potentiometer ganz aufdrehen","Die LED überbrücken"],"correct":0},{"mission":8,"prompt":"Woran orientierst du dich beim Einsetzen von LED und Transistor?","choices":["An Polung und Anschlüssen im Schaltplan","An der zufälligen Lage auf dem Tisch","Nur an der Kabellänge","An der Farbe des Fahrzeugs"],"correct":0},{"mission":8,"prompt":"Wie testest du eine neue Schaltung sinnvoll?","choices":["Schrittweise prüfen und nur eine Sache zugleich ändern","Alle Bauteile gleichzeitig verändern","Direkt mit der höchsten Spannung starten","Ohne Kontrolle dauerhaft einschalten"],"correct":0},{"mission":8,"prompt":"Welche Aussage zur Energieversorgung stimmt?","choices":["Die Batterie liefert Energie; Sensor und Steuerung verarbeiten Information","Der Sensor erzeugt die gesamte Energie","Der Transistor ersetzt die Batterie","Die LED speichert den Fahrweg"],"correct":0},{"mission":1,"prompt":"Ein Sensorwert ändert sich, aber der Motor nicht. Was ist der sinnvollste nächste Schritt?","choices":["Signalverarbeitung prüfen","Motorfarbe ändern","Räder vergrößern"],"correct":0},{"mission":1,"prompt":"Welche Größe ist Energieeingabe des Linienfolgers?","choices":["Batterieenergie","Spurkontrast","Fahrtrichtung"],"correct":0},{"mission":2,"prompt":"6 V an 300 Ω: Welcher Strom fließt?","choices":["20 mA","2 mA","1800 mA"],"correct":0},{"mission":2,"prompt":"Wie misst du die Spannung am Widerstand?","choices":["Parallel","In Reihe","Ohne Verbindung"],"correct":0},{"mission":3,"prompt":"5 V Versorgung, 2 V LED, 10 mA maximal: Mindestwiderstand?","choices":["300 Ω","30 Ω","500 Ω"],"correct":0},{"mission":3,"prompt":"LED bleibt dunkel trotz intakter Versorgung. Was zuerst prüfen?","choices":["Polung und Kontakte","Widerstand überbrücken","Versorgung erhöhen"],"correct":0},{"mission":4,"prompt":"Warum sind schwarze und weiße Flächen optisch unterscheidbar?","choices":["Unterschiedliche Reflexion","Unterschiedliche Batteriespannung","Unterschiedliche Motordrehzahl"],"correct":0},{"mission":4,"prompt":"Fremdlicht verfälscht den Messwert. Was hilft?","choices":["Gleichmäßige Beleuchtung bzw. Abschirmung","Motor tauschen","Schwelle zufällig setzen"],"correct":0},{"mission":5,"prompt":"Dunkelwerte bis 30 %, Hellwerte ab 70 %: sinnvolle mittige Schwelle?","choices":["50 %","30 %","90 %"],"correct":0},{"mission":5,"prompt":"Warum Schwelle nicht direkt auf einen Messbereich legen?","choices":["Reserve bei Messschwankungen","Batterie wird stärker","Widerstand verschwindet"],"correct":0},{"mission":6,"prompt":"Motor benötigt 60 mA, Steuerausgang darf 2 mA liefern. Verhältnis?","choices":["30","58","120"],"correct":0},{"mission":6,"prompt":"Wozu dient die Freilaufdiode am Motor?","choices":["Abschaltspannung begrenzen","Motorstrom erzeugen","Sensor beleuchten"],"correct":0},{"mission":7,"prompt":"Nach einer Lenkkorrektur: Was folgt?","choices":["Sensoren erneut auslesen","Messung endgültig beenden","Batterie austauschen"],"correct":0},{"mission":7,"prompt":"Roboter lenkt von der Spur weg. Was kontrollieren?","choices":["Sensor- und Motorzuordnung","Farbe der Batterie","Breite des Gehäuses allein"],"correct":0},{"mission":8,"prompt":"Ein Bauteil wird heiß. Was tust du zuerst?","choices":["Versorgung trennen","Weiter testen","Bei eingeschalteter Versorgung umstecken"],"correct":0},{"mission":8,"prompt":"Warum bei Fehlersuche nur eine Änderung auf einmal?","choices":["Ursache und Wirkung zuordnen","Mehr Energie erzeugen","Alle Fehler verstecken"],"correct":0}]'::jsonb;
begin
 if uid is null then raise exception 'TW_FORBIDDEN';end if;
 teacher:=p_course is not null and coalesce(tw_private.owns_course(p_course),false);
 if teacher then cid:=p_course;else select course_id into cid from public.tw_students where id=uid;end if;
 if cid is null or not exists(select 1 from tw_private.courses where id=cid and module='blackbox') then raise exception 'TW_FORBIDDEN';end if;
 if not exists(select 1 from tw_private.ef_arena_settings where course_id=cid and enabled) then raise exception 'Arena nicht freigegeben';end if;
 if game_kind not in ('duel','boss') or m not between 1 and 8 or b not between 1 and 4 then raise exception 'Ungültige Spielauswahl';end if;
 perform pg_advisory_xact_lock(hashtextextended('ef-live:'||cid::text,0));
 nowtime:=clock_timestamp();
 if p_action='startBoss' then
 if not teacher then raise exception 'TW_FORBIDDEN';end if;
 update tw_private.ef_live_games set cancelled=true where course_id=cid and kind='boss' and not cancelled and starts_at>nowtime-interval '4 minutes';
 select jsonb_agg(q order by random()) into qs from (select q from jsonb_array_elements(bank) q where case b when 1 then (q->>'mission')::int in (2,8) when 2 then (q->>'mission')::int in (3,6) when 3 then (q->>'mission')::int in (4,5) else true end order by random() limit 6) x;
 select jsonb_agg(jsonb_build_object('prompt',q->>'prompt','choices',z.choices,'correct',z.correct,'mission',q->'mission') order by ord) into qs
 from jsonb_array_elements(qs) with ordinality t(q,ord)
 cross join lateral (select jsonb_agg(x.val order by x.pos) as choices,max(x.pos-1) filter(where x.original=(q->>'correct')::integer) as correct from (select val,original-1 as original,row_number() over(order by random()) as pos from jsonb_array_elements(q->'choices') with ordinality c(val,original)) x) z;
 insert into tw_private.ef_live_games(course_id,kind,mission,boss,questions,starts_at) values(cid,'boss',m,b,qs,nowtime+interval '25 seconds') returning * into g;
 elsif p_action='join' then
 if teacher then raise exception 'TW_FORBIDDEN';end if;
 if game_kind='boss' then
 select * into g from tw_private.ef_live_games where course_id=cid and kind='boss' and not cancelled and starts_at>nowtime-interval '3 minutes' order by created_at desc limit 1;
 if g.id is null then return '{}'::jsonb;end if;
 insert into tw_private.ef_live_members values(g.id,uid) on conflict do nothing;
 else
 select x.* into g from tw_private.ef_live_games x join tw_private.ef_live_members y on y.game_id=x.id where x.course_id=cid and x.kind='duel' and y.student_id=uid and not x.cancelled and x.created_at>nowtime-interval '10 minutes' and (x.starts_at is null or x.starts_at>nowtime-interval '3 minutes') order by x.created_at desc limit 1;
 if g.id is null then
 select * into g from tw_private.ef_live_games where course_id=cid and kind='duel' and mission=m and not cancelled and starts_at is null and created_at>nowtime-interval '5 minutes' order by created_at limit 1;
 if g.id is null then select jsonb_agg(q order by random()) into qs from jsonb_array_elements(bank) q where (q->>'mission')::int=m;
 select jsonb_agg(jsonb_build_object('prompt',q->>'prompt','choices',z.choices,'correct',z.correct,'mission',q->'mission') order by ord) into qs
 from jsonb_array_elements(qs) with ordinality t(q,ord)
 cross join lateral (select jsonb_agg(x.val order by x.pos) as choices,max(x.pos-1) filter(where x.original=(q->>'correct')::integer) as correct from (select val,original-1 as original,row_number() over(order by random()) as pos from jsonb_array_elements(q->'choices') with ordinality c(val,original)) x) z;
 insert into tw_private.ef_live_games(course_id,kind,mission,questions) values(cid,'duel',m,qs) returning * into g;
 else update tw_private.ef_live_games set starts_at=nowtime+interval '8 seconds' where id=g.id returning * into g;end if;
 insert into tw_private.ef_live_members values(g.id,uid) on conflict do nothing;
 end if;end if;
 else
 select * into g from tw_private.ef_live_games where id=(p_data->>'id')::uuid and course_id=cid and (teacher or exists(select 1 from tw_private.ef_live_members where game_id=ef_live_games.id and student_id=uid));
 if g.id is null then raise exception 'TW_FORBIDDEN';end if;
 if p_action='cancel' then
 if not teacher and (g.kind<>'duel' or g.starts_at is not null) then raise exception 'TW_FORBIDDEN';end if;
 update tw_private.ef_live_games set cancelled=true where id=g.id returning * into g;
 elsif p_action not in ('status','answer') then raise exception 'TW_FORBIDDEN';end if;
 end if;
 if g.id is null then return '{}'::jsonb;end if;
 elapsed:=extract(epoch from nowtime-g.starts_at);idx:=case when elapsed is null or elapsed<0 then -1 else least(6,floor(elapsed/30)::int) end;done:=idx>=6 or g.cancelled;
 if p_action='answer' then
 if teacher or done or idx<0 or idx<>(p_data->>'round')::integer or not exists(select 1 from tw_private.ef_live_members where game_id=g.id and student_id=uid) then raise exception 'Runde nicht mehr aktiv';end if;
 ans:=(p_data->>'answer')::integer;
 if ans is null or ans<0 or ans>=jsonb_array_length(g.questions->idx->'choices') then raise exception 'Ungültige Antwort';end if;
 insert into tw_private.ef_live_answers values(g.id,uid,idx,ans=(g.questions->idx->>'correct')::integer) on conflict do nothing;
 end if;
 if done and not g.cancelled then
 insert into tw_private.ef_arena_rounds(id,student_id,mode,mission,score,avatar)
 select md5('eflive:'||g.id::text||':'||coalesce((select e.seed from tw_private.ef_identity_seeds e where e.student_id=lm.student_id),lm.student_id)::text)::uuid,lm.student_id,case when g.kind='boss' then 'boss' else 'quiz' end,g.mission,count(la.round) filter(where la.correct)::integer,0
 from tw_private.ef_live_members lm left join tw_private.ef_live_answers la on la.game_id=lm.game_id and la.student_id=lm.student_id where lm.game_id=g.id group by lm.student_id on conflict(id) do nothing;
 end if;
 select count(*) into members from tw_private.ef_live_members where game_id=g.id;
 select count(*) into pts from tw_private.ef_live_answers where game_id=g.id and student_id=uid and correct and (done or round<idx);
 select count(*) into others from tw_private.ef_live_answers where game_id=g.id and student_id<>uid and correct and (done or round<idx);
 return jsonb_build_object('id',g.id,'kind',g.kind,'mission',g.mission,'boss',g.boss,'members',members,'round',idx,'done',done,'cancelled',g.cancelled,'seconds',case when g.starts_at is null then null when elapsed<0 then ceil(-elapsed) when done then 0 else ceil(30-mod(elapsed,30)) end,'score',pts,'others',others,'answered',exists(select 1 from tw_private.ef_live_answers where game_id=g.id and student_id=uid and round=idx),'question',case when not done and idx>=0 and not teacher then (g.questions->idx)-'correct' else null end);
end $function$
;
CREATE OR REPLACE FUNCTION public.tw_join(p_name text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cid uuid; rowdata public.tw_students; tries integer;
begin
 if auth.uid() is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'TW_FORBIDDEN'; end if;
 select * into rowdata from public.tw_students where id=auth.uid();
 if found then return to_jsonb(rowdata); end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 40 or p_code is null or length(p_code)>100 then return null; end if;
 insert into tw_private.attempts as a(id,window_start,n) values(auth.uid(),now(),1) on conflict(id) do update set n=case when a.window_start<now()-interval '10 minutes' then 1 else a.n+1 end,window_start=case when a.window_start<now()-interval '10 minutes' then now() else a.window_start end returning n into tries;
 if tries>8 then return null; end if;
 select id into cid from tw_private.courses where code=lower(btrim(p_code)) and is_open for share;
 if cid is null then return null; end if;
 if exists(select 1 from tw_private.courses where id=cid and module='blackbox') then
  perform pg_advisory_xact_lock(hashtextextended('ef-identity:'||cid::text,0));
  if exists(select 1 from public.tw_students where course_id=cid and lower(btrim(name))=lower(btrim(p_name))) then
   raise exception 'Dieser Name ist im EF-Kurs schon vorhanden. Lass dir von deiner Lehrkraft einen persönlichen Wiederherstellungscode geben. Bei Namensgleichheit ergänze deinen Nachnamensinitial.';
  end if;
 end if;
 insert into public.tw_students(id,course_id,name,state) values(auth.uid(),cid,btrim(p_name),tw_private.blank()) on conflict(id) do nothing;
 select * into rowdata from public.tw_students where id=auth.uid(); return to_jsonb(rowdata);
end$function$
;
CREATE OR REPLACE FUNCTION public.tw_join_v53(p_name text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cid uuid; rowdata public.tw_students; tries integer;
begin
 if auth.uid() is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'TW_FORBIDDEN'; end if;
 select * into rowdata from public.tw_students where id=auth.uid();
 if found then return to_jsonb(rowdata); end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 40 or p_code is null or length(p_code)>100 then return null; end if;
 insert into tw_private.attempts as a(id,window_start,n) values(auth.uid(),now(),1) on conflict(id) do update set n=case when a.window_start<now()-interval '10 minutes' then 1 else a.n+1 end,window_start=case when a.window_start<now()-interval '10 minutes' then now() else a.window_start end returning n into tries;
 if tries>8 then return null; end if;
 select id into cid from tw_private.courses where code=lower(btrim(p_code)) and is_open for share;
 if cid is null then return null; end if;
 if exists(select 1 from tw_private.courses where id=cid and module='blackbox') then
  perform pg_advisory_xact_lock(hashtextextended('ef-identity:'||cid::text,0));
  if exists(select 1 from public.tw_students where course_id=cid and lower(btrim(name))=lower(btrim(p_name))) then
   raise exception 'Dieser Name ist im EF-Kurs schon vorhanden. Lass dir von deiner Lehrkraft einen persönlichen Wiederherstellungscode geben. Bei Namensgleichheit ergänze deinen Nachnamensinitial.';
  end if;
 end if;
 insert into public.tw_students(id,course_id,name,state,lab_variant) values(auth.uid(),cid,btrim(p_name),tw_private.blank(),1) on conflict(id) do nothing;
 select * into rowdata from public.tw_students where id=auth.uid(); return to_jsonb(rowdata);
end$function$
;