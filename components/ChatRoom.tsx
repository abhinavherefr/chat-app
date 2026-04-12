'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Message, Profile, Room } from '@/lib/types'
import { formatDistanceToNow, format, isToday, isYesterday } from 'date-fns'
import toast from 'react-hot-toast'
import MessageBubble from './MessageBubble'
import MessageInput from './MessageInput'
import RoomHeader from './RoomHeader'
import PinnedMessages from './PinnedMessages'
import SearchOverlay from './SearchOverlay'

interface Props {
  room: Room
  members: Profile[]
  initialMessages: Message[]
  currentUser: Profile
  userId: string
}

export default async function ChatRoom({
  room, members, initialMessages, currentUser, userId
}: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [typingUsers, setTypingUsers] = useState<Profile[]>([])
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [showPinned, setShowPinned] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(initialMessages.length >= 50)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const supabase = await createClient()

  const scrollToBottom = useCallback((behavior: 'smooth' | 'auto' = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior })
  }, [])

  useEffect(() => {
    scrollToBottom('auto')
  }, [])

  // Mark messages as read
  useEffect(() => {
    const markRead = async () => {
      const unread = messages
        .filter(m => m.user_id !== userId)
        .map(m => ({ message_id: m.id, user_id: userId }))

      if (unread.length > 0) {
        await supabase.from('read_receipts').upsert(unread, { onConflict: 'message_id,user_id' })
      }
    }
    markRead()
  }, [messages, userId, supabase])

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase
      .channel(`room-${room.id}`)
      // New messages
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${room.id}`,
      }, async (payload) => {
        // Fetch full message with profile & reactions
        const { data } = await supabase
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
          .eq('id', payload.new.id)
          .single()

        if (data) {
          setMessages(prev => [...prev, data as Message])
          setTimeout(() => scrollToBottom(), 50)
          // Mark as read immediately if it's not our message
          if (data.user_id !== userId) {
            await supabase.from('read_receipts').upsert(
              [{ message_id: data.id, user_id: userId }],
              { onConflict: 'message_id,user_id' }
            )
          }
        }
      })
      // Message updates (edit, pin, delete)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${room.id}`,
      }, (payload) => {
        setMessages(prev =>
          prev.map(m => m.id === payload.new.id ? { ...m, ...payload.new } : m)
        )
      })
      // Message deletes
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'messages',
      }, (payload) => {
        setMessages(prev => prev.filter(m => m.id !== payload.old.id))
      })
      // Reactions
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'reactions',
      }, async () => {
        // Refetch reactions for visible messages
        const msgIds = messages.map(m => m.id)
        if (msgIds.length === 0) return
        const { data: reactions } = await supabase
          .from('reactions')
          .select('*, profile:profiles(*)')
          .in('message_id', msgIds)

        if (reactions) {
          setMessages(prev => prev.map(m => ({
            ...m,
            reactions: reactions.filter(r => r.message_id === m.id),
          })))
        }
      })
      // Typing indicators
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'typing_indicators',
        filter: `room_id=eq.${room.id}`,
      }, async () => {
        const { data } = await supabase
          .from('typing_indicators')
          .select('*, profile:profiles(*)')
          .eq('room_id', room.id)
          .neq('user_id', userId)
          .gt('updated_at', new Date(Date.now() - 5000).toISOString())

        setTypingUsers((data || []).map((t: any) => t.profile).filter(Boolean))
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [supabase, room.id, userId, messages, scrollToBottom])

  // Load more messages
  const loadMore = async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    const oldest = messages[0]?.created_at
    const { data } = await supabase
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
      .eq('room_id', room.id)
      .lt('created_at', oldest)
      .order('created_at', { ascending: false })
      .limit(30)

    if (data && data.length > 0) {
      const container = messagesContainerRef.current
      const prevScrollHeight = container?.scrollHeight || 0
      setMessages(prev => [...data.reverse(), ...prev])
      setTimeout(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight
        }
      }, 10)
      setHasMore(data.length >= 30)
    } else {
      setHasMore(false)
    }
    setLoadingMore(false)
  }

  // Group messages by date
  const groupedMessages = messages.reduce<{ date: string; messages: Message[] }[]>((acc, msg) => {
    const d = new Date(msg.created_at)
    let label = ''
    if (isToday(d)) label = 'Today'
    else if (isYesterday(d)) label = 'Yesterday'
    else label = format(d, 'MMMM d, yyyy')

    const last = acc[acc.length - 1]
    if (last && last.date === label) {
      last.messages.push(msg)
    } else {
      acc.push({ date: label, messages: [msg] })
    }
    return acc
  }, [])

  const pinnedMessages = messages.filter(m => m.is_pinned)

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg)' }}>
      <RoomHeader
        room={room}
        members={members}
        pinnedCount={pinnedMessages.length}
        onShowPinned={() => setShowPinned(true)}
        onShowSearch={() => setShowSearch(true)}
      />

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto px-4 py-4"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop < 80) loadMore()
        }}
      >
        {loadingMore && (
          <div className="text-center py-3">
            <span className="text-xs" style={{ color: 'var(--muted)' }}>Loading...</span>
          </div>
        )}

        {groupedMessages.map((group) => (
          <div key={group.date}>
            {/* Date divider */}
            <div className="flex items-center gap-3 my-6">
              <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              <span className="text-xs font-medium px-3 py-1 rounded-full"
                style={{
                  background: 'var(--surface)',
                  color: 'var(--muted)',
                  border: '1px solid var(--border)',
                  fontFamily: 'var(--font-display)',
                }}>
                {group.date}
              </span>
              <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
            </div>

            {group.messages.map((msg, i) => {
              const prev = group.messages[i - 1]
              const isOwn = msg.user_id === userId
              const showAvatar = !prev || prev.user_id !== msg.user_id ||
                new Date(msg.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60 * 1000

              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isOwn={isOwn}
                  showAvatar={showAvatar}
                  currentUserId={userId}
                  onReply={() => setReplyTo(msg)}
                  members={members}
                />
              )
            })}
          </div>
        ))}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 mt-2 animate-fade-up">
            <div className="flex -space-x-1">
              {typingUsers.slice(0, 3).map(u => (
                <div key={u.id} className="w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold"
                  style={{ background: 'var(--accent)', color: '#fff', borderColor: 'var(--bg)' }}>
                  {u.display_name[0].toUpperCase()}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 px-3 py-2 rounded-2xl"
              style={{ background: 'var(--bubble)', border: '1px solid var(--border)' }}>
              <span className="typing-dot w-1.5 h-1.5 rounded-full" style={{ background: 'var(--muted)' }} />
              <span className="typing-dot w-1.5 h-1.5 rounded-full" style={{ background: 'var(--muted)' }} />
              <span className="typing-dot w-1.5 h-1.5 rounded-full" style={{ background: 'var(--muted)' }} />
            </div>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              {typingUsers.map(u => u.display_name).join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div className="px-4 py-2 flex items-center gap-3" style={{
          background: 'var(--surface)',
          borderTop: '1px solid var(--border)',
        }}>
          <div className="w-1 h-10 rounded-full" style={{ background: 'var(--accent)' }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-display)' }}>
              Replying to {replyTo.profile?.display_name}
            </p>
            <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
              {replyTo.content || `[${replyTo.message_type}]`}
            </p>
          </div>
          <button onClick={() => setReplyTo(null)}
            className="text-lg leading-none" style={{ color: 'var(--muted)' }}>×</button>
        </div>
      )}

      <MessageInput
        roomId={room.id}
        userId={userId}
        replyToId={replyTo?.id || null}
        onReplyClear={() => setReplyTo(null)}
        onSent={() => setTimeout(() => scrollToBottom(), 50)}
      />

      {showPinned && (
        <PinnedMessages
          messages={pinnedMessages}
          onClose={() => setShowPinned(false)}
          currentUserId={userId}
        />
      )}

      {showSearch && (
        <SearchOverlay
          roomId={room.id}
          userId={userId}
          onClose={() => setShowSearch(false)}
          onJumpTo={(msgId) => {
            setShowSearch(false)
            const el = document.getElementById(`msg-${msgId}`)
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            el?.classList.add('ring-2')
            setTimeout(() => el?.classList.remove('ring-2'), 2000)
          }}
        />
      )}
    </div>
  )
}
