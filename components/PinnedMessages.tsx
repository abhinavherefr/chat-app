'use client'

import { Message } from '@/lib/types'
import { X, Pin } from 'lucide-react'
import { format } from 'date-fns'

interface Props {
  messages: Message[]
  onClose: () => void
  currentUserId: string
}

export default function PinnedMessages({ messages, onClose, currentUserId }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-md mx-4 rounded-2xl overflow-hidden animate-scale-in" style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        maxHeight: '70vh',
        display: 'flex',
        flexDirection: 'column',
      }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2">
            <Pin size={16} style={{ color: 'var(--accent)' }} />
            <h2 className="font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
              Pinned Messages ({messages.length})
            </h2>
          </div>
          <button onClick={onClose} style={{ color: 'var(--muted)' }}><X size={20} /></button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-center py-8 text-sm" style={{ color: 'var(--muted)' }}>No pinned messages</p>
          ) : (
            messages.map(msg => (
              <div
                key={msg.id}
                className="px-4 py-3 rounded-xl cursor-pointer transition-colors"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderLeft: '3px solid var(--accent)' }}
                onClick={() => {
                  onClose()
                  setTimeout(() => {
                    const el = document.getElementById(`msg-${msg.id}`)
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }, 150)
                }}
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
                  {msg.message_type === 'text'
                    ? msg.content
                    : msg.message_type === 'image'
                    ? '📷 Image'
                    : msg.message_type === 'audio'
                    ? '🎤 Voice note'
                    : `📎 ${msg.file_name || 'File'}`}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
