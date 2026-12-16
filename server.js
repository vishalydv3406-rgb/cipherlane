import http from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer, WebSocket } from "ws";
const address = "127.0.0.1:8787";
const server = http.createServer(async (req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url;
  if (
    req.headers.host !== address ||
    ![
      "/index.html",
      "/app.js",
      "/crypto.js",
      "/classic.js",
      "/style.css",
    ].includes(path)
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL("./docs" + path, import.meta.url));
    res.setHeader(
      "Content-Type",
      (path.endsWith("js")
        ? "text/javascript"
        : path.endsWith("css")
          ? "text/css"
          : "text/html") + "; charset=utf-8",
    );
    res.end(data);
  } catch {
    res.writeHead(500).end();
  }
});
const relay = new WebSocketServer({
  server,
  maxPayload: 65536,
  verifyClient: ({ origin, req }) =>
    origin === "http://" + address && req.headers.host === address,
});
relay.on("connection", (client) => {
  client.on("error", () => client.terminate());
  if (relay.clients.size > 2) return client.close(1008);
  client.on("message", (data) => {
    for (const peer of relay.clients)
      if (peer !== client && peer.readyState === WebSocket.OPEN)
        peer.send(data.toString());
  });
});
server.listen(8787, "127.0.0.1", () => console.log("http://" + address));
