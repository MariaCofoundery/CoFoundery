begin;

-- Teamname (03.12.2026): Der Name gehoert dem Team. Der Link-Name der Organisation ist nur ein Vorschlag:
-- Was die erste Person auf der Beitrittsseite eingibt (vorausgefuellt mit dem Vorschlag), gilt; ist das Feld leer, gilt der Vorschlag.
-- Bisher galt umgekehrt der Name der Organisation, die erste Person wurde nicht gefragt.
create or replace function public.join_team_program_invite(p_token_hash text, p_team_name text, p_share_text_version text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.team_program_invites%rowtype;
  v_team uuid;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if nullif(pg_catalog.btrim(coalesce(p_share_text_version, '')), '') is null then
    raise exception 'team_share_consent_required' using errcode = '22023';
  end if;
  select * into v_invite from public.team_program_invites
  where token_hash = p_token_hash and status = 'open' and expires_at > pg_catalog.now()
  for update;
  if not found
     or not exists (select 1 from public.advisor_orgs o where o.id = v_invite.org_id and o.status = 'active') then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;

  select t.id into v_team from public.founder_teams t where t.id = v_invite.team_id and t.archived_at is null;

  if v_team is null then
    -- Erste Person: Team anlegen (Name wie eingegeben, sonst der Vorschlag aus dem Link), Programm starten wie beim Code, Team-Ja.
    perform public.program_ensure_founder_role(v_user);
    v_team := public.program_create_team(v_user, left(coalesce(nullif(btrim(p_team_name), ''), nullif(btrim(v_invite.label), '')), 60));
    insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views, flow_id)
    values (v_invite.org_id, v_team, v_user, v_invite.program_ends_at, 'team_compare' = any(v_invite.views), 'setup' = any(v_invite.views), v_invite.views, v_invite.flow_id)
    returning id into v_program;
    insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
    values (v_program, v_user, v_invite.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
    update public.team_program_invites
    set team_id = v_team, used_at = coalesce(used_at, pg_catalog.now()), used_by_user_id = coalesce(used_by_user_id, v_user)
    where id = v_invite.id;
    perform public.consent_team_share_on_join(v_team, p_share_text_version);
    perform public.team_program_try_activate(v_program);
    return v_program;
  end if;

  -- Weitere Personen: genau diesem Team beitreten. Das Programm muss noch laufen.
  select p.id into v_program from public.team_programs p
  where p.org_id = v_invite.org_id and p.team_id = v_team and p.status <> 'ended'
  order by p.created_at desc limit 1;
  if v_program is null then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from public.founder_team_members m where m.team_id = v_team and m.user_id = v_user) then
    if (select count(*) from public.founder_team_members m where m.team_id = v_team) >= 4 then
      raise exception 'team_program_team_full' using errcode = '23514';
    end if;
    perform public.program_ensure_founder_role(v_user);
    insert into public.founder_team_members (team_id, user_id) values (v_team, v_user);
    -- Nur beim tatsaechlichen Beitritt: das Team-Ja mit der gezeigten Textfassung.
    perform public.consent_team_share_on_join(v_team, p_share_text_version);
  end if;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, (select p.views from public.team_programs p where p.id = v_program),
          nullif(pg_catalog.current_setting('app.consent_text_version', true), ''))
  on conflict do nothing;
  update public.in_app_notices set read_at = coalesce(read_at, pg_catalog.now())
  where recipient_user_id = v_user and kind = 'program_invited' and subject_id = v_program;
  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;

-- Woher kam das Team? Je Programm der Code oder Link (nur die Bezeichnung der Organisation), nur fuer die eigene Organisation.
create function public.list_program_origins(p_org_id uuid)
returns table (program_id uuid, kind text, label text)
language sql stable security definer set search_path = '' as $$
  select p.id, 'code', c.label
  from public.team_programs p join public.team_program_codes c on c.id = p.entry_code_id
  where p.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  union all
  select p.id, 'invite', i.label
  from public.team_programs p join public.team_program_invites i on i.team_id = p.team_id and i.org_id = p.org_id
  where p.org_id = p_org_id and public.org_has_right(p_org_id, 'teams');
$$;
revoke all on function public.list_program_origins(uuid) from public, anon;
grant execute on function public.list_program_origins(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
