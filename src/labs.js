import { modules, labs } from "./catalog.js";
const $ = (id) => document.getElementById(id);
const set = (id, t) => ($(id).textContent = t);
set(
  "intro",
  labs.length +
    " experiments across eight modules. Toy algorithms and protocol models are for learning only.",
);
let serial = 0,
  current;
async function run() {
  const turn = ++serial;
  const args = Array.from(
    $("experiment").querySelectorAll("input"),
    (x) => x.value,
  );
  set("answer", "Calculating…");
  try {
    const result = await labs[current].run(...args);
    if (turn === serial) set("answer", result);
  } catch (e) {
    if (turn === serial) set("answer", e.message);
  }
}
function select(index) {
  current = index;
  const { group, title, inputs, description, lesson, kind } = labs[index];
  Array.from($("modules").children).forEach((b, i) =>
    b.classList.toggle("primary", i === group),
  );
  set("module", modules[group]);
  $("choices").replaceChildren();
  labs.forEach((lab, i) => {
    if (lab.group === group) $("choices").add(new Option(lab.title, String(i)));
  });
  $("choices").value = String(index);
  set("description", description);
  set("lesson", lesson);
  set("kind", kind);
  const form = $("experiment");
  form.replaceChildren();
  for (const [label, value] of Object.entries(inputs)) {
    const el = document.createElement("label"),
      input = document.createElement("input");
    el.textContent = label;
    input.value = value;
    input.maxLength = 256;
    input.required = true;
    input.autocomplete = "off";
    el.append(input);
    form.append(el);
  }
  const btn = document.createElement("button");
  btn.className = "primary";
  btn.textContent = "Run experiment →";
  form.append(btn);
  history.replaceState(null, "", "#lab-" + (index + 1));
  document.title = title + " · Cipherlane";
  run();
}
modules.forEach((title, i) => {
  const button = document.createElement("button"),
    label = document.createElement("b");
  label.textContent =
    "0" + (i + 1) + " / " + labs.filter((l) => l.group === i).length + " LABS";
  button.append(label, title);
  button.onclick = () => select(labs.findIndex((l) => l.group === i));
  $("modules").append(button);
});
$("experiment").onsubmit = (e) => {
  e.preventDefault();
  run();
};
$("choices").onchange = (e) => select(+e.target.value);
$("next").onclick = () => select((current + 1) % labs.length);
const start = Number(location.hash.slice(5)) - 1;
select(Number.isInteger(start) && labs[start] ? start : 0);
