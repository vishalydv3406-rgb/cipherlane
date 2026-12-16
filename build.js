import { build } from "esbuild";
import { writeFileSync, readFileSync } from "node:fs";
const licenses = new Set();
for (const name of ["chat", "labs"]) {
  const result = await build({
    entryPoints: ["src/" + name + ".js"],
    bundle: true,
    minify: true,
    format: "esm",
    target: "es2022",
    outfile: "docs/" + name + ".js",
    metafile: true,
    legalComments: "inline",
  });
  for (const file of Object.keys(result.metafile.inputs)) {
    const dep = file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1];
    if (dep) licenses.add(dep);
  }
}
let text = "";
for (const name of licenses)
  for (const file of [
    "LICENSE",
    "LICENSE.md",
    "LICENSE.txt",
    "LICENSE-MIT",
    "LICENSE-MIT.txt",
  ]) {
    try {
      text +=
        name +
        "\n" +
        readFileSync("node_modules/" + name + "/" + file, "utf8") +
        "\n\n";
      break;
    } catch {}
  }
writeFileSync("docs/licenses.txt", text);
