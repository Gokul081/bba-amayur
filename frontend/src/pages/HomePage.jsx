import { useEffect } from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import academyLogo from '../assets/BBA Badminton Academy Logo.png'
import { listAchievements } from '../api/achievements.js'
import { listTournaments } from '../api/tournaments.js'
import AchievementCard from '../components/achievements/AchievementCard.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import { EmptyState, ErrorState, LoadingState, MediaImage } from '../components/common/States.jsx'
import TournamentCard from '../components/tournaments/TournamentCard.jsx'
import { useAcademy } from '../context/AcademyContext.jsx'
import useApiQuery from '../hooks/useApiQuery.js'
import { getApiError } from '../utils/format.js'

export default function HomePage() {
  const { data: academyResponse } = useAcademy()
  const academy = academyResponse?.academy
  const achievementState = useApiQuery('home-latest-achievements', (signal) => listAchievements({ page_size: 3 }, { signal }))
  const tournamentState = useApiQuery('home-upcoming-tournaments', (signal) => listTournaments({ status: 'upcoming', page_size: 2 }, { signal }))
  const achievementCount = achievementState.data?.count || 0
  const tournamentCount = tournamentState.data?.count || 0

  useEffect(() => {
    const sections = document.querySelectorAll('[data-home-reveal]')
    if (!sections.length) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      sections.forEach((section) => section.classList.add('is-revealed'))
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-revealed')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="home-page">
      <PageMeta title="Home" description="BBA AMAYUR Badminton Academy. Explore published players, achievements, tournaments and academy information." />
      <section className="hero section-wrap" aria-labelledby="home-hero-title">
        <div className="hero-copy">
          <div className="hero-brand-lockup">
            <img className="hero-logo" src={academyLogo} alt="BBA Badminton Academy original logo" width="500" height="500" fetchPriority="high" />
            <div className="hero-brand-copy">
              <h1 id="home-hero-title"><span>BBA</span><span>AMAYUR</span></h1>
              <p className="hero-academy-label">BADMINTON ACADEMY</p>
            </div>
          </div>
          <div className="hero-actions"><Link className="button button-primary" to="/players">Meet the players <ArrowUpRight size={17} /></Link><Link className="text-link" to="/achievements">See achievements <ArrowDownRight size={17} /></Link></div>
        </div>
        {academy?.hero_image ? <div className="hero-art hero-art-photo"><MediaImage className="hero-photo" src={academy.hero_image} alt="Homepage right-side hero photograph" variant="tournament" loading="eager" fetchPriority="high" /></div> : <div className="hero-art" aria-hidden="true">
          <div className="court court-back" /><div className="court court-front" />
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="shuttle-shape"><span /><i /><b /></div>
          <svg className="hero-trajectory" viewBox="0 0 520 360" preserveAspectRatio="none"><path d="M 24 310 C 160 310, 215 72, 482 52" /></svg>
        </div>}
      </section>

      <section id="association" className="association-section section-wrap home-reveal" data-home-reveal aria-labelledby="association-title">
        <div className="association-copy">
          <p className="eyebrow eyebrow-cyan"><span className="eyebrow-dot" /> THIS COURT IS ASSOCIATED WITH</p>
          <div className="association-name-lockup">
            <img className="association-logo" src="/images/vba-logo.png" alt="Valluvanad Badminton Association logo" width="160" height="160" />
            <h2 id="association-title">Valluvanad Badminton Association <span>(VBA)</span></h2>
          </div>
          <p className="association-description">This court is associated with the Valluvanad Badminton Association, abbreviated as VBA.</p>
        </div>
      </section>

      <section className="home-section section-wrap home-reveal" data-home-reveal>
        <SectionHeading eyebrow="ON THE CALENDAR" title="Upcoming tournaments" description="See the next events published by the academy." linkTo="/tournaments" linkLabel="Tournament calendar" accent="cyan" />
        {tournamentState.loading ? <LoadingState cards={2} label="Loading upcoming tournaments" /> : tournamentState.error ? <ErrorState message={getApiError(tournamentState.error, 'Tournament information is unavailable right now.')} /> : tournamentState.data.results.length ? <div className="card-grid tournament-grid">{tournamentState.data.results.map((tournament) => <TournamentCard key={tournament.id} tournament={tournament} />)}</div> : <EmptyState title="No upcoming tournaments listed" message="Check back for the next academy event." actionTo="/tournaments" actionLabel="View tournament calendar" />}
      </section>

      <section className="home-section achievements-home section-wrap home-reveal" data-home-reveal>
        <SectionHeading eyebrow="MOMENTS THAT MATTER" title="Achievements" description="Published milestones from the players’ badminton journeys." linkTo="/achievements" linkLabel="All achievements" accent="magenta" />
        {achievementState.loading ? <LoadingState cards={3} label="Loading achievements" /> : achievementState.error ? <ErrorState message={getApiError(achievementState.error, 'Achievements are unavailable right now.')} /> : achievementState.data.results.length ? <div className="card-grid achievement-grid">{achievementState.data.results.map((achievement, index) => <AchievementCard key={achievement.id} achievement={achievement} index={index} />)}</div> : <EmptyState title="Achievements will appear here" message="There are no published achievements yet." actionTo="/achievements" actionLabel="Open achievement gallery" />}
      </section>

      {(achievementCount > 0 || tournamentCount > 0) && <section className="home-highlights section-wrap home-reveal" data-home-reveal aria-label="Published academy content counts"><p className="eyebrow"><span className="eyebrow-dot" /> PUBLISHED BY THE ACADEMY</p><div className="highlight-stats">{achievementCount > 0 && <div><strong>{achievementCount}</strong><span>achievements</span></div>}{tournamentCount > 0 && <div><strong>{tournamentCount}</strong><span>upcoming tournaments</span></div>}</div></section>}
      <section className="home-contact section-wrap home-reveal" data-home-reveal><div><p className="eyebrow eyebrow-cyan"><span className="eyebrow-dot" /> START A CONVERSATION</p><h2>Have a question<br />about the academy?</h2></div><Link className="button button-outline" to="/contact">Contact BBA AMAYUR <ArrowUpRight size={16} /></Link></section>
    </div>
  )
}
