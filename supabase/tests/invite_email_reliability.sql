\set ON_ERROR_STOP on

begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(1);

create or replace function pg_temp.assert_true(condition boolean, message text)
returns void
language plpgsql
as $$
begin
  if condition is not true then
    raise exception 'invite reliability assertion failed: %', message;
  end if;
end;
$$;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', '61111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'founder@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '62222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'invitee@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '63333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'advisor@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '64444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'other@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now());

select set_config(
  'request.jwt.claims',
  '{"sub":"61111111-1111-4111-8111-111111111111","email":"founder@example.com","role":"authenticated"}',
  true
);
set local role authenticated;

select pg_temp.assert_true(
  (
    select invitation_id is not null and reused is false
    from public.create_founder_invitation_reliable(
      'Invitee@Example.COM', 'Invitee', 'Founder', 'founder@example.com',
      'pre_founder', repeat('a', 64), now() + interval '14 days'
    )
  ),
  'atomic founder invitation creation failed'
);

do $$
begin
  begin
    perform public.create_founder_invitation_reliable(
      'invitee@example.com', 'Invitee', 'Founder', 'founder@example.com',
      'pre_founder', repeat('b', 64), now() + interval '14 days'
    );
    raise exception 'duplicate founder invitation unexpectedly succeeded';
  exception when unique_violation then
    if sqlerrm <> 'duplicate_open_invitation' then raise; end if;
  end;

  begin
    perform public.create_founder_invitation_reliable(
      'founder@example.com', 'Self', 'Founder', 'founder@example.com',
      'existing_team', repeat('c', 64), now() + interval '14 days'
    );
    raise exception 'self invitation unexpectedly succeeded';
  exception when insufficient_privilege then
    if sqlerrm <> 'self_invitation_not_allowed' then raise; end if;
  end;
end;
$$;
reset role;

select pg_temp.assert_true(
  (
    select count(*) = 1
    from public.invitations
    where inviter_user_id = '61111111-1111-4111-8111-111111111111'
      and invitee_email = 'invitee@example.com'
      and status in ('sent', 'opened')
  ),
  'duplicate request produced more than one open founder invitation'
);

-- Seit 20270711120000 traegt eine Einladung kein Bogen-Modul mehr (invitation_modules ist weg), und die
-- Advisor-Einladungen der frueheren Paar-Begleitung gibt es nicht mehr.
select pg_temp.assert_true(
  to_regclass('public.invitation_modules') is null
  and to_regclass('public.relationship_advisors') is null
  and to_regclass('public.advisor_team_invites') is null,
  'the legacy invitation side tables are gone'
);

select extensions.pass('invite and email reliability database contracts hold');
select * from extensions.finish();

rollback;
