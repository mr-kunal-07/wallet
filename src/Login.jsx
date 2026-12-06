import { useEffect, useState } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth'
import { auth } from './firebase'
import { signInEmail } from './identity'
import { PendingLabel } from './Loading'
import { Engraving } from './Engraving'
import { InstallWallet } from './InstallWallet'
import { ThemeToggle } from './ThemeToggle'

const authErrors = {
  'auth/email-already-in-use':
    'This ID or email already has an account. Sign in to open it.',
  'auth/invalid-email': 'Enter a valid user ID or email address.',
  'auth/weak-password': 'Choose a password with at least six characters.',
  'auth/invalid-credential': 'Check your user ID and password and try again.',
  'auth/user-not-found': 'Check your user ID and password and try again.',
  'auth/wrong-password': 'Check your user ID and password and try again.',
  'auth/network-request-failed':
    'Firebase is unreachable. Check your connection and try again.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
}

export function Login({ register = false, returnTo }) {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    document.title = (register ? 'Create account' : 'Sign in') + ' · Wallet'
  }, [register])
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const email = signInEmail(String(fields.get('identifier')))
      const action = register
        ? createUserWithEmailAndPassword
        : signInWithEmailAndPassword
      await action(auth, email, String(fields.get('password')))
    } catch (err) {
      setError(
        authErrors[err.code] ||
          (err.code
            ? 'Unable to open your account. Please try again.'
            : err.message),
      )
      setBusy(false)
    }
  }
  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-visual">
          <Engraving />
          <div className="brand login-brand">
            <span className="brand-mark" aria-hidden="true">
              W
            </span>
            Wallet<span className="brand-period">.</span>
          </div>
        </div>
        <div className="login-content">
          <div className="login-title-row">
            <h1 id="login-title">{register ? 'Create an account' : 'Sign in'}</h1>
            <ThemeToggle />
          </div>
          <form onSubmit={submit} aria-busy={busy}>
            <label htmlFor="identifier">User ID or email</label>
            <input
              disabled={busy}
              id="identifier"
              name="identifier"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              maxLength={254}
              placeholder="Enter your user ID or email"
            />
            <label htmlFor="password">Password</label>
            <div className="password-input">
              <input
                disabled={busy}
                id="password"
                name="password"
                type={visible ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 6 : 1}
                required
                placeholder={
                  register ? 'At least 6 characters' : 'Enter your password'
                }
              />
              <button
                type="button"
                className="icon-button"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <button className="button primary wide" disabled={busy}>
              {busy ? (
                <PendingLabel>
                  {register ? 'Creating account…' : 'Signing in…'}
                </PendingLabel>
              ) : register ? (
                'Create account'
              ) : (
                'Sign in'
              )}
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>
          <span className="sr-status" role="status">
            {busy ? (register ? 'Creating account…' : 'Signing in…') : ''}
          </span>
          <div className="login-alternate">
            {register ? 'Already have an account?' : 'New to Wallet?'}{' '}
            <Link
              to={register ? '/login' : '/register'}
              state={{ from: returnTo }}
            >
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </div>
          <InstallWallet />
        </div>
      </section>
    </main>
  )
}
