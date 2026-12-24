import { Link } from 'react-router-dom'
export default function AdminNotFoundPage() { return <section className="admin-empty admin-not-found"><p className="admin-eyebrow">STAFF CONSOLE</p><h1>Page not found</h1><p>This admin page does not exist.</p><Link to="/admin/dashboard" className="admin-button primary">Return to overview</Link></section> }
