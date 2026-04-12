'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Profile, Room } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import {
  Plus, LogOut, Settings, Search, Moon, Sun, Hash,
  Users, ChevronRight, MessageSquare
} from 'lucide-react'
import toast from 'react-hot-toast'
import Image from 'next/image'
import CreateRoomModal from './CreateRoomModal'
import ProfileModal from './ProfileModal'

interface Props {
  profile: Profile
  initialRooms: Room[]
  userId: string
}

export default async function ChatSidebar({ profile, initialRooms, userId }: Props) {
  const [rooms, setRooms] = useState<Room[]>(initialRooms)
  const [dark, setDark] = useState(false)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const supabase = await createClient()

  useEffect(() => {
    const saved = localStorage.getItem('theme')
    if (saved === 'dark') {
      setDark(true)
      document.documentElement.classList.add('dark')
    }
  }, [])

  const toggleDark = () => {
    setDark((d) => {
      const next = !d
      document.documentElement.classList.toggle('dark', next)
      localStorage.setItem('theme', next ? 'dark' : 'light')
      return next
    })
  }

  // Realtime room updates
  useEffect(() => {
    const channel = supabase
      .channel('rooms-list')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'room_members',
        filter: `user_id=eq.${userId}`,
      }, () => {
        router.refresh()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [supabase, userId, router])

  const handleSignOut = async () => {
    await supabase
      .from('profiles')
      .update({ status: 'offline', last_seen: new Date().toISOString() })
      .eq('id', userId)
    await supabase.auth.signOut()
    router.push('/auth')
  }

  const filtered = rooms.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <>
      <aside className="flex flex-col w-72 shrink-0 h-full" style={{
        background: 'var(--sidebar)',
        borderRight: '1px solid var(--border)',
      }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">💬</span>
            <span className="font-bold text-lg" style={{ fontFamily: 'var(--font-display)' }}>
              Squad
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={toggleDark}
              className="p-2 rounded-lg transition-colors hover:opacity-70"
              style={{ color: 'var(--muted)' }}
              title="Toggle theme"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="p-2 rounded-lg transition-colors hover:opacity-70"
              style={{ color: 'var(--muted)' }}
              title="New room"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-3 mb-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
            <Search size={14} style={{ color: 'var(--muted)' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rooms..."
              className="flex-1 bg-transparent text-sm outline-none"
              style={{ color: 'var(--text)' }}
            />
          </div>
        </div>

        {/* Rooms label */}
        <div className="px-4 mb-2">
          <span className="text-xs font-semibold tracking-widest uppercase"
            style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
            Rooms
          </span>
        </div>

        {/* Rooms list */}
        <div className="flex-1 overflow-y-auto px-2">
          {filtered.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare size={28} className="mx-auto mb-2 opacity-30" style={{ color: 'var(--muted)' }} />
              <p className="text-sm" style={{ color: 'var(--muted)' }}>No rooms yet</p>
              <button
                onClick={() => setShowCreate(true)}
                className="mt-2 text-xs font-medium"
                style={{ color: 'var(--accent)' }}
              >
                Create one →
              </button>
            </div>
          ) : (
            filtered.map((room) => {
              const isActive = pathname === `/chat/${room.id}`
              return (
                <Link key={room.id} href={`/chat/${room.id}`}>
                  <div className={`flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 transition-all duration-150 group`}
                    style={{
                      background: isActive ? 'var(--accent-soft)' : 'transparent',
                      border: isActive ? '1px solid var(--accent)' : '1px solid transparent',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) e.currentTarget.style.background = 'var(--bg)'
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) e.currentTarget.style.background = 'transparent'
                    }}
                  >
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-base font-bold"
                      style={{
                        background: isActive ? 'var(--accent)' : 'var(--border)',
                        color: isActive ? '#fff' : 'var(--muted)',
                      }}>
                      {room.avatar_url ? (
                        <Image src={room.avatar_url} alt={room.name} width={36} height={36} className="rounded-xl" />
                      ) : (
                        room.name[0].toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate"
                        style={{
                          color: isActive ? 'var(--accent)' : 'var(--text)',
                          fontFamily: 'var(--font-display)',
                        }}>
                        {room.name}
                      </p>
                      {room.description && (
                        <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                          {room.description}
                        </p>
                      )}
                    </div>
                    {isActive && <ChevronRight size={14} style={{ color: 'var(--accent)' }} />}
                  </div>
                </Link>
              )
            })
          )}
        </div>

        {/* User profile footer */}
        <div className="p-3" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="flex items-center gap-3 px-2 py-2 rounded-xl cursor-pointer group"
            onClick={() => setShowProfile(true)}
            style={{ transition: 'background 0.15s' }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
          >
            <div className="relative">
              <div className="w-8 h-8 rounded-full overflow-hidden"
                style={{ background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {profile?.avatar_url ? (
                  <Image src={profile.avatar_url} alt="avatar" width={32} height={32} />
                ) : (
                  <span className="text-xs font-bold text-white">
                    {profile?.display_name?.[0]?.toUpperCase() || '?'}
                  </span>
                )}
              </div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2"
                style={{
                  background: '#22c55e',
                  borderColor: 'var(--sidebar)',
                }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
                {profile?.display_name}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                @{profile?.username}
              </p>
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={(e) => { e.stopPropagation(); setShowProfile(true) }}
                className="p-1 rounded transition-colors"
                style={{ color: 'var(--muted)' }}
              >
                <Settings size={14} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleSignOut() }}
                className="p-1 rounded transition-colors"
                style={{ color: 'var(--muted)' }}
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {showCreate && (
        <CreateRoomModal
          userId={userId}
          onClose={() => setShowCreate(false)}
          onCreated={(room) => {
            setRooms((r) => [...r, room])
            setShowCreate(false)
            router.push(`/chat/${room.id}`)
          }}
        />
      )}

      {showProfile && (
        <ProfileModal
          profile={profile}
          userId={userId}
          onClose={() => setShowProfile(false)}
        />
      )}
    </>
  )
}
