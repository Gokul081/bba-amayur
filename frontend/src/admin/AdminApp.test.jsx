import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.jsx'

const services = vi.hoisted(() => ({
  getCurrentAdmin: vi.fn(), loginAdmin: vi.fn(), logoutAdmin: vi.fn(), getDashboardSummary: vi.fn(),
  listAdminRecords: vi.fn(), listAllAdminRecords: vi.fn(), saveAdminRecord: vi.fn(), deleteAdminRecord: vi.fn(), getAdminPlayer: vi.fn(),
  getAcademy: vi.fn(), saveAcademySettings: vi.fn(),
}))

vi.mock('../api/admin.js', () => ({
  getCurrentAdmin: services.getCurrentAdmin,
  loginAdmin: services.loginAdmin,
  logoutAdmin: services.logoutAdmin,
  getDashboardSummary: services.getDashboardSummary,
  listAdminRecords: services.listAdminRecords,
  listAllAdminRecords: services.listAllAdminRecords,
  saveAdminRecord: services.saveAdminRecord,
  deleteAdminRecord: services.deleteAdminRecord,
  getAdminPlayer: services.getAdminPlayer,
  saveAcademySettings: services.saveAcademySettings,
}))
vi.mock('../api/academy.js', () => ({ getAcademy: services.getAcademy }))

const user = { id: 8, username: 'coach', first_name: 'Academy', email: 'coach@example.com' }
const page = { count: 0, next: null, previous: null, results: [] }
const dashboard = { statistics: { total_players: 0, published_players: 0, categories: 0, achievements: 0, upcoming_tournaments: 0, new_enquiries: 0 }, recent_players: [], recent_achievements: [], upcoming_tournaments: [], recent_enquiries: [] }

function renderAdmin(path = '/admin/dashboard') {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
}

beforeEach(() => {
  vi.clearAllMocks()
  services.getCurrentAdmin.mockResolvedValue(user)
  services.loginAdmin.mockResolvedValue(user)
  services.logoutAdmin.mockResolvedValue({ detail: 'Logged out.' })
  services.getDashboardSummary.mockResolvedValue(dashboard)
  services.listAdminRecords.mockImplementation(async (resource) => {
    if (resource === 'categories') return { ...page, results: [{ id: 4, name: 'Junior', is_active: true }] }
    if (resource === 'players') return { ...page, results: [{ id: 11, full_name: 'Test Player', slug: 'test-player', category: { id: 4, name: 'Junior' }, playing_discipline: 'singles', is_published: false }] }
    if (resource === 'enquiries') return { count: 1, next: null, previous: null, results: [{ id: 3, name: 'Visitor', email: 'visitor@example.com', subject: 'Trial session', message: 'Please share practice details.', status: 'new', created_at: '2026-03-01T12:00:00Z' }] }
    return page
  })
  services.listAllAdminRecords.mockImplementation(async (resource) => (await services.listAdminRecords(resource, { page_size: 100 })).results)
  services.saveAdminRecord.mockResolvedValue({ id: 2 })
  services.deleteAdminRecord.mockResolvedValue({})
  services.getAdminPlayer.mockResolvedValue({ id: 11, full_name: 'Test Player', category: { name: 'Junior' }, playing_discipline: 'singles', is_published: false, biography: '', achievements: [{ id: 19, title: 'Test award', event_name: 'City event', is_published: false }] })
  services.getAcademy.mockResolvedValue({ configured: false, academy: null })
  services.saveAcademySettings.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR' } })
})

describe('admin authentication and route protection', () => {
  it('restores the authenticated staff user from the backend after refresh', async () => {
    renderAdmin()
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByText('Academy operations')).toBeInTheDocument()
    expect(services.getCurrentAdmin).toHaveBeenCalledOnce()
  })

  it('redirects unauthenticated visitors to the staff login form', async () => {
    services.getCurrentAdmin.mockRejectedValueOnce({ response: { status: 403, data: { detail: 'Authentication credentials were not provided.' } } })
    renderAdmin('/admin/players')
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument()
  })

  it('redirects an anonymous visitor from the protected dashboard to login', async () => {
    services.getCurrentAdmin.mockRejectedValueOnce({ response: { status: 403 } })
    renderAdmin('/admin/dashboard')
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument()
  })

  it('shows the login form for an anonymous visitor after the expected auth/me 403', async () => {
    services.getCurrentAdmin.mockRejectedValueOnce({ response: { status: 403 } })
    renderAdmin('/admin/login')
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.queryByLabelText('Checking staff session')).not.toBeInTheDocument()
  })

  it('mounts the login page while the authentication request is still pending', async () => {
    let resolveCurrentAdmin
    services.getCurrentAdmin.mockImplementationOnce(() => new Promise((resolve) => { resolveCurrentAdmin = resolve }))
    renderAdmin('/admin/login')
    expect(screen.getByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument()
    resolveCurrentAdmin(null)
    expect(await screen.findByLabelText('Username')).toBeInTheDocument()
  })

  it('redirects an authenticated visitor from the login page to the dashboard', async () => {
    renderAdmin('/admin/login')
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Staff sign in' })).not.toBeInTheDocument()
  })

  it('renders the not-found page for an unknown admin route when authenticated', async () => {
    renderAdmin('/admin/not-a-real-page')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByText('This admin page does not exist.')).toBeInTheDocument()
  })

  it('keeps the login form available and explains a network failure during session check', async () => {
    services.getCurrentAdmin.mockRejectedValueOnce(new Error('Network Error'))
    renderAdmin('/admin/login')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not connect to the staff service')
    expect(screen.getByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry session check' })).toBeEnabled()
  })

  it('shows a readable server error instead of leaving auth initialization blank', async () => {
    services.getCurrentAdmin.mockRejectedValueOnce({ response: { status: 503 } })
    renderAdmin('/admin/login')
    expect(await screen.findByRole('alert')).toHaveTextContent('staff service is temporarily unavailable')
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
  })

  it('submits credentials and enters the dashboard', async () => {
    const visitor = userEvent.setup()
    services.getCurrentAdmin.mockRejectedValueOnce({ response: { status: 403 } })
    renderAdmin('/admin/login')
    await visitor.type(await screen.findByLabelText('Username'), 'coach')
    await visitor.type(screen.getByLabelText('Password'), 'staff-password')
    await visitor.click(screen.getByRole('button', { name: /sign in securely/i }))
    expect(services.loginAdmin).toHaveBeenCalledWith({ username: 'coach', password: 'staff-password' })
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
  })

  it('shows the backend error for invalid staff credentials without granting access', async () => {
    const visitor = userEvent.setup()
    services.getCurrentAdmin.mockRejectedValueOnce({ response: { status: 403 } })
    services.loginAdmin.mockRejectedValueOnce({ response: { status: 400, data: { detail: 'Invalid username or password.' } } })
    renderAdmin('/admin/login')
    await visitor.type(await screen.findByLabelText('Username'), 'wrong-user')
    await visitor.type(screen.getByLabelText('Password'), 'wrong-password')
    await visitor.click(screen.getByRole('button', { name: /sign in securely/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password.')
    expect(screen.queryByRole('heading', { name: 'Overview' })).not.toBeInTheDocument()
  })

  it('logs out and returns to the login screen', async () => {
    const visitor = userEvent.setup()
    renderAdmin()
    await visitor.click(await screen.findByRole('button', { name: /sign out/i }))
    expect(services.logoutAdmin).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument()
  })
})

describe('admin content workflows', () => {
  it('shows live empty dashboard statistics and empty states', async () => {
    renderAdmin()
    expect(await screen.findByText('No player profiles yet')).toBeInTheDocument()
    expect(screen.getByText('No achievements have been added yet.')).toBeInTheDocument()
    expect(screen.getByText('No published upcoming tournaments.')).toBeInTheDocument()
    expect(services.getDashboardSummary).toHaveBeenCalledOnce()
  })

  it('creates a player from the CRUD dialog and previews an uploaded image', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/players')
    await visitor.click(await screen.findByRole('button', { name: 'Add player' }))
    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(screen.queryByLabelText(/Playing discipline/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Biography/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Sort order/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Profile photograph')).toHaveAttribute('accept', '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp')
    await visitor.type(screen.getByLabelText(/Full name/), 'Test Player')
    const dialog = screen.getByRole('dialog')
    await within(dialog).findByRole('option', { name: 'Junior' })
    await visitor.selectOptions(within(dialog).getByLabelText(/Category/), '4')
    const photo = new File(['portrait'], 'portrait.png', { type: 'image/png' })
    await visitor.upload(screen.getByLabelText('Profile photograph'), photo)
    expect(await screen.findByAltText('Profile photograph preview')).toBeInTheDocument()
    await visitor.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(services.saveAdminRecord).toHaveBeenCalledWith('players', undefined, expect.objectContaining({ full_name: 'Test Player', category_id: '4', profile_image: photo }), { create: true }))
  })

  it('loads category options in the backend hierarchy and omits biography when editing', async () => {
    const visitor = userEvent.setup()
    const ordered = ['D+', 'D', 'P+', 'P', 'B+', 'B', 'G'].map((name, index) => ({ id: index + 1, name, slug: `category-${index}`, is_active: true }))
    services.listAdminRecords.mockImplementation(async (resource) => {
      if (resource === 'categories') return { ...page, results: ordered }
      if (resource === 'players') return { ...page, results: [{ id: 11, full_name: 'Test Player', slug: 'test-player', category: { id: 1, name: 'D+' }, playing_discipline: 'singles', is_published: false }] }
      return page
    })
    renderAdmin('/admin/players')
    await visitor.click(await screen.findByRole('button', { name: 'Edit Test Player' }))
    expect(screen.queryByLabelText(/Biography/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Playing discipline/i)).not.toBeInTheDocument()
    const options = within(screen.getByRole('dialog')).getByLabelText(/Category/)
    expect(Array.from(options.options).slice(1).map((option) => option.textContent)).toEqual(['D+', 'D', 'P+', 'P', 'B+', 'B', 'G'])
  })

  it('reads private player achievements for an authorized staff profile view', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/players')
    await visitor.click(await screen.findByRole('button', { name: 'View Test Player' }))
    expect(await screen.findByRole('heading', { name: 'Test Player' })).toBeInTheDocument()
    expect(screen.queryByText('BIOGRAPHY')).not.toBeInTheDocument()
    expect(screen.queryByText('No biography has been provided.')).not.toBeInTheDocument()
    expect(screen.getByText('City event')).toBeInTheDocument()
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0)
    expect(services.getAdminPlayer).toHaveBeenCalledWith('test-player')
    await visitor.click(screen.getByRole('button', { name: 'Add Achievement' }))
    expect(screen.getByLabelText(/Name/)).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toBeInTheDocument()
    expect(screen.getByLabelText('Image')).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).queryByLabelText(/Player|Achievement title|Position|Achievement date|Publication status/i)).not.toBeInTheDocument()
    await visitor.type(screen.getByLabelText(/^Name/), 'City Open')
    await visitor.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(services.saveAdminRecord).toHaveBeenCalledWith('achievements', undefined, expect.objectContaining({ player_id: '11', event_name: 'City Open' }), { create: true }))
  })

  it('renders the API player photograph in the admin listing', async () => {
    services.listAdminRecords.mockImplementation(async (resource) => resource === 'players'
      ? { ...page, results: [{ id: 11, full_name: 'Test Player', slug: 'test-player', category: { name: 'Junior' }, profile_image: '/media/players/test.webp', playing_discipline: 'singles', is_published: true }] }
      : page)
    const { container } = renderAdmin('/admin/players')
    await screen.findByRole('button', { name: 'View Test Player' })
    expect(container.querySelector('.admin-person-cell img')).toHaveAttribute('src', 'http://localhost:8000/media/players/test.webp')
  })

  it('creates a category and respects an API permission error', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/categories')
    await visitor.click(await screen.findByRole('button', { name: 'Add category' }))
    await visitor.type(screen.getByLabelText(/Category name/), 'Junior')
    await visitor.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(services.saveAdminRecord).toHaveBeenCalledWith('categories', undefined, expect.objectContaining({ name: 'Junior', is_active: true }), { create: true }))

    services.listAdminRecords.mockRejectedValueOnce({ response: { status: 403 } })
    renderAdmin('/admin/categories')
    expect(await screen.findByText(/does not have permission to view these records/i)).toBeInTheDocument()
  })

  it('blocks an incomplete category form and displays field-level API validation', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/categories')
    await visitor.click(await screen.findByRole('button', { name: 'Add category' }))
    const name = screen.getByLabelText(/Category name/)
    expect(name).toBeRequired()
    await visitor.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(services.saveAdminRecord).not.toHaveBeenCalled()
    await visitor.type(name, 'Junior')
    services.saveAdminRecord.mockRejectedValueOnce({ response: { status: 400, data: { name: ['A category with this name already exists.'] } } })
    await visitor.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('A category with this name already exists.')).toBeInTheDocument()
  })

  it('creates an achievement from the list using only name, description and image', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/achievements')
    await screen.findByRole('heading', { name: 'Achievements' })
    await visitor.click(await screen.findByRole('button', { name: 'Add achievement' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getAllByLabelText(/Name|Description|Image/)).toHaveLength(3)
    expect(within(dialog).queryByLabelText(/Player|Tournament|Title|Position|Achievement date|Publication status/i)).not.toBeInTheDocument()
    await visitor.type(within(dialog).getByLabelText(/^Name/), 'County Open')
    await visitor.type(within(dialog).getByLabelText('Description'), 'Reached the final.')
    await visitor.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(services.saveAdminRecord).toHaveBeenCalledWith('achievements', undefined, expect.objectContaining({ event_name: 'County Open', description: 'Reached the final.' }), { create: true }))
  })

  it('creates a tournament with only its name and poster and shows status filters', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/tournaments')
    await visitor.selectOptions(await screen.findByLabelText('Tournament status'), 'completed')
    expect(services.listAdminRecords).toHaveBeenCalledWith('tournaments', expect.objectContaining({ status: 'completed' }))
    await visitor.click(screen.getByRole('button', { name: 'Add tournament' }))
    await visitor.type(screen.getByLabelText(/Tournament name/), 'Open event')
    const poster = new File(['poster'], 'open.png', { type: 'image/png' })
    await visitor.upload(screen.getByLabelText(/Tournament poster/), poster)
    await visitor.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(services.saveAdminRecord).toHaveBeenCalledWith('tournaments', undefined, expect.objectContaining({ name: 'Open event', poster }), { create: true }))
    expect(screen.queryByLabelText(/Start date|End date|Venue|Description|Registration/)).not.toBeInTheDocument()
  })

  it('creates academy settings from the unconfigured state', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/settings')
    await visitor.type(await screen.findByLabelText(/Academy name/), 'BBA AMAYUR')
    await visitor.click(screen.getByRole('button', { name: 'Create academy profile' }))
    await waitFor(() => expect(services.saveAcademySettings).toHaveBeenCalledWith(expect.objectContaining({ academy_name: 'BBA AMAYUR' }), false))
  })

  it('previews and saves a replacement homepage hero image', async () => {
    const visitor = userEvent.setup()
    services.getAcademy.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: 'http://localhost:8000/media/academy/hero/current.webp' } })
    services.saveAcademySettings.mockResolvedValueOnce({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: 'http://localhost:8000/media/academy/hero/replacement.png' } })
    renderAdmin('/admin/settings')
    expect(await screen.findByAltText('Current homepage right-side hero image')).toHaveAttribute('src', 'http://localhost:8000/media/academy/hero/current.webp')
    const image = new File(['new hero image'], 'replacement.png', { type: 'image/png' })
    await visitor.upload(screen.getByLabelText(/Upload new hero image/), image)
    expect(await screen.findByAltText('Selected homepage right-side hero image preview')).toHaveAttribute('src', 'blob:test-image')
    await visitor.click(screen.getByRole('button', { name: 'Save academy settings' }))
    await waitFor(() => expect(services.saveAcademySettings).toHaveBeenCalledWith(expect.objectContaining({ hero_image: image }), true))
    expect(await screen.findByAltText('Current homepage right-side hero image')).toHaveAttribute('src', 'http://localhost:8000/media/academy/hero/replacement.png')
    expect(await screen.findByText('Academy information and homepage right-side hero image saved successfully.')).toBeInTheDocument()
  })

  it('confirms removal of the saved right-side hero image and restores the illustration state', async () => {
    const visitor = userEvent.setup()
    services.getAcademy.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: 'http://localhost:8000/media/academy/hero/current.webp' } })
    services.saveAcademySettings.mockResolvedValueOnce({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: null } })
    renderAdmin('/admin/settings')
    await visitor.click(await screen.findByRole('button', { name: 'Remove image' }))
    const confirmation = screen.getByRole('alertdialog')
    expect(confirmation).toHaveTextContent('homepage right-side hero image')
    await visitor.click(within(confirmation).getByRole('button', { name: 'Remove image' }))
    await waitFor(() => expect(services.saveAcademySettings).toHaveBeenCalledWith({ hero_image: null }, true))
    expect(await screen.findByText('No right-side hero image configured')).toBeInTheDocument()
    expect(await screen.findByText('Homepage right-side hero image removed. The animated illustration is restored.')).toBeInTheDocument()
  })

  it('shows backend validation errors for an invalid homepage hero image', async () => {
    const visitor = userEvent.setup()
    services.getAcademy.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: null } })
    services.saveAcademySettings.mockRejectedValueOnce({ response: { status: 400, data: { hero_image: ['Upload a valid JPEG, PNG or WebP image.'] } } })
    renderAdmin('/admin/settings')
    const image = new File(['bad'], 'invalid.png', { type: 'image/png' })
    await visitor.upload(await screen.findByLabelText(/Upload hero image/), image)
    await visitor.click(screen.getByRole('button', { name: 'Save academy settings' }))
    expect(await screen.findByText('Upload a valid JPEG, PNG or WebP image.')).toBeInTheDocument()
  })

  it('does not report upload success when the server response omits the saved hero image URL', async () => {
    const visitor = userEvent.setup()
    services.getAcademy.mockResolvedValue({ configured: true, academy: { academy_name: 'BBA AMAYUR', hero_image: null } })
    services.saveAcademySettings.mockResolvedValueOnce({ configured: true, academy: { academy_name: 'BBA AMAYUR' } })
    renderAdmin('/admin/settings')
    const image = new File(['hero'], 'hero.png', { type: 'image/png' })
    await visitor.upload(await screen.findByLabelText(/Upload hero image/), image)
    await visitor.click(screen.getByRole('button', { name: 'Save academy settings' }))
    await waitFor(() => expect(screen.getAllByText(/server did not return a saved hero image URL/i)).toHaveLength(2))
    expect(screen.getByAltText('Selected homepage right-side hero image preview')).toBeInTheDocument()
    expect(screen.queryByText('Academy information and homepage right-side hero image saved successfully.')).not.toBeInTheDocument()
  })

  it('reads an enquiry and updates its status', async () => {
    const visitor = userEvent.setup()
    renderAdmin('/admin/enquiries')
    await visitor.click(await screen.findByRole('button', { name: 'Read enquiry from Visitor' }))
    expect(screen.getByText('Please share practice details.')).toBeInTheDocument()
    await visitor.selectOptions(screen.getByLabelText('Update status'), 'in_progress')
    await visitor.click(screen.getByRole('button', { name: 'Update status' }))
    await waitFor(() => expect(services.saveAdminRecord).toHaveBeenCalledWith('enquiries', 3, { status: 'in_progress' }))
  })

  it('asks before deleting and handles related-record protection', async () => {
    const visitor = userEvent.setup()
    services.listAdminRecords.mockImplementation(async (resource) => resource === 'players' ? { ...page, count: 1, results: [{ id: 10, full_name: 'Protected Player', slug: 'protected-player', category: { name: 'Junior' }, playing_discipline: 'singles' }] } : page)
    renderAdmin('/admin/players')
    await visitor.click(await screen.findByRole('button', { name: 'Delete Protected Player' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    services.deleteAdminRecord.mockRejectedValueOnce({ response: { status: 409 } })
    await visitor.click(screen.getByRole('button', { name: 'Delete record' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/related data/i)
  })
})
