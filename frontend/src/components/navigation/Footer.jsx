import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAcademy } from '../../context/AcademyContext'

const footerLinks = [
  ['Players', '/players'], ['Achievements', '/achievements'], ['Tournaments', '/tournaments'], ['About', '/about'], ['Contact', '/contact'],
]

export default function Footer() {
  const { data: wrapper } = useAcademy()
  const academy = wrapper?.academy
  const social = [['Instagram', academy?.instagram_url], ['Facebook', academy?.facebook_url], ['YouTube', academy?.youtube_url]].filter(([, href]) => href)
  return (
    <footer className="site-footer">
      <div className="footer-cta">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT RALLY STARTS HERE</p><h2>Let’s talk<br />about your game.</h2></div>
        <Link className="button button-primary" to="/contact">Get in touch <ArrowUpRight size={17} /></Link>
      </div>
      <div className="footer-grid">
        <div className="footer-brand"><Link className="brand" to="/" aria-label="BBA AMAYUR home"><span className="brand-logo"><img src="/favicon.png" alt="" /></span><span className="brand-name">BBA <b>AMAYUR</b><small>BADMINTON ACADEMY</small></span></Link><p>{academy?.tagline || 'A place to build your game.'}</p></div>
        <div className="footer-column"><h3>Explore</h3>{footerLinks.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}</div>
        <div className="footer-column"><h3>Find us</h3>{academy?.contact_email && <a href={`mailto:${academy.contact_email}`}>{academy.contact_email}</a>}{academy?.contact_number && <a href={`tel:${academy.contact_number}`}>{academy.contact_number}</a>}{academy?.address && <p>{academy.address}</p>}{social.map(([label, href]) => <a key={label} href={href} target="_blank" rel="noreferrer">{label} <span aria-hidden="true">↗</span></a>)}{!academy?.contact_email && !academy?.contact_number && !academy?.address && social.length === 0 && <p className="footer-muted">Contact and social details will appear here when available.</p>}</div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} BBA AMAYUR</span><span>Built around the game.</span></div>
    </footer>
  )
}
