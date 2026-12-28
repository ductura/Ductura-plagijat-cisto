import test from "node:test";
import assert from "node:assert/strict";
import { izmjeriHttp } from "../bench/http-postgres.ts";

test("HTTP i PostgreSQL: različiti autori, gotovi i novi izvještaji, pozitivni i negativni ishodi", async () => {
  const x = await izmjeriHttp(2,2);
  assert.equal(x.pozitivnih,2);
  assert.equal(x.negativnih,2);
  assert.equal(x.provjera.uzoraka,4);
  assert.equal(x.otvaranje.uzoraka,4);
  assert(x.provjera.uSekundi > 0 && x.otvaranje.uSekundi > 0);
  assert(x.citanja >= 4);
  assert(x.nodeVrhRssMiB > 0);
});
