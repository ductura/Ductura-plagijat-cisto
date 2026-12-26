// Brave tražilica kao pretrazivac za pretraziTocneFraze. Ključ se ne čita iz
// koda: daje ga pozivatelj ili ga na izlazu dodaje proxy okoline.
// Brave bez posebnog prava ne dopušta čuvanje rezultata, pa ih pozivatelj
// koristi samo u memoriji.
import type { RezultatPretrage } from "./javni.ts";

export interface OpcijeBrave {
  kljuc?: string;
  /** Tvrda granica broja zahtjeva; svaki se zahtjev naplaćuje, i ponovljeni. */
  najviseZahtjeva: number;
  pauzaMs?: number;
  fetch?: (url: string, o: { headers: Record<string, string>; signal: AbortSignal }) => Promise<Response>;
  cekaj?: (ms: number) => Promise<void>;
}

/** Pristup je odbijen ili je potrošena granica: daljnji upiti nemaju smisla. */
export class PretragaStala extends Error {}

export class BravePretraga {
  zahtjeva = 0;
  #o: OpcijeBrave;
  constructor(o: OpcijeBrave) { this.#o = o; }

  async trazi(upit: string): Promise<RezultatPretrage[]> {
    const cekaj = this.#o.cekaj ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const p = new URLSearchParams({ q: skrati(upit), count: "20", search_lang: "hr", extra_snippets: "true", spellcheck: "false", text_decorations: "false" });
    for (let pokusaj = 0; ; pokusaj++) {
      if (this.zahtjeva >= this.#o.najviseZahtjeva) throw new PretragaStala("dosegnuta granica zahtjeva");
      this.zahtjeva++;
      const r = await (this.#o.fetch ?? fetch)(`https://api.search.brave.com/res/v1/web/search?${p}`, {
        headers: { accept: "application/json", "x-subscription-token": this.#o.kljuc ?? "proxy" }, signal: AbortSignal.timeout(30_000),
      });
      await cekaj(this.#o.pauzaMs ?? 1100);
      if (r.ok) return rezultati(await r.json());
      if ([401, 402, 403].includes(r.status)) throw new PretragaStala(`Brave: ${r.status}`);
      if ((r.status !== 429 && r.status < 500) || pokusaj === 2) throw new Error(`Brave: ${r.status}`);
      await cekaj(2000 * 2 ** pokusaj);
    }
  }
}

/** Brave prima najviše 400 znakova i 50 riječi; navodnici ostaju zatvoreni. */
export function skrati(upit: string): string {
  const navodnici = /^".*"$/s.test(upit), rijeci = (navodnici ? upit.slice(1, -1) : upit).trim().split(/\s+/).slice(0, 50);
  while (rijeci.length > 1 && rijeci.join(" ").length > 398) rijeci.pop();
  return navodnici ? `"${rijeci.join(" ")}"` : rijeci.join(" ");
}

function rezultati(j: unknown): RezultatPretrage[] {
  const popis = (j as { web?: { results?: { title?: string; url?: string; description?: string; extra_snippets?: string[] }[] } })?.web?.results ?? [];
  return popis.filter((x) => typeof x.url === "string").map((x) => ({
    naslov: x.title, poveznica: x.url!, sazetak: [x.description, ...(x.extra_snippets ?? [])].filter(Boolean).join("\n"),
  }));
}
