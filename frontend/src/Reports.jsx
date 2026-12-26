
import { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'
import { useApp } from './context/AppContext'
import './Reports.css'

const STATUS_COLORS = {
  Pending: '#E9B949',
  Confirmed: '#3985C5',
  'In Progress': '#3985C5',
  Completed: '#2D8051',
  Cancelled: '#D96B6B',
  Other: '#8B7BA8'
}

const normalizeStatus = value =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')

const isStatus = (record, status) =>
  normalizeStatus(record?.status) === normalizeStatus(status)

const amountOf = payment => Number(payment?.amount || 0)

const formatCurrency = amount =>
  '₹' + Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })

const parseDate = value => {
  if (!value) return null

  const raw = String(value).trim()
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T12:00:00`)
    : new Date(raw)

  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const readStaffUser = () => {
  try {
    return JSON.parse(
      localStorage.getItem('harvestiq_staff_user') || 'null'
    ) || {}
  } catch {
    return {}
  }
}

const getModulePermission = (user, moduleName) => {
  const assignedModules = Array.isArray(user?.assignedModules)
    ? user.assignedModules
    : []

  const permissions = user?.permissions || {}

  const modulePermissions =
    permissions instanceof Map
      ? permissions.get(moduleName)
      : permissions[moduleName]

  const canView =
    modulePermissions instanceof Map
      ? modulePermissions.get('view') === true
      : modulePermissions?.view === true

  return assignedModules.includes(moduleName) && canView
}

function Reports() {
  const appData = useApp() || {}

  const isStaffPortal = window.location.pathname
    .toLowerCase()
    .startsWith('/staff')

  const staffUser = useMemo(
    () => isStaffPortal ? readStaffUser() : {},
    [isStaffPortal]
  )

  const canView = moduleName =>
    !isStaffPortal || getModulePermission(staffUser, moduleName)

  const access = {
    farmers: canView('farmers'),
    bookings: canView('bookings'),
    services: canView('services'),
    units: canView('units'),
    payments: canView('payments'),
    processing: canView('processing')
  }

  // AppContext loads only modules the current account is permitted to view.
  // Reports deliberately does not make separate requests to protected APIs.
  const farmers = access.farmers && Array.isArray(appData.farmers)
    ? appData.farmers
    : []

  const bookings = access.bookings && Array.isArray(appData.bookings)
    ? appData.bookings
    : []

  const services = access.services && Array.isArray(appData.services)
    ? appData.services
    : []

  const units = access.units && Array.isArray(appData.units)
    ? appData.units
    : []

  const payments = access.payments && Array.isArray(appData.payments)
    ? appData.payments
    : []

  const processingJobs =
    access.processing && Array.isArray(appData.processingJobs)
      ? appData.processingJobs
      : []

  const [analyticsRange, setAnalyticsRange] = useState('6m')
  const [analyticsVillage, setAnalyticsVillage] = useState('all')
  const [lastUpdated, setLastUpdated] = useState(null)

  const loading = Boolean(appData.loadingBackendData)
  const error = appData.backendDataError || ''

  useEffect(() => {
    if (!loading) setLastUpdated(new Date())
  }, [loading])

  const pendingBookings = bookings.filter(
    item => isStatus(item, 'Pending')
  ).length

  const confirmedBookings = bookings.filter(
    item => isStatus(item, 'Confirmed')
  ).length

  const completedBookings = bookings.filter(
    item => isStatus(item, 'Completed')
  ).length

  const inProgressBookings = bookings.filter(
    item => isStatus(item, 'In Progress')
  ).length

  const cancelledBookings = bookings.filter(
    item => isStatus(item, 'Cancelled')
  ).length

  const knownBookingStatuses = [
    'pending',
    'confirmed',
    'completed',
    'inprogress',
    'cancelled'
  ]

  const otherBookings = bookings.filter(
    item => !knownBookingStatuses.includes(normalizeStatus(item.status))
  ).length

  const availableUnits = units.filter(
    item => isStatus(item, 'Available')
  ).length

  const isOilBooking = booking => {
    const serviceName = String(
      booking.service || booking.serviceName || ''
    ).toLowerCase()

    return (
      serviceName.includes('oil') ||
      serviceName.includes('cold press') ||
      serviceName.includes('cold-press') ||
      serviceName.includes('expeller')
    )
  }

  const oilBookings = bookings.filter(isOilBooking)

  const oilBookingQuantities = oilBookings.reduce((totals, booking) => {
    const quantity = Number(booking.quantity || 0)
    const unit = String(booking.quantityUnit || 'unspecified')
      .trim()
      .toLowerCase()

    if (Number.isFinite(quantity)) {
      totals[unit] = (totals[unit] || 0) + quantity
    }

    return totals
  }, {})

  const oilQuantityLabel =
    Object.entries(oilBookingQuantities)
      .map(([unit, quantity]) =>
        `${quantity.toLocaleString('en-IN')} ${unit}`
      )
      .join(', ') || '0'

  const totalProcessingJobs = processingJobs.length

  const pendingProcessingJobs = processingJobs.filter(
    item => isStatus(item, 'Pending')
  ).length

  const activeProcessingJobs = processingJobs.filter(
    item => isStatus(item, 'In Progress')
  ).length

  const completedProcessingJobs = processingJobs.filter(
    item => isStatus(item, 'Completed')
  ).length

  const totalSeedsProcessed = processingJobs.reduce(
    (sum, item) => sum + Number(item.seedQuantity || 0),
    0
  )

  const totalOilExtracted = processingJobs.reduce(
    (sum, item) => sum + Number(item.oilExtracted || 0),
    0
  )

  const completedPayments = payments.filter(
    item => isStatus(item, 'Completed')
  )

  const pendingPaymentRecords = payments.filter(
    item => isStatus(item, 'Pending')
  )

  const failedPaymentRecords = payments.filter(
    item => isStatus(item, 'Failed')
  )

  const refundedPaymentRecords = payments.filter(
    item => isStatus(item, 'Refunded')
  )

  const totalRevenue = completedPayments.reduce(
    (sum, item) => sum + amountOf(item),
    0
  )

  const pendingPayments = pendingPaymentRecords.reduce(
    (sum, item) => sum + amountOf(item),
    0
  )

  const failedPayments = failedPaymentRecords.reduce(
    (sum, item) => sum + amountOf(item),
    0
  )

  const serviceData = services.map(service => ({
    name: service.name || 'Unnamed service',
    bookings: bookings.filter(
      booking =>
        String(booking.service || booking.serviceName || '').toLowerCase() ===
        String(service.name || '').toLowerCase()
    ).length
  }))

  const rangeStart = useMemo(() => {
    if (analyticsRange === 'all') return null

    const date = new Date()

    if (analyticsRange === '30d') {
      date.setDate(date.getDate() - 30)
    } else {
      date.setDate(1)
      date.setMonth(
        date.getMonth() - (analyticsRange === '3m' ? 3 : 6)
      )
    }

    date.setHours(0, 0, 0, 0)
    return date
  }, [analyticsRange])

  const isWithinRange = value => {
    if (analyticsRange === 'all') return true

    const date = parseDate(value)
    return Boolean(date && date >= rangeStart)
  }

  const villageOptions = [
    ...new Set(
      bookings.map(item =>
        String(item.village || item.farmerVillage || '').trim()
      ).filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  const analyticsBookings = bookings.filter(booking => {
    const date = booking.date || booking.createdAt
    const village = String(
      booking.village || booking.farmerVillage || 'Unknown village'
    ).trim()

    return (
      isWithinRange(date) &&
      (analyticsVillage === 'all' || village === analyticsVillage)
    )
  })

  const analyticsProcessingJobs = processingJobs.filter(item =>
    isWithinRange(
      item.completionDate || item.processingDate || item.createdAt
    )
  )

  const analyticsPayments = payments.filter(item =>
    isWithinRange(item.paymentDate || item.createdAt)
  )

  const analyticsCompletedPayments = analyticsPayments.filter(
    item => isStatus(item, 'Completed')
  )

  const villageMap = new Map()

  analyticsBookings.forEach(booking => {
    const village = String(
      booking.village || booking.farmerVillage || 'Unknown village'
    ).trim() || 'Unknown village'

    if (!villageMap.has(village)) {
      villageMap.set(village, {
        village,
        bookings: 0,
        quantities: {}
      })
    }

    const entry = villageMap.get(village)
    entry.bookings += 1

    const quantity = Number(booking.quantity || 0)
    const unit = String(booking.quantityUnit || 'unspecified').trim()

    if (Number.isFinite(quantity)) {
      entry.quantities[unit] = (entry.quantities[unit] || 0) + quantity
    }
  })

  const villageDemandData = Array.from(villageMap.values())
    .map(entry => ({
      ...entry,
      quantityBreakdown: Object.entries(entry.quantities).map(
        ([unit, quantity]) => ({ unit, quantity })
      )
    }))
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 8)

  const totalVillagesRepresented = villageMap.size

  const analyticsPeriodLabel = {
    '30d': 'last 30 days',
    '3m': 'last 3 months',
    '6m': 'last 6 months',
    all: 'all available time'
  }[analyticsRange]

  const bookingScopeLabel = analyticsVillage === 'all'
    ? analyticsPeriodLabel
    : `${analyticsPeriodLabel} in ${analyticsVillage}`

  const trendDateValues = [
    ...analyticsBookings.map(item => item.date || item.createdAt),
    ...analyticsProcessingJobs.map(
      item => item.completionDate || item.processingDate || item.createdAt
    ),
    ...analyticsCompletedPayments.map(
      item => item.paymentDate || item.createdAt
    )
  ]

  const validTrendDates = trendDateValues
    .map(parseDate)
    .filter(Boolean)

  const earliestTrendDate = validTrendDates.length
    ? new Date(Math.min(...validTrendDates.map(date => date.getTime())))
    : null

  const trendStartDate =
    analyticsRange === 'all' ? earliestTrendDate : rangeStart

  const now = new Date()

  const monthCount = trendStartDate
    ? Math.min(
        120,
        Math.max(
          1,
          (now.getFullYear() - trendStartDate.getFullYear()) * 12 +
          now.getMonth() - trendStartDate.getMonth() + 1
        )
      )
    : 6

  const monthlyTrendData = Array.from({ length: monthCount }, (_, index) => {
    const monthDate = new Date(
      now.getFullYear(),
      now.getMonth() - (monthCount - 1 - index),
      1
    )

    return {
      key: `${monthDate.getFullYear()}-${String(
        monthDate.getMonth() + 1
      ).padStart(2, '0')}`,
      label: monthDate.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit'
      }),
      bookings: 0,
      completedJobs: 0,
      collections: 0
    }
  })

  const monthlyLookup = new Map(
    monthlyTrendData.map(item => [item.key, item])
  )

  const getMonthKey = value => {
    const date = parseDate(value)
    if (!date) return null

    return `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`
  }

  analyticsBookings.forEach(item => {
    const month = monthlyLookup.get(
      getMonthKey(item.date || item.createdAt)
    )
    if (month) month.bookings += 1
  })

  analyticsProcessingJobs.forEach(item => {
    if (!isStatus(item, 'Completed')) return

    const month = monthlyLookup.get(
      getMonthKey(
        item.completionDate || item.processingDate || item.createdAt
      )
    )
    if (month) month.completedJobs += 1
  })

  analyticsCompletedPayments.forEach(item => {
    const month = monthlyLookup.get(
      getMonthKey(item.paymentDate || item.createdAt)
    )
    if (month) month.collections += amountOf(item)
  })

  const filteredCompletedBookings = analyticsBookings.filter(
    item => isStatus(item, 'Completed')
  ).length

  const completionRate = analyticsBookings.length
    ? (filteredCompletedBookings / analyticsBookings.length) * 100
    : 0

  const filteredPendingProcessingJobs = analyticsProcessingJobs.filter(
    item => isStatus(item, 'Pending')
  ).length

  const filteredPendingPayments = analyticsPayments
    .filter(item => isStatus(item, 'Pending'))
    .reduce((sum, item) => sum + amountOf(item), 0)

  const operationalInsights = []

  if (access.bookings) {
    if (!analyticsBookings.length) {
      operationalInsights.push({
        level: 'info',
        title: 'No bookings in selected scope',
        message: `No booking records were found for ${bookingScopeLabel}. Try another date range or village.`
      })
    } else if (
      analyticsBookings.length >= 5 &&
      completionRate < 50
    ) {
      operationalInsights.push({
        level: 'warning',
        title: 'Low booking completion',
        message: `Only ${completionRate.toFixed(1)}% of bookings in ${bookingScopeLabel} are completed.`
      })
    } else {
      operationalInsights.push({
        level: 'success',
        title: 'Booking completion',
        message: `${completionRate.toFixed(1)}% of bookings in ${bookingScopeLabel} are completed.`
      })
    }

    if (villageDemandData.length) {
      operationalInsights.push({
        level: 'info',
        title: 'Highest booking demand',
        message: `${villageDemandData[0].village} has the highest recorded demand, with ${villageDemandData[0].bookings} bookings.`
      })
    }
  }

  if (access.processing && filteredPendingProcessingJobs > 0) {
    operationalInsights.push({
      level: 'warning',
      title: 'Pending processing jobs',
      message: `${filteredPendingProcessingJobs} processing jobs are awaiting work within ${analyticsPeriodLabel}.`
    })
  }

  if (access.payments && filteredPendingPayments > 0) {
    operationalInsights.push({
      level: 'warning',
      title: 'Pending payment collection',
      message: `${formatCurrency(filteredPendingPayments)} is recorded as pending within ${analyticsPeriodLabel}.`
    })
  }

  const bookingStatusData = [
    { name: 'Pending', value: pendingBookings },
    { name: 'Confirmed', value: confirmedBookings },
    { name: 'Completed', value: completedBookings },
    { name: 'In Progress', value: inProgressBookings },
    { name: 'Cancelled', value: cancelledBookings }
  ]

  if (otherBookings > 0) {
    bookingStatusData.push({ name: 'Other', value: otherBookings })
  }

  const processingStatusData = [
    { name: 'Pending', value: pendingProcessingJobs },
    { name: 'In Progress', value: activeProcessingJobs },
    { name: 'Completed', value: completedProcessingJobs }
  ]

  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx')
      const workbook = XLSX.utils.book_new()

      const summary = [
        { Metric: 'Analytics Date Range', Value: analyticsPeriodLabel },
        {
          Metric: 'Analytics Village',
          Value: analyticsVillage === 'all' ? 'All villages' : analyticsVillage
        },
        { Metric: 'Booking Analytics Scope', Value: bookingScopeLabel }
      ]

      if (access.farmers) {
        summary.push({ Metric: 'Total Farmers', Value: farmers.length })
      }

      if (access.bookings) {
        summary.push(
          { Metric: 'Total Bookings', Value: bookings.length },
          { Metric: 'Pending Bookings', Value: pendingBookings },
          { Metric: 'Confirmed Bookings', Value: confirmedBookings },
          { Metric: 'Completed Bookings', Value: completedBookings },
          { Metric: 'Cancelled Bookings', Value: cancelledBookings },
          { Metric: 'Cold-Press Oil Bookings', Value: oilBookings.length },
          { Metric: 'Oil Booking Quantities', Value: oilQuantityLabel }
        )
      }

      if (access.processing) {
        summary.push(
          { Metric: 'Total Processing Jobs', Value: totalProcessingJobs },
          { Metric: 'Pending Processing Jobs', Value: pendingProcessingJobs },
          { Metric: 'Completed Processing Jobs', Value: completedProcessingJobs },
          { Metric: 'Total Seeds Processed (kg)', Value: totalSeedsProcessed },
          { Metric: 'Total Oil Extracted (litres)', Value: totalOilExtracted }
        )
      }

      if (access.services) {
        summary.push({ Metric: 'Total Services', Value: services.length })
      }

      if (access.units) {
        summary.push(
          { Metric: 'Total Mobile Units', Value: units.length },
          { Metric: 'Available Units', Value: availableUnits }
        )
      }

      if (access.payments) {
        summary.push(
          { Metric: 'Payment Records', Value: payments.length },
          { Metric: 'Collected Payments (INR)', Value: totalRevenue },
          { Metric: 'Pending Payments (INR)', Value: pendingPayments },
          { Metric: 'Failed Payments (INR)', Value: failedPayments }
        )
      }

      const sheets = [{ name: 'Business Summary', data: summary }]

      if (access.farmers) {
        sheets.push({ name: 'Farmers', data: farmers })
      }

      if (access.bookings) {
        sheets.push(
          { name: 'Bookings', data: bookings },
          { name: 'Booking Status', data: bookingStatusData },
          { name: 'Village Demand', data: villageDemandData }
        )
      }

      if (access.services) {
        sheets.push({ name: 'Services', data: services })
      }

      if (access.units) {
        sheets.push({ name: 'Mobile Units', data: units })
      }

      if (access.processing) {
        sheets.push(
          { name: 'Processing Jobs', data: processingJobs },
          { name: 'Processing Status', data: processingStatusData }
        )
      }

      if (access.payments) {
        sheets.push({ name: 'Payments', data: payments })
      }

      if (access.bookings || access.processing || access.payments) {
        sheets.push({
          name: 'Monthly Trends',
          data: monthlyTrendData.map(item => ({
            Month: item.label,
            ...(access.bookings ? { Bookings: item.bookings } : {}),
            ...(access.processing ? { CompletedJobs: item.completedJobs } : {}),
            ...(access.payments ? { CollectionsINR: item.collections } : {})
          }))
        })
      }

      sheets.forEach(sheet => {
        const worksheet = XLSX.utils.json_to_sheet(
          sheet.data.length ? sheet.data : [{ Message: 'No records available' }]
        )
        XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name)
      })

      XLSX.writeFile(workbook, 'HarvestIQ_Operations_Report.xlsx')
    } catch (err) {
      console.error('Excel export error:', err)
      window.alert('Unable to export Excel report.')
    }
  }

  const exportPDF = async () => {
    try {
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF()

      pdf.setFillColor(23, 75, 53)
      pdf.rect(0, 0, 210, 42, 'F')

      pdf.setTextColor(255, 255, 255)
      pdf.setFontSize(21)
      pdf.text('HARVESTIQ', 20, 20)

      pdf.setFontSize(12)
      pdf.text('Business Performance & Operations Report', 20, 31)

      let y = 55

      const addHeading = heading => {
        if (y > 270) {
          pdf.addPage()
          y = 20
        }

        pdf.setTextColor(35, 100, 65)
        pdf.setFontSize(13)
        pdf.text(heading, 20, y)
        y += 10
        pdf.setTextColor(45, 60, 50)
        pdf.setFontSize(10)
      }

      const addLine = line => {
        const lines = pdf.splitTextToSize(String(line), 170)

        if (y + lines.length * 6 > 280) {
          pdf.addPage()
          y = 20
        }

        pdf.text(lines, 20, y)
        y += lines.length * 6 + 2
      }

      addLine(`Generated: ${new Date().toLocaleString('en-IN')}`)
      addLine(`Date range: ${analyticsPeriodLabel}`)
      addLine(`Village: ${analyticsVillage === 'all' ? 'All villages' : analyticsVillage}`)

      addHeading('BUSINESS OVERVIEW')

      if (access.farmers) addLine(`Total Farmers: ${farmers.length}`)

      if (access.bookings) {
        addLine(`Total Bookings: ${bookings.length}`)
        addLine(`Pending Bookings: ${pendingBookings}`)
        addLine(`Confirmed Bookings: ${confirmedBookings}`)
        addLine(`Completed Bookings: ${completedBookings}`)
        addLine(`Cancelled Bookings: ${cancelledBookings}`)
        addLine(`Cold-Press Oil Bookings: ${oilBookings.length}`)
        addLine(`Oil Booking Quantity: ${oilQuantityLabel}`)
      }

      if (access.services) addLine(`Total Services: ${services.length}`)

      if (access.units) {
        addLine(`Mobile Units: ${units.length}`)
        addLine(`Available Mobile Units: ${availableUnits}`)
      }

      if (access.processing) {
        addHeading('PROCESSING MANAGEMENT')
        addLine(`Total Processing Jobs: ${totalProcessingJobs}`)
        addLine(`Pending Jobs: ${pendingProcessingJobs}`)
        addLine(`In Progress Jobs: ${activeProcessingJobs}`)
        addLine(`Completed Jobs: ${completedProcessingJobs}`)
        addLine(`Total Seeds Processed: ${totalSeedsProcessed} kg`)
        addLine(`Total Oil Extracted: ${totalOilExtracted} litres`)
      }

      if (access.payments) {
        addHeading('FINANCIAL OVERVIEW')
        addLine(`Collected Payments: ${formatCurrency(totalRevenue)}`)
        addLine(`Pending Payments: ${formatCurrency(pendingPayments)}`)
        addLine(`Failed Payments: ${formatCurrency(failedPayments)}`)
        addLine(`Completed Payment Records: ${completedPayments.length}`)
        addLine(`Refunded Payment Records: ${refundedPaymentRecords.length}`)
      }

      if (access.bookings) {
        addHeading('VILLAGE-WISE DEMAND')
        addLine(`Villages Represented: ${totalVillagesRepresented}`)

        villageDemandData.forEach(item => {
          const quantities = item.quantityBreakdown
            .map(entry => `${entry.quantity} ${entry.unit}`)
            .join(', ')

          addLine(
            `${item.village}: ${item.bookings} bookings${quantities ? ` | ${quantities}` : ''}`
          )
        })
      }

      if (access.bookings || access.processing || access.payments) {
        addHeading('MONTHLY OPERATIONAL TRENDS')

        monthlyTrendData.forEach(item => {
          const details = []

          if (access.bookings) details.push(`${item.bookings} bookings`)
          if (access.processing) details.push(`${item.completedJobs} completed jobs`)
          if (access.payments) {
            details.push(`Collections ${formatCurrency(item.collections)}`)
          }

          addLine(`${item.label}: ${details.join(' | ')}`)
        })
      }

      if (operationalInsights.length) {
        addHeading('OPERATIONAL INSIGHTS')
        operationalInsights.forEach(item =>
          addLine(`${item.level.toUpperCase()}: ${item.title} - ${item.message}`)
        )
      }

      addHeading('REPORT DISCLAIMER')
      addLine(
        'This report is generated from records available to the current account in HarvestIQ. Figures are not independently verified financial or production statements.'
      )

      pdf.save('HarvestIQ_Operations_Report.pdf')
    } catch (err) {
      console.error('PDF export error:', err)
      window.alert('Unable to create PDF report.')
    }
  }

  const hasAnyReportData = Object.values(access).some(Boolean)

  return (
    <div className="reports-page">
      <div className="reports-header">
        <div>
          <span className="reports-eyebrow">
            HARVESTIQ • BUSINESS INTELLIGENCE
          </span>

          <h1>Reports & Analytics</h1>

          <p>
            Monitor the operational records available to your account.
          </p>

          {lastUpdated && (
            <small>
              Data loaded: {lastUpdated.toLocaleString('en-IN')}
            </small>
          )}
        </div>

        <div className="reports-export-actions">
          <button
            className="excel-export-btn"
            type="button"
            onClick={exportExcel}
            disabled={!hasAnyReportData}
          >
            Export Excel
          </button>

          <button
            className="pdf-export-btn"
            type="button"
            onClick={exportPDF}
            disabled={!hasAnyReportData}
          >
            Download PDF
          </button>

          <button
            type="button"
            className="excel-export-btn"
            onClick={() => window.location.reload()}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="payment-error" role="alert">
          {error}
        </div>
      )}

      {loading && <p>Loading permitted HarvestIQ records...</p>}

      {!hasAnyReportData && !loading && (
        <div className="report-no-data">
          No report modules are assigned to this account.
        </div>
      )}

      <div className="reports-grid">
        {access.farmers && (
          <div className="report-card">
            <span className="report-icon">Farmers</span>
            <h2>{farmers.length}</h2>
            <p>Registered Farmers</p>
          </div>
        )}

        {access.bookings && (
          <div className="report-card">
            <span className="report-icon">Bookings</span>
            <h2>{bookings.length}</h2>
            <p>Total Bookings</p>
          </div>
        )}

        {access.payments && (
          <div className="report-card">
            <span className="report-icon">Revenue</span>
            <h2>{formatCurrency(totalRevenue)}</h2>
            <p>Collected Payments</p>
          </div>
        )}

        {access.units && (
          <div className="report-card">
            <span className="report-icon">Fleet</span>
            <h2>{availableUnits}/{units.length}</h2>
            <p>Available Mobile Units</p>
          </div>
        )}
      </div>

      {access.bookings && (
        <div className="oil-analytics-banner">
          <div className="oil-analytics-icon">Oil</div>

          <div className="oil-analytics-content">
            <span>CORE BUSINESS SERVICE</span>
            <h2>Cold-Press Oil Processing Analytics</h2>
            <p>
              Track recorded farmer bookings and quantities for mobile oil extraction.
            </p>
          </div>

          <div className="oil-analytics-stats">
            <div>
              <strong>{oilBookings.length}</strong>
              <small>Oil bookings</small>
            </div>

            <div>
              <strong>{oilQuantityLabel}</strong>
              <small>Recorded quantities by unit</small>
            </div>
          </div>
        </div>
      )}

      {access.processing && (
        <div className="processing-report-banner">
          <div className="processing-report-heading">
            <span>Production</span>

            <div>
              <span>PRODUCTION PERFORMANCE</span>
              <h2>Processing Management Overview</h2>
              <p>Production figures from permitted processing records.</p>
            </div>
          </div>

          <div className="processing-report-stats">
            <div>
              <small>Total Processing Jobs</small>
              <strong>{totalProcessingJobs}</strong>
            </div>

            <div>
              <small>Pending Jobs</small>
              <strong>{pendingProcessingJobs}</strong>
            </div>

            <div>
              <small>In Progress</small>
              <strong>{activeProcessingJobs}</strong>
            </div>

            <div>
              <small>Completed Jobs</small>
              <strong>{completedProcessingJobs}</strong>
            </div>
          </div>

          <div className="processing-production-stats">
            <div>
              <span>Seeds</span>
              <div>
                <small>Total Seeds Processed</small>
                <h2>{totalSeedsProcessed.toLocaleString('en-IN')} kg</h2>
              </div>
            </div>

            <div>
              <span>Oil</span>
              <div>
                <small>Total Oil Extracted</small>
                <h2>{totalOilExtracted.toLocaleString('en-IN')} litres</h2>
              </div>
            </div>
          </div>
        </div>
      )}

      {(access.bookings || access.processing || access.payments) && (
        <section className="operations-analytics">
          <div className="operations-analytics-heading">
            <span>INTELLIGENT OPERATIONS</span>
            <h2>Operational Analytics</h2>
            <p>
              Village demand, monthly activity and operational insights from permitted records.
            </p>
          </div>

          <section className="analytics-filter-panel">
            <div>
              <strong>Analytics filters</strong>
              <span>Adjust the date range and village reports.</span>
            </div>

            <label>
              Date range
              <select
                value={analyticsRange}
                onChange={event => setAnalyticsRange(event.target.value)}
              >
                <option value="30d">Last 30 days</option>
                <option value="3m">Last 3 months</option>
                <option value="6m">Last 6 months</option>
                <option value="all">All time</option>
              </select>
            </label>

            {access.bookings && (
              <label>
                Village
                <select
                  value={analyticsVillage}
                  onChange={event => setAnalyticsVillage(event.target.value)}
                >
                  <option value="all">All villages</option>
                  {villageOptions.map(village => (
                    <option key={village} value={village}>
                      {village}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              className="excel-export-btn"
              onClick={() => {
                setAnalyticsRange('6m')
                setAnalyticsVillage('all')
              }}
            >
              Reset filters
            </button>
          </section>

          {operationalInsights.length > 0 && (
            <div className="operations-insights-grid">
              {operationalInsights.map((item, index) => (
                <div
                  className={`operations-insight ${item.level}`}
                  key={`${item.title}-${index}`}
                >
                  <span>
                    {item.level === 'warning'
                      ? 'Attention'
                      : item.level === 'success'
                        ? 'Positive'
                        : 'Information'}
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.message}</p>
                </div>
              ))}
            </div>
          )}

          <div className="operations-analytics-grid">
            {access.bookings && (
              <div className="report-card chart-card">
                <h2>Village-wise Demand</h2>
                <p>Top villages by recorded bookings</p>

                {villageDemandData.length > 0 ? (
                  <div className="report-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={villageDemandData}
                        layout="vertical"
                        margin={{ left: 15, right: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis
                          type="category"
                          dataKey="village"
                          width={100}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="bookings"
                          name="Bookings"
                          fill="#2D8051"
                          radius={[0, 7, 7, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="report-no-data">
                    No village booking data available.
                  </div>
                )}

                <div className="village-demand-list">
                  {villageDemandData.map(item => (
                    <div key={item.village}>
                      <strong>{item.village}</strong>
                      <span>{item.bookings} bookings</span>
                      <small>
                        {item.quantityBreakdown.length
                          ? item.quantityBreakdown
                              .map(entry =>
                                `${entry.quantity.toLocaleString('en-IN')} ${entry.unit}`
                              )
                              .join(' · ')
                          : 'No quantity recorded'}
                      </small>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(access.bookings || access.processing || access.payments) && (
              <div className="report-card chart-card">
                <h2>Monthly Operational Trends</h2>
                <p>Monthly activity within the selected period</p>

                <div className="report-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />

                      {access.bookings && (
                        <Bar
                          dataKey="bookings"
                          name="Bookings"
                          fill="#3985C5"
                          radius={[5, 5, 0, 0]}
                        />
                      )}

                      {access.processing && (
                        <Bar
                          dataKey="completedJobs"
                          name="Completed Jobs"
                          fill="#2D8051"
                          radius={[5, 5, 0, 0]}
                        />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {access.payments && (
                  <div className="monthly-collections">
                    <h3>Completed Payment Collections</h3>
                    {monthlyTrendData.map(item => (
                      <div key={item.key}>
                        <span>{item.label}</span>
                        <strong>{formatCurrency(item.collections)}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <div className="reports-chart-grid">
        {access.services && access.bookings && (
          <div className="report-card chart-card">
            <h2>Service Performance</h2>
            <p>Number of bookings by processing service</p>

            <div className="report-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={serviceData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="bookings"
                    name="Bookings"
                    fill="#2D8051"
                    radius={[7, 7, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {access.bookings && (
          <div className="report-card chart-card">
            <h2>Booking Status</h2>
            <p>Distribution of permitted booking records</p>

            <div className="report-chart">
              {bookings.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bookingStatusData.filter(item => item.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {bookingStatusData
                        .filter(item => item.value > 0)
                        .map(item => (
                          <Cell
                            key={item.name}
                            fill={STATUS_COLORS[item.name] || STATUS_COLORS.Other}
                          />
                        ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="report-no-data">
                  No booking data available yet.
                </div>
              )}
            </div>
          </div>
        )}

        {access.processing && (
          <div className="report-card chart-card">
            <h2>Processing Job Status</h2>
            <p>Current status of permitted processing activities</p>

            <div className="report-chart">
              {processingJobs.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={processingStatusData.filter(item => item.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {processingStatusData
                        .filter(item => item.value > 0)
                        .map(item => (
                          <Cell
                            key={item.name}
                            fill={STATUS_COLORS[item.name] || STATUS_COLORS.Other}
                          />
                        ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="report-no-data">
                  No processing jobs available yet.
                </div>
              )}
            </div>
          </div>
        )}

        {access.processing && (
          <div className="report-card chart-card">
            <h2>Production Summary</h2>
            <p>Total recorded production quantities</p>

            <div className="production-summary-chart">
              <div>
                <span>Seeds Processed</span>
                <strong>{totalSeedsProcessed.toLocaleString('en-IN')} kg</strong>
                <div className="production-progress">
                  <div style={{
                    width: totalSeedsProcessed > 0 ? '100%' : '0%'
                  }} />
                </div>
              </div>

              <div>
                <span>Oil Extracted</span>
                <strong>{totalOilExtracted.toLocaleString('en-IN')} litres</strong>
                <div className="production-progress">
                  <div style={{
                    width: totalOilExtracted > 0 ? '100%' : '0%'
                  }} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {access.payments && (
        <div className="report-card financial-report">
          <div className="report-section-heading">
            <div>
              <h2>Financial Overview</h2>
              <p>Payment collection and outstanding balances</p>
            </div>
          </div>

          <div className="financial-grid">
            <div>
              <span>Collected Payments</span>
              <h2>{formatCurrency(totalRevenue)}</h2>
            </div>

            <div>
              <span>Pending Amount</span>
              <h2>{formatCurrency(pendingPayments)}</h2>
            </div>

            <div>
              <span>Completed Payments</span>
              <h2>{completedPayments.length}</h2>
            </div>

            <div>
              <span>Pending Payments</span>
              <h2>{pendingPaymentRecords.length}</h2>
            </div>

            <div>
              <span>Failed Amount</span>
              <h2>{formatCurrency(failedPayments)}</h2>
            </div>

            <div>
              <span>Failed Payments</span>
              <h2>{failedPaymentRecords.length}</h2>
            </div>

            <div>
              <span>Refunded Payments</span>
              <h2>{refundedPaymentRecords.length}</h2>
            </div>
          </div>
        </div>
      )}

      {access.units && (
        <div className="report-card mobile-report">
          <div className="report-section-heading">
            <div>
              <h2>Mobile Unit Overview</h2>
              <p>Registered mobile processing fleet</p>
            </div>

            <span className="fleet-count">{units.length} Units</span>
          </div>

          {units.length > 0 ? (
            <div className="report-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Driver / Operator</th>
                    <th>Location</th>
                    <th>Service</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {units.map(unit => (
                    <tr key={unit._id || unit.id || unit.unitId}>
                      <td>{unit.vehicleNumber || unit.vehicle || '—'}</td>
                      <td>{unit.driver || unit.operatorName || '—'}</td>
                      <td>
                        {unit.location ||
                          unit.village ||
                          unit.currentLocation?.village ||
                          unit.currentLocation?.address ||
                          '—'}
                      </td>
                      <td>
                        {unit.service ||
                          (Array.isArray(unit.services)
                            ? unit.services.join(', ')
                            : '—')}
                      </td>
                      <td>
                        <span className="report-unit-status">
                          {unit.status || 'Unknown'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="report-no-data">
              No mobile units registered yet.
            </p>
          )}
        </div>
      )}

      <p className="reports-disclaimer">
        HarvestIQ · Reports generated from records available to the current account.
        Figures are not independently verified business performance.
      </p>
    </div>
  )
}

export default Reports
