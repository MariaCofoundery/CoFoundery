-- Mitgründer:in per Link einladen (17.12.2026, Entscheidung von Maria: Variante B).
--
-- Wunsch: einen Link erzeugen, den man z. B. per WhatsApp teilt - ohne die E-Mail-Adresse der anderen Person zu kennen.
-- Bisher ging jede Einladung an eine Adresse, und die Annahme war an genau diese Adresse gebunden (invitation_email_mismatch).
--
-- REGELN (mit Maria abgestimmt):
--   * Ein Link = ein Platz im Team. Wer ihn zuerst einloest, hat ihn; danach gilt er fuer niemanden mehr.
--   * Gueltig 7 Tage. Das Team sieht seine Links (offen, eingeloest, abgelaufen) und kann offene zurueckziehen.
--   * Mitglieder + offene Links hoechstens vier - mehr Plaetze hat ein Team nicht.
--   * Der Beitritt gibt wie immer KEINE Freigaben: Einloesen macht noch niemanden zum Mitglied.
--
-- WIE (ohne die Einladungs-Regeln anzufassen): Der Link ist noch keine Einladung. Erst beim Einloesen entsteht eine ganz
-- normale Einladung an die Adresse des angemeldeten Kontos, das ihn einloest - mit der einladenden Person als Absender und
-- dem Team als Ziel. Ab da laeuft alles ueber den bestehenden Weg: Beitrittsdialog mit ausdruecklicher Wahl
-- (accept_invitation_by_id_with_team_share), Pruefungen bei der Annahme, Team-Regeln. Die Adressbindung bleibt also bestehen;
-- sie wird nur beim Einloesen hergestellt statt beim Versenden.
--
-- Der Link-Text (Token) steht nie in der Datenbank, nur sein Hash.

begin;

create table public.founder_team_invite_links (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.founder_teams (id) on delete cascade,
  created_by_user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  claimed_by_user_id uuid references auth.users (id) on delete set null,
  claimed_at timestamptz,
  invitation_id uuid references public.invitations (id) on delete set null,
  -- Ein offener Link hat weder Person noch Einladung (beides darf spaeter durch Loeschen wegfallen).
  constraint founder_team_invite_links_claim check (claimed_at is not null or (claimed_by_user_id is null and invitation_id is null))
);
create index founder_team_invite_links_team_idx on public.founder_team_invite_links (team_id, created_at desc);
create index founder_team_invite_links_creator_idx on public.founder_team_invite_links (created_by_user_id, created_at desc);
create index founder_team_invite_links_claimer_idx on public.founder_team_invite_links (claimed_by_user_id) where claimed_by_user_id is not null;

alter table public.founder_team_invite_links enable row level security;
revoke all on public.founder_team_invite_links from public, anon, authenticated;
-- Lesen: Mitglieder des Teams. Der Hash nuetzt niemandem (eingeloest wird nur mit dem Token selbst); er bleibt lesbar, damit der
-- Kontoexport (select *) mit dem normalen Client funktioniert.
grant select on public.founder_team_invite_links to authenticated;
create policy founder_team_invite_links_members_read on public.founder_team_invite_links
  for select to authenticated using (public.is_current_user_founder_team_member(team_id));

create function public.founder_team_invite_link_hash(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;
revoke all on function public.founder_team_invite_link_hash(text) from public, anon, authenticated;

-- Einen Link anlegen. Der Server erzeugt den Token und reicht nur seinen Hash herein.
create function public.create_founder_team_invite_link(p_team_id uuid, p_token_hash text)
returns table (link_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_expires timestamptz := pg_catalog.now() + interval '7 days';
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  perform 1 from public.founder_teams where id = p_team_id for update;
  if not found or not public.is_current_user_founder_team_member(p_team_id) then
    raise exception 'invitation_target_forbidden' using errcode = '42501';
  end if;
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_invitation_token_state' using errcode = '22023';
  end if;
  -- Ein Link = ein Platz: Mitglieder und offene Links zusammen hoechstens vier.
  if (select count(*) from public.founder_team_members where team_id = p_team_id)
     + (select count(*) from public.founder_team_invite_links l
        where l.team_id = p_team_id and l.claimed_at is null and l.revoked_at is null and l.expires_at > pg_catalog.now()) >= 4 then
    raise exception 'founder_team_member_limit_reached' using errcode = '23514';
  end if;
  -- Begrenzt, ohne eigene Plattform fuer Missbrauchsschutz.
  if (select count(*) from public.founder_team_invite_links where created_by_user_id = v_uid and created_at > pg_catalog.now() - interval '1 day') >= 20 then
    raise exception 'invite_link_daily_limit' using errcode = '54000';
  end if;
  insert into public.founder_team_invite_links (team_id, created_by_user_id, token_hash, expires_at)
  values (p_team_id, v_uid, p_token_hash, v_expires)
  returning id into v_id;
  return query select v_id, v_expires;
end;
$$;
revoke all on function public.create_founder_team_invite_link(uuid, text) from public, anon;
grant execute on function public.create_founder_team_invite_link(uuid, text) to authenticated;

-- Einen offenen Link zurueckziehen (jedes Mitglied des Teams).
create function public.revoke_founder_team_invite_link(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select team_id into v_team from public.founder_team_invite_links where id = p_link_id for update;
  if v_team is null or not public.is_current_user_founder_team_member(v_team) then
    raise exception 'invitation_target_forbidden' using errcode = '42501';
  end if;
  update public.founder_team_invite_links set revoked_at = pg_catalog.now()
  where id = p_link_id and claimed_at is null and revoked_at is null;
end;
$$;
revoke all on function public.revoke_founder_team_invite_link(uuid) from public, anon;
grant execute on function public.revoke_founder_team_invite_link(uuid) to authenticated;

-- Vorschau fuer die Seite des Links - auch ohne Anmeldung, damit man sieht, wer einlaedt. Verraet nur Namen und Zustand.
--   open | claimed_by_me | used | expired | revoked | full | own_link | already_member | unverified | unavailable
create function public.get_founder_team_invite_link_preview(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v public.founder_team_invite_links%rowtype;
  v_state text;
begin
  select * into v from public.founder_team_invite_links where token_hash = public.founder_team_invite_link_hash(p_token);
  if not found then
    return jsonb_build_object('state', 'unavailable');
  end if;
  v_state := case
    when v.claimed_at is not null and v_uid is not null and v.claimed_by_user_id = v_uid then 'claimed_by_me'
    when v.claimed_at is not null then 'used'
    when v.revoked_at is not null then 'revoked'
    when v.expires_at <= pg_catalog.now() then 'expired'
    when v_uid is not null and v_uid = v.created_by_user_id then 'own_link'
    when v_uid is not null and not public.current_user_email_verified() then 'unverified'
    when v_uid is not null and exists (select 1 from public.founder_team_members m where m.team_id = v.team_id and m.user_id = v_uid) then 'already_member'
    when (select count(*) from public.founder_team_members m where m.team_id = v.team_id) >= 4 then 'full'
    else 'open'
  end;
  -- Ein verbrauchter, zurueckgezogener oder abgelaufener Link nennt keine Namen mehr.
  if v_state in ('used', 'revoked', 'expired') then
    return jsonb_build_object('state', v_state);
  end if;
  return jsonb_build_object(
    'state', v_state,
    'team_id', case when v_state in ('already_member', 'own_link') then v.team_id end,
    'invitation_id', case when v_state = 'claimed_by_me' then v.invitation_id end,
    'inviter_name', (select nullif(btrim(pc.display_name), '') from public.person_core pc where pc.user_id = v.created_by_user_id),
    'team_name', (select nullif(btrim(t.name), '') from public.founder_teams t where t.id = v.team_id),
    'expires_at', v.expires_at
  );
end;
$$;
revoke all on function public.get_founder_team_invite_link_preview(text) from public;
grant execute on function public.get_founder_team_invite_link_preview(text) to anon, authenticated;

-- Einloesen: aus dem Link wird eine Einladung an die Adresse dieses Kontos. Angenommen wird danach im Beitrittsdialog.
create function public.claim_founder_team_invite_link(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
  v public.founder_team_invite_links%rowtype;
  v_team public.founder_teams%rowtype;
  v_inviter_email text;
  v_inviter_name text;
  v_invitation uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_email = '' then
    raise exception 'invitation_email_mismatch' using errcode = '42501';
  end if;
  -- Wie bei jeder Einladung: nur mit bestaetigter Adresse (an sie wird die Einladung gebunden).
  if not public.current_user_email_verified() then
    raise exception 'email_not_verified' using errcode = '42501';
  end if;
  select * into v from public.founder_team_invite_links where token_hash = public.founder_team_invite_link_hash(p_token) for update;
  if not found then
    raise exception 'invalid_token' using errcode = '22023';
  end if;
  -- Zweimal abgeschickt: dieselbe Person bekommt dieselbe Einladung.
  if v.claimed_at is not null then
    if v.claimed_by_user_id = v_uid and v.invitation_id is not null then
      return v.invitation_id;
    end if;
    raise exception 'invite_link_used' using errcode = '42501';
  end if;
  if v.revoked_at is not null then
    raise exception 'revoked' using errcode = '22023';
  end if;
  if v.expires_at <= pg_catalog.now() then
    raise exception 'expired' using errcode = '22023';
  end if;
  if v.created_by_user_id = v_uid then
    raise exception 'self_invitation_not_allowed' using errcode = '42501';
  end if;
  select * into v_team from public.founder_teams where id = v.team_id for update;
  if exists (select 1 from public.founder_team_members where team_id = v.team_id and user_id = v_uid) then
    raise exception 'already_team_member' using errcode = '22023';
  end if;
  -- Wer den Link angelegt hat, muss noch im Team sein - ein offener Link ist kein Recht fuer sich.
  if not exists (select 1 from public.founder_team_members where team_id = v.team_id and user_id = v.created_by_user_id) then
    raise exception 'invitation_target_forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.founder_team_members where team_id = v.team_id) >= 4 then
    raise exception 'founder_team_member_limit_reached' using errcode = '23514';
  end if;

  select lower(btrim(u.email)) into v_inviter_email from auth.users u where u.id = v.created_by_user_id;
  if v_inviter_email is null or v_inviter_email = '' or v_inviter_email = v_email then
    raise exception 'self_invitation_not_allowed' using errcode = '42501';
  end if;
  v_inviter_name := (select nullif(btrim(pc.display_name), '') from public.person_core pc where pc.user_id = v.created_by_user_id);

  -- Gibt es schon eine offene Einladung derselben Person an diese Adresse fuer dieses Team, gilt die.
  select i.id into v_invitation
  from public.invitations i
  where i.inviter_user_id = v.created_by_user_id
    and lower(btrim(i.invitee_email)) = v_email
    and i.target_founder_team_id = v.team_id
    and i.status in ('sent', 'opened')
    and i.revoked_at is null
    and i.expires_at > pg_catalog.now()
  order by i.created_at desc
  limit 1
  for update;

  if v_invitation is null then
    insert into public.invitations (inviter_user_id, invitee_email, label, inviter_display_name, inviter_email, team_context, token_hash, expires_at, status, target_founder_team_id)
    values (
      v.created_by_user_id, v_email, nullif(btrim(coalesce(v_team.name, '')), ''), v_inviter_name, v_inviter_email, v_team.team_context,
      encode(extensions.digest(extensions.gen_random_bytes(32), 'sha256'), 'hex'),
      pg_catalog.now() + interval '7 days', 'sent', v.team_id
    )
    returning id into v_invitation;
    insert into public.invitation_modules (invitation_id, module) values (v_invitation, 'base') on conflict do nothing;
  end if;

  update public.founder_team_invite_links
  set claimed_by_user_id = v_uid, claimed_at = pg_catalog.now(), invitation_id = v_invitation
  where id = v.id;
  return v_invitation;
end;
$$;
revoke all on function public.claim_founder_team_invite_link(text) from public, anon;
grant execute on function public.claim_founder_team_invite_link(text) to authenticated;

notify pgrst, 'reload schema';
commit;
