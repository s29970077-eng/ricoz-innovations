
import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import './InvestorOverview.css'

const services = [
  {
    icon: '🧹',
    title: 'Cleaning',
    description: 'Remove dust, dirt and unwanted materials from agricultural produce.'
  },
  {
    icon: '📦',
    title: 'Grading',
    description: 'Sort produce based on size, quality and grade.'
  },
  {
    icon: '☀️',
    title: 'Dehydration',
    description: 'Reduce moisture and improve storage life of farm produce.'
  },
  {
    icon: '🫒',
    title: 'Cold Press Oil',
    description: 'Extract quality oil while preserving natural properties.'
  }
]

const normalizeStatus = status =>
  String(status || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')

const formatNumber = value =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2
  }).format(Number(value) || 0)

const safeArray = value => Array.isArray(value) ? value : []

function InvestorOverview() {
  const appData = useApp()

  const farmers = safeArray(appData.farmers)
  const bookings = safeArray(appData.bookings)
  const units = safeArray(appData.units)
  const processingJobs = safeArray(appData.processingJobs)
  const payments = safeArray(appData.payments)

  const metrics = useMemo(() => {
    const completedJobs = processingJobs.filter(
      job => normalizeStatus(job.status) === 'completed'
    ).length

    const pendingJobs = processingJobs.filter(
      job => normalizeStatus(job.status) === 'pending'
    ).length

    const inProgressJobs = processingJobs.filter(
      job => normalizeStatus(job.status) === 'inprogress'
    ).length

    const cancelledJobs = processingJobs.filter(
      job => normalizeStatus(job.status) === 'cancelled'
    ).length

    const totalJobs = processingJobs.length

    const totalSeedsProcessed = processingJobs.reduce(
      (total, job) =>
        total + (Number(job.seedQuantity ?? job.quantity) || 0),
      0
    )

    const totalOilExtracted = processingJobs.reduce(
      (total, job) =>
        total + (Number(job.oilExtracted) || 0),
      0
    )

    const completionRate = totalJobs
      ? Math.round((completedJobs / totalJobs) * 100)
      : 0

    const activeUnitIds = new Set(
      processingJobs
        .filter(job => normalizeStatus(job.status) === 'inprogress')
        .map(job => job.unit?._id || job.unit?.id || job.unitId || job.unit)
        .filter(Boolean)
        .map(String)
    )

    const unitUtilization = units.length
      ? Math.min(100, Math.round((activeUnitIds.size / units.length) * 100))
      : 0

    const confirmedBookings = bookings.filter(
      booking => normalizeStatus(booking.status) === 'confirmed'
    ).length

    const completedBookings = bookings.filter(
      booking => normalizeStatus(booking.status) === 'completed'
    ).length

    const pendingBookings = bookings.filter(
      booking => normalizeStatus(booking.status) === 'pending'
    ).length

    const completedPayments = payments.filter(
      payment => normalizeStatus(payment.status) === 'completed'
    )

    const recordedRevenue = completedPayments.reduce(
      (total, payment) => total + (Number(payment.amount) || 0),
      0
    )

    const cancelledBookings = bookings.filter(
      booking => normalizeStatus(booking.status) === 'cancelled'
    ).length

    return {
      totalJobs,
      completedJobs,
      pendingJobs,
      inProgressJobs,
      cancelledJobs,
      totalSeedsProcessed,
      totalOilExtracted,
      completionRate,
      unitUtilization,
      confirmedBookings,
      completedBookings,
      pendingBookings,
      cancelledBookings,
      recordedRevenue
    }
  }, [processingJobs, bookings, payments, units])

  return (
    <div className="investor-page">

      {/* HERO */}
      <section className="investor-hero">
        <div className="investor-hero-content">
          <span className="investor-tag">
            🌱 HARVESTIQ | INVESTOR OVERVIEW
          </span>

          <h1>
            Transforming Agriculture Through Mobile Processing
          </h1>

          <p>
            Bringing essential agricultural processing infrastructure
            directly to farmers through technology-enabled mobile units.
          </p>

          <a href="#business-model" className="investor-cta">
            Explore Our Business Model →
          </a>
        </div>

        <div className="investor-hero-art">🚜</div>
      </section>

      {/* INTRODUCTION */}
      <section className="investor-intro">
        <span className="investor-eyebrow">THE HARVESTIQ VISION</span>

        <h2>Processing facilities that move closer to farmers.</h2>

        <p>
          HarvestIQ aims to reduce the distance between agricultural
          production and processing. Our mobile units bring services
          directly to farming communities through a convenient
          toll-processing model.
        </p>
      </section>

      {/* BUSINESS PERFORMANCE */}
      <section className="investor-live-performance">
        <div className="investor-section-heading">
          <span className="investor-eyebrow">
            RECORDED BUSINESS PERFORMANCE
          </span>

          <h2>Our operational performance at a glance.</h2>

          <p>
            Metrics calculated from records currently available in
            the HarvestIQ management platform.
          </p>
        </div>

        <div className="investor-metrics-grid">

          <article className="investor-metric-card">
            <span>👨‍🌾</span>
            <h3>{formatNumber(farmers.length)}</h3>
            <p>Registered Farmers</p>
          </article>

          <article className="investor-metric-card">
            <span>📋</span>
            <h3>{formatNumber(bookings.length)}</h3>
            <p>Total Bookings</p>
          </article>

          <article className="investor-metric-card">
            <span>⚙️</span>
            <h3>{formatNumber(metrics.totalJobs)}</h3>
            <p>Processing Jobs</p>
          </article>

          <article className="investor-metric-card">
            <span>🌾</span>
            <h3>{formatNumber(metrics.totalSeedsProcessed)}</h3>
            <p>Total Seeds Processed</p>
          </article>

          <article className="investor-metric-card">
            <span>🫒</span>
            <h3>{formatNumber(metrics.totalOilExtracted)}</h3>
            <p>Total Oil Extracted</p>
          </article>

          <article className="investor-metric-card">
            <span>✅</span>
            <h3>{metrics.completionRate}%</h3>
            <p>Job Completion Rate</p>
          </article>

        </div>

        {/* RECORDED REVENUE */}
        <div className="investor-operations-panel">
          <div className="investor-operations-heading">
            <div>
              <span className="investor-eyebrow">
                PAYMENT PERFORMANCE
              </span>
              <h3>Recorded revenue</h3>
            </div>
          </div>

          <h2>₹{formatNumber(metrics.recordedRevenue)}</h2>

          <small className="investor-data-note">
            Calculated from payment records marked Completed.
            This is recorded payment value, not audited revenue or profit.
          </small>
        </div>

        {/* OPERATIONS OVERVIEW */}
        <div className="investor-operations-panel">

          <div className="investor-operations-heading">
            <div>
              <span className="investor-eyebrow">
                OPERATIONS OVERVIEW
              </span>

              <h3>Processing and mobile unit status</h3>
            </div>
          </div>

          <div className="investor-operation-stats">

            <div>
              <span className="operation-dot pending-dot"></span>
              <strong>{metrics.pendingJobs}</strong>
              <p>Pending Jobs</p>
            </div>

            <div>
              <span className="operation-dot progress-dot"></span>
              <strong>{metrics.inProgressJobs}</strong>
              <p>In Progress</p>
            </div>

            <div>
              <span className="operation-dot completed-dot"></span>
              <strong>{metrics.completedJobs}</strong>
              <p>Completed Jobs</p>
            </div>

            <div>
              <span className="operation-dot unit-dot"></span>
              <strong>{metrics.unitUtilization}%</strong>
              <p>Mobile Unit Utilization</p>
            </div>

          </div>

          <div className="investor-progress-section">
            <div className="investor-progress-label">
              <span>Processing completion</span>
              <strong>{metrics.completionRate}%</strong>
            </div>

            <div
              className="investor-progress-track"
              role="progressbar"
              aria-valuenow={metrics.completionRate}
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                className="investor-progress-fill"
                style={{ width: `${metrics.completionRate}%` }}
              ></div>
            </div>
          </div>

          <div className="investor-operation-stats">
            <div>
              <strong>{metrics.cancelledJobs}</strong>
              <p>Cancelled Jobs</p>
            </div>
            <div>
              <strong>{metrics.confirmedBookings}</strong>
              <p>Confirmed Bookings</p>
            </div>
            <div>
              <strong>{metrics.completedBookings}</strong>
              <p>Completed Bookings</p>
            </div>
            <div>
              <strong>{metrics.pendingBookings}</strong>
              <p>Pending Bookings</p>
            </div>
          </div>

          <small className="investor-data-note">
            Unit utilization estimates the share of registered units
            associated with in-progress jobs. Cancelled jobs are excluded
            from the completion-rate denominator only if you later choose
            to change the business reporting definition; currently all
            recorded jobs are included.
          </small>

        </div>
      </section>

      {/* PROBLEM AND SOLUTION */}
      <section className="investor-problem-grid">

        <article className="investor-info-card problem-card">
          <span>⚠️ THE CHALLENGE</span>
          <h3>Challenges faced by farmers</h3>

          <ul>
            <li>Limited access to nearby processing facilities</li>
            <li>Transportation and logistics expenses</li>
            <li>Post-harvest handling difficulties</li>
            <li>Limited value addition at the farm level</li>
          </ul>
        </article>

        <article className="investor-info-card solution-card">
          <span>💡 OUR SOLUTION</span>
          <h3>Processing at the farmer's doorstep</h3>

          <ul>
            <li>Truck-mounted mobile processing units</li>
            <li>Multiple services in one operating platform</li>
            <li>Village-based service scheduling</li>
            <li>Digital booking and operational management</li>
          </ul>
        </article>

      </section>

      {/* SERVICES */}
      <section className="investor-services">

        <div className="investor-section-heading">
          <span className="investor-eyebrow">OUR CAPABILITIES</span>
          <h2>One platform. Multiple processing services.</h2>
          <p>
            Essential post-harvest services delivered through mobile units.
          </p>
        </div>

        <div className="investor-service-grid">
          {services.map(service => (
            <article className="investor-service-card" key={service.title}>
              <span className="investor-service-icon">
                {service.icon}
              </span>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
            </article>
          ))}
        </div>

      </section>

      {/* BUSINESS MODEL */}
      <section className="investor-model" id="business-model">

        <span className="investor-eyebrow">BUSINESS MODEL</span>

        <h2>A service-based toll processing model.</h2>

        <p>
          Farmers book a processing service and pay a service fee
          based on the quantity processed and applicable pricing unit.
        </p>

        <div className="investor-flow">

          <div>
            <span>01</span>
            <h3>Farmer Booking</h3>
            <p>Farmer requests a service.</p>
          </div>

          <div>
            <span>02</span>
            <h3>Unit Allocation</h3>
            <p>Mobile unit is assigned.</p>
          </div>

          <div>
            <span>03</span>
            <h3>Processing</h3>
            <p>Produce is processed.</p>
          </div>

          <div>
            <span>04</span>
            <h3>Service Payment</h3>
            <p>Farmer pays the applicable fee.</p>
          </div>

        </div>
      </section>

      {/* GROWTH OPPORTUNITY */}
      <section className="investor-growth">

        <div>
          <span className="investor-eyebrow">GROWTH OPPORTUNITY</span>

          <h2>Built for scalable village-level operations.</h2>

          <p>
            The platform can expand through additional mobile units,
            new village networks, service categories and strategic
            agricultural partnerships.
          </p>
        </div>

        <div className="growth-points">
          <div>🚛 <strong>Expand mobile unit network</strong></div>
          <div>📍 <strong>Reach more farming communities</strong></div>
          <div>🤝 <strong>Build local partnerships</strong></div>
          <div>📊 <strong>Use operational data for decisions</strong></div>
        </div>

      </section>

      {/* FOOTER */}
      <section className="investor-footer">

        <span>🌱 HARVESTIQ</span>

        <h2>Bringing processing closer to agriculture.</h2>

        <p>
          Technology · Accessibility · Agricultural Value Addition
        </p>

        <small>
          Investor presentation concept. Market size, financial
          projections and operational performance require validated
          business data.
        </small>

      </section>

    </div>
  )
}

export default InvestorOverview
