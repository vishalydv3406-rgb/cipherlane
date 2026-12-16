import test from "node:test";
import assert from "node:assert/strict";
import { labs, modules } from "./src/catalog.js";
import { gf, inv, rsa, point, reconstruct } from "./src/math.js";
for (const lab of labs)
  test(lab.title, async () => {
    const out = await lab.run(...Object.values(lab.inputs).map(String));
    assert.ok(out.length > 0);
    assert.doesNotMatch(out, /NaN|undefined/);
  });
test("Module coverage and reference vectors", () => {
  assert.deepEqual(
    modules.map((_, i) => labs.filter((l) => l.group === i).length),
    [8, 6, 7, 5, 6, 4, 7, 2],
  );
  assert.equal(gf(0x57, 0x83), 0xc1);
  assert.throws(() => inv(6, 9));
  assert.equal(inv(17, 3120), 2753);
  assert.equal(rsa(61, 53, 17, 65).cipher, 2790);
  assert.equal(reconstruct([1, 98], [3, 108]), 93);
  assert.deepEqual(point([5, 1], [5, 1]), [6, 3]);
  assert.equal(
    labs[11].run("133457799BBCDFF1", "0123456789ABCDEF"),
    "85e813540f0ab405",
  );
  assert.equal(labs[13].run("Key", "Plaintext"), "bbf316e8d940af0ad3");
});
test("Altered inputs fail authentication and KEM confirmation", async () => {
  assert.match(await labs[25].run("test", "abc", "changed"), /Rejected/);
  for (const i of [26, 27, 29])
    assert.match(await labs[i].run("abc", "changed"), /Invalid signature/);
  assert.match(await labs[43].run("1"), /match: false/);
});
