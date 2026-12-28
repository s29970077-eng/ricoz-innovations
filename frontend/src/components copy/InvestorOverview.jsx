import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import './InvestorOverview.css'

const services = [
  {
    icon: 'C',
    title: 'Cleaning',
    description: 'Remove dust, dirt and unwanted materials from agricultural produce.'
  },
  {
    icon: 'G',
    title: 'Grading',
    description: 'Sort produce based on size, quality and grade.'
  },
  {
    icon: 'D',
    title: 'Dehydration',
    description: 'Reduce moisture and improve storage life of farm produce.'
  },
  {
    icon: 'O',
    title: 'Cold Press Oil',
    description: 'Extract quality oil while preserving natural properties.'
  }
]

const normalizeStatus = status =>
  String(status || '').trim().toLowerCase().replace(/[\s_-]+/g, '')

const normalizeService = service =>
  String(service || '').trim().toLowerCase().replace(/[\s_-]+/g, '')

const safeArray = value => Array.isArray(value) ? value : []

const safeNumber = value => {
  if (value === null || value === undefined || value === '') return 0
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const formatNumber = value =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2
  }).format(safeNumber(value))

const formatCurrency = value =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(safeNumber(value))

const getId = value => {
  if (!value) return ''
  if (typeof value === 'object') {
    return String(value._id || value.id || '')
  }
  return String(value)
}

const getQuantityUnit = job =>
  String(job?.quantityUnit || '').trim().toLowerCase()

const getSeedQuantity = job =>
  safeNumber(job?.seedQuantity ?? job?.quantity)

const isColdPressJob = job =>
  normalizeService(job?.serviceType || job?.service) ===
  'coldpresstoilextraction'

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
    const eligibleJobs = Math.max(0, totalJobs - cancelledJobs)

    // Keep quantities in their recorded units.
    // Unknown or missing units are never silently treated as kg.
    const seedTotals = {
      kg: 0,
      quintal: 0,
      batch: 0,
      other: 0
    }

    processingJobs.forEach(job => {
      const quantity = getSeedQuantity(job)
      const unit = getQuantityUnit(job)

      if (Object.prototype.hasOwnProperty.call(seedTotals, unit)) {
        seedTotals[unit] += quantity
      } else {
        seedTotals.other += quantity
      }
    })

    const coldPressJobs = processingJobs.filter(isColdPressJob)

    // The current ProcessingJob model has no separate oil output unit.
    // Displayed oil output is therefore explicitly labelled as kg assumed.
    const totalOilExtracted = coldPressJobs.reduce(
      (total, job) => total + safeNumber(job.oilExtracted),
      0
    )

    // Only kg/quintal input jobs can contribute to indicative yield.
    // Oil output is assumed to be kg because no output-unit field exists.
    const comparableColdPressJobs = coldPressJobs.filter(job =>
      ['kg', 'quintal'].includes(getQuantityUnit(job))
    )

    const comparableSeedKg = comparableColdPressJobs.reduce(
      (total, job) => {
        const quantity = getSeedQuantity(job)
        const unit = getQuantityUnit(job)

        return total + (unit === 'quintal' ? quantity * 100 : quantity)
      },
      0
    )

    const comparableOilKg = comparableColdPressJobs.reduce(
      (total, job) => total + safeNumber(job.oilExtracted),
      0
    )

    const oilYield = comparableSeedKg > 0
      ? (comparableOilKg / comparableSeedKg) * 100
      : null

    // Cancelled jobs are excluded from the completion-rate denominator.
    const completionRate = eligibleJobs > 0
      ? Math.round((completedJobs / eligibleJobs) * 100)
      : 0

    // This is an active-unit count estimate, not hours or capacity usage.
    const activeUnitIds = new Set(
      processingJobs
        .filter(job => normalizeStatus(job.status) === 'inprogress')
        .map(job => getId(job.unit || job.unitId))
        .filter(Boolean)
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

    const cancelledBookings = bookings.filter(
      booking => normalizeStatus(booking.status) === 'cancelled'
    ).length

    const completedPayments = payments.filter(
      payment => normalizeStatus(payment.status) === 'completed'
    )

    const recordedRevenue = completedPayments.reduce(
      (total, payment) => total + safeNumber(payment.amount),
      0
    )

    return {
      totalJobs,
      completedJobs,
      pendingJobs,
      inProgressJobs,
      cancelledJobs,
      eligibleJobs,
      seedTotals,
      totalOilExtracted,
      coldPressJobCount: coldPressJobs.length,
      oilYield,
      completionRate,
      unitUtilization,
      confirmedBookings,
      completedBookings,
      pendingBookings,
      cancelledBookings,
      recordedRevenue
    }
  }, [processingJobs, bookings, payments, units])

  const hasBackendError = Boolean(appData.backendDataError)
  const isLoading = Boolean(appData.loadingBackendData)

  return (
    <div className="investor-page">

      {/* HERO */}
      <section className="investor-hero">
        <div className="investor-hero-content">
          <span className="investor-tag">
            HARVESTIQ | INVESTOR OVERVIEW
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

        <div className="investor-hero-art" aria-hidden="true">
          HARVESTIQ
        </div>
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

        {isLoading && (
          <p className="investor-data-note" role="status">
            Loading available business records...
          </p>
        )}

        {hasBackendError && (
          <p className="investor-data-warning" role="alert">
            Some records could not be loaded. Displayed figures may be
            incomplete and should not be treated as final business totals.
          </p>
        )}

        <div className="investor-metrics-grid">

          <article className="investor-metric-card">
            <span aria-hidden="true">F</span>
            <h3>{formatNumber(farmers.length)}</h3>
            <p>Registered Farmers</p>
          </article>

          <article className="investor-metric-card">
            <span aria-hidden="true">B</span>
            <h3>{formatNumber(bookings.length)}</h3>
            <p>Total Bookings</p>
          </article>

          <article className="investor-metric-card">
            <span aria-hidden="true">P</span>
            <h3>{formatNumber(metrics.totalJobs)}</h3>
            <p>Processing Jobs</p>
          </article>

          <article className="investor-metric-card">
            <span aria-hidden="true">S</span>
            <h3>{formatNumber(metrics.seedTotals.kg)} kg</h3>
            <p>Seeds Processed — kg records</p>
            <small className="investor-data-note">
              Quintal: {formatNumber(metrics.seedTotals.quintal)} |
              Batch: {formatNumber(metrics.seedTotals.batch)} |
              Other/unknown: {formatNumber(metrics.seedTotals.other)}
            </small>
          </article>

          <article className="investor-metric-card">
            <span aria-hidden="true">O</span>
            <h3>{formatNumber(metrics.totalOilExtracted)} kg*</h3>
            <p>Recorded Cold Press Oil Output</p>
            <small className="investor-data-note">
              *Assumes oil output is recorded in kg; the model has no
              separate output-unit field.
            </small>
          </article>

          <article className="investor-metric-card">
            <span aria-hidden="true">%</span>
            <h3>{metrics.completionRate}%</h3>
            <p>Job Completion Rate</p>
            <small className="investor-data-note">
              Cancelled jobs are excluded from the calculation.
            </small>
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

          <h2 className="investor-revenue">
            {formatCurrency(metrics.recordedRevenue)}
          </h2>

          <small className="investor-data-note">
            Sum of payment records marked Completed. This is recorded
            payment value, not audited revenue, net income or profit.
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
              <p>Estimated Active-Unit Ratio</p>
            </div>

          </div>

          <div className="investor-progress-section">
            <div className="investor-progress-label">
              <span>Eligible Job Completion</span>
              <strong>{metrics.completionRate}%</strong>
            </div>

            <div
              className="investor-progress-track"
              role="progressbar"
              aria-label="Eligible processing job completion"
              aria-valuenow={metrics.completionRate}
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                className="investor-progress-fill"
                style={{ width: `${metrics.completionRate}%` }}
              />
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
            Completion rate = completed jobs divided by all non-cancelled
            processing jobs. Active-unit ratio counts distinct units linked
            to in-progress jobs divided by registered units. It does not
            measure operating hours, workload or processing capacity.
          </small>

          <div className="investor-operation-stats investor-yield-stats">
            <div>
              <strong>{metrics.coldPressJobCount}</strong>
              <p>Cold Press Jobs</p>
            </div>

            <div>
              <strong>
                {metrics.oilYield === null
                  ? 'N/A'
                  : `${formatNumber(metrics.oilYield)}%`}
              </strong>
              <p>Indicative Oil Yield</p>
            </div>
          </div>

          <small className="investor-data-note">
            Indicative yield uses Cold Press jobs with kg or quintal input
            quantities only. Quintals are converted to kg. Oil output is
            assumed to be kg because the model does not store an output unit.
            Batch and unknown-unit input records are excluded.
          </small>

        </div>
      </section>

      {/* PROBLEM AND SOLUTION */}
      <section className="investor-problem-grid">

        <article className="investor-info-card problem-card">
          <span>THE CHALLENGE</span>
          <h3>Challenges faced by farmers</h3>

          <ul>
            <li>Limited access to nearby processing facilities</li>
            <li>Transportation and logistics expenses</li>
            <li>Post-harvest handling difficulties</li>
            <li>Limited value addition at the farm level</li>
          </ul>
        </article>

        <article className="investor-info-card solution-card">
          <span>OUR SOLUTION</span>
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
          <div>Expand mobile unit network</div>
          <div>Reach more farming communities</div>
          <div>Build agricultural partnerships</div>
        </div>

      </section>

      {/* CLOSING */}
      <section className="investor-closing">
        <span className="investor-eyebrow">HARVESTIQ</span>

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