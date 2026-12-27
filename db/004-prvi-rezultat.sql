-- Izvjestaj u dva koraka: prvi rezultat vidi se dok pretraga interneta jos traje.
begin;
set local role podudarnost_vlasnik;

-- Radnik javlja da jos radi i, kad ga ima, ostavlja prvi rezultat. Posao ostaje njegov: rok se
-- produljuje, a zakasnjeli radnik (staro izdanje) ne moze ni produljiti ni pregaziti novije.
create function podudarnost.produlji_posao(p_id uuid, p_izdanje integer, p_izvjestaj jsonb default null, p_najdulje interval default '5 minutes') returns boolean
  language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  update podudarnost.provjere set zakljucano_do = now() + p_najdulje,
    izvjestaj = coalesce(p_izvjestaj, izvjestaj), zavrseno = case when p_izvjestaj is null then zavrseno else now() end
    where id = p_id and izdanje = p_izdanje and stanje = 'u-obradi';
  return found;
end $$;
grant execute on function podudarnost.produlji_posao(uuid, integer, jsonb, interval) to podudarnost_radnik;

commit;
