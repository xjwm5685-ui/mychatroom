"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { MCButton } from "@/components/ui/mc-button";
import { MCInput } from "@/components/ui/mc-input";
import { MCPanel } from "@/components/ui/mc-panel";

const SESSION_KEY = "minechat:lobby";

function makeRoomId() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function LobbyForm() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [roomId, setRoomId] = useState(makeRoomId());
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const roomHint = useMemo(
    () => (roomId ? `进入房间 ${roomId}，密码只在首位创建者进入时确定。` : ""),
    [roomId]
  );

  const handleSubmit = () => {
    const normalizedRoomId = roomId.trim().toUpperCase();

    if (!nickname.trim() || !normalizedRoomId || !password.trim()) {
      setError("昵称、聊天号和房间密码都必须填写。");
      return;
    }

    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        nickname: nickname.trim(),
        roomId: normalizedRoomId,
        password
      })
    );

    router.push(`/room/${normalizedRoomId}`);
  };

  return (
    <MCPanel className="animate-panel-rise md:p-8">
      <div className="mb-6 space-y-3">
        <p className="font-pixel text-xs uppercase tracking-[0.18em] text-[#f8eb97]">
          MineChat Lobby
        </p>
        <h1 className="font-pixel text-2xl leading-tight text-white md:text-[34px]">
          安全小队
          <br />
          像素聊天室
        </h1>
        <p className="max-w-xl font-body text-xl leading-8 text-[#efe5c1]">
          最多 5 人，小房间即时开聊。聊天内容不落库，文件通过 WebRTC 直接点对点传输。
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2">
          <span className="font-pixel text-[10px] uppercase tracking-[0.16em] text-[#f8eb97]">
            玩家昵称
          </span>
          <MCInput
            maxLength={12}
            placeholder="Steve_01"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
        </label>

        <label className="space-y-2">
          <span className="font-pixel text-[10px] uppercase tracking-[0.16em] text-[#f8eb97]">
            聊天号 Room ID
          </span>
          <MCInput
            maxLength={12}
            placeholder="A1B2C3"
            value={roomId}
            onChange={(event) => setRoomId(event.target.value.toUpperCase())}
          />
        </label>
      </div>

      <label className="mt-4 block space-y-2">
        <span className="font-pixel text-[10px] uppercase tracking-[0.16em] text-[#f8eb97]">
          房间密码
        </span>
        <MCInput
          type="password"
          placeholder="仅房间成员知道"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <MCButton variant="grass" onClick={handleSubmit}>
          进入房间
        </MCButton>
        <MCButton onClick={() => setRoomId(makeRoomId())}>刷新聊天号</MCButton>
      </div>

      <div className="mt-4 min-h-8 font-body text-lg text-[#f4e6bc]">
        {error ? <span className="text-[#ffb27d]">{error}</span> : roomHint}
      </div>
    </MCPanel>
  );
}

