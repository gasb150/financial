begin;
create table public.invitations (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.spaces(id),
 email text not null check(length(email)<=254), role text not null check(role in ('admin','editor','viewer')),
 token_hash text not null unique, expires_at timestamptz not null default now()+interval '7 days',
 created_by uuid not null references auth.users(id), accepted_at timestamptz, revoked_at timestamptz
);
alter table public.invitations enable row level security;
revoke all on public.invitations from anon,authenticated;
-- Tokens and hashes are never exposed through table reads.
create table public.activity (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.spaces(id),
 action text not null, created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
alter table public.activity enable row level security;
create policy activity_read on public.activity for select to authenticated using(private.has_role(space_id));
revoke all on public.activity from anon,authenticated;
grant select on public.activity to authenticated;
create index activity_space on public.activity(space_id,created_at);
create function private.log_operation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.activity(space_id,action,created_by) values(new.space_id,new.result->>'action',new.created_by);
 return new;
end; $$;
revoke all on function private.log_operation() from public;
create trigger command_activity after insert on public.operations for each row execute function private.log_operation();
create function public.create_invitation(sid uuid, recipient text, invited_role text) returns text
language plpgsql security definer set search_path='' as $$
declare token text:=gen_random_uuid()::text||gen_random_uuid()::text;
begin
 perform 1 from public.spaces where id=sid for update;
 if not private.has_role(sid,array['admin']) then raise exception 'Solo administradores pueden invitar'; end if;
 if not exists(select 1 from public.spaces where id=sid and kind='shared') then raise exception 'Crea un espacio compartido para invitar'; end if;
 if trim(recipient) !~ '^[^ @]+@[^ @]+\.[^ @]+$' then raise exception 'Correo inválido'; end if;
 insert into public.invitations(space_id,email,role,token_hash,created_by)
 values(sid,lower(trim(recipient)),invited_role,encode(sha256(convert_to(token,'UTF8')),'hex'),auth.uid());
 insert into public.activity(space_id,action,created_by)values(sid,'invitation_created',auth.uid());
 return token;
end; $$;
create function public.accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path='' as $$
declare invite public.invitations; sid uuid;
begin
 -- Always lock the space before the invitation, consistent with membership edits.
 select space_id into sid from public.invitations where token_hash=encode(sha256(convert_to(invite_token,'UTF8')),'hex');
 perform 1 from public.spaces where id=sid for update;
 select * into invite from public.invitations where token_hash=encode(sha256(convert_to(invite_token,'UTF8')),'hex') for update;
 if not found or invite.accepted_at is not null or invite.revoked_at is not null or invite.expires_at<=now() then raise exception 'Invitación inválida, vencida o utilizada'; end if;
 if not exists(select 1 from auth.users where id=auth.uid() and lower(email)=invite.email and email_confirmed_at is not null) then raise exception 'Inicia sesión con el correo verificado al que se envió la invitación'; end if;
 if exists(select 1 from public.memberships where space_id=sid and user_id=auth.uid())then raise exception 'Ya eres miembro de este espacio';end if;
 insert into public.memberships(space_id,user_id,role,display_name) values(invite.space_id,auth.uid(),invite.role,invite.email);
 update public.invitations set accepted_at=now() where id=invite.id;
 insert into public.activity(space_id,action,created_by)values(sid,'invitation_accepted',auth.uid());
 return invite.space_id;
end; $$;
create function public.list_invitations(sid uuid) returns table(id uuid,email text,role text,expires_at timestamptz,accepted_at timestamptz,revoked_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if not private.has_role(sid,array['admin'])then raise exception 'Sin permiso';end if;
 return query select i.id,i.email,i.role,i.expires_at,i.accepted_at,i.revoked_at from public.invitations i where i.space_id=sid order by i.expires_at desc;
end; $$;
create function public.revoke_invitation(sid uuid, invitation_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.spaces where id=sid for update;
 if not private.has_role(sid,array['admin'])then raise exception 'Sin permiso';end if;
 update public.invitations set revoked_at=now() where id=invitation_id and space_id=sid and accepted_at is null;
end; $$;
create function public.set_member(sid uuid, member_id uuid, member_role text) returns void
language plpgsql security definer set search_path='' as $$
declare existing_role text;
begin
 perform 1 from public.spaces where id=sid for update;
 if not private.has_role(sid,array['admin']) then raise exception 'Solo administradores pueden gestionar miembros'; end if;
 select role into existing_role from public.memberships where space_id=sid and user_id=member_id;
 if existing_role is null then raise exception 'Miembro no encontrado'; end if;
 if existing_role='admin' and member_role is distinct from 'admin' and (select count(*) from public.memberships where space_id=sid and role='admin')<=1 then raise exception 'El espacio necesita al menos un administrador';end if;
 if member_role is null then delete from public.memberships where space_id=sid and user_id=member_id;
 else update public.memberships set role=member_role where space_id=sid and user_id=member_id;end if;
 insert into public.activity(space_id,action,created_by)values(sid,'membership_changed',auth.uid());
end; $$;
revoke all on function public.create_invitation(uuid,text,text),public.accept_invitation(text),public.list_invitations(uuid),public.revoke_invitation(uuid,uuid),public.set_member(uuid,uuid,text) from public;
grant execute on function public.create_invitation(uuid,text,text),public.accept_invitation(text),public.list_invitations(uuid),public.revoke_invitation(uuid,uuid),public.set_member(uuid,uuid,text) to authenticated;
-- Realtime is an invalidation signal, never the only recovery mechanism.
do $$ declare t text; begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
 foreach t in array array['accounts','obligations','movements','activity','memberships'] loop
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
 execute format('alter publication supabase_realtime add table public.%I',t);
 end if;
 end loop;
 end if;
end $$;
commit;
