begin;
create table public.accounts (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.spaces(id),
 name text not null check(length(trim(name)) between 1 and 100), opening bigint not null default 0 check(abs(opening)<=9000000000000),
 opening_date date not null default current_date, created_at timestamptz not null default now(), unique(space_id,id)
);
create table public.obligations (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.spaces(id),
 title text not null check(length(trim(title)) between 1 and 150), kind text not null check(kind in ('expense','income')),
 amount bigint not null check(amount>0 and amount<=9000000000000), paid bigint not null default 0 check(paid>=0 and paid<=amount),
 due_date date not null, category text not null default 'General', legacy_paid boolean not null default false,
 origin_key text, version integer not null default 1, created_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now(), unique(space_id,id), unique(space_id,origin_key)
);
create table public.movements (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.spaces(id),
 kind text not null check(kind in ('expense','income','transfer')), account_id uuid not null, to_account_id uuid,
 obligation_id uuid, amount bigint not null check(amount>0 and amount<=9000000000000),
 title text not null check(length(trim(title)) between 1 and 150), category text not null default 'General',
 movement_date date not null, created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 foreign key(space_id,account_id) references public.accounts(space_id,id),
 foreign key(space_id,to_account_id) references public.accounts(space_id,id),
 foreign key(space_id,obligation_id) references public.obligations(space_id,id),
 check((kind='transfer' and to_account_id is not null and to_account_id<>account_id and obligation_id is null) or (kind<>'transfer' and to_account_id is null))
);
create table public.operations (
 space_id uuid not null references public.spaces(id), operation_id uuid not null, created_by uuid not null references auth.users(id),
 result jsonb not null default '{}', created_at timestamptz not null default now(), primary key(space_id,operation_id)
);
create index movements_period on public.movements(space_id,movement_date);
create index obligations_period on public.obligations(space_id,due_date);
create index accounts_space on public.accounts(space_id);
do $$ declare t text; begin
 foreach t in array array['accounts','obligations','movements','operations'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy scoped_read on public.%I for select to authenticated using(private.has_role(space_id))',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
create function public.apply_command(sid uuid, operation_id uuid, command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; a text:=command->>'action'; row_id uuid; ob public.obligations; item jsonb; amount_value bigint;
begin
 -- Serialize mutations of a household; also coordinates membership revocation.
 perform 1 from public.spaces where id=sid for update;
 if not private.has_role(sid,array['admin','editor']) then raise exception 'Sin permiso de edición'; end if;
 select o.result into result from public.operations o where o.space_id=sid and o.operation_id=apply_command.operation_id;
 if found then return result; end if;
 if a='account' then
  insert into public.accounts(space_id,name,opening,opening_date) values(sid,trim(command->>'name'),coalesce((command->>'opening')::bigint,0),(command->>'date')::date) returning id into row_id;
 elsif a='obligation' then
  insert into public.obligations(space_id,title,kind,amount,due_date,category,created_by)
  values(sid,trim(command->>'title'),command->>'kind',(command->>'amount')::bigint,(command->>'date')::date,coalesce(command->>'category','General'),auth.uid()) returning id into row_id;
 elsif a='record' then
  insert into public.movements(space_id,kind,account_id,to_account_id,amount,title,category,movement_date,created_by)
  values(sid,command->>'kind',(command->>'account')::uuid,nullif(command->>'destination','')::uuid,(command->>'amount')::bigint,
  trim(command->>'title'),coalesce(command->>'category','General'),(command->>'date')::date,auth.uid()) returning id into row_id;
 elsif a='pay' then
  select * into ob from public.obligations where id=(command->>'id')::uuid and space_id=sid for update;
  if not found then raise exception 'Obligación no disponible'; end if;
  if ob.version is distinct from (command->>'version')::integer then raise exception 'CONFLICT: otra persona modificó esta obligación. Actualiza y vuelve a intentarlo.'; end if;
  amount_value:=(command->>'amount')::bigint;
  if ob.legacy_paid or amount_value<=0 or amount_value>ob.amount-ob.paid then raise exception 'El pago supera el pendiente o ya está cerrado'; end if;
  insert into public.movements(space_id,kind,account_id,obligation_id,amount,title,category,movement_date,created_by)
  values(sid,ob.kind,(command->>'account')::uuid,ob.id,amount_value,ob.title,ob.category,(command->>'date')::date,auth.uid()) returning id into row_id;
  update public.obligations set paid=paid+amount_value, version=version+1, updated_at=now() where id=ob.id;
 elsif a='edit_obligation' then
  update public.obligations set title=trim(command->>'title'), amount=(command->>'amount')::bigint,
   due_date=(command->>'date')::date,version=version+1,updated_at=now()
  where id=(command->>'id')::uuid and space_id=sid and version=(command->>'version')::integer returning id into row_id;
  if row_id is null then raise exception 'CONFLICT: otra persona modificó esta obligación. Actualiza y compara antes de guardar.'; end if;
 elsif a='import' then
  if jsonb_array_length(command->'items')>2000 then raise exception 'Importa hasta 2000 registros por lote'; end if;
  for item in select * from jsonb_array_elements(command->'items') loop
   insert into public.obligations(space_id,title,kind,amount,due_date,category,legacy_paid,origin_key,created_by)
   values(sid,item->>'title',item->>'kind',(item->>'amount')::bigint,(item->>'date')::date,'Legado',coalesce((item->>'legacy_paid')::boolean,false),item->>'origin_key',auth.uid())
   on conflict(space_id,origin_key) do nothing;
  end loop;
 else raise exception 'Acción desconocida';
 end if;
 result:=jsonb_build_object('id',row_id,'action',a);
 insert into public.operations(space_id,operation_id,created_by,result) values(sid,operation_id,auth.uid(),result);
 return result;
end; $$;
revoke all on function public.apply_command(uuid,uuid,jsonb) from public;
grant execute on function public.apply_command(uuid,uuid,jsonb) to authenticated;
commit;
