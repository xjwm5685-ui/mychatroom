const { createServer } = require("node:http");
const next = require("next");
const { Server } = require("socket.io");

const { loadConfig } = require("./server/config");
const { RoomRegistry } = require("./server/room-registry");
const { attachSocketHandlers } = require("./server/socket-handlers");

const config = loadConfig();
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev, hostname: config.host, port: config.port });
const handle = app.getRequestHandler();
const roomRegistry = new RoomRegistry(config);

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    if (req.url === "/api/health") {
      const body = JSON.stringify({
        ok: true,
        service: "minechat",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        stats: roomRegistry.getStats()
      });

      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(body);
      return;
    }

    handle(req, res);
  });

  const io = new Server(httpServer, {
    maxHttpBufferSize: config.maxHttpBufferSize,
    cors: {
      origin: config.allowedOrigin
    }
  });

  attachSocketHandlers(io, roomRegistry, config);

  httpServer.listen(config.port, config.host, () => {
    console.log(`> MineChat ready on http://${config.host}:${config.port}`);
  });
});

