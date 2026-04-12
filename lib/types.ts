export type Profile = {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  status: 'online' | 'away' | 'offline'
  last_seen: string
  bio: string | null
  created_at: string
}

export type Message = {
  id: string
  room_id: string
  user_id: string
  content: string | null
  message_type: 'text' | 'image' | 'file' | 'audio' | 'system'
  file_url: string | null
  file_name: string | null
  file_size: number | null
  reply_to_id: string | null
  is_edited: boolean
  is_pinned: boolean
  created_at: string
  updated_at: string
  profile?: Profile
  reply_to?: Message | null
  reactions?: Reaction[]
  read_by?: string[]
}

export type Reaction = {
  id: string
  message_id: string
  user_id: string
  emoji: string
  created_at: string
  profile?: Profile
}

export type Room = {
  id: string
  name: string
  description: string | null
  avatar_url: string | null
  created_by: string
  created_at: string
  members?: Profile[]
  last_message?: Message | null
  unread_count?: number
}

export type TypingIndicator = {
  user_id: string
  room_id: string
  username: string
  display_name: string
}
