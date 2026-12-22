\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(26);

-- Vereinbarung pro Fachperson (20270703120000): Satz und Dauer, nur Admin traegt ein, die Fachperson sieht und
-- bestaetigt ihre (ohne Notiz), hoechstens 15 %, keine Ueberschneidung, nie rueckwirkend, Buchungen nehmen den Satz
-- vom Tag der Eintragung.
--   F: Fachperson Stufe 3 mit Paket, M: Mitglied mit angenommener Anfrage, G: Admin, Z: Mitglied ohne Stufe.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now() - interval '30 days', now()
from (values
  ('fc00000f-0000-4000-8000-000000000000'::uuid, 'vf@example.com'),
  ('fc00000c-0000-4000-8000-000000000000'::uuid, 'vm@example.com'),
  ('fc00000d-0000-4000-8000-000000000000'::uuid, 'vg@example.com'),
  ('fc00000e-0000-4000-8000-000000000000'::uuid, 'vz@example.com')
) v(id, email);
update public.person_core set display_name = 'Frieda Fach' where user_id = 'fc00000f-0000-4000-8000-000000000000';
insert into public.platform_admins (user_id) values ('fc00000d-0000-4000-8000-000000000000');
insert into public.advisor_tiers (user_id, tier) values ('fc00000f-0000-4000-8000-000000000000', 3);
insert into public.expert_packages (id, user_id) values ('fc0000aa-0000-4000-8000-000000000000', 'fc00000f-0000-4000-8000-000000000000');
insert into public.expert_requests (id, requester_user_id, expert_user_id, kind, package_id, package_title_snapshot, message, status, answered_at)
values
  ('fc0000b1-0000-4000-8000-000000000000', 'fc00000c-0000-4000-8000-000000000000', 'fc00000f-0000-4000-8000-000000000000', 'package',
   'fc0000aa-0000-4000-8000-000000000000', 'Foerderantrag', 'Wir brauchen Hilfe beim Foerderantrag.', 'accepted', now()),
  ('fc0000b2-0000-4000-8000-000000000000', 'fc00000c-0000-4000-8000-000000000000', 'fc00000f-0000-4000-8000-000000000000', 'package',
   'fc0000aa-0000-4000-8000-000000000000', 'Foerderantrag', 'Zweites Paket fuer den Businessplan bitte.', 'accepted', now());

create temp table t_ids (who text primary key, id uuid);
grant select, insert on t_ids to authenticated;

-- Rechte
select ok(not has_function_privilege('anon', 'public.get_my_expert_agreement()', 'execute'), 'anon: nichts');
select ok(not has_function_privilege('authenticated', 'public.expert_commission_percent_for(uuid, date)', 'execute'), 'Satz-Helfer nur intern');
select ok(not has_table_privilege('authenticated', 'public.expert_agreement_notes', 'select'), 'Notiz: kein Tabellenzugriff');

set local role authenticated;

-- Ohne Vereinbarung gilt der Satz aus den Bedingungen.
set local request.jwt.claims = '{"sub":"fc00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_my_expert_agreement() -> 'today_percent', '15'::jsonb, 'ohne Vereinbarung: 15 %');
select is(public.get_my_expert_agreement() -> 'agreements', '[]'::jsonb, 'keine Vereinbarungen');
select throws_ok($$ select public.admin_expert_agreements() $$, '42501', 'not_admin', 'Fachperson sieht die Admin-Liste nicht');
select throws_ok($$ select public.admin_save_expert_agreement('fc00000f-0000-4000-8000-000000000000', 5::smallint, public.berlin_today(), null, public.berlin_today(), null) $$,
  '42501', 'not_admin', 'und traegt sich nichts selbst ein');

-- Admin traegt ein.
set local request.jwt.claims = '{"sub":"fc00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.admin_save_expert_agreement('fc00000f-0000-4000-8000-000000000000', 16::smallint, public.berlin_today(), null, public.berlin_today(), null) $$,
  '22023', 'expert_agreement_invalid', 'nie mehr als 15 %');
select throws_ok($$ select public.admin_save_expert_agreement('fc00000e-0000-4000-8000-000000000000', 10::smallint, public.berlin_today(), null, public.berlin_today(), null) $$,
  '22023', 'expert_agreement_person', 'nur fuer Advisors ab Stufe 2');
select throws_ok($$ select public.admin_save_expert_agreement('fc00000f-0000-4000-8000-000000000000', 10::smallint, public.berlin_today() - 30, public.berlin_today() - 1, public.berlin_today(), null) $$,
  '22023', 'expert_agreement_invalid', 'keine Vereinbarung, die schon vorbei ist');
insert into t_ids select 'a1', public.admin_save_expert_agreement('fc00000f-0000-4000-8000-000000000000', 12::smallint,
  public.berlin_today(), public.berlin_today() + 180, public.berlin_today(), 'Startbonus, erste 6 Monate');
select throws_ok($$ select public.admin_save_expert_agreement('fc00000f-0000-4000-8000-000000000000', 10::smallint, public.berlin_today() + 30, null, public.berlin_today(), null) $$,
  '23P01', 'expert_agreement_overlap', 'keine Ueberschneidung');
insert into t_ids select 'a2', public.admin_save_expert_agreement('fc00000f-0000-4000-8000-000000000000', 10::smallint,
  public.berlin_today() + 181, null, public.berlin_today(), null);
select is((select (e -> 'agreements' -> 1 ->> 'note') from jsonb_array_elements(public.admin_expert_agreements()) e
           where e ->> 'user_id' = 'fc00000f-0000-4000-8000-000000000000'), 'Startbonus, erste 6 Monate', 'Admin sieht die Notiz');
select is((select (e ->> 'today_percent') from jsonb_array_elements(public.admin_expert_agreements()) e
           where e ->> 'user_id' = 'fc00000f-0000-4000-8000-000000000000'), '12', 'heute gilt 12 %');

-- Fachperson sieht ihre Vereinbarungen, ohne Notiz, und bestaetigt.
set local request.jwt.claims = '{"sub":"fc00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.get_my_expert_agreement() -> 'agreements'), 2, 'laufende und kommende');
select is((select array_agg(a ->> 'state' order by a ->> 'valid_from') from jsonb_array_elements(public.get_my_expert_agreement() -> 'agreements') a),
  array['current', 'upcoming'], 'laufend, dann kommend');
select ok(not (public.get_my_expert_agreement()::text like '%Startbonus%'), 'keine Notiz fuer die Fachperson');
select is((select count(*) from public.in_app_notices where recipient_user_id = 'fc00000f-0000-4000-8000-000000000000' and kind = 'expert_agreement_new'),
  2::bigint, 'je Vereinbarung ein Hinweis');
select lives_ok($$ select public.confirm_expert_agreement((select id from t_ids where who = 'a1')) $$, 'bestaetigen');
select isnt((select a ->> 'confirmed_at' from jsonb_array_elements(public.get_my_expert_agreement() -> 'agreements') a where a ->> 'state' = 'current'),
  null, 'bestaetigt am steht da');

-- Buchung nimmt den Satz vom Tag der Eintragung.
select ok(public.record_expert_booking('fc0000b1-0000-4000-8000-000000000000', 100000, public.berlin_today() + 7) is not null, 'Buchung eintragen');
reset role;
select is((select commission_percent from public.expert_bookings where request_id = 'fc0000b1-0000-4000-8000-000000000000'), 12::smallint, 'Buchung speichert 12 %');
set local role authenticated;

-- Beenden: nie rueckwirkend; kommende wird zurueckgezogen; alte Buchung bleibt bei ihrem Satz.
set local request.jwt.claims = '{"sub":"fc00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.admin_end_expert_agreement((select id from t_ids where who = 'a1'), public.berlin_today() - 1) $$,
  '22023', 'expert_agreement_invalid', 'nicht rueckwirkend beenden');
select is(public.admin_end_expert_agreement((select id from t_ids where who = 'a2'), null) ->> 'outcome', 'withdrawn', 'kommende zurueckgezogen');
select is(public.admin_end_expert_agreement((select id from t_ids where who = 'a1'), public.berlin_today()) ->> 'outcome', 'ended', 'laufende endet heute');
reset role;
update public.expert_commission_agreements set valid_until = public.berlin_today() - 1, valid_from = public.berlin_today() - 10
where id = (select id from t_ids where who = 'a1');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fc00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(public.record_expert_booking('fc0000b2-0000-4000-8000-000000000000', 50000, public.berlin_today() + 7) is not null, 'zweite Buchung nach dem Ende');
reset role;
select is((select array_agg(commission_percent order by net_cents) from public.expert_bookings where expert_user_id = 'fc00000f-0000-4000-8000-000000000000'),
  array[15, 12]::smallint[], 'nach dem Ende wieder 15 %, die alte Buchung bleibt bei 12 %');

select * from finish();
rollback;
