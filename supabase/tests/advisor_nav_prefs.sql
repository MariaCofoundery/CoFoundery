\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(23);

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('ef000000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'nav' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 2) n;

set local role authenticated;
set local request.jwt.claims = '{"sub":"ef000000-0000-4000-8000-000000000001","role":"authenticated"}';
select public.save_advisor_nav_prefs(array['pages', 'funding'], array['tasks', 'calendar', 'chat']);
select extensions.is((select hidden from public.advisor_nav_prefs), array['pages', 'funding'], 'a person hides stations');
select extensions.is((select item_order from public.advisor_nav_prefs), array['tasks', 'calendar', 'chat'], 'and sorts them');
select public.save_advisor_nav_prefs(array['pages'], array['calendar', 'tasks']);
select extensions.is((select count(*)::int from public.advisor_nav_prefs), 1, 'saving again replaces the row');
select extensions.throws_ok($$select public.save_advisor_nav_prefs(array['home'], '{}')$$, '22023', 'nav_prefs_invalid', 'Heute cannot be hidden');
select extensions.throws_ok($$select public.save_advisor_nav_prefs(array['setup'], '{}')$$, '22023', 'nav_prefs_invalid', 'nor Einrichten');
select extensions.throws_ok($$select public.save_advisor_nav_prefs(array['quatsch'], '{}')$$, '22023', 'nav_prefs_invalid', 'unknown stations are refused');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', array['tasks', 'tasks'])$$, '22023', 'nav_prefs_invalid', 'a station only once');
-- Schnellzugriff (03.12.2026): bis zu drei Pins, nur bekannte Stellen, nie Heute/Einrichten.
select public.save_advisor_nav_prefs(array['pages'], array['calendar'], array['funding', 'plan', 'invite']);
select extensions.is((select pinned from public.advisor_nav_prefs), array['funding', 'plan', 'invite'], 'a person pins several places');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', array['funding', 'plan', 'invite', 'people', 'members', 'flow'])$$, '22023', 'nav_prefs_invalid', 'at most five pins');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', array['home'])$$, '22023', 'nav_prefs_invalid', 'Heute is not pinned');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', array['quatsch'])$$, '22023', 'nav_prefs_invalid', 'unknown pins are refused');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', array['plan', 'plan'])$$, '22023', 'nav_prefs_invalid', 'a pin only once');
select public.save_advisor_nav_prefs(array['pages'], array['calendar']);
select extensions.is((select pinned from public.advisor_nav_prefs), '{}'::text[], 'the old two-argument call clears the pins');
select public.save_advisor_nav_prefs('{}', '{}', array['flow']);
select extensions.is((select pinned from public.advisor_nav_prefs), array['flow'], 'the program flow can be pinned');
-- Beliebige Seiten (03.12.2026): Adresse im Arbeitsbereich + Name, zusammen mit den Eintraegen hoechstens fuenf.
select public.save_advisor_nav_prefs('{}', '{}', array['funding'], '[{"href":"/advisor/teams/e1c0b0a0-0000-4000-8000-000000000001","label":"Nachtschicht"},{"href":"/advisor/organisation?tab=funding","label":"Auswertung › Förderauflagen"}]'::jsonb);
select extensions.is((select jsonb_array_length(pinned_pages) from public.advisor_nav_prefs), 2, 'a person pins single pages');
select extensions.is((select pinned_pages -> 0 ->> 'label' from public.advisor_nav_prefs), 'Nachtschicht', 'with the name given when pinning');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', array['funding', 'plan', 'invite', 'people'], '[{"href":"/advisor/teams","label":"A"},{"href":"/advisor/kalender","label":"B"}]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'entries and pages together at most five');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', '{}', '[{"href":"https://example.com/x","label":"Fremd"}]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'no foreign address');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', '{}', '[{"href":"//example.com","label":"Fremd"}]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'no protocol-relative address');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', '{}', '[{"href":"/admin","label":"Admin"}]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'only pages of the workspace');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', '{}', '[{"href":"/advisor/teams","label":"A"},{"href":"/advisor/teams","label":"B"}]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'a page only once');
select extensions.throws_ok($$select public.save_advisor_nav_prefs('{}', '{}', '{}', '[{"href":"/advisor/teams","label":""}]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'a name is required');
select public.save_advisor_nav_prefs('{}', '{}');
set local request.jwt.claims = '{"sub":"ef000000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.is((select count(*)::int from public.advisor_nav_prefs), 0, 'nobody else reads it');

select * from extensions.finish();
rollback;
