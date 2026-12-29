// Granice zahtjeva servisa: velicina tijela i broj zahtjeva po osobi.
// Vrijede po procesu; aplikacija ispred servisa i dalje treba vlastitu
// zastitu na razini cijelog sustava (vise procesa znaci vise granica).

/** Cita tijelo zahtjeva do granice u bajtovima; null kad je preko granice.
 *  Ne cita cijelo tijelo u memoriju prije provjere. */
export async function procitajTijelo(z: Request, najviseBajtova: number): Promise<string | null> {
  const deklarirano = Number(z.headers.get("content-length"));
  if (Number.isFinite(deklarirano) && deklarirano > najviseBajtova) return null;
  if (!z.body) return "";
  const citac = z.body.getReader();
  const dijelovi: Uint8Array[] = [];
  let ukupno = 0;
  for (;;) {
    const { done, value } = await citac.read();
    if (done) break;
    ukupno += value.length;
    if (ukupno > najviseBajtova) { await citac.cancel().catch(() => {}); return null; }
    dijelovi.push(value);
  }
  const sve = new Uint8Array(ukupno);
  let od = 0;
  for (const d of dijelovi) { sve.set(d, od); od += d.length; }
  return new TextDecoder().decode(sve);
}

/** Fiksni prozor: najvise `najvise` zahtjeva po kljucu u `prozorMs`. */
export class OgranicenjeZahtjeva {
  private zapisi = new Map<string, { broj: number; pocetak: number }>();
  private najvise: number;
  private prozorMs: number;
  constructor(najvise: number, prozorMs: number) { this.najvise = najvise; this.prozorMs = prozorMs; }
  /** Sekunde cekanja, ili 0 kad zahtjev prolazi (i tada se broji). */
  provjeri(kljuc: string, sada = Date.now()): number {
    const z = this.zapisi.get(kljuc);
    if (!z || sada - z.pocetak >= this.prozorMs) {
      // Povremeno ciscenje, da mapa ne raste s brojem osoba zauvijek.
      if (this.zapisi.size > 10_000) for (const [k, v] of this.zapisi) if (sada - v.pocetak >= this.prozorMs) this.zapisi.delete(k);
      this.zapisi.set(kljuc, { broj: 1, pocetak: sada });
      return 0;
    }
    if (z.broj >= this.najvise) return Math.max(1, Math.ceil((z.pocetak + this.prozorMs - sada) / 1000));
    z.broj++;
    return 0;
  }
}
