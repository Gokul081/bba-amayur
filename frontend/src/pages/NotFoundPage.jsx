import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageMeta from '../components/common/PageMeta.jsx'

export default function NotFoundPage() {
  return <section className="not-found section-wrap"><PageMeta title="Page not found" description="The requested page could not be found." /><p className="eyebrow"><span className="eyebrow-dot" /> 404 / OUT OF BOUNDS</p><h1>This page<br /><em>missed the line.</em></h1><p>The page you’re looking for isn’t here. Head back to the academy home or browse the public pages.</p><div><Link className="button button-primary" to="/"><ArrowLeft size={16} /> Back home</Link><Link className="text-link" to="/players">Explore players <ArrowUpRight size={15} /></Link></div></section>
}
