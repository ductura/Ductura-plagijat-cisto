// Stranica izvjestaja u demou: dohvat, cekanje, tema i izvoz.
import { prikaziIzvjestaj } from "./izvjestaj.js";
import { GRESKE, T } from "./tekstovi.js";

const p = new URLSearchParams(location.search), id = p.get("id"), osoba = p.get("osoba") ?? "student";
const korijen = document.getElementById("izvjestaj"), izvoz = document.getElementById("izvoz"), tema = document.getElementById("tema");
const put = `/api/v1/podudarnost/provjere/${encodeURIComponent(id ?? "")}`;

async function zovi(adresa, metoda = "GET", tijelo) {
  const r = await fetch(adresa, { method: metoda, body: tijelo && JSON.stringify(tijelo),
    headers: { "x-demo-osoba": osoba, ...(tijelo && { "content-type": "application/json" }) } }).catch(() => null);
  // Drugi izvjestaj iste osobe jos se otvara: stranica ceka i pokusava sama.
  if (r?.status === 429 && metoda === "GET") {
    await new Promise((d) => setTimeout(d, 1000 * (Number(r.headers.get("retry-after")) || 2)));
    return zovi(adresa);
  }
  if (!r?.ok) throw new Error(GRESKE[r?.status] ?? T.greska);
  return r.json();
}
let zadnji = "";
async function ucitaj() {
  try {
    const x = await zovi(put);
    const potpis = JSON.stringify(x);
    // Isti prvi rezultat ne crta se ponovno, da citatelj ne izgubi mjesto.
    if (potpis !== zadnji) prikaziIzvjestaj(korijen, x, osoba === "nastavnik" ? radnje : null, original);
    zadnji = potpis;
    izvoz.disabled = x.stanje !== "gotovo" || Boolean(x.promijenjen);
    if (x.stanje === "u-redu" || x.stanje === "u-obradi") setTimeout(ucitaj, x.web?.traje ? 5000 : 700);
  } catch (g) {
    zadnji = "";
    const e = Object.assign(document.createElement("p"), { className: "poruka", textContent: g.message });
    e.setAttribute("role", "alert");
    korijen.setAttribute("aria-busy", "false");
    korijen.replaceChildren(e);
  }
}
// Nova kartica: preglednikov prikaz PDF-a otvara se na stranici s odlomkom.
const original = (izvor, sidro) => `${put}/original/${izvor}?${new URLSearchParams({ osoba, dio: sidro.startsWith("page=") ? "pdf" : "stranica" })}#${sidro}`;
const radnje = {
  iskljuci: async (izvor, razlog) => { await zovi(`${put}/iskljucenja`, "POST", { izvor, razlog }); await ucitaj(); },
  vrati: async (izvor) => { await zovi(`${put}/iskljucenja/${izvor}`, "DELETE"); await ucitaj(); },
};

for (const [o, naziv] of [["student", "Student"], ["nastavnik", "Nastavnik"]]) {
  const a = Object.assign(document.createElement("a"), { href: `?${new URLSearchParams({ id: id ?? "", osoba: o })}`, textContent: naziv });
  if (o === osoba) a.setAttribute("aria-current", "page");
  document.getElementById("pogled").append(a);
}
tema.addEventListener("click", () => {
  const svijetla = document.documentElement.dataset.tema !== "svijetla";
  document.documentElement.dataset.tema = svijetla ? "svijetla" : "tamna";
  tema.setAttribute("aria-pressed", String(svijetla));
});
izvoz.addEventListener("click", () => print());
ucitaj();
