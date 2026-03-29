export type RoomMember = {
  socketId: string;
  nickname: string;
  joinedAt: number;
};

export type RoomState = {
  roomId: string;
  members: RoomMember[];
};

export type JoinRoomPayload = {
  nickname: string;
  roomId: string;
  password: string;
};

export type JoinRoomAck =
  | {
      ok: true;
      room: RoomState;
      self: RoomMember;
    }
  | {
      ok: false;
      error: string;
    };

export type EncryptedPayload = {
  iv: string;
  cipherText: string;
  sentAt: number;
};

export type EncryptedChatMessage = EncryptedPayload & {
  senderId: string;
  senderName: string;
};

export type FileOffer = {
  transferId: string;
  meta: EncryptedPayload;
};

export type FileOfferResponse = {
  targetId: string;
  transferId: string;
  accepted: boolean;
};

export type FileAnnouncement = FileOffer & {
  fromId: string;
  fromName: string;
};

export type TransferStatus =
  | "pending"
  | "waiting"
  | "sending"
  | "receiving"
  | "done"
  | "rejected"
  | "failed";

export type TransferProgress = {
  transferId: string;
  fileName: string;
  recipientLabel: string;
  progress: number;
  status: TransferStatus;
  direction: "upload" | "download";
};

export type RtcSignalEnvelope = {
  fromId: string;
  signal: unknown;
};

export type RoomErrorEvent = {
  message: string;
};
