-- Apply migrations in order in a fresh Supabase project. Never expose service_role.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create table public.spaces (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 100),
 kind text not null check(kind in ('personal','shared')), currency text not null default 'COP' check(currency='COP'),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create table public.memberships (
 space_id uuid not null references public.spaces(id) on delete cascade,
 user_id uuid not null references auth.users(id), role text not null check(role in ('admin','editor','viewer')),
 display_name text not null default '', primary key(space_id,user_id)
);
create function private.has_role(sid uuid, allowed text[] default array['admin','editor','viewer']) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.memberships where space_id=sid and user_id=auth.uid() and role=any(allowed));
$$;
revoke all on function private.has_role(uuid,text[]) from public;
grant execute on function private.has_role(uuid,text[]) to authenticated;
alter table public.spaces enable row level security;
alter table public.memberships enable row level security;
create policy spaces_read on public.spaces for select to authenticated using(private.has_role(id));
create policy memberships_read on public.memberships for select to authenticated using(private.has_role(space_id));
revoke all on public.spaces, public.memberships from anon, authenticated;
grant select on public.spaces, public.memberships to authenticated;
create function public.create_space(space_name text, space_kind text) returns uuid
language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 if auth.uid() is null then raise exception 'Inicia sesión'; end if;
 insert into public.spaces(name,kind,created_by) values(trim(space_name),space_kind,auth.uid()) returning id into sid;
 insert into public.memberships(space_id,user_id,role,display_name) values(sid,auth.uid(),'admin',coalesce(auth.jwt()->>'email','Usuario'));
 return sid;
end; $$;
revoke all on function public.create_space(text,text) from public;
grant execute on function public.create_space(text,text) to authenticated;
commit;
