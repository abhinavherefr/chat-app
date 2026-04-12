'use client'

import { useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Message, Profile } from '@/lib/types'
import { format } from 'date-fns'
import {
  Reply, Trash2, Edit2, Pin, PinOff, SmilePlus,
  Check, CheckCheck, Download, FileText, Play, Pause
} from 'lucide-react'
import Image from 'next/image'
import EmojiPicker from 'emoji-picker-react'
import toast from 'react-hot-toast'

interface Props {
  message: Message
  isOwn: boolean
  showAvatar: boolean
  currentUserId: string
  onReply: () => void
  members: Profile[]
}

const QUICK_EMOJIS = ['❤️', '😂', '😮', '👍', '🔥', '😢']

export default async function MessageBubble({ message, isOwn, showAvatar, currentUserId, onReply, members }: Props) {
  const [showActions, setShowActions] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(message.content || '')
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const supabase = await createClient()

  const handleReaction = async (emoji: string) => {
    setShowEmojiPicker(false)
    const existing = message.reactions?.find(
      r => r.user_id === currentUserId && r.emoji === emoji
    )
    if (existing) {
      await supabase.from('reactions').delete().eq('id', existing.id)
    } else {
      await supabase.from('reactions').insert({
        message_id: message.id,
        user_id: currentUserId,
        emoji,
      })
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this message?')) return
    const { error } = await supabase.from('messages').delete().eq('id', message.id)
    if (error) toast.error('Failed to delete')
  }

  const handleEdit = async () => {
    if (!editContent.trim()) return
    const { error } = await supabase
      .from('messages')
      .update({ content: editContent, is_edited: true, updated_at: new Date().toISOString() })
      .eq('id', message.id)
    if (error) toast.error('Failed to edit')
    else setEditing(false)
  }

  const handlePin = async () => {
    await supabase
      .from('messages')
      .update({ is_pinned: !message.is_pinned })
      .eq('id', message.id)
    toast.success(message.is_pinned ? 'Unpinned' : 'Pinned message')
  }

  const toggleAudio = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
    setIsPlaying(!isPlaying)
  }

  // Group reactions by emoji
  const reactionGroups = (message.reactions || []).reduce<Record<string, { count: number; mine: boolean; users: string[] }>>(
    (acc, r) => {
      if (!acc[r.emoji]) acc[r.emoji] = { count: 0, mine: false, users: [] }
      acc[r.emoji].count++
      if (r.user_id === currentUserId) acc[r.emoji].mine = true
      acc[r.emoji].users.push(r.profile?.display_name || 'Someone')
      return acc
    }, {}
  )

  const isSystem = message.message_type === 'system'
  if (isSystem) {
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs px-3 py-1 rounded-full" style={{
          background: 'var(--surface)',
          color: 'var(--muted)',
          border: '1px solid var(--border)',
        }}>
          {message.content}
        </span>
      </div>
    )
  }

  return (
    <div
      id={`msg-${message.id}`}
      className={`flex gap-2 mb-1 group relative ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}
      style={{ paddingTop: showAvatar ? '8px' : '1px' }}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { setShowActions(false); setShowEmojiPicker(false) }}
    >
      {/* Avatar */}
      <div className={`w-8 shrink-0 ${isOwn ? 'items-end' : ''}`}
        style={{ alignSelf: 'flex-end', paddingBottom: '2px' }}>
        {showAvatar && !isOwn ? (
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: 'var(--accent)', color: '#fff' }}>
            {message.profile?.avatar_url ? (
              <Image src={message.profile.avatar_url} alt="" width={32} height={32} className="rounded-full" />
            ) : (
              message.profile?.display_name?.[0]?.toUpperCase() || '?'
            )}
          </div>
        ) : null}
      </div>

      <div className={`flex flex-col max-w-[70%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {/* Sender name */}
        {showAvatar && !isOwn && (
          <span className="text-xs font-semibold mb-1 ml-1"
            style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
            {message.profile?.display_name}
          </span>
        )}

        {/* Reply preview */}
        {message.reply_to && (
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl mb-1 max-w-full cursor-pointer opacity-70 hover:opacity-100 transition-opacity`}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderLeft: '3px solid var(--accent)',
            }}
            onClick={() => {
              const el = document.getElementById(`msg-${message.reply_to?.id}`)
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {(message.reply_to as any).profile?.display_name}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                {message.reply_to.content || `[${message.reply_to.message_type}]`}
              </p>
            </div>
          </div>
        )}

        {/* Message bubble */}
        <div
          className={`relative rounded-2xl px-4 py-2.5 message-enter ${
            isOwn ? 'rounded-tr-sm' : 'rounded-tl-sm'
          }`}
          style={{
            background: isOwn ? 'var(--bubble-own)' : 'var(--bubble)',
            color: isOwn ? 'var(--bubble-own-text)' : 'var(--text)',
            border: isOwn ? 'none' : '1px solid var(--border)',
            boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
          }}
        >
          {editing ? (
            <div className="flex gap-2 items-end">
              <textarea
                value={editContent}
                onChange={e => setEditContent(e.target.value)}
                className="bg-transparent outline-none resize-none text-sm min-w-[180px]"
                style={{ color: isOwn ? '#fff' : 'var(--text)' }}
                rows={2}
                autoFocus
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEdit() }
                  if (e.key === 'Escape') setEditing(false)
                }}
              />
              <div className="flex gap-1">
                <button onClick={handleEdit} className="text-xs px-2 py-1 rounded-lg"
                  style={{ background: 'rgba(255,255,255,0.2)' }}>Save</button>
                <button onClick={() => setEditing(false)} className="text-xs px-2 py-1 rounded-lg"
                  style={{ background: 'rgba(0,0,0,0.1)' }}>✕</button>
              </div>
            </div>
          ) : (
            <>
              {/* Image */}
              {message.message_type === 'image' && message.file_url && (
                <div className="mb-1">
                  <Image
                    src={message.file_url}
                    alt="image"
                    width={300}
                    height={200}
                    className="rounded-xl object-cover cursor-pointer"
                    onClick={() => window.open(message.file_url!, '_blank')}
                  />
                </div>
              )}

              {/* Audio */}
              {message.message_type === 'audio' && message.file_url && (
                <div className="flex items-center gap-3 min-w-[180px]">
                  <button
                    onClick={toggleAudio}
                    className="w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-105"
                    style={{ background: 'rgba(255,255,255,0.2)' }}
                  >
                    {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  <div className="flex items-center gap-0.5 flex-1">
                    {Array.from({ length: 20 }).map((_, i) => (
                      <div
                        key={i}
                        className={isPlaying ? 'audio-bar' : ''}
                        style={{
                          width: '3px',
                          height: isPlaying ? undefined : `${4 + Math.random() * 12}px`,
                          borderRadius: '2px',
                          background: 'currentColor',
                          opacity: isPlaying ? 1 : 0.6,
                          animationDelay: isPlaying ? `${i * 0.05}s` : undefined,
                        }}
                      />
                    ))}
                  </div>
                  <audio
                    ref={audioRef}
                    src={message.file_url}
                    onEnded={() => setIsPlaying(false)}
                  />
                </div>
              )}

              {/* File */}
              {message.message_type === 'file' && message.file_url && (
                <a
                  href={message.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={message.file_name}
                  className="flex items-center gap-3 min-w-[160px]"
                >
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ background: 'rgba(255,255,255,0.15)' }}>
                    <FileText size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{message.file_name || 'File'}</p>
                    <p className="text-xs opacity-60">
                      {message.file_size ? `${(message.file_size / 1024).toFixed(1)} KB` : 'Download'}
                    </p>
                  </div>
                  <Download size={14} className="opacity-60" />
                </a>
              )}

              {/* Text content */}
              {message.content && (
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words message-content">
                  {message.content}
                </p>
              )}
            </>
          )}

          {/* Time + edited + read receipt */}
          <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {message.is_edited && (
              <span className="text-xs opacity-50">edited</span>
            )}
            {message.is_pinned && (
              <Pin size={10} className="opacity-50" />
            )}
            <span className="text-xs opacity-50">
              {format(new Date(message.created_at), 'HH:mm')}
            </span>
            {isOwn && (
              <CheckCheck size={12} className="opacity-50" />
            )}
          </div>
        </div>

        {/* Reactions */}
        {Object.keys(reactionGroups).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {Object.entries(reactionGroups).map(([emoji, { count, mine, users }]) => (
              <button
                key={emoji}
                onClick={() => handleReaction(emoji)}
                title={users.join(', ')}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-transform hover:scale-110"
                style={{
                  background: mine ? 'var(--accent-soft)' : 'var(--surface)',
                  border: `1px solid ${mine ? 'var(--accent)' : 'var(--border)'}`,
                  color: mine ? 'var(--accent)' : 'var(--text)',
                }}
              >
                <span>{emoji}</span>
                <span className="font-medium">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Action buttons */}
      {showActions && !editing && (
        <div className={`absolute top-0 flex items-center gap-0.5 z-10 ${isOwn ? 'right-10' : 'left-10'}`}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            padding: '3px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
          }}>
          {/* Quick emojis */}
          {QUICK_EMOJIS.map(emoji => (
            <button
              key={emoji}
              onClick={() => handleReaction(emoji)}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-sm hover:scale-110 transition-transform"
              style={{ background: 'transparent' }}
            >
              {emoji}
            </button>
          ))}

          <div className="w-px h-5 mx-0.5" style={{ background: 'var(--border)' }} />

          {/* More emoji */}
          <div className="relative">
            <button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
              style={{ color: 'var(--muted)' }}
              title="More reactions"
            >
              <SmilePlus size={14} />
            </button>
            {showEmojiPicker && (
              <div className={`absolute top-8 z-50 ${isOwn ? 'right-0' : 'left-0'}`}>
                <EmojiPicker
                  onEmojiClick={e => handleReaction(e.emoji)}
                  height={350}
                  width={300}
                  searchDisabled={false}
                />
              </div>
            )}
          </div>

          <button
            onClick={onReply}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
            style={{ color: 'var(--muted)' }}
            title="Reply"
          >
            <Reply size={14} />
          </button>

          <button
            onClick={handlePin}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
            style={{ color: 'var(--muted)' }}
            title={message.is_pinned ? 'Unpin' : 'Pin'}
          >
            {message.is_pinned ? <PinOff size={14} /> : <Pin size={14} />}
          </button>

          {isOwn && (
            <>
              <button
                onClick={() => setEditing(true)}
                className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                style={{ color: 'var(--muted)' }}
                title="Edit"
              >
                <Edit2 size={14} />
              </button>
              <button
                onClick={handleDelete}
                className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:text-red-500"
                style={{ color: 'var(--muted)' }}
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
