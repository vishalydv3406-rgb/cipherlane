import http from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer, WebSocket } from "ws";
const port = Number(process.env.PORT || 8787);
const isPublic = !!process.env.PORT;
const files = new Set([
  "index.html",
  "chat.html",
  "style.css",
  "labs.html",
  "chat.js",
  "labs.js",
  "app.js",
  "crypto.js",
  "classic.js",
  "licenses.txt",
]);
const server = http.createServer(async (req, res) => {
  const file = req.url === "/" ? "index.html" : req.url.slice(1).split("?")[0];
  if (!files.has(file)) return res.writeHead(404).end();
  try {
    const data = await readFile(new URL("./docs/" + file, import.meta.url));
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        css: "text/css",
        html: "text/html",
        txt: "text/plain",
      }[file.split(".").pop()] + "; charset=utf-8",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.end(data);
  } catch {
    res.writeHead(500).end();
  }
});
const rooms = new Map();
const relay = new WebSocketServer({
  server,
  maxPayload: 65536,
  verifyClient: ({ origin, req }) => {
    const local =
      !isPublic &&
      req.headers.host === "127.0.0.1:8787" &&
      origin === "http://127.0.0.1:8787";
    return (
      (local || (isPublic && origin === "https://" + req.headers.host)) &&
      ((local && req.url === "/") || /^\/room\/[a-f0-9]{64}$/.test(req.url))
    );
  },
});
relay.on("connection", (socket, req) => {
  socket.on("error", () => socket.terminate());
  const room = rooms.get(req.url) || new Set();
  if (room.size >= 2 || relay.clients.size > 500) return socket.close(1008);
  room.add(socket);
  rooms.set(req.url, room);
  socket.on("close", () => {
    room.delete(socket);
    if (!room.size) rooms.delete(req.url);
  });
  socket.alive = true;
  socket.on("pong", () => (socket.alive = true));
  let since = Date.now(),
    count = 0;
  socket.on("message", (data) => {
    if (Date.now() - since > 10000) {
      since = Date.now();
      count = 0;
    }
    if (++count > 60) return socket.close(1008);
    for (const peer of room)
      if (
        peer !== socket &&
        peer.readyState === WebSocket.OPEN &&
        peer.bufferedAmount < 262144
      )
        peer.send(data.toString());
  });
});
setInterval(() => {
  for (const socket of relay.clients) {
    if (!socket.alive) socket.terminate();
    else {
      socket.alive = false;
      socket.ping();
    }
  }
}, 30000).unref();
server.listen(port, isPublic ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("Cipherlane on port", port),
);
