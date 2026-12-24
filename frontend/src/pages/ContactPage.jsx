import { useState } from 'react'
import { ArrowUpRight, CheckCircle2, Send } from 'lucide-react'
import AcademyContacts from '../components/common/AcademyContacts.jsx'
import PageIntro from '../components/common/PageIntro.jsx'
import PageMeta from '../components/common/PageMeta.jsx'
import { ErrorState, LoadingState } from '../components/common/States.jsx'
import { submitContact } from '../api/contact.js'
import { useAcademy } from '../context/AcademyContext.jsx'
import { getApiError } from '../utils/format.js'

const emptyForm = { name: '', email: '', subject: '', message: '' }

export default function ContactPage() {
  const academyState = useAcademy()
  const academy = academyState.data?.academy
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
    setSuccess(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    setSuccess(false)
    try {
      await submitContact({ name: form.name.trim(), email: form.email.trim(), subject: form.subject.trim(), message: form.message.trim() })
      setSuccess(true)
      setForm(emptyForm)
    } catch (requestError) {
      setError(getApiError(requestError, 'Your enquiry could not be sent. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return <div className="page-shell contact-page">
    <PageMeta title="Contact" description="Contact BBA AMAYUR Badminton Academy or send an enquiry." />
    <PageIntro eyebrow="GET IN TOUCH" title={<>Start a<br /><em>conversation.</em></>} description="Send the academy a message. We’ll confirm when it has been received." accent="magenta" />
    <section className="contact-layout section-wrap">
      <div className="contact-information"><p className="eyebrow"><span className="eyebrow-dot" /> BBA AMAYUR</p><h2>Here to help<br />you find your way.</h2>{academyState.loading ? <LoadingState label="Loading academy contact details" /> : academyState.error ? <ErrorState message={getApiError(academyState.error, 'Contact details are unavailable.')} /> : <AcademyContacts academy={academy} />}<p className="contact-note">The form is open for enquiries. Please avoid including sensitive personal information in your message.</p></div>
      <form className="contact-form" onSubmit={handleSubmit}>
        <div className="form-heading"><span>01 — SEND AN ENQUIRY</span><span>Fields marked * are required</span></div>
        <label className="form-field"><span>Name <b>*</b></span><input autoComplete="name" name="name" required maxLength={160} value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label className="form-field"><span>Email <b>*</b></span><input autoComplete="email" name="email" type="email" required maxLength={254} value={form.email} onChange={(event) => update('email', event.target.value)} /></label>
        <label className="form-field"><span>Subject <b>*</b></span><input name="subject" required maxLength={200} value={form.subject} onChange={(event) => update('subject', event.target.value)} /></label>
        <label className="form-field"><span>Message <b>*</b></span><textarea name="message" rows={5} required value={form.message} onChange={(event) => update('message', event.target.value)} /></label>
        {error && <div className="form-alert" role="alert">{error}</div>}
        {success && <div className="form-success" role="status"><CheckCircle2 size={18} /><span>Your message has been received. Thank you for contacting BBA AMAYUR.</span></div>}
        <button className="button button-primary form-submit" type="submit" disabled={submitting}>{submitting ? 'Sending…' : 'Send enquiry'} <Send size={16} /></button>
        <p className="form-throttle-note">Enquiry submissions are limited to five per hour per visitor.</p>
      </form>
    </section>
    {academy?.location_url && <section className="contact-location section-wrap"><p className="eyebrow eyebrow-cyan"><span className="eyebrow-dot" /> FIND THE ACADEMY</p><a href={academy.location_url} target="_blank" rel="noreferrer">Open location <ArrowUpRight size={15} /></a></section>}
  </div>
}
