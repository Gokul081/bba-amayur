import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './App.jsx'

const apiMocks = vi.hoisted(() => ({
  getAcademy: vi.fn(),
  listPlayers: vi.fn(),
  getPlayer: vi.fn(),
  listAllPlayers: vi.fn(),
  listAllCategories: vi.fn(),
  listAchievements: vi.fn(),
  listTournaments: vi.fn(),
  submitContact: vi.fn(),
}))

vi.mock('./api/academy.js', () => ({ getAcademy: apiMocks.getAcademy }))
vi.mock('./api/players.js', () => ({ listPlayers: apiMocks.listPlayers, getPlayer: apiMocks.getPlayer, listAllPlayers: apiMocks.listAllPlayers }))
vi.mock('./api/categories.js', () => ({ listAllCategories: apiMocks.listAllCategories }))
vi.mock('./api/achievements.js', () => ({ listAchievements: apiMocks.listAchievements }))
vi.mock('./api/tournaments.js', () => ({ listTournaments: apiMocks.listTournaments }))
vi.mock('./api/contact.js', () => ({ submitContact: apiMocks.submitContact }))

const emptyPage = { count: 0, next: null, previous: null, results: [] }

function renderRoute(route = '/') {
  return render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>)
}

beforeEach(() => {
  vi.clearAllMocks()
  apiMocks.getAcademy.mockResolvedValue({ configured: false, academy: null })
  apiMocks.listPlayers.mockResolvedValue(emptyPage)
  apiMocks.getPlayer.mockResolvedValue({
    id: 1, full_name: 'Riya Example', slug: 'riya-example', category: { id: 2, name: 'Open' },
    profile_image: '/media/players/riya.webp', biography: '', playing_discipline: 'singles',
    achievements: [{ id: 7, title: 'Published milestone', player: { id: 1, full_name: 'Riya Example', slug: 'riya-example' }, position: 'Winner', is_published: true }],
  })
  apiMocks.listAllPlayers.mockResolvedValue([])
  apiMocks.listAllCategories.mockResolvedValue([])
  apiMocks.listAchievements.mockResolvedValue(emptyPage)
  apiMocks.listTournaments.mockResolvedValue(emptyPage)
  apiMocks.submitContact.mockResolvedValue({ detail: 'Your message has been received.' })
})

describe('public routes and empty states', () => {
  it('shows the newest-first tournament response on the homepage without re-sorting it', async () => {
    apiMocks.listTournaments.mockResolvedValue({ count: 2, next: null, previous: null, results: [
      { id: 2, name: 'Recent Open', slug: 'recent-open', poster: null, event_status: 'unscheduled' },
      { id: 1, name: 'Earlier Open', slug: 'earlier-open', poster: null, event_status: 'unscheduled' },
    ] })
    renderRoute('/')
    const newest = await screen.findByRole('heading', { name: 'Recent Open' })
    const earlier = screen.getByRole('heading', { name: 'Earlier Open' })
    expect(newest.compareDocumentPosition(earlier) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(apiMocks.listTournaments).toHaveBeenCalledWith(expect.objectContaining({ status: 'upcoming', page_size: 2 }), expect.any(Object))
  })

  it('opens mobile navigation and closes it with Escape or after navigation', async () => {
    const visitor = userEvent.setup()
    renderRoute('/')
    const toggle = screen.getByRole('button', { name: 'Open navigation' })
    await visitor.click(toggle)
    expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true')
    await visitor.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
    await visitor.click(screen.getByRole('button', { name: 'Open navigation' }))
    await visitor.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Players' }))
    expect(await screen.findByRole('heading', { name: /the people/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
  })

  it.each([
    ['/', /^BBA AMAYUR$/i],
    ['/players', /the people/i],
    ['/achievements', /earned on/i],
    ['/tournaments', /meet the/i],
    ['/about', /the game is/i],
    ['/contact', /start a/i],
    ['/unknown-route', /missed the line/i],
  ])('renders the public page at %s', async (route, heading) => {
    renderRoute(route)
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
  })

  it('shows database-driven upcoming tournaments and achievements without sample content', async () => {
    renderRoute('/')
    expect(screen.getByRole('heading', { name: 'BBA AMAYUR' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'BBA Badminton Academy original logo' })).toHaveAttribute('fetchpriority', 'high')
    const hero = screen.getByRole('region', { name: 'BBA AMAYUR' })
    expect(within(hero).getByText('BADMINTON ACADEMY')).toBeInTheDocument()
    expect(screen.queryByText(/make the next point/i)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /meet the players/i })).toHaveAttribute('href', '/players')
    expect(screen.getByRole('link', { name: /see achievements/i })).toHaveAttribute('href', '/achievements')
    expect(screen.getByText('THIS COURT IS ASSOCIATED WITH')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Valluvanad Badminton Association \(VBA\)/i })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Valluvanad Badminton Association logo' })).toHaveAttribute('src', '/images/vba-logo.png')
    expect(await screen.findByText('Achievements will appear here')).toBeInTheDocument()
    expect(await screen.findByText('No upcoming tournaments listed')).toBeInTheDocument()
    expect(document.querySelector('.hero-trajectory')).toBeInTheDocument()
    expect(screen.queryByText(/champion|academy record/i)).not.toBeInTheDocument()
    expect(apiMocks.listPlayers).not.toHaveBeenCalled()
  })

  it('uses the configured academy hero image instead of decorative badminton artwork', async () => {
    apiMocks.getAcademy.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: 'http://localhost:8000/media/academy/hero/training.webp' } })
    renderRoute('/')
    const heroImage = await screen.findByRole('img', { name: 'Homepage right-side hero photograph' })
    expect(heroImage).toHaveAttribute('src', 'http://localhost:8000/media/academy/hero/training.webp')
    expect(heroImage).toHaveAttribute('fetchpriority', 'high')
    expect(heroImage).toHaveClass('hero-photo')
    expect(heroImage.parentElement).toHaveClass('hero-art-photo')
    expect(document.querySelector('.hero-trajectory')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'BBA AMAYUR', exact: true })).toBeInTheDocument()
  })

  it('restores the animated hero illustration when the configured image is cleared', async () => {
    apiMocks.getAcademy.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: null } })
    renderRoute('/')
    expect(await screen.findByRole('heading', { name: 'BBA AMAYUR', exact: true })).toBeInTheDocument()
    expect(document.querySelector('.hero-trajectory')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Homepage right-side hero photograph' })).not.toBeInTheDocument()
  })
})

describe('directory and player profile', () => {
  it('does not show missing dates or venue details for an undated tournament', async () => {
    apiMocks.listTournaments.mockResolvedValue({ count: 1, next: null, previous: null, results: [
      { id: 19, name: 'Name Only Open', slug: 'name-only-open', poster: null, venue: 'Legacy hall', location: 'Old town', start_date: null, end_date: null, event_status: 'unscheduled' },
    ] })
    renderRoute('/tournaments')
    expect(await screen.findByRole('heading', { name: 'Name Only Open' })).toBeInTheDocument()
    expect(screen.queryByText('Legacy hall')).not.toBeInTheDocument()
    expect(screen.queryByText('Old town')).not.toBeInTheDocument()
    expect(screen.queryByText('Invalid Date')).not.toBeInTheDocument()
  })

  it('applies player search and category filters through the API service', async () => {
    const user = userEvent.setup()
    apiMocks.listAllCategories.mockResolvedValue([{ id: 2, name: 'Open', slug: 'open' }])
    renderRoute('/players')
    const search = await screen.findByRole('textbox', { name: 'Search players' })
    await user.type(search, 'Riya')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by category' }), 'open')
    await waitFor(() => expect(apiMocks.listPlayers).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'Riya', category: 'open', page: 1 }), expect.any(Object),
    ))
  })

  it('renders published players as name links without profile photos in the directory', async () => {
    apiMocks.listPlayers.mockResolvedValueOnce({
      count: 1, next: null, previous: null,
      results: [{ id: 12, full_name: 'Published Integration Player', slug: 'published-integration-player', category: { name: 'P' }, profile_image: '/media/players/integration-player.png', playing_discipline: 'singles', is_published: true }],
    })
    renderRoute('/players')
    expect(await screen.findByRole('link', { name: 'Published Integration Player' })).toHaveAttribute('href', '/players/published-integration-player')
    expect(screen.getByText('P')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Published Integration Player portrait' })).not.toBeInTheDocument()
  })

  it('renders a published profile photo and its achievement', async () => {
    apiMocks.getPlayer.mockResolvedValueOnce({
      id: 1, full_name: 'Riya Example', slug: 'riya-example', category: { id: 2, name: 'Open' },
      profile_image: '/media/players/riya.webp', playing_discipline: 'singles',
      achievements: [{ id: 7, title: 'Published milestone', player: { id: 1, full_name: 'Riya Example', slug: 'riya-example' }, position: 'Winner', is_published: true }],
    })
    renderRoute('/players/riya-example')
    expect(await screen.findByRole('heading', { name: 'Riya Example' })).toBeInTheDocument()
    expect(screen.queryByText('The academy has not added a biography for this player yet.')).not.toBeInTheDocument()
    expect(screen.getByText('Published milestone')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Riya Example portrait' })).toHaveAttribute('src', 'http://localhost:8000/media/players/riya.webp')
    expect(apiMocks.getPlayer).toHaveBeenCalledWith('riya-example', expect.any(Object))
  })

  it('handles an invalid player slug', async () => {
    apiMocks.getPlayer.mockRejectedValueOnce({ response: { status: 404, data: { detail: 'Not found.' } } })
    renderRoute('/players/not-published')
    expect(await screen.findByText('This player profile is unavailable or has not been published.')).toBeInTheDocument()
  })

  it('uses backend pagination for the player directory', async () => {
    const user = userEvent.setup()
    apiMocks.listPlayers.mockImplementation(async (params) => ({
      count: 13, next: params.page < 2 ? '?page=2' : null, previous: params.page > 1 ? '?page=1' : null,
      results: [{ id: params.page, full_name: `Page ${params.page}`, slug: `page-${params.page}`, category: { name: 'Open' }, playing_discipline: 'singles' }],
    }))
    renderRoute('/players')
    expect(await screen.findByRole('link', { name: 'Page 1' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(await screen.findByRole('link', { name: 'Page 2' })).toBeInTheDocument()
  })

  it('applies achievement player, year, position and search filters', async () => {
    const user = userEvent.setup()
    apiMocks.listAllPlayers.mockResolvedValue([{ id: 1, slug: 'riya-example', full_name: 'Riya Example' }])
    renderRoute('/achievements')
    await screen.findByRole('option', { name: 'Riya Example' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by player' }), 'riya-example')
    await user.type(screen.getByRole('textbox', { name: /title or event/i }), 'final')
    await user.type(screen.getByRole('textbox', { name: /year/i }), '2026')
    await user.type(screen.getByRole('textbox', { name: /position/i }), 'winner')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))
    await waitFor(() => expect(apiMocks.listAchievements).toHaveBeenCalledWith(
      expect.objectContaining({ player: 'riya-example', search: 'final', year: '2026', position: 'winner', page: 1 }), expect.any(Object),
    ))
  })

  it('uses the backend calculated tournament status filter', async () => {
    const user = userEvent.setup()
    renderRoute('/tournaments')
    await screen.findByRole('button', { name: 'Completed' })
    await user.click(screen.getByRole('button', { name: 'Completed' }))
    await waitFor(() => expect(apiMocks.listTournaments).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'completed' }), expect.any(Object),
    ))
  })

  it('renders configured academy details from the settings endpoint', async () => {
    apiMocks.getAcademy.mockResolvedValue({ configured: true, academy: {
      academy_name: 'BBA AMAYUR', tagline: 'Configured tagline', about_description: 'Published public description.',
      contact_email: 'academy@example.com', contact_number: '', address: '', instagram_url: '', facebook_url: '', youtube_url: '',
    } })
    renderRoute('/about')
    expect(await screen.findByText('Published public description.')).toBeInTheDocument()
    const emailLinks = await screen.findAllByRole('link', { name: 'academy@example.com' })
    expect(emailLinks).toHaveLength(2)
    emailLinks.forEach((link) => expect(link).toHaveAttribute('href', 'mailto:academy@example.com'))
  })
})

describe('public forms and controls', () => {
  it('opens and closes the mobile navigation with an accessible state', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    const toggle = screen.getByRole('button', { name: 'Open navigation' })
    await user.click(toggle)
    expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true')
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    await user.click(within(navigation).getByRole('link', { name: 'Players' }))
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('submits a contact enquiry and shows a success message without echoing message text', async () => {
    const user = userEvent.setup()
    renderRoute('/contact')
    await user.type(await screen.findByRole('textbox', { name: /name/i }), 'Visitor')
    await user.type(screen.getByRole('textbox', { name: /email/i }), 'visitor@example.com')
    await user.type(screen.getByRole('textbox', { name: /subject/i }), 'Training enquiry')
    await user.type(screen.getByRole('textbox', { name: /message/i }), 'Please share the public details.')
    await user.click(screen.getByRole('button', { name: /send enquiry/i }))
    expect(await screen.findByRole('status')).toHaveTextContent('Your message has been received.')
    expect(apiMocks.submitContact).toHaveBeenCalledWith({
      name: 'Visitor', email: 'visitor@example.com', subject: 'Training enquiry', message: 'Please share the public details.',
    })
    expect(screen.queryByText('Please share the public details.')).not.toBeInTheDocument()
  })

  it('displays server validation errors for contact submissions', async () => {
    const user = userEvent.setup()
    apiMocks.submitContact.mockRejectedValueOnce({ response: { data: { email: ['Enter a valid email address.'] } } })
    renderRoute('/contact')
    await user.type(await screen.findByRole('textbox', { name: /name/i }), 'Visitor')
    await user.type(screen.getByRole('textbox', { name: /email/i }), 'visitor@example.com')
    await user.type(screen.getByRole('textbox', { name: /subject/i }), 'Question')
    await user.type(screen.getByRole('textbox', { name: /message/i }), 'A message')
    await user.click(screen.getByRole('button', { name: /send enquiry/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email address.')
  })
})
