import { useEffect, useState } from 'react'
import './index.css'

const API_URL = 'http://localhost:5000'

const SAMPLE_EVENTS = [
  { id: 1, title: 'DevOps & Docker Lab Demo', date: 'Dec 24, 2026', tag: 'Workshop' },
  { id: 2, title: 'Campus Hackathon Kickoff', date: 'Jan 10, 2027', tag: 'Event' },
  { id: 3, title: 'Final Project Submission Window', date: 'Jan 18, 2027', tag: 'Notice' },
]

export default function App() {
  const [tab, setTab] = useState('dashboard')
  const [apiStatus, setApiStatus] = useState({ state: 'checking', text: 'Checking API...' })
  const [authMode, setAuthMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  const checkHealth = async () => {
    setApiStatus({ state: 'checking', text: 'Checking API...' })
    try {
      const res = await fetch(`${API_URL}/health`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setApiStatus({ state: 'ok', text: `Online (${data.service || 'campushub-api'})` })
    } catch {
      setApiStatus({ state: 'error', text: 'Offline / unreachable on port 5000' })
    }
  }

  useEffect(() => {
    checkHealth()
  }, [])

  const handleAuthSubmit = (e) => {
    e.preventDefault()
    if (!email || !password) {
      setMessage('Enter both email and password.')
      return
    }
    setMessage(`${authMode === 'login' ? 'Login' : 'Registration'} form submitted for ${email}. Connect this to your API auth route when ready.`)
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>CampusHub</h1>
          <p className="subtitle">Student Portal & Service Dashboard</p>
        </div>
        <span className={`badge ${apiStatus.state}`}>
          ● {apiStatus.text}
        </span>
      </header>

      <nav className="tabs">
        <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>
          Dashboard
        </button>
        <button className={tab === 'events' ? 'active' : ''} onClick={() => setTab('events')}>
          Events & Notices
        </button>
        <button className={tab === 'auth' ? 'active' : ''} onClick={() => setTab('auth')}>
          Login / Register
        </button>
      </nav>

      <main className="content">
        {tab === 'dashboard' && (
          <section className="grid">
            <div className="card">
              <h3>API Service</h3>
              <p>{apiStatus.text}</p>
              <button className="btn" onClick={checkHealth}>Refresh Status</button>
            </div>
            <div className="card">
              <h3>Quick Links</h3>
              <ul className="links">
                <li><a href="http://localhost:5000/health" target="_blank" rel="noreferrer">API Health (:5000/health)</a></li>
                <li><a href="http://localhost:9090/targets" target="_blank" rel="noreferrer">Prometheus Targets (:9090)</a></li>
                <li><a href="http://localhost:3001" target="_blank" rel="noreferrer">Grafana Dashboards (:3001)</a></li>
              </ul>
            </div>
            <div className="card">
              <h3>Stack Status</h3>
              <p>Web (8088), API (5000), MongoDB (27018), Prometheus (9090), and Grafana (3001) are configured in Docker Compose.</p>
            </div>
          </section>
        )}

        {tab === 'events' && (
          <section className="card">
            <h3>Upcoming Events & Announcements</h3>
            <div className="event-list">
              {SAMPLE_EVENTS.map((ev) => (
                <div key={ev.id} className="event-item">
                  <div>
                    <strong>{ev.title}</strong>
                    <div className="muted">{ev.date}</div>
                  </div>
                  <span className="tag">{ev.tag}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'auth' && (
          <section className="card auth-card">
            <div className="auth-switch">
              <button
                type="button"
                className={authMode === 'login' ? 'active' : ''}
                onClick={() => { setAuthMode('login'); setMessage('') }}
              >
                Login
              </button>
              <button
                type="button"
                className={authMode === 'register' ? 'active' : ''}
                onClick={() => { setAuthMode('register'); setMessage('') }}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="form">
              <label>
                Email
                <input
                  type="email"
                  placeholder="student@vvce.ac.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button type="submit" className="btn">
                {authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
            {message && <p className="note">{message}</p>}
          </section>
        )}
      </main>
    </div>
  )
}
