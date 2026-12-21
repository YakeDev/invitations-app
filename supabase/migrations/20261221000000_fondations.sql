-- Lisapo : schéma de base (étape 1, fondations)
-- Tables : organisateurs, evenements, chapitres, medias, groupes, invites,
-- reponses, entrees, paiements.
--
-- Principe de sécurité :
--   * chaque organisateur ne voit et ne modifie que ses propres événements
--     (Row Level Security sur toutes les tables) ;
--   * les invités n'ont pas de compte : leur invitation est lue par l'API
--     serveur (clé service_role) à partir de leur jeton, jamais directement
--     depuis le navigateur ;
--   * les jetons sont longs et aléatoires (128 bits), impossibles à deviner.

create extension if not exists pgcrypto with schema extensions;

-- Jeton aléatoire de 22 caractères, utilisable dans une URL (base64url sans « = »).
create or replace function public.nouveau_jeton()
returns text
language sql
volatile
set search_path = ''
as $$
	select translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_');
$$;

-- Met à jour la colonne mis_a_jour_le à chaque modification.
create or replace function public.toucher_mis_a_jour_le()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
	new.mis_a_jour_le = now();
	return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.type_organisateur as enum ('particulier', 'pro');
create type public.type_evenement as enum (
	'mariage', 'dot', 'anniversaire', 'bapteme', 'conference', 'autre'
);
create type public.statut_evenement as enum ('brouillon', 'publie', 'passe');
create type public.type_media as enum ('photo', 'audio');
create type public.moyen_paiement as enum ('mpesa', 'airtel', 'orange', 'carte', 'manuel');
create type public.statut_paiement as enum ('en_attente', 'paye', 'echoue', 'rembourse');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Un organisateur = un compte Supabase Auth (connexion par téléphone ou e-mail).
create table public.organisateurs (
	id uuid primary key references auth.users (id) on delete cascade,
	nom text,
	telephone text,
	email text,
	type public.type_organisateur not null default 'particulier',
	cree_le timestamptz not null default now(),
	mis_a_jour_le timestamptz not null default now()
);

create table public.evenements (
	id uuid primary key default gen_random_uuid(),
	organisateur_id uuid not null references public.organisateurs (id) on delete cascade,
	type public.type_evenement not null,
	titre text not null check (char_length(titre) between 1 and 200),
	-- Adresse publique courte de l'événement (ex. colassins-melanie).
	slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	date_debut timestamptz,
	lieu text,
	latitude double precision,
	longitude double precision,
	theme text not null default 'royal-wax',
	statut public.statut_evenement not null default 'brouillon',
	langue text not null default 'fr',
	-- Programme détaillé, hôtes, etc. : structure libre en attendant l'éditeur.
	details jsonb not null default '{}'::jsonb,
	cree_le timestamptz not null default now(),
	mis_a_jour_le timestamptz not null default now()
);
create index evenements_organisateur_idx on public.evenements (organisateur_id);

create table public.chapitres (
	id uuid primary key default gen_random_uuid(),
	evenement_id uuid not null references public.evenements (id) on delete cascade,
	ordre integer not null default 0,
	titre text,
	texte text,
	photo_id uuid,
	cree_le timestamptz not null default now()
);
create index chapitres_evenement_idx on public.chapitres (evenement_id, ordre);

create table public.medias (
	id uuid primary key default gen_random_uuid(),
	evenement_id uuid not null references public.evenements (id) on delete cascade,
	type public.type_media not null,
	-- Chemin dans le bucket Supabase Storage « medias ».
	chemin text not null,
	taille_octets integer check (taille_octets >= 0),
	cree_le timestamptz not null default now()
);
create index medias_evenement_idx on public.medias (evenement_id);

alter table public.chapitres
	add constraint chapitres_photo_fk
	foreign key (photo_id) references public.medias (id) on delete set null;

create table public.groupes (
	id uuid primary key default gen_random_uuid(),
	evenement_id uuid not null references public.evenements (id) on delete cascade,
	nom text not null,
	mot_personnel text,
	cree_le timestamptz not null default now()
);
create index groupes_evenement_idx on public.groupes (evenement_id);

create table public.invites (
	id uuid primary key default gen_random_uuid(),
	evenement_id uuid not null references public.evenements (id) on delete cascade,
	groupe_id uuid references public.groupes (id) on delete set null,
	nom text not null check (char_length(nom) between 1 and 200),
	telephone text,
	places_autorisees integer not null default 1 check (places_autorisees between 1 and 20),
	jeton text not null unique default public.nouveau_jeton()
		check (char_length(jeton) >= 16),
	mot_personnel text,
	envoye_le timestamptz,
	ouvert_le timestamptz,
	cree_le timestamptz not null default now()
);
create index invites_evenement_idx on public.invites (evenement_id);
-- Retrouver un invité par son numéro dans le lien commun d'un groupe WhatsApp.
create index invites_evenement_telephone_idx on public.invites (evenement_id, telephone);

-- Le RSVP : une réponse par invité, modifiable.
create table public.reponses (
	invite_id uuid primary key references public.invites (id) on delete cascade,
	present boolean not null,
	accompagnants integer not null default 0 check (accompagnants >= 0),
	message text check (char_length(message) <= 1000),
	repondu_le timestamptz not null default now()
);

-- Une ligne par entrée : la clé primaire empêche un second scan du même invité.
create table public.entrees (
	invite_id uuid primary key references public.invites (id) on delete cascade,
	entre_le timestamptz not null default now(),
	scanne_par text
);

create table public.paiements (
	id uuid primary key default gen_random_uuid(),
	evenement_id uuid not null references public.evenements (id) on delete cascade,
	montant_centimes integer not null check (montant_centimes >= 0),
	devise text not null default 'USD',
	moyen public.moyen_paiement not null,
	statut public.statut_paiement not null default 'en_attente',
	reference text,
	cree_le timestamptz not null default now()
);
create index paiements_evenement_idx on public.paiements (evenement_id);

create trigger organisateurs_mis_a_jour_le before update on public.organisateurs
	for each row execute function public.toucher_mis_a_jour_le();
create trigger evenements_mis_a_jour_le before update on public.evenements
	for each row execute function public.toucher_mis_a_jour_le();

-- ---------------------------------------------------------------------------
-- Création automatique du profil organisateur à l'inscription
-- ---------------------------------------------------------------------------

create or replace function public.creer_organisateur()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	insert into public.organisateurs (id, telephone, email, nom)
	values (
		new.id,
		new.phone,
		new.email,
		nullif(new.raw_user_meta_data ->> 'nom', '')
	)
	on conflict (id) do nothing;
	return new;
end;
$$;

create trigger auth_users_creer_organisateur
	after insert on auth.users
	for each row execute function public.creer_organisateur();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

-- Vrai si l'événement appartient à l'utilisateur connecté.
create or replace function public.est_mon_evenement(e_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.evenements e
		where e.id = e_id and e.organisateur_id = (select auth.uid())
	);
$$;

create or replace function public.est_mon_invite(i_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1
		from public.invites i
		join public.evenements e on e.id = i.evenement_id
		where i.id = i_id and e.organisateur_id = (select auth.uid())
	);
$$;

alter table public.organisateurs enable row level security;
alter table public.evenements enable row level security;
alter table public.chapitres enable row level security;
alter table public.medias enable row level security;
alter table public.groupes enable row level security;
alter table public.invites enable row level security;
alter table public.reponses enable row level security;
alter table public.entrees enable row level security;
alter table public.paiements enable row level security;

-- organisateurs : chacun lit et modifie son propre profil (le type pro est
-- réservé à l'administration, voir la colonne protégée plus bas).
create policy "organisateur lit son profil" on public.organisateurs
	for select to authenticated using (id = (select auth.uid()));
create policy "organisateur modifie son profil" on public.organisateurs
	for update to authenticated
	using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.organisateurs from authenticated;
grant update (nom, telephone, email) on public.organisateurs to authenticated;

-- evenements
create policy "organisateur gère ses événements" on public.evenements
	for all to authenticated
	using (organisateur_id = (select auth.uid()))
	with check (organisateur_id = (select auth.uid()));

-- tables rattachées à un événement
create policy "organisateur gère ses chapitres" on public.chapitres
	for all to authenticated
	using (public.est_mon_evenement(evenement_id))
	with check (public.est_mon_evenement(evenement_id));
create policy "organisateur gère ses médias" on public.medias
	for all to authenticated
	using (public.est_mon_evenement(evenement_id))
	with check (public.est_mon_evenement(evenement_id));
create policy "organisateur gère ses groupes" on public.groupes
	for all to authenticated
	using (public.est_mon_evenement(evenement_id))
	with check (public.est_mon_evenement(evenement_id));
create policy "organisateur gère ses invités" on public.invites
	for all to authenticated
	using (public.est_mon_evenement(evenement_id))
	with check (public.est_mon_evenement(evenement_id));

-- Réponses et entrées : écrites par l'API (invités) ou l'écran de scan ;
-- l'organisateur les lit et peut corriger.
create policy "organisateur gère les réponses" on public.reponses
	for all to authenticated
	using (public.est_mon_invite(invite_id))
	with check (public.est_mon_invite(invite_id));
create policy "organisateur gère les entrées" on public.entrees
	for all to authenticated
	using (public.est_mon_invite(invite_id))
	with check (public.est_mon_invite(invite_id));

-- Paiements : lecture seule pour l'organisateur, écriture par le serveur.
create policy "organisateur lit ses paiements" on public.paiements
	for select to authenticated using (public.est_mon_evenement(evenement_id));

-- Aucun accès anonyme direct : les invités passent par l'API serveur.
revoke all on all tables in schema public from anon;
revoke execute on function public.est_mon_evenement(uuid) from anon, public;
revoke execute on function public.est_mon_invite(uuid) from anon, public;
revoke execute on function public.creer_organisateur() from anon, authenticated, public;

-- Temps réel pour le tableau de bord (RSVP) et le scan d'entrée.
do $$
begin
	if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
		alter publication supabase_realtime add table public.reponses, public.entrees;
	end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Vue « Mes événements » : chaque événement avec son nombre d'invités et de
-- confirmations. security_invoker : les règles d'accès des tables s'appliquent.
-- ---------------------------------------------------------------------------

create view public.evenements_resume
with (security_invoker = true)
as
select
	e.id,
	e.type,
	e.titre,
	e.slug,
	e.date_debut,
	e.lieu,
	e.theme,
	e.statut,
	e.cree_le,
	(select count(*) from public.invites i where i.evenement_id = e.id) as nb_invites,
	(
		select count(*)
		from public.invites i
		join public.reponses r on r.invite_id = i.id
		where i.evenement_id = e.id and r.present
	) as nb_confirmes
from public.evenements e;

revoke all on public.evenements_resume from anon;
grant select on public.evenements_resume to authenticated;
