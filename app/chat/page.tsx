export default function ChatIndexPage() {
  return (
    <div className="flex-1 flex items-center justify-center flex-col gap-4"
      style={{ background: 'var(--bg)' }}>
      <div className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
        💬
      </div>
      <div className="text-center">
        <h2 className="text-xl font-bold mb-1" style={{
          fontFamily: 'var(--font-display)',
          color: 'var(--text)',
        }}>
          Select a chat
        </h2>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Pick a room from the sidebar or create a new one
        </p>
      </div>
    </div>
  )
}
