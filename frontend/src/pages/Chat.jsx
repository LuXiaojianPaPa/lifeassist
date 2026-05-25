import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { useAuth } from '../App'
import Sidebar from '../components/Sidebar'

export default function Chat() {
  const { user, logout, apiBase } = useAuth()
  const { id: convId } = useParams()
  const navigate = useNavigate()

  const [conversations, setConversations] = useState([])
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamContent, setStreamContent] = useState('')
  const [conversationId, setConversationId] = useState(convId ? parseInt(convId) : null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  // Load conversation list
  useEffect(() => {
    fetchConversations()
  }, [])

  // Load messages when conversation changes
  useEffect(() => {
    if (conversationId) {
      fetchMessages(conversationId)
    } else {
      setMessages([])
    }
  }, [conversationId])

  useEffect(() => {
    scrollToBottom()
  }, [messages, streamContent])

  const fetchConversations = async () => {
    const token = localStorage.getItem('access_token')
    try {
      const res = await fetch(`${apiBase}/chat/history`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        setConversations(await res.json())
      }
    } catch {}
  }

  const fetchMessages = async (id) => {
    const token = localStorage.getItem('access_token')
    try {
      const res = await fetch(`${apiBase}/chat/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setMessages(data.messages || [])
      }
    } catch {}
  }

  const handleSend = async () => {
    const content = input.trim()
    if (!content || streaming) return

    setInput('')
    setStreaming(true)
    setStreamContent('')

    // Add user message immediately
    const userMsg = { id: Date.now(), role: 'user', content }
    setMessages((prev) => [...prev, userMsg])

    const token = localStorage.getItem('access_token')
    try {
      const res = await fetch(`${apiBase}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversation_id: conversationId,
          message: content,
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), role: 'assistant', content: `错误: ${err.detail || '请求失败'}` },
        ])
        setStreaming(false)
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let newConvId = conversationId

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.type === 'content') {
                setStreamContent((prev) => prev + data.content)
              } else if (data.type === 'done') {
                newConvId = data.conversation_id
                setStreamContent((prev) => {
                  setMessages((msgs) => [
                    ...msgs,
                    { id: data.message_id, role: 'assistant', content: prev },
                  ])
                  return ''
                })
              }
            } catch {}
          }
        }
      }

      if (newConvId !== conversationId) {
        setConversationId(newConvId)
        navigate(`/chat/${newConvId}`, { replace: true })
        fetchConversations()
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: Date.now(), role: 'assistant', content: '网络错误，请稍后再试。' },
      ])
    }
    setStreaming(false)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleNewChat = () => {
    setConversationId(null)
    setMessages([])
    navigate('/chat')
  }

  const handleDeleteConversation = async (id) => {
    const token = localStorage.getItem('access_token')
    try {
      await fetch(`${apiBase}/chat/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      fetchConversations()
      if (conversationId === id) {
        handleNewChat()
      }
    } catch {}
  }

  const handleFeedback = async (messageId, feedback) => {
    const token = localStorage.getItem('access_token')
    try {
      await fetch(`${apiBase}/chat/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message_id: messageId, feedback }),
      })
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, feedback } : m))
      )
    } catch {}
  }

  return (
    <div className="h-screen flex bg-white">
      {/* Sidebar */}
      <Sidebar
        open={sidebarOpen}
        conversations={conversations}
        currentId={conversationId}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onNewChat={handleNewChat}
        onSelect={(id) => {
          setConversationId(id)
          navigate(`/chat/${id}`)
        }}
        onDelete={handleDeleteConversation}
        user={user}
        onLogout={logout}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-14 border-b flex items-center px-4 bg-white shrink-0">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="mr-3 p-1 hover:bg-gray-100 rounded"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          <h2 className="text-lg font-medium text-gray-800 truncate">
            {conversations.find((c) => c.id === conversationId)?.title || '新对话'}
          </h2>
          <div className="ml-auto">
            <Link to="/profile" className="text-sm text-ink-600 hover:text-ink-800">
              我的画像
            </Link>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-6">
          {messages.length === 0 && !streaming && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-400 max-w-md">
                <p className="text-5xl mb-4">📜</p>
                <p className="text-lg font-medium mb-2">鉴往知来，以史为镜</p>
                <p className="text-sm">
                  描述你在职场或生活中遇到的人际困惑，我将从《资治通鉴》《二十四史》等经典中为你找寻智慧。
                </p>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <ChatBubble
              key={msg.id}
              message={msg}
              onFeedback={(f) => handleFeedback(msg.id, f)}
            />
          ))}

          {streaming && streamContent && (
            <div className="max-w-3xl mx-auto mb-4">
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-ink-100 flex items-center justify-center text-sm shrink-0">
                  📜
                </div>
                <div className="flex-1 prose-custom bg-ink-50 rounded-lg px-4 py-3">
                  <ReactMarkdown>{streamContent}</ReactMarkdown>
                  <span className="streaming-cursor" />
                </div>
              </div>
            </div>
          )}

          {streaming && !streamContent && (
            <div className="max-w-3xl mx-auto mb-4">
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-ink-100 flex items-center justify-center text-sm shrink-0">
                  📜
                </div>
                <div className="bg-ink-50 rounded-lg px-4 py-3">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-ink-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-ink-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-ink-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="border-t bg-white px-4 py-3">
          <div className="max-w-3xl mx-auto">
            <div className="flex gap-2 items-end">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="描述你遇到的问题..."
                rows={2}
                className="flex-1 resize-none border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-ink-400 focus:border-ink-400 outline-none text-sm"
                disabled={streaming}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || streaming}
                className="px-5 py-2 bg-ink-700 hover:bg-ink-800 text-white rounded-lg font-medium transition disabled:opacity-50 shrink-0"
              >
                {streaming ? '思考中' : '发送'}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-1">按 Enter 发送，Shift+Enter 换行</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function ChatBubble({ message, onFeedback }) {
  const isUser = message.role === 'user'
  return (
    <div className={`max-w-3xl mx-auto mb-4 ${isUser ? '' : ''}`}>
      <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${
          isUser ? 'bg-blue-100' : 'bg-ink-100'
        }`}>
          {isUser ? '👤' : '📜'}
        </div>
        <div className={`flex-1 rounded-lg px-4 py-3 ${
          isUser
            ? 'bg-blue-50 text-gray-800'
            : 'bg-ink-50 prose-custom'
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm">{message.content}</p>
          ) : (
            <>
              <ReactMarkdown>{message.content}</ReactMarkdown>
              {/* Feedback buttons */}
              <div className="mt-3 pt-2 border-t border-ink-200 flex gap-2">
                <span className="text-xs text-gray-400 self-center mr-1">有帮助吗？</span>
                {[
                  ['helpful', '👍 有用'],
                  ['neutral', '😐 一般'],
                  ['not_helpful', '👎 没用'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => onFeedback(value)}
                    className={`text-xs px-2 py-1 rounded transition ${
                      message.feedback === value
                        ? 'bg-ink-200 text-ink-800'
                        : 'hover:bg-ink-100 text-gray-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
