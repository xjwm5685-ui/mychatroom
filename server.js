const { createHash } = require("node:crypto");
const { createServer } = require("node:http");
const next = require("next");
const { Server } = require("socket.io");

const dev = process.env.NODE_ENV !== "production";
const host = "0.0.0.0";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname: host, port });
const handle = app.getRequestHandler();

const MAX_ROOM_SIZE = 5;
const rooms = new Map();

function hashPassword(roomId, password) {
  return createHash("sha256").update(`${roomId}::${password}`).digest("hex");
}

function toRoomState(roomId) {
  const room = rooms.get(roomId);

  if (!room) {
    return null;
  }

  return {
    roomId,
    members: Array.from(room.members.values()).map((member) => ({
      socketId: member.socketId,
      nickname: member.nickname,
      joinedAt: member.joinedAt
    }))
  };
}

function removeMember(socket) {
  const { roomId } = socket.data;

  if (!roomId) {
    return;
  }

  const room = rooms.get(roomId);

  if (!room) {
    return;
  }

  room.members.delete(socket.id);
  socket.leave(roomId);
  socket.to(roomId).emit("peer:left", {
    socketId: socket.id
  });

  if (room.members.size === 0) {
    rooms.delete(roomId);
    return;
  }

  socket.to(roomId).emit("room:state", toRoomState(roomId));
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, {
    maxHttpBufferSize: 1e7,
    cors: {
      origin: "*"
    }
  });

  io.on("connection", (socket) => {
    socket.on("room:join", (payload, callback = () => undefined) => {
      try {
        const nickname = String(payload?.nickname || "").trim();
        const roomId = String(payload?.roomId || "").trim().toUpperCase();
        const password = String(payload?.password || "");

        if (!nickname || !roomId || !password) {
          callback({
            ok: false,
            error: "房间号、昵称和密码都不能为空。"
          });
          return;
        }

        const passwordHash = hashPassword(roomId, password);
        let room = rooms.get(roomId);

        if (!room) {
          room = {
            passwordHash,
            members: new Map(),
            createdAt: Date.now()
          };
          rooms.set(roomId, room);
        }

        if (room.passwordHash !== passwordHash) {
          callback({
            ok: false,
            error: "房间密码错误。"
          });
          return;
        }

        if (room.members.size >= MAX_ROOM_SIZE) {
          callback({
            ok: false,
            error: "房间已满，最多 5 人。"
          });
          return;
        }

        const hasSameNickname = Array.from(room.members.values()).some(
          (member) => member.nickname.toLowerCase() === nickname.toLowerCase()
        );

        if (hasSameNickname) {
          callback({
            ok: false,
            error: "房间内昵称不能重复。"
          });
          return;
        }

        const member = {
          socketId: socket.id,
          nickname,
          joinedAt: Date.now()
        };

        room.members.set(socket.id, member);
        socket.join(roomId);
        socket.data.roomId = roomId;
        socket.data.nickname = nickname;

        callback({
          ok: true,
          room: toRoomState(roomId),
          self: member
        });

        socket.to(roomId).emit("peer:joined", member);
        io.to(roomId).emit("room:state", toRoomState(roomId));
      } catch (error) {
        callback({
          ok: false,
          error: "加入房间失败。"
        });
      }
    });

    socket.on("chat:send", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId) {
        return;
      }

      socket.to(roomId).emit("chat:recv", {
        ...payload,
        senderId: socket.id,
        senderName: socket.data.nickname
      });
    });

    socket.on("rtc:signal", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId || !payload?.targetId) {
        return;
      }

      io.to(payload.targetId).emit("rtc:signal", {
        fromId: socket.id,
        signal: payload.signal
      });
    });

    socket.on("file:announce", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId) {
        return;
      }

      socket.to(roomId).emit("file:announce", {
        ...payload,
        fromId: socket.id,
        fromName: socket.data.nickname
      });
    });

    socket.on("file:response", (payload) => {
      if (!payload?.targetId) {
        return;
      }

      io.to(payload.targetId).emit("file:response", {
        ...payload,
        fromId: socket.id,
        fromName: socket.data.nickname
      });
    });

    socket.on("disconnect", () => {
      removeMember(socket);
    });
  });

  httpServer.listen(port, host, () => {
    console.log(`> MineChat ready on http://${host}:${port}`);
  });
});

