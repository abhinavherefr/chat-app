'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  Send, Paperclip, Mic, MicOff, Image as ImageIcon,
  SmilePlus, X, Square
} from 'lucide-react'
import TextareaAutosize from 'react-textarea-autosize'
import EmojiPicker from 'emoji-picker-react'
import toast from 'react-hot-toast'
import { v4 as uuidv4 } from 'uuid'

interface Props {
  roomId: string
  userId: string
  replyToId: string | null
  onReplyClear: () => void
  onSent: () => void
}

export default async function MessageInput({ roomId, userId, replyToId, onReplyClear, onSent }: Props) {
  const [content, setContent] = useState('')
  const [sending, setSending] = useState(false)
  const [showEmoji, setShowEmoji] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [uploading, setUploading] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const typingTimeoutRef = useRef<NodeJS.Timeout>()
  const recordingTimerRef = useRef<NodeJS.Timeout>()

  const supabase = await createClient()

  // Typing indicator
  const handleTyping = useCallback(async () => {
    await supabase.from('typing_indicators').upsert(
      { room_id: roomId, user_id: userId, updated_at: new Date().toISOString() },
      { onConflict: 'room_id,user_id' }
    )
    clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(async () => {
      await supabase.from('typing_indicators').delete()
        .eq('room_id', roomId).eq('user_id', userId)
    }, 3000)
  }, [supabase, roomId, userId])

  useEffect(() => {
    return () => {
      clearTimeout(typingTimeoutRef.current)
      clearTimeout(recordingTimerRef.current)
    }
  }, [])

  const sendMessage = async (
    msgContent?: string,
    type: 'text' | 'image' | 'file' | 'audio' = 'text',
    fileUrl?: string,
    fileName?: string,
    fileSize?: number
  ) => {
    const text = msgContent ?? content.trim()
    if (!text && type === 'text') return
    setSending(true)

    // Clear typing indicator
    await supabase.from('typing_indicators').delete()
      .eq('room_id', roomId).eq('user_id', userId)

    const { error } = await supabase.from('messages').insert({
      room_id: roomId,
      user_id: userId,
      content: type === 'text' ? text : (msgContent || null),
      message_type: type,
      file_url: fileUrl || null,
      file_name: fileName || null,
      file_size: fileSize || null,
      reply_to_id: replyToId,
    })

    if (error) {
      toast.error('Failed to send message')
    } else {
      setContent('')
      onReplyClear()
      onSent()
    }
    setSending(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const uploadFile = async (file: File, type: 'image' | 'file') => {
    setUploading(true)
    const ext = file.name.split('.').pop()
    const path = `${userId}/${uuidv4()}.${ext}`

    const { data, error } = await supabase.storage
      .from('chat-files')
      .upload(path, file, { contentType: file.type })

    if (error) {
      toast.error('Upload failed')
      setUploading(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage
      .from('chat-files')
      .getPublicUrl(path)

    await sendMessage(undefined, type, publicUrl, file.name, file.size)
    setUploading(false)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'file') => {
    const file = e.target.files?.[0]
    if (!file) return
    await uploadFile(file, type)
    e.target.value = ''
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data)
      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        stream.getTracks().forEach(t => t.stop())
        await uploadAudio(blob)
      }

      recorder.start()
      setRecording(true)
      setRecordingSeconds(0)

      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds(s => {
          if (s >= 120) { stopRecording(); return s }
          return s + 1
        })
      }, 1000)
    } catch {
      toast.error('Microphone access denied')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    setRecording(false)
    clearInterval(recordingTimerRef.current)
    setRecordingSeconds(0)
  }

  const uploadAudio = async (blob: Blob) => {
    setUploading(true)
    const path = `${userId}/audio-${uuidv4()}.webm`
    const { data, error } = await supabase.storage
      .from('chat-files')
      .upload(path, blob, { contentType: 'audio/webm' })

    if (error) {
      toast.error('Failed to send voice note')
      setUploading(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage
      .from('chat-files')
      .getPublicUrl(path)

    await sendMessage('🎤 Voice note', 'audio', publicUrl, 'voice-note.webm', blob.size)
    setUploading(false)
  }

  const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className="px-4 py-3" style={{
      background: 'var(--surface)',
      borderTop: '1px solid var(--border)',
    }}>
      {/* Recording UI */}
      {recording && (
        <div className="flex items-center gap-3 mb-3 px-4 py-2.5 rounded-xl"
          style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.2)' }}>
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
          <span className="text-sm font-medium text-red-500" style={{ fontFamily: 'var(--font-mono)' }}>
            Recording {formatSeconds(recordingSeconds)}
          </span>
          <div className="flex items-center gap-0.5 flex-1">
            {Array.from({ length: 16 }).map((_, i) => (
              <div key={i} className="audio-bar bg-red-400 opacity-70"
                style={{ animationDelay: `${i * 0.08}s` }} />
            ))}
          </div>
          <button onClick={stopRecording}
            className="px-3 py-1 rounded-lg text-sm font-medium text-red-500"
            style={{ background: 'rgba(220,38,38,0.1)' }}>
            <Square size={14} className="inline mr-1" />Send
          </button>
          <button onClick={() => {
            mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop())
            mediaRecorderRef.current = null
            setRecording(false)
            clearInterval(recordingTimerRef.current)
          }} style={{ color: 'var(--muted)' }}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* File inputs */}
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => handleFileChange(e, 'image')} />
        <input ref={fileInputRef} type="file" className="hidden"
          onChange={(e) => handleFileChange(e, 'file')} />

        {/* Image button */}
        <button
          onClick={() => imageInputRef.current?.click()}
          disabled={uploading || recording}
          className="p-2.5 rounded-xl transition-colors shrink-0"
          style={{ color: 'var(--muted)', background: 'var(--bg)' }}
          title="Send image"
        >
          <ImageIcon size={18} />
        </button>

        {/* File button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || recording}
          className="p-2.5 rounded-xl transition-colors shrink-0"
          style={{ color: 'var(--muted)', background: 'var(--bg)' }}
          title="Attach file"
        >
          <Paperclip size={18} />
        </button>

        {/* Input area */}
        <div className="flex-1 relative flex items-end gap-2 rounded-2xl px-4 py-2"
          style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
          <TextareaAutosize
            value={content}
            onChange={(e) => {
              setContent(e.target.value)
              handleTyping()
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            disabled={sending || uploading || recording}
            minRows={1}
            maxRows={6}
            className="flex-1 bg-transparent outline-none resize-none text-sm py-0.5"
            style={{ color: 'var(--text)', fontFamily: 'var(--font-body)' }}
          />

          {/* Emoji button */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowEmoji(!showEmoji)}
              className="p-1 rounded-lg transition-colors"
              style={{ color: 'var(--muted)' }}
            >
              <SmilePlus size={18} />
            </button>
            {showEmoji && (
              <div className="absolute bottom-10 right-0 z-50">
                <EmojiPicker
                  onEmojiClick={(e) => {
                    setContent(c => c + e.emoji)
                    setShowEmoji(false)
                  }}
                  height={350}
                  width={300}
                />
              </div>
            )}
          </div>
        </div>

        {/* Mic / Send button */}
        {content.trim() ? (
          <button
            onClick={() => sendMessage()}
            disabled={sending || uploading}
            className="p-2.5 rounded-xl shrink-0 transition-all hover:scale-105 disabled:opacity-50"
            style={{
              background: 'var(--accent)',
              color: '#fff',
              boxShadow: '0 2px 8px rgba(196,98,45,0.3)',
            }}
          >
            <Send size={18} />
          </button>
        ) : (
          <button
            onClick={recording ? stopRecording : startRecording}
            disabled={uploading}
            className="p-2.5 rounded-xl shrink-0 transition-all hover:scale-105"
            style={{
              background: recording ? 'rgba(220,38,38,0.1)' : 'var(--bg)',
              color: recording ? '#ef4444' : 'var(--muted)',
              border: `1px solid ${recording ? 'rgba(220,38,38,0.3)' : 'var(--border)'}`,
            }}
            title={recording ? 'Stop recording' : 'Record voice note'}
          >
            {recording ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
      </div>

      {uploading && (
        <p className="text-xs mt-2 text-center" style={{ color: 'var(--muted)' }}>
          Uploading...
        </p>
      )}
    </div>
  )
}
