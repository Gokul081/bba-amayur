import { useCallback, useEffect, useState } from 'react'
import { Eye, MessageSquareText } from 'lucide-react'
import { listAdminRecords, saveAdminRecord } from '../../api/admin.js'
import { formatDate, getApiError } from '../../utils/format.js'
import { AdminButton, AdminError, AdminLoading, DataTable, FormField, PageHeading, PaginationBar, SearchBox } from '../components/AdminUI.jsx'
import { useToast } from '../components/Toast.jsx'

const states = [{ value: '', label: 'All statuses' }, { value: 'new', label: 'New' }, { value: 'in_progress', label: 'In progress' }, { value: 'resolved', label: 'Resolved' }]
const statusOptions = states.slice(1).map(({ value, label }) => ({ value, label }))

export default function EnquiriesPage() {
  const [items, setItems] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('')
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const notify = useToast()
  const pageSize = 12

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await listAdminRecords('enquiries', { page, page_size: pageSize, search, status: filter, ordering: '-created_at' })
      setItems(result.results); setCount(result.count)
    } catch (requestError) {
      setError(requestError.response?.status === 403 ? 'Your staff account needs enquiry view permission to open the inbox.' : getApiError(requestError))
    } finally { setLoading(false) }
  }, [page, search, filter])
  useEffect(() => { load() }, [load])

  async function saveStatus() {
    if (!selected || !status) return
    setSaving(true)
    try { const updated = await saveAdminRecord('enquiries', selected.id, { status }); setSelected((current) => ({ ...current, ...updated })); notify('Enquiry status updated.'); await load() }
    catch (requestError) { notify(requestError.response?.status === 403 ? 'Your account needs enquiry change permission to update status.' : getApiError(requestError), 'error') }
    finally { setSaving(false) }
  }

  return <div className="admin-enquiries-page"><PageHeading eyebrow="CONTACT INBOX" title="Enquiries" description="Review messages received through the public contact form and track their progress." breadcrumbs={['Enquiries']} />
    <section className="admin-panel admin-resource-panel"><div className="admin-table-toolbar"><SearchBox value={searchValue} onChange={setSearchValue} onSubmit={() => { setPage(1); setSearch(searchValue.trim()) }} placeholder="Search name, email or subject" /><label className="admin-toolbar-filter"><span>Status</span><select aria-label="Enquiry status" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}>{states.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><span className="admin-record-count">{count} enquiries</span></div>
      {loading ? <AdminLoading label="Loading enquiries…" /> : error ? <AdminError message={error} onRetry={load} /> : <><DataTable columns={[{ key: 'name', label: 'Sender', render: (value, row) => <div className="admin-sender-cell"><strong>{value}</strong><small>{row.email}</small></div> }, { key: 'subject', label: 'Subject', render: (value) => <strong>{value}</strong> }, { key: 'created_at', label: 'Received', render: (value) => formatDate(value?.slice(0, 10)) }, { key: 'status', label: 'Status', render: (value) => <span className={`admin-status status-${value.replaceAll('_', '-')}`}>{value.replaceAll('_', ' ')}</span> }]} rows={items} emptyTitle="Your inbox is clear" emptyMessage={search || filter ? 'No enquiries match these filters.' : 'Messages submitted through the public contact form will appear here.'} actions={(item) => <button className="admin-row-action" aria-label={`Read enquiry from ${item.name}`} onClick={() => { setSelected(item); setStatus(item.status) }}><Eye size={16} /></button>} /><PaginationBar page={page} count={count} pageSize={pageSize} onChange={setPage} /></>}
    </section>
    {selected && <div className="admin-modal-backdrop"><section className="admin-modal enquiry-modal" role="dialog" aria-modal="true" aria-labelledby="enquiry-title"><header className="admin-modal-header"><div><p className="admin-eyebrow">INCOMING MESSAGE · {formatDate(selected.created_at?.slice(0, 10))}</p><h2 id="enquiry-title">{selected.subject}</h2></div><button className="admin-icon-button" aria-label="Close enquiry" onClick={() => setSelected(null)}>×</button></header><div className="enquiry-sender"><span className="admin-person-placeholder">{selected.name?.slice(0, 1)}</span><div><strong>{selected.name}</strong><a href={`mailto:${selected.email}`}>{selected.email}</a></div></div><div className="enquiry-message"><span>MESSAGE</span><p>{selected.message}</p></div><div className="enquiry-status-row"><FormField field={{ name: 'status', label: 'Update status', type: 'select' }} value={status} onChange={(key, value) => setStatus(value)} options={statusOptions} /><AdminButton icon={MessageSquareText} disabled={saving || status === selected.status} onClick={saveStatus}>{saving ? 'Updating…' : 'Update status'}</AdminButton></div></section></div>}
  </div>
}
