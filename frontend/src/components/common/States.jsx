import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowUpRight, Image as ImageIcon, LoaderCircle, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { resolveMediaUrl } from '../../api/client.js'

export function LoadingState({ label = 'Loading academy information…', cards = 0 }) {
  if (cards) {
    return <div className="card-grid loading-grid" aria-label={label} aria-busy="true">{Array.from({ length: cards }, (_, index) => <div className="skeleton-card" key={index} />)}</div>
  }
  return <div className="state-panel" role="status"><LoaderCircle className="spin" size={18} />{label}</div>
}

export function ErrorState({ message, onRetry }) {
  return <div className="state-panel state-error" role="alert"><AlertTriangle size={18} /><span>{message}</span>{onRetry && <button className="quiet-button" onClick={onRetry}><RefreshCw size={14} /> Try again</button>}</div>
}

export function EmptyState({ title = 'Nothing to show yet', message, actionTo, actionLabel }) {
  return <div className="empty-state"><span className="empty-mark"><ImageIcon size={21} /></span><h3>{title}</h3><p>{message}</p>{actionTo && <Link className="text-link" to={actionTo}>{actionLabel}<ArrowUpRight size={15} /></Link>}</div>
}

export function MediaImage({ src, alt, variant = 'player', label, className = '', loading = 'lazy', fetchPriority }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (!src || failed) return <MediaPlaceholder variant={variant} label={label} />
  return <img className={className} src={resolveMediaUrl(src)} alt={alt} loading={loading} fetchPriority={fetchPriority} decoding="async" onError={() => setFailed(true)} />
}

export function MediaPlaceholder({ variant = 'player', label }) {
  const glyph = variant === 'award' ? '✦' : variant === 'tournament' ? '03' : 'BBA'
  return <div className={`media-placeholder media-${variant}`} aria-label={label || 'Image coming soon'} role="img"><span>{glyph}</span><small>{label || 'IMAGE COMING SOON'}</small></div>
}

export function RetryButton({ onClick }) {
  return <button className="quiet-button" onClick={onClick}><RefreshCw size={14} /> Retry</button>
}
