import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ChatSidebar from '@/components/ChatSidebar'

export default async function ChatLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth')
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Update status to online
  await supabase
    .from('profiles')
    .update({ status: 'online', last_seen: new Date().toISOString() })
    .eq('id', user.id)

  // Get rooms the user is a member of
  const { data: rooms } = await supabase
    .from('rooms')
    .select(`
      *,
      room_members!inner(user_id)
    `)
    .eq('room_members.user_id', user.id)

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      <ChatSidebar profile={profile} initialRooms={rooms || []} userId={user.id} />
      <main className="flex-1 flex flex-col min-w-0">
        {children}
      </main>
    </div>
  )
}
