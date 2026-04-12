'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { X, UserPlus, Search, Check } from 'lucide-react'
import { Room, Profile } from '@/lib/types'
import toast from 'react-hot-toast'

interface Props {
  userId: string
  onClose: () => void
  onCreated: (room: Room) => void
}

export default async function CreateRoomModal({ userId, onClose, onCreated }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [searchUser, setSearchUser] = useState('')
  const [foundUser, setFoundUser] = useState<Profile | null>(null)
  const [searching, setSearching] = useState(false)
  const [invitedUsers, setInvitedUsers] = useState<Profile[]>([])
  const [creating, setCreating] = useState(false)
  const supabase = await createClient()

  const searchForUser = async () => {
    if (!searchUser.trim()) return
    setSearching(true)
    const query = searchUser.startsWith('@') ? searchUser.slice(1) : searchUser
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .or(`username.eq.${query.toLowerCase()},display_name.ilike.%${query}%`)
      .neq('id', userId)
      .limit(5)

    if (data && data.length > 0) {
      setFoundUser(data[0])
    } else {
      toast.error('User not found')
      setFoundUser(null)
    }
    setSearching(false)
  }

  const addUser = (user: Profile) => {
    if (invitedUsers.find(u => u.id === user.id)) {
      toast('Already added', { icon: 'ℹ️' })
      return
    }
    setInvitedUsers(prev => [...prev, user])
    setFoundUser(null)
    setSearchUser('')
  }

  const createRoom = async () => {
    if (!name.trim()) return toast.error('Room name is required')
    setCreating(true)

    // Create room
    const { data: room, error } = await supabase
      .from('rooms')
      .insert({ name: name.trim(), description: description.trim() || null, created_by: userId })
      .select()
      .single()

    if (error || !room) {
      toast.error('Failed to create room')
      setCreating(false)
      return
    }

    // Add creator as member
    const members = [{ room_id: room.id, user_id: userId }]
    // Add invited users
    invitedUsers.forEach(u => members.push({ room_id: room.id, user_id: u.id }))

    await supabase.from('room_members').insert(members)

    // Send system message
    await supabase.from('messages').insert({
      room_id: room.id,
      user_id: userId,
      content: `${invitedUsers.length > 0 ? `Room created with ${invitedUsers.map(u => u.display_name).join(', ')}` : 'Room created'}`,
      message_type: 'system',
    })

    toast.success('Room created!')
    onCreated(room as Room)
    setCreating(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-md mx-4 rounded-2xl p-6 animate-scale-in" style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
      }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
            New Room
          </h2>
          <button onClick={onClose} style={{ color: 'var(--muted)' }}>
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
              Room Name *
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. The Gang, Weekend Plans..."
              className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
              style={{
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
              }}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
              Description
            </label>
            <input
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What's this room about?"
              className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
              style={{
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          {/* Invite friends */}
          <div>
            <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
              Invite Friends
            </label>
            <div className="flex gap-2">
              <input
                value={searchUser}
                onChange={e => setSearchUser(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && searchForUser()}
                placeholder="@username or name"
                className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none"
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
                className="px-3 py-2.5 rounded-xl transition-colors"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Search size={16} />
              </button>
            </div>

            {/* Search result */}
            {foundUser && (
              <div className="mt-2 flex items-center gap-3 px-3 py-2.5 rounded-xl"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                  style={{ background: 'var(--accent)', color: '#fff' }}>
                  {foundUser.display_name[0].toUpperCase()}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{foundUser.display_name}</p>
                  <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>@{foundUser.username}</p>
                </div>
                <button
                  onClick={() => addUser(foundUser)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold"
                  style={{ background: 'var(--accent)', color: '#fff' }}
                >
                  <UserPlus size={12} /> Add
                </button>
              </div>
            )}

            {/* Invited users */}
            {invitedUsers.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {invitedUsers.map(u => (
                  <span key={u.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--accent)' }}>
                    <Check size={11} />
                    {u.display_name}
                    <button onClick={() => setInvitedUsers(prev => prev.filter(p => p.id !== u.id))}
                      className="ml-0.5 opacity-60 hover:opacity-100">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
            style={{ background: 'var(--bg)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
            Cancel
          </button>
          <button
            onClick={createRoom}
            disabled={creating || !name.trim()}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
            style={{
              background: 'var(--accent)',
              color: '#fff',
              fontFamily: 'var(--font-display)',
              boxShadow: '0 2px 8px rgba(196,98,45,0.3)',
            }}
          >
            {creating ? 'Creating...' : 'Create Room'}
          </button>
        </div>
      </div>
    </div>
  )
}
