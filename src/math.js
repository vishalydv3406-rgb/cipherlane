export const ensure = (ok, why = "Check the input range.") => {
  if (!ok) throw Error(why);
};
export function num(v, min = 0, max = 10000) {
  ensure(
    /^\d+$/.test(String(v)) && +v >= min && +v <= max,
    "Enter an integer from " + min + " to " + max + ".",
  );
  return +v;
}
export const mod = (a, p) => ((a % p) + p) % p;
export function pow(a, n, p) {
  let r = 1;
  for (; n; n = Math.floor(n / 2)) {
    if (n % 2) r = (r * a) % p;
    a = (a * a) % p;
  }
  return r % p;
}
export function egcd(a, b) {
  let x = 1,
    y = 0,
    u = 0,
    v = 1,
    steps = [];
  while (b) {
    const q = Math.floor(a / b);
    steps.push(a + " = " + q + " × " + b + " + " + (a % b));
    [a, b] = [b, a % b];
    [x, u] = [u, x - q * u];
    [y, v] = [v, y - q * v];
  }
  return { g: a, x, y, steps: steps.join("\n") };
}
export function inv(a, p) {
  const { g, x } = egcd(mod(a, p), p);
  ensure(g === 1, "No inverse. The numbers must be coprime.");
  return mod(x, p);
}
export function factor(n) {
  let out = [];
  for (let i = 2; i * i <= n; i++)
    while (n % i === 0) {
      out.push(i);
      n /= i;
    }
  if (n > 1) out.push(n);
  return out;
}
export function prime(v, max = 997) {
  const n = num(v, 2, max);
  ensure(factor(n).length === 1, "Choose a prime number.");
  return n;
}
export function gf(a, b) {
  let r = 0;
  while (b) {
    if (b & 1) r ^= a;
    a = (a << 1) ^ (a & 128 ? 283 : 0);
    b >>= 1;
  }
  return r;
}
export function point(P, Q) {
  if (!P) return Q;
  if (!Q) return P;
  const [x, y] = P,
    [u, v] = Q;
  if (x === u && mod(y + v, 17) === 0) return null;
  const s = mod(
    x === u ? (3 * x * x + 2) * inv(2 * y, 17) : (v - y) * inv(u - x, 17),
    17,
  );
  const a = mod(s * s - x - u, 17);
  return [a, mod(s * (x - a) - y, 17)];
}
export function rsa(p, q, e, m) {
  p = prime(p);
  q = prime(q);
  ensure(p !== q, "Use distinct primes.");
  const n = p * q,
    phi = (p - 1) * (q - 1);
  e = num(e, 2, phi - 1);
  m = num(m, 0, n - 1);
  const d = inv(e, phi),
    cipher = pow(m, e, n);
  return { n, phi, d, cipher, plain: pow(cipher, d, n) };
}
export function reconstruct(a, b) {
  const [[x, y], [u, v]] = [a, b];
  return mod((y * u - v * x) * inv(u - x, 257), 257);
}
