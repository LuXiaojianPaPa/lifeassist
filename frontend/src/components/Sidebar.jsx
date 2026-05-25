import { Link } from 'react-router-dom'

export default function Sidebar({ open, conversations, currentId, onToggle, onNewChat, onSelect, onDelete, user, onLogout }) {
  if (!open) return null

  return (
    <div className="w-64 border-r bg-gray-50 flex flex-col shrink-0">
      {/* Header */}
      <div className="h-14 border-b flex items-center px-3 gap-2">
        <button onClick={onToggle} className="p-1 hover:bg-gray-200 rounded">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <span className="font-semibold text-ink-800 text-lg">鉴往</span>
      </div>

      {/* New Chat Button */}
      <div className="p-3">
        <button
          onClick={onNewChat}
          className="w-full py-2 bg-ink-700 hover:bg-ink-800 text-white rounded-lg text-sm font-medium transition"
        >
          + 新对话
        </button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-2">
        {conversations.length === 0 ? (
          <p className="text-center text-gray-400 text-sm mt-8">暂无对话记录</p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center rounded-lg mb-1 cursor-pointer transition ${
                currentId === conv.id ? 'bg-ink-100' : 'hover:bg-gray-100'
              }`}
              onClick={() => onSelect(conv.id)}
            >
              <span className="flex-1 px-3 py-2 text-sm truncate">{conv.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  if (confirm('确定删除此对话？')) {
                    onDelete(conv.id)
                  }
                }}
                className="p-1 mr-1 opacity-0 group-hover:opacity-100 hover:bg-red-100 rounded transition"
              >
                <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))
        )}
      </div>

      {/* User Area */}
      <div className="border-t p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-ink-200 flex items-center justify-center text-sm">
              {user?.username?.[0]?.toUpperCase() || 'U'}
            </div>
            <span className="text-sm font-medium text-gray-700 truncate">{user?.username}</span>
          </div>
          <button
            onClick={onLogout}
            className="text-xs text-gray-400 hover:text-red-500 transition"
          >
            退出
          </button>
        </div>
      </div>
    </div>
  )
}
