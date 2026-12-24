-- Vektori recenica za slicnost po znacenju. SAMO LOKALNO, kao 001.
-- Imaju ih javni izvori, a po odluci vlasnika od 24. 12. 2026. i zadana
-- literatura i predani radovi. Vektor nije otisak s kljucem: iz njega se dio
-- smisla moze naslutiti, pa vrijede ista vidljivost, rok i brisanje kao za rad.
create extension if not exists vector with schema public;
begin;
grant usage on schema public to podudarnost_vlasnik, podudarnost_api, podudarnost_uvoz;
set local role podudarnost_vlasnik;

create table podudarnost.vektori (
  dokument_id bigint not null references podudarnost.dokumenti on delete cascade,
  -- Prepisano iz dokumenta, da javni izvori i radovi ustanova imaju odvojene indekse.
  ustanova_id uuid references podudarnost.ustanove,
  model text not null check (length(model) between 1 and 100),
  pocetak integer not null check (pocetak >= 0),
  kraj integer not null check (kraj > pocetak),
  vektor public.vector(768) not null,
  primary key (dokument_id, pocetak)
);
create index vektori_javni on podudarnost.vektori using hnsw (vektor public.vector_cosine_ops) where ustanova_id is null;
create index vektori_ustanove on podudarnost.vektori using hnsw (vektor public.vector_cosine_ops) where ustanova_id is not null;

alter table podudarnost.vektori enable row level security;
create policy javno_i_svoje on podudarnost.vektori for select to podudarnost_api
  using (ustanova_id is null or (ustanova_id = (select podudarnost.trenutna_ustanova())
    -- Vektor rada vidi se samo dok i rad: isto pravilo za iskljucenu usporedbu i istekao rok.
    and exists (select from podudarnost.dokumenti d where d.id = dokument_id)));

-- Zamjenjuje sve vektore dokumenta, pa ponovni uvoz i novi model ne ostavljaju stare.
create function podudarnost.zamijeni_vektore(p_dokument bigint, p_model text, p_poceci integer[], p_krajevi integer[], p_vektori text[]) returns integer
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare n integer;
begin
  if cardinality(p_vektori) <> cardinality(p_poceci) or cardinality(p_vektori) <> cardinality(p_krajevi) then
    raise exception 'neispravni vektori' using errcode = '22023';
  end if;
  delete from podudarnost.vektori where dokument_id = p_dokument;
  insert into podudarnost.vektori select d.id, d.ustanova_id, p_model, a, b, v::public.vector
    from podudarnost.dokumenti d, unnest(p_poceci, p_krajevi, p_vektori) as t (a, b, v) where d.id = p_dokument;
  get diagnostics n = row_count;
  return n;
end $$;

create function podudarnost.upisi_vektore(p_vanjski_id text, p_model text, p_poceci integer[], p_krajevi integer[], p_vektori text[]) returns integer
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint;
begin
  select id into v_id from podudarnost.dokumenti where vrsta = 'javni-izvor' and vanjski_id = p_vanjski_id for update;
  if v_id is null then raise exception 'nema javnog izvora' using errcode = '42501'; end if;
  return podudarnost.zamijeni_vektore(v_id, p_model, p_poceci, p_krajevi, p_vektori);
end $$;

create function podudarnost.upisi_vektore_rada(p_vrsta text, p_vanjski_id text, p_model text, p_poceci integer[], p_krajevi integer[], p_vektori text[]) returns integer
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare v_id bigint;
begin
  select id into v_id from podudarnost.dokumenti
    where ustanova_id = podudarnost.trenutna_ustanova() and vrsta = p_vrsta and vanjski_id = p_vanjski_id for update;
  if v_id is null then raise exception 'nema rada u ustanovi' using errcode = '42501'; end if;
  return podudarnost.zamijeni_vektore(v_id, p_model, p_poceci, p_krajevi, p_vektori);
end $$;

grant select on podudarnost.vektori to podudarnost_api;
grant execute on function podudarnost.upisi_vektore(text, text, integer[], integer[], text[]) to podudarnost_uvoz;
grant execute on function podudarnost.upisi_vektore_rada(text, text, text, integer[], integer[], text[]) to podudarnost_api;
commit;
