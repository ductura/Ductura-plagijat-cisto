import { test } from "node:test";
import assert from "node:assert/strict";
import { osamPoRedu } from "../bench/radovi-otvoreni.ts";

const niz = "a b c d e f g h".split(" ");

test("osam riječi može početi usred upita i izvora, i uz jednu dodatnu riječ po koraku", () => {
  assert.ok(osamPoRedu(["prije", ...niz, "poslije"], ["drugo", ...niz, "kraj"]));
  assert.ok(osamPoRedu(niz, niz.flatMap(x => [x, "višak"])));
  assert.equal(osamPoRedu(niz.slice(1), niz), false);
});

test("obrnuti smjer, dvije umetnute riječi ili rupa u upitu prekidaju niz", () => {
  assert.equal(osamPoRedu(niz, [...niz].reverse()), false);
  assert.equal(osamPoRedu(niz, "a b c x y d e f g h".split(" ")), false);
  assert.equal(osamPoRedu("a b c x d e f g h".split(" "), niz), false);
});

test("ponovljena riječ dopušta više putanja, ali se ne može dvaput brojiti isti položaj", () => {
  assert.ok(osamPoRedu(niz, "a b b x c d e f g h".split(" ")));
  assert.ok(osamPoRedu(Array(8).fill("a"), Array(8).fill("a")));
  assert.equal(osamPoRedu(Array(8).fill("a"), ["a", ...Array(9).fill("b")]), false);
});
