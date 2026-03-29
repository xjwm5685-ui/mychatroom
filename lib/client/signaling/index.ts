import { getSignalingProvider } from "@/lib/client/runtime-config";

import { SocketIoSignalingClient } from "./socketio-client";
import { SupabaseRealtimeSignalingClient } from "./supabase-client";
import type { SignalingClient } from "./types";

export function createSignalingClient(): SignalingClient {
  if (getSignalingProvider() === "supabase") {
    return new SupabaseRealtimeSignalingClient();
  }

  return new SocketIoSignalingClient();
}

export type { SignalingClient, SignalingHandlers } from "./types";
