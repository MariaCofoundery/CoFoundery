\set ON_ERROR_STOP on
-- Freigaben, Schritt 6: Der Zugang zu einer Teamauswertung hat eine Frist (30 Tage ab Aktivierung); danach zeigt er nichts mehr.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','c2000000-0000-4000-8000-000000000001','authenticated','authenticated','exp-anna@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','c2000000-0000-4000-8000-000000000002','authenticated','authenticated','exp-bert@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','c2000000-0000-4000-8000-000000000003','authenticated','authenticated','exp-pia@example.com','',now(),'{}','{}',now(),now());
update public.person_core set display_name = 'Anna' where user_id = 'c2000000-0000-4000-8000-000000000001';
update public.person_core set display_name = 'Bert' where user_id = 'c2000000-0000-4000-8000-000000000002';
update public.person_core set display_name = 'Pia' where user_id = 'c2000000-0000-4000-8000-000000000003';
insert into public.advisor_person_grants(subject_user_id, advisor_user_id, scope, status, requested_by_user_id, approved_at) values
 ('c2000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000003','base','active','c2000000-0000-4000-8000-000000000003', now()),
 ('c2000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000003','base','active','c2000000-0000-4000-8000-000000000003', now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000003","role":"authenticated"}';
create temporary table rv on commit drop as
select public.request_advisor_team_review(array['c2000000-0000-4000-8000-000000000001'::uuid,'c2000000-0000-4000-8000-000000000002'::uuid], null, 'Test') as id;
grant select on rv to authenticated;

set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select public.decide_advisor_team_review((select id from rv), true);
reset role;
select extensions.is((select expires_at is null from public.advisor_team_reviews where id=(select id from rv)), true, 'one yes alone does not activate: no deadline yet');
set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select public.decide_advisor_team_review((select id from rv), true);

reset role;
select extensions.is((select status from public.advisor_team_reviews where id=(select id from rv)), 'active', 'after every yes the review is active');
select extensions.ok((select expires_at between now()+interval '29 days' and now()+interval '31 days' from public.advisor_team_reviews where id=(select id from rv)), 'activation sets a 30-day deadline');

set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000003","role":"authenticated"}';
select extensions.is(public.has_advisor_team_review_access((select id from rv)), true, 'within the deadline the advisor has access');
select extensions.is(public.get_advisor_team_review_state((select id from rv)) ->> 'state', 'active_without_team', 'state reads as active within the deadline');

reset role;
update public.advisor_team_reviews set expires_at = now() - interval '1 minute' where id=(select id from rv);
set local role authenticated;
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000003","role":"authenticated"}';
select extensions.is(public.has_advisor_team_review_access((select id from rv)), false, 'after the deadline the advisor has no access');
select extensions.is(public.get_advisor_team_review_state((select id from rv)) ->> 'state', 'ended', 'the state says ended, not active');
set local request.jwt.claims = '{"sub":"c2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.ok((select expires_at is not null from public.get_my_team_review_requests() limit 1), 'the members see the deadline in their list');

select * from extensions.finish();
rollback;
