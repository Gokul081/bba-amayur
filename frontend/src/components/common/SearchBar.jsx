import { Search, X } from 'lucide-react'

export default function SearchBar({ value, onChange, onSubmit, placeholder = 'Search…', label = 'Search' }) {
  return <form className="search-form" role="search" onSubmit={(event) => { event.preventDefault(); onSubmit?.() }}>
    <Search size={17} aria-hidden="true" />
    <label className="sr-only" htmlFor="directory-search">{label}</label>
    <input id="directory-search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    {value && <button type="button" className="clear-search" aria-label="Clear search" onClick={() => onChange('')}><X size={15} /></button>}
    <button type="submit" className="search-submit">Search</button>
  </form>
}
