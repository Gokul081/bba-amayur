import { ArrowUpRight, Target, Trophy, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import AcademyContacts from '../components/common/AcademyContacts.jsx'
import PageIntro from '../components/common/PageIntro.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx'
import { useAcademy } from '../context/AcademyContext.jsx'
import { getApiError } from '../utils/format.js'

export default function AboutPage() {
  const state = useAcademy()
  const academy = state.data?.academy
  return <div className="page-shell about-page">
    <PageMeta title="About the academy" description="Learn about BBA AMAYUR Badminton Academy and find its published contact details." />
    <PageIntro eyebrow="ABOUT BBA AMAYUR" title={<>The game is<br /><em>always growing.</em></>} description={academy?.tagline || 'A badminton academy, built around the game.'} accent="cyan" />
    <section className="about-story section-wrap"><div className="about-story-mark"><span>BA</span><i /><span>AMAYUR</span></div><div className="about-story-copy"><p className="eyebrow"><span className="eyebrow-dot" /> OUR ACADEMY</p>{state.loading ? <LoadingState label="Loading academy information" /> : state.error ? <ErrorState message={getApiError(state.error, 'Academy information is unavailable right now.')} /> : academy ? <><h2>{academy.academy_name}</h2><p>{academy.about_description || 'The academy has not added its public introduction yet.'}</p></> : <><h2>Built around the next point.</h2><p>Public academy information has not been configured yet. When it is published, you’ll find the academy story and contact details here.</p></>}</div></section>
    <section className="about-pillars section-wrap"><div className="pillar-card"><span><Target size={19} /></span><p className="card-kicker">THE WORK</p><h3>Every rally begins with a choice.</h3><p>The academy’s public information will share its approach as it is published.</p></div><div className="pillar-card"><span><UsersRound size={19} /></span><p className="card-kicker">THE PEOPLE</p><h3>Player stories, in their own time.</h3><p>Only player profiles made public by academy administrators appear on the site.</p></div><div className="pillar-card"><span><Trophy size={19} /></span><p className="card-kicker">THE JOURNEY</p><h3>Milestones worth remembering.</h3><p>Published achievements and tournament dates are supplied through the academy’s records.</p></div></section>
    <section className="about-contact section-wrap"><div><p className="eyebrow eyebrow-magenta"><span className="eyebrow-dot" /> KEEP IN TOUCH</p><h2>Find your<br />way to the court.</h2></div><div><AcademyContacts academy={academy} /><Link className="text-link" to="/contact">Send an enquiry <ArrowUpRight size={15} /></Link></div></section>
    {!state.loading && !state.error && !academy && <section className="about-empty section-wrap"><EmptyState title="Academy details are not published yet" message="Check back later, or send a message through the contact form." actionTo="/contact" actionLabel="Contact BBA AMAYUR" /></section>}
  </div>
}
