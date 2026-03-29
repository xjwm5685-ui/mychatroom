type IceServerConfig = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

type SignalingProvider = "socketio" | "supabase";

function splitCsv(value: string | undefined) {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getSignalingUrl() {
  return process.env.NEXT_PUBLIC_SIGNALING_URL || undefined;
}

export function getSignalingProvider(): SignalingProvider {
  const provider = process.env.NEXT_PUBLIC_SIGNALING_PROVIDER;

  if (provider === "supabase") {
    return "supabase";
  }

  return "socketio";
}

export function getSupabaseConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
    channelPrefix: process.env.NEXT_PUBLIC_SUPABASE_CHANNEL_PREFIX?.trim() || "minechat",
    maxRoomSize: Number.parseInt(
      process.env.NEXT_PUBLIC_SUPABASE_MAX_ROOM_SIZE || "5",
      10
    )
  };
}

export function getIceServers(): IceServerConfig[] {
  const stunUrls = splitCsv(process.env.NEXT_PUBLIC_STUN_URLS);
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL?.trim();
  const turnUsername = process.env.NEXT_PUBLIC_TURN_USERNAME?.trim();
  const turnCredential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL?.trim();

  const servers: IceServerConfig[] = [];

  if (stunUrls.length > 0) {
    servers.push({
      urls: stunUrls
    });
  }

  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: turnUsername,
      credential: turnCredential
    });
  }

  return servers;
}
