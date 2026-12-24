import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import logo from '../../assets/BBA Badminton Academy Logo.png'

const items = [
  { label: 'Home', to: '/' },
  { label: 'Players', to: '/players' },
  { label: 'Achievements', to: '/achievements' },
  { label: 'Tournaments', to: '/tournaments' },
  { label: 'About', to: '/about' },
]

export default function Header() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  useEffect(() => {
    if (!open) return undefined
    const closeOnEscape = (event) => event.key === 'Escape' && close()
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="BBA AMAYUR home" onClick={close}>
          <span className="brand-logo"><img src={logo} alt="BBA Badminton Academy logo" /></span>
          <span className="brand-name">BBA <b>AMAYUR</b><small>BADMINTON ACADEMY</small></span>
        </Link>
        <button type="button" className="menu-toggle" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="primary-navigation">
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav id="primary-navigation" className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Main navigation">
          {items.map(({ label, to }) => <NavLink key={to} to={to} end={to === '/'} onClick={close}>{label}</NavLink>)}
          <NavLink className="nav-contact" to="/contact" onClick={close}>Contact <span aria-hidden="true">↗</span></NavLink>
        </nav>
      </div>
    </header>
  )
}
