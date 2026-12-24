import { CalendarDays, MapPin } from 'lucide-react'
import { formatDate } from '../../utils/format'
import { MediaImage } from '../common/States'

export default function TournamentCard({ tournament }) {
  return (
    <article className="tournament-card">
      <div className="tournament-poster"><MediaImage src={tournament.poster} alt={`${tournament.name} poster`} variant="tournament" label="TOURNAMENT POSTER" /><span className={`status-badge status-${tournament.event_status}`}>{tournament.event_status}</span></div>
      <div className="tournament-card-body">
        <p className="card-kicker">TOURNAMENT</p><h3>{tournament.name}</h3>
        {tournament.description && <p className="tournament-description">{tournament.description}</p>}
        {tournament.start_date && <div className="tournament-detail"><CalendarDays size={15} /><span>{formatDate(tournament.start_date)}{tournament.end_date && tournament.end_date !== tournament.start_date ? ` — ${formatDate(tournament.end_date)}` : ''}</span></div>}
        {tournament.start_date && tournament.venue && <div className="tournament-detail"><MapPin size={15} /><span>{tournament.venue}</span></div>}
        {tournament.start_date && tournament.location && <div className="tournament-detail"><MapPin size={15} /><span>{tournament.location}</span></div>}
        {tournament.registration_deadline && <p className="registration-deadline">Registration deadline · {formatDate(tournament.registration_deadline)}</p>}
        {tournament.registration_url && <a className="card-text-link" href={tournament.registration_url} target="_blank" rel="noreferrer">Registration details <ArrowUpRight size={14} /></a>}
      </div>
    </article>
  )
}
