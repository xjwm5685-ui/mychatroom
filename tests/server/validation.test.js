const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateEncryptedPayload,
  validateFileAnnouncement,
  validateFileResponse,
  validateJoinPayload,
  validateRtcSignalPayload
} = require("../../server/validation");

const config = {
  maxNicknameLength: 12,
  maxRoomIdLength: 12,
  maxPasswordLength: 128,
  maxCipherTextLength: 1024,
  maxIvLength: 64
};

test("accepts a valid join payload and normalizes the room id", () => {
  const result = validateJoinPayload(
    {
      nickname: "Steve",
      roomId: "room-01",
      password: "secret"
    },
    config
  );

  assert.equal(result.ok, true);
  assert.equal(result.value.roomId, "ROOM-01");
});

test("rejects invalid room ids", () => {
  const result = validateJoinPayload(
    {
      nickname: "Steve",
      roomId: "room 01",
      password: "secret"
    },
    config
  );

  assert.equal(result.ok, false);
  assert.match(result.error, /房间号/);
});

test("rejects overlong nicknames", () => {
  const result = validateJoinPayload(
    {
      nickname: "abcdefghijklmnop",
      roomId: "ROOM01",
      password: "secret"
    },
    config
  );

  assert.equal(result.ok, false);
  assert.match(result.error, /昵称/);
});

test("accepts a valid encrypted payload", () => {
  const result = validateEncryptedPayload(
    {
      iv: "abc123",
      cipherText: "deadbeef",
      sentAt: Date.now()
    },
    config
  );

  assert.equal(result.ok, true);
});

test("rejects oversized encrypted payloads", () => {
  const result = validateEncryptedPayload(
    {
      iv: "x".repeat(65),
      cipherText: "y",
      sentAt: Date.now()
    },
    config
  );

  assert.equal(result.ok, false);
});

test("validates rtc signal payloads", () => {
  assert.equal(validateRtcSignalPayload({ targetId: "socket-b", signal: {} }).ok, true);
  assert.equal(validateRtcSignalPayload({ targetId: "", signal: {} }).ok, false);
});

test("validates file announcement payloads", () => {
  const result = validateFileAnnouncement(
    {
      transferId: "file-1",
      meta: {
        iv: "abc123",
        cipherText: "deadbeef",
        sentAt: Date.now()
      }
    },
    config
  );

  assert.equal(result.ok, true);
});

test("validates file response payloads", () => {
  assert.equal(
    validateFileResponse({
      transferId: "file-1",
      targetId: "socket-b",
      accepted: true
    }).ok,
    true
  );

  assert.equal(
    validateFileResponse({
      transferId: "",
      targetId: "socket-b",
      accepted: true
    }).ok,
    false
  );
});

