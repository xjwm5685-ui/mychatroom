import { LobbyForm } from "@/components/lobby/lobby-form";
import { MCPanel } from "@/components/ui/mc-panel";

export default function HomePage() {
  return (
    <main className="mine-grid min-h-screen px-4 py-8 md:px-8 md:py-10">
      <div className="mx-auto grid max-w-7xl gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <LobbyForm />

        <MCPanel className="flex flex-col justify-between gap-8 animate-panel-rise md:p-8">
          <div>
            <p className="font-pixel text-[10px] uppercase tracking-[0.18em] text-[#ffe58a]">
              Minecraft Style Spec
            </p>
            <h2 className="mt-4 font-pixel text-2xl leading-tight text-white md:text-[32px]">
              小房间
              <br />
              强隐私
              <br />
              点对点传文件
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-1">
            <div className="border-[4px] border-[#21150c] bg-black/25 p-4">
              <div className="font-pixel text-[10px] uppercase tracking-[0.16em] text-[#ffe58a]">
                01
              </div>
              <p className="mt-3 font-body text-xl leading-8 text-[#f6edca]">
                房间只保存在内存里，没人在线就自动消失。
              </p>
            </div>
            <div className="border-[4px] border-[#21150c] bg-black/25 p-4">
              <div className="font-pixel text-[10px] uppercase tracking-[0.16em] text-[#ffe58a]">
                02
              </div>
              <p className="mt-3 font-body text-xl leading-8 text-[#f6edca]">
                聊天消息在客户端加密后才发送，服务端只负责中转密文。
              </p>
            </div>
            <div className="border-[4px] border-[#21150c] bg-black/25 p-4">
              <div className="font-pixel text-[10px] uppercase tracking-[0.16em] text-[#ffe58a]">
                03
              </div>
              <p className="mt-3 font-body text-xl leading-8 text-[#f6edca]">
                文件走 WebRTC DataChannel，不经过后端带宽。
              </p>
            </div>
          </div>
        </MCPanel>
      </div>
    </main>
  );
}

