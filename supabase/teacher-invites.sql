create table if not exists tw_private.teacher_invite_issuers(id uuid primary key references tw_private.teachers(id) on delete cascade);
insert into tw_private.teacher_invite_issuers(id) select id from tw_private.teachers on conflict do nothing;
create table if not exists tw_private.teacher_invites(
 id uuid primary key default gen_random_uuid(), issuer uuid not null references tw_private.teachers(id) on delete cascade,
 email text not null, token_hash text not null unique, expires_at timestamptz not null default now()+interval '7 days',
 used_at timestamptz, revoked_at timestamptz, created_at timestamptz not null default now()
);
alter table tw_private.teacher_invites enable row level security;
alter table tw_private.teacher_invite_issuers enable row level security;
revoke all on tw_private.teacher_invites,tw_private.teacher_invite_issuers from public,anon,authenticated;
create or replace function public.tw_teacher_invites(p_action text,p_email text default null,p_id uuid default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid:=auth.uid(); token text; result jsonb; addr text:=lower(btrim(p_email));
begin
 if uid is null or not tw_private.is_teacher() or not exists(select 1 from tw_private.teacher_invite_issuers where id=uid) then raise exception 'TW_FORBIDDEN'; end if;
 if p_action='create' then
 if addr is null or length(addr)>254 or addr !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Gültige E-Mail-Adresse eingeben'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if (select count(*) from tw_private.teacher_invites where issuer=uid and created_at>now()-interval '1 hour')>=20 then raise exception 'Einladungslimit erreicht'; end if;
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 update tw_private.teacher_invites set revoked_at=now() where issuer=uid and email=addr and used_at is null and revoked_at is null;
 insert into tw_private.teacher_invites(issuer,email,token_hash) values(uid,addr,encode(sha256(convert_to(token,'UTF8')),'hex'));
 return jsonb_build_object('token',token,'email',addr);
 elsif p_action='revoke' then
 update tw_private.teacher_invites set revoked_at=now() where id=p_id and issuer=uid and used_at is null and revoked_at is null;
 elsif p_action<>'list' then raise exception 'TW_FORBIDDEN';end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select id,email,expires_at,used_at,revoked_at from tw_private.teacher_invites where issuer=uid order by created_at desc limit 100) x;
 return result;
end $$;
create or replace function public.tw_teacher_invite_redeem(p_token text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare uid uuid:=auth.uid(); addr text; inv tw_private.teacher_invites;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) or p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'TW_FORBIDDEN';end if;
 select lower(email) into addr from auth.users where id=uid and email_confirmed_at is not null;
 if addr is null then raise exception 'Bitte zuerst die E-Mail-Adresse bestätigen';end if;
 select * into inv from tw_private.teacher_invites where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if inv.id is null or inv.email<>addr or inv.expires_at<=now() or inv.used_at is not null or inv.revoked_at is not null or not exists(select 1 from tw_private.teacher_invite_issuers where id=inv.issuer) then raise exception 'Einladung ungültig, abgelaufen oder nicht für diese E-Mail-Adresse bestimmt';end if;
 if exists(select 1 from public.tw_students where id=uid) then raise exception 'Schülerkonten können nicht zu Lehrkraftkonten werden';end if;
 insert into tw_private.teachers(id) values(uid) on conflict do nothing;
 update tw_private.teacher_invites set used_at=now() where id=inv.id;
 return true;
end $$;
revoke execute on function public.tw_teacher_invites(text,text,uuid),public.tw_teacher_invite_redeem(text) from public,anon;
grant execute on function public.tw_teacher_invites(text,text,uuid),public.tw_teacher_invite_redeem(text) to authenticated;