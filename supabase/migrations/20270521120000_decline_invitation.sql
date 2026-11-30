-- Freigaben, Schritt 5: Eine Einladung ins Team wirklich ablehnen (statt nur "Nicht jetzt", das sie offen laesst).
--
-- Ablehnen ist KEINE Zustimmung und gibt nichts frei. Die eingeladene Person (angemeldet, bestaetigte Adresse, die eingeladene Adresse)
-- beendet die Einladung. Technisch gilt sie danach wie jede beendete Einladung (`status = 'revoked'`, `revoked_at` gesetzt), damit alle
-- bestehenden Pruefungen sie als nicht mehr offen kennen; `declined_at` unterscheidet "abgelehnt" von "zurueckgezogen", damit die Person
-- beim erneuten Oeffnen des Links "Du hast diese Einladung abgelehnt" liest und nicht "widerrufen". Es entsteht keine Beziehung, kein
-- Teammitglied, keine Freigabe. Wer sich umentscheidet, bittet um eine neue Einladung - eine abgelehnte wird nie von selbst wieder offen.

begin;

alter table public.invitations add column if not exists declined_at timestamptz;

create or replace function public.decline_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_mail text := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
  v_inv public.invitations%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_mail = '' then
    raise exception 'invitation_email_mismatch' using errcode = '42501';
  end if;
  if not public.current_user_email_verified() then
    raise exception 'email_not_verified' using errcode = '42501';
  end if;

  select * into v_inv from public.invitations where id = p_invitation_id for update;
  if not found then
    raise exception 'invalid_token';
  end if;
  if lower(btrim(v_inv.invitee_email)) <> v_mail then
    raise exception 'invitation_email_mismatch' using errcode = '42501';
  end if;
  if v_inv.invitee_user_id is not null and v_inv.invitee_user_id is distinct from v_uid then
    raise exception 'invitation_already_accepted' using errcode = '42501';
  end if;

  -- Schon abgelehnt: nichts zu tun, kein Fehler.
  if v_inv.declined_at is not null then
    return;
  end if;
  if v_inv.status::text = 'accepted' then
    raise exception 'invitation_already_accepted' using errcode = '42501';
  end if;
  if v_inv.status::text = 'revoked' or v_inv.revoked_at is not null then
    raise exception 'revoked';
  end if;
  if v_inv.status::text = 'expired' or v_inv.expires_at < pg_catalog.now() then
    raise exception 'expired';
  end if;
  if v_inv.status::text not in ('sent', 'opened') then
    raise exception 'invalid_invitation_status';
  end if;

  update public.invitations
  set status = 'revoked', revoked_at = pg_catalog.now(), declined_at = pg_catalog.now(), updated_at = pg_catalog.now()
  where id = v_inv.id and status::text in ('sent', 'opened');
end;
$$;
revoke all on function public.decline_invitation(uuid) from public, anon;
grant execute on function public.decline_invitation(uuid) to authenticated;

-- Dasselbe fuer den Weg ueber den Link (Token): der Token findet die Einladung, abgelehnt wird mit denselben Pruefungen.
create or replace function public.decline_invitation_with_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select id into v_id from public.invitations where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'::text), 'hex');
  if v_id is null then
    raise exception 'invalid_token';
  end if;
  perform public.decline_invitation(v_id);
end;
$$;
revoke all on function public.decline_invitation_with_token(text) from public, anon;
grant execute on function public.decline_invitation_with_token(text) to authenticated;

-- Der Entscheidungsbildschirm kennt jetzt auch 'declined'.
create or replace function public.get_invitation_decision_state(p_invitation_id uuid)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare v public.invitations%rowtype; mail text := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into v from public.invitations where id = p_invitation_id;
  if not found then return 'unavailable'; end if;
  if v.status::text = 'accepted' then
    return case when v.invitee_user_id = auth.uid() then 'accepted' else 'unavailable' end;
  end if;
  if mail = '' or lower(btrim(v.invitee_email)) <> mail then return 'unavailable'; end if;
  if v.invitee_user_id is not null and v.invitee_user_id <> auth.uid() then return 'unavailable'; end if;
  if not public.current_user_email_verified() then return 'unverified'; end if;
  if v.declined_at is not null then return 'declined'; end if;
  if v.status::text = 'revoked' or v.revoked_at is not null then return 'revoked'; end if;
  if v.status::text = 'expired' or v.expires_at < now() then return 'expired'; end if;
  if v.status::text in ('sent', 'opened') then return 'pending'; end if;
  return 'unavailable';
end $$;
revoke all on function public.get_invitation_decision_state(uuid) from public, anon;
grant execute on function public.get_invitation_decision_state(uuid) to authenticated;

commit;
