import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/client/runtime-config";
import type {
  EncryptedChatMessage,
  EncryptedPayload,
  FileAnnouncement,
  FileOfferResponse,
  JoinRoomAck,
  JoinRoomPayload,
  RoomMember,
  RoomState,
  RtcSignalEnvelope
} from "@/lib/shared/types";

import type { SignalingClient, SignalingHandlers } from "./types";

const encoder = new TextEncoder();

type PresencePayload = {
  participantId: string;
  nickname: string;
  joinedAt: number;
};

function flattenPresence(state: Record<string, PresencePayload[]>) {
  return Object.values(state)
    .flat()
    .filter((entry): entry is PresencePayload => Boolean(entry?.participantId && entry?.nickname));
}

async function digestTopic(roomId: string, password: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`minechat:${roomId.toUpperCase()}::${password}`)
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

export class SupabaseRealtimeSignalingClient implements SignalingClient {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private selfId = "";
  private roomId = "";
  private nickname = "";
  private maxRoomSize = 5;
  private joinedAckSent = false;
  private previousVisibleIds = new Set<string>();

  async connect(payload: JoinRoomPayload, handlers: SignalingHandlers) {
    const config = getSupabaseConfig();

    if (!config.url || !config.anonKey) {
      throw new Error("缺少 Supabase Realtime 配置。");
    }

    this.selfId = crypto.randomUUID();
    this.roomId = payload.roomId.toUpperCase();
    this.nickname = payload.nickname;
    this.maxRoomSize = config.maxRoomSize;
    this.joinedAckSent = false;
    this.previousVisibleIds = new Set();

    const topicHash = await digestTopic(payload.roomId, payload.password);

    this.client = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const channel = this.client.channel(`${config.channelPrefix}:${topicHash}`, {
      config: {
        broadcast: {
          ack: true,
          self: false
        },
        presence: {
          key: this.selfId
        }
      }
    });

    this.channel = channel;

    const syncMembers = () => {
      const presenceState = channel.presenceState<PresencePayload>();
      const members = flattenPresence(presenceState)
        .sort((left, right) => {
          if (left.joinedAt !== right.joinedAt) {
            return left.joinedAt - right.joinedAt;
          }

          return left.participantId.localeCompare(right.participantId);
        })
        .slice(0, this.maxRoomSize)
        .map<RoomMember>((entry) => ({
          socketId: entry.participantId,
          nickname: entry.nickname,
          joinedAt: entry.joinedAt
        }));

      const nextVisibleIds = new Set(members.map((member) => member.socketId));

      members.forEach((member) => {
        if (
          member.socketId !== this.selfId &&
          !this.previousVisibleIds.has(member.socketId)
        ) {
          handlers.onPeerJoined(member);
        }
      });

      this.previousVisibleIds.forEach((socketId) => {
        if (!nextVisibleIds.has(socketId) && socketId !== this.selfId) {
          handlers.onPeerLeft({ socketId });
        }
      });

      this.previousVisibleIds = nextVisibleIds;

      const roomState: RoomState = {
        roomId: this.roomId,
        members
      };

      handlers.onRoomState(roomState);

      const selfMember = members.find((member) => member.socketId === this.selfId);

      if (!selfMember) {
        handlers.onRoomError({
          message: `房间已满，最多 ${this.maxRoomSize} 人。`
        });
        handlers.onJoinAck({
          ok: false,
          error: `房间已满，最多 ${this.maxRoomSize} 人。`
        });
        this.disconnect();
        return;
      }

      if (!this.joinedAckSent) {
        this.joinedAckSent = true;
        handlers.onJoinAck({
          ok: true,
          room: roomState,
          self: selfMember
        });
      }
    };

    channel.on("presence", { event: "sync" }, syncMembers);

    channel.on("broadcast", { event: "chat:send" }, ({ payload: eventPayload }) => {
      handlers.onChatReceived(eventPayload as EncryptedChatMessage);
    });

    channel.on("broadcast", { event: "rtc:signal" }, ({ payload: eventPayload }) => {
      const rtcPayload = eventPayload as RtcSignalEnvelope & { targetId?: string };

      if (rtcPayload.targetId === this.selfId) {
        handlers.onRtcSignal({
          fromId: rtcPayload.fromId,
          signal: rtcPayload.signal
        });
      }
    });

    channel.on("broadcast", { event: "file:announce" }, ({ payload: eventPayload }) => {
      handlers.onFileAnnouncement(eventPayload as FileAnnouncement);
    });

    channel.on("broadcast", { event: "file:response" }, ({ payload: eventPayload }) => {
      const responsePayload = eventPayload as FileOfferResponse & {
        fromId: string;
        fromName: string;
      };

      if (responsePayload.targetId === this.selfId) {
        handlers.onFileResponse(responsePayload);
      }
    });

    await new Promise<void>((resolve, reject) => {
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          handlers.onConnected(this.selfId);
          const trackStatus = await channel.track({
            participantId: this.selfId,
            nickname: payload.nickname,
            joinedAt: Date.now()
          });

          if (trackStatus === "ok") {
            syncMembers();
            resolve();
            return;
          }

          reject(new Error("Supabase presence track failed"));
        }

        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          reject(new Error(`Supabase Realtime channel error: ${status}`));
        }
      });
    });
  }

  emitChat(payload: EncryptedPayload) {
    void this.channel?.send({
      type: "broadcast",
      event: "chat:send",
      payload: {
        ...payload,
        senderId: this.selfId,
        senderName: this.nickname
      }
    });
  }

  emitRtcSignal(payload: { targetId: string; signal: unknown }) {
    void this.channel?.send({
      type: "broadcast",
      event: "rtc:signal",
      payload: {
        targetId: payload.targetId,
        fromId: this.selfId,
        signal: payload.signal
      }
    });
  }

  emitFileAnnouncement(payload: { transferId: string; meta: EncryptedPayload }) {
    void this.channel?.send({
      type: "broadcast",
      event: "file:announce",
      payload: {
        ...payload,
        fromId: this.selfId,
        fromName: this.nickname
      } satisfies FileAnnouncement
    });
  }

  emitFileResponse(payload: FileOfferResponse) {
    void this.channel?.send({
      type: "broadcast",
      event: "file:response",
      payload: {
        ...payload,
        fromId: this.selfId,
        fromName: this.nickname
      }
    });
  }

  leaveRoom() {
    void this.channel?.untrack();
  }

  disconnect() {
    void this.channel?.unsubscribe();

    if (this.client && this.channel) {
      void this.client.removeChannel(this.channel);
    }

    this.channel = null;
    this.client = null;
  }

  getSelfId() {
    return this.selfId;
  }
}

