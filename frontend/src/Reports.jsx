
import { useEffect, useState } from 'react'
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

const PROCESSING_COLORS = {
  Pending: '#E9B949',
  'In Progress': '#3985C5',
  Completed: '#2D8051',
  Cancelled: '#D96B6B',
  Other: '#8B7BA8'
}

const normalizeStatus = status =>
  String(status || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')

const isStatus = (record, status) =>
  normalizeStatus(record?.status) === normalizeStatus(status)

const numberOf = value => {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number : 0
}

const amountOf = payment => numberOf(payment?.amount)

const formatCurrency = amount =>
  `₹${numberOf(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`

const parseReportDate = value => {
  if (!value) return null

  const raw = String(value).trim()

  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T12:00:00`)
    : new Date(raw)

  return Number.isNaN(parsed.getTime()) ? null : parsed
}

// Village labels are already resolved before reaching this helper.
const getVillageChartLabel = value => {
  const text = String(value || '').trim()
  return text || 'Unknown village'
}

function Reports() {
  const appData = useApp() || {}

  const farmers = Array.isArray(appData.farmers)
    ? appData.farmers
    : []

  const bookings = Array.isArray(appData.bookings)
    ? appData.bookings
    : []

  const services = Array.isArray(appData.services)
    ? appData.services
    : []

  const units = Array.isArray(appData.units)
    ? appData.units
    : []

  const payments = Array.isArray(appData.payments)
    ? appData.payments
    : []

  const processingJobs = Array.isArray(appData.processingJobs)
    ? appData.processingJobs
    : []

  const loading = Boolean(appData.loadingBackendData)
  const error = appData.backendDataError || ''

  const loadReports =
    typeof appData.refreshBackendData === 'function'
      ? appData.refreshBackendData
      : () => {}

  const [lastUpdated, setLastUpdated] = useState(null)
  const [analyticsRange, setAnalyticsRange] = useState('6m')
  const [analyticsVillage, setAnalyticsVillage] = useState('all')

  useEffect(() => {
    if (!loading) {
      setLastUpdated(new Date())
    }
  }, [loading])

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
    booking => !knownBookingStatuses.includes(
      normalizeStatus(booking.status)
    )
  ).length

  // MOBILE UNIT ANALYTICS

  const availableUnits = units.filter(
    unit => isStatus(unit, 'Available')
  ).length

  // COLD-PRESS OIL ANALYTICS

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
    const quantity = numberOf(booking.quantity)
    const unit = String(booking.quantityUnit || 'unspecified')
      .trim()
      .toLowerCase()

    totals[unit] = (totals[unit] || 0) + quantity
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

  const cancelledProcessingJobs = processingJobs.filter(
    job => isStatus(job, 'Cancelled')
  ).length

  const knownProcessingStatuses = [
    'pending',
    'inprogress',
    'completed',
    'cancelled'
  ]

  const otherProcessingJobs = processingJobs.filter(
    job => !knownProcessingStatuses.includes(
      normalizeStatus(job.status)
    )
  ).length

  const totalSeedsProcessed = processingJobs.reduce(
    (sum, job) => sum + numberOf(job.seedQuantity),
    0
  )

  const totalOilExtracted = processingJobs.reduce(
    (sum, job) => sum + numberOf(job.oilExtracted),
    0
  )

  const processingStatusData = [
    { name: 'Pending', value: pendingProcessingJobs },
    { name: 'In Progress', value: activeProcessingJobs },
    { name: 'Completed', value: completedProcessingJobs },
    { name: 'Cancelled', value: cancelledProcessingJobs }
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

  // ANALYTICS FILTERS

  const rangeStart = (() => {
    if (analyticsRange === 'all') return null

    const date = new Date()

    if (analyticsRange === '30d') {
      date.setDate(date.getDate() - 30)
    } else {
      date.setDate(1)

      const monthsBack = analyticsRange === '3m' ? 2 : 5
      date.setMonth(date.getMonth() - monthsBack)
    }

    date.setHours(0, 0, 0, 0)
    return date
  })()

  const isWithinAnalyticsRange = value => {
    if (analyticsRange === 'all') return true

    const date = parseReportDate(value)
    return Boolean(date && date >= rangeStart)
  }

  // RESOLVE REGISTERED FARMER VILLAGES

  // Only use a registered farmer's village when the booking's farmerId
  // actually matches that farmer's MongoDB _id.
  const farmerVillageById = new Map(
    farmers
      .filter(farmer => farmer?._id && farmer?.village)
      .map(farmer => [
        String(farmer._id).trim(),
        String(farmer.village).trim()
      ])
  )

  // Resolve a booking's village without modifying its original record.
  const getBookingVillage = booking => {
    const farmerId = String(booking?.farmerId || '').trim()
    const registeredVillage = farmerVillageById.get(farmerId)

    if (registeredVillage) {
      return registeredVillage
    }

    const rawVillage = String(
      booking?.village || booking?.farmerVillage || ''
    ).trim()

    // Extract an explicitly labelled Village field from composite
    // farm-address text when no registered farmer match is available.
    const villageMatch = rawVillage.match(
      /(?:^|\|)\s*Village\s*:\s*([^|,]+)/i
    )

    if (villageMatch?.[1]) {
      return villageMatch[1].trim()
    }

    return rawVillage || 'Unknown village'
  }

  const villageOptions = [
    ...new Set(
      bookings
        .map(getBookingVillage)
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  const analyticsBookings = bookings.filter(booking => {
    const date = booking.date || booking.createdAt
    const village = getBookingVillage(booking)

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

  const analyticsPayments = payments.filter(payment =>
    isWithinAnalyticsRange(payment.paymentDate || payment.createdAt)
  )

  const analyticsCompletedPayments = analyticsPayments.filter(
    payment => isStatus(payment, 'Completed')
  )

  // VILLAGE DEMAND

  const villageMap = new Map()

  analyticsBookings.forEach(booking => {
    const village = getBookingVillage(booking)

    if (!villageMap.has(village)) {
      villageMap.set(village, {
        village,
        bookings: 0,
        quantities: {}
      })
    }

    const entry = villageMap.get(village)
    entry.bookings += 1

    const quantity = numberOf(booking.quantity)
    const unit = String(
      booking.quantityUnit || 'unspecified'
    ).trim()

    entry.quantities[unit] = (entry.quantities[unit] || 0) + quantity
  })

  const villageDemandData = Array.from(villageMap.values())
    .map(entry => ({
      ...entry,
      chartLabel: getVillageChartLabel(entry.village),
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
    ? new Date(
        Math.min(...validAnalyticsDates.map(date => date.getTime()))
      )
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

  const monthlyTrendData = Array.from(
    { length: monthCount },
    (_, index) => {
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
    }
  )

  const monthlyLookup = new Map(
    monthlyTrendData.map(item => [item.key, item])
  )

  const getMonthKey = date =>
    `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`

  analyticsBookings.forEach(booking => {
    const date = parseReportDate(booking.date || booking.createdAt)
    if (!date) return

    const month = monthlyLookup.get(getMonthKey(date))
    if (month) month.bookings += 1
  })

  analyticsProcessingJobs.forEach(job => {
    if (!isStatus(job, 'Completed')) return

    const date = parseReportDate(
      job.completionDate || job.processingDate || job.createdAt
    )

    if (!date) return

    const month = monthlyLookup.get(getMonthKey(date))
    if (month) month.completedJobs += 1
  })

  analyticsCompletedPayments.forEach(payment => {
    const date = parseReportDate(
      payment.paymentDate || payment.createdAt
    )

    if (!date) return

    const month = monthlyLookup.get(getMonthKey(date))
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
      message: `${formatCurrency(filteredPendingPayments)} is recorded as pending within ${analyticsPeriodLabel}. This amount is not village-filtered.`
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
        {
          Metric: 'Analytics Village',
          Value: analyticsVillage === 'all' ? 'All villages' : analyticsVillage
        },
        { Metric: 'Booking Analytics Scope', Value: bookingScopeLabel },
        {
          Metric: 'Processing and Payment Analytics Scope',
          Value: `${analyticsPeriodLabel} (not village-filtered)`
        },
        {
          Metric: 'Note',
          Value: 'Business Summary totals and raw data sheets contain overall records; selected filters apply to analytics insights and trend sections.'
        },
        { Metric: 'Total Farmers', Value: farmers.length },
        { Metric: 'Total Bookings', Value: bookings.length },
        { Metric: 'Pending Bookings', Value: pendingBookings },
        { Metric: 'Confirmed Bookings', Value: confirmedBookings },
        { Metric: 'Completed Bookings', Value: completedBookings },
        { Metric: 'In Progress Bookings', Value: inProgressBookings },
        { Metric: 'Cancelled Bookings', Value: cancelledBookings },
        { Metric: 'Other Booking Statuses', Value: otherBookings },
        { Metric: 'Cold-Press Oil Bookings', Value: oilBookingCount },
        {
          Metric: 'Oil Booking Quantity (by unit)',
          Value: oilProcessingQuantityLabel
        },
        { Metric: 'Total Processing Jobs', Value: totalProcessingJobs },
        { Metric: 'Pending Processing Jobs', Value: pendingProcessingJobs },
        { Metric: 'In Progress Processing Jobs', Value: activeProcessingJobs },
        { Metric: 'Completed Processing Jobs', Value: completedProcessingJobs },
        { Metric: 'Cancelled Processing Jobs', Value: cancelledProcessingJobs },
        { Metric: 'Other Processing Job Statuses', Value: otherProcessingJobs },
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
            {
              Filter: 'Village',
              SelectedValue: analyticsVillage === 'all' ? 'All villages' : analyticsVillage
            },
            {
              Filter: 'Booking Analytics',
              SelectedValue: 'Selected date range and village'
            },
            {
              Filter: 'Processing and Payment Analytics',
              SelectedValue: 'Selected date range only; not village-filtered'
            },
            {
              Filter: 'Overall Business Totals and Raw Data',
              SelectedValue: 'All available records; not restricted by analytics filters'
            }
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
          sheet.data.length
            ? sheet.data
            : [{ Message: 'No records available' }]
        )

        XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name)
      })

      XLSX.writeFile(workbook, 'HarvestIQ_Operations_Report.xlsx')
    } catch (err) {
      console.error('Excel report export failed:', err)
      window.alert('Unable to export Excel report.')
    }
  }

  // PDF EXPORT

  const exportPDF = async () => {
    let stage = 'Initializing PDF'

    try {
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })

      let y = 55
      const pageWidth = 210
      const left = 20
      const usableWidth = 170
      const bottom = 280

      const writeLine = value => {
        const text = String(value ?? '')
        const wrapped = pdf.splitTextToSize(text, usableWidth)

        wrapped.forEach(line => {
          if (y > bottom) {
            pdf.addPage()
            y = 20
          }

          pdf.text(String(line), left, y)
          y += 6
        })

        y += 2
      }

      const addHeading = heading => {
        if (y > 265) {
          pdf.addPage()
          y = 20
        }

        pdf.setTextColor(35, 100, 65)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(13)
        pdf.text(String(heading), left, y)

        y += 10

        pdf.setTextColor(45, 60, 50)
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(10)
      }

      const money = amount =>
        `INR ${numberOf(amount).toLocaleString('en-IN', {
          maximumFractionDigits: 2
        })}`

      // HEADER

      stage = 'Creating report header'

      pdf.setFillColor(23, 75, 53)
      pdf.rect(0, 0, pageWidth, 42, 'F')

      pdf.setTextColor(255, 255, 255)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(21)
      pdf.text('HARVESTIQ', left, 20)

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(12)
      pdf.text('Business Performance & Operations Report', left, 31)

      pdf.setTextColor(45, 60, 50)
      pdf.setFontSize(10)

      writeLine(`Generated: ${new Date().toLocaleString('en-IN')}`)

      // ANALYTICS FILTERS

      stage = 'Writing analytics filters'

      addHeading('ANALYTICS FILTERS')
      writeLine(`Date Range: ${analyticsPeriodLabel}`)
      writeLine(
        `Village: ${analyticsVillage === 'all' ? 'All villages' : analyticsVillage}`
      )
      writeLine(`Booking Analytics: ${bookingScopeLabel}`)
      writeLine(
        `Processing and Payment Analytics: ${analyticsPeriodLabel} (not village-filtered)`
      )
      writeLine(
        'Note: Business overview totals and raw record sections show overall records and are not restricted by the selected analytics filters.'
      )

      // BUSINESS OVERVIEW

      stage = 'Writing business overview'

      addHeading('BUSINESS OVERVIEW')

      const businessOverview = [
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
        `Collected Payments: ${money(totalRevenue)}`,
        `Pending Payments: ${money(pendingPayments)}`,
        `Failed Payments: ${money(failedPayments)}`,
        `Refunded Payments: ${refundedPaymentRecords.length}`
      ]

      businessOverview.forEach(writeLine)

      // COLD-PRESS OIL

      stage = 'Writing oil processing section'

      addHeading('COLD-PRESS OIL PROCESSING')
      writeLine(`Cold-Press Oil Bookings: ${oilBookingCount}`)
      writeLine(`Oil Booking Quantity (by unit): ${oilProcessingQuantityLabel}`)
      writeLine('Core service: Mobile cold-press oil extraction')

      // PROCESSING MANAGEMENT

      stage = 'Writing processing management'

      addHeading('PROCESSING MANAGEMENT')
      writeLine(`Total Processing Jobs: ${totalProcessingJobs}`)
      writeLine(`Pending Jobs: ${pendingProcessingJobs}`)
      writeLine(`In Progress Jobs: ${activeProcessingJobs}`)
      writeLine(`Completed Jobs: ${completedProcessingJobs}`)
      writeLine(`Cancelled Jobs: ${cancelledProcessingJobs}`)
      writeLine(`Other Status Jobs: ${otherProcessingJobs}`)
      writeLine(`Total Seeds Processed: ${totalSeedsProcessed} kg`)
      writeLine(`Total Oil Extracted: ${totalOilExtracted} litres`)

      // BOOKING STATUS

      stage = 'Writing booking status'

      addHeading('BOOKING STATUS')
      bookingStatusData.forEach(item => {
        writeLine(`${item.name}: ${item.value}`)
      })

      // PROCESSING STATUS

      stage = 'Writing processing status'

      addHeading('PROCESSING STATUS')
      processingStatusData.forEach(item => {
        writeLine(`${item.name}: ${item.value}`)
      })

      // SERVICE PERFORMANCE

      stage = 'Writing service performance'

      addHeading('SERVICE PERFORMANCE')

      if (!serviceData.length) {
        writeLine('No services available.')
      }

      serviceData.forEach(service => {
        writeLine(`${service.name}: ${service.bookings} bookings`)
      })

      // PAYMENT OVERVIEW

      stage = 'Writing payment overview'

      addHeading('PAYMENT OVERVIEW')
      writeLine(`Completed Payments: ${completedPayments.length}`)
      writeLine(`Pending Payments: ${pendingPaymentRecords.length}`)
      writeLine(`Failed Payments: ${failedPaymentRecords.length}`)
      writeLine(`Refunded Payments: ${refundedPaymentRecords.length}`)

      // VILLAGE DEMAND

      stage = 'Writing village demand'

      addHeading('VILLAGE-WISE DEMAND')
      writeLine(`Villages Represented: ${totalVillagesRepresented}`)

      if (!villageDemandData.length) {
        writeLine('No village booking data available.')
      }

      villageDemandData.forEach(item => {
        const quantities = item.quantityBreakdown
          .map(entry => `${entry.quantity} ${entry.unit}`)
          .join(', ')

        writeLine(
          `${item.village}: ${item.bookings} bookings${quantities ? ` | ${quantities}` : ''}`
        )
      })

      // MONTHLY TRENDS

      stage = 'Writing monthly trends'

      addHeading('MONTHLY OPERATIONAL TRENDS')

      monthlyTrendData.forEach(item => {
        writeLine(
          `${item.label}: ${item.bookings} bookings | ${item.completedJobs} completed jobs | Collections ${money(item.collections)}`
        )
      })

      // OPERATIONAL INSIGHTS

      stage = 'Writing operational insights'

      addHeading('OPERATIONAL INSIGHTS')

      if (!operationalInsights.length) {
        writeLine('No operational insights available.')
      }

      operationalInsights.forEach(item => {
        writeLine(
          `${item.level.toUpperCase()}: ${item.title} - ${item.message}`
        )
      })

      // DISCLAIMER

      stage = 'Writing report disclaimer'

      addHeading('REPORT DISCLAIMER')
      writeLine(
        'This report is generated from records entered in the HarvestIQ application. Payment and production totals reflect available application records and are not independently verified financial or production statements.'
      )

      // SAVE PDF

      stage = 'Saving PDF report'

      pdf.save('HarvestIQ_Operations_Report.pdf')

      console.log('HarvestIQ PDF report generated successfully.')
    } catch (err) {
      console.error(`PDF export failed during: ${stage}`, err)
      console.error('PDF error stack:', err?.stack)

      window.alert(
        `Unable to create PDF report during "${stage}": ${err?.message || err}`
      )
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
                <option key={village} value={village}>
                  {village}
                </option>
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
              <div
                className="report-chart"
                style={{
                  height: `${Math.max(300, villageDemandData.length * 45)}px`
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={villageDemandData}
                    layout="vertical"
                    margin={{ top: 10, right: 25, left: 10, bottom: 10 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                    />

                    <XAxis
                      type="number"
                      allowDecimals={false}
                    />

                    <YAxis
                      type="category"
                      dataKey="chartLabel"
                      width={130}
                      tick={{ fontSize: 11 }}
                      interval={0}
                    />

                    <Tooltip
                      labelFormatter={(label, payload) =>
                        payload?.[0]?.payload?.village || label
                      }
                    />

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
                <BarChart
                  data={monthlyTrendData}
                  margin={{ top: 10, right: 15, left: 0, bottom: 10 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10 }}
                    interval="preserveStartEnd"
                  />

                  <YAxis allowDecimals={false} />

                  <Tooltip />

                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    wrapperStyle={{ paddingTop: 8 }}
                  />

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
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={65}
                />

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
                    cy="43%"
                    outerRadius={75}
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

                  <Legend
                    verticalAlign="bottom"
                    height={40}
                    wrapperStyle={{ paddingTop: 8 }}
                  />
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
                    cy="43%"
                    outerRadius={75}
                  >
                    {processingStatusData
                      .filter(item => item.value > 0)
                      .map(entry => (
                        <Cell
                          key={entry.name}
                          fill={
                            PROCESSING_COLORS[entry.name] ||
                            PROCESSING_COLORS.Other
                          }
                        />
                      ))}
                  </Pie>

                  <Tooltip />

                  <Legend
                    verticalAlign="bottom"
                    height={40}
                    wrapperStyle={{ paddingTop: 8 }}
                  />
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
              <strong>
                {totalSeedsProcessed.toLocaleString('en-IN')} kg
              </strong>
              <div className="production-progress">
                <div
                  style={{
                    width: totalSeedsProcessed > 0 ? '100%' : '0%'
                  }}
                />
              </div>
            </div>

            <div>
              <span>Oil Extracted</span>
              <strong>
                {totalOilExtracted.toLocaleString('en-IN')} litres
              </strong>
              <div className="production-progress">
                <div
                  style={{
                    width: totalOilExtracted > 0 ? '100%' : '0%'
                  }}
                />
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
