-- Povijesni nacrt. Vrijedi db/001-podudarnost.sql (docs/26).
-- NACRT, nije migracija. Ne pokretati bez vlasnicke odluke.
-- Row level security za provjeru plagijata: svaki upit vezan uz ustanovu
-- iz sesije. Rad jednog fakulteta nikad se ne usporedjuje s radom drugog
-- bez ugovora o zajednickom indeksu.

-- alter table similarity_documents enable row level security;
-- alter table similarity_fingerprints enable row level security;
-- alter table similarity_reports enable row level security;
-- alter table similarity_matches enable row level security;

-- create policy ustanova_vidi_svoje on similarity_documents
--   using (ustanova_id = current_setting('app.ustanova_id')::uuid);

-- create policy otisci_iste_ustanove on similarity_fingerprints
--   using (exists (
--     select 1 from similarity_documents d
--     where d.id = similarity_fingerprints.document_id
--       and d.ustanova_id = current_setting('app.ustanova_id')::uuid
--   ));

-- create policy izvjestaji_iste_ustanove on similarity_reports
--   using (exists (
--     select 1 from similarity_documents d
--     where d.id = similarity_reports.document_id
--       and d.ustanova_id = current_setting('app.ustanova_id')::uuid
--   ));

-- Brisanje po roku cuvanja radi worker s posebnom ulogom, uz revizijski zapis.
-- Zajednicki indeks vise fakulteta trazi zasebnu politiku i ugovore, faza 2.
