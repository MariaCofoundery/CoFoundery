-- Fachleute-Profil neu (Etappe B, 25.12.2026 mit Maria).
--
-- Das Profil bekommt, was Vertrauen aufbaut: eine Titelzeile, einen Satz ueber die eigene Arbeit, "Ueber mich",
-- "Was ich mitbringe" (Ausbildung, Weiterbildungen, Erfahrung, Arbeitsweise) und einen eigenen Satz. Alles freiwillig;
-- leere Felder erscheinen nicht. Keine Angaben zu Geschlecht, Herkunft oder Alter, keine Noten.
--
-- Gespeichert wird ueber eine eigene Funktion (save_my_expert_story), damit save_my_expert_profile unveraendert bleibt.
-- Die Lesefunktionen sind aus dem laufenden Stand uebernommen (pg_get_functiondef) und nur um die Felder ergaenzt.
-- Neu in get_expert_profile: platform_team - die Person gehoert zum Team von Made2Found (platform_admins). Das steht
-- offen am Profil, damit niemand eine Fachperson des Hauses fuer eine unabhaengige haelt.

alter table public.advisor_public_profiles
  add column if not exists headline text,
  add column if not exists intro text,
  add column if not exists about text,
  add column if not exists background_education text,
  add column if not exists background_training text,
  add column if not exists background_experience text,
  add column if not exists background_approach text,
  add column if not exists quote text;

alter table public.advisor_public_profiles
  add constraint advisor_public_profiles_story_lengths check (
    coalesce(char_length(headline), 0) <= 90
    and coalesce(char_length(intro), 0) <= 220
    and coalesce(char_length(about), 0) <= 1500
    and coalesce(char_length(background_education), 0) <= 400
    and coalesce(char_length(background_training), 0) <= 400
    and coalesce(char_length(background_experience), 0) <= 400
    and coalesce(char_length(background_approach), 0) <= 400
    and coalesce(char_length(quote), 0) <= 280
  );

create or replace function public.save_my_expert_story(
  p_headline text,
  p_intro text,
  p_about text,
  p_education text,
  p_training text,
  p_experience text,
  p_approach text,
  p_quote text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := public.expert_require_writer(2::smallint);
begin
  update public.advisor_public_profiles set
    headline = nullif(btrim(coalesce(p_headline, '')), ''),
    intro = nullif(btrim(coalesce(p_intro, '')), ''),
    about = nullif(btrim(coalesce(p_about, '')), ''),
    background_education = nullif(btrim(coalesce(p_education, '')), ''),
    background_training = nullif(btrim(coalesce(p_training, '')), ''),
    background_experience = nullif(btrim(coalesce(p_experience, '')), ''),
    background_approach = nullif(btrim(coalesce(p_approach, '')), ''),
    quote = nullif(btrim(coalesce(p_quote, '')), ''),
    updated_at = pg_catalog.now()
  where user_id = v_uid;
  if not found then
    raise exception 'expert_profile_missing' using errcode = '22023';
  end if;
exception
  when check_violation then
    raise exception 'expert_profile_invalid' using errcode = '22023';
end;
$function$;

revoke all on function public.save_my_expert_story(text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.save_my_expert_story(text, text, text, text, text, text, text, text) to authenticated;

CREATE OR REPLACE FUNCTION public.get_expert_profile(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_viewer uuid := auth.uid();
  v_profile public.advisor_public_profiles%rowtype;
  v_reasons text[];
  v_preview boolean;
  v_tier smallint;
begin
  if v_viewer is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_viewer) then
    return null;
  end if;
  select * into v_profile from public.advisor_public_profiles where user_id = p_user;
  if v_profile.user_id is null then
    return null;
  end if;
  v_preview := v_viewer = p_user or public.is_platform_admin();
  v_reasons := public.expert_profile_hidden_reasons(p_user);
  if cardinality(v_reasons) > 0 and not v_preview then
    return null;
  end if;
  v_tier := public.advisor_current_tier(p_user);
  return jsonb_build_object(
    'user_id', p_user,
    'name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = p_user),
                     (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = p_user), ''),
    'photo', exists (select 1 from public.person_core c where c.user_id = p_user and c.photo_visible_to_members),
    'tier', v_tier,
    'topics', to_jsonb(v_profile.topics),
    'helps_with', v_profile.helps_with,
    'languages', to_jsonb(v_profile.languages),
    'headline', v_profile.headline,
    'intro', v_profile.intro,
    'about', v_profile.about,
    'background', jsonb_build_object(
      'education', v_profile.background_education, 'training', v_profile.background_training,
      'experience', v_profile.background_experience, 'approach', v_profile.background_approach
    ),
    'quote', v_profile.quote,
    'platform_team', exists (select 1 from public.platform_admins a where a.user_id = p_user),
    'office_hours', case when v_profile.office_hours then jsonb_build_object(
      'minutes', v_profile.office_minutes, 'rhythm', v_profile.office_rhythm, 'calendar_url', v_profile.calendar_url
    ) end,
    'paused', public.expert_is_paused(p_user),
    'preview', v_preview,
    'hidden_reasons', case when v_preview then to_jsonb(v_reasons) else '[]'::jsonb end,
    'packages', case when v_tier < 3 then '[]'::jsonb else coalesce((
      select jsonb_agg(public.expert_package_version_json(v) - 'review_note' - 'submitted_at' - 'reviewed_at' - 'state'
                       order by p.created_at)
      from public.expert_packages p
      join public.expert_package_versions v on v.package_id = p.id and v.state = 'approved'
      where p.user_id = p_user and not p.offline
    ), '[]'::jsonb) end
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_expert_profile()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_profile public.advisor_public_profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_profile from public.advisor_public_profiles where user_id = v_uid;
  return jsonb_build_object(
    'tier', public.advisor_current_tier(v_uid),
    'terms_ok', exists (
      select 1 from public.consent_events c
      where c.user_id = v_uid and c.kind = 'expert_terms' and c.action = 'granted'
        and c.text_version = public.current_expert_terms_version()
    ),
    'hidden_reasons', to_jsonb(public.expert_profile_hidden_reasons(v_uid)),
    'paused', public.expert_is_paused(v_uid),
    'profile', case when v_profile.user_id is null then null else jsonb_build_object(
      'topics', to_jsonb(v_profile.topics), 'helps_with', v_profile.helps_with, 'languages', to_jsonb(v_profile.languages),
      'office_hours', v_profile.office_hours, 'office_minutes', v_profile.office_minutes,
      'office_rhythm', v_profile.office_rhythm, 'calendar_url', v_profile.calendar_url,
      'headline', v_profile.headline, 'intro', v_profile.intro, 'about', v_profile.about,
      'background_education', v_profile.background_education, 'background_training', v_profile.background_training,
      'background_experience', v_profile.background_experience, 'background_approach', v_profile.background_approach,
      'quote', v_profile.quote,
      'paused_at', v_profile.paused_at, 'pause_until', v_profile.pause_until, 'pause_kind', v_profile.pause_kind,
      'updated_at', v_profile.updated_at
    ) end,
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'offline', p.offline, 'created_at', p.created_at,
        'live', (select public.expert_package_version_json(v) from public.expert_package_versions v
                 where v.package_id = p.id and v.state = 'approved'),
        'open', (select public.expert_package_version_json(v) from public.expert_package_versions v
                 where v.package_id = p.id and v.state in ('draft', 'review', 'returned'))
      ) order by p.created_at)
      from public.expert_packages p where p.user_id = v_uid
    ), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_expert_directory()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_viewer uuid := auth.uid();
begin
  if v_viewer is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', p.user_id,
      'name', public.expert_person_name(p.user_id),
      'photo', exists (select 1 from public.person_core c where c.user_id = p.user_id and c.photo_visible_to_members),
      'tier', public.advisor_current_tier(p.user_id),
      'topics', to_jsonb(p.topics),
      'helps_with', p.helps_with,
      'headline', p.headline,
      'intro', p.intro,
      'office_hours', p.office_hours,
      'has_packages', public.advisor_current_tier(p.user_id) >= 3 and exists (
        select 1 from public.expert_packages k
        join public.expert_package_versions v on v.package_id = k.id and v.state = 'approved'
        where k.user_id = p.user_id and not k.offline)
    ) order by public.expert_person_name(p.user_id))
    from public.advisor_public_profiles p
    where p.user_id <> v_viewer and public.expert_visible_to(p.user_id, v_viewer)
  ), '[]'::jsonb);
end;
$function$;
