// Jedan proces po veličini za usporediv vršni RSS:
// for n in 10 25 50; do node bench/http-postgres.ts "$n" 3; done
// Stvarni loopback HTTP, API, red i jedan radnik. Bez vanjske prijave, LaBSE-a,
// prijenosa datoteke ili preglednika. Svaki korisnik ima zaseban sintetički
// nacrt od 600 riječi u memoriji domaćina. Isti Node proces glumi i klijente.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { setTimeout as cekaj } from "node:timers/promises";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { upisiJavniIzvor } from "../src/baza/pg-zbirka.ts";
import { napraviApi } from "../src/servis/api.ts";
import { pokreniRadnika } from "../src/servis/radnik.ts";
import { DemoDomacin, USTANOVA } from "../demo/domacin.ts";

export function statistika(ms: number[], trajanje: number) {
  assert(ms.length && ms.every(x => Number.isFinite(x) && x >= 0) && Number.isFinite(trajanje) && trajanje > 0);
  const a = [...ms].sort((a,b) => a-b);
  const p = (n: number) => +a[Math.ceil(n * a.length / 100) - 1].toFixed(2);
  return { uzoraka: a.length, p50Ms: p(50), p95Ms: p(95), p99Ms: p(99),
    uSekundi: +(1000 * a.length / trajanje).toFixed(2) };
}

function rijeci(seed: number) {
  // Ponovljiv niz pseudo-riječi iz odvojenih sjemena.
  return Array.from({length:600}, () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    let x = seed, s = "pojam";
    for (let i=0; i<7; i++) { s += String.fromCharCode(97 + x % 26); x = Math.floor(x/26); }
    return s;
  });
}
const izvor = rijeci(1);
const dio = izvor.slice(100,220);
export function nacrt(redni: number) {
  const r = rijeci(1000 + redni);
  if (redni % 2 === 0) r.splice(240,120,...dio);
  return { tekst:r.join(" "), pozitivan:redni % 2 === 0 };
}

type Nalaz = { id:string; stanje:string; tekst:string; prijePredaje:boolean; izvori: {id:string; naslov:string}[];
  izvjestaj:{ stanje:string; postotak:number; brojeneRijeci:number; podudarneRijeci:number;
    podudaranja: {kategorija:string; izvorId:string; odlomakIzvora:string}[] } };
export function provjeriIshod(x: Nalaz, id: string, rad: ReturnType<typeof nacrt>) {
  assert.equal(x.id,id);
  assert.equal(x.stanje,"gotovo");
  assert.equal(x.prijePredaje,true);
  assert(x.tekst === rad.tekst, "Izvještaj ne pripada tom radu");
  const v = x.izvjestaj;
  assert.equal(v.stanje,"provjeren");
  assert.equal(v.brojeneRijeci,600);
  assert.equal(v.postotak,rad.pozitivan ? 20 : 0);
  assert.equal(v.podudarneRijeci,rad.pozitivan ? 120 : 0);
  assert.equal(v.podudaranja.length,rad.pozitivan ? 1 : 0);
  assert.equal(x.izvori.length,rad.pozitivan ? 1 : 0);
  if (rad.pozitivan) {
    const m = v.podudaranja[0];
    assert.equal(m.kategorija,"uncited");
    assert.equal(m.izvorId,x.izvori[0].id);
    assert.equal(x.izvori[0].naslov,"Ogledni izvor");
    assert(m.odlomakIzvora === dio.join(" "), "Pogrešan odlomak izvora");
  }
}

export async function izmjeriHttp(n:number, krugova:number) {
  if (!Number.isInteger(n) || n < 2 || n > 50 || !Number.isInteger(krugova) || krugova < 1 || krugova > 10)
    throw Error("Raspon je 2–50 korisnika i 1–10 krugova");
  // Dinamički uvoz dopušta izvođenje običnih testova bez instalacije Postgresa.
  const {lokalniPostgres} = await import("../test-baza/lokalni-postgres.ts");
  const {pool,ugasi} = await lokalniPostgres();
  const d = new DemoDomacin(), prijave = new Map<string,string>();
  d.akter = async z => {
    const osobaId = prijave.get(z.headers.get("authorization") ?? "");
    return osobaId ? {osobaId, ustanovaId: USTANOVA} : null;
  };
  const kljuc = new Kljucevi(randomBytes(32),1), api = napraviApi(pool,kljuc,d);
  const greske: Error[] = [];
  let baza = "";
  const server = createServer(async (req,res) => {
    try {
      if ("http://" + req.headers.host !== baza) {res.writeHead(403).end(); return;}
      const chunks:Buffer[] = [];
      let n = 0;
      for await (const b of req) {
        if ((n += b.length) > 4096) {res.writeHead(413).end(); return;}
        chunks.push(b);
      }
      const odgovor = await api(new Request(baza + req.url, {
        method:req.method, headers:{"authorization":req.headers.authorization ?? "", "content-type":req.headers["content-type"] ?? ""},
        body:n ? Buffer.concat(chunks) : undefined,
      }));
      res.writeHead(odgovor.status,Object.fromEntries(odgovor.headers)).end(Buffer.from(await odgovor.arrayBuffer()));
    } catch (e) {greske.push(e as Error); res.writeHead(500).end();}
  });
  let zaustavi = async () => {};
  let uzorkovanje: NodeJS.Timeout | undefined;
  try {
    await pool.query("insert into podudarnost.ustanove values ($1,365,true)",[USTANOVA]);
    const tekst = izvor.join(" ");
    d.uvezeni.set("primjer",{tekst});
    await upisiJavniIzvor(pool,kljuc,{id:"primjer",naslov:"Ogledni izvor",poveznica:"https://example.org/primjer",licenca:"CC BY 4.0"},tekst);
    server.listen(0,"127.0.0.1");
    await once(server,"listening");
    const adresa = server.address();
    assert(adresa && typeof adresa !== "string");
    baza = "http://127.0.0.1:" + adresa.port;
    const put = baza + "/api/v1/podudarnost/provjere";
    const korisnici = Array.from({length:n}, () => {
      const osoba = randomUUID(), token = "Bearer " + randomUUID();
      prijave.set(token,osoba);
      return { osoba, token };
    });
    const http = async (token:string, status:number, id:string, radId?:string) => {
      const r = await fetch(put + id,{method:radId ? "POST":"GET",headers:{authorization:token,"content-type":"application/json"},
        body:radId ? JSON.stringify({radId}) : undefined,signal:AbortSignal.timeout(30000)});
      assert.equal(r.status,status);
      assert.equal(r.headers.get("cache-control"),"no-store");
      return await r.json() as Nalaz & { greska?:string };
    };
    zaustavi = pokreniRadnika(pool,kljuc,d,e=>greske.push(e),20);
    const provjere:number[]=[], otvaranja:number[]=[], prihvati:number[]=[], poslovi:number[]=[];
    let trajanjeProvjere=0, trajanjeOtvaranja=0, pozitivnih=0, citanja=0;
    let vrhPss=0, uzoraka=0;
    // Linux PSS raspodjeljuje zajedničke stranice među procesima baze.
    // Uzorkovanje po PID-ovima nakon zagrijavanja ne obuhvaća naknadne procese.
    const zagrij = await Promise.all(Array.from({length:4},()=>pool.connect()));
    zagrij.forEach(c=>c.release());
    const pg = (await pool.query("select pid from pg_stat_activity where pid is not null")).rows;
    // pg_stat_activity ne popisuje glavni proces. Njegov PID čitamo iz roditelja
    // aktivne veze na lokalni klaster koju je otvorio ovaj pokus.
    const veza = (await pool.query("select pg_backend_pid() as pid")).rows[0].pid;
    if (process.platform === "linux") {
      try {
        const roditelj = readFileSync(`/proc/${Number(veza)}/status`, "utf8").match(/^PPid:\s+(\d+)/m)?.[1];
        if (roditelj && !pg.some(p=>p.pid===Number(roditelj))) pg.push({pid:Number(roditelj)});
      } catch { /* PSS nije obvezan za mjerenje HTTP vremena. */ }
    }
    const verzija = (await pool.query("show server_version")).rows[0].server_version;
    const uzorak = () => {
      try {
        let suma=0;
        for (const {pid} of pg) {
          const m=readFileSync(`/proc/${Number(pid)}/smaps_rollup`,"utf8").match(/^Pss:\s+(\d+)/m);
          if (!m) return;
          suma+=Number(m[1]);
        }
        vrhPss=Math.max(vrhPss,suma); uzoraka++;
      } catch { /* Ne podržava svaki sustav čitanje PSS-a. */ }
    };
    uzorak();
    if (uzoraka) uzorkovanje=setInterval(uzorak,100);
    for (let k=0;k<krugova;k++) {
      const radovi = korisnici.map(({osoba,token},i)=>{
        const rad=nacrt(k*n+i), radId=randomUUID();
        if (rad.pozitivan) pozitivnih++;
        d.radovi.set(radId,{studentId:osoba,datoteka:Buffer.from(rad.tekst),kolegij:"Ogled",akademskaGodina:"2026./2027.",predano:null});
        return {token,rad,radId};
      });
      const start = performance.now();
      const gotovi = await Promise.all(radovi.map(async ({token,radId,rad})=>{
        const {id} = await http(token,202,"",radId);
        assert.match(id,/^[a-f0-9-]{36}$/);
        prihvati.push(performance.now()-start);
        for (;;) {
          assert(performance.now()-start < 120000,"Istek roka za provjeru");
          const x = await http(token,200,"/"+id);
          citanja++;
          assert.equal(x.id,id);
          if (x.stanje==="gotovo") {
            provjere.push(performance.now()-start);
            return {token,id,rad,x};
          }
          assert(["u-redu","u-obradi"].includes(x.stanje));
          await cekaj(100);
        }
      }));
      trajanjeProvjere+=performance.now()-start;
      assert.equal(new Set(gotovi.map(x=>x.id)).size,n);
      for (const g of gotovi) provjeriIshod(g.x,g.id,g.rad);
      const db = await pool.query("select extract(epoch from (zavrseno-stvoreno))*1000 as ms from podudarnost.provjere where id=any($1::uuid[]) and stanje='gotovo' and pokusaja=1",[gotovi.map(x=>x.id)]);
      assert.equal(db.rowCount,n);
      poslovi.push(...db.rows.map(r=>Number(r.ms)));
      const otvori=performance.now();
      const prikazi=await Promise.all(gotovi.map(async ({token,id})=>{
        const x=await http(token,200,"/"+id);
        otvaranja.push(performance.now()-otvori);
        return x;
      }));
      trajanjeOtvaranja+=performance.now()-otvori;
      prikazi.forEach((x,i)=>provjeriIshod(x,gotovi[i].id,gotovi[i].rad));
      for (const i of [0,1]) {
        const drugi=await http(gotovi[i].token,404,"/"+gotovi[1-i].id);
        assert.deepEqual(drugi,{greska:"nije-pronadeno"});
      }
      assert.equal((await http("",401,"/"+gotovi[0].id)).greska,"potrebna-prijava");
      assert.deepEqual(greske,[]);
      for (const r of radovi) d.radovi.delete(r.radId);
    }
    uzorak();
    assert.deepEqual(greske,[]);
    const {p50Ms,p95Ms,p99Ms}=statistika(poslovi,trajanjeProvjere);
    return { korisnika:n, krugova, razmakCitanjaMs:100, pauzaPraznogRedaMs:20, pozitivnih, negativnih:n*krugova-pozitivnih, citanja, verzija,
      provjera:statistika(provjere,trajanjeProvjere), otvaranje:statistika(otvaranja,trajanjeOtvaranja),
      prihvatP95Ms:statistika(prihvati,trajanjeProvjere).p95Ms, redIObrada:{p50Ms,p95Ms,p99Ms},
      nodeVrhRssMiB:+(process.resourceUsage().maxRSS/1024).toFixed(1),
      pgVrhPssMiB:uzoraka ? +(vrhPss/1024).toFixed(1) : null, uzorakaPss:uzoraka };
  } finally {
    clearInterval(uzorkovanje);
    server.close(); server.closeAllConnections();
    try { await zaustavi(); } finally { await ugasi(); }
  }
}

if (import.meta.main) console.log(JSON.stringify(await izmjeriHttp(Number(process.argv[2]),Number(process.argv[3] ?? 3))));
