import { useState, useEffect, createContext, useContext } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Home from './components/Home'
import AuthorWorks from './components/AuthorWorks'
import Practice from './components/Practice'
import Stats from './components/Stats'
import Login from './components/Login'
import Visualize from './components/Visualize'
import GetInspired from './components/GetInspired'
import MorningMuse from './components/MorningMuse'
import DailyNews from './components/DailyNews'
import LivePerformances from './components/LivePerformances'
import Onboarding, { shouldShowOnboarding } from './components/Onboarding'
import FeedbackNudge from './components/FeedbackNudge'

// Auth Context
const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

// API helper with auth
export async function api(endpoint, options = {}) {
  const key = localStorage.getItem('userKey')
  const headers = {
    'Content-Type': 'application/json',
    ...(key && { 'X-User-Key': key }),
    ...options.headers
  }
  
  const res = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
    credentials: 'include'
  })
  
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || 'Request failed')
  }
  
  return res.json()
}

// Fire-and-forget pageview tracking for non-practice pages
export function trackPageview(page, workId = null) {
  api('/analytics/pageview', {
    method: 'POST',
    body: JSON.stringify({ page, workId })
  }).catch(() => {})
}

// Fire-and-forget funnel event to the append-only events log.
// Cheaper than trackPageview (server appends a JSONL line, no per-user file read).
export function trackEvent(event, meta = {}) {
  api('/analytics/event', {
    method: 'POST',
    body: JSON.stringify({ event, ...meta })
  }).catch(() => {})
}

// Browser-side device metadata — timezone + locale discriminate audiences
// (e.g. UK teacher network vs. US actors). Included in register/validate
// so the server can log geographic-hint fields on login events.
export function getDeviceMeta() {
  try {
    return {
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
      locale: navigator.language || null,
      screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`
    }
  } catch {
    return {}
  }
}

function App() {
  const [userKey, setUserKey] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showTour, setShowTour] = useState(false)

  // Traffic-source attribution: sniff ?src=X or #src=X on first visit,
  // save to localStorage, and fire a one-time arrived-from event so we can
  // see on the dashboard which community delivered which users. Supports
  // both query and hash param because reddit sometimes rewrites URLs.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const src = params.get('src') || hashParams.get('src')
    if (src) {
      const existing = localStorage.getItem('soliloquy_source')
      if (!existing) {
        localStorage.setItem('soliloquy_source', src)
      }
      // Fire once per browser (regardless of session)
      if (!localStorage.getItem('soliloquy_source_reported')) {
        localStorage.setItem('soliloquy_source_reported', '1')
        // Send even before userKey exists — the /event endpoint requires a
        // userKey header, so wait until we have one. Do this via a small
        // deferred fire in the login/validate paths.
        window.__pendingSourceEvent = src
      }
    }
  }, [])

  useEffect(() => {
    const savedKey = localStorage.getItem('userKey')
    if (savedKey) {
      // Validate the key
      api('/auth/validate', {
        method: 'POST',
        body: JSON.stringify({ key: savedKey, deviceMeta: getDeviceMeta() })
      })
        .then(() => {
          setUserKey(savedKey)
          // Fire pending arrived-from event now that we have auth
          if (window.__pendingSourceEvent) {
            trackEvent('arrived-from', { source: window.__pendingSourceEvent })
            delete window.__pendingSourceEvent
          }
        })
        .catch(() => {
          localStorage.removeItem('userKey')
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = (key) => {
    localStorage.setItem('userKey', key)
    setUserKey(key)
    if (shouldShowOnboarding()) setShowTour(true)
    // Fire pending arrived-from event on first-ever login too
    if (window.__pendingSourceEvent) {
      trackEvent('arrived-from', { source: window.__pendingSourceEvent })
      delete window.__pendingSourceEvent
    }
  }

  const logout = () => {
    localStorage.removeItem('userKey')
    setUserKey(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-amber-400 text-xl">Loading...</div>
      </div>
    )
  }

  return (
    <AuthContext.Provider value={{ userKey, login, logout }}>
      {showTour && <Onboarding onDone={() => setShowTour(false)} />}
      {userKey && !showTour && <FeedbackNudge />}
      <Routes>
        <Route path="/login" element={userKey ? <Navigate to="/" /> : <Login />} />
        <Route path="/" element={userKey ? <Home /> : <Navigate to="/login" />} />
        <Route path="/author/:authorId" element={userKey ? <AuthorWorks /> : <Navigate to="/login" />} />
        <Route path="/practice/:authorId/:workId" element={userKey ? <Practice /> : <Navigate to="/login" />} />
        <Route path="/visualize/:authorId/:workId" element={userKey ? <Visualize /> : <Navigate to="/login" />} />
        <Route path="/stats" element={userKey ? <Stats /> : <Navigate to="/login" />} />
        <Route path="/inspired" element={userKey ? <GetInspired /> : <Navigate to="/login" />} />
        <Route path="/fortune" element={userKey ? <MorningMuse /> : <Navigate to="/login" />} />
        <Route path="/news" element={userKey ? <DailyNews /> : <Navigate to="/login" />} />
        <Route path="/live" element={userKey ? <LivePerformances /> : <Navigate to="/login" />} />
      </Routes>
    </AuthContext.Provider>
  )
}

export default App
