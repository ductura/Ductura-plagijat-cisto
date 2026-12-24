-- Red cekanja, spremljeni izvjestaji i iskljuceni izvori. SAMO LOKALNO, kao 001.
-- Izvjestaj sadrzi polozaje i brojeve, nikad tekst rada ni izvora.
begin;

do $$ begin
  if not exists (select from pg_roles where rolname = 'podudarnost_radnik') then create role podudarnost_radnik nologin; end if;
end $$;
set local role podudarnost_vlasnik;

create table podudarnost.provjere (
  id uuid primary key default gen_random_uuid(),
  ustanova_id uuid not null references podudarnost.ustanove,
  -- Stalna oznaka rada u sustavu koji ga cuva; ne mijenja se kad se promijeni tekst.
  -- Inacica teksta je zasebno, u izvjestaju: otisak teksta koji je provjeren.
  rad_id text not null check (length(rad_id) between 1 and 500),
  -- Provjeru prije predaje vidi samo student.
  prije_predaje boolean not null,
  stanje text not null default 'u-redu' check (stanje in ('u-redu', 'u-obradi', 'gotovo', 'nije-uspjelo')),
  -- Raste pri svakom preuzimanju i promjeni, pa zakasnjeli radnik ne pregazi novije.
  izdanje integer not null default 0,
  pokusaja smallint not null default 0,
  -- Neuspjele provjere zaredom; gotova ih brise.
  neuspjelih integer not null default 0,
  zakljucano_do timestamptz,
  izvjestaj jsonb,
  stvoreno timestamptz not null default now(),
  zavrseno timestamptz,
  unique (ustanova_id, rad_id, prije_predaje),
  check ((stanje = 'u-obradi') = (zakljucano_do is not null)),
  check (stanje <> 'gotovo' or izvjestaj is not null)
);
create index provjere_red on podudarnost.provjere (stvoreno) where stanje in ('u-redu', 'u-obradi');

create table podudarnost.iskljucenja (
  id bigint generated always as identity primary key,
  provjera_id uuid not null references podudarnost.provjere on delete cascade,
  izvor text not null check (length(izvor) between 1 and 40),
  razlog text not null check (length(btrim(razlog)) between 5 and 500),
  iskljucio uuid not null,
  vrijeme timestamptz not null default now(),
  ukinuo uuid,
  ukinuto timestamptz,
  check ((ukinuo is null) = (ukinuto is null))
);
create unique index iskljucenja_vazeca on podudarnost.iskljucenja (provjera_id, izvor) where ukinuto is null;

alter table podudarnost.provjere enable row level security;
alter table podudarnost.iskljucenja enable row level security;
create policy svoja on podudarnost.provjere for select to podudarnost_api
  using (ustanova_id = (select podudarnost.trenutna_ustanova()));
create policy vidljiva_provjera on podudarnost.iskljucenja for select to podudarnost_api
  using (exists (select from podudarnost.provjere p where p.id = provjera_id));

-- Prije predaje student provjerava rad koliko god puta zeli, ali isti rad najvise
-- jednom u 5 minuta, da ponavljanje ne trosi posluzitelj. Nova provjera staje na kraj
-- reda. Dok provjera traje, zahtjev vraca istu. Predani rad se ne mijenja, pa ponovno
-- ide samo neuspjela. Neuspjela je kvar servisa (necitljiva datoteka ima izvjestaj), pa
-- ne trosi razmak, ali samo prva: nakon druge zaredom razmak opet vrijedi. `cekaj` su sekunde do dopustenog zahtjeva; 0 znaci prihvaceno.
create function podudarnost.zatrazi_provjeru(p_rad_id text, p_prije_predaje boolean, out id uuid, out cekaj integer)
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
#variable_conflict use_column
declare v_razmak constant interval := '5 minutes'; v_stanje text; v_stvoreno timestamptz; v_neuspjelih integer;
begin
  if podudarnost.trenutna_ustanova() is null then raise exception 'ustanova nije odabrana' using errcode = '42501'; end if;
  cekaj := 0;
  insert into podudarnost.provjere as p (ustanova_id, rad_id, prije_predaje)
    values (podudarnost.trenutna_ustanova(), p_rad_id, p_prije_predaje)
    on conflict (ustanova_id, rad_id, prije_predaje) do nothing returning p.id into id;
  if id is not null then return; end if;
  -- Zakljucan redak: od vise istodobnih zahtjeva samo jedan pokrece novu provjeru.
  select p.id, p.stanje, p.stvoreno, p.neuspjelih into id, v_stanje, v_stvoreno, v_neuspjelih from podudarnost.provjere p
    where p.ustanova_id = podudarnost.trenutna_ustanova() and p.rad_id = p_rad_id and p.prije_predaje = p_prije_predaje for update;
  if v_stanje = 'nije-uspjelo' or (v_stanje = 'gotovo' and p_prije_predaje) then
    if v_stanje = 'gotovo' or v_neuspjelih > 1 then
      cekaj := greatest(0, ceil(extract(epoch from v_stvoreno + v_razmak - clock_timestamp())))::integer;
    end if;
    if cekaj = 0 then
      update podudarnost.provjere p set stanje = 'u-redu', pokusaja = 0, izdanje = p.izdanje + 1, stvoreno = clock_timestamp()
        where p.id = zatrazi_provjeru.id;
    end if;
  end if;
end $$;

create function podudarnost.vrati_u_red(p_id uuid) returns void
  language sql security definer set search_path = pg_catalog, pg_temp as $$
  update podudarnost.provjere set stanje = 'u-redu', izdanje = izdanje + 1, pokusaja = 0, zakljucano_do = null where id = p_id;
$$;

create function podudarnost.iskljuci_izvor(p_id uuid, p_izvor text, p_razlog text, p_tko uuid) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform from podudarnost.provjere where id = p_id and ustanova_id = podudarnost.trenutna_ustanova()
    and izvjestaj->'izvori' @> jsonb_build_array(jsonb_build_object('id', p_izvor)) for update;
  if not found then return false; end if;
  insert into podudarnost.iskljucenja (provjera_id, izvor, razlog, iskljucio) values (p_id, p_izvor, btrim(p_razlog), p_tko)
    on conflict (provjera_id, izvor) where ukinuto is null do nothing;
  if found then perform podudarnost.vrati_u_red(p_id); end if;
  return true;
end $$;

create function podudarnost.vrati_izvor(p_id uuid, p_izvor text, p_tko uuid) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform from podudarnost.provjere where id = p_id and ustanova_id = podudarnost.trenutna_ustanova() for update;
  if not found then return false; end if;
  update podudarnost.iskljucenja set ukinuo = p_tko, ukinuto = now() where provjera_id = p_id and izvor = p_izvor and ukinuto is null;
  if not found then return false; end if;
  perform podudarnost.vrati_u_red(p_id);
  return true;
end $$;

-- Radnik: sljedeci posao iz reda ili onaj ciji je prethodni radnik zastao.
create function podudarnost.uzmi_posao(p_najdulje interval default '5 minutes')
  returns table (id uuid, ustanova_id uuid, rad_id text, prije_predaje boolean, izdanje integer, iskljuceni text[])
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  update podudarnost.provjere p set stanje = 'nije-uspjelo', neuspjelih = p.neuspjelih + 1, zakljucano_do = null
    where p.stanje = 'u-obradi' and p.zakljucano_do < now() and p.pokusaja >= 3;
  return query
    update podudarnost.provjere p set stanje = 'u-obradi', izdanje = p.izdanje + 1, pokusaja = p.pokusaja + 1, zakljucano_do = now() + p_najdulje
    where p.id = (select q.id from podudarnost.provjere q
      where q.stanje = 'u-redu' or (q.stanje = 'u-obradi' and q.zakljucano_do < now())
      order by q.stvoreno limit 1 for update skip locked)
    returning p.id, p.ustanova_id, p.rad_id, p.prije_predaje, p.izdanje,
      array(select i.izvor from podudarnost.iskljucenja i where i.provjera_id = p.id and i.ukinuto is null);
end $$;

-- Bez izvjestaja posao ide natrag u red, a nakon treceg pokusaja staje.
create function podudarnost.zavrsi_posao(p_id uuid, p_izdanje integer, p_izvjestaj jsonb) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  update podudarnost.provjere set zakljucano_do = null,
    stanje = case when p_izvjestaj is not null then 'gotovo' when pokusaja >= 3 then 'nije-uspjelo' else 'u-redu' end,
    neuspjelih = case when p_izvjestaj is not null then 0 when pokusaja >= 3 then neuspjelih + 1 else neuspjelih end,
    izvjestaj = coalesce(p_izvjestaj, izvjestaj), zavrseno = case when p_izvjestaj is null then zavrseno else now() end
    where id = p_id and izdanje = p_izdanje and stanje = 'u-obradi';
  return found;
end $$;

-- S radom odlaze i njegove provjere, i prije rada: brisanje tako ceka upis koji je u
-- tijeku (`drzi_posao`), a radnik koji jos racuna vise nema posao pa rad ne vraca u zbirku.
create or replace function podudarnost.ukloni(p_id bigint, p_radnja text) returns void
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  delete from podudarnost.provjere p using podudarnost.dokumenti d
    where d.id = p_id and d.vrsta = 'predani-rad' and p.ustanova_id = d.ustanova_id and p.rad_id = d.vanjski_id;
  insert into podudarnost.revizija (ustanova_id, vanjski_id, radnja, otisaka)
    select d.ustanova_id, d.vanjski_id, p_radnja, (select count(*) from podudarnost.otisci o where o.dokument_id = d.id)
    from podudarnost.dokumenti d where d.id = p_id;
  delete from podudarnost.dokumenti where id = p_id;
end $$;

-- Brise rad iz zbirke i sve njegove provjere, i kad rad nije u zbirci.
create or replace function podudarnost.obrisi_rad(p_vrsta text, p_vanjski_id text) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint; v_bilo boolean := false;
begin
  if p_vrsta = 'predani-rad' then
    delete from podudarnost.provjere where ustanova_id = podudarnost.trenutna_ustanova() and rad_id = p_vanjski_id;
    v_bilo := found;
  end if;
  select id into v_id from podudarnost.dokumenti
    where ustanova_id = podudarnost.trenutna_ustanova() and vrsta = p_vrsta and vanjski_id = p_vanjski_id for update;
  if v_id is null then return v_bilo; end if;
  perform podudarnost.ukloni(v_id, 'brisanje-zahtjev');
  return true;
end $$;

-- Posao jos vrijedi i do kraja transakcije ga nitko ne moze obrisati.
create function podudarnost.drzi_posao(p_id uuid, p_izdanje integer) returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform from podudarnost.provjere where id = p_id and ustanova_id = podudarnost.trenutna_ustanova()
    and izdanje = p_izdanje and stanje = 'u-obradi' for share;
  return found;
end $$;

-- Provjere radova koji nisu u zbirci, po istom roku ustanove.
create function podudarnost.obrisi_istekle_provjere() returns integer
  language sql security definer set search_path = pg_catalog, pg_temp as $$
  with x as (delete from podudarnost.provjere p using podudarnost.ustanove u where u.ustanova_id = p.ustanova_id
    and p.stvoreno + make_interval(days => u.rok_dana) <= now()
    and not exists (select from podudarnost.dokumenti d where d.vrsta = 'predani-rad' and d.ustanova_id = p.ustanova_id and d.vanjski_id = p.rad_id)
    returning 1) select count(*)::integer from x;
$$;

-- Oznake pod kojima aplikacija dohvaca tekst, samo za izvore jedne spremljene provjere.
create function podudarnost.oznake_izvora(p_provjera uuid) returns table (id bigint, vanjski_id text, cijeli_tekst bigint) language sql stable security definer
  set search_path = pg_catalog, pg_temp as $$
  select d.id, d.vanjski_id, d.cijeli_tekst from podudarnost.provjere p, jsonb_array_elements(p.izvjestaj->'izvori') i
    join podudarnost.dokumenti d on d.id = (i->>'dokument')::bigint
    where p.id = p_provjera and p.ustanova_id = podudarnost.trenutna_ustanova()
      and (d.ustanova_id is null or d.ustanova_id = p.ustanova_id);
$$;

grant select on podudarnost.provjere, podudarnost.iskljucenja to podudarnost_api;
grant execute on function podudarnost.zatrazi_provjeru(text, boolean), podudarnost.iskljuci_izvor(uuid, text, text, uuid),
  podudarnost.vrati_izvor(uuid, text, uuid), podudarnost.drzi_posao(uuid, integer),
  podudarnost.oznake_izvora(uuid) to podudarnost_api;
grant usage on schema podudarnost to podudarnost_radnik;
grant execute on function podudarnost.uzmi_posao(interval), podudarnost.zavrsi_posao(uuid, integer, jsonb) to podudarnost_radnik;
grant execute on function podudarnost.obrisi_istekle_provjere() to podudarnost_brisanje;

commit;
