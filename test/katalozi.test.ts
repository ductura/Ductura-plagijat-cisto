import assert from "node:assert/strict";
import { test } from "node:test";
import { RedKataloga, skupiKatalog } from "../src/agent/katalozi.ts";
import { HostOdbio } from "../src/uvoz/mreza.ts";

const SAZETAK = "Izmišljeni sažetak govori o mlinu na rijeci koji je prestao raditi, a zatim nabraja razloge zbog kojih ga nitko nije obnovio. ".repeat(2);
const zapis = (o: string, dan: string, jos = "") => `<record><header><identifier>oai:${o}</identifier><datestamp>${dan}</datestamp></header><metadata><oai_dc:dc><dc:title xml:lang="hrv">Mlin ${o}</dc:title><dc:creator>Horvat, Iva</dc:creator><dc:description xml:lang="hrv">${SAZETAK}</dc:description><dc:description xml:lang="eng">An invented abstract about a mill.</dc:description>${jos}</oai_dc:dc></metadata></record>`;
const odgovor = (z: string, nastavak = "") => `<?xml version="1.0"?><OAI-PMH><ListRecords>${z}<resumptionToken completeListSize="2">${nastavak}</resumptionToken></ListRecords></OAI-PMH>`;
const hrcak = (n: number, dan: string, prava = "") => zapis(`hrcak.srce.hr:${n}`, dan, `<dc:identifier>https://hrcak.srce.hr/${n}</dc:identifier><dc:identifier>https://hrcak.srce.hr/file/${n}0</dc:identifier>${prava}`);
function okolina(odgovori: Record<string, string | Error>) {
  const trazeno: string[] = [], spremljeno: Record<string, [string, string?]> = {};
  return { trazeno, spremljeno, red: new RedKataloga(), stani: () => false, danas: () => "2026-12-27",
    spremnik: { zapamti: (u: string, t: string, _n?: string, l?: string) => { spremljeno[u] = [t, l]; } },
    mreza: () => ({ dohvati: async (u: string) => { trazeno.push(u); const o = odgovori[u.replace(/^.*ListRecords&/, "")]; if (o === undefined) throw new Error(`neocekivano ${u}`); if (o instanceof Error) throw o; return Buffer.from(o); } }) };
}
const CC = "<dc:rights>https://creativecommons.org/licenses/by/4.0/</dc:rights>";

test("Hrcak: svi sazetci i puni tekst, najnoviji prvi, a zatvoren clanak samo sazetkom", async () => {
  const o = okolina({
    "metadataPrefix=oai_dc": odgovor(hrcak(1, "2020-01-01", CC), "t1"), "resumptionToken=t1": odgovor(hrcak(2, "2021-01-01") + hrcak(3, "2021-01-02", "<dc:rights>info:eu-repo/semantics/closedAccess</dc:rights>")),
    "https://hrcak.srce.hr/file/10": "<p>Puni tekst prvog</p>", "https://hrcak.srce.hr/file/20": "<p>Puni tekst drugog</p>",
  });
  await skupiKatalog("hrcak", o);
  assert.deepEqual(Object.keys(o.spremljeno), ["1", "2", "3", "file/20", "file/10"].map((x) => `https://hrcak.srce.hr/${x}`));
  assert.match(o.spremljeno["https://hrcak.srce.hr/1"][0], /^Mlin[^]*obnovio[^]*invented abstract/);
  assert.deepEqual(["1", "2", "file/10"].map((x) => o.spremljeno[`https://hrcak.srce.hr/${x}`][1]), ["CC BY 4.0", undefined, "CC BY 4.0"]);
  const prije = o.trazeno.length;
  await skupiKatalog("hrcak", o);
  assert.equal(o.trazeno.length, prije, "isti dan nema novog prolaza");
});

test("Dabar: samo katalog, nijedna datoteka", async () => {
  const o = okolina({ "metadataPrefix=oai_dc": odgovor(zapis("dabar.srce.hr:ufzg_7", "2020-01-01", "<dc:identifier>urn:nbn:hr:1:2</dc:identifier>")) });
  await skupiKatalog("dabar", o);
  assert.deepEqual([Object.keys(o.spremljeno), o.trazeno.length], [["https://urn.nsk.hr/urn:nbn:hr:1:2"], 1]);
});

test("istekla oznaka nastavlja od zadnjeg dana, a sutradan se traze samo promjene", async () => {
  const istekla = '<OAI-PMH><error code="badResumptionToken">istekla</error></OAI-PMH>', odg: Record<string, string> = { "metadataPrefix=oai_dc": odgovor(zapis("dabar.srce.hr:a_1", "2020-01-01", "<dc:identifier>urn:nbn:hr:1:1</dc:identifier>"), "t1"), "resumptionToken=t1": istekla };
  const o = okolina(odg);
  odg["metadataPrefix=oai_dc&from=2020-01-01"] = odgovor(zapis("dabar.srce.hr:a_1", "2020-01-01", "<dc:identifier>urn:nbn:hr:1:1</dc:identifier>") + zapis("dabar.srce.hr:a_2", "2020-02-01", "<dc:identifier>urn:nbn:hr:1:2</dc:identifier>"));
  await skupiKatalog("dabar", { ...o, stani: () => true });
  await skupiKatalog("dabar", o);
  assert.equal(o.red.brojke().dabar, 2);
  odg["metadataPrefix=oai_dc&from=2026-12-27"] = '<OAI-PMH><error code="noRecordsMatch">nema</error></OAI-PMH>';
  await skupiKatalog("dabar", { ...o, danas: () => "2026-12-28" });
  assert.match(o.trazeno.at(-1)!, /from=2026-12-27$/);
  await skupiKatalog("dabar", { ...o, danas: () => "2026-12-28" });
  assert.equal(o.trazeno.length, 4);
});

test("katalog koji odbije ne dira se ponovno, a nedostupan se proba kasnije", async () => {
  const odbija = okolina({ "metadataPrefix=oai_dc": new HostOdbio("dabar.srce.hr: 403", 403) }), ne = okolina({ "metadataPrefix=oai_dc": new HostOdbio("dabar.srce.hr", 599) });
  for (const o of [odbija, ne]) { await assert.rejects(skupiKatalog("dabar", o)); await skupiKatalog("dabar", o).catch(() => {}); }
  assert.deepEqual([odbija.trazeno.length, ne.trazeno.length], [1, 2]);
});
