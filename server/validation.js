function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function validateJoinPayload(payload, config) {
  const nickname = String(payload?.nickname || "").trim();
  const roomId = String(payload?.roomId || "").trim().toUpperCase();
  const password = String(payload?.password || "");

  if (!nickname || !roomId || !password) {
    return { ok: false, error: "房间号、昵称和密码都不能为空。" };
  }

  if (nickname.length > config.maxNicknameLength) {
    return { ok: false, error: `昵称不能超过 ${config.maxNicknameLength} 个字符。` };
  }

  if (!/^[A-Z0-9_-]+$/.test(roomId)) {
    return { ok: false, error: "房间号只能包含大写字母、数字、下划线和短横线。" };
  }

  if (roomId.length > config.maxRoomIdLength) {
    return { ok: false, error: `房间号不能超过 ${config.maxRoomIdLength} 个字符。` };
  }

  if (password.length > config.maxPasswordLength) {
    return { ok: false, error: `密码不能超过 ${config.maxPasswordLength} 个字符。` };
  }

  return {
    ok: true,
    value: {
      nickname,
      roomId,
      password
    }
  };
}

function validateEncryptedPayload(payload, config) {
  const iv = payload?.iv;
  const cipherText = payload?.cipherText;
  const sentAt = payload?.sentAt;

  if (!isNonEmptyString(iv) || !isNonEmptyString(cipherText) || !Number.isFinite(sentAt)) {
    return { ok: false };
  }

  if (iv.length > config.maxIvLength || cipherText.length > config.maxCipherTextLength) {
    return { ok: false };
  }

  return {
    ok: true,
    value: {
      iv,
      cipherText,
      sentAt: Number(sentAt)
    }
  };
}

function validateRtcSignalPayload(payload) {
  if (!isNonEmptyString(payload?.targetId) || payload?.signal === undefined) {
    return { ok: false };
  }

  return {
    ok: true,
    value: {
      targetId: String(payload.targetId),
      signal: payload.signal
    }
  };
}

function validateFileAnnouncement(payload, config) {
  if (!isNonEmptyString(payload?.transferId)) {
    return { ok: false };
  }

  const metaValidation = validateEncryptedPayload(payload?.meta, config);

  if (!metaValidation.ok) {
    return { ok: false };
  }

  return {
    ok: true,
    value: {
      transferId: String(payload.transferId),
      meta: metaValidation.value
    }
  };
}

function validateFileResponse(payload) {
  if (!isNonEmptyString(payload?.transferId) || !isNonEmptyString(payload?.targetId)) {
    return { ok: false };
  }

  return {
    ok: true,
    value: {
      transferId: String(payload.transferId),
      targetId: String(payload.targetId),
      accepted: Boolean(payload.accepted)
    }
  };
}

module.exports = {
  validateEncryptedPayload,
  validateFileAnnouncement,
  validateFileResponse,
  validateJoinPayload,
  validateRtcSignalPayload
};

