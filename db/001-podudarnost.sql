-- Trajna baza provjere podudarnosti. SAMO LOKALNO: nije migracija proizvoda i
-- ne pokrece se na produkciji bez pravnog misljenja, DPIA i vlasnikove odluke.
--
-- Cuvaju se otisci s tajnim kljucem i polozaji, nikad tekst rada. Kljuc nije u
-- bazi. Svaka ustanova ima svoj kljuc i vidi samo svoje radove; zajednicki su
-- samo javni izvori s dozvolom.
begin;

do $$
declare r text;
begin
  foreach r in array array['podudarnost_vlasnik', 'podudarnost_api', 'podudarnost_uvoz', 'podudarnost_brisanje'] loop
    if not exists (select from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
end $$;

create schema podudarnost authorization podudarnost_vlasnik;
revoke all on schema podudarnost from public;
set local role podudarnost_vlasnik;
alter default privileges in schema podudarnost revoke execute on functions from public;
alter default privileges revoke execute on functions from public;

create table podudarnost.ustanove (
  ustanova_id uuid primary key,
  -- Rok cuvanja odredjuje svaka ustanova. Bez njega se radovi ne upisuju.
  rok_dana integer check (rok_dana between 1 and 36500),
  -- Usporedba s drugim radovima ukljucuje se tek kad ustanova ima pravnu osnovu.
  usporedba_radova boolean not null default false
);

create table podudarnost.dokumenti (
  id bigint generated always as identity primary key,
  vrsta text not null check (vrsta in ('javni-izvor', 'zadana-literatura', 'predani-rad')),
  ustanova_id uuid references podudarnost.ustanove,
  -- Oznaka rada odnosno izvora u sustavu koji ga cuva.
  vanjski_id text not null check (length(vanjski_id) between 1 and 500),
  kljuc_verzija smallint not null check (kljuc_verzija > 0),
  broj_rijeci integer not null check (broj_rijeci > 0),
  -- Otisak cijelog teksta s tajnim kljucem: polozaji vrijede samo za taj tekst.
  cijeli_tekst bigint,
  -- Predani rad: ovo je sve sto nastavnik smije vidjeti o drugom radu uz odlomak.
  student_id uuid,
  kolegij text,
  akademska_godina text check (akademska_godina ~ '^20\d\d\./20\d\d\.$'),
  predano timestamptz,
  -- Javni izvor i literatura.
  naslov text, autori text, godina smallint, poveznica text, licenca text,
  -- Zadana literatura vrijedi samo dok traje kolegij.
  kolegij_do timestamptz check (isfinite(kolegij_do)),
  upisano timestamptz not null default now(),
  unique nulls not distinct (ustanova_id, vrsta, vanjski_id),
  check (vrsta <> 'javni-izvor' or (ustanova_id is null and naslov is not null and licenca is not null and poveznica ~ '^https?://' and student_id is null)),
  check ((vrsta = 'zadana-literatura') = (kolegij_do is not null)),
  check (vrsta <> 'zadana-literatura' or (ustanova_id is not null and naslov is not null and student_id is null)),
  check (vrsta <> 'predani-rad' or (ustanova_id is not null and student_id is not null and kolegij is not null
    and akademska_godina is not null and predano is not null and naslov is null and autori is null))
);

create table podudarnost.otisci (
  otisak bigint not null,
  dokument_id bigint not null references podudarnost.dokumenti on delete cascade,
  polozaj integer not null check (polozaj >= 0),
  rijec_od integer not null check (rijec_od >= 0),
  rijec_do integer not null check (rijec_do > rijec_od)
);
create index otisci_trazenje on podudarnost.otisci (otisak);
create index otisci_dokument on podudarnost.otisci (dokument_id);

create table podudarnost.revizija (
  id bigint generated always as identity primary key,
  ustanova_id uuid,
  vanjski_id text not null,
  radnja text not null check (radnja in ('upis', 'brisanje-istek-roka', 'brisanje-zahtjev')),
  otisaka integer not null,
  vrijeme timestamptz not null default now()
);

create function podudarnost.trenutna_ustanova() returns uuid language sql stable
  set search_path = pg_catalog, pg_temp
  as $$ select nullif(current_setting('app.ustanova_id', true), '')::uuid $$;

alter table podudarnost.ustanove enable row level security;
alter table podudarnost.dokumenti enable row level security;
alter table podudarnost.otisci enable row level security;
alter table podudarnost.revizija enable row level security;
create policy svoja on podudarnost.ustanove for select to podudarnost_api
  using (ustanova_id = (select podudarnost.trenutna_ustanova()));
create policy javno_i_svoje on podudarnost.dokumenti for select to podudarnost_api
  using (vrsta = 'javni-izvor' or (ustanova_id = (select podudarnost.trenutna_ustanova())
    -- Iskljucena usporedba, istekao rok i zavrsen kolegij vrijede odmah, i za ono sto je vec upisano.
    and (vrsta <> 'zadana-literatura' or kolegij_do > now())
    and (vrsta <> 'predani-rad' or predano > (select now() - make_interval(days => u.rok_dana) from podudarnost.ustanove u
      where u.ustanova_id = podudarnost.trenutna_ustanova() and u.usporedba_radova))));
create index dokumenti_kljuc on podudarnost.dokumenti (kljuc_verzija);
-- Vidljivost otiska je vidljivost njegova dokumenta: jedno pravilo na jednom mjestu.
create policy vidljiv_dokument on podudarnost.otisci for select to podudarnost_api
  using (exists (select from podudarnost.dokumenti d where d.id = dokument_id));
create policy svoja on podudarnost.revizija for select to podudarnost_api
  using (ustanova_id = (select podudarnost.trenutna_ustanova()));

-- Pisanje ide samo kroz funkcije ispod; nijedna uloga nema insert, update ni delete.
create function podudarnost.upisi(
  p_vrsta text, p_ustanova uuid, p_vanjski_id text, p_kljuc_verzija smallint, p_broj_rijeci integer, p jsonb,
  p_otisci bigint[], p_polozaji integer[], p_od integer[], p_do integer[]
) returns bigint language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint;
begin
  if cardinality(p_otisci) = 0 or cardinality(p_otisci) <> cardinality(p_polozaji)
    or cardinality(p_od) <> cardinality(p_polozaji) or cardinality(p_do) <> cardinality(p_polozaji) then
    raise exception 'neispravni otisci' using errcode = '22023';
  end if;
  insert into podudarnost.dokumenti (vrsta, ustanova_id, vanjski_id, kljuc_verzija, broj_rijeci, student_id, kolegij,
    akademska_godina, predano, naslov, autori, godina, poveznica, licenca, kolegij_do, cijeli_tekst)
  values (p_vrsta, p_ustanova, p_vanjski_id, p_kljuc_verzija, p_broj_rijeci, (p->>'student_id')::uuid, p->>'kolegij',
    p->>'akademska_godina', (p->>'predano')::timestamptz, p->>'naslov', p->>'autori', (p->>'godina')::smallint, p->>'poveznica', p->>'licenca', (p->>'kolegij_do')::timestamptz, (p->>'cijeli_tekst')::bigint)
  returning id into v_id;
  insert into podudarnost.otisci select o, v_id, x, a, b from unnest(p_otisci, p_polozaji, p_od, p_do) as t (o, x, a, b);
  insert into podudarnost.revizija (ustanova_id, vanjski_id, radnja, otisaka) values (p_ustanova, p_vanjski_id, 'upis', cardinality(p_otisci));
  return v_id;
end $$;

create function podudarnost.upisi_rad(
  p_vrsta text, p_vanjski_id text, p_kljuc_verzija smallint, p_broj_rijeci integer, p jsonb,
  p_otisci bigint[], p_polozaji integer[], p_od integer[], p_do integer[]
) returns bigint language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u podudarnost.ustanove;
begin
  select * into u from podudarnost.ustanove where ustanova_id = podudarnost.trenutna_ustanova();
  if not found then raise exception 'ustanova nije odabrana' using errcode = '42501'; end if;
  if p_vrsta not in ('zadana-literatura', 'predani-rad') then raise exception 'nedopustena vrsta' using errcode = '42501'; end if;
  if p_vrsta = 'predani-rad' and not u.usporedba_radova then raise exception 'usporedba radova nije ukljucena' using errcode = '42501'; end if;
  if p_vrsta = 'predani-rad' and u.rok_dana is null then raise exception 'rok cuvanja nije odredjen' using errcode = '42501'; end if;
  if p_vrsta = 'zadana-literatura' and coalesce((p->>'kolegij_do')::timestamptz <= now(), true) then
    raise exception 'kolegij ne traje' using errcode = '42501';
  end if;
  return podudarnost.upisi(p_vrsta, u.ustanova_id, p_vanjski_id, p_kljuc_verzija, p_broj_rijeci, p, p_otisci, p_polozaji, p_od, p_do);
end $$;

create function podudarnost.upisi_javni_izvor(
  p_vanjski_id text, p_kljuc_verzija smallint, p_broj_rijeci integer, p jsonb,
  p_otisci bigint[], p_polozaji integer[], p_od integer[], p_do integer[]
) returns bigint language sql security definer set search_path = pg_catalog, pg_temp as $$
  select podudarnost.upisi('javni-izvor', null, p_vanjski_id, p_kljuc_verzija, p_broj_rijeci, p, p_otisci, p_polozaji, p_od, p_do);
$$;

create function podudarnost.ukloni(p_id bigint, p_radnja text) returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  insert into podudarnost.revizija (ustanova_id, vanjski_id, radnja, otisaka)
    select d.ustanova_id, d.vanjski_id, p_radnja, (select count(*) from podudarnost.otisci o where o.dokument_id = d.id)
    from podudarnost.dokumenti d where d.id = p_id;
  delete from podudarnost.dokumenti where id = p_id;
end $$;

-- Brisanje na zahtjev, samo unutar ustanove. Vraca je li nesto obrisano.
create function podudarnost.obrisi_rad(p_vrsta text, p_vanjski_id text) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint;
begin
  select id into v_id from podudarnost.dokumenti
    where ustanova_id = podudarnost.trenutna_ustanova() and vrsta = p_vrsta and vanjski_id = p_vanjski_id for update;
  if v_id is null then return false; end if;
  perform podudarnost.ukloni(v_id, 'brisanje-zahtjev');
  return true;
end $$;

-- Javni izvor koji je povucen ili je izgubio dozvolu.
create function podudarnost.obrisi_javni_izvor(p_vanjski_id text) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint;
begin
  select id into v_id from podudarnost.dokumenti where vrsta = 'javni-izvor' and vanjski_id = p_vanjski_id for update;
  if v_id is null then return false; end if;
  perform podudarnost.ukloni(v_id, 'brisanje-zahtjev');
  return true;
end $$;

-- Rok se racuna iz trenutacne postavke ustanove, pa promjena roka vrijedi odmah.
-- Rad ustanove koja je izbrisala svoj rok ceka novu odluku i ne brise se sam.
-- Zadana literatura brise se kad zavrsi kolegij, bez obzira na rok ustanove.
create function podudarnost.obrisi_istekle(p_najvise integer default 1000) returns integer
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint; n integer := 0;
begin
  for v_id in select d.id from podudarnost.dokumenti d join podudarnost.ustanove u using (ustanova_id)
    where d.kolegij_do <= now() or (d.vrsta = 'predani-rad' and d.predano + make_interval(days => u.rok_dana) <= now())
    order by coalesce(d.kolegij_do, d.predano) limit p_najvise for update of d skip locked
  loop
    perform podudarnost.ukloni(v_id, 'brisanje-istek-roka');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Oznake studenta i rada aplikacija ne cita iz tablice. Dobiva samo odgovor koji treba:
-- koji su dokumenti radovi s ovim oznakama i koji su od istog studenta.
create function podudarnost.dokumenti_radova(p_oznake text[]) returns setof bigint language sql stable security definer
  set search_path = pg_catalog, pg_temp as $$
  select id from podudarnost.dokumenti
    where ustanova_id = podudarnost.trenutna_ustanova() and vrsta = 'predani-rad' and vanjski_id = any(p_oznake);
$$;
create function podudarnost.radovi_studenta(p_student uuid, p_dokumenti bigint[]) returns setof bigint language sql stable security definer
  set search_path = pg_catalog, pg_temp as $$
  select id from podudarnost.dokumenti
    where ustanova_id = podudarnost.trenutna_ustanova() and student_id = p_student and id = any(p_dokumenti);
$$;

grant usage on schema podudarnost to podudarnost_api, podudarnost_uvoz, podudarnost_brisanje;
grant select on podudarnost.ustanove, podudarnost.otisci to podudarnost_api;
-- Bez student_id i vanjski_id.
grant select (id, vrsta, ustanova_id, kljuc_verzija, broj_rijeci, kolegij, akademska_godina, predano, naslov, autori, godina,
  poveznica, licenca, kolegij_do, upisano) on podudarnost.dokumenti to podudarnost_api;
grant select (id, ustanova_id, radnja, otisaka, vrijeme) on podudarnost.revizija to podudarnost_api;
grant execute on function podudarnost.trenutna_ustanova(), podudarnost.obrisi_rad(text, text),
  podudarnost.dokumenti_radova(text[]), podudarnost.radovi_studenta(uuid, bigint[]),
  podudarnost.upisi_rad(text, text, smallint, integer, jsonb, bigint[], integer[], integer[], integer[]) to podudarnost_api;
grant execute on function podudarnost.obrisi_javni_izvor(text),
  podudarnost.upisi_javni_izvor(text, smallint, integer, jsonb, bigint[], integer[], integer[], integer[]) to podudarnost_uvoz;
grant execute on function podudarnost.obrisi_istekle(integer) to podudarnost_brisanje;

commit;
