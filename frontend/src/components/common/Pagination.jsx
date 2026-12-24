import { ArrowLeft, ArrowRight } from 'lucide-react'

export default function Pagination({ page, count, pageSize, hasNext, hasPrevious, onPageChange }) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (pages <= 1) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="pagination-button" disabled={!hasPrevious} onClick={() => onPageChange(page - 1)}><ArrowLeft size={15} /> Previous</button>
      <span>Page <b>{page}</b> of {pages}</span>
      <button className="pagination-button" disabled={!hasNext} onClick={() => onPageChange(page + 1)}>Next <ArrowRight size={15} /></button>
    </nav>
  )
}
