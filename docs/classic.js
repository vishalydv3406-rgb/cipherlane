const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const index = (x) => alphabet.indexOf(x);
export function transform(type, input, key, reverse = false) {
  let text = input.toUpperCase().replace(/\s/g, "");
  const poly = type.includes("Polybius");
  if (poly && reverse) {
    if (!/^([1-6]{2})+$/.test(text))
      throw Error("Use pairs of digits from 1 to 6.");
    text = text.replace(
      /(..)/g,
      ([a, b]) => alphabet[(a - 1) * 6 + Number(b) - 1],
    );
  }
  if (
    !/^[A-Z]+$/.test(text) &&
    !(type === "Polybius" && /^[A-Z0-9]+$/.test(text))
  )
    throw Error("Use letters A–Z.");
  if (type === "Hill") {
    if (reverse && text.length % 2)
      throw Error("Hill ciphertext requires pairs.");
    const [a, b, c, d] = reverse ? [15, 17, 20, 9] : [3, 3, 2, 5];
    if (text.length % 2) text += "X";
    return text.replace(
      /(..)/g,
      ([x, y]) =>
        alphabet[(a * index(x) + b * index(y)) % 26] +
        alphabet[(c * index(x) + d * index(y)) % 26],
    );
  }
  if (type !== "Polybius") {
    const caesar = type === "Caesar";
    if (caesar ? !/^(\d|1\d|2[0-5])$/.test(key) : !/^[a-z]+$/i.test(key))
      throw Error("Check your key.");
    text = Array.from(text, (x, i) => {
      const shift = caesar
        ? Number(key)
        : index(key.toUpperCase()[i % key.length]);
      return alphabet[(index(x) + (reverse ? -shift : shift) + 26) % 26];
    }).join("");
  }
  return poly && !reverse
    ? Array.from(
        text,
        (x) => String(1 + Math.floor(index(x) / 6)) + ((index(x) % 6) + 1),
      ).join(" ")
    : text;
}
