import { RoomClient } from "@/components/room/room-client";

export default async function RoomPage({
  params
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;

  return (
    <main className="mine-grid min-h-screen px-4 py-8 md:px-8 md:py-10">
      <div className="mx-auto max-w-7xl">
        <RoomClient roomId={roomId} />
      </div>
    </main>
  );
}

