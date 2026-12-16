import test from "node:test";
import assert from "node:assert/strict";
import { identity, contact, seal, open, bytes, b64 } from "./docs/crypto.js";
import { transform } from "./docs/classic.js";
const a = await identity(),
  b = await identity(),
  sender = await contact(a.card),
  recipient = await contact(b.card);
for (const mode of ["RSA", "ECDH"]) {
  test(
    mode + " authentication, Unicode, replay and recipient binding",
    async () => {
      const text = "नमस्ते 🔑";
      const p = await seal(a, recipient, text, mode);
      assert.notEqual(p.body, (await seal(a, recipient, text, mode)).body);
      await assert.rejects(open(a, sender, p), /Wrong channel/);
      await assert.rejects(
        open(b, sender, { ...p, body: "AAAA" }),
        /Invalid signature/,
      );
      const corrupt = structuredClone(p);
      corrupt.header[5] = b64(new Uint8Array(12));
      await assert.rejects(open(b, sender, corrupt), /Invalid signature/);
      corrupt.signature = b64(
        await crypto.subtle.sign(
          { name: "ECDSA", hash: "SHA-256" },
          a.sig.privateKey,
          bytes(JSON.stringify([corrupt.header, corrupt.body])),
        ),
      );
      await assert.rejects(open(b, sender, corrupt), {
        name: "OperationError",
      });
      assert.equal(await open(b, sender, p), text);
      await assert.rejects(open(b, sender, p), /Replay blocked/);
    },
  );
}
for (const [type, key, expected] of [
  ["Caesar", "3", "DWWDFNDWGDZQ"],
  ["Vigenère", "LEMON", "LXFOPVEFRNHR"],
  ["Hill", ""],
  ["Polybius", ""],
  ["Vigenère + Polybius", "LEMON"],
]) {
  test(type, () => {
    const result = transform(type, "ATTACK AT DAWN", key);
    if (expected) assert.equal(result, expected);
    assert.equal(transform(type, result, key, true), "ATTACKATDAWN");
  });
}
