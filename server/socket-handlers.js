const {
  validateEncryptedPayload,
  validateFileAnnouncement,
  validateFileResponse,
  validateJoinPayload,
  validateRtcSignalPayload
} = require("./validation");

function attachSocketHandlers(io, roomRegistry, config) {
  function removeMember(socket) {
    const roomId = socket.data.roomId;

    if (!roomId) {
      return;
    }

    const result = roomRegistry.leaveRoom(roomId, socket.id);
    socket.leave(roomId);
    socket.data.roomId = undefined;

    if (!result.removed) {
      return;
    }

    socket.to(roomId).emit("peer:left", {
      socketId: socket.id
    });

    if (result.room) {
      io.to(roomId).emit("room:state", result.room);
    }
  }

  io.on("connection", (socket) => {
    socket.on("room:join", (payload, callback = () => undefined) => {
      try {
        const validation = validateJoinPayload(payload, config);

        if (!validation.ok) {
          callback({
            ok: false,
            error: validation.error
          });
          return;
        }

        const result = roomRegistry.joinRoom({
          ...validation.value,
          socketId: socket.id
        });

        if (!result.ok) {
          callback(result);
          return;
        }

        socket.join(result.room.roomId);
        socket.data.roomId = result.room.roomId;
        socket.data.nickname = result.self.nickname;

        callback({
          ok: true,
          room: result.room,
          self: result.self
        });

        socket.to(result.room.roomId).emit("peer:joined", result.self);
        io.to(result.room.roomId).emit("room:state", result.room);
      } catch {
        callback({
          ok: false,
          error: "加入房间失败。"
        });
      }
    });

    socket.on("room:leave", () => {
      removeMember(socket);
    });

    socket.on("chat:send", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId || !roomRegistry.hasMember(roomId, socket.id)) {
        return;
      }

      const validation = validateEncryptedPayload(payload, config);

      if (!validation.ok) {
        socket.emit("room:error", {
          message: "消息载荷无效。"
        });
        return;
      }

      roomRegistry.touchRoom(roomId);
      socket.to(roomId).emit("chat:recv", {
        ...validation.value,
        senderId: socket.id,
        senderName: socket.data.nickname
      });
    });

    socket.on("rtc:signal", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId || !roomRegistry.hasMember(roomId, socket.id)) {
        return;
      }

      const validation = validateRtcSignalPayload(payload);

      if (!validation.ok) {
        return;
      }

      if (!roomRegistry.areInSameRoom(roomId, socket.id, validation.value.targetId)) {
        return;
      }

      io.to(validation.value.targetId).emit("rtc:signal", {
        fromId: socket.id,
        signal: validation.value.signal
      });
    });

    socket.on("file:announce", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId || !roomRegistry.hasMember(roomId, socket.id)) {
        return;
      }

      const validation = validateFileAnnouncement(payload, config);

      if (!validation.ok) {
        socket.emit("room:error", {
          message: "文件请求无效。"
        });
        return;
      }

      roomRegistry.touchRoom(roomId);
      socket.to(roomId).emit("file:announce", {
        ...validation.value,
        fromId: socket.id,
        fromName: socket.data.nickname
      });
    });

    socket.on("file:response", (payload) => {
      const roomId = socket.data.roomId;

      if (!roomId || !roomRegistry.hasMember(roomId, socket.id)) {
        return;
      }

      const validation = validateFileResponse(payload);

      if (!validation.ok) {
        return;
      }

      if (!roomRegistry.areInSameRoom(roomId, socket.id, validation.value.targetId)) {
        return;
      }

      io.to(validation.value.targetId).emit("file:response", {
        ...validation.value,
        fromId: socket.id,
        fromName: socket.data.nickname
      });
    });

    socket.on("disconnect", () => {
      removeMember(socket);
    });
  });
}

module.exports = {
  attachSocketHandlers
};

