const DEFAULTS = {
  host: "0.0.0.0",
  port: 3000,
  maxRoomSize: 5,
  maxHttpBufferSize: 10 * 1024 * 1024,
  maxNicknameLength: 12,
  maxRoomIdLength: 12,
  maxPasswordLength: 128,
  maxCipherTextLength: 4 * 1024 * 1024,
  maxIvLength: 128,
  allowedOrigin: "*"
};

function getNumber(name, fallback) {
  const raw = process.env[name];
  const value = Number.parseInt(raw || "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function getString(name, fallback) {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : fallback;
}

function loadConfig() {
  return {
    host: getString("HOST", DEFAULTS.host),
    port: getNumber("PORT", DEFAULTS.port),
    maxRoomSize: getNumber("MINECHAT_MAX_ROOM_SIZE", DEFAULTS.maxRoomSize),
    maxHttpBufferSize: getNumber(
      "MINECHAT_MAX_HTTP_BUFFER_SIZE",
      DEFAULTS.maxHttpBufferSize
    ),
    maxNicknameLength: getNumber(
      "MINECHAT_MAX_NICKNAME_LENGTH",
      DEFAULTS.maxNicknameLength
    ),
    maxRoomIdLength: getNumber(
      "MINECHAT_MAX_ROOM_ID_LENGTH",
      DEFAULTS.maxRoomIdLength
    ),
    maxPasswordLength: getNumber(
      "MINECHAT_MAX_PASSWORD_LENGTH",
      DEFAULTS.maxPasswordLength
    ),
    maxCipherTextLength: getNumber(
      "MINECHAT_MAX_CIPHERTEXT_LENGTH",
      DEFAULTS.maxCipherTextLength
    ),
    maxIvLength: getNumber("MINECHAT_MAX_IV_LENGTH", DEFAULTS.maxIvLength),
    allowedOrigin: getString("MINECHAT_ALLOWED_ORIGIN", DEFAULTS.allowedOrigin)
  };
}

module.exports = {
  loadConfig
};

