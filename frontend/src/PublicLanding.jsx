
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
    alt: 'Cold press oil extraction service'
  },
  {
    title: 'Cleaning',
    description: 'Remove dust, dirt and unwanted materials from agricultural produce.',
    image: cleaningImage,
    alt: 'Agricultural produce cleaning service'
  },
  {
    title: 'Grading',
    description: 'Sort agricultural produce based on quality, size and standards.',
    image: gradingImage,
    alt: 'Agricultural produce grading service'
  },
  {
    title: 'Dehydration',
    description: 'Reduce moisture content to support better storage and preservation.',
    image: dehydrationImage,
    alt: 'Agricultural dehydration service'
  }
]

function PublicLanding() {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="public-landing">
      <header className="public-header">
        <a href="/" className="public-brand" onClick={closeMenu}>
          <img src="/harvestiq-logo.webp" alt="HarvestIQ logo" />
          <span>Harvest<span>IQ</span></span>
        </a>

        <button
          className="public-menu-toggle"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          &#9776;
        </button>

        <nav className={menuOpen ? 'public-nav open' : 'public-nav'}>
          <a href="#home" onClick={closeMenu}>Home</a>
          <a href="#about" onClick={closeMenu}>About</a>
          <a href="#services" onClick={closeMenu}>Services</a>
          <a href="#portals" onClick={closeMenu}>Portals</a>
          <a href="/customer" onClick={closeMenu}>Customer</a>
          <a href="/vendor" onClick={closeMenu}>Vendor</a>
        </nav>

        <a className="public-header-login" href="/admin">
          Admin Login
        </a>
      </header>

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
              <a href="#services" className="public-button primary">
                Explore Our Services
              </a>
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
                  <img src={service.image} alt={service.alt} loading="lazy" />
                  <span className="public-service-number">
                    0{index + 1}
                  </span>
                </div>
                <div className="public-service-content">
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <a href="/customer">Explore service →</a>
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
        <span>© {new Date().getFullYear()} HarvestIQ. All rights reserved.</span>
      </footer>
    </div>
  )
}

export default PublicLanding
