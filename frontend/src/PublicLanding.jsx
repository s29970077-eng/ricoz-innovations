
import { useState } from 'react'
import './PublicLanding.css'

import farmBanner from './customer/harvestiq-farm-banner-v2.jpg'
import oilImage from './customer/oil-extraction.jpg'
import cleaningImage from './customer/cleaning.jpg'
import gradingImage from './customer/grading.jpg'
import dehydrationImage from './customer/dehydration.jpg'

const services = [
  {
    title: 'Cold Press Oil Extraction',
    description: 'Extract quality oil from agricultural seeds using cold-press processing.',
    image: oilImage,
    alt: 'Cold press oil extraction service',
    details:
      'Convert suitable agricultural seeds into quality oil through a cold-press process designed to preserve the natural characteristics of the produce.',
    suitableFor:
      'Oil-bearing agricultural seeds such as groundnuts, sesame and other suitable oilseeds.'
  },
  {
    title: 'Cleaning',
    description: 'Remove dust, dirt and unwanted materials from agricultural produce.',
    image: cleaningImage,
    alt: 'Agricultural produce cleaning service',
    details:
      'Clean agricultural produce by removing dust, dirt and unwanted materials before further processing, storage or handling.',
    suitableFor:
      'Suitable agricultural grains, seeds and other eligible farm produce.'
  },
  {
    title: 'Grading',
    description: 'Sort agricultural produce based on quality, size and standards.',
    image: gradingImage,
    alt: 'Agricultural produce grading service',
    details:
      'Sort agricultural produce into quality categories based on relevant characteristics such as size, appearance and applicable standards.',
    suitableFor:
      'Agricultural produce that can be classified according to size, quality or other grading criteria.'
  },
  {
    title: 'Dehydration',
    description: 'Reduce moisture content to support better storage and preservation.',
    image: dehydrationImage,
    alt: 'Agricultural dehydration service',
    details:
      'Reduce moisture in suitable agricultural produce through dehydration to support preservation, storage and further processing.',
    suitableFor:
      'Suitable agricultural produce that requires moisture reduction before storage or further use.'
  }
]

function PublicLanding() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [expandedService, setExpandedService] = useState(null)

  const closeMenu = () => setMenuOpen(false)

  const toggleService = (serviceTitle) => {
    setExpandedService((current) =>
      current === serviceTitle ? null : serviceTitle
    )
  }

  return (
    <div className="public-landing">
      <header className={`public-header ${menuOpen ? 'menu-is-open' : ''}`}>
        <div className="public-header-left">
          <button
            className="public-menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? '✕' : '☰'}
          </button>

          <a href="/" className="public-brand" onClick={closeMenu}>
            <img src="/harvestiq-logo.webp" alt="HarvestIQ logo" />
            <span>
              Harvest<span>IQ</span>
            </span>
          </a>
        </div>

        <nav className="public-nav public-desktop-nav">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#services">Services</a>
          <a href="#portals">Portals</a>
          <a href="/customer">Customer</a>
          <a href="/vendor">Vendor</a>
        </nav>

        <a className="public-header-login" href="/admin">
          Admin Login
        </a>
      </header>

      {menuOpen && (
        <button
          className="public-menu-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={closeMenu}
        />
      )}

      <aside
        className={`public-mobile-drawer ${menuOpen ? 'open' : ''}`}
        aria-hidden={!menuOpen}
      >
        <div className="public-drawer-heading">
          <strong>HarvestIQ Menu</strong>
          <button type="button" onClick={closeMenu} aria-label="Close menu">
            ✕
          </button>
        </div>

        <nav className="public-drawer-links">
          <a href="#home" onClick={closeMenu}>Home</a>
          <a href="/about" onClick={closeMenu}>About Us</a>
          <a href="/services" onClick={closeMenu}>Services &amp; Products</a>
          <a href="/blog" onClick={closeMenu}>Blog &amp; Insights</a>
          <a href="/careers" onClick={closeMenu}>Careers</a>
          <a href="/contact" onClick={closeMenu}>Contact Us</a>          <a href="#portals" onClick={closeMenu}>Portals</a>
          <a href="/customer" onClick={closeMenu}>Customer Portal</a>
          <a href="/vendor" onClick={closeMenu}>Vendor Portal</a>
          <a href="/staff" onClick={closeMenu}>Staff Portal</a>
          <a href="/admin" onClick={closeMenu}>Admin Login</a>
        </nav>
      </aside>

      <main>
        <section className="public-hero" id="home">
          <div className="public-hero-content">
            <span className="public-eyebrow">
              SMART AGRICULTURE · BETTER OPPORTUNITIES
            </span>

            <h1>
              Bringing agricultural processing
              <span> closer to farmers.</span>
            </h1>

            <p>
              HarvestIQ connects villages with accessible mobile
              agricultural processing services, helping farmers add
              value to their produce.
            </p>

          <div className="public-hero-actions">
  <button
    type="button"
    className="public-button primary"
    onClick={() => {
      document.getElementById('services')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }}
  >
    Explore Our Services
  </button>

  <a href="/customer" className="public-button secondary">
    Customer Portal
  </a>
</div>
            <div className="public-hero-note">
              Accessible processing. Stronger agricultural communities.
            </div>
          </div>

          <div className="public-hero-visual">
            <img
              src={farmBanner}
              alt="HarvestIQ agricultural farmland and farming operations"
            />
            <div className="public-image-caption">
              <strong>HarvestIQ</strong>
              <span>Technology supporting agriculture</span>
            </div>
          </div>
        </section>

        <section className="public-about" id="about">
          <div className="public-section-heading">
            <span className="public-eyebrow">ABOUT HARVESTIQ</span>
            <h2>Making agricultural processing more accessible</h2>
            <p>
              Our mobile processing model aims to bring essential
              agricultural services closer to farming communities
              through village-based operations.
            </p>
          </div>

          <div className="public-about-grid">
            <div>
              <span className="public-about-number">01</span>
              <h3>Village Accessibility</h3>
              <p>
                Bringing processing facilities closer to agricultural
                communities.
              </p>
            </div>

            <div>
              <span className="public-about-number">02</span>
              <h3>Value Addition</h3>
              <p>
                Helping farmers explore ways to add value to their
                agricultural produce.
              </p>
            </div>

            <div>
              <span className="public-about-number">03</span>
              <h3>Connected Operations</h3>
              <p>
                Connecting customers, vendors and processing teams
                through one platform.
              </p>
            </div>
          </div>
        </section>

        <section className="public-services" id="services">
          <div className="public-section-heading">
            <span className="public-eyebrow">OUR SERVICES</span>
            <h2>Processing services for agricultural produce</h2>
            <p>
              Explore the services available through the HarvestIQ
              agricultural processing model.
            </p>
          </div>

          <div className="public-service-grid">
            {services.map((service, index) => (
              <article className="public-service-card" key={service.title}>
                <div className="public-service-image">
                  <img
                    src={service.image}
                    alt={service.alt}
                    loading="lazy"
                  />
                  <span className="public-service-number">
                    0{index + 1}
                  </span>
                </div>

                <div className="public-service-content">
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>

                  <button
                    type="button"
                    className="public-service-explore"
                    aria-expanded={expandedService === service.title}
                    onClick={() => toggleService(service.title)}
                  >
                    {expandedService === service.title
                      ? 'Hide details ↑'
                      : 'Explore service →'}
                  </button>

                  {expandedService === service.title && (
                    <div className="public-service-details">
                      <h4>About this service</h4>
                      <p>{service.details}</p>

                      <h4>Suitable produce</h4>
                      <p>{service.suitableFor}</p>

                      <a
                        href="/customer"
                        className="public-button primary"
                      >
                        Book This Service →
                      </a>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="public-portals" id="portals">
          <div className="public-section-heading">
            <span className="public-eyebrow">GET STARTED</span>
            <h2>Access your HarvestIQ portal</h2>
            <p>Choose the portal that matches your role.</p>
          </div>

          <div className="public-portal-grid">
            <a href="/customer" className="public-portal-card">
              <span>01 · CUSTOMER</span>
              <h3>Customer Portal</h3>
              <p>Register, sign in and manage your processing bookings.</p>
              <strong>Enter Customer Portal →</strong>
            </a>

            <a href="/vendor" className="public-portal-card">
              <span>02 · VENDOR</span>
              <h3>Vendor Portal</h3>
              <p>Join the vendor network and access your vendor account.</p>
              <strong>Enter Vendor Portal →</strong>
            </a>

            <a href="/admin" className="public-portal-card">
              <span>03 · ADMINISTRATION</span>
              <h3>Admin Portal</h3>
              <p>Access administration and operational management.</p>
              <strong>Admin Login →</strong>
            </a>

            <a href="/staff" className="public-portal-card">
              <span>04 · OPERATIONS</span>
              <h3>Staff Portal</h3>
              <p>Access assigned modules and operational tasks.</p>
              <strong>Staff Login →</strong>
            </a>
          </div>
        </section>

        <section className="public-cta">
          <span className="public-eyebrow">HARVESTIQ</span>
          <h2>Connecting agriculture with smarter processing.</h2>
          <a href="/customer" className="public-button light">
            Get Started
          </a>
        </section>
      </main>

      <footer className="public-footer">
        <a href="/" className="public-footer-brand">HarvestIQ</a>
        <p>Smart agriculture. Accessible processing. Better opportunities.</p>
        <span>
          © {new Date().getFullYear()} HarvestIQ. All rights reserved.
        </span>
      </footer>
    </div>
  )
}

export default PublicLanding
