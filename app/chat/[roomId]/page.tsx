import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import ChatRoom from '@/components/ChatRoom'

export default async function RoomPage({
  params,
}: {
  params: { roomId: string }
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return notFound()

  // Verify membership
  const { data: membership } = await supabase
    .from('room_members')
    .select('*')
    .eq('room_id', params.roomId)
    .eq('user_id', user.id)
    .single()

  if (!membership) return notFound()

  // Get room details with members
  const { data: room } = await supabase
    .from('rooms')
    .select(`
      *,
      room_members(
        user_id,
        profiles(*)
      )
    `)
    .eq('id', params.roomId)
    .single()

  if (!room) return notFound()

  // Get user's profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Get initial messages (last 50)
  const { data: messages } = await supabase
    .from('messages')
    .select(`
      *,
      profile:profiles(*),
      reply_to:messages!reply_to_id(
        id, content, message_type, file_name,
        profile:profiles(display_name, username)
      ),
      reactions(*, profile:profiles(*))
    `)
    .eq('room_id', params.roomId)
    .order('created_at', { ascending: true })
    .limit(50)

  const members = room.room_members?.map((rm: any) => rm.profiles) || []

  return (
    <ChatRoom
      room={room}
      members={members}
      initialMessages={messages || []}
      currentUser={profile}
      userId={user.id}
    />
  )
}
