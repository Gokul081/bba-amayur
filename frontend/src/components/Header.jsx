import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import logo from '../assets/BBA Badminton Academy Logo.png'

const links = [
  { label: 'Home', to: '/' },
  { label: 'Players', to: '/players' },
  { label: 'Academy', to: '/about' },
  { label: 'Tournaments', to: '/tournaments' },
]

export default function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="BBA AMAYUR home" onClick={() => setOpen(false)}>
          <span className="brand-logo"><img src={logo} alt="BBA Badminton Academy logo" /></span>
          <span className="brand-name">BBA <b>AMAYUR</b><small>BADMINTON ACADEMY</small></span>
        </Link>
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Main navigation">
          {links.map(({ label, to }) => <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}>{label}</NavLink>)}
          <Link className="nav-contact" to="/contact" onClick={() => setOpen(false)}>Get in touch <span>↗</span></Link>
        </nav>
      </div>
    </header>
  )
}
