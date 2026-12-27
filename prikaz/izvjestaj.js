// Izvjestaj provjere podudarnosti: mjesta i rad lijevo, izvori ili usporedba
// dvaju odlomaka desno. Student i nastavnik dobivaju isti prikaz; nastavnik
// jos moze iskljuciti izvor. Ispis uvijek sadrzi sve.
import { dijeloviTeksta, komadiOdlomka, nalazNa, redoslijed } from "./dijelovi.js";
import { najvaznije, promjene, zapisIzvora, zasto } from "./objasni.js";
import { DIJELOVI, izracunaj, jednakePostavke, prebaci, PREDLOSCI, primijeniPostavke, U_POPISU, ZADANO } from "./postavke.js";
import { DOHVAT, drugaGodina, literaturaOpis, povlacenje, IZUZETO, KATEGORIJE, mjesto, opisPostavki, POPRAVAK, POSTAVKE, postotak, RAZLOZI, recenice, rijeci, T, U_LITERATURI, vrijeme, dan, webOpis, ZNACENJE } from "./tekstovi.js";

/** Element; tekst uvijek ide kao tekst, nikad kao HTML. */
function el(oznaka, svojstva = {}, ...djeca) {
  const e = document.createElement(oznaka);
  for (const [k, v] of Object.entries(svojstva)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, "");
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v);
  }
  e.append(...djeca.flat().filter((d) => d !== null && d !== undefined && d !== false));
  return e;
}
/** Skupina gumba od kojih je odabran jedan. */
function birac(razred, ime, stavke, odaberi) {
  const gumbi = stavke.map(([k, naziv]) => el("button", { type: "button", "aria-pressed": "false", onclick: () => postavi(k) }, naziv));
  const postavi = (k) => { stavke.forEach(([x], n) => gumbi[n].setAttribute("aria-pressed", String(x === k))); odaberi(k); };
  return { e: el("div", { class: `birac ${razred}`, role: "group", "aria-label": ime }, gumbi), postavi };
}
const poruka = (naslov, tekst) => el("div", { class: "poruka", role: "status" }, el("h2", {}, naslov), tekst && el("p", {}, tekst));

function opisIzvora(i) {
  if (i.vrsta === "predani-rad") return [el("h3", {}, i.vlastiti ? T.vlastitiRad : T.drugiRad), el("p", {}, `${i.kolegij}, ${i.akademskaGodina}`)];
  const naslov = i.poveznica && /^https?:\/\//.test(i.poveznica)
    ? el("a", { href: i.poveznica, target: "_blank", rel: "noopener noreferrer" }, i.naslov) : i.naslov;
  return [el("h3", {}, naslov), el("p", {}, [i.autori, i.godina, i.licenca, i.web && `pročitano ${dan(i.web.procitano)}`].filter(Boolean).join(", ")), i.uLiteraturi && el("p", { class: "napomena", title: i.uLiteraturi }, T.uLiteraturi)];
}
const udio = (i) => el("p", { class: "udio" }, i.rijeci > 0 ? `${rijeci(i.rijeci)} u postotku` : "Ne ulazi u postotak");

/** Dok nova provjera traje ili ne uspije, zadnji izracun ostaje, bez polozaja u tekstu. */
function raniji(r) {
  return el("section", { class: "poruka" }, el("h2", {}, `${T.raniji}: ${postotak(r.postotak)}`),
    el("p", {}, `${vrijeme(r.zavrseno)}. ${T.ranijiNapomena}`),
    el("ul", { class: "iskljuceni" }, r.izvori.filter((i) => !i.iskljucen).map((i) => el("li", {}, opisIzvora(i), udio(i)))));
}

/**
 * @param {HTMLElement} korijen
 * @param {object} x odgovor API-ja
 * @param {{ iskljuci: (izvor: string, razlog: string) => Promise<void>, vrati: (izvor: string) => Promise<void> } | null} radnje
 * @param {((izvor: string, sidro: string) => string) | undefined} original adresa izvornika s oznacenim odlomcima
 * @param {typeof ZADANO} [postavke] vrijede samo za ovaj prikaz; nista se ne sprema
 */
export function prikaziIzvjestaj(korijen, x, radnje, original, postavke = ZADANO) {
  const polazni = x;
  x = primijeniPostavke(x, postavke);
  // Dok pretraga traje, iskljucenje bi je prekinulo.
  if (x.web?.traje) radnje = null;
  korijen.setAttribute("aria-busy", String(x.stanje === "u-redu" || x.stanje === "u-obradi"));
  const stanje = x.promijenjen ? T.promijenjen : x.stanje === "nije-uspjelo" ? T.nijeUspjelo : x.stanje !== "gotovo" && !x.web?.traje && T.uTijeku;
  if (stanje) return korijen.replaceChildren(poruka(stanje), ...(x.raniji ? [raniji(x.raniji)] : []));
  if (!x.izvjestaj) return korijen.replaceChildren(poruka(T.nijeProvjeren, RAZLOZI[x.razlogNecitanja]));

  const r = x.izvjestaj, broj = new Map(x.izvori.filter((i) => !i.iskljucen).map((i, n) => [i.id, n + 1]));
  const list = el("article", { class: "list", "aria-label": "Tekst rada" });
  // Slicnosti po znacenju dolaze iza podudaranja: gdje se preklope, prednost ima podudaranje.
  const poZnacenju = (x.znacenje?.nalazi ?? []).map((z) => ({ ...z, kategorija: "znacenje", jednako: [] }));
  const nalazi = [...r.podudaranja, ...poZnacenju];
  const citatBroji = postavke.kategorije.includes("correctly-cited");
  const naziv = (k) => (k === "znacenje" ? ZNACENJE : k === U_POPISU ? U_LITERATURI : KATEGORIJE[k]).naziv;
  const kartice = nalazi.map((p, n) => odlomak(p, n));
  const bez = new Set();
  let odabran = -1;
  for (const k of [...Object.keys(KATEGORIJE), "znacenje"]) korijen.classList.remove(`bez-${k}`);

  /** Nalaz ispod iskljucene kategorije dobiva svoju oznaku, pa se tekst slaze ponovno. */
  function crtaj(iskljucene) {
    list.replaceChildren();
    for (const d of dijeloviTeksta(x.tekst, nalazi, iskljucene)) {
      if (d.podudaranje < 0) { obican(d.pocetak, d.komadi.map((k) => k.tekst).join("")); continue; }
      const n = d.podudaranje, p = nalazi[n], b = broj.get(p.izvorId);
      list.append(el("mark", { "data-n": n, "data-kategorija": p.kategorija, role: "button", tabindex: 0,
        "aria-description": `Izvor ${b}, ${naziv(p.kategorija)}`,
        onclick: () => odaberi(n, false), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); odaberi(n, false); } } },
      el("span", { class: "broj" }, String(b)),
      d.komadi.map((k) => k.jednako ? el("span", { class: "jednako" }, k.tekst) : k.tekst)));
    }
    if (odabran >= 0) dioTeksta(odabran)?.setAttribute("data-odabran", "");
  }

  /** Tekst bez nalaza; izuzeta mjesta u njemu su siva i vidljiva iz popisa. */
  function obican(od, tekst) {
    let i = od;
    const kraj = od + tekst.length, dio = (a, b) => tekst.slice(a - od, b - od);
    r.izuzeto.mjesta.forEach((m, n) => {
      const a = Math.max(i, m.pocetak), b = Math.min(kraj, m.kraj);
      if (a >= b) return;
      list.append(dio(i, a), el("span", { class: "izuzeto", "data-izuzeto": n, tabindex: -1 }, dio(a, b)));
      i = b;
    });
    list.append(dio(i, kraj));
  }

  function izuzeto(vrsta, koliko) {
    const mjesta = r.izuzeto.mjesta.flatMap((m, n) => (m.vrsta === vrsta ? [[m, n]] : []));
    return koliko > 0 && el("details", {}, el("summary", {}, `${IZUZETO[vrsta]}: ${rijeci(koliko)}`),
      el("ul", {}, mjesta.map(([m, n]) => el("li", {}, el("button", { type: "button", class: "odlomak", onclick: () => {
        const u = list.querySelector(`[data-izuzeto="${n}"]`);
        // Mjesto unutar podudaranja nema svoj dio teksta, pa vodi na to podudaranje.
        if (!u) return odaberi(nalazNa(nalazi, m.pocetak, m.kraj, bez), true);
        pogled.postavi("rad");
        u.scrollIntoView({ block: "center" });
        u.focus({ preventScroll: true });
      } }, x.tekst.slice(m.pocetak, m.kraj))))));
  }

  function gdje(p) {
    return [p.kategorija === "znacenje" ? (p.navod ? T.uzNavod : T.bezNavoda) : rijeci(p.rijeci), mjesto(p.mjesta[0]?.mjesto)].filter(Boolean).join(", ");
  }
  function odlomak(p, n) {
    return el("li", { "data-n": n, "data-kategorija": p.kategorija },
      el("button", { type: "button", class: "odlomak", onclick: () => odaberi(n, true) },
        el("span", { class: "oznaka" }, naziv(p.kategorija)),
        el("span", { class: "gdje" }, gdje(p))),
      el("blockquote", {}, p.odlomakIzvora ?? T.bezOdlomka),
      p.kategorija === "uncited" && x.izvori.find((i) => i.id === p.izvorId)?.uLiteraturi && el("p", { class: "napomena" }, T.uLiteraturiBezNavoda));
  }

  const brojac = el("p", { role: "status" }), sadrzaj = el("div", { class: "par" });
  const usporedba = el("section", { class: "usporedba", tabindex: -1, "aria-label": "Usporedba odlomaka" },
    el("div", { class: "red" }, el("button", { type: "button", class: "veza", onclick: natrag }, T.sviIzvori), brojac), sadrzaj,
    el("div", { class: "red" }, el("button", { type: "button", class: "gumb tihi", onclick: () => pomakni(-1) }, T.prethodno), el("button", { type: "button", class: "gumb tihi", onclick: () => pomakni(1) }, T.sljedece)),
    el("button", { type: "button", class: "veza", onclick: () => { pogled.postavi("rad"); doTeksta(odabran).focus({ preventScroll: true }); } }, T.pokazi));

  /** Oznacene su samo rijeci koje su jednake; promijenjena rijec ostaje bez oznake. */
  const izvorni = (p) => p.jednakoIzvora?.length
    ? komadiOdlomka(p.odlomakIzvora, { pocetak: 0, kraj: p.odlomakIzvora.length, jednako: p.jednakoIzvora }).map((k) => k.jednako ? el("span", {}, k.tekst) : k.tekst)
    : el("span", {}, p.odlomakIzvora);

  function usporedi(n) {
    const p = nalazi[n], i = x.izvori.find((y) => y.id === p.izvorId), red = redoslijed(nalazi, bez);
    brojac.textContent = red.includes(n) ? `${red.indexOf(n) + 1} od ${red.length}` : "";
    sadrzaj.replaceChildren(
      el("div", { class: "izvor" }, el("span", { class: "rb", "aria-label": `Izvor ${broj.get(i.id)}` }, String(broj.get(i.id))), el("div", {}, opisIzvora(i))),
      el("p", { class: "red", "data-kategorija": p.kategorija }, el("span", { class: "oznaka" }, naziv(p.kategorija)), el("span", { class: "gdje" }, gdje(p))),
      p.kategorija !== "znacenje" && el("p", { class: "zasto" }, el("strong", {}, `${T.zasto}: `), zasto(x.tekst, p, citatBroji)),
      el("h3", {}, T.uRadu), el("blockquote", { class: "uradu", "data-kategorija": p.kategorija }, komadiOdlomka(x.tekst, p).map((k) => k.jednako ? el("span", { class: "jednako" }, k.tekst) : k.tekst)),
      el("h3", {}, T.uIzvoru), p.odlomakIzvora ? el("blockquote", { class: "uizvoru" }, p.okoIzvora?.prije, izvorni(p), p.okoIzvora?.poslije) : el("p", {}, T.bezOdlomka),
      ...zamjene(p),
      ...(original && (p.sidroIzvora || p.stranicaIzvora) ? [el("a", { class: "gumb", target: "_blank", rel: "noopener", href: original(p.izvorId, p.sidroIzvora ?? `page=${p.stranicaIzvora}`) }, i.web ? T.kopija : `${T.original}, stranica ${p.stranicaIzvora}`)] : []),
      ...(/^[\w.-]+\/\d+\.(?:pdf|html)#/.test(p.kopija ?? "") ? [el("a", { class: "gumb", target: "_blank", rel: "noopener", href: p.kopija }, T.kopija)] : []),
      ...(/^https:\/\//.test(p.adresaMjesta ?? "") ? [el("a", { class: p.kopija || p.sidroIzvora ? "gumb tihi" : "gumb", target: "_blank", rel: "noopener noreferrer", href: p.adresaMjesta }, !original && p.stranicaIzvora ? `${T.naMjestu}, stranica ${p.stranicaIzvora}` : T.naMjestu)] : []),
      ...(i.vrsta === "predani-rad" ? [el("p", {}, T.samoOdlomak)] : []), ...popravak(p, i));
  }
  const ZAMJENA = 12;
  function zamjene(p) {
    const z = p.kategorija === "znacenje" ? [] : (promjene(x.tekst, p) ?? []).filter((y) => y.rad && y.izvor);
    return z.length === 0 ? [] : [el("h3", {}, T.zamijenjeno), el("ul", { class: "zamjene" }, z.slice(0, ZAMJENA).map((y) => el("li", {}, el("span", {}, y.izvor), el("span", { "aria-label": "u radu" }, " → "), el("b", {}, y.rad)))),
      ...(z.length > ZAMJENA ? [el("p", { class: "napomena" }, T.josZamjena(z.length - ZAMJENA))] : [])];
  }
  function popravak(p, i) {
    if (!POPRAVAK[p.kategorija]) return [];
    const zapis = zapisIzvora(i, dan(Date.now())), polje = zapis && el("p", { class: "zapis", tabindex: -1 }, zapis);
    const gumb = zapis && el("button", { type: "button", class: "gumb tihi", onclick: async () => {
      // Bez dopustenja za medjuspremnik tekst ostaje oznacen, pa ga student prenese tipkovnicom.
      getSelection().selectAllChildren(polje);
      await navigator.clipboard?.writeText(zapis).then(() => { gumb.textContent = T.preneseno; }, () => {});
    } }, T.prenesi);
    return [el("details", { class: "popravak" }, el("summary", {}, T.popravak), el("p", {}, POPRAVAK[p.kategorija]),
      zapis && [el("h4", {}, T.zapisIzvora), polje, gumb, el("p", { class: "napomena" }, T.zapisPomoc)])];
  }

  function natrag() {
    // Nalaz iskljucene kategorije nema vidljiv redak, pa fokus ide na izbor dijela.
    const e = bez.has(nalazi[odabran].kategorija) ? izbor.e.querySelector("button") : kartice[odabran].querySelector("button");
    oznaci(-1);
    izbor.postavi(plohe[0][0]);
    e?.focus();
  }
  function pomakni(korak) {
    const red = redoslijed(nalazi, bez), i = red.indexOf(odabran);
    if (red.length === 0) return;
    oznaci(red[(i < 0 ? 0 : i + korak + red.length) % red.length]);
    doTeksta(odabran);
  }

  /** Nalaz ispod drugoga nema svoj dio teksta, pa vodi na onaj koji ga pokriva. */
  function dioTeksta(n) {
    const p = nalazi[n];
    return list.querySelector(`mark[data-n="${n}"]`) ?? list.querySelector(`mark[data-n="${nalazNa(nalazi, p.pocetak, p.pocetak + 1, bez)}"]`);
  }
  function doTeksta(n) {
    const u = dioTeksta(n);
    u.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return u;
  }
  function oznaci(n) {
    for (const e of korijen.querySelectorAll("[data-odabran]")) e.removeAttribute("data-odabran");
    odabran = n;
    panel.classList.toggle("usporedjuje", n >= 0);
    if (n < 0) return;
    usporedi(n);
    for (const e of [dioTeksta(n), ...korijen.querySelectorAll(`[data-n="${n}"]`)]) e.setAttribute("data-odabran", "");
  }
  function odaberi(n, pomakniTekst) {
    if (pomakniTekst) doTeksta(n);
    oznaci(n);
    pogled.postavi("izvori");
    panel.scrollTop = 0;
    usporedba.focus({ preventScroll: true });
  }

  function filtar(k, { naziv, opis }, koliko) {
    return el("label", { class: "filtar", "data-kategorija": k },
      el("input", { type: "checkbox", checked: true, onchange: (e) => { bez[e.target.checked ? "delete" : "add"](k); korijen.classList.toggle(`bez-${k}`, bez.has(k)); crtaj(bez); razmjesti(); } }),
      el("span", {}, el("span", { class: "oznaka" }, naziv), el("small", {}, opis)),
      el("b", {}, koliko));
  }

  /** Nove postavke crtaju izvjestaj ponovno; odabrani element i polozaj ostaju gdje su bili. */
  function promijeni(nove, sidro) {
    const visina = panel.scrollTop, stranica = scrollY;
    prikaziIzvjestaj(korijen, polazni, radnje, original, nove);
    const gumb = [...korijen.querySelectorAll(".plohe button")].find((e) => e.textContent === POSTAVKE.naslov);
    korijen.querySelector(".pogled button:last-child").click();
    gumb.click();
    korijen.querySelector(".panel").scrollTop = visina;
    scrollTo(0, stranica);
    korijen.querySelector(`[data-postavka="${sidro}"]`)?.focus({ preventScroll: true });
  }
  function promijenjeno() {
    return !jednakePostavke(postavke, ZADANO) && el("div", { class: "obavijest", role: "status" }, el("p", {}, `${POSTAVKE.zadani(postotak(polazni.izvjestaj.postotak))} ${opisPostavki(postavke, ZADANO)}`),
      el("button", { type: "button", class: "gumb tihi samo-zaslon", onclick: () => promijeni(ZADANO, "zadano") }, POSTAVKE.vrati));
  }
  function plohaPostavki() {
    const uz = (s) => { const p = izracunaj(polazni, s).postotak; return p === null ? "nema teksta" : postotak(p); };
    const kvacica = (k, nazivK, opis, da, nove) => el("label", { class: "filtar postavka" },
      el("input", { type: "checkbox", checked: da, "data-postavka": k, onchange: () => promijeni(nove, k) }), el("span", {}, nazivK, opis && el("small", {}, opis)), el("b", {}, (da ? POSTAVKE.bez : POSTAVKE.sTim)(uz(nove))));
    const izbornik = (k, natpis, vrijednosti, opis) => el("label", { class: "izbornik" }, el("span", {}, natpis),
      el("select", { "data-postavka": k, onchange: (e) => promijeni({ ...postavke, [k]: Number(e.target.value) }, k) }, vrijednosti.map((v) => el("option", { value: v, selected: postavke[k] === v }, opis(v)))));
    const z = polazni.zaPostavke, imaDio = new Set(z.mjesta.map((m) => m.vrsta)), imaKategoriju = new Set(z.podudaranja.map((p) => p.kategorija)), imaVrstu = [...new Set(z.izvori.map((i) => i.vrstaIzvora))].sort();
    return [
      el("section", {}, el("p", { class: "napomena samo-zaslon" }, POSTAVKE.uvod), el("div", { class: "predlosci", role: "group", "aria-label": "Gotove postavke" }, Object.entries(PREDLOSCI).map(([k, s]) =>
        el("button", { type: "button", "data-postavka": k, "aria-pressed": String(jednakePostavke(s, postavke)), onclick: () => promijeni(s, k) }, el("span", {}, POSTAVKE.predlosci[k][0]), el("b", {}, uz(s)), el("small", {}, POSTAVKE.predlosci[k][1]))))),
      el("fieldset", { class: "filtri" }, el("legend", {}, POSTAVKE.ulazi),
        Object.entries(KATEGORIJE).filter(([k]) => imaKategoriju.has(k)).map(([k, o]) => kvacica(k, o.naziv, null, postavke.kategorije.includes(k), { ...postavke, kategorije: prebaci(postavke.kategorije, k) })),
        DIJELOVI.filter((d) => imaDio.has(d)).map((d) => kvacica(d, POSTAVKE.dijelovi[d], null, postavke.dijelovi.includes(d), { ...postavke, dijelovi: prebaci(postavke.dijelovi, d) }))),
      el("section", {}, izbornik("najmanje", POSTAVKE.najmanje, [8, 10, 15, 20, 30], POSTAVKE.odRijeci), izbornik("najmanjiIzvor", POSTAVKE.najmanjiIzvor, [0, 0.5, 1, 2, 5], POSTAVKE.odPostotka)),
      imaVrstu.length > 1 && el("fieldset", { class: "filtri" }, el("legend", {}, POSTAVKE.vrste), imaVrstu.map((v) => kvacica(v, POSTAVKE.vrsta[v], null, !postavke.bezVrsta.includes(v), { ...postavke, bezVrsta: prebaci(postavke.bezVrsta, v) }))),
    ];
  }

  /** Izvor s nalazima jedne vrste; isti izvor moze biti u oba popisa, s istim brojem. */
  function izvor(i, znacenje) {
    const moji = nalazi.flatMap((p, n) => p.izvorId === i.id && (p.kategorija === "znacenje") === znacenje ? [n] : []);
    return moji.length > 0 && el("li", { class: "izvor" },
      el("span", { class: "rb", "aria-label": `Izvor ${broj.get(i.id)}` }, String(broj.get(i.id))),
      el("div", {}, opisIzvora(i), !znacenje && udio(i),
        el("ol", { class: "odlomci" }, moji.map((n) => kartice[n])), radnje && iskljucivanje(i, znacenje)));
  }

  function iskljucivanje(i, znacenje) {
    const id = `razlog-${i.id}${znacenje ? "-znacenje" : ""}`;
    const greska = el("p", { class: "greska", role: "alert" });
    const polje = el("textarea", { id, rows: 2, minlength: 5, maxlength: 500, required: true, "aria-describedby": `${id}-pomoc` });
    const obrazac = el("form", { hidden: true, onsubmit: async (e) => {
      e.preventDefault();
      if (polje.value.trim().length < 5) { greska.textContent = T.razlogPomoc; return; }
      await radnje.iskljuci(i.id, polje.value).catch((g) => { greska.textContent = g.message; });
    } }, el("label", { for: id }, T.razlog), polje, el("small", { id: `${id}-pomoc` }, T.razlogPomoc), greska,
    el("div", { class: "red" }, el("button", { class: "gumb" }, T.potvrdi), el("button", { type: "button", class: "gumb tihi", onclick: () => otvori(false) }, T.odustani)));
    const gumb = el("button", { type: "button", class: "gumb tihi", onclick: () => otvori(true) }, T.iskljuci);
    function otvori(da) { obrazac.hidden = !da; gumb.hidden = da; (da ? polje : gumb).focus(); }
    return el("div", { class: "radnja" }, gumb, obrazac);
  }

  const popis = (znacenje) => el("ol", { class: "izvori" }, x.izvori.filter((i) => !i.iskljucen).map((i) => izvor(i, znacenje)));
  function znacenje() {
    if (!x.znacenje) return el("section", {}, el("h2", {}, ZNACENJE.naziv), el("p", {}, x.web?.traje ? T.znacenjeKasnije : T.znacenjeNijeProvedeno));
    return el("section", {}, el("h2", {}, ZNACENJE.naziv),
      el("p", {}, `${poZnacenju.length > 0 ? T.znacenjeNapomena : T.bezZnacenja} Broj izvora i radova u usporedbi: ${x.znacenje.izvora}.`),
      poZnacenju.length > 0 && popis(true));
  }

  function literatura() {
    const l = x.literatura;
    return l?.stavki > 0 && el("section", {}, el("h2", {}, l.strani ? T.literaturaStrani : T.literatura), el("p", {}, literaturaOpis(l)),
      el("ul", { class: "iskljuceni" }, l.nadeno.map((n) => el("li", {}, el("a", { href: n.url, target: "_blank", rel: "noopener" }, n.naslov), el("p", {}, [n.autori, n.godina].filter(Boolean).join(", ")), n.povlacenje && el("p", {}, el("strong", {}, povlacenje(n.povlacenje)), " ", n.povlacenje.url && el("a", { href: n.povlacenje.url, target: "_blank", rel: "noopener" }, T.obavijest)), n.drugaGodina && el("p", {}, drugaGodina(n.godina))))),
      l.strani === "traje" && el("p", {}, T.straniTraje), l.strani === "nepotpuno" && el("p", {}, T.straniNepotpuno), el("p", { class: "napomena" }, l.strani ? T.straniNapomena : T.literaturaNapomena));
  }

  /** Svaka stavka popisa sa stanjem: nedostupan izvor ne smije izgledati kao provjeren. */
  function dohvacena() {
    const s = x.literatura?.dohvat;
    return s?.length > 0 && el("section", {}, el("h2", {}, T.dohvat),
      Object.entries(DOHVAT).map(([stanje, naziv]) => {
        const moje = s.filter((y) => y.stanje === stanje);
        return moje.length > 0 && el("details", {}, el("summary", {}, `${naziv}: ${moje.length}`),
          el("ul", { class: "iskljuceni" }, moje.map((y) => { const t = x.tekst.slice(y.pocetak, y.kraj).replace(/\s+/g, " "); return el("li", {}, y.url && /^https?:/.test(y.url) ? el("a", { href: y.url, target: "_blank", rel: "noopener noreferrer" }, t) : t); })));
      }), el("p", { class: "napomena" }, T.dohvatNapomena));
  }

  function iskljuceni() {
    const vazeca = x.iskljucenja.filter((i) => !i.ukinuto);
    return vazeca.length > 0 && el("section", {}, el("h2", {}, "Isključeni izvori"), el("ul", { class: "iskljuceni" }, vazeca.map((i) => {
      const o = x.izvori.find((y) => y.id === i.izvor);
      return el("li", {}, o && opisIzvora(o), el("p", {}, `${T.razlog}: ${i.razlog}`),
        radnje && el("button", { type: "button", class: "gumb tihi", onclick: () => radnje.vrati(i.izvor) }, T.vrati));
    })));
  }

  /** Kratak popis za pocetak; ima smisla tek kad je mjesta vise nego sto ih stane u njega. */
  function prvoPogledajte() {
    const n = najvaznije(r.podudaranja);
    return r.podudaranja.length > n.length && n.length > 1 && el("section", { class: "prvo" }, el("h2", {}, T.prvoPogledajte),
      el("ol", {}, n.map((m) => el("li", { "data-kategorija": nalazi[m].kategorija }, el("button", { type: "button", class: "odlomak", onclick: () => odaberi(m, true) },
        el("span", { class: "oznaka" }, naziv(nalazi[m].kategorija)), el("span", { class: "gdje" }, gdje(nalazi[m])), el("span", { class: "isjecak" }, x.tekst.slice(nalazi[m].pocetak, nalazi[m].kraj)))))),
      el("p", { class: "napomena" }, T.prvoNapomena));
  }
  function opseg() {
    return x.opseg && el("section", {}, el("h2", {}, T.gdjeTrazeno), el("ul", { class: "opseg" }, x.opseg.map((o) => el("li", {}, o)), el("li", {}, webOpis(x.web))),
      el("h3", {}, T.gdjeNije), el("ul", { class: "opseg" }, T.nijeTrazeno.map((o) => el("li", {}, o))), el("p", { class: "napomena" }, T.nijeTrazenoNapomena));
  }

  const djelomicno = r.neprocitaneStranice.length > 0, sPostavkama = Boolean(polazni.zaPostavke);
  const ima = r.postotak !== null || sPostavkama, plohe = ima ? [["izvori", "Izvori"], ["vrste", sPostavkama ? POSTAVKE.naslov : "Vrste"], ["nije", "Nije uspoređeno"]] : [["nije", "Nije uspoređeno"]];
  const sadrzaji = {
    izvori: () => [prvoPogledajte(), el("section", {}, el("h2", {}, "Izvori"), r.podudaranja.length === 0 ? el("p", {}, x.web?.traje ? T.bezPodudaranjaZasad : T.bezPodudaranja) : popis(false), r.pokrivenih > 0 && el("p", { class: "napomena" }, `Nije prikazano kratkih podudaranja koja u cijelosti pokriva dulji nalaz iz drugog izvora: ${r.pokrivenih}. Postotak je isti.`), x.web !== undefined && el("p", { class: "napomena" }, webOpis(x.web))), znacenje(), dohvacena(), literatura(), iskljuceni()],
    vrste: () => [sPostavkama && plohaPostavki(), el("fieldset", { class: "filtri" }, el("legend", {}, sPostavkama ? POSTAVKE.oznaceno : "Kategorije"), Object.entries(KATEGORIJE).map(([k, o]) => filtar(k, citatBroji && o.opisBroji ? { ...o, opis: o.opisBroji } : o, rijeci(r.poKategoriji[k]))),
      x.znacenje && filtar("znacenje", ZNACENJE, recenice(poZnacenju.length)), el("small", { class: "samo-zaslon" }, T.filtriNapomena))],
    nije: () => [opseg(), el("section", {}, el("h2", {}, "Što ne ulazi u postotak"),
      r.izuzeto.mjesta.length > 0 && el("p", {}, T.izuzetoNapomena),
      izuzeto("literatura", r.izuzeto.literatura), izuzeto("biljeska", r.izuzeto.biljeske), izuzeto("predlozak", r.izuzeto.predlozak),
      Object.entries(r.izuzeto.izdvojeno ?? {}).map(([vrsta, n]) => izuzeto(vrsta, n)),
      el("p", {}, `Ne ulaze ni podudaranja kraća od ${r.postavke.najmanjeRijeci} riječi.`)),
    r.zapazanja.length > 0 && el("section", {}, el("h2", {}, "Zapis teksta u datoteci"), el("ul", { class: "zapazanja" }, r.zapazanja.map((z) => el("li", {}, z.opis)))),
    !ima && iskljuceni()],
  };
  const ploha = Object.fromEntries(plohe.map(([k]) => [k, el("div", { class: "ploha" }, sadrzaji[k]().flat())]));
  const izbor = birac("plohe", "Dijelovi izvještaja", plohe, (k) => { for (const [n, e] of Object.entries(ploha)) e.classList.toggle("otvorena", n === k); });
  const panel = el("aside", { class: "panel", "aria-label": "Izvori i sažetak" },
    el("div", { class: "pregled" },
      x.web?.traje && el("p", { class: "obavijest", role: "status" }, T.prviRezultat),
      x.prijePredaje && el("p", { class: "obavijest" }, T.prijePredaje),
      djelomicno && el("p", { class: "obavijest" }, `Djelomično provjeren. Stranice bez čitljivog teksta: ${r.neprocitaneStranice.join(", ")}. Postotak ih ne obuhvaća.`),
      r.prepoznateStranice?.length > 0 && el("p", { class: "napomena" }, `${T.prepoznato}: ${r.prepoznateStranice.join(", ")}.`),
      ima ? el("div", { class: "zbroj" }, el("p", { class: "postotak" }, r.postotak === null ? "Nema teksta za usporedbu" : postotak(r.postotak)),
        el("p", {}, `Podudarne riječi: ${r.podudarneRijeci} od ${r.brojeneRijeci}.`),
        x.izvori.some((i) => i.iskljucen) && el("p", {}, `Prije isključenja izvora: ${postotak(x.postotakPrijeIskljucenja)}.`))
        : el("div", { class: "zbroj" }, el("h2", {}, T.nijeProvjeren), el("p", {}, RAZLOZI[r.razlog])),
      promijenjeno(),
      el("p", { class: "napomena" }, T.napomena),
      izbor.e, Object.values(ploha),
      el("section", { class: "ocitovanje" }, el("h2", {}, "Očitovanje studenta"))),
    usporedba);
  // Traka mjesta je precac za misa; tipkovnicom se isto dolazi kroz sam tekst.
  const mjesta = nalazi.map((p, n) => el("button", { type: "button", tabindex: -1, "data-n": n, "data-kategorija": p.kategorija, title: `Izvor ${broj.get(p.izvorId)}`, onclick: () => odaberi(n, true) }));
  const karta = el("div", { class: "karta", "aria-hidden": "true" }, mjesta);
  const pogled = birac("pogled", "Pogled", [["rad", "Rad"], ["izvori", "Izvori"]], (k) => korijen.setAttribute("data-pogled", k));
  crtaj(bez);
  korijen.replaceChildren(pogled.e, karta, list, panel);
  pogled.postavi("rad");
  izbor.postavi(plohe[0][0]);
  // Ispis je uvijek potpun, bez obzira na filtre.
  globalThis.onbeforeprint = () => crtaj(new Set());
  globalThis.onafterprint = () => crtaj(bez);
  function razmjesti() {
    const l = list.getBoundingClientRect();
    if (l.height > 0) mjesta.forEach((e, n) => { const u = dioTeksta(n); if (u) e.style.top = `${100 * (u.getBoundingClientRect().top - l.top) / l.height}%`; });
  }
  if (globalThis.ResizeObserver) new ResizeObserver(razmjesti).observe(list);
}
