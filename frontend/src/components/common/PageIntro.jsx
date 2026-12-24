export default function PageIntro({ eyebrow, title, description, accent = 'orange' }) {
  return <section className="page-intro section-wrap"><p className={`eyebrow eyebrow-${accent}`}><span className="eyebrow-dot" />{eyebrow}</p><h1>{title}</h1>{description && <p className="page-intro-description">{description}</p>}</section>
}
