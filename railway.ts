import type { ServerWebSocket } from "bun";
type State = { room: string; window: number; frames: number };
const rooms = new Map<string, Set<ServerWebSocket<State>>>();
Bun.serve<State>({
  hostname: "0.0.0.0",
  port: Number(process.env.PORT || 8080),
  fetch(req, server) {
    const room = new URL(req.url).pathname;
    if (room === "/") return new Response("Cipherlane WebSocket relay online");
    if (!/^\/room\/[a-f0-9]{64}$/.test(room) ||
        req.headers.get("origin") !== "https://vishalydv3406-rgb.github.io")
      return new Response("Forbidden", {status:403});
    if (server.pendingWebSockets >= 300 || rooms.get(room)?.size === 2)
      return new Response("Full", {status:429});
    if (server.upgrade(req,{data:{room,window:Date.now(),frames:0}})) return;
    return new Response("WebSocket required",{status:426});
  },
  websocket: {
    maxPayloadLength:65536,
    idleTimeout:75,
    backpressureLimit:262144,
    closeOnBackpressureLimit:true,
    open(ws){
      const key=ws.data.room;
      const peers=rooms.get(key) || new Set<ServerWebSocket<State>>();
      if(peers.size>=2) return ws.close(1008);
      peers.add(ws);
      rooms.set(key,peers);
    },
    message(ws,data){
      const s=ws.data;
      if(Date.now()-s.window>10000){s.window=Date.now();s.frames=0}
      if(++s.frames>60 || typeof data!=="string") return ws.close(1008);
      for(const peer of rooms.get(s.room)||[]) if(peer!==ws) peer.send(data);
    },
    close(ws){
      const peers=rooms.get(ws.data.room);
      if(peers?.delete(ws)&&!peers.size)rooms.delete(ws.data.room);
    }
  }
});
