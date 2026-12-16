import { identity, contact, seal, open, bytes, hash } from "./crypto.js";
import { transform } from "./classic.js";
const $ = (id) => document.getElementById(id);
const put = (id, value) => ($(id).textContent = value);
let timer;
function note(text) {
  put("notice", text);
  $("notice").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("notice").hidden = true), 4200);
}
const tabs = [...document.querySelectorAll("nav button")];
tabs.forEach(
  (button, i) =>
    (button.onclick = () => {
      tabs.forEach((b) => b.classList.toggle("active", b === button));
      document
        .querySelectorAll("section")
        .forEach((s, j) => (s.hidden = i !== j));
    }),
);
$("wave").innerHTML =
  Array.from({ length: 32 }, (_, i) => {
    const y = 10 + i * 4.2;
    return `<path d="M0 ${y} C165 ${y},135 ${140 - y},250 75 S370 ${y},500 ${140 - y}" stroke="#70e9ba" opacity="${0.22 + i * 0.015}" fill="none"/>`;
  }).join("") +
  `<circle cx="250" cy="75" r="44" fill="#0c5148" stroke="#80ecc3" stroke-opacity=".5"/><circle cx="250" cy="75" r="34" fill="#acffda"/><path d="M240 72v-6a10 10 0 0 1 20 0v6" stroke="#094438" fill="none" stroke-width="4"/><rect x="235" y="71" width="30" height="23" rx="5" fill="#094438"/><circle cx="250" cy="81" r="3" fill="#acffda"/>`;
let me,
  bob,
  other,
  peer,
  packet,
  bus,
  local = true,
  manual = false,
  swapped = false,
  epoch = 0;
const relay = location.host === "127.0.0.1:8787";
if (relay) $("transport").options[1].text = "WebSocket pair";
function info() {
  const rsa = $("mode").value === "RSA";
  $("details").replaceChildren();
  for (const [label, value] of Object.entries({
    "Key establishment": rsa ? "RSA-OAEP · 2048" : "ECDH · P-256 + HKDF",
    Encryption: "AES-256-GCM",
    Signature: "ECDSA · SHA-256",
  })) {
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    $("details").append(dt, dd);
  }
}
function clearPacket() {
  packet = null;
  $("copy").disabled = $("tamper").disabled = $("replay").disabled = true;
  put("packet", "Send a message to inspect the ciphertext.");
  put("received", "Decrypted messages will appear here.");
  $("received").className = "";
  put("result", "");
  info();
}
function refresh() {
  put("sender", local ? (swapped ? "BOB" : "ALICE") : "YOU");
  put("receiver", local ? (swapped ? "ALICE" : "BOB") : "YOU");
  put(
    "route",
    local
      ? swapped
        ? "Bob to Alice"
        : "Alice to Bob"
      : other
        ? "Peer connected"
        : "Waiting for peer",
  );
  put("state", other ? "CHANNEL READY" : "PAIRING");
  $("send").disabled = !other;
  $("read").disabled = !other;
}
async function connect() {
  const version = ++epoch;
  bus?.close();
  bus = null;
  local = $("transport").selectedIndex === 0;
  manual = $("transport").selectedIndex === 2;
  $("switch").hidden = !local;
  for (const id of ["exchange", "incoming", "read"]) $(id).hidden = !manual;
  $("peer").value = $("incoming").value = "";
  other = peer = null;
  clearPacket();
  refresh();
  put(
    "context",
    local
      ? "Two identities in this browser. Keys expire on refresh."
      : manual
        ? "Exchange public cards below. Keep this page open."
        : "Open this page in another tab and select the same channel. Compare identities.",
  );
  if (local) {
    const target = swapped ? me : bob;
    const pair = await Promise.all([
      contact(target.card),
      contact((swapped ? bob : me).card),
    ]);
    if (version !== epoch) return;
    [other, peer] = pair;
    refresh();
  } else if (!manual) {
    bus = relay
      ? new WebSocket("ws://127.0.0.1:8787")
      : new BroadcastChannel("cipherlane-v1");
    bus.onmessage = async (e) => {
      if (version !== epoch) return;
      try {
        const data = JSON.parse(e.data);
        if (data.card) {
          const next = await contact(data.card);
          if (version !== epoch || other || next.id === me.id) return;
          other = next;
          refresh();
          transmit({ card: me.card });
        } else if (other && data.header?.[3] === me.id)
          await receive(data, me, other, version);
      } catch {
        note("Packet rejected. Check identities and signature.");
      }
    };
    if (relay) {
      bus.onopen = () => {
        if (version === epoch) transmit({ card: me.card });
      };
      bus.onclose = () => {
        if (version === epoch) {
          other = null;
          refresh();
          note("Relay disconnected. Reconnect by selecting the channel again.");
        }
      };
    } else transmit({ card: me.card });
  }
}
function transmit(data) {
  if (relay) bus.send(JSON.stringify(data));
  else bus.postMessage(JSON.stringify(data));
}
async function inspect(data, canTest, version) {
  const digest = await hash(bytes(data.body));
  if (version !== epoch) return;
  packet = data;
  $("mode").value = data.header[1];
  info();
  put(
    "packet",
    "CIPHERTEXT + TAG\n" +
      data.body +
      "\n\nIV   " +
      data.header[5] +
      "\nSHA-256 (Base64 text)   " +
      digest,
  );
  $("copy").disabled = false;
  $("tamper").disabled = $("replay").disabled = !canTest;
}
async function receive(data, to, from, version) {
  const text = await open(to, from, data);
  if (version !== epoch) return;
  await inspect(data, true, version);
  if (version !== epoch) return;
  put("received", text);
  $("received").className = "good";
  put("result", "✓ Signature and authentication tag verified.");
}
$("send").onclick = async () => {
  const version = epoch;
  if (!$("message").value.trim()) return note("Write a message first.");
  $("send").disabled = true;
  try {
    const data = await seal(
      local && swapped ? bob : me,
      other,
      $("message").value,
      $("mode").value,
    );
    if (version !== epoch) return;
    if (local) await receive(data, swapped ? me : bob, peer, version);
    else {
      if (!manual) transmit(data);
      await inspect(data, false, version);
      if (version === epoch)
        put(
          "result",
          manual
            ? "Copy the packet and share it with your peer."
            : "Packet sent. Check the other tab for receipt.",
        );
    }
  } catch {
    note("Delivery failed. Check your channel.");
  } finally {
    if (version === epoch) refresh();
  }
};
for (const action of ["tamper", "replay"])
  $(action).onclick = async () => {
    const data = structuredClone(packet);
    if (action === "tamper")
      data.body = (data.body.startsWith("A") ? "B" : "A") + data.body.slice(1);
    try {
      await open(local && !swapped ? bob : me, local ? peer : other, data);
      put("result", "Unexpected acceptance");
    } catch (e) {
      put("result", "Rejected · " + e.message);
    }
  };
$("keys").onclick = () => {
  if (!me) return note("Keys are still generating.");
  put(
    "prints",
    (local ? "Alice" : "You") +
      "\n" +
      me.id +
      "\n\n" +
      (local ? "Bob\n" + bob.id : "Peer\n" + (other?.id || "Waiting")),
  );
  $("dialog").showModal();
};
async function copy(data) {
  try {
    await navigator.clipboard.writeText(JSON.stringify(data));
    note("Copied to clipboard.");
  } catch {
    note("Allow clipboard access to copy.");
  }
}
$("copy").onclick = () => copy(packet);
$("copyCard").onclick = () => copy(me.card);
$("pair").onclick = async () => {
  const version = epoch;
  try {
    const next = await contact(JSON.parse($("peer").value));
    if (next.id === me.id) throw Error();
    if (version !== epoch) return;
    other = next;
    clearPacket();
    refresh();
    note("Card imported. Compare identities before sending.");
  } catch {
    note("Paste a valid public card from another session.");
  }
};
$("read").onclick = async () => {
  try {
    await receive(JSON.parse($("incoming").value), me, other, epoch);
  } catch (e) {
    note(
      e.message === "Replay blocked"
        ? e.message
        : "Invalid packet, signature or recipient.",
    );
  }
};
$("message").oninput = () =>
  put("count", bytes($("message").value).length + " bytes · UTF-8");
$("message").oninput();
$("mode").onchange = clearPacket;
$("reset").onclick = () => location.reload();
$("transport").disabled = $("switch").disabled = true;
$("transport").onchange = connect;
$("switch").onclick = () => {
  swapped = !swapped;
  connect();
};
info();
Promise.all([identity(), identity()])
  .then((pair) => {
    [me, bob] = pair;
    $("transport").disabled = $("switch").disabled = false;
    return connect();
  })
  .catch(() => note("Key generation failed. Use HTTPS or localhost."));

function solve(reverse) {
  const type = $("cipher").value;
  $("attack").hidden = true;
  try {
    const out = transform(type, $("plain").value, $("key").value, reverse);
    put("output", out);
    if (type === "Caesar") {
      $("attack").hidden = false;
      put(
        "shifts",
        Array.from(
          { length: 26 },
          (_, n) =>
            n +
            "  " +
            transform(type, reverse ? $("plain").value : out, String(n), true),
        ).join("\n"),
      );
    }
  } catch (e) {
    put("output", e.message);
  }
}
$("cipher").onchange = () => {
  const i = $("cipher").selectedIndex;
  $("key").hidden = i === 2 || i === 3;
  $("key").value = i === 0 ? "3" : "LEMON";
  put(
    "hint",
    [
      "Shift 0–25",
      "Alphabetic keyword",
      "Matrix [[3,3],[2,5]] · odd inputs padded with X",
      "6 × 6 square · A–Z then 0–9",
      "Keyword first, then 6 × 6 coordinates",
    ][i] + ". Spaces removed.",
  );
  solve(false);
};
$("cipher").onchange();
$("encrypt").onclick = () => solve(false);
$("decrypt").onclick = () => solve(true);
$("reuse").onclick = () => ($("plain").value = $("output").textContent);
$("run").onclick = async () => {
  if (!me) return note("Waiting for keys.");
  $("run").disabled = true;
  put("chart", "Running…");
  try {
    const a = await contact(me.card),
      b = await contact(bob.card),
      results = [];
    for (const size of [64, 1024, 16384])
      for (const mode of ["ECDH", "RSA"]) {
        const times = [],
          payload = "A".repeat(size);
        for (let i = 0; i < 16; i++) {
          const start = performance.now();
          const data = await seal(me, b, payload, mode);
          if ((await open(bob, a, data)) !== payload) throw Error();
          if (i) times.push(performance.now() - start);
        }
        results.push([
          mode + " · " + size + " bytes",
          times.sort((x, y) => x - y)[7],
        ]);
      }
    put("chart", "");
    for (const [label, value] of results) {
      const bar = document.createElement("meter");
      bar.max = Math.max(0.001, ...results.map((x) => x[1]));
      bar.value = value;
      $("chart").append(label + " — " + value.toFixed(2) + " ms", bar);
    }
  } catch {
    put("chart", "Benchmark failed. Reload and retry.");
  } finally {
    $("run").disabled = false;
  }
};
