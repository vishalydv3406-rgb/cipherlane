import mqtt from "mqtt";
import {
  identity,
  contact,
  bytes,
  hash,
  seal,
  open,
  b64,
} from "../docs/crypto.js";
const $ = (id) => document.getElementById(id);
const show = (id, value) => ($(id).textContent = value);
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pages = location.hostname.endsWith(".github.io");
const publicRelay = pages && location.search === "?shared";
const c = crypto.subtle;
const status = (label, title) => {
  show("status", label);
  show("title", title);
};
const pending = new Map();
let publish,
  connected = false,
  confirmed = false,
  remote,
  me,
  lastSeen = 0,
  secret,
  topic,
  key,
  challenge,
  processing = Promise.resolve(),
  queued = 0;
const guest = location.hash.length > 1;
const now = () => Date.now();
function online() {
  return connected && confirmed && now() - lastSeen < 35000;
}
function refresh() {
  $("send").disabled = !online();
  if (!connected) status("RECONNECTING", "Connecting to relay…");
  else if (online()) status("CONNECTED", "Peer online");
  else
    status(
      "ROOM OPEN",
      confirmed
        ? "Peer offline"
        : guest
          ? "Waiting for host"
          : "Invite one person",
    );
}
async function send(obj) {
  const iv = rand(12);
  const body = await c.encrypt(
    { name: "AES-GCM", iv },
    key,
    bytes(JSON.stringify({ from: me.id, ...obj })),
  );
  if (!connected) throw Error();
  publish(b64(iv) + b64(body));
}
async function control(kind, extra = {}) {
  const packet = await seal(me, remote, JSON.stringify({ kind, ...extra }));
  await send({ packet });
}
function bubble(text, mine, mode) {
  $("empty").hidden = true;
  const box = document.createElement("div"),
    tag = document.createElement("span"),
    content = document.createElement("div");
  box.className = mine ? "mine" : "theirs";
  content.textContent = text;
  tag.textContent = (mine ? "You · sent" : "Peer · verified") + " · " + mode;
  box.append(content, tag);
  $("history").append(box);
  $("history").scrollTop = $("history").scrollHeight;
  return tag;
}
async function handle(raw) {
  const clear = await c.decrypt(
    { name: "AES-GCM", iv: un64(raw.slice(0, 16)) },
    key,
    un64(raw.slice(16)),
  );
  const msg = JSON.parse(new TextDecoder().decode(clear));
  if (msg.from === me.id || (remote && msg.from !== remote.id)) return;
  if (msg.card) {
    const peer = await contact(msg.card);
    if (peer.id !== msg.from) return;
    if (!remote) {
      remote = peer;
      await hello();
    }
    await control("proof", { nonce: msg.nonce });
    return;
  }
  if (!remote || !msg.packet) return;
  const data = JSON.parse(await open(me, remote, msg.packet));
  if (data.kind === "proof" && data.nonce === challenge) {
    confirmed = true;
    const code = await hash(bytes([topic, me.id, remote.id].sort().join(":")));
    show("code", code.slice(0, 24).match(/.{4}/g).join(" ").toUpperCase());
    show("fingerprints", "You\n" + me.id + "\n\nPeer\n" + remote.id);
  }
  if (!confirmed) return;
  lastSeen = now();
  refresh();
  if (data.kind === "text" && typeof data.text === "string") {
    bubble(data.text, false, msg.packet.header[1]);
    show("wire", JSON.stringify(msg.packet, null, 2));
    await control("ack", { id: msg.packet.header[4] });
  } else if (data.kind === "ack") {
    const tag = pending.get(data.id);
    if (tag) {
      tag.textContent = tag.textContent.replace("sent", "delivered");
      pending.delete(data.id);
    }
  }
}
function incoming(raw) {
  if (raw.length > 65536 || queued >= 30) return;
  queued++;
  processing = processing
    .then(() => handle(raw))
    .catch(() => {})
    .finally(() => queued--);
}
function hello() {
  return send({ card: me.card, nonce: challenge });
}
function ready() {
  connected = true;
  refresh();
  hello().catch(() => {});
}
function offline() {
  connected = false;
  refresh();
}
function socket() {
  const ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      (pages ? "cipherlane-relay-production.up.railway.app" : location.host) +
      "/room/" +
      topic,
  );
  publish = (payload) => ws.send(payload);
  ws.onopen = ready;
  ws.onmessage = (e) => incoming(e.data);
  ws.onclose = () => {
    offline();
    setTimeout(socket, 3500);
  };
}
async function start() {
  secret = guest
    ? location.hash.slice(1)
    : b64(rand(32))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replaceAll("=", "");
  if (!/^[\w-]{43}$/.test(secret)) throw Error();
  if (guest) history.replaceState(null, "", location.pathname);
  challenge = b64(rand(24));
  me = await identity();
  topic = await hash(bytes("cipherlane-room/" + secret));
  key = await c.importKey(
    "raw",
    un64(secret.replaceAll("-", "+").replaceAll("_", "/") + "="),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  $("invite").hidden = guest;
  $("invite").disabled = false;
  $("invite").onclick = async () => {
    const link = location.origin + location.pathname + (publicRelay ? "?shared" : "") + "#" + secret;
    try {
      await navigator.clipboard.writeText(link);
      show("help", "Invite copied. Send it privately to one person.");
    } catch {
      prompt("Copy your private invite", link);
    }
  };
  show(
    "privacy",
    publicRelay
      ? "Demo relay · EMQX public broker over WSS. Room traffic is encrypted before publishing. The broker can observe timing, IP addresses and packet sizes."
      : "Direct WebSocket relay · Encrypted room traffic. The relay can observe network metadata.",
  );
  refresh();
  if (publicRelay) {
    const channel = "cipherlane/v2/" + topic;
    const client = mqtt.connect("wss://broker.emqx.io:8084/mqtt", {
      reconnectPeriod: 4000,
      connectTimeout: 12000,
      timerVariant: "native",
      clean: true,
      keepalive: 25,
      resubscribe: false,
      queueQoSZero: false,
    });
    publish = (payload) => client.publish(channel, payload);
    client.on("connect", () =>
      client.subscribe(channel, (err, grants) => {
        if (!err && grants[0]?.qos === 0) ready();
        else offline();
      }),
    );
    client.on("message", (name, raw) => {
      if (name === channel && raw.length <= 65536) incoming(raw.toString());
    });
    client.on("close", offline);
    client.on("error", offline);
  } else socket();
  setInterval(() => {
    refresh();
    if (connected) hello().catch(() => {});
  }, 10000);
}
$("compose").onsubmit = async (e) => {
  e.preventDefault();
  if (!online() || !$("text").value.trim()) return;
  const text = $("text").value,
    mode = $("protocol").value;
  $("send").disabled = true;
  try {
    const packet = await seal(
      me,
      remote,
      JSON.stringify({ kind: "text", text }),
      mode,
    );
    await send({ packet });
    pending.set(packet.header[4], bubble(text, true, mode));
    show("wire", JSON.stringify(packet, null, 2));
    if ($("text").value === text) $("text").value = "";
    show("feedback", "");
  } catch {
    show("feedback", "Send failed. Check the connection and try again.");
  }
  refresh();
};
$("text").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("compose").requestSubmit();
  }
};
start().catch(() =>
  status("UNAVAILABLE", "Check the invite or start a new room"),
);
