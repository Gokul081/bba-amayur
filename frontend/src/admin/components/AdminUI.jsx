import { useEffect, useId, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, LoaderCircle, RefreshCw, Search, ShieldAlert, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { resolveMediaUrl } from '../../api/client.js'

export function PageHeading({ eyebrow = 'ADMINISTRATION', title, description, action, breadcrumbs = [] }) {
  return <div className="admin-page-heading">
    <div className="admin-breadcrumbs"><Link to="/admin/dashboard">Workspace</Link>{breadcrumbs.map((part) => <span key={part}><ChevronRight size={13} />{part}</span>)}</div>
    <div className="admin-heading-row"><div><p className="admin-eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="admin-page-description">{description}</p>}</div>{action}</div>
  </div>
}

export function AdminButton({ children, variant = 'primary', icon: Icon, disabled, type = 'button', ...props }) {
  return <button type={type} className={`admin-button ${variant}`} disabled={disabled} {...props}>{Icon && <Icon size={16} />}{children}</button>
}

export function AdminNotice({ children, tone = 'error' }) {
  return <div className={`admin-notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}><ShieldAlert size={18} /><span>{children}</span></div>
}

export function AdminLoading({ label = 'Loading records…' }) {
  return <div className="admin-loading" role="status"><LoaderCircle size={20} className="admin-spin" />{label}</div>
}

export function AdminError({ message, onRetry }) {
  return <div className="admin-empty admin-error"><ShieldAlert size={23} /><h3>We couldn’t load this view</h3><p>{message}</p>{onRetry && <AdminButton variant="outline" icon={RefreshCw} onClick={onRetry}>Try again</AdminButton>}</div>
}

export function AdminImage({ src, alt = '', className = '', fallback }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (!src || failed) return fallback || <span className="admin-image-unavailable">Image unavailable</span>
  return <img className={className} src={resolveMediaUrl(src)} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />
}

export function SearchBox({ value, onChange, onSubmit, placeholder = 'Search records' }) {
  return <form className="admin-search" onSubmit={(event) => { event.preventDefault(); onSubmit?.() }}><Search size={17} /><label className="sr-only" htmlFor="admin-search-input">{placeholder}</label><input id="admin-search-input" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /><button type="submit">Search</button></form>
}

export function DataTable({ columns, rows, rowKey = 'id', actions, emptyTitle = 'No records yet', emptyMessage = 'Create a record to get started.' }) {
  if (!rows.length) return <div className="admin-empty"><span className="admin-empty-icon"><Search size={19} /></span><h3>{emptyTitle}</h3><p>{emptyMessage}</p></div>
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{columns.map((col) => <th key={col.key}>{col.label}</th>)}{actions && <th><span className="sr-only">Actions</span></th>}</tr></thead><tbody>{rows.map((row) => <tr key={row[rowKey]}>{columns.map((col) => <td key={col.key} data-label={col.label}>{col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}</td>)}{actions && <td className="admin-row-actions" data-label="Actions">{actions(row)}</td>}</tr>)}</tbody></table></div>
}

export function PaginationBar({ page, count, pageSize, onChange }) {
  const pageCount = Math.max(1, Math.ceil(count / pageSize))
  return <div className="admin-pagination"><span>Showing {count ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, count)} of {count}</span><div><button aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)}><ArrowLeft size={15} /></button><span>Page {page} of {pageCount}</span><button aria-label="Next page" disabled={page >= pageCount} onClick={() => onChange(page + 1)}><ArrowRight size={15} /></button></div></div>
}

export function FormField({ field, value, onChange, error, options = [] }) {
  const id = useId()
  const common = { id, name: field.name, value: value ?? '', onChange: (event) => onChange(field.name, event.target.value), required: field.required, disabled: field.disabled, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined }
  return <label className={`admin-form-field ${field.wide ? 'wide' : ''}`} htmlFor={id}><span>{field.label}{field.required && <i> *</i>}</span>
    {field.type === 'textarea' ? <textarea {...common} rows={field.rows || 4} placeholder={field.placeholder} />
      : field.type === 'select' ? <select {...common}><option value="">{field.placeholder || 'Select an option'}</option>{options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select>
        : field.type === 'checkbox' ? <span className="admin-switch"><input id={id} name={field.name} type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(field.name, event.target.checked)} /><i /><small>{value ? 'Enabled' : 'Disabled'}</small></span>
          : field.type === 'file' ? <input {...common} type="file" accept={field.accept || 'image/*'} value="" onChange={(event) => onChange(field.name, event.target.files?.[0] || null)} />
            : <input {...common} type={field.type || 'text'} placeholder={field.placeholder} min={field.min} maxLength={field.maxLength} />}
    {error && <small className="admin-field-error" id={`${id}-error`}>{error}</small>}{field.hint && <small className="admin-field-hint">{field.hint}</small>}
  </label>
}

export function RecordModal({ title, fields, initialValues = {}, options = {}, saving, errors = {}, onClose, onSave, imageField }) {
  const [values, setValues] = useState(() => ({ ...initialValues }))
  const preview = imageField && values[imageField]
  const [previewUrl, setPreviewUrl] = useState('')
  useEffect(() => {
    if (!(preview instanceof File)) { setPreviewUrl(preview || ''); return undefined }
    const reader = new FileReader()
    reader.onload = () => setPreviewUrl(String(reader.result || ''))
    reader.readAsDataURL(preview)
    return () => reader.abort()
  }, [preview])
  const update = (name, value) => setValues((current) => ({ ...current, [name]: value }))
  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
    <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <header className="admin-modal-header"><div><p className="admin-eyebrow">RECORD DETAILS</p><h2 id="admin-modal-title">{title}</h2></div><button className="admin-icon-button" aria-label="Close form" disabled={saving} onClick={onClose}><X size={18} /></button></header>
      <form onSubmit={(event) => { event.preventDefault(); onSave(values) }}>
        <div className="admin-form-grid">
          {fields.map((field) => <div className="admin-field-wrap" key={field.name}><FormField field={field} value={values[field.name]} onChange={update} error={errors[field.name]} options={options[field.name] || field.options || []} />
            {field.type === 'file' && values[field.name] && previewUrl && <div className="admin-image-preview"><AdminImage src={previewUrl} alt={`${field.label} preview`} fallback={<span className="admin-image-unavailable">Preview unavailable</span>} /><span>Selected image preview</span></div>}
          </div>)}
        </div>
        {errors.non_field_errors && <AdminNotice>{errors.non_field_errors}</AdminNotice>}
        <div className="admin-modal-actions"><AdminButton variant="outline" disabled={saving} onClick={onClose}>Cancel</AdminButton><AdminButton type="submit" disabled={saving}>{saving && <LoaderCircle className="admin-spin" size={16} />}{saving ? 'Saving…' : 'Save changes'}</AdminButton></div>
      </form>
    </section>
  </div>
}

export function ConfirmDialog({ title = 'Delete this record?', description, busy, onCancel, onConfirm, cancelLabel = 'Keep record', confirmLabel = 'Delete record', busyLabel = 'Deleting…' }) {
  return <div className="admin-modal-backdrop" role="presentation"><section className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description"><div className="admin-confirm-icon"><ShieldAlert size={21} /></div><h2 id="confirm-title">{title}</h2><p id="confirm-description">{description}</p><div className="admin-modal-actions"><AdminButton variant="outline" disabled={busy} onClick={onCancel}>{cancelLabel}</AdminButton><AdminButton variant="danger" disabled={busy} onClick={onConfirm}>{busy ? busyLabel : confirmLabel}</AdminButton></div></section></div>
}
