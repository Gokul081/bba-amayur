import { useCallback, useEffect, useState } from 'react'
import { Activity, ArrowUpRight, Award, CalendarDays, CircleHelp, Clock3, Plus, Shapes, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDashboardSummary } from '../../api/admin.js'
import { formatDate, getApiError } from '../../utils/format.js'
import { AdminError, AdminLoading, DataTable, PageHeading } from '../components/AdminUI.jsx'

const stats = [
  ['total_players', 'Total players', Users, 'players', 'var(--orange)'],
  ['published_players', 'Published', Activity, 'players', 'var(--cyan)'],
  ['categories', 'Categories', Shapes, 'categories', 'var(--magenta)'],
  ['achievements', 'Achievements', Award, 'achievements', '#e8c467'],
  ['upcoming_tournaments', 'Upcoming events', CalendarDays, 'tournaments', '#62caac'],
  ['new_enquiries', 'New enquiries', CircleHelp, 'enquiries', '#9d91ff'],
]

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setData(await getDashboardSummary()) } catch (requestError) { setError(getApiError(requestError)) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  return <div className="admin-dashboard-page">
    <PageHeading eyebrow="ACADEMY OPERATIONS" title="Overview" description="A current view of your public academy content and incoming enquiries." />
    {loading ? <AdminLoading label="Loading academy overview…" /> : error ? <AdminError message={error} onRetry={load} /> : <>
      <div className="admin-stats-grid">{stats.map(([key, label, Icon, to, accent]) => <Link to={`/admin/${to}`} className="admin-stat-card" key={key} style={{ '--stat-accent': accent }}><div className="admin-stat-top"><span>{label}</span><Icon size={18} /></div><strong>{data.statistics[key] === null ? '—' : data.statistics[key]}</strong><span className="admin-stat-link">Manage <ArrowUpRight size={14} /></span></Link>)}</div>
      <div className="admin-dashboard-grid">
        <section className="admin-panel"><header className="admin-panel-heading"><div><p className="admin-eyebrow">RECENT ACTIVITY</p><h2>New players</h2></div><Link to="/admin/players">All players <ArrowUpRight size={14} /></Link></header><DataTable columns={[{ key: 'full_name', label: 'Player', render: (value) => <strong>{value}</strong> }, { key: 'category__name', label: 'Category' }, { key: 'is_published', label: 'Status', render: (value) => <StatusPill value={value ? 'Published' : 'Draft'} /> }, { key: 'created_at', label: 'Added', render: (value) => formatDate(value?.slice(0, 10)) }]} rows={data.recent_players} emptyTitle="No player profiles yet" emptyMessage="Player profiles added by staff will appear here." /></section>
        <section className="admin-panel admin-quick-panel"><header className="admin-panel-heading"><div><p className="admin-eyebrow">SHORTCUTS</p><h2>Quick actions</h2></div></header><QuickLink to="/admin/players" icon={Users} title="Add a player" subtitle="Create or update a profile" /><QuickLink to="/admin/achievements" icon={Award} title="Add an achievement" subtitle="Celebrate a player milestone" /><QuickLink to="/admin/tournaments" icon={CalendarDays} title="Schedule a tournament" subtitle="Manage event details" /><QuickLink to="/admin/enquiries" icon={CircleHelp} title="Review enquiries" subtitle="Respond to incoming messages" /></section>
        <section className="admin-panel"><header className="admin-panel-heading"><div><p className="admin-eyebrow">PLAYER MILESTONES</p><h2>Recent achievements</h2></div><Link to="/admin/achievements">All achievements <ArrowUpRight size={14} /></Link></header>{data.recent_achievements.length ? <div className="admin-activity-list">{data.recent_achievements.map((item) => <div className="admin-activity-row" key={item.id}><span className="activity-icon"><Award size={17} /></span><div><strong>{item.event_name || item.title || 'Player achievement'}</strong><small>{item.player__full_name}</small></div><StatusPill value={item.is_published ? 'Published' : 'Draft'} /></div>)}</div> : <div className="admin-mini-empty">No achievements have been added yet.</div>}</section>
        <section className="admin-panel"><header className="admin-panel-heading"><div><p className="admin-eyebrow">NEXT ON COURT</p><h2>Upcoming tournaments</h2></div><Link to="/admin/tournaments">Manage schedule <ArrowUpRight size={14} /></Link></header>{data.upcoming_tournaments.length ? <div className="admin-activity-list">{data.upcoming_tournaments.map((item) => <div className="admin-activity-row" key={item.id}><span className="activity-icon cyan"><CalendarDays size={17} /></span><div><strong>{item.name}</strong><small>{item.venue || 'Venue not provided'} · {formatDate(item.start_date)}</small></div></div>)}</div> : <div className="admin-mini-empty">No published upcoming tournaments.</div>}</section>
        <section className="admin-panel"><header className="admin-panel-heading"><div><p className="admin-eyebrow">INBOX</p><h2>Recent enquiries</h2></div><Link to="/admin/enquiries">Open inbox <ArrowUpRight size={14} /></Link></header>{data.recent_enquiries.length ? <div className="admin-activity-list">{data.recent_enquiries.map((item) => <Link to="/admin/enquiries" className="admin-activity-row" key={item.id}><span className="activity-icon magenta"><CircleHelp size={17} /></span><div><strong>{item.subject}</strong><small>{item.name} · {formatDate(item.created_at?.slice(0, 10))}</small></div><StatusPill value={item.status} /></Link>)}</div> : <div className="admin-mini-empty"><Clock3 size={16} /> No incoming enquiries yet.</div>}</section>
      </div>
    </>}
  </div>
}

function StatusPill({ value }) { return <span className={`admin-status status-${String(value).toLowerCase().replaceAll(' ', '-').replaceAll('_', '-')}`}>{value}</span> }
function QuickLink({ to, icon: Icon, title, subtitle }) { return <Link className="admin-quick-link" to={to}><span><Icon size={18} /></span><span><strong>{title}</strong><small>{subtitle}</small></span><ArrowUpRight size={15} /></Link> }
