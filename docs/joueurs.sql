-- Ivory Guys : la table des comptes (krikas, skins, missions). À coller dans Supabase, SQL Editor, puis « Run ».
create table if not exists public.joueurs (
  id   text primary key,               -- empreinte du code secret, jamais le code lui-même
  data jsonb not null,
  rev  integer not null default 0,
  maj  timestamptz not null default now()
);
alter table public.joueurs enable row level security;       -- fermée à tout le monde…
revoke all on public.joueurs from anon, authenticated;
grant select, insert, update on public.joueurs to service_role; -- …sauf au serveur du jeu
