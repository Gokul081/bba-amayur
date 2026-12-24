import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { initials } from '../../utils/format'
import { MediaImage } from '../common/States'

export default function PlayerCard({ player, index = 0 }) {
  return (
    <article className="player-card" style={{ '--card-index': index }}>
      <Link className="player-card-media" to={`/players/${player.slug}`} aria-label={`View ${player.full_name} profile`}>
        <MediaImage src={player.profile_image} alt={`${player.full_name} portrait`} variant="player" label={initials(player.full_name)} />
        <span className="card-index">PLAYER / {String(index + 1).padStart(2, '0')}</span>
        <span className="card-arrow"><ArrowUpRight size={18} /></span>
      </Link>
      <div className="player-card-body"><div><p className="card-kicker">{player.category?.name || 'Player'}</p><h3><Link to={`/players/${player.slug}`}>{player.full_name}</Link></h3></div><span className="discipline-chip">{player.playing_discipline}</span></div>
    </article>
  )
}
