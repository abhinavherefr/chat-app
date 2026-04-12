'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Profile, Room } from '@/lib/types'
import { X, UserPlus, Search } from 'lucide-react'
import Image from 'next/image'
import toast from 'react-hot-toast'
import { formatDistanceToNow } from 'date-fns'

interface Props {
  room: Room
  members: Profile[]
  onClose: () => void
}

const STATUS_COLOR: Record<string, string> = {
  online: '#22c55e',
  away: '#f59e0b',
  offline: '#6b7280',
}

export default async function MembersPanel({ room, members, onClose }: Props) {
  const [searchUser, setSearchUser] = useState('')
  const [foundUser, setFoundUser] = useState<Profile | null>(null)
  const [searching, setSearching] = useState(false)
  const supabase = await createClient()

  const searchForUser = async () => {
    if (!searchUser.trim()) return
    setSearching(true)
    const query = searchUser.startsWith('@') ? searchUser.slice(1) : searchUser
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .or(`username.eq.${query.toLowerCase()},display_name.ilike.%${query}%`)
      .limit(3)

    const notAlreadyMember = (data || []).filter(u => !members.find(m => m.id === u.id))
    setFoundUser(notAlreadyMember[0] || null)
    if (!notAlreadyMember[0]) toast.error('User not found or already a member')
    setSearching(false)
  }

  const inviteUser = async (user: Profile) => {
    const { error } = await supabase.from('room_members').insert({
      room_id: room.id,
      user_id: user.id,
    })
    if (error) {
      toast.error('Failed to add member')
    } else {
      toast.success(`${user.display_name} added to the room!`)
      setFoundUser(null)
      setSearchUser('')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end"
      style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="h-full w-72 flex flex-col animate-fade-up" style={{
        background: 'var(--surface)',
        borderLeft: '1px solid var(--border)',
      }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <h2 className="font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
            Members ({members.length})
          </h2>
          <button onClick={onClose} style={{ color: 'var(--muted)' }}><X size={18} /></button>
        </div>

        {/* Member list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {members.map(m => (
            <div key={m.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
              style={{ transition: 'background 0.1s' }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <div className="relative">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
                  style={{ background: 'var(--accent)', color: '#fff' }}>
                  {m.avatar_url ? (
                    <Image src={m.avatar_url} alt={m.display_name} width={36} height={36} className="rounded-full object-cover" />
                  ) : (
                    m.display_name[0].toUpperCase()
                  )}
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2"
                  style={{ background: STATUS_COLOR[m.status] || '#6b7280', borderColor: 'var(--surface)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
                  {m.display_name}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                  @{m.username}
                </p>
                {m.bio && (
                  <p className="text-xs truncate mt-0.5" style={{ color: 'var(--muted)' }}>{m.bio}</p>
                )}
              </div>
              <span className="text-xs capitalize px-2 py-0.5 rounded-full"
                style={{
                  background: `${STATUS_COLOR[m.status]}20`,
                  color: STATUS_COLOR[m.status],
                }}>
                {m.status}
              </span>
            </div>
          ))}
        </div>

        {/* Invite section */}
        <div className="p-4" style={{ borderTop: '1px solid var(--border)' }}>
          <p className="text-xs font-semibold mb-2 uppercase tracking-wider"
            style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
            Invite Someone
          </p>
          <div className="flex gap-2">
            <input
              value={searchUser}
              onChange={e => setSearchUser(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && searchForUser()}
              placeholder="@username"
              className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
              style={{
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                fontFamily: 'var(--font-mono)',
              }}
            />
            <button
              onClick={searchForUser}
              disabled={searching}
              className="px-3 py-2 rounded-xl"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Search size={15} />
            </button>
          </div>

          {foundUser && (
            <div className="mt-2 flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: 'var(--accent)', color: '#fff' }}>
                {foundUser.display_name[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>{foundUser.display_name}</p>
              </div>
              <button
                onClick={() => inviteUser(foundUser)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs"
                style={{ background: 'var(--accent)', color: '#fff' }}
              >
                <UserPlus size={11} /> Add
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
