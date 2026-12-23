-- 032 — Les e-mails des joueurs ne sont plus lisibles avec la clé publique.
-- À appliquer APRÈS le déploiement du front qui n'utilise plus select('*') sur profiles
-- (sinon « permission denied for column email » sur les anciennes pages).
-- Les admins passent par admin_list_profiles() (migration 031) ; chaque joueur lit son e-mail dans son compte.

revoke select on public.profiles from anon, authenticated;
grant select (id, role, display_name, avatar, created_at, notifications_enabled)
  on public.profiles to anon, authenticated;
