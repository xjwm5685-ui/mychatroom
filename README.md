# MineChat

MineChat 是一个 Minecraft 像素风的小型加密聊天室，支持房间密码、最多 5 人实时聊天，以及基于 WebRTC DataChannel 的点对点文件直传。

## 当前架构

- 前端：Next.js App Router + Tailwind CSS + Framer Motion
- 信令与房间控制：自定义 Node 服务 + Socket.io
- 文件传输：Simple-Peer + WebRTC
- 加密：浏览器端 Web Crypto API

## 配置

1. 复制 [`.env.example`](D:\sanqiu\.env.example) 为 `.env.local`
2. 按需填写变量

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SIGNALING_PROVIDER=socketio
NEXT_PUBLIC_SIGNALING_URL=http://localhost:3000
NEXT_PUBLIC_STUN_URLS=stun:stun.l.google.com:19302,stun:global.stun.twilio.com:3478
NEXT_PUBLIC_TURN_URL=
NEXT_PUBLIC_TURN_USERNAME=
NEXT_PUBLIC_TURN_CREDENTIAL=

HOST=0.0.0.0
PORT=3000
MINECHAT_ALLOWED_ORIGIN=*
MINECHAT_MAX_ROOM_SIZE=5
MINECHAT_MAX_HTTP_BUFFER_SIZE=10485760
MINECHAT_MAX_NICKNAME_LENGTH=12
MINECHAT_MAX_ROOM_ID_LENGTH=12
MINECHAT_MAX_PASSWORD_LENGTH=128
MINECHAT_MAX_CIPHERTEXT_LENGTH=4194304
MINECHAT_MAX_IV_LENGTH=128

NEXT_PUBLIC_SUPABASE_URL=https://eyabncxczatxdaiqawyf.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的 Supabase anon key
NEXT_PUBLIC_SUPABASE_CHANNEL_PREFIX=minechat
NEXT_PUBLIC_SUPABASE_MAX_ROOM_SIZE=5
```

## Supabase 填哪里

把你拿到的 Supabase 信息填进项目根目录的 `.env.local`：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

现在已经支持两种实时通道：

- `NEXT_PUBLIC_SIGNALING_PROVIDER=socketio`
  - 使用当前 Node + Socket.io 服务
- `NEXT_PUBLIC_SIGNALING_PROVIDER=supabase`
  - 使用 Supabase Realtime 作为聊天、Presence 和 WebRTC 信令通道

说明：

- Supabase 模式下，频道名会基于 `Room ID + 房间密码` 做摘要，所以密码不同的用户不会进入同一 Realtime 频道
- Supabase 模式下的 5 人上限是客户端 Presence 的“尽力限制”，不是服务端强约束
- 如果你需要强约束的人数限制和权限控制，仍然建议保留当前 Socket.io 后端或再加数据库/Edge Functions

## WebRTC 联网变量

- `NEXT_PUBLIC_SIGNALING_URL`
  - 前端连接哪个信令服务器，默认 `http://localhost:3000`
- `NEXT_PUBLIC_SIGNALING_PROVIDER`
  - 选择实时通道实现，`socketio` 或 `supabase`
- `NEXT_PUBLIC_STUN_URLS`
  - WebRTC 的 STUN 地址列表，多个值用逗号分隔
- `NEXT_PUBLIC_TURN_URL`
  - TURN 服务器地址，例如 `turn:turn.example.com:3478?transport=udp`
- `NEXT_PUBLIC_TURN_USERNAME`
  - TURN 用户名
- `NEXT_PUBLIC_TURN_CREDENTIAL`
  - TURN 密码
- `NEXT_PUBLIC_SUPABASE_CHANNEL_PREFIX`
  - Supabase Realtime 频道名前缀
- `NEXT_PUBLIC_SUPABASE_MAX_ROOM_SIZE`
  - Supabase Realtime 模式下的客户端房间人数上限

## 后端变量

- `HOST`
  - Node 服务监听地址
- `PORT`
  - Node 服务端口
- `MINECHAT_ALLOWED_ORIGIN`
  - Socket.io CORS 允许来源
- `MINECHAT_MAX_ROOM_SIZE`
  - 单房人数上限
- `MINECHAT_MAX_HTTP_BUFFER_SIZE`
  - Socket.io 最大 HTTP buffer
- `MINECHAT_MAX_NICKNAME_LENGTH`
  - 昵称最大长度
- `MINECHAT_MAX_ROOM_ID_LENGTH`
  - 房间号最大长度
- `MINECHAT_MAX_PASSWORD_LENGTH`
  - 密码最大长度
- `MINECHAT_MAX_CIPHERTEXT_LENGTH`
  - 单条加密消息允许的最大密文长度
- `MINECHAT_MAX_IV_LENGTH`
  - 单条加密消息允许的最大 IV 长度

## 本地运行

```bash
npm install
npm run dev
```

访问 `http://localhost:3000`

## 已实现功能

- 房间号 + 密码入房
- 房间最多 5 人
- 房间内昵称去重
- 聊天消息客户端加密后发送
- WebRTC P2P 文件直传
- 100MB 文件限制
- Minecraft 风格 UI
- 服务端输入校验
- `GET /api/health` 健康检查接口

## 自动化校验

```bash
npm run typecheck
npm test
npm run build
```

## 说明

- 聊天记录不持久化
- 房间状态保存在服务端内存中
- 最后一人离开后房间自动销毁
- 不配置 TURN 时，复杂网络环境下的 WebRTC 连接成功率会下降
- 当前版本还没有切换到 Supabase Realtime 后端
- 当前版本已经支持切换到 Supabase Realtime 信令，但严格权限控制仍以 Socket.io 模式更稳
