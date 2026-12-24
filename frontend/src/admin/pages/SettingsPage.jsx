import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { getAcademy } from '../../api/academy.js'
import { saveAcademySettings } from '../../api/admin.js'
import { getApiError } from '../../utils/format.js'
import { AdminButton, AdminError, AdminImage, AdminLoading, ConfirmDialog, FormField, PageHeading } from '../components/AdminUI.jsx'
import { useToast } from '../components/Toast.jsx'

const fields = [
  { name: 'academy_name', label: 'Academy name', required: true }, { name: 'tagline', label: 'Tagline' },
  { name: 'about_description', label: 'About the academy', type: 'textarea', wide: true },
  { name: 'contact_number', label: 'Contact number', type: 'tel' }, { name: 'contact_email', label: 'Contact email', type: 'email' },
  { name: 'whatsapp_number', label: 'WhatsApp number', type: 'tel' }, { name: 'address', label: 'Address', type: 'textarea', wide: true },
  { name: 'location_url', label: 'Location URL', type: 'url' }, { name: 'instagram_url', label: 'Instagram URL', type: 'url' },
  { name: 'facebook_url', label: 'Facebook URL', type: 'url' }, { name: 'youtube_url', label: 'YouTube URL', type: 'url' },
]
const empty = { ...Object.fromEntries(fields.map((field) => [field.name, ''])), hero_image: null }

export default function SettingsPage() {
  const [values, setValues] = useState(empty)
  const [configured, setConfigured] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [heroPreviewUrl, setHeroPreviewUrl] = useState('')
  const [confirmHeroRemoval, setConfirmHeroRemoval] = useState(false)
  const notify = useToast()
  const heroFile = typeof File !== 'undefined' && values.hero_image instanceof File ? values.hero_image : null

  useEffect(() => {
    if (!heroFile) { setHeroPreviewUrl(''); return undefined }
    const previewUrl = URL.createObjectURL(heroFile)
    setHeroPreviewUrl(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [heroFile])

  async function load() {
    setLoading(true); setError('')
    try { const result = await getAcademy(); setConfigured(result.configured); setValues(result.academy ? { ...empty, ...result.academy } : { ...empty }) }
    catch (requestError) { setError(getApiError(requestError)) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function submit(event) {
    event.preventDefault(); setSaving(true); setFieldErrors({})
    try {
      const result = await saveAcademySettings(values, configured)
      if (heroFile && !result.academy?.hero_image) {
        const message = 'The server did not return a saved hero image URL. The upload was not confirmed; restart the current Django server and try again.'
        setFieldErrors((current) => ({ ...current, hero_image: message }))
        notify(message, 'error')
        return
      }
      setValues({ ...empty, ...result.academy })
      setConfigured(true)
      notify(heroFile ? 'Academy information and homepage right-side hero image saved successfully.' : 'Academy information saved successfully.')
    }
    catch (requestError) {
      if (requestError.response?.status === 403) notify('Your staff account does not have permission to edit academy settings.', 'error')
      else if (requestError.response?.data && !requestError.response.data.detail) setFieldErrors(Object.fromEntries(Object.entries(requestError.response.data).map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : String(value)])))
      else notify(getApiError(requestError), 'error')
    } finally { setSaving(false) }
  }

  async function removeHeroImage() {
    if (!configured) {
      setValues((current) => ({ ...current, hero_image: null }))
      setConfirmHeroRemoval(false)
      return
    }
    setSaving(true); setFieldErrors({})
    try {
      const result = await saveAcademySettings({ hero_image: null }, true)
      setValues((current) => ({ ...current, hero_image: result.academy?.hero_image ?? null }))
      setConfigured(true)
      setConfirmHeroRemoval(false)
      notify('Homepage right-side hero image removed. The animated illustration is restored.')
    } catch (requestError) {
      setConfirmHeroRemoval(false)
      if (requestError.response?.status === 403) notify('Your staff account does not have permission to edit academy settings.', 'error')
      else if (requestError.response?.data && !requestError.response.data.detail) setFieldErrors(Object.fromEntries(Object.entries(requestError.response.data).map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : String(value)])))
      else notify(getApiError(requestError), 'error')
    } finally { setSaving(false) }
  }

  return <div className="admin-settings-page"><PageHeading eyebrow="PUBLIC INFORMATION" title="Academy settings" description="Control the academy details shown across the public website." breadcrumbs={['Settings']} />
    {loading ? <AdminLoading label="Loading academy settings…" /> : error ? <AdminError message={error} onRetry={load} /> : <form onSubmit={submit} className="admin-panel admin-settings-form"><div className="admin-settings-callout"><span>PUBLIC PROFILE</span><p>{configured ? 'These details are currently used by the public About and Contact pages.' : 'The academy profile has not been configured. Save this form to create the public profile.'}</p></div><div className="admin-form-grid">{fields.map((field) => <FormField key={field.name} field={field} value={values[field.name]} error={fieldErrors[field.name]} onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))} />)}</div>
      <section className="admin-hero-image-section" aria-labelledby="hero-image-heading"><div className="admin-hero-image-copy"><p className="admin-eyebrow">HOMEPAGE VISUAL</p><h2 id="hero-image-heading">Homepage Right-Side Hero Image</h2><p>This image appears in the right-side visual panel beside the academy branding. Leave it unchanged to keep the saved photograph.</p></div><div className="admin-hero-image-controls"><div className="admin-hero-image-preview">{heroFile ? <AdminImage src={heroPreviewUrl} alt="Selected homepage right-side hero image preview" fallback={<span className="admin-hero-image-placeholder">Image preview unavailable</span>} /> : values.hero_image ? <AdminImage src={values.hero_image} alt="Current homepage right-side hero image" fallback={<span className="admin-hero-image-placeholder">Saved image unavailable</span>} /> : <div className="admin-hero-image-placeholder"><span aria-hidden="true">BBA</span><small>No right-side hero image configured</small></div>}</div><label className="admin-form-field admin-hero-file-field" htmlFor="hero-image-upload"><span>{heroFile ? 'Replace selected photograph' : values.hero_image ? 'Upload new hero image' : 'Upload hero image'}</span><input id="hero-image-upload" name="hero_image" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={(event) => { setValues((current) => ({ ...current, hero_image: event.target.files?.[0] || current.hero_image })); setFieldErrors((current) => ({ ...current, hero_image: undefined })) }} aria-invalid={Boolean(fieldErrors.hero_image)} aria-describedby={fieldErrors.hero_image ? 'hero-image-error' : 'hero-image-hint'} /><small className="admin-field-hint" id="hero-image-hint">JPEG, PNG or WebP · up to 5 MB</small>{fieldErrors.hero_image && <small className="admin-field-error" id="hero-image-error">{fieldErrors.hero_image}</small>}</label>{heroFile && <span className="admin-hero-selected-name">Selected: {heroFile.name}</span>}{(heroFile || values.hero_image) && <AdminButton variant="outline" disabled={saving} onClick={() => setConfirmHeroRemoval(true)}>Remove image</AdminButton>}</div></section>
      <div className="admin-settings-actions"><AdminButton type="submit" icon={Save} disabled={saving}>{saving ? 'Saving…' : configured ? 'Save academy settings' : 'Create academy profile'}</AdminButton></div></form>}
    {confirmHeroRemoval && <ConfirmDialog title="Remove the homepage right-side hero image?" description="The selected or saved photograph will be cleared from the homepage and the animated badminton illustration will return. This change can be undone by uploading another image." cancelLabel="Keep image" confirmLabel="Remove image" busyLabel="Removing…" busy={saving} onCancel={() => setConfirmHeroRemoval(false)} onConfirm={removeHeroImage} />}
  </div>
}
