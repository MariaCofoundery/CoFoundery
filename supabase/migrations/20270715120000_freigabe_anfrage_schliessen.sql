-- ---------------------------------------------------------------------------
-- Freigabe-Anfrage ohne Anlass geschlossen
-- ---------------------------------------------------------------------------
--
-- GEFUNDEN AM 28.12.2026: request_advisor_person_access(person, bereich, notiz)
-- war fuer jedes angemeldete Konto aufrufbar und wurde in der App nirgends
-- benutzt. Damit konnte jemand bei jeder beliebigen Person eine
-- Freigabe-Anfrage anlegen - ohne Advisor-Rolle, ohne Einladung, ohne
-- vorherigen Kontakt. Zugang entstand dadurch nie (die Person musste
-- zustimmen), aber die Person bekam eine Anfrage von jemand Fremdem.
--
-- Anfragen entstehen jetzt nur noch dort, wo es einen Anlass gibt:
--   * claim_advisor_person_invite - die Person nimmt eine Einladung an;
--   * offer_accompaniment_from_request - nach einer angenommenen
--     Fachleute-Anfrage, nur mit Advisor-Rolle.
-- Die Tabelle selbst ist fuer Konten nur lesbar (kein insert-Recht).
-- ---------------------------------------------------------------------------

drop function if exists public.request_advisor_person_access(uuid, text, text);
