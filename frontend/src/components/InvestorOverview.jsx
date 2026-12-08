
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

function InvestorOverview() {
  const appData = useApp()

  const farmers = appData.farmers || []
  const bookings = appData.bookings || []
  const units = appData.units || []
  const processingJobs = appData.processingJobs || []

  const totalJobs = processingJobs.length

  const completedJobs = processingJobs.filter(
    job => job.status?.toLowerCase() === 'completed'
  ).length

  const pendingJobs = processingJobs.filter(
    job => job.status?.toLowerCase() === 'pending'
  ).length

  const inProgressJobs = processingJobs.filter(
    job => job.status?.toLowerCase().replace(/[\s-]+/g, '') === 'inprogress'
  ).length

  const totalSeedsProcessed = processingJobs.reduce(
    (total, job) => total + (Number(job.seedQuantity) || 0),
    0
  )

  const totalOilExtracted = processingJobs.reduce(
    (total, job) => total + (Number(job.oilExtracted) || 0),
    0
  )

  const completionRate = totalJobs
    ? Math.round((completedJobs / totalJobs) * 100)
    : 0

  const activeUnitIds = new Set(
    processingJobs
      .filter(job =>
        job.status?.toLowerCase().replace(/[\s-]+/g, '') === 'inprogress'
      )
      .map(job => job.unitId)
      .filter(Boolean)
  )

  const unitUtilization = units.length
    ? Math.round((activeUnitIds.size / units.length) * 100)
    : 0

  const formatNumber = value =>
    new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 2
    }).format(value)

  return (
    <div className="investor-page">

      {/* HERO SECTION */}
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

        <h2>
          Processing facilities that move closer to farmers.
        </h2>

        <p>
          HarvestIQ aims to reduce the distance between agricultural
          production and processing. Our mobile units bring services
          directly to farming communities through a convenient
          toll-processing model.
        </p>
      </section>

      {/* LIVE BUSINESS PERFORMANCE */}
      <section className="investor-live-performance">
        <div className="investor-section-heading">
          <span className="investor-eyebrow">
            LIVE BUSINESS PERFORMANCE
          </span>

          <h2>Our operational performance at a glance.</h2>

          <p>
            Business metrics calculated from the data recorded in the
            HarvestIQ management platform.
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
            <h3>{formatNumber(totalJobs)}</h3>
            <p>Processing Jobs</p>
          </article>

          <article className="investor-metric-card">
            <span>🌾</span>
            <h3>{formatNumber(totalSeedsProcessed)}</h3>
            <p>Total Seeds Processed</p>
          </article>

          <article className="investor-metric-card">
            <span>🫒</span>
            <h3>{formatNumber(totalOilExtracted)}</h3>
            <p>Total Oil Extracted</p>
          </article>

          <article className="investor-metric-card">
            <span>✅</span>
            <h3>{completionRate}%</h3>
            <p>Job Completion Rate</p>
          </article>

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
              <strong>{pendingJobs}</strong>
              <p>Pending Jobs</p>
            </div>

            <div>
              <span className="operation-dot progress-dot"></span>
              <strong>{inProgressJobs}</strong>
              <p>In Progress</p>
            </div>

            <div>
              <span className="operation-dot completed-dot"></span>
              <strong>{completedJobs}</strong>
              <p>Completed Jobs</p>
            </div>

            <div>
              <span className="operation-dot unit-dot"></span>
              <strong>{unitUtilization}%</strong>
              <p>Mobile Unit Utilization</p>
            </div>

          </div>

          <div className="investor-progress-section">
            <div className="investor-progress-label">
              <span>Processing completion</span>
              <strong>{completionRate}%</strong>
            </div>

            <div className="investor-progress-track">
              <div
                className="investor-progress-fill"
                style={{ width: `${completionRate}%` }}
              ></div>
            </div>
          </div>

          <small className="investor-data-note">
            Unit utilization represents the share of registered mobile
            units currently assigned to in-progress processing jobs.
            Figures depend on the records entered into the platform.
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
          <span className="investor-eyebrow">
            OUR CAPABILITIES
          </span>

          <h2>One platform. Multiple processing services.</h2>

          <p>
            Essential post-harvest services delivered through mobile units.
          </p>
        </div>

        <div className="investor-service-grid">
          {services.map(service => (
            <article
              className="investor-service-card"
              key={service.title}
            >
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

        <span className="investor-eyebrow">
          BUSINESS MODEL
        </span>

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
          <span className="investor-eyebrow">
            GROWTH OPPORTUNITY
          </span>

          <h2>Built for scalable village-level operations.</h2>

          <p>
            The platform can expand through additional mobile units,
            new village networks, service categories and strategic
            agricultural partnerships.
          </p>
        </div>

        <div className="growth-points">

          <div>
            🚛 <strong>Expand mobile unit network</strong>
          </div>

          <div>
            📍 <strong>Reach more farming communities</strong>
          </div>

          <div>
            🤝 <strong>Build local partnerships</strong>
          </div>

          <div>
            📊 <strong>Use operational data for decisions</strong>
          </div>

        </div>

      </section>

      {/* FOOTER */}
      <section className="investor-footer">

        <span>🌱 HARVESTIQ</span>

        <h2>
          Bringing processing closer to agriculture.
        </h2>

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
