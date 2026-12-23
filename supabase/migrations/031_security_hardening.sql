-- 031 — Durcissement sécurité (audit du 2026-12-23)
--  1. Un joueur ne peut plus se donner le rôle admin
--  2. Scores (tastings, session_players) écrits uniquement par calculate_session_scores
--     + réponses figées une fois la fiche notée
--  3. calculate_session_scores réservé aux joueurs de la session (plus de révélation forcée par un inconnu)
--  4. get_hint : réservé aux joueurs d'une session en cours, 2 aides max par rubrique, aides comptées côté serveur
--  5. Sessions et joueurs modifiables seulement par les joueurs de la session / le chef / l'organisateur
--  6. search_path fixé sur toutes les fonctions SECURITY DEFINER
--  7. admin_list_profiles() : e-mails réservés aux admins (le masquage de la colonne suit en 032)

-- ─── Helpers ────────────────────────────────────────────────────────────────
create or replace function public.is_admin()
returns boolean as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$ language sql stable security definer set search_path = public;

create or replace function public.is_session_member(p_session_id uuid)
returns boolean as $$
  select exists(select 1 from public.session_players where session_id = p_session_id and user_id = auth.uid());
$$ language sql stable security definer set search_path = public;

-- Joueur d'une des bouteilles de la soirée, ou organisateur de la soirée
create or replace function public.is_evening_member(p_evening_id uuid)
returns boolean as $$
  select p_evening_id is not null and (
    exists(select 1 from public.session_players sp join public.sessions s on s.id = sp.session_id
           where s.evening_id = p_evening_id and sp.user_id = auth.uid())
    or exists(select 1 from public.evenings where id = p_evening_id and chef_id = auth.uid())
  );
$$ language sql stable security definer set search_path = public;

-- ─── 1. profiles : rôle protégé ─────────────────────────────────────────────
create or replace function public.protect_profile_role()
returns trigger as $$
begin
  -- Seules les requêtes venant de l'app (rôles anon/authenticated) sont filtrées ;
  -- les fonctions SECURITY DEFINER, le service role et le dashboard passent.
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.role := 'player';
    elsif new.role is distinct from old.role then
      new.role := old.role;
    end if;
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before insert or update on public.profiles
  for each row execute function public.protect_profile_role();

drop policy if exists "Profiles updatable by owner" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Liste complète (avec e-mails) pour les pages admin
create or replace function public.admin_list_profiles()
returns table (id uuid, email text, role text, display_name text, avatar text, created_at timestamptz)
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux admins' using errcode = '42501';
  end if;
  return query
    select p.id, coalesce(nullif(p.email, ''), u.email::text), p.role, p.display_name, p.avatar, p.created_at
    from public.profiles p
    left join auth.users u on u.id = p.id;
end;
$$ language plpgsql stable security definer set search_path = public;

revoke execute on function public.admin_list_profiles() from public, anon;
grant execute on function public.admin_list_profiles() to authenticated;

-- ─── 2. Scores protégés ─────────────────────────────────────────────────────
create or replace function public.protect_tasting_scores()
returns trigger as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.pts_robe := 0; new.pts_aromes := 0; new.pts_bouche := 0; new.pts_prix := 0;
      new.pts_millesime := 0; new.pts_cepage := 0; new.pts_region := 0; new.pts_elevage := 0;
      new.total_points := 0;
    else
      new.pts_robe := old.pts_robe; new.pts_aromes := old.pts_aromes; new.pts_bouche := old.pts_bouche;
      new.pts_prix := old.pts_prix; new.pts_millesime := old.pts_millesime; new.pts_cepage := old.pts_cepage;
      new.pts_region := old.pts_region; new.pts_elevage := old.pts_elevage; new.total_points := old.total_points;
      new.session_id := old.session_id; new.user_id := old.user_id;
      -- Fiche déjà notée (pts_robe vaut toujours 200 ou 500 après calcul) : réponses figées
      if old.pts_robe > 0 then
        new.robe := old.robe; new.aromes := old.aromes; new.bouche := old.bouche;
        new.prix_estime := old.prix_estime; new.millesime_estime := old.millesime_estime;
        new.cepage_guess := old.cepage_guess; new.region_guess := old.region_guess;
        new.elevage_guess := old.elevage_guess; new.hints_used := old.hints_used;
      end if;
    end if;
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists protect_tasting_scores on public.tastings;
create trigger protect_tasting_scores
  before insert or update on public.tastings
  for each row execute function public.protect_tasting_scores();

create or replace function public.protect_player_points()
returns trigger as $$
declare
  v_evening uuid;
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.points_session := 0;
      new.votes_received := 0;
      -- Bouteille suivante d'une soirée : le cumul est recalculé depuis la base, pas recopié du client
      select evening_id into v_evening from public.sessions where id = new.session_id;
      if v_evening is null then
        new.points_evening := 0;
      else
        select coalesce(sum(sp.points_session), 0) into new.points_evening
        from public.session_players sp
        join public.sessions s on s.id = sp.session_id
        where sp.user_id = new.user_id and s.evening_id = v_evening;
      end if;
    else
      new.points_session := old.points_session;
      new.points_evening := old.points_evening;
      new.votes_received := old.votes_received;
      new.session_id := old.session_id;
      new.user_id := old.user_id;
    end if;
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists protect_player_points on public.session_players;
create trigger protect_player_points
  before insert or update on public.session_players
  for each row execute function public.protect_player_points();

-- ─── 4. Journal des aides ───────────────────────────────────────────────────
create table if not exists public.hint_log (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  section     text not null,
  created_at  timestamptz not null default now()
);
create index if not exists hint_log_session_user on public.hint_log(session_id, user_id);
alter table public.hint_log enable row level security;
-- Aucune policy : lu et écrit uniquement par get_hint / calculate_session_scores (SECURITY DEFINER)

create or replace function public.get_hint(
  p_wine_id            uuid,
  p_section            text,
  p_all_options        text[],
  p_already_eliminated text[]
)
returns text[] as $$
declare
  v_notes   public.grappiste_notes%rowtype;
  v_session uuid;
  v_correct text[];
  v_wrong   text[];
  v_count   int;
  v_result  text[];
begin
  -- Le joueur doit être dans une session en cours sur ce vin
  select s.id into v_session
  from public.sessions s
  join public.session_players sp on sp.session_id = s.id
  where s.wine_id = p_wine_id and sp.user_id = auth.uid() and s.status <> 'revealed'
  order by s.created_at desc
  limit 1;
  if v_session is null then return array[]::text[]; end if;

  -- 2 aides max par rubrique (même limite que l'app)
  if (select count(*) from public.hint_log
      where session_id = v_session and user_id = auth.uid() and section = p_section) >= 2 then
    return array[]::text[];
  end if;

  select * into v_notes from public.grappiste_notes where wine_id = p_wine_id;
  if not found then return array[]::text[]; end if;

  case p_section
    when 'aromes' then
      v_correct := array(select jsonb_array_elements_text(v_notes.aromes_officiels));
    when 'cepage' then
      v_correct := array[v_notes.cepage];
    when 'region' then
      v_correct := array[v_notes.region];
    when 'prix' then
      v_correct := array[v_notes.prix_chf];
    else
      return array[]::text[];
  end case;

  -- L'aide est comptée (malus de 300 pts appliqué au calcul, même si le client ne la déclare pas)
  insert into public.hint_log (session_id, user_id, section) values (v_session, auth.uid(), p_section);

  select array_agg(opt) into v_wrong
  from unnest(p_all_options) as opt
  where (v_correct is null or opt != all(v_correct))
    and (p_already_eliminated is null or opt != all(p_already_eliminated));

  if v_wrong is null or array_length(v_wrong, 1) = 0 then
    return array[]::text[];
  end if;

  v_count := greatest(1, ceil(array_length(v_wrong, 1)::numeric / 3)::int);

  select array_agg(opt) into v_result
  from (
    select opt from unnest(v_wrong) as opt
    order by random()
    limit v_count
  ) sub;

  return coalesce(v_result, array[]::text[]);
end;
$$ language plpgsql security definer set search_path = public;

revoke execute on function public.get_hint(uuid, text, text[], text[]) from public, anon;
grant execute on function public.get_hint(uuid, text, text[], text[]) to authenticated;

-- ─── 3. calculate_session_scores ────────────────────────────────────────────
create or replace function public.calculate_session_scores(p_session_id uuid)
returns void as $$
declare
  v_wine          public.wines%rowtype;
  v_notes         public.grappiste_notes%rowtype;
  v_tasting       public.tastings%rowtype;
  v_arome         text;
  v_arome_count   int;
  v_total_players int;
  v_pts_aromes    int;
  v_pts_prix      int;
  v_pts_mil       int;
  v_diff_prix     numeric;
  v_diff_mil      int;
  v_total         int;
  v_bouche_scale  text[];
  v_bouche_dist   int;
  v_pts_bouche    int;
  v_late          boolean;
begin
  -- Réservé aux joueurs de la session, au chef / organisateur et aux admins
  -- (fonction SECURITY DEFINER : current_user = propriétaire, on lit donc le rôle du jeton)
  if coalesce(auth.role(), '') in ('anon', 'authenticated') and not (
    public.is_session_member(p_session_id) or public.can_manage_session(p_session_id) or public.is_admin()
  ) then
    raise exception 'Réservé aux joueurs de la session' using errcode = '42501';
  end if;
  -- Guard : si déjà calculé, seules les fiches arrivées après la révélation restent à noter
  select status = 'revealed' into v_late
  from public.sessions
  where id = p_session_id;

  if v_late and not exists(
    select 1 from public.tastings
    where session_id = p_session_id and pts_robe = 0
  ) then
    return;
  end if;

  select w.* into v_wine
  from public.sessions s
  join public.wines w on w.id = s.wine_id
  where s.id = p_session_id;

  select * into v_notes
  from public.grappiste_notes
  where wine_id = v_wine.id;

  -- Échelle de structure (rouge) / acidité (blanc) — même ordre que WINE_CONTENT côté app
  v_bouche_scale := case v_wine.type
    when 'rouge'     then array['Très léger', 'Léger', 'Souple, équilibré', 'Puissant', 'Très puissant']
    when 'blanc'     then array['Acidité vive', 'Acidité', 'Équilibre', 'Gras', 'Très gras, onctueux']
    when 'rose'      then array['Léger, frais', 'Fruité, équilibré', 'Structuré']
    when 'petillant' then array['Léger, délicat', 'Vif, bulles fines', 'Crémeux, persistant']
  end;

  -- Nombre total de joueurs ayant soumis une dégustation
  select count(*) into v_total_players
  from public.tastings
  where session_id = p_session_id;

  for v_tasting in
    select * from public.tastings
    where session_id = p_session_id and (not v_late or pts_robe = 0)
  loop
    v_total := 0;

    -- 1. ROBE
    if v_tasting.robe = v_notes.robe then
      update public.tastings set pts_robe = 500 where id = v_tasting.id;
      v_total := v_total + 500;
    else
      update public.tastings set pts_robe = 200 where id = v_tasting.id;
      v_total := v_total + 200;
    end if;

    -- 2. ARÔMES — round(nb_AUTRES_même / (total - 1) * 1000) + 200 si officiel
    --    Le joueur ne se compte plus lui-même : en solo, seul le bonus officiel compte
    v_pts_aromes := 0;
    for v_arome in select jsonb_array_elements_text(v_tasting.aromes)
    loop
      select count(*) into v_arome_count
      from public.tastings
      where session_id = p_session_id
        and id <> v_tasting.id
        and aromes @> to_jsonb(v_arome::text);

      if v_total_players > 1 then
        v_pts_aromes := v_pts_aromes
          + round(
              (v_arome_count::float / (v_total_players - 1)) * 1000
            )::int;
      end if;

      if v_notes.aromes_officiels @> to_jsonb(v_arome::text) then
        v_pts_aromes := v_pts_aromes + 200;
      end if;
    end loop;
    update public.tastings set pts_aromes = v_pts_aromes where id = v_tasting.id;
    v_total := v_total + v_pts_aromes;

    -- 3. BOUCHE (500 si juste · 350 si case voisine sur l'échelle · 200 sinon)
    v_bouche_dist := abs(
      array_position(v_bouche_scale, v_tasting.bouche)
      - array_position(v_bouche_scale, v_notes.bouche)
    );
    v_pts_bouche := case
      when v_tasting.bouche = v_notes.bouche then 500
      when v_bouche_dist = 1 then 350
      else 200
    end;
    update public.tastings set pts_bouche = v_pts_bouche where id = v_tasting.id;
    v_total := v_total + v_pts_bouche;

    -- 4. PRIX (500 si exact · −50 pts/CHF · min 0)
    if v_tasting.prix_estime is not null
       and v_notes.prix_exact is not null
       and v_tasting.prix_estime ~ '^[0-9]+(\.[0-9]+)?$'
    then
      v_diff_prix := abs(v_tasting.prix_estime::numeric - v_notes.prix_exact);
      v_pts_prix  := greatest(0, 500 - (round(v_diff_prix) * 50)::int);
    else
      v_pts_prix := 0;
    end if;
    update public.tastings set pts_prix = v_pts_prix where id = v_tasting.id;
    v_total := v_total + v_pts_prix;

    -- 5. MILLÉSIME (500 si exact · −50 pts/année · min 0)
    if v_tasting.millesime_estime is not null and v_notes.millesime is not null then
      v_diff_mil := abs(v_tasting.millesime_estime - v_notes.millesime);
      v_pts_mil  := greatest(0, 500 - (v_diff_mil * 50));
    else
      v_pts_mil := 0;
    end if;
    update public.tastings set pts_millesime = v_pts_mil where id = v_tasting.id;
    v_total := v_total + v_pts_mil;

    -- 6. CÉPAGE
    if lower(v_tasting.cepage_guess) = lower(v_notes.cepage) then
      update public.tastings set pts_cepage = 1500 where id = v_tasting.id;
      v_total := v_total + 1500;
    else
      update public.tastings set pts_cepage = 300 where id = v_tasting.id;
      v_total := v_total + 300;
    end if;

    -- 7. RÉGION
    if lower(v_tasting.region_guess) = lower(v_notes.region) then
      update public.tastings set pts_region = 500 where id = v_tasting.id;
      v_total := v_total + 500;
    else
      update public.tastings set pts_region = 100 where id = v_tasting.id;
      v_total := v_total + 100;
    end if;

    -- 8. ÉLEVAGE
    if v_tasting.elevage_guess = v_notes.elevage then
      update public.tastings set pts_elevage = 500 where id = v_tasting.id;
      v_total := v_total + 500;
    else
      update public.tastings set pts_elevage = 100 where id = v_tasting.id;
      v_total := v_total + 100;
    end if;

    -- 9. MALUS AIDES (−300 pts par aide · min 0 au total)
    v_total := greatest(0, v_total - (greatest(
      v_tasting.hints_used,
      (select count(*)::int from public.hint_log h
       where h.session_id = p_session_id and h.user_id = v_tasting.user_id)
    ) * 300));

    update public.tastings
    set total_points = v_total
    where id = v_tasting.id;

    update public.session_players
    set points_session = v_total
    where session_id = p_session_id and user_id = v_tasting.user_id;

  end loop;

  update public.session_players sp
  set points_evening = (
    select coalesce(sum(sp2.points_session), 0)
    from public.session_players sp2
    join public.sessions s on s.id = sp2.session_id
    where sp2.user_id = sp.user_id
      and s.evening_id = (select evening_id from public.sessions where id = p_session_id)
  )
  where session_id = p_session_id
    and (select evening_id from public.sessions where id = p_session_id) is not null;

  if not v_late then
    update public.wines set revealed = true where id = v_wine.id;
    update public.sessions
    set status = 'revealed', revealed_at = now()
    where id = p_session_id;
  end if;

end;
$$ language plpgsql security definer set search_path = public;

revoke execute on function public.calculate_session_scores(uuid) from public, anon;
grant execute on function public.calculate_session_scores(uuid) to authenticated;

-- ─── 5. sessions / session_players : écriture réservée aux participants ─────
drop policy if exists "Authenticated users can update sessions" on public.sessions;
drop policy if exists "Sessions updatable by authenticated" on public.sessions;
drop policy if exists "Sessions insertable by authenticated" on public.sessions;  -- doublon de "Authenticated users can create sessions"
create policy "Participants can update session"
  on public.sessions for update using (
    chef_id = auth.uid()
    or public.is_session_member(id)
    or public.can_manage_session(id)
    or public.is_admin()
  );

drop policy if exists "Session players updatable by authenticated" on public.session_players;
drop policy if exists "Players can update own session player" on public.session_players;
-- Le vote / chifoumi désigne le chef depuis le téléphone d'un joueur : les joueurs d'une session
-- peuvent modifier les lignes de cette session (les points restent protégés par trigger)
create policy "Session members can update players"
  on public.session_players for update using (
    auth.uid() = user_id
    or public.is_session_member(session_id)
    or public.can_manage_session(session_id)
    or public.is_admin()
  );

drop policy if exists "Session players insertable by authenticated" on public.session_players;
drop policy if exists "Players can join session" on public.session_players;
-- Soi-même, ou (soirée) un joueur/organisateur qui crée la bouteille suivante pour les autres
create policy "Players can join session"
  on public.session_players for insert with check (
    auth.uid() = user_id
    or exists(select 1 from public.sessions s
              where s.id = session_id and public.is_evening_member(s.evening_id))
    or exists(select 1 from public.sessions s where s.id = session_id and s.chef_id = auth.uid())
    or public.is_admin()
  );

-- ─── 6. search_path des fonctions SECURITY DEFINER ──────────────────────────
alter function public.get_project_by_invite_token(text) set search_path = public;
alter function public.get_visible_projects(uuid) set search_path = public;
alter function public.handle_new_user() set search_path = public;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
