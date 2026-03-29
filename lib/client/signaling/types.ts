import type {
  EncryptedChatMessage,
  EncryptedPayload,
  FileAnnouncement,
  FileOfferResponse,
  JoinRoomAck,
  JoinRoomPayload,
  RoomErrorEvent,
  RoomMember,
  RoomState,
  RtcSignalEnvelope
} from "@/lib/shared/types";

export type SignalingHandlers = {
  onConnected: (selfId: string) => void;
  onDisconnected: () => void;
  onJoinAck: (ack: JoinRoomAck) => void;
  onRoomError: (event: RoomErrorEvent) => void;
  onRoomState: (room: RoomState | null) => void;
  onPeerJoined: (member: RoomMember) => void;
  onPeerLeft: (payload: { socketId: string }) => void;
  onChatReceived: (payload: EncryptedChatMessage) => void;
  onRtcSignal: (payload: RtcSignalEnvelope) => void;
  onFileAnnouncement: (payload: FileAnnouncement) => void;
  onFileResponse: (
    payload: FileOfferResponse & {
      fromId: string;
      fromName: string;
    }
  ) => void;
};

export interface SignalingClient {
  connect(payload: JoinRoomPayload, handlers: SignalingHandlers): Promise<void>;
  emitChat(payload: EncryptedPayload): void;
  emitRtcSignal(payload: { targetId: string; signal: unknown }): void;
  emitFileAnnouncement(payload: { transferId: string; meta: EncryptedPayload }): void;
  emitFileResponse(payload: FileOfferResponse): void;
  leaveRoom(): void;
  disconnect(): void;
  getSelfId(): string;
}

