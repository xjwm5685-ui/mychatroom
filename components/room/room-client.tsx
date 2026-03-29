"use client";

import Peer, { type SignalData } from "simple-peer";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent
} from "react";

import { MCButton } from "@/components/ui/mc-button";
import { MCInput } from "@/components/ui/mc-input";
import { MCModal } from "@/components/ui/mc-modal";
import { MCPanel } from "@/components/ui/mc-panel";
import { XPProgress } from "@/components/ui/xp-progress";
import {
  decryptBytes,
  decryptText,
  deriveRoomKey,
  encryptBytes,
  encryptText
} from "@/lib/client/crypto";
import { getIceServers } from "@/lib/client/runtime-config";
import { createSignalingClient, type SignalingClient } from "@/lib/client/signaling";
import { formatClock, randomId } from "@/lib/utils";
import type {
  EncryptedChatMessage,
  FileAnnouncement,
  FileOfferResponse,
  JoinRoomAck,
  RoomMember,
  TransferProgress
} from "@/lib/shared/types";

const SESSION_KEY = "minechat:lobby";
const CHUNK_SIZE = 32 * 1024;

type SessionState = {
  nickname: string;
  roomId: string;
  password: string;
};

type ChatEntry = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: number;
  self: boolean;
};

type IncomingOffer = {
  transferId: string;
  fromId: string;
  fromName: string;
  fileName: string;
  size: number;
  mimeType: string;
};

type SendQueueItem = {
  transferId: string;
  file: File;
};

type ReceiveBuffer = {
  chunks: ArrayBuffer[];
  fileName: string;
  mimeType: string;
  size: number;
  fromId: string;
  fromName: string;
};

type PeerPacket =
  | {
      kind: "chunk";
      transferId: string;
      iv: string;
      cipherText: string;
      index: number;
      totalChunks: number;
    }
  | {
      kind: "complete";
      transferId: string;
    };

function getSession(roomId: string): SessionState | null {
  const raw = sessionStorage.getItem(SESSION_KEY);

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as SessionState;
    return parsed.roomId === roomId.toUpperCase() ? parsed : null;
  } catch {
    return null;
  }
}

function shouldInitiate(selfId: string, targetId: string) {
  return selfId.localeCompare(targetId) < 0;
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function RoomClient({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [bootError, setBootError] = useState("");
  const [runtimeError, setRuntimeError] = useState("");
  const [connected, setConnected] = useState(false);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [transfers, setTransfers] = useState<TransferProgress[]>([]);
  const [incomingOffers, setIncomingOffers] = useState<IncomingOffer[]>([]);
  const [downloads, setDownloads] = useState<
    Array<{
      transferId: string;
      fileName: string;
      href: string;
    }>
  >([]);

  const signalingRef = useRef<SignalingClient | null>(null);
  const peersRef = useRef<Map<string, Peer.Instance>>(new Map());
  const roomKeyRef = useRef<CryptoKey | null>(null);
  const sendQueueRef = useRef<Map<string, SendQueueItem>>(new Map());
  const receiveBuffersRef = useRef<Map<string, ReceiveBuffer>>(new Map());
  const selfIdRef = useRef("");
  const downloadsRef = useRef<string[]>([]);

  const activeOffer = incomingOffers[0] ?? null;
  const roomLabel = useMemo(() => roomId.toUpperCase(), [roomId]);

  const setTransfer = (nextItem: TransferProgress) => {
    setTransfers((current) => {
      const index = current.findIndex(
        (item) =>
          item.transferId === nextItem.transferId &&
          item.recipientLabel === nextItem.recipientLabel &&
          item.direction === nextItem.direction
      );

      if (index === -1) {
        return [nextItem, ...current];
      }

      const clone = [...current];
      clone[index] = {
        ...clone[index],
        ...nextItem
      };
      return clone;
    });
  };

  const ensurePeer = (targetId: string, initiator: boolean) => {
    const existing = peersRef.current.get(targetId);

    if (existing) {
      return existing;
    }

    const peer = new Peer({
      initiator,
      trickle: true,
      config: {
        iceServers: getIceServers()
      }
    });

    peer.on("signal", (signal) => {
      signalingRef.current?.emitRtcSignal({
        targetId,
        signal
      });
    });

    peer.on("data", (raw) => {
      void handlePeerData(targetId, raw);
    });

    peer.on("error", () => {
      setRuntimeError("某个点对点连接已中断。");
    });

    peer.on("close", () => {
      peersRef.current.delete(targetId);
    });

    peersRef.current.set(targetId, peer);
    return peer;
  };

  const destroyPeer = (targetId: string) => {
    const peer = peersRef.current.get(targetId);

    if (!peer) {
      return;
    }

    peer.destroy();
    peersRef.current.delete(targetId);
  };

  const handlePeerData = async (fromId: string, raw: Uint8Array | Buffer | string) => {
    if (!roomKeyRef.current) {
      return;
    }

    try {
      const packet = JSON.parse(raw.toString()) as PeerPacket;

      if (packet.kind === "chunk") {
        const buffer = receiveBuffersRef.current.get(packet.transferId);

        if (!buffer) {
          return;
        }

        const decrypted = await decryptBytes(roomKeyRef.current, packet);
        buffer.chunks[packet.index] = decrypted;
        const receivedCount = buffer.chunks.filter(Boolean).length;

        setTransfer({
          transferId: packet.transferId,
          fileName: buffer.fileName,
          recipientLabel: buffer.fromName,
          progress: (receivedCount / packet.totalChunks) * 100,
          status: "receiving",
          direction: "download"
        });
      }

      if (packet.kind === "complete") {
        const buffer = receiveBuffersRef.current.get(packet.transferId);

        if (!buffer) {
          return;
        }

        const blob = new Blob(buffer.chunks, {
          type: buffer.mimeType || "application/octet-stream"
        });
        const href = URL.createObjectURL(blob);
        downloadsRef.current.push(href);

        setDownloads((current) => [
          {
            transferId: packet.transferId,
            fileName: buffer.fileName,
            href
          },
          ...current
        ]);

        setTransfer({
          transferId: packet.transferId,
          fileName: buffer.fileName,
          recipientLabel: buffer.fromName,
          progress: 100,
          status: "done",
          direction: "download"
        });

        receiveBuffersRef.current.delete(packet.transferId);
      }
    } catch {
      setRuntimeError(`来自 ${fromId} 的文件片段无法解码。`);
    }
  };

  const sendFileToPeer = async (targetId: string, transferId: string, file: File) => {
    const peer = peersRef.current.get(targetId);
    const targetMember = members.find((member) => member.socketId === targetId);

    if (!peer || !targetMember || !roomKeyRef.current) {
      setRuntimeError("文件发送前未能建立 P2P 通道。");
      return;
    }

    for (let attempt = 0; attempt < 50 && !peer.connected; attempt += 1) {
      await wait(80);
    }

    if (!peer.connected) {
      setTransfer({
        transferId,
        fileName: file.name,
        recipientLabel: targetMember.nickname,
        progress: 0,
        status: "failed",
        direction: "upload"
      });
      return;
    }

    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    for (let index = 0; index < totalChunks; index += 1) {
      const chunkBuffer = await file
        .slice(index * CHUNK_SIZE, Math.min(file.size, (index + 1) * CHUNK_SIZE))
        .arrayBuffer();
      const encrypted = await encryptBytes(roomKeyRef.current, chunkBuffer);

      peer.send(
        JSON.stringify({
          kind: "chunk",
          transferId,
          index,
          totalChunks,
          ...encrypted
        } satisfies PeerPacket)
      );

      setTransfer({
        transferId,
        fileName: file.name,
        recipientLabel: targetMember.nickname,
        progress: ((index + 1) / totalChunks) * 100,
        status: index + 1 === totalChunks ? "done" : "sending",
        direction: "upload"
      });

      if (index % 6 === 0) {
        await wait(10);
      }
    }

    peer.send(
      JSON.stringify({
        kind: "complete",
        transferId
      } satisfies PeerPacket)
    );
  };

  useEffect(() => {
    const stored = getSession(roomId);

    if (!stored) {
      setBootError("缺少房间凭据，请回到大厅重新进入。");
      return;
    }

    setSession(stored);
  }, [roomId]);

  useEffect(() => {
    if (!session) {
      return;
    }

    let cancelled = false;

    const connect = async () => {
      try {
        roomKeyRef.current = await deriveRoomKey(session.roomId, session.password);

        if (cancelled) {
          return;
        }

        const signaling = createSignalingClient();
        signalingRef.current = signaling;

        await signaling.connect(
          {
            nickname: session.nickname,
            roomId: session.roomId,
            password: session.password
          },
          {
            onConnected: (selfId) => {
              selfIdRef.current = selfId;
              setConnected(true);
              setRuntimeError("");
            },
            onDisconnected: () => {
              setConnected(false);
            },
            onJoinAck: (ack: JoinRoomAck) => {
              if (!ack.ok) {
                setBootError(ack.error);
                return;
              }

              selfIdRef.current = ack.self.socketId;
              setMembers(ack.room.members);

              ack.room.members
                .filter((member) => member.socketId !== ack.self.socketId)
                .forEach((member) => {
                  ensurePeer(member.socketId, shouldInitiate(ack.self.socketId, member.socketId));
                });
            },
            onRoomError: (event) => {
              setRuntimeError(event.message || "房间服务返回了一个错误。");
            },
            onRoomState: (room) => {
              setMembers(room?.members ?? []);
            },
            onPeerJoined: (member) => {
              setMembers((current) => {
                if (current.some((item) => item.socketId === member.socketId)) {
                  return current;
                }

                return [...current, member];
              });

              if (selfIdRef.current) {
                ensurePeer(
                  member.socketId,
                  shouldInitiate(selfIdRef.current, member.socketId)
                );
              }
            },
            onPeerLeft: ({ socketId }) => {
              destroyPeer(socketId);
              setMembers((current) => current.filter((member) => member.socketId !== socketId));
            },
            onChatReceived: async (payload: EncryptedChatMessage) => {
              if (!roomKeyRef.current) {
                return;
              }

              try {
                const text = await decryptText(roomKeyRef.current, payload);

                setMessages((current) => [
                  ...current,
                  {
                    id: randomId("msg"),
                    senderId: payload.senderId,
                    senderName: payload.senderName,
                    sentAt: payload.sentAt,
                    text,
                    self: false
                  }
                ]);
              } catch {
                setRuntimeError("有一条消息无法解密。");
              }
            },
            onRtcSignal: ({ fromId, signal }) => {
              const peer = ensurePeer(fromId, shouldInitiate(selfIdRef.current, fromId));
              peer.signal(signal as SignalData);
            },
            onFileAnnouncement: async (payload: FileAnnouncement) => {
              if (!roomKeyRef.current) {
                return;
              }

              try {
                const meta = JSON.parse(await decryptText(roomKeyRef.current, payload.meta)) as {
                  fileName: string;
                  size: number;
                  mimeType: string;
                };

                setIncomingOffers((current) => [
                  ...current,
                  {
                    transferId: payload.transferId,
                    fromId: payload.fromId,
                    fromName: payload.fromName,
                    fileName: meta.fileName,
                    size: meta.size,
                    mimeType: meta.mimeType
                  }
                ]);
              } catch {
                setRuntimeError("收到一个无法解密的文件请求。");
              }
            },
            onFileResponse: async (payload) => {
              if (payload.accepted) {
                const queued = sendQueueRef.current.get(payload.transferId);

                if (queued) {
                  await sendFileToPeer(payload.fromId, queued.transferId, queued.file);
                }
                return;
              }

              setTransfers((current) =>
                current.map((item) =>
                  item.transferId === payload.transferId &&
                  item.recipientLabel === payload.fromName
                    ? { ...item, status: "rejected" }
                    : item
                )
              );
            }
          }
        );
      } catch (error) {
        setBootError(
          error instanceof Error ? error.message : "房间信令初始化失败。"
        );
      }
    };

    void connect();

    return () => {
      cancelled = true;
      signalingRef.current?.disconnect();
      signalingRef.current = null;
      peersRef.current.forEach((peer) => peer.destroy());
      peersRef.current.clear();
      downloadsRef.current.forEach((href) => URL.revokeObjectURL(href));
      downloadsRef.current = [];
    };
  }, [roomId, session]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();

    if (!draft.trim() || !roomKeyRef.current || !signalingRef.current) {
      return;
    }

    const sentAt = Date.now();
    const text = draft.trim();
    const encrypted = await encryptText(roomKeyRef.current, text);

    signalingRef.current.emitChat({
      ...encrypted,
      sentAt
    });

    setMessages((current) => [
      ...current,
      {
        id: randomId("msg"),
        senderId: selfIdRef.current,
        senderName: session?.nickname || "我",
        text,
        sentAt,
        self: true
      }
    ]);
    setDraft("");
  };

  const handleFilePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file || !roomKeyRef.current || !signalingRef.current) {
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setRuntimeError("文件超过 100MB 限制。");
      return;
    }

    const recipients = members.filter((member) => member.socketId !== selfIdRef.current);

    if (recipients.length === 0) {
      setRuntimeError("房间内没有其他玩家可接收文件。");
      return;
    }

    const transferId = randomId("file");
    sendQueueRef.current.set(transferId, {
      transferId,
      file
    });

    const meta = await encryptText(
      roomKeyRef.current,
      JSON.stringify({
        fileName: file.name,
        size: file.size,
        mimeType: file.type
      })
    );

    recipients.forEach((member) => {
      setTransfer({
        transferId,
        fileName: file.name,
        recipientLabel: member.nickname,
        progress: 0,
        status: "waiting",
        direction: "upload"
      });
    });

    signalingRef.current.emitFileAnnouncement({
      transferId,
      meta: {
        ...meta,
        sentAt: Date.now()
      }
    });

    event.target.value = "";
  };

  const respondToOffer = (accepted: boolean) => {
    const offer = activeOffer;

    if (!offer || !signalingRef.current) {
      return;
    }

    signalingRef.current.emitFileResponse({
      targetId: offer.fromId,
      transferId: offer.transferId,
      accepted
    } satisfies FileOfferResponse);

    if (accepted) {
      receiveBuffersRef.current.set(offer.transferId, {
        chunks: [],
        fileName: offer.fileName,
        mimeType: offer.mimeType,
        size: offer.size,
        fromId: offer.fromId,
        fromName: offer.fromName
      });

      setTransfer({
        transferId: offer.transferId,
        fileName: offer.fileName,
        recipientLabel: offer.fromName,
        progress: 0,
        status: "pending",
        direction: "download"
      });
    }

    setIncomingOffers((current) => current.filter((item) => item.transferId !== offer.transferId));
  };

  const leaveRoom = () => {
    signalingRef.current?.leaveRoom();
    signalingRef.current?.disconnect();
    router.push("/");
  };

  if (bootError) {
    return (
      <MCPanel className="mx-auto max-w-2xl">
        <p className="font-pixel text-xs uppercase tracking-[0.18em] text-[#ffd88b]">
          MineChat Error
        </p>
        <p className="mt-4 font-body text-2xl text-[#fff0cb]">{bootError}</p>
        <div className="mt-6">
          <MCButton variant="grass" onClick={() => router.push("/")}>
            返回大厅
          </MCButton>
        </div>
      </MCPanel>
    );
  }

  return (
    <>
      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)_340px]">
        <MCPanel className="space-y-5">
          <div className="space-y-2">
            <p className="font-pixel text-[10px] uppercase tracking-[0.18em] text-[#ffd776]">
              Room {roomLabel}
            </p>
            <h2 className="font-pixel text-xl leading-tight text-white">
              {session?.nickname ?? "玩家"}
            </h2>
            <p className="font-body text-lg text-[#e7d9ab]">
              {connected ? "信令在线，P2P 握手中。" : "正在重新连接信令。"}
            </p>
          </div>

          <div className="space-y-3">
            <p className="font-pixel text-[10px] uppercase tracking-[0.18em] text-[#f5e8a3]">
              玩家列表 {members.length}/5
            </p>
            <div className="space-y-2">
              {members.map((member) => (
                <div
                  key={member.socketId}
                  className="flex items-center justify-between border-[3px] border-[#2a1d12] bg-black/30 px-3 py-3 font-body text-lg text-[#fff3cf]"
                >
                  <span>{member.nickname}</span>
                  <span className="font-pixel text-[10px] text-[#baf79b]">
                    {member.socketId === selfIdRef.current ? "YOU" : "ALLY"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="mb-2 block font-pixel text-[10px] uppercase tracking-[0.16em] text-[#f5e8a3]">
                共享文件
              </span>
              <MCInput
                type="file"
                onChange={handleFilePick}
                className="cursor-pointer file:hidden"
              />
            </label>
            <MCButton variant="danger" onClick={leaveRoom}>
              离开房间
            </MCButton>
          </div>
        </MCPanel>

        <MCPanel className="flex min-h-[640px] flex-col">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="font-pixel text-[10px] uppercase tracking-[0.18em] text-[#ffe58a]">
                Encrypted Chat
              </p>
              <h2 className="mt-2 font-pixel text-xl text-white">木牌聊天区</h2>
            </div>
            <div className="font-body text-lg text-[#ecdab0]">不落库，仅内存保留</div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto border-[4px] border-[#2b1c0f] bg-black/20 p-4">
            {messages.length === 0 ? (
              <div className="font-body text-xl text-[#d6c99f]">
                房间已建立。发送第一条密语，或者先共享一个文件。
              </div>
            ) : null}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[85%] border-[3px] px-4 py-3 ${
                  message.self
                    ? "ml-auto border-[#24530d] bg-[rgba(71,123,32,0.4)] text-[#f1ffd6]"
                    : "border-[#382615] bg-[rgba(53,34,18,0.65)] text-[#fff0cc]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-3 font-pixel text-[10px] uppercase tracking-[0.15em]">
                  <span>{message.senderName}</span>
                  <span>{formatClock(message.sentAt)}</span>
                </div>
                <p className="font-body text-xl leading-8">{message.text}</p>
              </div>
            ))}
          </div>

          <form onSubmit={sendMessage} className="mt-4 flex gap-3">
            <MCInput
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="输入加密消息..."
              className="flex-1"
            />
            <MCButton variant="grass" type="submit">
              发送
            </MCButton>
          </form>
        </MCPanel>

        <MCPanel className="space-y-5">
          <div>
            <p className="font-pixel text-[10px] uppercase tracking-[0.18em] text-[#ffe58a]">
              Transfer Queue
            </p>
            <h2 className="mt-2 font-pixel text-xl text-white">经验条进度</h2>
          </div>

          <div className="space-y-4">
            {transfers.length === 0 ? (
              <p className="font-body text-xl text-[#e9dbb3]">
                还没有文件流动。挑一个 100MB 以内的文件丢进来。
              </p>
            ) : null}

            {transfers.map((transfer) => (
              <XPProgress
                key={`${transfer.transferId}-${transfer.recipientLabel}-${transfer.direction}`}
                label={`${transfer.direction === "upload" ? "上传" : "下载"} ${transfer.fileName} -> ${transfer.recipientLabel}`}
                value={transfer.progress}
                status={transfer.status}
              />
            ))}
          </div>

          <div className="space-y-3">
            <p className="font-pixel text-[10px] uppercase tracking-[0.18em] text-[#ffe58a]">
              完成下载
            </p>
            <div className="space-y-2">
              {downloads.map((item) => (
                <a
                  key={item.transferId}
                  href={item.href}
                  download={item.fileName}
                  className="block border-[3px] border-[#2d2013] bg-black/25 px-3 py-3 font-body text-lg text-[#e8ffb0] transition hover:bg-black/35"
                >
                  下载 {item.fileName}
                </a>
              ))}
              {downloads.length === 0 ? (
                <p className="font-body text-lg text-[#dccd9f]">接收成功的文件会出现在这里。</p>
              ) : null}
            </div>
          </div>

          {runtimeError ? (
            <div className="border-[3px] border-[#6d2e21] bg-[rgba(95,37,26,0.55)] px-4 py-3 font-body text-lg text-[#ffd0ba]">
              {runtimeError}
            </div>
          ) : null}
        </MCPanel>
      </div>

      <MCModal
        open={Boolean(activeOffer)}
        title="收到文件请求"
        onClose={() => respondToOffer(false)}
        footer={
          <>
            <MCButton variant="grass" onClick={() => respondToOffer(true)}>
              接收
            </MCButton>
            <MCButton variant="danger" onClick={() => respondToOffer(false)}>
              拒绝
            </MCButton>
          </>
        }
      >
        {activeOffer ? (
          <div className="space-y-3">
            <p>{activeOffer.fromName} 想传给你一个文件。</p>
            <p className="font-pixel text-[10px] uppercase tracking-[0.15em] text-[#ffe58a]">
              {activeOffer.fileName}
            </p>
            <p>大小 {(activeOffer.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        ) : null}
      </MCModal>
    </>
  );
}
