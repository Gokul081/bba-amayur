import { useState } from 'react'
import { listTournaments } from '../api/tournaments.js'
import PageIntro from '../components/common/PageIntro.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import Pagination from '../components/common/Pagination.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx'
import SearchBar from '../components/common/SearchBar.jsx'
import TournamentCard from '../components/tournaments/TournamentCard.jsx'
import useApiQuery from '../hooks/useApiQuery.js'
import { getApiError } from '../utils/format.js'

const PAGE_SIZE = 12
const statuses = [
  { value: '', label: 'All' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' },
]

export default function TournamentsPage() {
  const [status, setStatus] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const params = { page, page_size: PAGE_SIZE, ...(status && { status }), ...(search && { search }) }
  const tournaments = useApiQuery(JSON.stringify([params, retry]), (signal) => listTournaments(params, { signal }))
  function applySearch() { setSearch(draftSearch.trim()); setPage(1) }

  return <div className="page-shell">
    <PageMeta title="Tournaments" description="See published upcoming and completed tournament information from BBA AMAYUR." />
    <PageIntro eyebrow="THE COMPETITIVE CALENDAR" title={<>Meet the<br /><em>next challenge.</em></>} description="Tournament information published by the academy, with status calculated from event dates." accent="cyan" />
    <section className="directory-section section-wrap">
      <div className="tournament-toolbar"><div className="status-tabs" role="group" aria-label="Filter tournaments by status">{statuses.map((item) => <button key={item.value || 'all'} className={status === item.value ? 'active' : ''} aria-pressed={status === item.value} onClick={() => { setStatus(item.value); setPage(1) }}>{item.label}</button>)}</div><SearchBar value={draftSearch} onChange={setDraftSearch} onSubmit={applySearch} placeholder="Search tournaments" label="Search tournaments" /></div>
      <div className="results-caption">{tournaments.data && <span>{tournaments.data.count} {tournaments.data.count === 1 ? 'tournament' : 'tournaments'}</span>}</div>
      {tournaments.loading ? <LoadingState cards={4} label="Loading tournaments" /> : tournaments.error ? <ErrorState message={getApiError(tournaments.error, 'Tournament information could not be loaded.')} onRetry={() => setRetry((value) => value + 1)} /> : tournaments.data.results.length ? <><div className="card-grid tournament-grid">{tournaments.data.results.map((tournament) => <TournamentCard key={tournament.id} tournament={tournament} />)}</div><Pagination page={page} count={tournaments.data.count} pageSize={PAGE_SIZE} hasNext={Boolean(tournaments.data.next)} hasPrevious={Boolean(tournaments.data.previous)} onPageChange={setPage} /></> : <EmptyState title="No tournaments listed" message="There are no published tournaments for this view yet." />}
    </section>
  </div>
}
