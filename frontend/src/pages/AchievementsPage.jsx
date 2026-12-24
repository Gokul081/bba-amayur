import { useState } from 'react'
import { listAchievements } from '../api/achievements.js'
import { listAllPlayers } from '../api/players.js'
import AchievementCard from '../components/achievements/AchievementCard.jsx'
import PageIntro from '../components/common/PageIntro.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import Pagination from '../components/common/Pagination.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx'
import useApiQuery from '../hooks/useApiQuery.js'
import { getApiError } from '../utils/format.js'

const PAGE_SIZE = 12

export default function AchievementsPage() {
  const [draft, setDraft] = useState({ search: '', year: '', position: '' })
  const [filters, setFilters] = useState({ search: '', year: '', position: '', player: '' })
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const params = { page, page_size: PAGE_SIZE, ...(filters.search && { search: filters.search }), ...(filters.year && { year: filters.year }), ...(filters.position && { position: filters.position }), ...(filters.player && { player: filters.player }) }
  const achievementsState = useApiQuery(JSON.stringify([params, retry]), (signal) => listAchievements(params, { signal }))
  const playersState = useApiQuery('achievement-player-filter', (signal) => listAllPlayers({ signal }))
  function applyFilters(event) {
    event.preventDefault()
    setFilters((current) => ({ ...current, ...draft }))
    setPage(1)
  }

  return <div className="page-shell">
    <PageMeta title="Achievements" description="Browse published player achievements from BBA AMAYUR." />
    <PageIntro eyebrow="MOMENTS THAT MATTER" title={<>Earned on<br /><em>the court.</em></>} description="Published milestones from the players’ badminton journeys." accent="magenta" />
    <section className="directory-section section-wrap">
      <form className="achievement-filter-bar" onSubmit={applyFilters}>
        <label className="filter-field filter-search"><span>Title or event</span><input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} placeholder="Search achievements" /></label>
        <label className="filter-field"><span>Player</span><select aria-label="Filter by player" value={filters.player} onChange={(event) => { setFilters({ ...filters, player: event.target.value }); setPage(1) }}><option value="">All players</option>{playersState.data?.map((player) => <option key={player.id} value={player.slug}>{player.full_name}</option>)}</select></label>
        <label className="filter-field"><span>Year</span><input inputMode="numeric" pattern="[0-9]{4}" maxLength="4" value={draft.year} onChange={(event) => setDraft({ ...draft, year: event.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="YYYY" /></label>
        <label className="filter-field"><span>Position</span><input value={draft.position} onChange={(event) => setDraft({ ...draft, position: event.target.value })} placeholder="e.g. finalist" /></label>
        <button className="button button-primary filter-submit" type="submit">Apply filters</button>
      </form>
      {playersState.error && <p className="inline-note">Player filter options could not load. Other achievement filters are still available.</p>}
      <div className="results-caption">{achievementsState.data && <span>{achievementsState.data.count} published {achievementsState.data.count === 1 ? 'achievement' : 'achievements'}</span>}</div>
      {achievementsState.loading ? <LoadingState cards={6} label="Loading achievements" /> : achievementsState.error ? <ErrorState message={getApiError(achievementsState.error, 'The achievement gallery could not be loaded.')} onRetry={() => setRetry((value) => value + 1)} /> : achievementsState.data.results.length ? <><div className="card-grid achievement-grid">{achievementsState.data.results.map((achievement, index) => <AchievementCard key={achievement.id} achievement={achievement} index={index} />)}</div><Pagination page={page} count={achievementsState.data.count} pageSize={PAGE_SIZE} hasNext={Boolean(achievementsState.data.next)} hasPrevious={Boolean(achievementsState.data.previous)} onPageChange={setPage} /></> : <EmptyState title="No published achievements yet" message="There are no achievements matching these filters. Try adjusting your search." />}
    </section>
  </div>
}
