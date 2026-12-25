-- Base de l'application. Peut être relancé sans risque : rien n'est effacé.
-- Le schéma « pannes » n'est pas exposé par l'API publique de Supabase. En plus, chaque table a la sécurité par ligne (RLS)
-- activée sans aucune règle d'ouverture : la clé publique du projet ne peut ni lire ni écrire. Seule la fonction « api » y accède.
create schema if not exists pannes;
revoke all on schema pannes from public;

create table if not exists pannes.docs(
  kind text not null, id text not null, rev bigint not null, data json not null,
  author text, updated timestamptz not null default now(), primary key(kind,id));
create unique index if not exists docs_rev on pannes.docs(rev);
create index if not exists docs_no on pannes.docs((data->>'no')) where kind='f';

create table if not exists pannes.tokens(hash text primary key, uid text not null, device text not null, expires timestamptz not null);
create index if not exists tokens_uid on pannes.tokens(uid);
create table if not exists pannes.devices(id text primary key, n integer not null unique);
create table if not exists pannes.fails(k text primary key, n integer not null, t timestamptz not null);

-- Trace écrite par le serveur lui-même : l'application ne peut pas la falsifier.
create table if not exists pannes.journal(
  n bigint generated always as identity primary key, at timestamptz not null default now(),
  uid text not null, device text, kind text not null, id text not null, rev bigint not null, champs text not null);

alter table pannes.docs enable row level security;
alter table pannes.tokens enable row level security;
alter table pannes.devices enable row level security;
alter table pannes.fails enable row level security;
alter table pannes.journal enable row level security;
revoke all on all tables in schema pannes from public;
do $$ declare r text; begin
  foreach r in array array['anon','authenticated'] loop
    if exists(select 1 from pg_roles where rolname=r) then
      execute format('revoke all on schema pannes from %I',r);
      execute format('revoke all on all tables in schema pannes from %I',r);
    end if;
  end loop;
end $$;

-- Photos : dossier privé, sans règle d'ouverture. Absent sur un PostgreSQL de test.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id,name,public) values('pannes-photos','pannes-photos',false) on conflict(id) do update set public=false;
  end if;
end $$;
