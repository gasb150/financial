-- Run in SQL Editor of a configured TEST project, after migrations. Rolled back.
-- auth.uid()/jwt() are exercised via the same GUC claims used by PostgREST.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','financial-a@example.test',now()),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','financial-b@example.test',now()),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','financial-c@example.test',now());
create function pg_temp.assert_true(ok boolean, message text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'ASSERT: %',message;end if;end; $$;
create function pg_temp.expect_error(statement text, pattern text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when others then
  if sqlerrm not like pattern then raise exception 'Unexpected error: %',sqlerrm;end if;
  return;
 end;
 raise exception 'Expected rejection: %',statement;
end; $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","email":"financial-a@example.test"}',true);
select set_config('test.shared', public.create_space('Test household','shared')::text,true);
select set_config('test.personal', public.create_space('Private','personal')::text,true);
select public.apply_command(current_setting('test.shared')::uuid,gen_random_uuid(),'{"action":"account","name":"Bank","opening":1000,"date":"2026-12-01"}');
select set_config('test.account',(select id::text from public.accounts where space_id=current_setting('test.shared')::uuid),true);
select public.apply_command(current_setting('test.shared')::uuid,gen_random_uuid(),'{"action":"obligation","title":"Water","kind":"expense","amount":500,"date":"2026-12-10"}');
select set_config('test.obligation',(select id::text from public.obligations where space_id=current_setting('test.shared')::uuid),true);
select pg_temp.expect_error(format('select public.set_member(%L,%L,null)',current_setting('test.shared'),'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'%al menos un administrador%');
select set_config('test.token',public.create_invitation(current_setting('test.shared')::uuid,'financial-b@example.test','editor'),true);
select set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
select pg_temp.assert_true((select count(*)=0 from public.spaces),'third party cannot see spaces');
select pg_temp.assert_true((select count(*)=0 from public.accounts),'third party cannot see accounts');
select pg_temp.expect_error(format('select public.accept_invitation(%L)',current_setting('test.token')),'%correo verificado%');
select pg_temp.expect_error(format('select public.apply_command(%L,gen_random_uuid(),%L)',current_setting('test.shared'),'{"action":"account","name":"Unauthorized","date":"2026-12-01"}'),'%Sin permiso%');
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.accept_invitation(current_setting('test.token'));
select pg_temp.assert_true((select count(*)=1 from public.spaces),'B sees only shared space');
select pg_temp.expect_error(format('select public.accept_invitation(%L)',current_setting('test.token')),'%utilizada%');
select set_config('test.operation',gen_random_uuid()::text,true);
select set_config('test.payment',jsonb_build_object('action','pay','id',current_setting('test.obligation'),'version',1,'account',current_setting('test.account'),'amount',200,'date','2026-12-10')::text,true);
select public.apply_command(current_setting('test.shared')::uuid,current_setting('test.operation')::uuid,current_setting('test.payment')::jsonb);
select public.apply_command(current_setting('test.shared')::uuid,current_setting('test.operation')::uuid,current_setting('test.payment')::jsonb);
select pg_temp.assert_true((select count(*)=1 from public.movements),'retry does not duplicate payment');
select pg_temp.expect_error(format('select public.apply_command(%L,gen_random_uuid(),%L)',current_setting('test.shared'),current_setting('test.payment')),'%CONFLICT%');
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.set_member(current_setting('test.shared')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','viewer');
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select pg_temp.expect_error(format('select public.apply_command(%L,gen_random_uuid(),%L)',current_setting('test.shared'),'{"action":"account","name":"Unauthorized","date":"2026-12-01"}'),'%Sin permiso%');
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.set_member(current_setting('test.shared')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',null);
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select pg_temp.assert_true((select count(*)=0 from public.spaces),'revocation hides spaces');
select pg_temp.assert_true((select count(*)=0 from public.movements),'revocation hides movements');
rollback;
