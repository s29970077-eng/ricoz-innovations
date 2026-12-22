
import { useCallback, useEffect, useState } from 'react'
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

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const STATUS_COLORS = {
  Pending: '#E9B949',
  Confirmed: '#3985C5',
  'In Progress': '#3985C5',
  Completed: '#2D8051',
  Cancelled: '#D96B6B',
  Other: '#8B7BA8'
}

const PROCESSING_COLORS = {
  Pending: '#E9B949',
  'In Progress': '#3985C5',
  Completed: '#2D8051',
  Other: '#8B7BA8'
}

const getToken = () => {
  const isStaffPortal = window.location.pathname
    .toLowerCase()
    .startsWith('/staff')

  return isStaffPortal
    ? (
        localStorage.getItem('harvestiq_staff_token') ||
        localStorage.getItem('harvestiq_admin_token') ||
        ''
      )
    : (
        localStorage.getItem('harvestiq_admin_token') ||
        localStorage.getItem('harvestiq_staff_token') ||
        ''
      )
}

const getRecords = (data, keys = []) => {
  if (Array.isArray(data)) return data

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key]
  }

  if (Array.isArray(data?.data)) return data.data

  if (data?.data && typeof data.data === 'object') {
    for (const key of keys) {
      if (Array.isArray(data.data[key])) return data.data[key]
    }
  }

  return []
}

const normalizeStatus = status =>
  String(status || '')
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

function Reports() {
  const appData = useApp() || {}

  const [reportData, setReportData] = useState({
    farmers: appData.farmers || [],
    bookings: appData.bookings || [],
    services: appData.services || [],
    units: appData.units || [],
    payments: appData.payments || [],
    processingJobs: appData.processingJobs || []
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [analyticsRange, setAnalyticsRange] = useState('6m')
  const [analyticsVillage, setAnalyticsVillage] = useState('all')

  const {
    farmers,
    bookings,
    services,
    units,
    payments,
    processingJobs
  } = reportData

  const loadReports = useCallback(async () => {
    const token = getToken()

    if (!token) {
      setError('Please log in through the Admin or Staff Portal to load live reports.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const endpoints = [
      { key: 'farmers', path: '/api/farmers', fields: ['farmers'] },
      { key: 'bookings', path: '/api/bookings', fields: ['bookings'] },
      { key: 'services', path: '/api/services', fields: ['services'] },
      { key: 'units', path: '/api/units', fields: ['units'] },
      { key: 'payments', path: '/api/payments', fields: ['payments'] },
      {
        key: 'processingJobs',
        path: '/api/processing',
        fields: ['processingJobs', 'jobs']
      }
    ]

    const results = await Promise.allSettled(
      endpoints.map(async endpoint => {
        const response = await fetch(`${API_URL}${endpoint.path}`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(
            data.message || `${endpoint.key} request failed (${response.status})`
          )
        }

        return {
          key: endpoint.key,
          records: getRecords(data, endpoint.fields)
        }
      })
    )

    const failed = []

    setReportData(previous => {
      const updated = { ...previous }

      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          updated[result.value.key] = result.value.records
        } else {
          failed.push(endpoints[index].key)
        }
      })

      return updated
    })

    setLastUpdated(new Date())

    if (failed.length) {
      setError(
        `Some modules could not be refreshed: ${failed.join(', ')}. Check your account permissions and backend routes.`
      )
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  // BOOKING ANALYTICS

  const pendingBookings = bookings.filter(
    booking => isStatus(booking, 'Pending')
  ).length

  const completedBookings = bookings.filter(
    booking => isStatus(booking, 'Completed')
  ).length

  const confirmedBookings = bookings.filter(
    booking => isStatus(booking, 'Confirmed')
  ).length

  const inProgressBookings = bookings.filter(
    booking => isStatus(booking, 'In Progress')
  ).length

  const cancelledBookings = bookings.filter(
    booking => isStatus(booking, 'Cancelled')
  ).length

  const knownBookingStatuses = [
    'pending',
    'confirmed',
    'completed',
    'inprogress',
    'cancelled'
  ]

  const otherBookings = bookings.filter(
    booking => !knownBookingStatuses.includes(normalizeStatus(booking.status))
  ).length

  // MOBILE UNIT ANALYTICS

  const availableUnits = units.filter(
    unit => isStatus(unit, 'Available')
  ).length

  // COLD-PRESS OIL ANALYTICS
  // Keep quantities grouped by their original units.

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

  const oilBookingCount = oilBookings.length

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

  const oilProcessingQuantityLabel =
    Object.entries(oilBookingQuantities)
      .map(([unit, quantity]) =>
        `${quantity.toLocaleString('en-IN')} ${unit}`
      )
      .join(', ') || '0'

  // PROCESSING ANALYTICS

  const totalProcessingJobs = processingJobs.length

  const pendingProcessingJobs = processingJobs.filter(
    job => isStatus(job, 'Pending')
  ).length

  const activeProcessingJobs = processingJobs.filter(
    job => isStatus(job, 'In Progress')
  ).length

  const completedProcessingJobs = processingJobs.filter(
    job => isStatus(job, 'Completed')
  ).length

  const otherProcessingJobs = processingJobs.filter(
    job => !['pending', 'inprogress', 'completed', 'cancelled'].includes(
      normalizeStatus(job.status)
    )
  ).length

  const totalSeedsProcessed = processingJobs.reduce(
    (sum, job) => sum + Number(job.seedQuantity || 0),
    0
  )

  const totalOilExtracted = processingJobs.reduce(
    (sum, job) => sum + Number(job.oilExtracted || 0),
    0
  )

  const processingStatusData = [
    { name: 'Pending', value: pendingProcessingJobs },
    { name: 'In Progress', value: activeProcessingJobs },
    { name: 'Completed', value: completedProcessingJobs }
  ]

  if (otherProcessingJobs > 0) {
    processingStatusData.push({
      name: 'Other',
      value: otherProcessingJobs
    })
  }

  // PAYMENT ANALYTICS

  const completedPayments = payments.filter(
    payment => isStatus(payment, 'Completed')
  )

  const pendingPaymentRecords = payments.filter(
    payment => isStatus(payment, 'Pending')
  )

  const failedPaymentRecords = payments.filter(
    payment => isStatus(payment, 'Failed')
  )

  const refundedPaymentRecords = payments.filter(
    payment => isStatus(payment, 'Refunded')
  )

  const totalRevenue = completedPayments.reduce(
    (sum, payment) => sum + amountOf(payment),
    0
  )

  const pendingPayments = pendingPaymentRecords.reduce(
    (sum, payment) => sum + amountOf(payment),
    0
  )

  const failedPayments = failedPaymentRecords.reduce(
    (sum, payment) => sum + amountOf(payment),
    0
  )

  // SERVICE PERFORMANCE

  const serviceData = services.map(service => ({
    name: service.name || 'Unnamed service',
    bookings: bookings.filter(
      booking =>
        String(booking.service || booking.serviceName || '').toLowerCase() ===
        String(service.name || '').toLowerCase()
    ).length
  }))

  // INTELLIGENT OPERATIONS ANALYTICS

  const parseReportDate = value => {
    if (!value) return null

    const raw = String(value).trim()

    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(`${raw}T12:00:00`)
      : new Date(raw)

    return Number.isNaN(parsed.getTime()) ? null : parsed
  }

  // ANALYTICS FILTERS

  const rangeStart = (() => {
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
  })()

  const isWithinAnalyticsRange = value => {
    // All time includes records with missing or invalid dates.
    if (analyticsRange === 'all') return true

    const date = parseReportDate(value)
    return Boolean(date && date >= rangeStart)
  }

  const villageOptions = [
    ...new Set(
      bookings.map(booking =>
        String(booking.village || booking.farmerVillage || '').trim()
      ).filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  const analyticsBookings = bookings.filter(booking => {
    const date = booking.date || booking.createdAt
    const village = String(
      booking.village || booking.farmerVillage || 'Unknown village'
    ).trim()

    return (
      isWithinAnalyticsRange(date) &&
      (analyticsVillage === 'all' || village === analyticsVillage)
    )
  })

  const analyticsProcessingJobs = processingJobs.filter(job =>
    isWithinAnalyticsRange(
      job.completionDate || job.processingDate || job.createdAt
    )
  )

  // Include all payment statuses for pending-payment insights.
  const analyticsPayments = payments.filter(payment =>
    isWithinAnalyticsRange(payment.paymentDate || payment.createdAt)
  )

  const analyticsCompletedPayments = analyticsPayments.filter(
    payment => isStatus(payment, 'Completed')
  )

  // VILLAGE DEMAND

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
      quantityBreakdown: Object.entries(entry.quantities)
        .map(([unit, quantity]) => ({
          unit,
          quantity
        }))
    }))
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 8)

  const totalVillagesRepresented = villageMap.size

  // MONTHLY TRENDS

  const now = new Date()

  const analyticsDateValues = [
    ...analyticsBookings.map(item => item.date || item.createdAt),
    ...analyticsProcessingJobs.map(item =>
      item.completionDate || item.processingDate || item.createdAt
    ),
    ...analyticsCompletedPayments.map(item =>
      item.paymentDate || item.createdAt
    )
  ]

  const validAnalyticsDates = analyticsDateValues
    .map(parseReportDate)
    .filter(Boolean)

  const earliestAnalyticsDate = validAnalyticsDates.length
    ? new Date(Math.min(...validAnalyticsDates.map(date => date.getTime())))
    : null

  const trendStartDate =
    analyticsRange === 'all' ? earliestAnalyticsDate : rangeStart

  const monthCount = trendStartDate
    ? Math.max(
        1,
        (now.getFullYear() - trendStartDate.getFullYear()) * 12 +
        now.getMonth() - trendStartDate.getMonth() + 1
      )
    : 6

  const monthlyTrendData = Array.from({ length: monthCount }, (_, index) => {
    const monthDate = new Date(
      now.getFullYear(),
      now.getMonth() - (monthCount - 1 - index),
      1
    )

    const year = monthDate.getFullYear()
    const month = monthDate.getMonth()

    return {
      key: `${year}-${String(month + 1).padStart(2, '0')}`,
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

  analyticsBookings.forEach(booking => {
    const date = parseReportDate(booking.date || booking.createdAt)
    if (!date) return

    const key = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`

    const month = monthlyLookup.get(key)
    if (month) month.bookings += 1
  })

  analyticsProcessingJobs.forEach(job => {
    if (!isStatus(job, 'Completed')) return

    const date = parseReportDate(
      job.completionDate || job.processingDate || job.createdAt
    )

    if (!date) return

    const key = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`

    const month = monthlyLookup.get(key)
    if (month) month.completedJobs += 1
  })

  // Monthly collections include completed payments only.
  analyticsCompletedPayments.forEach(payment => {
    const date = parseReportDate(payment.paymentDate || payment.createdAt)
    if (!date) return

    const key = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`

    const month = monthlyLookup.get(key)
    if (month) month.collections += amountOf(payment)
  })

  // OPERATIONAL INSIGHTS

  const operationalInsights = []

  const filteredCompletedBookings = analyticsBookings.filter(
    booking => isStatus(booking, 'Completed')
  ).length

  const filteredCompletionRate = analyticsBookings.length
    ? (filteredCompletedBookings / analyticsBookings.length) * 100
    : 0

  const filteredPendingProcessingJobs = analyticsProcessingJobs.filter(
    job => isStatus(job, 'Pending')
  ).length

  const filteredPendingPayments = analyticsPayments
    .filter(payment => isStatus(payment, 'Pending'))
    .reduce((sum, payment) => sum + amountOf(payment), 0)

  const analyticsPeriodLabel = {
    '30d': 'last 30 days',
    '3m': 'last 3 months',
    '6m': 'last 6 months',
    all: 'all available time'
  }[analyticsRange] || 'selected period'

  const bookingScopeLabel = analyticsVillage === 'all'
    ? analyticsPeriodLabel
    : `${analyticsPeriodLabel} in ${analyticsVillage}`

  if (analyticsBookings.length === 0) {
    operationalInsights.push({
      level: 'info',
      title: 'No bookings in selected scope',
      message: `No booking records were found for ${bookingScopeLabel}. Try another date range or village.`
    })
  } else if (
    analyticsBookings.length >= 5 &&
    filteredCompletionRate < 50
  ) {
    operationalInsights.push({
      level: 'warning',
      title: 'Low booking completion',
      message: `Only ${filteredCompletionRate.toFixed(1)}% of bookings in ${bookingScopeLabel} are completed. Review pending and in-progress work.`
    })
  } else {
    operationalInsights.push({
      level: 'success',
      title: 'Booking completion',
      message: `${filteredCompletionRate.toFixed(1)}% of bookings in ${bookingScopeLabel} are completed.`
    })
  }

  if (filteredPendingProcessingJobs > 0) {
    operationalInsights.push({
      level: 'warning',
      title: 'Pending processing jobs',
      message: `${filteredPendingProcessingJobs} processing jobs are awaiting work within ${analyticsPeriodLabel}. This count is not village-filtered.`
    })
  }

  if (filteredPendingPayments > 0) {
    operationalInsights.push({
      level: 'warning',
      title: 'Pending payment collection',
      message: `Rs. ${filteredPendingPayments.toLocaleString('en-IN')} is recorded as pending within ${analyticsPeriodLabel}. This amount is not village-filtered.`
    })
  }

  if (villageDemandData.length > 0) {
    const topVillage = villageDemandData[0]

    operationalInsights.push({
      level: 'info',
      title: 'Highest booking demand',
      message: `${topVillage.village} has the highest recorded demand in ${bookingScopeLabel}, with ${topVillage.bookings} bookings.`
    })
  }

  // BOOKING STATUS

  const bookingStatusData = [
    { name: 'Pending', value: pendingBookings },
    { name: 'Confirmed', value: confirmedBookings },
    { name: 'Completed', value: completedBookings },
    { name: 'In Progress', value: inProgressBookings },
    { name: 'Cancelled', value: cancelledBookings }
  ]

  if (otherBookings > 0) {
    bookingStatusData.push({
      name: 'Other',
      value: otherBookings
    })
  }

  // EXCEL EXPORT

  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx')
      const workbook = XLSX.utils.book_new()

      const summary = [
        { Metric: 'Analytics Date Range', Value: analyticsPeriodLabel },
        { Metric: 'Analytics Village', Value: analyticsVillage === 'all' ? 'All villages' : analyticsVillage },
        { Metric: 'Booking Analytics Scope', Value: bookingScopeLabel },
        { Metric: 'Processing and Payment Analytics Scope', Value: `${analyticsPeriodLabel} (not village-filtered)` },
        { Metric: 'Note', Value: 'Business Summary totals and raw data sheets contain overall records; selected filters apply to analytics insights and trend sections.' },
        { Metric: 'Total Farmers', Value: farmers.length },
        { Metric: 'Total Bookings', Value: bookings.length },
        { Metric: 'Pending Bookings', Value: pendingBookings },
        { Metric: 'Confirmed Bookings', Value: confirmedBookings },
        { Metric: 'Completed Bookings', Value: completedBookings },
        { Metric: 'In Progress Bookings', Value: inProgressBookings },
        { Metric: 'Cancelled Bookings', Value: cancelledBookings },
        { Metric: 'Other Booking Statuses', Value: otherBookings },
        { Metric: 'Cold-Press Oil Bookings', Value: oilBookingCount },
        { Metric: 'Oil Booking Quantity (by unit)', Value: oilProcessingQuantityLabel },
        { Metric: 'Total Processing Jobs', Value: totalProcessingJobs },
        { Metric: 'Pending Processing Jobs', Value: pendingProcessingJobs },
        { Metric: 'In Progress Processing Jobs', Value: activeProcessingJobs },
        { Metric: 'Completed Processing Jobs', Value: completedProcessingJobs },
        { Metric: 'Total Seeds Processed (kg)', Value: totalSeedsProcessed },
        { Metric: 'Total Oil Extracted (litres)', Value: totalOilExtracted },
        { Metric: 'Total Services', Value: services.length },
        { Metric: 'Total Mobile Units', Value: units.length },
        { Metric: 'Available Units', Value: availableUnits },
        { Metric: 'Payment Records', Value: payments.length },
        { Metric: 'Completed Payments', Value: completedPayments.length },
        { Metric: 'Collected Payments (INR)', Value: totalRevenue },
        { Metric: 'Pending Payments (INR)', Value: pendingPayments },
        { Metric: 'Failed Payments (INR)', Value: failedPayments },
        { Metric: 'Refunded Payments', Value: refundedPaymentRecords.length },
        { Metric: 'Villages Represented', Value: totalVillagesRepresented },
        { Metric: 'Villages in Top Demand Report', Value: villageDemandData.length },
        { Metric: 'Monthly Trend Period (Months)', Value: monthlyTrendData.length },
        { Metric: 'Operational Insights', Value: operationalInsights.length }
      ]

      const sheets = [
        { name: 'Business Summary', data: summary },
        {
          name: 'Analytics Filters',
          data: [
            { Filter: 'Date Range', SelectedValue: analyticsPeriodLabel },
            { Filter: 'Village', SelectedValue: analyticsVillage === 'all' ? 'All villages' : analyticsVillage },
            { Filter: 'Booking Analytics', SelectedValue: 'Selected date range and village' },
            { Filter: 'Processing and Payment Analytics', SelectedValue: 'Selected date range only; not village-filtered' },
            { Filter: 'Overall Business Totals and Raw Data', SelectedValue: 'All available records; not restricted by analytics filters' }
          ]
        },
        { name: 'Farmers', data: farmers },
        { name: 'Bookings', data: bookings },
        { name: 'Services', data: services },
        { name: 'Service Performance', data: serviceData },
        { name: 'Processing Jobs', data: processingJobs },
        { name: 'Processing Status', data: processingStatusData },
        { name: 'Mobile Units', data: units },
        { name: 'Payments', data: payments },
        { name: 'Booking Status', data: bookingStatusData },
        {
          name: 'Village Demand',
          data: villageDemandData.map(item => ({
            Village: item.village,
            Bookings: item.bookings,
            QuantityBreakdown: item.quantityBreakdown
              .map(entry => `${entry.quantity} ${entry.unit}`)
              .join(', ')
          }))
        },
        {
          name: 'Monthly Trends',
          data: monthlyTrendData.map(item => ({
            Month: item.label,
            Bookings: item.bookings,
            CompletedJobs: item.completedJobs,
            CompletedPaymentCollectionsINR: item.collections
          }))
        },
        {
          name: 'Operational Insights',
          data: operationalInsights.map(item => ({
            Level: item.level,
            Title: item.title,
            Insight: item.message
          }))
        }
      ]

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

  // PDF EXPORT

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

      addLine('Generated: ' + new Date().toLocaleString('en-IN'))

      y += 5
      addHeading('ANALYTICS FILTERS')

      addLine(`Date Range: ${analyticsPeriodLabel}`)
      addLine(`Village: ${analyticsVillage === 'all' ? 'All villages' : analyticsVillage}`)
      addLine(`Booking Analytics: ${bookingScopeLabel}`)
      addLine(`Processing and Payment Analytics: ${analyticsPeriodLabel} (not village-filtered)`)
      addLine('Note: Business overview totals and raw record sections show overall records and are not restricted by the selected analytics filters.')

      y += 5
      addHeading('BUSINESS OVERVIEW')

      [
        `Total Farmers: ${farmers.length}`,
        `Total Bookings: ${bookings.length}`,
        `Pending Bookings: ${pendingBookings}`,
        `Confirmed Bookings: ${confirmedBookings}`,
        `Completed Bookings: ${completedBookings}`,
        `In Progress Bookings: ${inProgressBookings}`,
        `Cancelled Bookings: ${cancelledBookings}`,
        `Total Services: ${services.length}`,
        `Total Mobile Units: ${units.length}`,
        `Available Mobile Units: ${availableUnits}`,
        `Payment Records: ${payments.length}`,
        `Collected Payments: Rs. ${totalRevenue.toLocaleString('en-IN')}`,
        `Pending Payments: Rs. ${pendingPayments.toLocaleString('en-IN')}`,
        `Failed Payments: Rs. ${failedPayments.toLocaleString('en-IN')}`,
        `Refunded Payments: ${refundedPaymentRecords.length}`
      ].forEach(addLine)

      y += 5
      addHeading('COLD-PRESS OIL PROCESSING')

      addLine(`Cold-Press Oil Bookings: ${oilBookingCount}`)
      addLine(`Oil Booking Quantity (by unit): ${oilProcessingQuantityLabel}`)
      addLine('Core service: Mobile cold-press oil extraction')

      y += 5
      addHeading('PROCESSING MANAGEMENT')

      addLine(`Total Processing Jobs: ${totalProcessingJobs}`)
      addLine(`Pending Jobs: ${pendingProcessingJobs}`)
      addLine(`In Progress Jobs: ${activeProcessingJobs}`)
      addLine(`Completed Jobs: ${completedProcessingJobs}`)
      addLine(`Total Seeds Processed: ${totalSeedsProcessed} kg`)
      addLine(`Total Oil Extracted: ${totalOilExtracted} litres`)

      y += 5
      addHeading('BOOKING STATUS')

      bookingStatusData.forEach(item => {
        addLine(`${item.name}: ${item.value}`)
      })

      y += 5
      addHeading('PROCESSING STATUS')

      processingStatusData.forEach(item => {
        addLine(`${item.name}: ${item.value}`)
      })

      y += 5
      addHeading('SERVICE PERFORMANCE')

      if (!serviceData.length) addLine('No services available.')

      serviceData.forEach(service => {
        addLine(`${service.name}: ${service.bookings} bookings`)
      })

      y += 5
      addHeading('PAYMENT OVERVIEW')

      addLine(`Completed Payments: ${completedPayments.length}`)
      addLine(`Pending Payments: ${pendingPaymentRecords.length}`)
      addLine(`Failed Payments: ${failedPaymentRecords.length}`)
      addLine(`Refunded Payments: ${refundedPaymentRecords.length}`)

      y += 5
      addHeading('VILLAGE-WISE DEMAND')

      addLine(`Villages Represented: ${totalVillagesRepresented}`)

      if (!villageDemandData.length) {
        addLine('No village booking data available.')
      }

      villageDemandData.forEach(item => {
        const quantities = item.quantityBreakdown
          .map(entry => `${entry.quantity} ${entry.unit}`)
          .join(', ')

        addLine(
          `${item.village}: ${item.bookings} bookings${quantities ? ` | ${quantities}` : ''}`
        )
      })

      y += 5
      addHeading('MONTHLY OPERATIONAL TRENDS')

      monthlyTrendData.forEach(item => {
        addLine(
          `${item.label}: ${item.bookings} bookings | ${item.completedJobs} completed jobs | Collections Rs. ${item.collections.toLocaleString('en-IN')}`
        )
      })

      y += 5
      addHeading('OPERATIONAL INSIGHTS')

      if (!operationalInsights.length) {
        addLine('No operational insights available.')
      }

      operationalInsights.forEach(item => {
        addLine(`${item.level.toUpperCase()}: ${item.title} - ${item.message}`)
      })

      y += 5
      addHeading('REPORT DISCLAIMER')

      addLine(
        'This report is generated from records entered in the HarvestIQ application. Payment and production totals reflect available application records and are not independently verified financial or production statements.'
      )

      pdf.save('HarvestIQ_Operations_Report.pdf')
    } catch (err) {
      console.error('PDF export error:', err)
      window.alert('Unable to create PDF report.')
    }
  }

  return (
    <div className="reports-page">
      <div className="reports-header">
        <div>
          <span className="reports-eyebrow">
            HARVESTIQ • BUSINESS INTELLIGENCE
          </span>

          <h1>Reports & Analytics</h1>

          <p>
            Monitor agricultural processing operations, revenue and service performance.
          </p>

          {lastUpdated && (
            <small>
              Last refreshed: {lastUpdated.toLocaleString('en-IN')}
            </small>
          )}
        </div>

        <div className="reports-export-actions">
          <button
            className="excel-export-btn"
            type="button"
            onClick={exportExcel}
          >
            Export Excel
          </button>

          <button
            className="pdf-export-btn"
            type="button"
            onClick={exportPDF}
          >
            Download PDF
          </button>

          <button
            type="button"
            className="excel-export-btn"
            onClick={loadReports}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="payment-error" role="alert">
          {error}
        </div>
      )}

      {loading && <p>Loading live HarvestIQ reports...</p>}

      <div className="reports-grid">
        <div className="report-card">
          <span className="report-icon">Farmers</span>
          <h2>{farmers.length}</h2>
          <p>Registered Farmers</p>
        </div>

        <div className="report-card">
          <span className="report-icon">Bookings</span>
          <h2>{bookings.length}</h2>
          <p>Total Bookings</p>
        </div>

        <div className="report-card">
          <span className="report-icon">Revenue</span>
          <h2>{formatCurrency(totalRevenue)}</h2>
          <p>Collected Payments</p>
        </div>

        <div className="report-card">
          <span className="report-icon">Fleet</span>
          <h2>{availableUnits}/{units.length}</h2>
          <p>Available Mobile Units</p>
        </div>
      </div>

      <div className="oil-analytics-banner">
        <div className="oil-analytics-icon">Oil</div>

        <div className="oil-analytics-content">
          <span>CORE BUSINESS SERVICE</span>
          <h2>Cold-Press Oil Processing Analytics</h2>
          <p>
            Track farmer bookings and recorded quantities for mobile oil extraction services.
          </p>
        </div>

        <div className="oil-analytics-stats">
          <div>
            <strong>{oilBookingCount}</strong>
            <small>Oil bookings</small>
          </div>

          <div>
            <strong>{oilProcessingQuantityLabel}</strong>
            <small>Recorded quantities by unit</small>
          </div>
        </div>
      </div>

      <div className="processing-report-banner">
        <div className="processing-report-heading">
          <span>Production</span>

          <div>
            <span>PRODUCTION PERFORMANCE</span>
            <h2>Processing Management Overview</h2>
            <p>Production figures from registered processing jobs.</p>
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

      <section className="operations-analytics">
        <div className="operations-analytics-heading">
          <span>INTELLIGENT OPERATIONS</span>
          <h2>Operational Analytics</h2>
          <p>
            Village demand, monthly activity and rule-based operational insights
            from recorded HarvestIQ data.
          </p>
        </div>

        <section className="analytics-filter-panel">
          <div>
            <strong>Analytics filters</strong>
            <span>Adjust the village demand and monthly trend reports.</span>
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

          <label>
            Village
            <select
              value={analyticsVillage}
              onChange={event => setAnalyticsVillage(event.target.value)}
            >
              <option value="all">All villages</option>
              {villageOptions.map(village => (
                <option key={village} value={village}>{village}</option>
              ))}
            </select>
          </label>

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

        <div className="operations-analytics-grid">
          <div className="report-card chart-card">
            <h2>Village-wise Demand</h2>
            <p>Top villages by number of recorded bookings</p>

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

          <div className="report-card chart-card">
            <h2>Monthly Operational Trends</h2>
            <p>
              {analyticsRange === 'all'
                ? 'Monthly activity across all available records'
                : `Monthly activity within the ${analyticsPeriodLabel}`}
            </p>

            <div className="report-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="bookings"
                    name="Bookings"
                    fill="#3985C5"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="completedJobs"
                    name="Completed Jobs"
                    fill="#2D8051"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="monthly-collections">
              <h3>Completed Payment Collections</h3>
              {monthlyTrendData.map(item => (
                <div key={item.key}>
                  <span>{item.label}</span>
                  <strong>{formatCurrency(item.collections)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="reports-chart-grid">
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

        <div className="report-card chart-card">
          <h2>Booking Status</h2>
          <p>Distribution of operational booking records</p>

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
                      .map(entry => (
                        <Cell
                          key={entry.name}
                          fill={STATUS_COLORS[entry.name] || STATUS_COLORS.Other}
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

        <div className="report-card chart-card">
          <h2>Processing Job Status</h2>
          <p>Current status of registered processing activities</p>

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
                      .map(entry => (
                        <Cell
                          key={entry.name}
                          fill={PROCESSING_COLORS[entry.name] || PROCESSING_COLORS.Other}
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
      </div>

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
                    <td>
                      {unit.vehicleNumber || unit.vehicle || '—'}
                    </td>
                    <td>
                      {unit.driver || unit.operatorName || '—'}
                    </td>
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

      <p className="reports-disclaimer">
        HarvestIQ · Reports generated from available application records.
        Figures are not independently verified business performance.
      </p>
    </div>
  )
}

export default Reports
