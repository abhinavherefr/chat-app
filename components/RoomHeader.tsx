'use client'

import { useState } from 'react'
import { Room, Profile } from '@/lib/types'
import { Pin, Search, Users, MoreHorizontal, Hash } from 'lucide-react'
import Image from 'next/image'
import { formatDistanceToNow } from 'date-fns'
import MembersPanel from './MembersPanel'

interface Props {
  room: Room
  members: Profile[]
  pinnedCount: number
  onShowPinned: () => void
  onShowSearch: () => void
}

export default function RoomHeader({ room, members, pinnedCount, onShowPinned, onShowSearch }: Props) {
  const [showMembers, setShowMembers] = useState(false)

  const onlineMembers = members.filter(m => m.status === 'online')

  return (
    <>
      <div className="flex items-center gap-4 px-5 py-3.5 shrink-0" style={{
        background: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
      }}>
        {/* Room icon */}
        <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-base shrink-0"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
          {room.avatar_url ? (
            <Image src={room.avatar_url} alt={room.name} width={36} height={36} className="rounded-xl" />
          ) : (
            <Hash size={18} />
          )}
        </div>

        {/* Room info */}
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-base leading-tight truncate"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
            {room.name}
          </h2>
          <div className="flex items-center gap-2">
            {onlineMembers.length > 0 ? (
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  {onlineMembers.length} online
                </span>
              </div>
            ) : (
              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                {members.length} members
              </span>
            )}
            {room.description && (
              <>
                <span style={{ color: 'var(--border)' }}>·</span>
                <span className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                  {room.description}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Member avatars */}
        <div className="flex -space-x-2">
          {members.slice(0, 4).map((m) => (
            <div
              key={m.id}
              title={`${m.display_name} (${m.status})`}
              className="w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold relative"
              style={{
                background: 'var(--accent)',
                color: '#fff',
                borderColor: 'var(--surface)',
              }}
            >
              {m.avatar_url ? (
                <Image src={m.avatar_url} alt={m.display_name} width={28} height={28} className="rounded-full" />
              ) : (
                m.display_name[0].toUpperCase()
              )}
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full border"
                style={{
                  background: m.status === 'online' ? '#22c55e' : m.status === 'away' ? '#f59e0b' : '#6b7280',
                  borderColor: 'var(--surface)',
                }}
              />
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={onShowSearch}
            className="p-2 rounded-xl transition-colors hover:opacity-70"
            style={{ color: 'var(--muted)', background: 'var(--bg)' }}
            title="Search messages"
          >
            <Search size={16} />
          </button>

          {pinnedCount > 0 && (
            <button
              onClick={onShowPinned}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl transition-colors hover:opacity-70"
              style={{ color: 'var(--muted)', background: 'var(--bg)' }}
              title="Pinned messages"
            >
              <Pin size={15} />
              <span className="text-xs font-semibold">{pinnedCount}</span>
            </button>
          )}

          <button
            onClick={() => setShowMembers(true)}
            className="p-2 rounded-xl transition-colors hover:opacity-70"
            style={{ color: 'var(--muted)', background: 'var(--bg)' }}
            title="Members"
          >
            <Users size={16} />
          </button>
        </div>
      </div>

      {showMembers && (
        <MembersPanel
          room={room}
          members={members}
          onClose={() => setShowMembers(false)}
        />
      )}
    </>
  )
}
