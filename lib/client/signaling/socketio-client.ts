import { io, type Socket } from "socket.io-client";

import { getSignalingUrl } from "@/lib/client/runtime-config";
import type {
  EncryptedChatMessage,
  FileAnnouncement,
  FileOfferResponse,
  JoinRoomAck,
  JoinRoomPayload,
  RoomErrorEvent,
  RoomMember,
  RoomState,
  RtcSignalEnvelope
} from "@/lib/shared/types";

import type { SignalingClient, SignalingHandlers } from "./types";

export class SocketIoSignalingClient implements SignalingClient {
  private socket: Socket | null = null;
  private selfId = "";

  async connect(payload: JoinRoomPayload, handlers: SignalingHandlers) {
    const socket = io(getSignalingUrl(), {
      path: "/socket.io",
      transports: ["websocket"]
    });

    this.socket = socket;

    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        socket.off("connect", onConnect);
        socket.off("connect_error", onConnectError);
      };

      const onConnect = () => {
        cleanup();
        this.selfId = socket.id || "";
        handlers.onConnected(this.selfId);

        socket.emit("room:join", payload, (ack: JoinRoomAck) => {
          handlers.onJoinAck(ack);
          if (ack.ok) {
            this.selfId = ack.self.socketId;
          }
          resolve();
        });
      };

      const onConnectError = (error: Error) => {
        cleanup();
        reject(error);
      };

      socket.on("connect", onConnect);
      socket.on("connect_error", onConnectError);
    });

    socket.on("disconnect", () => {
      handlers.onDisconnected();
    });

    socket.on("room:error", (payload: RoomErrorEvent) => {
      handlers.onRoomError(payload);
    });

    socket.on("room:state", (room: RoomState | null) => {
      handlers.onRoomState(room);
    });

    socket.on("peer:joined", (member: RoomMember) => {
      handlers.onPeerJoined(member);
    });

    socket.on("peer:left", (payload: { socketId: string }) => {
      handlers.onPeerLeft(payload);
    });

    socket.on("chat:recv", (payload: EncryptedChatMessage) => {
      handlers.onChatReceived(payload);
    });

    socket.on("rtc:signal", (payload: RtcSignalEnvelope) => {
      handlers.onRtcSignal(payload);
    });

    socket.on("file:announce", (payload: FileAnnouncement) => {
      handlers.onFileAnnouncement(payload);
    });

    socket.on(
      "file:response",
      (
        payload: FileOfferResponse & {
          fromId: string;
          fromName: string;
        }
      ) => {
        handlers.onFileResponse(payload);
      }
    );
  }

  emitChat(payload: Parameters<SignalingClient["emitChat"]>[0]) {
    this.socket?.emit("chat:send", payload);
  }

  emitRtcSignal(payload: { targetId: string; signal: unknown }) {
    this.socket?.emit("rtc:signal", payload);
  }

  emitFileAnnouncement(payload: { transferId: string; meta: Parameters<SignalingClient["emitChat"]>[0] }) {
    this.socket?.emit("file:announce", payload);
  }

  emitFileResponse(payload: FileOfferResponse) {
    this.socket?.emit("file:response", payload);
  }

  leaveRoom() {
    this.socket?.emit("room:leave");
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }

  getSelfId() {
    return this.selfId;
  }
}

