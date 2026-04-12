# 💬 Squad Chat

A private real-time chat app for you and your close friends. Built with Next.js 14 and Supabase, deployable to Vercel in minutes.

## ✨ Features

- 🔐 **Auth** — Secure email/password login + signup
- 💬 **Real-time messaging** — Instant messages, no refresh needed
- 🔁 **Replies** — Reply to any message with preview
- 😄 **Reactions** — Emoji reactions with quick picker + full picker
- 📌 **Pin messages** — Pin important messages, view them anytime
- ✏️ **Edit & delete** — Edit or delete your own messages
- 📷 **Image sharing** — Send images inline
- 📎 **File sharing** — Attach any file
- 🎙️ **Voice notes** — Record and send audio messages
- 🔍 **Search** — Search all messages in a room
- 👁️ **Read receipts** — See who's read your messages
- ⌨️ **Typing indicators** — Live typing animation
- 🟢 **Online status** — Online / Away / Offline presence
- 🌙 **Dark mode** — Beautiful dark theme
- 📅 **Date dividers** — Messages grouped by date
- ∞ **Message history** — Infinite scroll to load older messages
- 👤 **Profile editor** — Edit name, bio, avatar, status
- 🏠 **Multiple rooms** — Create rooms, invite friends by username

## 🚀 Deploy in 5 Minutes

### Step 1: Set up Supabase

1. Create a free account at [supabase.com](https://supabase.com)
2. Click **New Project**
3. Go to **SQL Editor** → **New query**
4. Paste the entire contents of `supabase-schema.sql` and click **Run**
5. Go to **Settings** → **API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Step 2: Deploy to Vercel

1. Push this project to a GitHub repository
2. Go to [vercel.com](https://vercel.com) → **Add New Project**
3. Import your GitHub repo
4. Under **Environment Variables**, add:
   ```
   NEXT_PUBLIC_SUPABASE_URL = https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY = eyJ...
   ```
5. Click **Deploy** → Done! 🎉

### Step 3: Invite your friends

1. Share your Vercel URL with friends
2. Each person signs up with email + chosen username
3. Create a room and search for friends by username to add them
4. Start chatting!

## 💻 Local Development

```bash
# Install dependencies
npm install

# Copy env example
cp .env.local.example .env.local
# Fill in your Supabase credentials

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 🗂️ Project Structure

```
chat-app/
├── app/
│   ├── auth/page.tsx          # Login / signup page
│   ├── chat/
│   │   ├── layout.tsx         # Chat layout with sidebar
│   │   ├── page.tsx           # Empty state
│   │   └── [roomId]/page.tsx  # Chat room page
│   ├── globals.css            # Global styles + design tokens
│   └── layout.tsx             # Root layout
├── components/
│   ├── ChatSidebar.tsx        # Left sidebar with rooms + user
│   ├── ChatRoom.tsx           # Main chat area (real-time)
│   ├── MessageBubble.tsx      # Individual message + reactions
│   ├── MessageInput.tsx       # Input bar + file/audio upload
│   ├── RoomHeader.tsx         # Room header with members
│   ├── CreateRoomModal.tsx    # Create room + invite users
│   ├── ProfileModal.tsx       # Edit your profile
│   ├── MembersPanel.tsx       # View members + invite
│   ├── PinnedMessages.tsx     # Pinned messages panel
│   └── SearchOverlay.tsx      # Message search
├── lib/
│   ├── supabase/
│   │   ├── client.ts          # Browser Supabase client
│   │   └── server.ts          # Server Supabase client
│   └── types.ts               # TypeScript types
├── middleware.ts              # Auth protection
└── supabase-schema.sql        # Database schema (run this!)
```

## 🎨 Design

- **Fonts**: Syne (display) + DM Sans (body) + JetBrains Mono
- **Theme**: Warm terracotta/cream with elegant dark mode
- **Animations**: Smooth message entrances, typing dots, hover effects

## 🔒 Security

- Row Level Security (RLS) on all Supabase tables
- Users can only see rooms they're members of
- Users can only edit/delete their own messages
- Auth protected routes via Next.js middleware
