import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "MineChat",
  description: "Minecraft-inspired secure room chat with WebRTC file sharing."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

