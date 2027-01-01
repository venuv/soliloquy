import { useState, useEffect } from 'react'
import { trackEvent } from '../App'

export const FEEDBACK_EMAIL = 'perbacco.ai@proton.me'
const STORAGE_KEY = 'soliloquy_feedback_nudge_seen'
const DELAY_MS = 30_000

// One-time, non-blocking card inviting comments / feature requests by email.
// Shows once per browser, ~30s into a visit, on any logged-in page.
export default function FeedbackNudge() {
  const [visible, setVisible] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) return
    const t = setTimeout(() => {
      setVisible(true)
      trackEvent('feedback-nudge-open')
    }, DELAY_MS)
    return () => clearTimeout(t)
  }, [])

  const close = (reason) => {
    localStorage.setItem(STORAGE_KEY, '1')
    trackEvent('feedback-nudge-close', { reason })
    setVisible(false)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(FEEDBACK_EMAIL)
      setCopied(true)
      trackEvent('feedback-nudge-copy')
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard unavailable — mailto still works */ }
  }

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-label="Feedback"
      style={{
        position: 'fixed', right: '1rem', bottom: '1rem', zIndex: 9998,
        maxWidth: '360px', width: 'calc(100% - 2rem)',
        background: '#fdfcf8', color: '#1a1a1a',
        borderRadius: '10px', padding: '1.1rem 1.25rem 1rem',
        boxShadow: '0 16px 48px rgba(0,0,0,0.28)',
        border: '1px solid rgba(0,0,0,0.08)',
        fontFamily: "'IBM Plex Sans', sans-serif"
      }}
    >
      <button
        onClick={() => close('dismiss')}
        aria-label="Dismiss"
        style={{
          position: 'absolute', top: '0.4rem', right: '0.6rem',
          background: 'none', border: 'none', fontSize: '1.1rem',
          color: '#9a9a9a', cursor: 'pointer'
        }}
      >×</button>
      <div style={{
        fontFamily: "'Cormorant', serif", fontWeight: 400,
        fontSize: '1.3rem', marginBottom: '0.4rem'
      }}>
        A word in your ear
      </div>
      <p style={{ fontSize: '0.875rem', lineHeight: 1.45, margin: '0 0 0.75rem', color: '#3a3a3a' }}>
        This is a labor of love — the labor is free and your input is appreciated.
        Comments and feature requests:
      </p>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <a
          href={`mailto:${FEEDBACK_EMAIL}?subject=Soliloquy%20Master%20feedback`}
          onClick={() => trackEvent('feedback-nudge-mailto')}
          style={{
            fontSize: '0.875rem', color: '#2a4a5e', fontWeight: 500,
            textDecoration: 'underline', textUnderlineOffset: '3px'
          }}
        >
          {FEEDBACK_EMAIL}
        </a>
        <button
          onClick={copy}
          style={{
            fontSize: '0.75rem', padding: '0.2rem 0.55rem',
            border: '1px solid rgba(0,0,0,0.15)', borderRadius: '6px',
            background: copied ? '#e8f0e8' : '#fff', cursor: 'pointer', color: '#1a1a1a'
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <button
        onClick={() => close('ok')}
        style={{
          marginTop: '0.8rem', fontSize: '0.75rem', background: 'none',
          border: 'none', color: '#9a9a9a', cursor: 'pointer', padding: 0
        }}
      >
        Got it
      </button>
    </div>
  )
}
