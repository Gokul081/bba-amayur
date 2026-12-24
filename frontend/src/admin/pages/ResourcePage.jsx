import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, Edit3, Plus, Trash2 } from 'lucide-react'
import { deleteAdminRecord, getAdminPlayer, listAdminRecords, listAllAdminRecords, saveAdminRecord } from '../../api/admin.js'
import { formatDate, getApiError } from '../../utils/format.js'
import { AdminButton, AdminError, AdminImage, AdminLoading, ConfirmDialog, DataTable, PageHeading, PaginationBar, RecordModal, SearchBox } from '../components/AdminUI.jsx'
import { useToast } from '../components/Toast.jsx'

const activeFilter = [{ value: '', label: 'All records' }, { value: 'true', label: 'Active / published' }, { value: 'false', label: 'Inactive / draft' }]
const statusOptions = [{ value: '', label: 'All tournament dates' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'ongoing', label: 'Ongoing' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }]

const configs = {
  players: {
    title: 'Players', description: 'Create and maintain public player profiles and their publication status.', search: 'Search player names', statusLabel: 'Publication status',
    fields: [
      { name: 'full_name', label: 'Full name', required: true }, { name: 'category_id', label: 'Category', type: 'select', required: true },
      { name: 'profile_image', label: 'Profile photograph', type: 'file', accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', wide: true },
      { name: 'is_published', label: 'Publicly visible', type: 'checkbox' },
    ],
    blank: { full_name: '', category_id: '', profile_image: '', is_published: false },
    edit: (row) => ({ full_name: row.full_name, category_id: row.category?.id || '', profile_image: row.profile_image || '', is_published: row.is_published }), image: 'profile_image',
    columns: [
      { key: 'profile_image', label: 'Profile', render: (value, row) => <div className="admin-person-cell"><AdminImage src={value} alt="" fallback={<span className="admin-person-placeholder">{row.full_name?.slice(0, 1)}</span>} /><strong>{row.full_name}</strong></div> },
      { key: 'category', label: 'Category', render: (value) => value?.name || '—' },
      { key: 'is_published', label: 'Visibility', render: (value) => <Status value={value ? 'Published' : 'Draft'} /> },
      { key: 'updated_at', label: 'Updated', render: (value) => formatDate(value?.slice(0, 10)) },
    ],
    extras: { category_id: 'categories' },
  },
  categories: {
    title: 'Player categories', description: 'Organize player profiles into the academy’s current training and competition groups.', search: 'Search categories', statusLabel: 'Category status',
    fields: [{ name: 'name', label: 'Category name', required: true }, { name: 'description', label: 'Description', type: 'textarea', wide: true }, { name: 'is_active', label: 'Active category', type: 'checkbox' }, { name: 'sort_order', label: 'Sort order', type: 'number', min: 0 }],
    blank: { name: '', description: '', is_active: true, sort_order: 0 }, edit: (row) => ({ name: row.name, description: row.description || '', is_active: row.is_active, sort_order: row.sort_order }),
    columns: [{ key: 'name', label: 'Category', render: (value) => <strong>{value}</strong> }, { key: 'public_player_count', label: 'Published players', render: (value) => value ?? 0 }, { key: 'is_active', label: 'Status', render: (value) => <Status value={value ? 'Active' : 'Inactive'} /> }, { key: 'updated_at', label: 'Updated', render: (value) => formatDate(value?.slice(0, 10)) }],
  },
  achievements: {
    title: 'Achievements', description: 'Record player milestones and make selected achievements visible publicly.', search: 'Search event names', statusLabel: 'Publication status',
    fields: [{ name: 'event_name', label: 'Name', required: true }, { name: 'description', label: 'Description', type: 'textarea', wide: true }, { name: 'image', label: 'Image', type: 'file', accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', wide: true }],
    blank: { event_name: '', description: '', image: '' },
    edit: (row) => ({ player_id: row.player?.id || '', event_name: row.event_name || row.title || '', description: row.description || '', image: row.image || '' }), image: 'image', extras: { player_id: 'players' },
    columns: [{ key: 'event_name', label: 'Achievement', render: (value, row) => <strong>{value || row.title || 'Player achievement'}</strong> }, { key: 'player', label: 'Player', render: (value) => value?.full_name || '—' }, { key: 'is_published', label: 'Status', render: (value) => <Status value={value ? 'Published' : 'Draft'} /> }],
  },
  tournaments: {
    title: 'Tournaments', description: 'Manage tournament names and posters. New tournaments are published automatically.', search: 'Search tournament names', statusLabel: 'Tournament status',
    fields: [{ name: 'name', label: 'Tournament name', required: true }, { name: 'poster', label: 'Tournament poster', type: 'file', accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', wide: true }],
    blank: { name: '', poster: '' },
    edit: (row) => ({ name: row.name, poster: row.poster || '' }), image: 'poster',
    columns: [{ key: 'poster', label: 'Poster', render: (value, row) => <div className="admin-person-cell"><AdminImage src={value} alt={`${row.name} poster`} fallback={<span className="admin-person-placeholder">03</span>} /><strong>{row.name}</strong></div> }, { key: 'created_at', label: 'Created', render: (value) => formatDate(value?.slice(0, 10)) }],
    statusValues: statusOptions.filter((option) => option.value !== 'cancelled').map((option) => option.value ? option : { ...option, label: 'All tournaments' }),
  },
}

export default function ResourcePage({ resource }) {
  const config = configs[resource]
  const notify = useToast()
  const [rows, setRows] = useState([])
  const [extras, setExtras] = useState({})
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [playerFilter, setPlayerFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [positionFilter, setPositionFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(null)
  const editorConfig = editor ? configs[editor.resource || resource] : config
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [deleting, setDeleting] = useState(null)
  const [reading, setReading] = useState(null)
  const [readBusy, setReadBusy] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [extraError, setExtraError] = useState('')
  const pageSize = 12

  const params = useMemo(() => {
    const values = { page, page_size: pageSize, search }
    if (resource === 'tournaments' && filter) values.status = filter
    else if (resource === 'categories' && filter) values.is_active = filter
    else if (filter) values.is_published = filter
    if (categoryFilter) values.category = categoryFilter
    if (playerFilter) values.player = playerFilter
    if (yearFilter) values.year = yearFilter
    if (positionFilter) values.position = positionFilter
    return values
  }, [resource, page, search, filter, categoryFilter, playerFilter, yearFilter, positionFilter])

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const response = await listAdminRecords(resource, params); setRows(response.results); setCount(response.count) }
    catch (requestError) { setError(requestError.response?.status === 403 ? 'Your staff account does not have permission to view these records.' : getApiError(requestError)) }
    finally { setLoading(false) }
  }, [resource, params])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!config.extras) return
    Promise.all(Object.entries(config.extras).map(async ([field, endpoint]) => [field, await listAllAdminRecords(endpoint)]))
      .then((results) => setExtras(Object.fromEntries(results)))
      .catch((requestError) => setExtraError(requestError.response?.status === 403 ? 'Your staff account needs view permission for player and category choices.' : getApiError(requestError)))
  }, [config])

  const options = useMemo(() => ({
    category_id: (extras.category_id || []).map((item) => ({ value: item.id, label: item.name })),
    player_id: (extras.player_id || []).map((item) => ({ value: item.id, label: item.full_name })),
  }), [extras])

  async function save(values) {
    setSaving(true); setFieldErrors({})
    try {
      const payload = { ...values }
      editorConfig.fields.filter((field) => field.type === 'file').forEach((field) => { if (!(payload[field.name] instanceof File)) delete payload[field.name] })
      if (payload.sort_order !== undefined) payload.sort_order = Number(payload.sort_order || 0)
      await saveAdminRecord(editor.resource || resource, editor.record?.slug || editor.record?.id, payload, { create: editor.create })
      notify(editor.create ? 'Record created successfully.' : 'Changes saved successfully.')
      setEditor(null); await load()
    } catch (requestError) {
      if (requestError.response?.status === 403) notify('Your staff account does not have permission to make this change.', 'error')
      else {
        const data = requestError.response?.data
        if (data && typeof data === 'object' && !data.detail) setFieldErrors(Object.fromEntries(Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : String(value)])))
        else setFieldErrors({ non_field_errors: getApiError(requestError) })
      }
    } finally { setSaving(false) }
  }

  async function remove() {
    setDeleteBusy(true)
    try { await deleteAdminRecord(resource, deleting.slug || deleting.id); notify('Record deleted successfully.'); setDeleting(null); await load() }
    catch (requestError) { setDeleting(null); notify(requestError.response?.status === 409 ? 'This record is still used by related data and cannot be deleted.' : requestError.response?.status === 403 ? 'Your staff account does not have permission to delete this record.' : getApiError(requestError), 'error') }
    finally { setDeleteBusy(false) }
  }

  async function readPlayer(row) {
    setReadBusy(true); setReading({ loading: true })
    try { setReading(await getAdminPlayer(row.slug)) }
    catch (requestError) { setReading(null); notify(requestError.response?.status === 403 ? 'Your staff account does not have permission to view player details.' : getApiError(requestError), 'error') }
    finally { setReadBusy(false) }
  }

  function startPlayerAchievement(player) {
    setReading(null)
    setFieldErrors({})
    setEditor({ create: true, resource: 'achievements', values: { ...configs.achievements.blank, player_id: String(player.id) } })
  }

  const filterOptions = resource === 'tournaments' ? config.statusValues : activeFilter
  return <div className="admin-resource-page">
    <PageHeading eyebrow="CONTENT MANAGEMENT" title={config.title} description={config.description} breadcrumbs={[config.title]} action={<AdminButton icon={Plus} onClick={() => { setFieldErrors({}); setEditor({ create: true, values: config.blank }) }}>Add {resource === 'categories' ? 'category' : resource === 'achievements' ? 'achievement' : resource === 'tournaments' ? 'tournament' : 'player'}</AdminButton>} />
    <section className="admin-panel admin-resource-panel"><div className="admin-table-toolbar"><SearchBox value={searchValue} onChange={setSearchValue} onSubmit={() => { setPage(1); setSearch(searchValue.trim()) }} placeholder={config.search} />
      {resource === 'players' && <label className="admin-toolbar-filter"><span>Category</span><select aria-label="Filter by category" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1) }}><option value="">All categories</option>{(extras.category_id || []).map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>}
      {resource === 'achievements' && <><label className="admin-toolbar-filter"><span>Player</span><select aria-label="Filter by player" value={playerFilter} onChange={(event) => { setPlayerFilter(event.target.value); setPage(1) }}><option value="">All players</option>{(extras.player_id || []).map((item) => <option key={item.id} value={item.slug}>{item.full_name}</option>)}</select></label><label className="admin-toolbar-filter"><span>Year</span><input aria-label="Filter by year" inputMode="numeric" value={yearFilter} onChange={(event) => { setYearFilter(event.target.value.replace(/\D/g, '').slice(0, 4)); setPage(1) }} /></label><label className="admin-toolbar-filter"><span>Position</span><input aria-label="Filter by position" value={positionFilter} onChange={(event) => { setPositionFilter(event.target.value); setPage(1) }} /></label></>}
      <label className="admin-toolbar-filter"><span>{config.statusLabel}</span><select aria-label={config.statusLabel} value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}>{filterOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label><span className="admin-record-count">{count} {count === 1 ? 'record' : 'records'}</span></div>
      {extraError && <div className="admin-inline-warning">{extraError}</div>}
      {loading ? <AdminLoading label={`Loading ${config.title.toLowerCase()}…`} /> : error ? <AdminError message={error} onRetry={load} /> : <><DataTable columns={config.columns} rows={rows} emptyTitle={`No ${config.title.toLowerCase()} found`} emptyMessage={search || filter ? 'Try changing the search or status filters.' : `Use “Add ${config.title.toLowerCase().replace(/s$/, '')}” to create the first record.`} actions={(row) => <>{resource === 'players' && <button className="admin-row-action" aria-label={`View ${row.full_name}`} onClick={() => readPlayer(row)} disabled={readBusy}><Eye size={15} /></button>}<button className="admin-row-action" aria-label={`Edit ${row.full_name || row.name || row.title}`} onClick={() => { setFieldErrors({}); setEditor({ create: false, record: row, values: config.edit(row) }) }}><Edit3 size={15} /></button><button className="admin-row-action danger" aria-label={`Delete ${row.full_name || row.name || row.title}`} onClick={() => setDeleting(row)}><Trash2 size={15} /></button></>} /><PaginationBar page={page} count={count} pageSize={pageSize} onChange={setPage} /></>}
    </section>
    {editor && <RecordModal title={`${editor.create ? 'Add' : 'Edit'} ${editor.resource === 'achievements' || resource === 'achievements' ? 'achievement' : resource === 'categories' ? 'category' : resource === 'tournaments' ? 'tournament' : 'player'}`} fields={editorConfig.fields} initialValues={editor.values} options={options} saving={saving} errors={fieldErrors} onClose={() => !saving && setEditor(null)} onSave={save} imageField={editorConfig.image} />}
    {deleting && <ConfirmDialog title={`Delete ${deleting.full_name || deleting.name || deleting.title}?`} description="This action is permanent. Related records may prevent deletion." busy={deleteBusy} onCancel={() => setDeleting(null)} onConfirm={remove} />}
    {reading?.loading ? <div className="admin-modal-backdrop"><div className="admin-modal"><AdminLoading label="Loading player details…" /></div></div> : reading && <PlayerDetails player={reading} onClose={() => setReading(null)} onAddAchievement={startPlayerAchievement} />}
  </div>
}

function Status({ value }) { return <span className={`admin-status status-${String(value).toLowerCase().replaceAll(' ', '-').replaceAll('_', '-')}`}>{value}</span> }

function PlayerDetails({ player, onClose, onAddAchievement }) {
  return <div className="admin-modal-backdrop"><section className="admin-modal player-details-modal" role="dialog" aria-modal="true" aria-labelledby="player-details-title"><header className="admin-modal-header"><div><p className="admin-eyebrow">PLAYER PROFILE</p><h2 id="player-details-title">{player.full_name}</h2></div><button className="admin-icon-button" aria-label="Close player details" onClick={onClose}>×</button></header><div className="player-details-body"><div className="player-details-top"><AdminImage src={player.profile_image} alt={`${player.full_name} portrait`} className="player-details-photo" fallback={<span className="player-details-placeholder">{player.full_name.slice(0, 1)}</span>} /><div><span className={`admin-status status-${player.is_published ? 'published' : 'draft'}`}>{player.is_published ? 'Published' : 'Draft'}</span><p>{player.category?.name || 'No category'} · {player.playing_discipline === 'both' ? 'Singles & doubles' : player.playing_discipline}</p></div></div><section className="player-details-bio"><header className="player-achievements-heading"><span>ACHIEVEMENTS ({player.achievements?.length || 0})</span><AdminButton icon={Plus} onClick={() => onAddAchievement(player)}>Add Achievement</AdminButton></header>{player.achievements?.length ? <div className="admin-activity-list">{player.achievements.map((achievement) => <div className="admin-activity-row" key={achievement.id}><span className="activity-icon"><Eye size={16} /></span><div><strong>{achievement.event_name || achievement.title || 'Player achievement'}</strong><small>{achievement.description || 'Achievement details not provided'}</small></div><span className={`admin-status status-${achievement.is_published ? 'published' : 'draft'}`}>{achievement.is_published ? 'Published' : 'Draft'}</span></div>)}</div> : <p>No achievements are linked to this player.</p>}</section></div></section></div>
}
