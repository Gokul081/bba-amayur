import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { getPlayer } from '../api/players.js'
import AchievementCard from '../components/achievements/AchievementCard.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import { EmptyState, ErrorState, LoadingState, MediaImage } from '../components/common/States.jsx'
import useApiQuery from '../hooks/useApiQuery.js'
import { getApiError } from '../utils/format.js'

export default function PlayerProfilePage() {
  const { slug } = useParams()
  const profile = useApiQuery(`player:${slug}`, (signal) => getPlayer(slug, { signal }))
  if (profile.loading) return <><PageMeta title="Player profile" description="Player profile at BBA AMAYUR Badminton Academy." /><div className="section-wrap page-loading"><LoadingState label="Loading player profile" /></div></>
  if (profile.error) return <><PageMeta title="Player not found" description="This player profile is unavailable." /><section className="profile-error section-wrap"><ErrorState message={profile.error?.response?.status === 404 ? 'This player profile is unavailable or has not been published.' : getApiError(profile.error, 'The player profile could not be loaded.')} /><Link className="text-link" to="/players"><ArrowLeft size={16} /> Back to players</Link></section></>

  const player = profile.data
  return <article className="player-profile">
    <PageMeta title={player.full_name} description={`${player.full_name} player profile at BBA AMAYUR Badminton Academy.`} />
    <div className="profile-back section-wrap"><Link className="text-link" to="/players"><ArrowLeft size={15} /> Player directory</Link><span>PLAYER PROFILE / {player.slug}</span></div>
    <section className="profile-hero section-wrap">
      <div className="profile-photo"><MediaImage src={player.profile_image} alt={`${player.full_name} portrait`} variant="player" label="PLAYER PORTRAIT" loading="eager" /></div>
      <div className="profile-copy"><p className="eyebrow"><span className="eyebrow-dot" /> {player.category?.name || 'PLAYER PROFILE'}</p><h1>{player.full_name}</h1><div className="profile-tags">{player.playing_discipline && <span>{player.playing_discipline}</span>}<span>PLAYER / {player.slug}</span></div><Link className="text-link" to="/contact">Ask the academy a question <ArrowUpRight size={15} /></Link></div>
    </section>
    <section className="profile-achievements section-wrap"><SectionHeading eyebrow="ON THE RECORD" title="Achievements" description="Published achievements attached to this player profile." accent="magenta" />{player.achievements?.length ? <div className="card-grid achievement-grid">{player.achievements.map((achievement, index) => <AchievementCard key={achievement.id} achievement={achievement} index={index} />)}</div> : <EmptyState title="No achievements listed yet" message="Published player achievements will appear here when available." />}</section>
  </article>
}
