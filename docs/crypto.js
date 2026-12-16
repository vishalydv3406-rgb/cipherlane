const c = crypto.subtle;
export const bytes = (text) => new TextEncoder().encode(text);
export const b64 = (buffer) =>
  btoa(
    Array.from(new Uint8Array(buffer), (x) => String.fromCharCode(x)).join(""),
  );
const decode = (value) => Uint8Array.from(atob(value), (x) => x.charCodeAt(0));
const encode = (data) => bytes(JSON.stringify(data));
const ec = (name) => ({ name, namedCurve: "P-256" });
const rsa = { name: "RSA-OAEP", hash: "SHA-256" };
const sign = { name: "ECDSA", hash: "SHA-256" };
const aes = { name: "AES-GCM", length: 256 };
const exportPub = async (pair) =>
  b64(await c.exportKey("spki", pair.publicKey));
export async function hash(data) {
  return Array.from(new Uint8Array(await c.digest("SHA-256", data)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function identity() {
  const [dh, sig, wrap] = await Promise.all([
    c.generateKey(ec("ECDH"), false, ["deriveBits"]),
    c.generateKey(ec("ECDSA"), false, ["sign", "verify"]),
    c.generateKey(
      {
        ...rsa,
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
      },
      false,
      ["encrypt", "decrypt"],
    ),
  ]);
  const card = await Promise.all([dh, sig, wrap].map(exportPub));
  return { dh, sig, wrap, card, id: await hash(encode(card)), seen: new Set() };
}
export async function contact(card) {
  if (
    !Array.isArray(card) ||
    card.length !== 3 ||
    card.some((x) => typeof x !== "string" || x.length > 512)
  )
    throw Error("Invalid contact");
  const dh = await c.importKey("spki", decode(card[0]), ec("ECDH"), false, []);
  const sig = await c.importKey("spki", decode(card[1]), ec("ECDSA"), false, [
    "verify",
  ]);
  const wrap = await c.importKey("spki", decode(card[2]), rsa, false, [
    "encrypt",
  ]);
  if (wrap.algorithm.modulusLength !== 2048) throw Error("Invalid RSA key");
  return { card, dh, sig, wrap, id: await hash(encode(card)) };
}
async function derive(me, other, header) {
  const secret = await c.deriveBits(
    { name: "ECDH", public: other.dh },
    me.dh.privateKey,
    256,
  );
  const material = await c.importKey("raw", secret, "HKDF", false, [
    "deriveKey",
  ]);
  return c.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: decode(header[4]),
      info: encode(header),
    },
    material,
    aes,
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(me, other, text, mode = "ECDH") {
  const header = [
    "CL1",
    mode,
    me.id,
    other.id,
    b64(crypto.getRandomValues(new Uint8Array(16))),
    b64(crypto.getRandomValues(new Uint8Array(12))),
    "",
  ];
  let key;
  if (mode === "RSA") {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    header[6] = b64(await c.encrypt(rsa, other.wrap, raw));
    key = await c.importKey("raw", raw, aes, false, ["encrypt"]);
    raw.fill(0);
  } else if (mode === "ECDH") key = await derive(me, other, header);
  else throw Error("Unsupported mode");
  const body = b64(
    await c.encrypt(
      {
        name: "AES-GCM",
        iv: decode(header[5]),
        additionalData: encode(header),
      },
      key,
      bytes(text),
    ),
  );
  const signature = b64(
    await c.sign(sign, me.sig.privateKey, encode([header, body])),
  );
  return { header, body, signature };
}
export async function open(me, other, { header: h, body, signature }) {
  if (
    !Array.isArray(h) ||
    h.length !== 7 ||
    h[0] !== "CL1" ||
    !["RSA", "ECDH"].includes(h[1]) ||
    h[2] !== other.id ||
    h[3] !== me.id
  )
    throw Error("Wrong channel");
  if (!(await c.verify(sign, other.sig, decode(signature), encode([h, body]))))
    throw Error("Invalid signature");
  const key =
    h[1] === "RSA"
      ? await c.importKey(
          "raw",
          await c.decrypt(rsa, me.wrap.privateKey, decode(h[6])),
          aes,
          false,
          ["decrypt"],
        )
      : await derive(me, other, h);
  const plain = await c.decrypt(
    { name: "AES-GCM", iv: decode(h[5]), additionalData: encode(h) },
    key,
    decode(body),
  );
  const id = other.id + h[4];
  if (me.seen.has(id)) throw Error("Replay blocked");
  me.seen.add(id);
  return new TextDecoder("utf-8", { fatal: true }).decode(plain);
}
