import { useEffect, useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import logo from '../../assets/BBA Badminton Academy Logo.png'
import { useAdminAuth } from '../AuthContext.jsx'
import { AdminNotice } from '../components/AdminUI.jsx'
import { getApiError } from '../../utils/format.js'

export default function LoginPage() {
  useEffect(() => {
    if (import.meta.env.DEV) console.info('[BBA route] LoginPage mounted')
  }, [])
  const [values, setValues] = useState({ username: '', password: '' })
  const [visible, setVisible] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { login, authError, refresh, checking } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await login(values)
      const destination = location.state?.from?.startsWith('/admin/') ? location.state.from : '/admin/dashboard'
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(requestError.response?.status === 403
        ? 'Your staff session could not be verified. Refresh the page and try again.'
        : getApiError(requestError, 'Sign in failed. Check your staff credentials and try again.'))
    } finally { setSubmitting(false) }
  }

  return <main className="admin-login-page">
    <section className="admin-login-visual"><div className="login-court court-one" /><div className="login-court court-two" /><div className="login-orbit" /><div className="login-shuttle">BA</div><p className="admin-eyebrow">BBA AMAYUR · STAFF ACCESS</p><h1>Built for<br /><span>the next point.</span></h1><p>Academy operations, player stories and competition details in one secure place.</p><div className="login-accent-line"><i /><i /><i /></div></section>
    <section className="admin-login-panel"><div className="admin-login-top"><div className="admin-brand"><span className="admin-brand-mark"><img src={logo} alt="BBA AMAYUR academy logo" /></span><span className="admin-brand-copy"><strong>BBA AMAYUR</strong><small>STAFF CONSOLE</small></span></div><Link to="/" className="login-public-link">Public website <ArrowRight size={14} /></Link></div>
      <div className="admin-login-content"><span className="login-lock"><LockKeyhole size={20} /></span><p className="admin-eyebrow">WELCOME BACK</p><h2>Staff sign in</h2><p className="login-subtitle">Use your academy staff account to continue.</p>
        {error && <AdminNotice>{error}</AdminNotice>}
        {authError && <AdminNotice>{authError} <button type="button" className="admin-login-retry" onClick={refresh} disabled={checking}>{checking ? 'Checking…' : 'Retry session check'}</button></AdminNotice>}
        <form onSubmit={submit} className="admin-login-form">
          <label className="admin-form-field"><span>Username</span><input autoComplete="username" autoFocus required value={values.username} onChange={(event) => setValues({ ...values, username: event.target.value })} /></label>
          <label className="admin-form-field"><span>Password</span><span className="password-control"><input type={visible ? 'text' : 'password'} autoComplete="current-password" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          <button type="submit" className="admin-button primary login-submit" disabled={submitting}>{submitting ? 'Verifying…' : 'Sign in securely'} {!submitting && <ArrowRight size={16} />}</button>
        </form>
        <p className="admin-login-security"><LockKeyhole size={13} /> Protected staff access · Session secured by Django</p>
      </div>
    </section>
  </main>
}
