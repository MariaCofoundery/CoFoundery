-- Das Zustimmungsprotokoll darf nie eine Zustimmung oder einen Widerruf blockieren.
--
-- `consent_events.actor_user_id` verweist auf auth.users. Kennt die Datenbank die ausloesende Kennung nicht (etwa bei
-- Serverlaeufen mit anderer Kennung oder in Tests mit erfundenen Konten), scheiterte bisher der Trigger und damit die
-- ganze Aktion. Jetzt bleibt der Ausloeser dann leer; der Eintrag selbst und die Aktion laufen durch.

begin;

create or replace function public.log_advisor_person_grant_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
  v_actor uuid := (select u.id from auth.users u where u.id = auth.uid());
begin
  if tg_op = 'INSERT' then
    if new.status <> 'active' then
      return new;
    end if;
    v_action := 'granted';
  elsif new.status is distinct from old.status then
    v_action := case new.status
      when 'active' then 'granted'
      when 'revoked' then 'revoked'
      when 'declined' then 'declined'
      else null
    end;
  elsif new.status = 'active' and new.expires_at is distinct from old.expires_at then
    v_action := 'period_changed';
  end if;

  if v_action is null then
    return new;
  end if;

  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    new.subject_user_id,
    'advisor_person',
    new.id,
    v_action,
    pg_catalog.jsonb_build_object(
      'scope', new.scope,
      'advisor_user_id', new.advisor_user_id,
      'org_id', new.org_id,
      'expires_at', new.expires_at
    ),
    v_actor,
    nullif(pg_catalog.current_setting('app.consent_text_version', true), '')
  );
  return new;
end;
$$;
revoke all on function public.log_advisor_person_grant_consent() from public, anon, authenticated;

create or replace function public.log_team_program_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.team_programs%rowtype;
  v_actor uuid := (select u.id from auth.users u where u.id = coalesce(auth.uid(), new.founder_user_id));
begin
  select * into v_program from public.team_programs where id = new.program_id;
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    new.founder_user_id, 'program_code', new.program_id, 'granted',
    pg_catalog.jsonb_build_object(
      'org_id', v_program.org_id,
      'team_id', v_program.team_id,
      'access_ends_at', v_program.access_ends_at,
      'includes_setup', v_program.includes_setup,
      'includes_team_report', v_program.includes_team_report
    ),
    v_actor,
    nullif(pg_catalog.current_setting('app.consent_text_version', true), '')
  );
  return new;
end;
$$;
revoke all on function public.log_team_program_consent() from public, anon, authenticated;

commit;
