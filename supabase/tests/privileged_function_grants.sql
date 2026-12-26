\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(7);

-- Wachhund gegen eine ganze Fehlerklasse, nicht nur gegen die sieben Funde.
--
-- Supabase setzt Default-Privilegien, die jeder neuen Funktion im Schema
-- public automatisch ein explizites Ausfuehrungsrecht fuer anon geben. Ein
-- `revoke ... from public` entfernt das nicht - es trifft nur den
-- PUBLIC-Grant. Wer eine `security definer`-Funktion anlegt und nur gegen
-- PUBLIC revoked, hinterlaesst sie fuer anonyme Aufrufer offen.
--
-- Genau so waren delete_founder_account_data und delete_user_operational_data
-- ohne Anmeldung aufrufbar.

-- ---------------------------------------------------------------------------
-- 1. Die Regel
-- ---------------------------------------------------------------------------
-- Keine security-definer-Funktion ohne Aufruferpruefung darf fuer anon
-- ausfuehrbar sein - ausser den SECHS oeffentlichen Projektionen, die genau
-- dafuer gebaut wurden und ihre Bedingungen selbst pruefen, und den DREI
-- Programm-Funktionen unten (20270215: ausdrueckliche Grants, geprueft).
--
-- DAZUGEKOMMEN AM 21.09.2026: `get_public_network_profile_linkedin`. Sie ist
-- am 19.09.2026 mit den LinkedIn-Adressen entstanden und stand seither in
-- diesem Test - er war rot, und weil `npm run ci:check` keine pgTAP-Tests
-- ausfuehrt, sah es niemand.
--
-- GEPRUEFT UND KEIN LECK: Sie nimmt einen oeffentlichen Slug (keine user_id),
-- verlangt ein oeffentliches, aktives Profil mit aktiver Mitgliedschaft UND
-- zusaetzlich die eigene Entscheidung fuer genau diese Angabe
-- (`linkedin_visibility = 'public'`). Ein oeffentliches Netzwerkprofil zu
-- haben ist keine Zustimmung dazu, den Klarnamen-Lebenslauf daneben zu
-- stellen. Der anon-Grant ist ausdruecklich gesetzt, und die oeffentlichen
-- Netzwerkseiten brauchen ihn.
--
-- DAZUGEKOMMEN AM 01.11.2026: get_public_program_page, is_valid_team_program_invite,
-- is_valid_team_program_code. Sie standen seit Januar/Februar rot in diesem Test.
-- GEPRUEFT UND KEIN LECK: oeffentliche Programmseite (nur Veroeffentlichtes),
-- Token-Hash mit 192 Bit, Code mit rund 8 * 10^11 Moeglichkeiten und Nutzungsgrenze.
-- Beide Pruefungen antworten nur mit ja/nein.
--
-- DAZUGEKOMMEN AM 01.11.2026: is_valid_advisor_org_invite. Die Anmeldeseite fragt damit, ob eine
-- Einladung in eine Organisation gerade offen ist, damit die eingeladene Person ohne Konto einen
-- Magic Link bekommt. GEPRUEFT UND KEIN LECK: Token-Hash mit 192 Bit, Antwort nur ja/nein, keine
-- Organisation und keine Adresse; beitreten kann man danach nur mit der Adresse der Einladung.
--
-- DAZUGEKOMMEN AM 16.11.2026: get_public_event_name. Die Seite hinter dem QR-Code einer Veranstaltung zeigt damit deren Namen. GEPRUEFT UND
-- KEIN LECK: sie nimmt den Adressnamen (slug) und antwortet NUR mit dem Namen - kein Status, keine Zeiten, keine Teilnehmenden. Wer einen
-- Adressnamen errät, erfährt einen Veranstaltungsnamen, den die Veranstalterin ohnehin auf den QR-Code druckt.
--
-- DAZUGEKOMMEN AM 18.11.2026: die fuenf oeffentlichen Blog-Funktionen (20270505120000, 20270506120000):
-- public_list_blog_posts, public_get_blog_post, public_list_blog_categories, public_blog_sitemap,
-- public_blog_category_sitemap. Der Blog ist ausdruecklich oeffentlich und braucht keine Anmeldung. GEPRUEFT UND KEIN
-- LECK: Jede liefert NUR Beitraege mit status = 'published' und nur Spalten, die auf der Seite stehen; Entwuerfe, freigegebene
-- und nicht veroeffentlichte Beitraege, Admin-Felder und Konten kommen nie heraus (blog_posts.sql prueft das).
--
-- DAZUGEKOMMEN AM 19.12.2026: check_invite_code_for_signup (20270626120000, Einladen und Herkunft). Die Startseite fragt damit,
-- ob mit einem persoenlichen Einladungslink ohne Beta-Code angemeldet werden darf (Entscheidung von Maria, 18.12.2026).
-- GEPRUEFT UND KEIN LECK: Code mit 8 Zeichen aus 31 (rund 8,5 * 10^11 Moeglichkeiten), Antwort nur ok / full / unavailable -
-- kein Name, keine Person, kein Zaehler. Unbekannte, gesperrte und ruhende Codes antworten gleich. Hoechstens 20 Anmeldungen
-- je Link in 30 Tagen (invite_links_signup_source.sql prueft das). Die Schwester open_invite_landing nutzt auth.uid() und
-- faellt deshalb nicht unter diese Regel; sie nennt den Vornamen nur mit eingeschalteter Namensanzeige.
--
-- DAZUGEKOMMEN AM 22.12.2026: get_legal_text (20270704120000, Rechtstexte im Admin). Impressum und Nutzungsbedingungen
-- muessen ohne Konto lesbar sein. GEPRUEFT UND KEIN LECK: Sie liefert nur Text, Fassungsnummer und Datum des Texts mit
-- dem gefragten Schluessel - nie Namen, nie Konten. Einen Entwurf liefert sie nur, solange es fuer diesen Text keine
-- veroeffentlichte Fassung gibt (bewusst: die Nutzungsbedingungen liegen so als "Entwurf, noch nicht verbindlich" fuer
-- die Anwaeltin bereit); danach bleiben neue Entwuerfe privat (legal_texts.sql prueft das).
--
-- DAZUGEKOMMEN AM 26.12.2026: offers_public, public_m2f_catalog, public_m2f_offer, submit_m2f_public_request
-- (20270710120000, oeffentliche Workshop-Seite "Die Psychologie des Gruendens"). Entscheidung von Maria: Workshops sind
-- oeffentlich, Anfragen auch ohne Konto. GEPRUEFT UND KEIN LECK: offers_public sagt nur ja/nein zum Schalter. Katalog
-- und Workshop antworten bei geschlossenem Schalter mit {open:false} bzw. null und liefern sonst NUR veroeffentlichte
-- Workshops mit den Feldern, die auf der Seite stehen - keine Leitung, keine interne Notiz, keine Anfragen. Die Anfrage
-- schreibt nur (Rueckgabe void), prueft Schalter, Laengen, E-Mail-Form und Datenschutz-Haken, begrenzt auf 3 je
-- Adresse und Tag und 30 je Stunde insgesamt und loescht Anfragen nach 12 Monaten; lesen kann sie nur das Team
-- (m2f_offers_public.sql prueft das).
--
-- Der Wachhund hat also nicht gebellt, weil etwas offen war, sondern weil eine
-- Ausnahme hinzukam, ueber die ein Mensch entscheiden muss. Das ist seine
-- Aufgabe - und deshalb bleibt die Liste eine Liste und wird keine Regel
-- ("alles, was mit public_ anfaengt, darf").
select extensions.is(
  (select coalesce(string_agg(p.proname, ', ' order by p.proname), '')
   from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.prosecdef
     and pg_get_function_result(p.oid) <> 'trigger'
     and p.proacl::text like '%anon=X%'
     and p.prosrc !~* 'auth\.uid|auth\.role|request\.jwt|service_role'
     and p.proname not in (
       'get_public_network_profile',
       'get_public_network_listing',
       'get_public_network_problem',
       'list_public_network_profile_listings',
       'list_public_network_profile_ventures',
       'list_public_network_sitemap',
       'get_public_program_page',
       'is_valid_team_program_invite',
       'is_valid_team_program_code',
       'is_valid_advisor_org_invite',
       'get_public_event_name',
       'public_list_blog_posts',
       'public_get_blog_post',
       'public_list_blog_categories',
       'public_blog_sitemap',
       'public_blog_category_sitemap',
       'check_invite_code_for_signup',
       'get_legal_text',
       'offers_public',
       'public_m2f_catalog',
       'public_m2f_offer',
       'submit_m2f_public_request'
     )),
  '',
  'keine security-definer-Funktion ohne Aufruferpruefung ist fuer anon ausfuehrbar');

-- ---------------------------------------------------------------------------
-- 1b. Und die Ausnahmen muessen ihre Ausnahme verdienen
-- ---------------------------------------------------------------------------
--
-- Eine Namensliste ist eine Behauptung ("die pruefen sich selbst"). Diese
-- Pruefung macht daraus eine Tatsache: Jede der sechs muss Sichtbarkeit UND
-- Status im eigenen Koerper pruefen. Wer eine davon umschreibt und die
-- Bedingung dabei verliert, faellt hier auf - und nicht erst, wenn eine
-- zurueckgezogene Seite noch Daten herausgibt.
--
-- Dazugekommen am 21.09.2026, zusammen mit der siebten Ausnahme (inzwischen wieder entfernt: LinkedIn gibt es nicht mehr oeffentlich, 21.10.2026): Eine Liste,
-- die nur laenger wird, ist irgendwann keine Ausnahme mehr, sondern die Regel.
select extensions.is(
  (select coalesce(string_agg(p.proname, ', ' order by p.proname), '')
   from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in (
       'get_public_network_profile',
       'get_public_network_listing',
       'get_public_network_problem',
       'list_public_network_profile_listings',
       'list_public_network_profile_ventures',
       'list_public_network_sitemap'
     )
     and not (p.prosrc like '%visibility = ''public''%' and p.prosrc like '%status = ''active''%')),
  '',
  'jede oeffentliche Projektion prueft Sichtbarkeit und Status selbst');

-- ---------------------------------------------------------------------------
-- 2. Die beiden Loeschfunktionen namentlich
-- ---------------------------------------------------------------------------
-- Sie loeschen Nutzerdaten und nehmen die user_id als Parameter. Fuer sie gilt
-- die Regel besonders, deshalb stehen sie zusaetzlich einzeln hier.
select extensions.ok(
  (select proacl::text not like '%anon=X%' from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='delete_founder_account_data'),
  'delete_founder_account_data ist fuer anon nicht ausfuehrbar');
select extensions.ok(
  (select proacl::text not like '%authenticated=X%' from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='delete_founder_account_data'),
  'und auch nicht fuer beliebige angemeldete Nutzer - die Anwendung ruft sie mit der Service-Rolle');
-- delete_user_operational_data ist seit 20270303120000 entfernt (kein Aufrufer mehr).
select extensions.ok(
  not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='delete_user_operational_data'),
  'delete_user_operational_data gibt es nicht mehr');

-- ---------------------------------------------------------------------------
-- 3. Was absichtlich erreichbar bleibt
-- ---------------------------------------------------------------------------
-- Der Fix darf nicht mehr zumachen als notwendig. Drei RLS-Policies rufen
-- is_matching_session_active_participant auf, und Policies werden mit den
-- Rechten der abfragenden Rolle ausgewertet.
select extensions.ok(
  (select proacl::text like '%authenticated=X%' from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='is_matching_session_active_participant'),
  'is_matching_session_active_participant bleibt fuer authenticated ausfuehrbar, sonst brechen drei Policies');
select extensions.ok(
  (select proacl::text like '%authenticated=X%' from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='repair_report_run_payload'),
  'repair_report_run_payload bleibt fuer authenticated ausfuehrbar - so war es vergeben und die Anwendung nutzt es');

select * from extensions.finish();
rollback;
