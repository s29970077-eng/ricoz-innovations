import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import CareersBoard from './CareersBoard'
import ContactEnquiryForm from './ContactEnquiryForm'
import './PublicCMSPage.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const PAGE_LABELS = {
  about: 'About Us',
  services: 'Services & Products',
  blog: 'Blog & Insights',
  careers: 'Careers',
  contact: 'Contact Us',
  clients: 'Clients & Partners',
  testimonials: 'Testimonials & Reviews',
  faqs: 'Frequently Asked Questions'
}

function MarkdownContent({ value }) {
  if (typeof value === 'string') {
    return (
      <div className="cms-markdown">
        <ReactMarkdown
          components={{
            h1: ({ children }) => <h2>{children}</h2>,
            h2: ({ children }) => <h2>{children}</h2>,
            h3: ({ children }) => <h3>{children}</h3>,
            p: ({ children }) => <p>{children}</p>,
            strong: ({ children }) => <strong>{children}</strong>,
            ul: ({ children }) => <ul>{children}</ul>,
            ol: ({ children }) => <ol>{children}</ol>,
            li: ({ children }) => <li>{children}</li>,
            a: ({ href, children }) => (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            )
          }}
        >
          {value}
        </ReactMarkdown>
      </div>
    )
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return (
      <div className="cms-content-fields">
        {Object.entries(value).map(([key, item]) => (
          <div className="cms-content-field" key={key}>
            <h3>{key.replace(/([A-Z])/g, ' $1').replace(/^./, char => char.toUpperCase())}</h3>
            {typeof item === 'string' ? <MarkdownContent value={item} /> : null}
          </div>
        ))}
      </div>
    )
  }

  return null
}

function PublicCMSPage() {
  const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase()
  const [record, setRecord] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadPage() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          `${API_URL}/api/website-cms/public?slug=${encodeURIComponent(slug)}`,
          { signal: controller.signal }
        )

        const data = await response.json().catch(() => ({}))

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Unable to load this page.')
        }

        setRecord(data.records?.[0] || null)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Website content is temporarily unavailable.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadPage()
    return () => controller.abort()
  }, [slug])

  const pageTitle = record?.title || PAGE_LABELS[slug] || 'HarvestIQ'
  const sections = Array.isArray(record?.sections) ? record.sections : []

  return (
    <div className="cms-public-page">
      <header className="cms-public-header">
        <a className="cms-public-brand" href="/">Harvest<span>IQ</span></a>

        <nav aria-label="Public website navigation">
          <a href="/">Home</a>
          <a href="/about">About</a>
          <a href="/services">Services</a>
          <a href="/blog">Blog</a>
          <a href="/careers">Careers</a>
          <a href="/contact">Contact</a>
          <a href="/clients">Partners</a>
          <a href="/testimonials">Reviews</a>
          <a href="/faqs">FAQs</a>
        </nav>

        <a className="cms-public-login" href="/customer">Customer Portal</a>
      </header>

      <main className="cms-public-main">
        <section className="cms-public-hero">
          <span>HARVESTIQ · SMART AGRICULTURE</span>
          <h1>{pageTitle}</h1>
          {record?.excerpt && <p>{record.excerpt}</p>}
        </section>

        <section className="cms-public-content">
          {loading ? (
            <p className="cms-public-message">Loading website content...</p>
          ) : error ? (
            <p className="cms-public-message">{error}</p>
          ) : (
            <>
              {!record && slug !== 'contact' && (
                <div className="cms-public-empty">
                  <h2>{pageTitle}</h2>
                  <p>This page is being prepared. Please check back soon.</p>
                  <a href="/" className="cms-public-home-link">Return to Home</a>
                </div>
              )}

              {record && (
                <>
                  {slug === 'careers' && <CareersBoard />}
                  <article className="cms-public-article">
                    <MarkdownContent value={record.content} />
                  </article>

                  {sections.map((section, index) => (
                    <article className="cms-public-section" key={section?._id || index}>
                      {(section?.title || section?.heading) && (
                        <h2>{section.title || section.heading}</h2>
                      )}
                      {section?.description && <p>{section.description}</p>}
                      {section?.content && <MarkdownContent value={section.content} />}
                      {section?.body && <MarkdownContent value={section.body} />}
                    </article>
                  ))}
                </>
              )}

              {slug === 'contact' && <ContactEnquiryForm />}
            </>
          )}
        </section>
      </main>

      <footer className="cms-public-footer">
        <a href="/">HarvestIQ</a>
        <p>Smart agriculture. Accessible processing. Better opportunities.</p>
        <span>© {new Date().getFullYear()} HarvestIQ. All rights reserved.</span>
      </footer>
    </div>
  )
}

export default PublicCMSPage
