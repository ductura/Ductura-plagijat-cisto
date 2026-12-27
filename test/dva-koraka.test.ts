// Izvjestaj u dva koraka: stranice iz pamcenja stizu prije pretrage interneta i ne cekaju druge radove.
import test from "node:test";
import assert from "node:assert/strict";
import { Citac } from "../src/agent/citac.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { napraviPretragu, zajednickeMreze, type WebIshod } from "../src/agent/pretraga-rada.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";

const VIJEST = "Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice koje se nasljeđuju s koljena na koljeno i čuvaju u kuhinjskim ladicama.";
const NOVO = "Čamci u luci stoje vezani od listopada do travnja jer vlasnici nemaju gdje popraviti motore prije prvih proljetnih izleta.";
const A = "https://a.example/vijest", B = "https://b.example/novo";

test("poznata stranica stize u prvom rezultatu dok drugi rad jos ceka internet, i otvara se jednom", async () => {
  const pamcenje = new Pamcenje(), otvoreno: string[] = [];
  let pusti = () => {};
  const brana = new Promise<void>((r) => { pusti = r; });
  const citac = () => new Citac(() => ({ dohvati: async (u) => { otvoreno.push(u); return Buffer.from(`<p>${u === A ? VIJEST : NOVO}</p>`); } }));
  const opca = { naziv: "lazna", trazi: async (t: string) => { await brana; return t.includes("Pčelari") ? [A] : [B]; } };
  await napraviPretragu({ pamcenje, opca: { naziv: "x", trazi: async () => [A] }, citac })(VIJEST);
  const trazi = napraviPretragu({ pamcenje, opca, citac });
  otvoreno.length = 0;
  let gotovo = false;
  const drugi = trazi(NOVO).then(() => { gotovo = true; });
  const prvi: WebIshod[] = [];
  let stigao = () => {};
  const jePrvi = new Promise<void>((r) => { stigao = r; });
  const cijeli = trazi(`${VIJEST}\n\n${NOVO}`, async (w) => { prvi.push(w); stigao(); });
  await jePrvi;
  assert.equal(gotovo, false);
  assert.deepEqual([prvi[0].izvori.map((i) => i.url), prvi[0].cijeliWeb, prvi[0].nepretrazeno === prvi[0].odlomaka], [[A], false, true]);
  pusti();
  await drugi;
  const { web } = await cijeli;
  assert.deepEqual(web.izvori.map((i) => i.url).sort(), [A, B]);
  assert.equal(prvi.length, 1);
  assert.ok(otvoreno.filter((u) => u === A).length <= 1);
});

test("isti host ima istu mrezu, a nakon sat vremena novu", () => {
  let sad = 0;
  const m = zajednickeMreze(() => new PristojnaMreza(), () => sad), x = m("a.example");
  assert.equal(m("a.example"), x);
  assert.notEqual(m("b.example"), x);
  sad = 3_600_001;
  assert.notEqual(m("a.example"), x);
});

test("bez zadane mreze koristi se stvarna", () => {
  assert.ok(zajednickeMreze()("a.example") instanceof PristojnaMreza);
});
