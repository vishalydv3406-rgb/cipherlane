import {
  ensure,
  num,
  mod,
  pow,
  egcd,
  inv,
  prime,
  factor,
  gf,
  point,
  rsa,
  reconstruct,
} from "./math.js";
import { bytes, hash, b64 } from "../docs/crypto.js";
import Legacy from "crypto-js";
import { ml_kem768 as kem } from "@noble/post-quantum/ml-kem.js";
const subtle = crypto.subtle;
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const hex = (b) =>
  Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (algo, msg) => hex(await subtle.digest(algo, bytes(msg)));
const sample = "Meet me at noon";
const text = { Message: sample };
export const modules = [
  "Number theory",
  "Symmetric ciphers",
  "Public keys",
  "Hashes & MACs",
  "Authentication",
  "TLS & IPsec",
  "Web & system security",
  "Contemporary crypto",
];
export const labs = [];
let group = 0;
function add(title, inputs, description, lesson, run, kind = "CALCULATION") {
  labs.push({ group, title, inputs, description, lesson, run, kind });
}
function model(title, inputs, description, lesson, run) {
  add(title, inputs, description, lesson, run, "MODEL");
}
add(
  "Extended Euclidean algorithm",
  { a: 240, b: 46 },
  "Find the GCD and Bézout coefficients.",
  "The coefficients express the GCD as a linear combination.",
  (a, b) => {
    a = num(a, 1);
    b = num(b, 1);
    const { g, x, y, steps } = egcd(a, b);
    return (
      steps + "\n\nGCD = " + g + " = " + a + " × " + x + " + " + b + " × " + y
    );
  },
);
add(
  "Modular inverse",
  { a: 17, Modulus: 3120 },
  "Solve ax ≡ 1 modulo n.",
  "Try 6 modulo 9. A common factor prevents inversion.",
  (a, n) => "Inverse = " + inv(num(a), num(n, 2)),
);
add(
  "Primality & factorization",
  { n: 221 },
  "Test an integer up to one million by trial division.",
  "Finding a nontrivial divisor proves compositeness.",
  (v) => {
    const f = factor(num(v, 2, 1000000));
    return f.length === 1 ? "Prime" : "Composite = " + f.join(" × ");
  },
);
add(
  "Fermat primality test",
  { Base: 2, n: 561 },
  "Compute a^(n−1) mod n and compare with trial division.",
  "561 is a Carmichael number. Passing this test alone does not prove primality.",
  (a, n) => {
    n = num(n, 2);
    a = num(a, 1, n - 1);
    const r = pow(a, n - 1, n);
    return (
      "Residue = " +
      r +
      "\n" +
      (r === 1 ? "Pass" : "Fail") +
      "\nTrial division → " +
      (factor(n).length === 1 ? "prime" : "composite")
    );
  },
);
add(
  "Euler’s theorem",
  { a: 7, n: 40 },
  "Compute the totient and a^φ(n) mod n.",
  "The residue must be 1 when a and n are coprime.",
  (a, n) => {
    a = num(a);
    n = num(n, 2);
    let t = n;
    for (const f of new Set(factor(n))) t = (t / f) * (f - 1);
    return (
      "φ(n) = " + t + "\nGCD = " + egcd(a, n).g + "\nResidue = " + pow(a, t, n)
    );
  },
);
add(
  "Chinese remainder theorem",
  { a: 2, m: 3, b: 3, n: 5 },
  "Solve x ≡ a mod m and x ≡ b mod n for coprime moduli.",
  "The solution repeats every m × n.",
  (a, m, b, n) => {
    a = num(a);
    m = num(m, 2);
    b = num(b);
    n = num(n, 2);
    return (
      "x ≡ " +
      ((a % m) + m * mod((b - (a % m)) * inv(m, n), n)) +
      " mod " +
      m * n
    );
  },
);
add(
  "Discrete logarithm",
  { Base: 5, Target: 8, Prime: 23 },
  "Find the smallest x such that g^x ≡ target in a tiny group.",
  "A generator reaches every nonzero residue.",
  (g, t, p) => {
    p = prime(p);
    g = num(g, 1, p - 1);
    t = num(t, 1, p - 1);
    for (let i = 0; i < p - 1; i++)
      if (pow(g, i, p) === t)
        return "x = " + i + "\n" + g + "^" + i + " mod " + p + " = " + t;
    return "Target outside this subgroup.";
  },
);
add(
  "AES finite field GF(2⁸)",
  { "Byte A (hex)": "57", "Byte B (hex)": "83" },
  "Multiply byte polynomials modulo x⁸ + x⁴ + x³ + x + 1.",
  "XOR adds field elements. Reduction uses the AES polynomial 0x11b.",
  (a, b) => {
    ensure(
      [a, b].every((x) => /^[a-f\d]{2}$/i.test(x)),
      "Enter two hexadecimal digits per byte.",
    );
    a = parseInt(a, 16);
    b = parseInt(b, 16);
    return (
      "Product = 0x" +
      gf(a, b).toString(16) +
      "\nSum = 0x" +
      (a ^ b).toString(16)
    );
  },
);
group = 1;
add(
  "Random bit generator",
  { "Byte count": 32 },
  "Draw random bytes using the browser CSPRNG.",
  "Run twice and compare. Visual differences alone do not prove randomness.",
  (n) => hex(random(num(n, 1, 128))),
);
add(
  "AES modes · CBC, CTR and GCM",
  text,
  "Encrypt the same message in three modes using a fresh key.",
  "GCM includes a 16-byte tag. CTR preserves length. CBC pads to a block boundary.",
  async (msg) => {
    const raw = random(32),
      out = [];
    for (const name of ["AES-CBC", "AES-CTR", "AES-GCM"]) {
      const key = await subtle.importKey("raw", raw, name, false, [
        "encrypt",
        "decrypt",
      ]);
      const params =
        name === "AES-CTR"
          ? { name, counter: random(16), length: 64 }
          : { name, iv: random(name === "AES-GCM" ? 12 : 16) };
      const enc = await subtle.encrypt(params, key, bytes(msg));
      out.push(
        name +
          " · " +
          enc.byteLength +
          " bytes\n" +
          b64(enc) +
          "\nRecovered: " +
          new TextDecoder().decode(await subtle.decrypt(params, key, enc)),
      );
    }
    return out.join("\n\n");
  },
);
add(
  "ECB pattern leakage",
  { "Repeated block": "ABCDEFGHIJKLMNOP" },
  "Compare two identical 16-byte blocks under AES-ECB and AES-CBC.",
  "ECB exposes repeated blocks. This legacy demonstration is isolated from chat.",
  (s) => {
    ensure(bytes(s).length === 16, "Use exactly 16 UTF-8 bytes.");
    const key = Legacy.enc.Hex.parse(hex(random(16)));
    return ["ECB", "CBC"]
      .map((m) => {
        const v = Legacy.AES.encrypt(s + s, key, {
          mode: Legacy.mode[m],
          iv: Legacy.enc.Hex.parse(hex(random(16))),
          padding: Legacy.pad.NoPadding,
        }).ciphertext.toString();
        return m + "\n" + v.slice(0, 32) + "\n" + v.slice(32);
      })
      .join("\n\n");
  },
  "LEGACY",
);
add(
  "DES block vector",
  { "Key (16 hex)": "133457799BBCDFF1", "Block (16 hex)": "0123456789ABCDEF" },
  "Run a single DES block without padding.",
  "DES has only 56 effective key bits and is obsolete.",
  (k, m) => {
    ensure(
      [k, m].every((x) => /^[0-9a-f]{16}$/i.test(x)),
      "Each value must be 16 hexadecimal digits.",
    );
    return Legacy.DES.encrypt(
      Legacy.enc.Hex.parse(m),
      Legacy.enc.Hex.parse(k),
      { mode: Legacy.mode.ECB, padding: Legacy.pad.NoPadding },
    ).ciphertext.toString();
  },
  "LEGACY",
);
add(
  "IDEA arithmetic",
  { a: 65535, b: 2 },
  "Compare the three operations in an IDEA round on 16-bit words.",
  "For IDEA multiplication the bit pattern zero represents 65536. This exercise models the operations only.",
  (a, b) => {
    a = num(a, 0, 65535);
    b = num(b, 0, 65535);
    return (
      "XOR = " +
      (a ^ b) +
      "\nAddition mod 65536 = " +
      ((a + b) % 65536) +
      "\nIDEA product = " +
      ((((a || 65536) * (b || 65536)) % 65537) % 65536)
    );
  },
  "MODEL",
);
add(
  "RC4 stream vector",
  { Key: "Key", Message: "Plaintext" },
  "Run a historical stream cipher with a sample key.",
  "RC4 has biased output. Use it only for coursework.",
  (k, m) =>
    Legacy.RC4.encrypt(m, Legacy.enc.Utf8.parse(k)).ciphertext.toString(),
  "LEGACY",
);
group = 2;
add(
  "Textbook RSA",
  { p: 61, q: 53, e: 17, Message: 65 },
  "Derive the private exponent, encrypt and decrypt a small number.",
  "Raw RSA is deterministic. The chat uses OAEP padding for key transport.",
  (...args) => {
    const { n, phi, d, cipher, plain } = rsa(...args);
    return (
      "n = " +
      n +
      "\nφ = " +
      phi +
      "\nd = " +
      d +
      "\nCiphertext = " +
      cipher +
      "\nRecovered = " +
      plain
    );
  },
  "TOY",
);
add(
  "Diffie–Hellman exchange",
  { Alice: 6, Bob: 15 },
  "Use generator 5 and prime 23. Change either private exponent.",
  "Both sides compute g^(ab) without transmitting that value.",
  (a, b) => {
    a = num(a, 1, 21);
    b = num(b, 1, 21);
    const A = pow(5, a, 23),
      B = pow(5, b, 23);
    return (
      "Public A = " +
      A +
      "\nPublic B = " +
      B +
      "\nAlice derives " +
      pow(B, a, 23) +
      "\nBob derives " +
      pow(A, b, 23)
    );
  },
  "TOY",
);
model(
  "Unauthenticated DH substitution",
  { Alice: 6, Bob: 15, Intermediary: 8 },
  "Compare a direct exchange with an intermediary in a fixed classroom group.",
  "Matching keys alone do not establish identity. Compare authenticated fingerprints.",
  (a, b, m) => {
    a = num(a, 1, 21);
    b = num(b, 1, 21);
    m = num(m, 1, 21);
    return (
      "Direct secret = " +
      pow(5, a * b, 23) +
      "\nAlice ↔ intermediary = " +
      pow(5, a * m, 23) +
      "\nIntermediary ↔ Bob = " +
      pow(5, b * m, 23)
    );
  },
);
add(
  "Elliptic curve point addition",
  { Scalar: 7 },
  "Compute kG on y² = x³ + 2x + 2 over F₁₇, G = (5,1).",
  "The point at infinity is the identity. Try scalar 19.",
  (k) => {
    const G = [5, 1],
      out = [];
    let P = null;
    for (let i = 1; i <= num(k, 1, 38); i++) {
      P = point(P, G);
      out.push(i + "G = " + (P ? "(" + P + ")" : "∞"));
    }
    return out.join("\n");
  },
  "TOY",
);
add(
  "ElGamal encryption",
  { Message: 12, Private: 6, Ephemeral: 7 },
  "Encrypt in the group modulo 23 using generator 5.",
  "Fresh ephemeral exponents are essential in real protocols.",
  (m, x, k) => {
    m = num(m, 1, 22);
    x = num(x, 1, 21);
    k = num(k, 1, 21);
    const y = pow(5, x, 23),
      a = pow(5, k, 23),
      b = (m * pow(y, k, 23)) % 23;
    return (
      "Public key = " +
      y +
      "\nPair = (" +
      a +
      ", " +
      b +
      ")\nRecovered = " +
      ((b * inv(pow(a, x, 23), 23)) % 23)
    );
  },
  "TOY",
);
add(
  "Multiplicative homomorphism",
  { a: 12, b: 8 },
  "Multiply two raw RSA ciphertexts modulo 3233, then decrypt.",
  "The product survives decryption. This malleability is inappropriate for ordinary message encryption.",
  (a, b) => {
    a = num(a, 0, 3232);
    b = num(b, 0, 3232);
    const product = (pow(a, 17, 3233) * pow(b, 17, 3233)) % 3233;
    return (
      "Encrypted product = " +
      product +
      "\nDecrypted = " +
      pow(product, 2753, 3233) +
      "\na × b mod n = " +
      ((a * b) % 3233)
    );
  },
  "TOY",
);
add(
  "Shamir secret sharing",
  { Secret: 93, "Share A": 1, "Share B": 3 },
  "Generate three shares of a linear polynomial over F₂₅₇. Select two different indices.",
  "Two points determine a line. One share cannot uniquely determine its intercept.",
  (s, a, b) => {
    s = num(s, 0, 256);
    a = num(a, 1, 3);
    b = num(b, 1, 3);
    ensure(a !== b, "Choose distinct shares.");
    let t;
    do {
      t = crypto.getRandomValues(new Uint16Array(1))[0];
    } while (t === 65535);
    const shares = [1, 2, 3].map((i) => [i, (s + i * t) % 257]);
    return (
      shares.map((p) => "(" + p + ")").join("\n") +
      "\nRecovered secret = " +
      reconstruct(shares[a - 1], shares[b - 1])
    );
  },
  "TOY",
);
group = 3;
add(
  "Digest comparison",
  text,
  "Compare output lengths for the same UTF-8 input.",
  "MD5 and SHA-1 are historical examples with broken collision resistance.",
  async (m) => {
    const rows = ["MD5 · legacy\n" + Legacy.MD5(m)];
    for (const name of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"])
      rows.push(name + "\n" + (await digest(name, m)));
    return rows.join("\n\n");
  },
);
add(
  "SHA-256 avalanche",
  { A: "Hello", B: "hello" },
  "Count changed output bits after altering the input.",
  "A single example does not measure collision resistance.",
  async (a, b) => {
    const x = await hash(bytes(a)),
      y = await hash(bytes(b));
    let n = 0;
    for (let i = 0; i < x.length; i++)
      n += (parseInt(x[i], 16) ^ parseInt(y[i], 16))
        .toString(2)
        .replaceAll("0", "").length;
    return n + " of 256 bits differ\n\n" + x + "\n" + y;
  },
);
add(
  "Birthday probability",
  { "Digest bits": 16, Samples: 302 },
  "Estimate the chance of a repeated uniform digest with the birthday approximation.",
  "Around 2^(b/2) samples suffice for a substantial chance of a collision in b bits.",
  (b, n) => {
    b = num(b, 4, 512);
    n = num(n, 1, 1000000000);
    return (
      "Approximate collision probability\n" +
      (100 * -Math.expm1((-n * (n - 1)) / 2 ** (b + 1))).toPrecision(5) +
      "%"
    );
  },
);
add(
  "Truncated hash collision",
  { Prefix: "class" },
  "Search up to 1024 classroom strings for a shared 12-bit SHA-256 prefix.",
  "Only three hexadecimal digits collide. The full hashes can be compared below.",
  async (s) => {
    const seen = new Map();
    for (let i = 0; i < 1024; i++) {
      const m = s + i,
        h = await hash(bytes(m)),
        k = h.slice(0, 3);
      if (seen.has(k))
        return (
          "After " + (i + 1) + " samples\n" + seen.get(k) + "\n" + m + "\n" + h
        );
      seen.set(k, m + "\n" + h);
    }
    return "No repeated prefix in this run.";
  },
  "TOY",
);
add(
  "HMAC-SHA-256",
  { Key: "demo-key", Original: sample, Received: sample },
  "Authenticate the original, then verify the received text.",
  "Both parties need the same secret. Change only the received message.",
  async (k, a, b) => {
    const key = await subtle.importKey(
      "raw",
      bytes(k),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
    const mac = await subtle.sign("HMAC", key, bytes(a));
    return (
      hex(mac) +
      "\n" +
      ((await subtle.verify("HMAC", key, mac, bytes(b)))
        ? "Valid MAC"
        : "Rejected")
    );
  },
);
group = 4;
async function signature(name, a, b) {
  const ec = name === "ECDSA";
  const params = ec
    ? { name, namedCurve: "P-256" }
    : {
        name,
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      };
  const sign = ec ? { name, hash: "SHA-256" } : { name, saltLength: 32 };
  const pair = await subtle.generateKey(params, false, ["sign", "verify"]);
  const sig = await subtle.sign(sign, pair.privateKey, bytes(a));
  return (
    ((await subtle.verify(sign, pair.publicKey, sig, bytes(b)))
      ? "Verified"
      : "Invalid signature") +
    "\n" +
    sig.byteLength +
    " signature bytes\n" +
    b64(sig)
  );
}
for (const name of ["ECDSA", "RSA-PSS"])
  add(
    name + " signature",
    { Signed: sample, Received: sample },
    "Generate a fresh signing key and verify the received message.",
    "Change one character in Received to test the public verification key.",
    (a, b) => signature(name, a, b),
  );
add(
  "ElGamal signature",
  { "Message representative": 13, "Private key": 6, Nonce: 7 },
  "Compute r and s with p = 23 and g = 5. Choose a nonce coprime to 22.",
  "Signatures require a secret nonce that is never reused.",
  (h, x, k) => {
    h = num(h, 0, 21);
    x = num(x, 1, 21);
    k = num(k, 1, 21);
    const y = pow(5, x, 23),
      r = pow(5, k, 23),
      s = mod((h - x * r) * inv(k, 22), 22);
    return (
      "Signature (" +
      r +
      ", " +
      s +
      ")\ng^h mod p = " +
      pow(5, h, 23) +
      "\ny^r × r^s mod p = " +
      ((pow(y, r, 23) * pow(r, s, 23)) % 23)
    );
  },
  "TOY",
);
add(
  "Signed challenge–response",
  { Challenge: "meeting-1", ResponseFor: "meeting-1" },
  "A verifier creates a fresh random nonce for a session label. A client signs the nonce with its response label.",
  "A signature bound to a different session label fails verification.",
  (a, b) => {
    const nonce = hex(random(24));
    return signature("ECDSA", nonce + b, nonce + a);
  },
);
model(
  "Kerberos ticket lifetime",
  {
    "Lifetime (minutes)": 60,
    "Elapsed minutes": 12,
    "Clock skew (seconds)": 45,
  },
  "Trace ticket use with an illustrative five-minute skew tolerance.",
  "Kerberos also checks cryptographic authenticators, identities and replay state.",
  (life, age, skew) => {
    return (
      "AS → ticket-granting ticket\nTGS → service ticket\nService → " +
      (num(age) >= num(life, 1)
        ? "expired"
        : num(skew) > 300
          ? "clock skew too large"
          : "time checks passed")
    );
  },
);
model(
  "X.509 & PKI trust checks",
  {
    "Expected host": "lab.example",
    "Certificate DNS name": "lab.example",
    "Days remaining": 30,
    "Trusted root (1 or 0)": 1,
  },
  "Check an exact DNS name, a simplified expiry flag and a trust anchor.",
  "Real certificate path validation also checks signatures, constraints, usage and other policy requirements.",
  (host, dns, days, root) => {
    const fail = [];
    if (host.toLowerCase() !== dns.toLowerCase()) fail.push("DNS mismatch");
    if (!num(days)) fail.push("Expired");
    if (!num(root, 0, 1)) fail.push("Unknown CA");
    return (
      "Root CA → intermediary → leaf\n" +
      (fail.join("\n") || "Three modeled checks passed")
    );
  },
);
group = 5;
model(
  "TLS 1.3 handshake",
  { "Certificate valid (1 or 0)": 1, "Finished valid (1 or 0)": 1 },
  "Trace a full certificate-based handshake without early data.",
  "The Finished messages authenticate the handshake transcript. SSL is obsolete.",
  (cert, finished) => {
    let result =
      "ClientHello + key share\nServerHello + key share\nEncryptedExtensions\nCertificate + CertificateVerify\n";
    if (!num(cert, 0, 1)) return result + "Abort · rejected credentials";
    return (
      result +
      (num(finished, 0, 1)
        ? "Server Finished\nClient Finished\nApplication data"
        : "Abort · Finished mismatch")
    );
  },
);
add(
  "TLS transcript digest",
  {
    "Client hello label": "client-random-A",
    "Server hello label": "server-random-B",
  },
  "Hash a simplified pair of framed handshake labels. Edit either label and compare.",
  "This exercise uses JSON framing. TLS hashes binary handshake messages.",
  async (a, b) => hash(bytes(JSON.stringify([a, b]))),
  "MODEL",
);
model(
  "IPsec ESP encapsulation",
  { "Tunnel mode (1 or 0)": 1, "Payload bytes": 1000, "ESP padding bytes": 2 },
  "Estimate IPv4 ESP packet size with 20-byte IP headers, 8-byte ESP header, 8-byte IV and 16-byte tag.",
  "Tunnel mode protects the inner IP header. Padding and header sizes vary by configuration.",
  (t, n, p) => {
    const tunnel = num(t, 0, 1),
      total =
        20 + 8 + 8 + 20 * tunnel + num(n, 1, 65000) + num(p, 0, 255) + 2 + 16;
    return (
      "IP | ESP | IV | [ " +
      (tunnel ? "inner IP | " : "") +
      "payload | padding | trailer ] | tag\nTotal = " +
      total +
      " bytes\n" +
      (total > 1500 ? "Exceeds example MTU of 1500" : "Within example MTU")
    );
  },
);
model(
  "ESP anti-replay window",
  {
    "Highest authenticated sequence": 100,
    "Incoming sequence": 95,
    "Already marked (1 or 0)": 0,
  },
  "Evaluate a 64-packet sliding window without sequence wraparound.",
  "Advance the window only after the packet authenticates.",
  (high, incoming, seen) => {
    high = num(high, 1);
    incoming = num(incoming, 1);
    return incoming > high
      ? "New high sequence · verify then slide"
      : incoming <= high - 64
        ? "Too old"
        : num(seen, 0, 1)
          ? "Duplicate rejected"
          : "In window · verify before marking";
  },
);
group = 6;
model(
  "OpenPGP and S/MIME",
  { "S/MIME (1) or OpenPGP (0)": 0, Recipients: 3, "Sign first (1 or 0)": 1 },
  "Trace a signed or unsigned hybrid email envelope.",
  "This diagram models key distribution. It does not produce a standards-compliant email.",
  (smime, n, signed) => {
    return (
      (num(smime, 0, 1)
        ? "S/MIME · X.509 certificates"
        : "OpenPGP · verified public keys") +
      "\n" +
      (num(signed, 0, 1) ? "Sign content → " : "") +
      "Encrypt content once\nProtect one session key separately for " +
      num(n, 1, 100) +
      " recipients\nRecipient recovers key → decrypts" +
      (+signed ? " → verifies signature" : "")
    );
  },
);
add(
  "SET dual-signature digest",
  { "Order information": "Book 2", "Payment reference": "Test token 9" },
  "Compute a teaching version of the linked order and payment digest with SHA-256.",
  "A dual signature signs the combined digest. Each party can use the other field’s digest without seeing that field.",
  async (o, p) => {
    const order = await subtle.digest("SHA-256", bytes(o)),
      payment = await subtle.digest("SHA-256", bytes(p));
    return (
      "Order digest\n" +
      hex(order) +
      "\nPayment digest\n" +
      hex(payment) +
      "\nCombined digest\n" +
      (await hash(
        new Uint8Array([...new Uint8Array(payment), ...new Uint8Array(order)]),
      ))
    );
  },
  "MODEL",
);
add(
  "Password derivation · PBKDF2",
  { "Sample only": "example phrase", Iterations: 100000 },
  "Derive 256 bits with SHA-256 and a fresh 16-byte salt. Use fictional input.",
  "A salt changes the derived value for repeated input. This is a timing experiment, not a password policy.",
  async (s, n) => {
    const salt = random(16),
      base = await subtle.importKey("raw", bytes(s), "PBKDF2", false, [
        "deriveBits",
      ]);
    const start = performance.now(),
      out = await subtle.deriveBits(
        {
          name: "PBKDF2",
          hash: "SHA-256",
          iterations: num(n, 1000, 600000),
          salt,
        },
        base,
        256,
      );
    return (
      "Salt = " +
      hex(salt) +
      "\nOutput = " +
      hex(out) +
      "\nTime = " +
      (performance.now() - start).toFixed(2) +
      " ms"
    );
  },
);
model(
  "Web cookie attributes",
  { "HTTPS (1 or 0)": 1, "Secure (1 or 0)": 1, "HttpOnly (1 or 0)": 1 },
  "Inspect transport eligibility and script visibility of a sample session cookie.",
  "SameSite, domain, path and browser policy also affect cookie use.",
  (https, secure, httpOnly) => {
    return (
      (num(secure, 0, 1) && !num(https, 0, 1)
        ? "Withheld over HTTP"
        : "Eligible under transport check") +
      "\n" +
      (num(httpOnly, 0, 1) ? "Hidden from document.cookie" : "Script-readable")
    );
  },
);
model(
  "Firewall policy",
  { "Destination port": 443, "Allowlisted ports": "80,443" },
  "Apply a default-deny policy to one fictional inbound TCP connection.",
  "This example evaluates port rules only. Real policies also consider direction, addresses and connection state.",
  (port, list) => {
    return list
      .split(",")
      .map((x) => num(x.trim(), 1, 65535))
      .includes(num(port, 1, 65535))
      ? "Allow · matching rule"
      : "Deny · default policy";
  },
);
model(
  "Intrusion detection",
  { "Failed logins per minute": "1,2,1,9,7,0", "Alert threshold": 5 },
  "Evaluate a fictional time series against a threshold.",
  "An alert needs review. A high failure count could indicate a configuration problem.",
  (list, limit) => {
    const n = num(limit, 1);
    return list
      .split(",")
      .map(
        (v, i) =>
          "Minute " +
          (i + 1) +
          " · " +
          (num(v.trim()) >= n ? "Review" : "Normal"),
      )
      .join("\n");
  },
);
model(
  "Trusted systems · access control",
  { "Subject clearance (0–3)": 2, "Object classification (0–3)": 1 },
  "Evaluate confidentiality rules in a simplified Bell–LaPadula model.",
  "No read up and no write down address confidentiality. Other access rules can still deny an operation.",
  (s, o) => {
    s = num(s, 0, 3);
    o = num(o, 0, 3);
    return (
      "Read: " +
      (s >= o ? "permitted" : "denied") +
      "\nWrite: " +
      (s <= o ? "permitted" : "denied")
    );
  },
);
group = 7;
add(
  "ML-KEM-768 encapsulation",
  { "Alter ciphertext (1 or 0)": 0 },
  "Generate a post-quantum key pair, encapsulate a shared secret and decapsulate it locally.",
  "Changing the ciphertext produces a different shared secret through implicit rejection. Chat uses classical public-key algorithms.",
  async (alter) => {
    const { secretKey, publicKey } = kem.keygen();
    const { cipherText, sharedSecret } = kem.encapsulate(publicKey);
    if (num(alter, 0, 1)) cipherText[0] ^= 1;
    const received = kem.decapsulate(cipherText, secretKey);
    return (
      "Public key: " +
      publicKey.length +
      " bytes\nCiphertext: " +
      cipherText.length +
      " bytes\nShared secret: " +
      received.length +
      " bytes\nSecrets match: " +
      (hex(sharedSecret) === hex(received))
    );
  },
);
add(
  "Merkle tree commitment",
  { "Leaf A": "Alice", "Leaf B": "Bob", "Leaf C": "Carol", "Leaf D": "Dan" },
  "Commit to four ordered records with a binary SHA-256 tree.",
  "Leaf and branch prefixes separate the node types. A single leaf change affects its path to the root.",
  async (...v) => {
    const h = async (b) =>
      new Uint8Array(await subtle.digest("SHA-256", new Uint8Array(b)));
    const [a, b, c, d] = await Promise.all(v.map((x) => h([0, ...bytes(x)])));
    const left = await h([1, ...a, ...b]),
      right = await h([1, ...c, ...d]);
    return (
      "Left branch\n" +
      hex(left) +
      "\nRight branch\n" +
      hex(right) +
      "\nRoot\n" +
      hex(await h([1, ...left, ...right]))
    );
  },
);
