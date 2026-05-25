import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../App'

export default function Profile() {
  const { user, apiBase } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchProfile()
  }, [])

  const fetchProfile = async () => {
    const token = localStorage.getItem('access_token')
    try {
      const res = await fetch(`${apiBase}/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setProfile(data.profile)
      }
    } catch {}
    setLoading(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-ink-600">加载中...</div>
      </div>
    )
  }

  const p = profile || {}

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/chat" className="text-ink-600 hover:text-ink-800">
              &larr; 返回对话
            </Link>
            <h1 className="text-xl font-bold text-ink-800">我的画像</h1>
          </div>
          <div className="text-sm text-gray-500">
            {user?.username} | 对话 {p.conversation_count || 0} 次
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Personality */}
        <section className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-semibold text-ink-800 mb-4">性格特征</h2>
          {p.personality && Object.keys(p.personality).length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ProfileCard title="个性特质" items={p.personality.traits} color="blue" />
              <ProfileCard title="沟通风格" items={[p.personality.communication_style]} color="green" />
              <ProfileCard title="核心优势" items={p.personality.strengths} color="emerald" />
              <ProfileCard title="成长方向" items={p.personality.growth_areas} color="amber" />
            </div>
          ) : (
            <EmptyState message="开始与鉴往对话，系统将逐渐了解你的性格特征" />
          )}
        </section>

        {/* Relationships */}
        <section className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-semibold text-ink-800 mb-4">关系图谱</h2>
          {p.relationships && Object.keys(p.relationships).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(p.relationships).map(([role, info]) => (
                <div key={role} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-ink-100 flex items-center justify-center text-lg shrink-0">
                    {role === '同事' ? '💼' : role === '家人' ? '🏠' : role === '朋友' ? '🤝' : '👤'}
                  </div>
                  <div>
                    <span className="font-medium text-gray-800">{role}</span>
                    <p className="text-sm text-gray-600 mt-1">{info.pattern}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState message="随着你分享更多人际互动，这里会建立起你的关系图谱" />
          )}
        </section>

        {/* Common Scenarios */}
        <section className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-ink-800 mb-4">常见场景</h2>
          {p.common_scenarios && p.common_scenarios.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {p.common_scenarios.map((s, i) => (
                <span
                  key={i}
                  className={`px-3 py-1 rounded-full text-sm ${
                    s.frequency === '高'
                      ? 'bg-ink-100 text-ink-800'
                      : s.frequency === '中'
                      ? 'bg-gray-100 text-gray-700'
                      : 'bg-gray-50 text-gray-500'
                  }`}
                >
                  {s.type} ({s.frequency}频)
                </span>
              ))}
            </div>
          ) : (
            <EmptyState message="你经常遇到的场景会在这里显现" />
          )}
        </section>
      </main>
    </div>
  )
}

function ProfileCard({ title, items, color }) {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-green-50 text-green-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  }

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 mb-2">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {(items || []).filter(Boolean).map((item, i) => (
          <span key={i} className={`px-3 py-1 rounded-full text-sm ${colorMap[color]}`}>
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

function EmptyState({ message }) {
  return (
    <div className="text-center py-8 text-gray-400">
      <p className="text-3xl mb-3">🌱</p>
      <p className="text-sm">{message}</p>
    </div>
  )
}
