'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'

export default function AuthPage() {
const [mode, setMode] = useState<'login' | 'signup'>('login')
const [loading, setLoading] = useState(false)
const [email, setEmail] = useState('')
const [password, setPassword] = useState('')
const [username, setUsername] = useState('')
const [displayName, setDisplayName] = useState('')
const router = useRouter()
const supabase = createClient()

async function handleAuth(e: React.FormEvent) {
e.preventDefault()
setLoading(true)
try {
  if (mode === 'login') {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    console.log('LOGIN RESULT:', { data, error })

    if (error) {
      toast.error(error.message)
    } else {
      // Force full reload so middleware gets session
      window.location.href = '/chat'
    }
  } else {
    if (username.length < 3) {
      toast.error('Username must be at least 3 characters')
      setLoading(false)
      return
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username.toLowerCase(),
          display_name: displayName || username,
        },
      },
    })

    console.log('SIGNUP RESULT:', { data, error })

    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Account created! Check your email to verify.')
      setMode('login')
    }
  }
} catch (err) {
  console.error('AUTH ERROR:', err)
  toast.error('Something went wrong')
}

setLoading(false)


}

return (
<div className="min-h-screen flex items-center justify-center relative overflow-hidden"
style={{ background: 'var(--bg)' }}>
  <div className="relative w-full max-w-md mx-4">
    <div className="text-center mb-10">
      <h1 className="text-3xl font-bold">Squad Chat</h1>
    </div>

    <div className="rounded-2xl p-8 border">
      <div className="flex mb-6">
        {(['login', 'signup'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className="flex-1 py-2"
          >
            {m === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        ))}
      </div>

      <form onSubmit={handleAuth} className="space-y-4">
        {mode === 'signup' && (
          <>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              required
            />
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display Name"
            />
          </>
        )}

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? '...' : mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>
    </div>
  </div>
</div>
}
