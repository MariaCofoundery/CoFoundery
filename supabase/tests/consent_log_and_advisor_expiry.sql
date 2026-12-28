\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(13);

-- ---------------------------------------------------------------------------
-- Befristete Advisor-Freigabe und Zustimmungsprotokoll
-- ---------------------------------------------------------------------------
-- Gepruefte Zusagen: Zustimmen mit Frist, nach Ablauf sieht der Advisor nichts mehr, nur die Person bestimmt die Frist,
-- jeder Schritt steht im Protokoll, das Protokoll gehoert nur der Person und ist von aussen nicht beschreibbar.
-- ---------------------------------------------------------------------------

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','c2000000-0000-4000-8000-000000000001','authenticated','authenticated','person@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','c2000000-0000-4000-8000-000000000002','authenticated','authenticated','advisorin@example.com','',now(),'{}','{}',now(),now());

-- Die offene Anfrage steht als Vorlage (seit 20270715120000 entsteht sie nur mit Anlass).
insert into public.advisor_person_grants (id, subject_user_id, advisor_user_id, scope, requested_by_user_id, request_note) values
  ('c2100000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000002',
   'alignment_report', 'c2000000-0000-4000-8000-000000000002', 'Ich begleite das Programm.');
create temp table asked as select 'c2100000-0000-4000-8000-000000000001'::uuid as id;
grant select on asked to authenticated;

set local role authenticated;

-- Die Person stimmt mit Frist zu.
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select extensions.ok(
  public.approve_advisor_person_access((select id from asked), 30, 'advisor-dialog-2026-11'),
  'the person can agree with a period'
);

select extensions.ok(
  (select expires_at from public.advisor_person_grants where id = (select id from asked))
    between now() + interval '29 days' and now() + interval '31 days',
  'the agreement ends after the chosen days'
);

-- Gefragt wird als Advisor: fremde IDs darf eine angemeldete Person nicht abfragen (kein Orakel, Phase 12C.1B).
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.ok(
  public.has_advisor_person_access('c2000000-0000-4000-8000-000000000001', 'alignment_report'),
  'the advisor sees the report while the period runs'
);
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select extensions.is(
  (select count(*)::int from public.consent_events
   where ref_id = (select id from asked) and action = 'granted'
     and text_version = 'advisor-dialog-2026-11' and detail ->> 'expires_at' is not null),
  1,
  'the agreement is logged once, with dialog version and period'
);

-- Nur die Person bestimmt die Frist.
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000002","role":"authenticated"}';

select extensions.throws_ok(
  $$select public.set_advisor_person_access_period((select id from asked), 365)$$,
  '42501', null,
  'the advisor cannot set the period'
);

select extensions.is(
  (select count(*)::int from public.consent_events),
  0,
  'the advisor sees nobody''s consent log'
);

select extensions.throws_ok(
  $$insert into public.consent_events (user_id, kind, action) values ('c2000000-0000-4000-8000-000000000001', 'advisor_person', 'granted')$$,
  '42501', null,
  'nobody writes the log directly'
);

-- Nach Ablauf sieht der Advisor nichts mehr.
reset role;
update public.advisor_person_grants set expires_at = now() - interval '1 day' where id = (select id from asked);
set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000002","role":"authenticated"}';

select extensions.ok(
  not public.has_advisor_person_access('c2000000-0000-4000-8000-000000000001', 'alignment_report'),
  'an expired agreement shows nothing'
);

-- Die Person kann verlaengern.
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select extensions.ok(
  public.set_advisor_person_access_period((select id from asked), 30),
  'the person can extend an expired agreement'
);

set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.ok(
  public.has_advisor_person_access('c2000000-0000-4000-8000-000000000001', 'alignment_report'),
  'after extending, the advisor sees the report again'
);
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select extensions.throws_ok(
  $$select public.set_advisor_person_access_period((select id from asked), 0)$$,
  '22023', null,
  'a period of zero days is refused'
);

-- Widerruf steht im Protokoll, und die Person sieht ihr eigenes Protokoll.
select extensions.ok(
  public.decide_advisor_person_access((select id from asked), 'revoke'),
  'the person can revoke'
);

select extensions.is(
  (select count(*)::int from public.consent_events where ref_id = (select id from asked)),
  4,
  'granted, two period changes and the revocation are in the log'
);

select * from extensions.finish();
rollback;
