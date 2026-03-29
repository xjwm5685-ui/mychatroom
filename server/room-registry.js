const { createHash } = require("node:crypto");

function hashPassword(roomId, password) {
  return createHash("sha256").update(`${roomId}::${password}`).digest("hex");
}

class RoomRegistry {
  constructor(config) {
    this.config = config;
    this.rooms = new Map();
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  getRoomState(roomId) {
    const room = this.getRoom(roomId);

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

  getMember(roomId, socketId) {
    const room = this.getRoom(roomId);
    return room?.members.get(socketId) || null;
  }

  hasMember(roomId, socketId) {
    return Boolean(this.getMember(roomId, socketId));
  }

  areInSameRoom(roomId, sourceSocketId, targetSocketId) {
    return this.hasMember(roomId, sourceSocketId) && this.hasMember(roomId, targetSocketId);
  }

  joinRoom({ roomId, password, nickname, socketId }) {
    const passwordHash = hashPassword(roomId, password);
    let room = this.rooms.get(roomId);

    if (!room) {
      room = {
        passwordHash,
        members: new Map(),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      this.rooms.set(roomId, room);
    }

    if (room.passwordHash !== passwordHash) {
      return { ok: false, error: "房间密码错误。" };
    }

    if (room.members.size >= this.config.maxRoomSize) {
      return { ok: false, error: `房间已满，最多 ${this.config.maxRoomSize} 人。` };
    }

    const hasSameNickname = Array.from(room.members.values()).some(
      (member) => member.nickname.toLowerCase() === nickname.toLowerCase()
    );

    if (hasSameNickname) {
      return { ok: false, error: "房间内昵称不能重复。" };
    }

    const member = {
      socketId,
      nickname,
      joinedAt: Date.now()
    };

    room.members.set(socketId, member);
    room.updatedAt = Date.now();

    return {
      ok: true,
      self: member,
      room: this.getRoomState(roomId)
    };
  }

  leaveRoom(roomId, socketId) {
    const room = this.getRoom(roomId);

    if (!room) {
      return {
        deleted: false,
        removed: null,
        room: null
      };
    }

    const removed = room.members.get(socketId) || null;
    room.members.delete(socketId);
    room.updatedAt = Date.now();

    if (room.members.size === 0) {
      this.rooms.delete(roomId);
      return {
        deleted: true,
        removed,
        room: null
      };
    }

    return {
      deleted: false,
      removed,
      room: this.getRoomState(roomId)
    };
  }

  touchRoom(roomId) {
    const room = this.getRoom(roomId);

    if (room) {
      room.updatedAt = Date.now();
    }
  }

  getStats() {
    const roomCount = this.rooms.size;
    let memberCount = 0;

    for (const room of this.rooms.values()) {
      memberCount += room.members.size;
    }

    return {
      roomCount,
      memberCount,
      maxRoomSize: this.config.maxRoomSize
    };
  }
}

module.exports = {
  RoomRegistry
};

