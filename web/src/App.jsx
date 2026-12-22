import { useEffect, useState } from 'react'
import './index.css'

const API_URL = 'http://localhost:5000'

export default function App() {
  const [tab, setTab] = useState('dashboard')
  const [apiStatus, setApiStatus] = useState({ state: 'checking', text: 'Checking API...' })

  const [token, setToken] = useState(() => localStorage.getItem('campushub_token') || '')
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('campushub_user') || 'null')
    } catch {
      return null
    }
  })

  const [authMode, setAuthMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')

  const [events, setEvents] = useState([])
  const [registrations, setRegistrations] = useState([])
  const [eventMessage, setEventMessage] = useState('')
  const [newEvent, setNewEvent] = useState({ title: '', venue: '', date: '', capacity: 50 })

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

  const loadEventsAndRegs = async (authToken = token) => {
    if (!authToken) return
    setEventMessage('')
    const headers = { Authorization: `Bearer ${authToken}` }
    try {
      const [evRes, regRes] = await Promise.all([
        fetch(`${API_URL}/api/events`, { headers }),
        fetch(`${API_URL}/api/registrations`, { headers }),
      ])
      if (evRes.ok) setEvents(await evRes.json())
      if (regRes.ok) setRegistrations(await regRes.json())
    } catch {
      setEventMessage('Failed to load events from API.')
    }
  }

  useEffect(() => {
    checkHealth()
    if (token) loadEventsAndRegs(token)
  }, [token])

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setAuthMessage('')
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register'
    const payload = authMode === 'login' ? { email, password } : { name, email, password }

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthMessage(data.error || 'Authentication failed.')
        return
      }
      localStorage.setItem('campushub_token', data.token)
      localStorage.setItem('campushub_user', JSON.stringify(data.user))
      setToken(data.token)
      setUser(data.user)
      setPassword('')
      setAuthMessage(`Signed in as ${data.user.name} (${data.user.role}).`)
      setTab('events')
    } catch {
      setAuthMessage('Could not reach API.')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('campushub_token')
    localStorage.removeItem('campushub_user')
    setToken('')
    setUser(null)
    setEvents([])
    setRegistrations([])
    setAuthMessage('Logged out.')
  }

  const handleCreateEvent = async (e) => {
    e.preventDefault()
    setEventMessage('')
    const res = await fetch(`${API_URL}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newEvent),
    })
    const data = await res.json()
    if (!res.ok) {
      setEventMessage(data.error || 'Could not create event.')
      return
    }
    setNewEvent({ title: '', venue: '', date: '', capacity: 50 })
    setEventMessage('Event created.')
    loadEventsAndRegs()
  }

  const handleRegisterEvent = async (eventId) => {
    setEventMessage('')
    const res = await fetch(`${API_URL}/api/events/${eventId}/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    if (!res.ok) {
      setEventMessage(data.error || 'Registration failed.')
      return
    }
    setEventMessage('Registered for event.')
    loadEventsAndRegs()
  }

  const handleMarkAttendance = async (regId, attendance) => {
    setEventMessage('')
    try {
      const res = await fetch(`${API_URL}/api/registrations/${regId}/attendance`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ attendance }),
      })
      const data = await res.json()
      if (!res.ok) {
        setEventMessage(data.error || 'Could not update attendance.')
        return
      }
      setEventMessage(`Marked ${data.studentName} as ${data.attendance}.`)
      loadEventsAndRegs()
    } catch {
      setEventMessage('Failed to reach API.')
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>CampusHub</h1>
          <p className="subtitle">
            {user ? `Signed in: ${user.name} (${user.role})` : 'Student Portal & Service Dashboard'}
          </p>
        </div>
        <span className={`badge ${apiStatus.state}`}>● {apiStatus.text}</span>
      </header>

      <nav className="tabs">
        <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>
          Dashboard
        </button>
        <button className={tab === 'events' ? 'active' : ''} onClick={() => setTab('events')}>
          Events & Notices
        </button>
        <button className={tab === 'auth' ? 'active' : ''} onClick={() => setTab('auth')}>
          {user ? 'Account' : 'Login / Register'}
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
              <h3>Session</h3>
              <p>{user ? `${user.name} — ${user.role}` : 'Not logged in yet'}</p>
              {user && (
                <button className="btn" onClick={handleLogout}>Logout</button>
              )}
            </div>
          </section>
        )}

        {tab === 'events' && (
          <section className="card">
            <h3>Events & Announcements</h3>
            {!token ? (
              <p className="note">Log in or register first to load events from MongoDB.</p>
            ) : (
              <>
                {user?.role === 'admin' && (
                  <form onSubmit={handleCreateEvent} className="form" style={{ marginBottom: '1.25rem' }}>
                    <input
                      placeholder="Event title"
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    />
                    <input
                      placeholder="Venue"
                      value={newEvent.venue}
                      onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })}
                    />
                    <input
                      placeholder="Date (e.g. Jan 15, 2027)"
                      value={newEvent.date}
                      onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })}
                    />
                    <button type="submit" className="btn">Create Event</button>
                  </form>
                )}

                <div className="event-list">
                  {events.length === 0 && <p className="muted">No events in MongoDB yet.</p>}
                  {events.map((ev) => (
                    <div key={ev._id} className="event-item">
                      <div>
                        <strong>{ev.title}</strong>
                        <div className="muted">{ev.date} · {ev.venue} · Cap {ev.capacity}</div>
                      </div>
                      <button className="btn" style={{ marginTop: 0 }} onClick={() => handleRegisterEvent(ev._id)}>
                        Register
                      </button>
                    </div>
                  ))}
                </div>

                <h3 style={{ marginTop: '1.5rem' }}>
                  {user?.role === 'admin' ? 'All Registrations & Attendance' : 'My Registrations'}
                </h3>
                <div className="event-list">
                  {registrations.length === 0 && <p className="muted">No registrations yet.</p>}
                  {registrations.map((reg) => (
                    <div key={reg._id} className="event-item">
                      <div>
                        <strong>{reg.eventId?.title || 'Event'}</strong>
                        <div className="muted">{reg.studentName}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span className="tag">{reg.attendance}</span>
                        {user?.role === 'admin' && (
                          <>
                            <button
                              type="button"
                              className="btn"
                              style={{ marginTop: 0, padding: '0.35rem 0.7rem', background: '#16a34a' }}
                              disabled={reg.attendance === 'Present'}
                              onClick={() => handleMarkAttendance(reg._id, 'Present')}
                            >
                              Present
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ marginTop: 0, padding: '0.35rem 0.7rem', background: '#dc2626' }}
                              disabled={reg.attendance === 'Absent'}
                              onClick={() => handleMarkAttendance(reg._id, 'Absent')}
                            >
                              Absent
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            {eventMessage && <p className="note">{eventMessage}</p>}
          </section>
        )}

        {tab === 'auth' && (
          <section className="card auth-card">
            {user ? (
              <>
                <h3>Account</h3>
                <p>Name: {user.name}</p>
                <p>Role: {user.role}</p>
                <button className="btn" onClick={handleLogout}>Logout</button>
              </>
            ) : (
              <>
                <div className="auth-switch">
                  <button
                    type="button"
                    className={authMode === 'login' ? 'active' : ''}
                    onClick={() => { setAuthMode('login'); setAuthMessage('') }}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    className={authMode === 'register' ? 'active' : ''}
                    onClick={() => { setAuthMode('register'); setAuthMessage('') }}
                  >
                    Register
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="form">
                  {authMode === 'register' && (
                    <label>
                      Name
                      <input
                        type="text"
                        placeholder="Dheeraj A"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                  )}
                  <label>
                    Email
                    <input
                      type="email"
                      placeholder="admin@campushub.local"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      placeholder="Min 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="btn">
                    {authMode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </form>
              </>
            )}
            {authMessage && <p className="note">{authMessage}</p>}
          </section>
        )}
      </main>
    </div>
  )
}
