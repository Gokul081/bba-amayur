import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export default function SectionHeading({ eyebrow, title, description, linkTo, linkLabel, accent = 'orange' }) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <p className={`eyebrow eyebrow-${accent}`}><span className="eyebrow-dot" />{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {linkTo && <Link className="text-link section-heading-link" to={linkTo}>{linkLabel}<ArrowUpRight size={16} /></Link>}
    </div>
  )
}
