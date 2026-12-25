-- ═══════════════════════════════════════════════════════════════════════════
-- LE PLAN DE SAISON — relance 2027, épique 24.
--
-- Une date au plan est un PROJET : un circuit, un jour, un prix et le jour où ce
-- prix change. Elle ne devient un `roulage` que lorsque le pilote dit l'avoir
-- réservée — et les deux ne sont reliés que par le jour, jamais par une clé
-- (AD-21) : retirer l'une n'emporte pas l'autre.
--
-- ⚠ CETTE MIGRATION PASSE EN PREMIER, ET SEULE. L'application n'écrit ici
-- qu'une fois `VITE_PLAN_SYNCHRONISE=oui` posé. L'ordre est :
--   ① cette migration · ② `powersync deploy` · ③ la variable.
-- Dans l'autre sens, la première date écrite arrêterait la file d'envoi entière,
-- chronos et dépenses compris (AD-22).
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists plan_journee (
  id                     uuid primary key,
  pilote_id              uuid not null references pilote(id) on delete cascade,
  date_jour              date not null,
  jours                  integer not null,
  circuit_nom            text not null,
  organisateur_nom       text,
  etat                   text not null,
  prix_centimes          integer,
  prix_jusquau           date,
  prix_ensuite_centimes  integer,
  a_cote_centimes        integer,
  lien                   text,
  note                   text,
  vient_de               text,
  cree_le                timestamptz not null default now(),
  modifie_le             timestamptz not null default now(),
  constraint plan_journee_jours_plausibles check (jours between 1 and 4),
  constraint plan_journee_circuit_non_vide check (length(btrim(circuit_nom)) > 0),
  constraint plan_journee_etat_connu check (etat in ('etude', 'retenue', 'reservee')),
  constraint plan_journee_montants_positifs check (
    coalesce(prix_centimes, 0) >= 0
    and coalesce(prix_ensuite_centimes, 0) >= 0
    and coalesce(a_cote_centimes, 0) >= 0)
);

-- ⚠ AUCUNE UNICITÉ (pilote, jour). Deux dates peuvent se disputer le même samedi
-- — c'est même souvent pour ça qu'on ouvre le plan —, et un 23505 serait écarté
-- définitivement par le connecteur : la date disparaîtrait sans un mot.

comment on table plan_journee is
  'Une date que le pilote envisage, retient ou a réservée. Un projet, pas une '
  'journée vécue : celle-là vit dans roulage, et le jour les relie.';
comment on column plan_journee.prix_centimes is
  'Le prix de la date ENTIÈRE, tous jours compris, en centimes.';
comment on column plan_journee.prix_jusquau is
  'Le dernier jour où ce prix vaut, compris. Ensuite : prix_ensuite_centimes.';
comment on column plan_journee.a_cote_centimes is
  'Ce que la date coûte hors inscription : route, pneus, nuit, repas.';
comment on column plan_journee.vient_de is
  'Par où la date est entrée quand elle n''a pas été tapée : lien, fichier, agenda.';

create index if not exists plan_journee_pilote_id_idx on plan_journee (pilote_id);

alter table plan_journee enable row level security;

drop policy if exists "plan du pilote" on plan_journee;
create policy "plan du pilote" on plan_journee for all
  using (pilote_id = (select auth.uid()))
  with check (pilote_id = (select auth.uid()));

-- Une table absente de la publication ne produit aucun changement dans le flux :
-- elle resterait vide sur le second appareil, sans la moindre erreur.
do $$
declare
  nom_table text;
begin
  foreach nom_table in array array['plan_journee'] loop
    if to_regclass(format('public.%I', nom_table)) is not null
       and not exists (
         select 1 from pg_publication_tables
          where pubname = 'powersync' and schemaname = 'public' and tablename = nom_table)
    then
      execute format('alter publication powersync add table public.%I', nom_table);
    end if;
  end loop;
end $$;
