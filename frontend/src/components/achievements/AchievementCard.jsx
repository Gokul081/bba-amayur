import { Award, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MediaImage } from '../common/States'

export default function AchievementCard({ achievement, index = 0 }) {
  const heading = achievement.event_name || achievement.title || 'Player achievement'
  return (
    <article className="achievement-card" style={{ '--card-index': index }}>
      <div className="achievement-media">
        <MediaImage src={achievement.image} alt={`${heading} achievement image`} variant="award" label="ACHIEVEMENT" />
        <span className="medal-mark"><Award size={17} />ACHIEVEMENT</span>
      </div>
      <div className="achievement-card-body">
        <h3>{heading}</h3>
        <div className="achievement-meta"><Link to={`/players/${achievement.player?.slug}`}>{achievement.player?.full_name || 'Player'}</Link></div>
        {achievement.description && <p className="achievement-description">{achievement.description}</p>}
        {achievement.player?.slug && <Link className="card-text-link" to={`/players/${achievement.player.slug}`}>Player profile <ArrowUpRight size={14} /></Link>}
      </div>
    </article>
  )
}
