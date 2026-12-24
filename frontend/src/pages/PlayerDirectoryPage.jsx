import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, SlidersHorizontal, Users } from 'lucide-react'
import { listAllCategories } from '../api/categories.js'
import { listPlayers } from '../api/players.js'
import PageIntro from '../components/common/PageIntro.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import Pagination from '../components/common/Pagination.jsx'
import SearchBar from '../components/common/SearchBar.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx'
import useApiQuery from '../hooks/useApiQuery.js'
import { getApiError } from '../utils/format.js'

const PAGE_SIZE = 12

export default function PlayerDirectoryPage() {
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [discipline, setDiscipline] = useState('')
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const params = { page, page_size: PAGE_SIZE, ...(search && { search }), ...(category && { category }), ...(discipline && { playing_discipline: discipline }) }
  const key = JSON.stringify([params, retry])
  const playersState = useApiQuery(key, (signal) => listPlayers(params, { signal }))
  const categoriesState = useApiQuery('directory-categories', (signal) => listAllCategories({ signal }))

  function applySearch() {
    setSearch(draftSearch.trim())
    setPage(1)
  }

  return <div className="page-shell">
    <PageMeta title="Players" description="Browse BBA AMAYUR player profiles published by the academy." />
    <PageIntro eyebrow="MEET THE PLAYERS" title={<>The people<br /><em>behind the game.</em></>} description="Explore player profiles shared by BBA AMAYUR." />
    <section className="directory-section section-wrap">
      <div className="directory-toolbar">
        <SearchBar value={draftSearch} onChange={setDraftSearch} onSubmit={applySearch} placeholder="Search player names" label="Search players" />
        <div className="filter-controls"><label className="select-control"><SlidersHorizontal size={15} /><span className="sr-only">Filter by category</span><select aria-label="Filter by category" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }}><option value="">All categories</option>{categoriesState.data?.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label><label className="select-control"><Users size={15} /><span className="sr-only">Filter by discipline</span><select aria-label="Filter by discipline" value={discipline} onChange={(event) => { setDiscipline(event.target.value); setPage(1) }}><option value="">All disciplines</option><option value="singles">Singles</option><option value="doubles">Doubles</option><option value="both">Singles &amp; doubles</option></select></label></div>
      </div>
      {categoriesState.error && <p className="inline-note">Category filters could not load. You can still browse player profiles.</p>}
      <div className="results-caption">{playersState.data && <span>{playersState.data.count} {playersState.data.count === 1 ? 'profile' : 'profiles'}</span>}</div>
      {playersState.loading ? <LoadingState cards={6} label="Loading player directory" /> : playersState.error ? <ErrorState message={getApiError(playersState.error, 'The player directory could not be loaded.')} onRetry={() => setRetry((value) => value + 1)} /> : playersState.data.results.length ? <><ol className="player-list">{playersState.data.results.map((player, index) => <li className="player-list-row" key={player.id}><span className="player-list-number">{String((page - 1) * PAGE_SIZE + index + 1).padStart(2, '0')}</span><Link className="player-list-name" to={`/players/${player.slug}`}>{player.full_name}<ArrowUpRight size={16} aria-hidden="true" /></Link><span className="player-list-category">{player.category?.name || 'Player'}</span><span className="player-list-discipline">{player.playing_discipline}</span></li>)}</ol><Pagination page={page} count={playersState.data.count} pageSize={PAGE_SIZE} hasNext={Boolean(playersState.data.next)} hasPrevious={Boolean(playersState.data.previous)} onPageChange={setPage} /></> : <EmptyState title="No player profiles found" message="Try another search or filter. Published academy profiles will appear here." />}
    </section>
  </div>
}
