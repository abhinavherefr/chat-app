'use client'

import { useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Message } from '@/lib/types'
import { X, Search } from 'lucide-react'
import { format } from 'date-fns'

interface Props {
  roomId: string
  userId: string
  onClose: () => void
  onJumpTo: (msgId: string) => void
}

export default async function SearchOverlay({ roomId, userId, onClose, onJumpTo }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const supabase = await createClient()

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); return }
    setLoading(true)
    const { data } = await supabase
      .from('messages')
      .select('*, profile:profiles(*)')
      .eq('room_id', roomId)
      .ilike('content', `%${q}%`)
      .order('created_at', { ascending: false })
      .limit(20)

    setResults((data || []) as Message[])
    setLoading(false)
  }, [supabase, roomId])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-lg mx-4 rounded-2xl overflow-hidden animate-scale-in" style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        maxHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
          <Search size={18} style={{ color: 'var(--muted)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              search(e.target.value)
            }}
            placeholder="Search messages..."
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text)' }}
          />
          <button onClick={onClose} style={{ color: 'var(--muted)' }}><X size={18} /></button>
        </div>

        {/* Results */}
        <div className="overflow-y-auto flex-1">
          {loading && (
            <p className="text-center py-6 text-sm" style={{ color: 'var(--muted)' }}>Searching...</p>
          )}
          {!loading && query.length >= 2 && results.length === 0 && (
            <p className="text-center py-6 text-sm" style={{ color: 'var(--muted)' }}>No results for "{query}"</p>
          )}
          {!loading && query.length < 2 && (
            <p className="text-center py-6 text-sm" style={{ color: 'var(--muted)' }}>Type at least 2 characters to search</p>
          )}
          {results.map(msg => (
            <div
              key={msg.id}
              className="px-4 py-3 cursor-pointer transition-colors"
              style={{ borderBottom: '1px solid var(--border)' }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              onClick={() => onJumpTo(msg.id)}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-display)' }}>
                  {msg.profile?.display_name}
                </span>
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  {format(new Date(msg.created_at), 'MMM d, HH:mm')}
                </span>
              </div>
              <p className="text-sm" style={{ color: 'var(--text)' }}>
                {msg.content?.split(new RegExp(`(${query})`, 'gi')).map((part, i) =>
                  part.toLowerCase() === query.toLowerCase()
                    ? <mark key={i} style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: '2px', padding: '0 2px' }}>{part}</mark>
                    : part
                )}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
