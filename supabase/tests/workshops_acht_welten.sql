\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(12);

-- Workshop-Portfolio 2027 (20270712120000): acht Themenwelten, 41 Workshops, sechs veroeffentlicht.

select is(public.m2f_offer_area_keys(),
  array['identity', 'courage', 'action', 'cofounder', 'team', 'decision', 'resilience', 'leadership']::text[],
  'acht Welten in der Reihenfolge der Seite');
select is((select count(*)::int from public.m2f_offers where area = 'visibility'), 0, 'die alte Welt visibility gibt es nicht mehr');
select throws_ok($$ update public.m2f_offers set area = 'visibility' where slug = 'streit-aber-richtig' $$, '23514', null,
  'eine unbekannte Welt laesst die Tabelle nicht zu');
select is((select count(*)::int from public.m2f_offers where kind = 'workshop' and status <> 'archived' and number between 1 and 41), 41,
  '41 Workshops im Katalog');
select is((select array_agg(number order by number)::int[] from public.m2f_offers where kind = 'workshop' and status <> 'archived'),
  (select array_agg(n)::int[] from generate_series(1, 41) n), 'Nummern 1 bis 41, jede einmal');
select is((select array_agg(slug order by number) from public.m2f_offers where status = 'published'),
  array['wuerdest-du-mit-dir-selbst-gruenden', 'viel-gemacht-nichts-bewegt', 'der-anruf-den-du-seit-drei-wochen-aufschiebst',
        'wir-muessen-reden-am-besten-vor-der-gruendung', 'streit-aber-richtig', 'wer-entscheidet-hier-eigentlich'],
  'genau sechs sind veroeffentlicht');
select is((select count(*)::int from (select area from public.m2f_offers where featured and status <> 'archived' group by area having count(*) = 2) x), 8,
  'je Welt zwei Einstiege');
select is((select status from public.m2f_offers where slug = 'wie-viel-rabatt-kostet-dich-die-angst-vor-einem-nein'), 'archived',
  'die fruehere Nr. 30 ist archiviert, nicht geloescht');
select ok((select bool_and(body is not null and body like '%' || chr(10) || chr(10) || '%') from public.m2f_offers where kind = 'workshop' and status <> 'archived'),
  'jeder Workshop hat "Darum geht es" in Absaetzen');
select is((select count(*)::int from public.m2f_offers
           where (title || coalesce(focus, '') || summary || coalesce(body, '')) ~* '(Begerow|Annett|Ablaufkarte)'), 0,
  'Namen aus der Planung und die Ablaufkarte stehen nur in der internen Notiz');
select is((select count(*)::int from public.m2f_offers where kind = 'workshop' and status <> 'archived' and internal_note like 'Ablaufkarte%'), 41,
  'jede Ablaufkarte steht intern');

update public.platform_switches set enabled = true where key = 'offers_public';
set local role anon;
select ok(position('Ablaufkarte' in public.public_m2f_catalog()::text) = 0
          and position('Ablaufkarte' in public.public_m2f_offer('streit-aber-richtig')::text) = 0,
  'die Ablaufkarte kommt nie nach draussen');
reset role;

select * from extensions.finish();
rollback;
