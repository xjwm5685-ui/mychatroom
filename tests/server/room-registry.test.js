const test = require("node:test");
const assert = require("node:assert/strict");

const { RoomRegistry } = require("../../server/room-registry");

function createRegistry(overrides = {}) {
  return new RoomRegistry({
    maxRoomSize: 5,
    ...overrides
  });
}

test("creates a room and returns the joining member", () => {
  const registry = createRegistry();
  const result = registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Steve",
    socketId: "socket-a"
  });

  assert.equal(result.ok, true);
  assert.equal(result.room.roomId, "ROOM01");
  assert.equal(result.room.members.length, 1);
  assert.equal(result.self.nickname, "Steve");
});

test("rejects wrong passwords for an existing room", () => {
  const registry = createRegistry();

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Steve",
    socketId: "socket-a"
  });

  const result = registry.joinRoom({
    roomId: "ROOM01",
    password: "wrong",
    nickname: "Alex",
    socketId: "socket-b"
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /密码/);
});

test("rejects duplicate nicknames in the same room", () => {
  const registry = createRegistry();

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Steve",
    socketId: "socket-a"
  });

  const result = registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "steve",
    socketId: "socket-b"
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /昵称/);
});

test("rejects users when the room is full", () => {
  const registry = createRegistry({ maxRoomSize: 2 });

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Steve",
    socketId: "socket-a"
  });

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Alex",
    socketId: "socket-b"
  });

  const result = registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Notch",
    socketId: "socket-c"
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /最多 2 人/);
});

test("removes the room after the last member leaves", () => {
  const registry = createRegistry();

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Steve",
    socketId: "socket-a"
  });

  const result = registry.leaveRoom("ROOM01", "socket-a");

  assert.equal(result.deleted, true);
  assert.equal(registry.getRoom("ROOM01"), null);
});

test("keeps room state when one of multiple members leaves", () => {
  const registry = createRegistry();

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Steve",
    socketId: "socket-a"
  });

  registry.joinRoom({
    roomId: "ROOM01",
    password: "secret",
    nickname: "Alex",
    socketId: "socket-b"
  });

  const result = registry.leaveRoom("ROOM01", "socket-a");

  assert.equal(result.deleted, false);
  assert.equal(result.room.members.length, 1);
  assert.equal(result.room.members[0].nickname, "Alex");
});

