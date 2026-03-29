const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
}

function fromBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes.buffer;
}

export async function deriveRoomKey(roomId: string, password: string) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: encoder.encode(`minechat:${roomId.toUpperCase()}`),
      iterations: 120_000,
      hash: "SHA-256"
    },
    keyMaterial,
    {
      name: "AES-GCM",
      length: 256
    },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptText(key: CryptoKey, value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv
    },
    key,
    encoder.encode(value)
  );

  return {
    iv: toBase64(iv.buffer),
    cipherText: toBase64(encrypted)
  };
}

export async function decryptText(
  key: CryptoKey,
  payload: {
    iv: string;
    cipherText: string;
  }
) {
  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: new Uint8Array(fromBase64(payload.iv))
    },
    key,
    fromBase64(payload.cipherText)
  );

  return decoder.decode(decrypted);
}

export async function encryptBytes(key: CryptoKey, bytes: ArrayBuffer) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv
    },
    key,
    bytes
  );

  return {
    iv: toBase64(iv.buffer),
    cipherText: toBase64(encrypted)
  };
}

export async function decryptBytes(
  key: CryptoKey,
  payload: {
    iv: string;
    cipherText: string;
  }
) {
  return crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: new Uint8Array(fromBase64(payload.iv))
    },
    key,
    fromBase64(payload.cipherText)
  );
}

