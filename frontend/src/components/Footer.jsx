import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> PLAY WITH PURPOSE</p><h2>Every rally<br />moves you forward.</h2></div>
        <Link className="footer-link" to="/contact">Connect with the academy <span>↗</span></Link>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} BBA AMAYUR</span><span>Built around the game.</span></div>
    </footer>
  )
}
