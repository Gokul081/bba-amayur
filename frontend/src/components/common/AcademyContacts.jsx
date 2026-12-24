import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react'

export default function AcademyContacts({ academy, compact = false }) {
  if (!academy) return <p className="empty-contact-note">Academy contact details have not been published yet.</p>
  const social = [['Instagram', academy.instagram_url], ['Facebook', academy.facebook_url], ['YouTube', academy.youtube_url]].filter(([, url]) => url)
  const details = [
    academy.contact_email && { icon: Mail, label: academy.contact_email, href: `mailto:${academy.contact_email}` },
    academy.contact_number && { icon: Phone, label: academy.contact_number, href: `tel:${academy.contact_number}` },
    academy.address && { icon: MapPin, label: academy.address, href: academy.location_url || null },
  ].filter(Boolean)
  if (!details.length && !social.length && !academy.location_url) return <p className="empty-contact-note">Academy contact details have not been published yet.</p>
  return <div className={`academy-contacts ${compact ? 'contacts-compact' : ''}`}>
    {details.map(({ icon: Icon, label, href }) => <div className="academy-contact-row" key={label}><Icon size={17} /><span>{href ? <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined}>{label}{href.startsWith('http') && <ArrowUpRight size={13} />}</a> : label}</span></div>)}
    {social.length > 0 && <div className="social-links">{social.map(([label, href]) => <a key={label} href={href} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={14} /></a>)}</div>}
    {academy.whatsapp_number && <a className="text-link" href={`https://wa.me/${academy.whatsapp_number.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp the academy <ArrowUpRight size={15} /></a>}
  </div>
}
