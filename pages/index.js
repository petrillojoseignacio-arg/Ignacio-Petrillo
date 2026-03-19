import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { supabase, signIn } from '../lib/supabase'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) router.push('/dashboard')
    })
  }, [])

  const handleLogin = async () => {
    if (!email || !password) { setError('Completá email y contraseña.'); return }
    setLoading(true); setError('')
    try {
      await signIn(email, password)
      router.push('/dashboard')
    } catch {
      setError('Email o contraseña incorrectos.')
      setLoading(false)
    }
  }

  const s = {
    page: { minHeight: '100vh', background: '#08080f', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
    box: { width: '100%', maxWidth: 420 },
    header: { textAlign: 'center', marginBottom: 32 },
    logo: { width: 48, height: 48, background: '#7c6dfa', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, margin: '0 auto 12px' },
    title: { color: '#e8e8f0', fontSize: 26, fontWeight: 800, letterSpacing: -.5 },
    sub: { color: '#6e6e90', fontSize: 14, marginTop: 4 },
    card: { background: '#13131e', border: '1px solid #1e1e2e', borderRadius: 20, padding: 28 },
    label: { display: 'block', fontSize: 11, fontWeight: 700, color: '#6e6e90', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
    input: { width: '100%', background: '#0d0d1a', border: '1px solid #1e1e2e', borderRadius: 10, padding: '12px 14px', color: '#e8e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
    error: { background: '#2a0f1a', border: '1px solid #ff446633', borderRadius: 10, padding: '10px 14px', color: '#ff4466', fontSize: 13, marginBottom: 16 },
    btn: { width: '100%', background: '#7c6dfa', border: 'none', borderRadius: 12, padding: 14, fontSize: 15, fontWeight: 700, color: '#fff', cursor: 'pointer' },
  }

  return (
    <div style={s.page}>
      <div style={s.box}>
        <div style={s.header}>
          <div style={s.logo}>🏗</div>
          <h1 style={s.title}>ObraControl</h1>
          <p style={s.sub}>Sistema de gestión para constructoras</p>
        </div>
        <div style={s.card}>
          <div style={{ marginBottom: 16 }}>
            <label style={s.label}>Email</label>
            <input style={s.input} type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleLogin()} placeholder="usuario@constructora.com" />
          </div>
          <div style={{ marginBottom: 22 }}>
            <label style={s.label}>Contraseña</label>
            <input style={s.input} type="password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleLogin()} placeholder="••••••••" />
          </div>
          {error && <div style={s.error}>{error}</div>}
          <button style={s.btn} onClick={handleLogin} disabled={loading}>
            {loading ? 'Ingresando...' : 'Ingresar al sistema'}
          </button>
        </div>
      </div>
    </div>
  )
}
