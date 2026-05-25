import { useState } from 'react'
import { useAuth } from '../App'

export default function Login() {
  const { login, apiBase } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login'
      const body = isRegister
        ? { username, email, password, display_name: username }
        : { username, password }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.detail || '操作失败')
        setLoading(false)
        return
      }

      login(
        { id: data.user_id, username: data.username },
        data.access_token
      )
    } catch {
      setError('网络错误，请稍后再试')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-ink-50 to-ink-100">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-ink-800 mb-2">鉴往</h1>
          <p className="text-ink-600">以史为鉴，可以知兴替；以人为鉴，可以明得失</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="flex mb-6 border-b">
            <button
              className={`flex-1 pb-3 text-lg font-medium transition-colors ${
                !isRegister ? 'text-ink-700 border-b-2 border-ink-600' : 'text-gray-400'
              }`}
              onClick={() => setIsRegister(false)}
            >
              登录
            </button>
            <button
              className={`flex-1 pb-3 text-lg font-medium transition-colors ${
                isRegister ? 'text-ink-700 border-b-2 border-ink-600' : 'text-gray-400'
              }`}
              onClick={() => setIsRegister(true)}
            >
              注册
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-ink-400 focus:border-ink-400 outline-none transition"
                required
                autoComplete="username"
              />
            </div>

            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-ink-400 focus:border-ink-400 outline-none transition"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-ink-400 focus:border-ink-400 outline-none transition"
                required
                minLength={6}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-ink-700 hover:bg-ink-800 text-white rounded-lg font-medium transition disabled:opacity-50"
            >
              {loading ? '处理中...' : isRegister ? '创建账号' : '登录'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
