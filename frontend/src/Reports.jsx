
import { useApp } from './context/AppContext'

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

import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'

import './Reports.css'

function Reports() {
  const appData = useApp()

  const farmers = appData.farmers || []
  const bookings = appData.bookings || []
  const services = appData.services || []
  const units = appData.units || []
  const payments = appData.payments || []
  const processingJobs = appData.processingJobs || []

  // PAYMENT ANALYTICS
  const completedPayments = payments.filter(
    payment => payment.status === 'Completed'
  )

  const pendingPaymentRecords = payments.filter(
    payment => payment.status === 'Pending'
  )

  const failedPaymentRecords = payments.filter(
    payment => payment.status === 'Failed'
  )

  const totalRevenue = completedPayments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  )

  const pendingPayments = pendingPaymentRecords.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  )

  const failedPayments = failedPaymentRecords.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  )

  // BOOKING ANALYTICS
  const completedBookings = bookings.filter(
    booking => booking.status === 'Completed'
  ).length

  const pendingBookings = bookings.filter(
    booking => booking.status === 'Pending'
  ).length

  const inProgressBookings = bookings.filter(
    booking => booking.status === 'In Progress'
  ).length

  const cancelledBookings = bookings.filter(
    booking => booking.status === 'Cancelled'
  ).length

  const knownStatuses = [
    'Pending',
    'Completed',
    'In Progress',
    'Cancelled'
  ]

  const otherBookings = bookings.filter(
    booking => !knownStatuses.includes(booking.status)
  ).length

  // MOBILE UNIT ANALYTICS
  const availableUnits = units.filter(
    unit => unit.status === 'Available'
  ).length

  // COLD-PRESS OIL BOOKING ANALYTICS
  const isOilBooking = booking => {
    const serviceName = (
      booking.service ||
      booking.serviceName ||
      ''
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

  const oilProcessingQuantity = oilBookings.reduce(
    (sum, booking) => sum + Number(booking.quantity || 0),
    0
  )

  // PROCESSING JOB ANALYTICS
  const totalProcessingJobs = processingJobs.length

  const pendingProcessingJobs = processingJobs.filter(
    job => job.status === 'Pending'
  ).length

  const activeProcessingJobs = processingJobs.filter(
    job => job.status === 'In Progress'
  ).length

  const completedProcessingJobs = processingJobs.filter(
    job => job.status === 'Completed'
  ).length

  const otherProcessingJobs = processingJobs.filter(
    job => ![
      'Pending',
      'In Progress',
      'Completed'
    ].includes(job.status)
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

  const processingColors = {
    Pending: '#E9B949',
    'In Progress': '#3985C5',
    Completed: '#2D8051',
    Other: '#8B7BA8'
  }

  // SERVICE PERFORMANCE
  const serviceData = services.map(service => ({
    name: service.name,
    bookings: bookings.filter(
      booking =>
        (booking.service || booking.serviceName) === service.name
    ).length
  }))

  // BOOKING STATUS CHART
  const statusColors = {
    Pending: '#E9B949',
    Completed: '#2D8051',
    'In Progress': '#3985C5',
    Cancelled: '#D96B6B',
    Other: '#8B7BA8'
  }

  const bookingStatusData = [
    { name: 'Pending', value: pendingBookings },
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

  const formatCurrency = amount =>
    '₹' + Number(amount || 0).toLocaleString('en-IN')

  // EXCEL EXPORT
  const exportExcel = () => {
    try {
      const workbook = XLSX.utils.book_new()

      const summary = [
        { Metric: 'Total Farmers', Value: farmers.length },
        { Metric: 'Total Bookings', Value: bookings.length },
        { Metric: 'Completed Bookings', Value: completedBookings },
        { Metric: 'Pending Bookings', Value: pendingBookings },
        { Metric: 'In Progress Bookings', Value: inProgressBookings },
        { Metric: 'Cancelled Bookings', Value: cancelledBookings },
        { Metric: 'Other Booking Statuses', Value: otherBookings },
        { Metric: 'Cold-Press Oil Bookings', Value: oilBookingCount },
        { Metric: 'Oil Booking Quantity (kg)', Value: oilProcessingQuantity },
        { Metric: 'Total Processing Jobs', Value: totalProcessingJobs },
        { Metric: 'Pending Processing Jobs', Value: pendingProcessingJobs },
        { Metric: 'In Progress Processing Jobs', Value: activeProcessingJobs },
        { Metric: 'Completed Processing Jobs', Value: completedProcessingJobs },
        { Metric: 'Other Processing Jobs', Value: otherProcessingJobs },
        { Metric: 'Total Seeds Processed (kg)', Value: totalSeedsProcessed },
        { Metric: 'Total Oil Extracted (litres)', Value: totalOilExtracted },
        { Metric: 'Total Services', Value: services.length },
        { Metric: 'Total Mobile Units', Value: units.length },
        { Metric: 'Available Units', Value: availableUnits },
        { Metric: 'Payment Records', Value: payments.length },
        { Metric: 'Completed Payments', Value: completedPayments.length },
        { Metric: 'Collected Payments (INR)', Value: totalRevenue },
        { Metric: 'Pending Payments (INR)', Value: pendingPayments },
        { Metric: 'Failed Payments (INR)', Value: failedPayments }
      ]

      const sheets = [
        { name: 'Business Summary', data: summary },
        { name: 'Farmers', data: farmers },
        { name: 'Bookings', data: bookings },
        { name: 'Services', data: services },
        { name: 'Service Performance', data: serviceData },
        { name: 'Processing Jobs', data: processingJobs },
        { name: 'Processing Status', data: processingStatusData },
        { name: 'Mobile Units', data: units },
        { name: 'Payments', data: payments },
        { name: 'Booking Status', data: bookingStatusData }
      ]

      sheets.forEach(sheet => {
        const data = sheet.data.length
          ? sheet.data
          : [{ Message: 'No records available' }]

        const worksheet = XLSX.utils.json_to_sheet(data)

        XLSX.utils.book_append_sheet(
          workbook,
          worksheet,
          sheet.name
        )
      })

      XLSX.writeFile(
        workbook,
        'HarvestIQ_Operations_Report.xlsx'
      )

    } catch (error) {
      console.error('Excel export error:', error)
      window.alert('Unable to export Excel. Please check the console.')
    }
  }

  // PDF EXPORT
  const exportPDF = () => {
    try {
      const pdf = new jsPDF()

      pdf.setFillColor(23, 75, 53)
      pdf.rect(0, 0, 210, 42, 'F')

      pdf.setTextColor(255, 255, 255)
      pdf.setFontSize(21)
      pdf.text('HARVESTIQ', 20, 20)

      pdf.setFontSize(12)
      pdf.text('Business Performance & Operations Report', 20, 31)

      pdf.setTextColor(45, 60, 50)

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
      addHeading('BUSINESS OVERVIEW')

      const summary = [
        `Total Farmers: ${farmers.length}`,
        `Total Bookings: ${bookings.length}`,
        `Completed Bookings: ${completedBookings}`,
        `Pending Bookings: ${pendingBookings}`,
        `In Progress Bookings: ${inProgressBookings}`,
        `Cancelled Bookings: ${cancelledBookings}`,
        `Other Booking Statuses: ${otherBookings}`,
        `Total Processing Services: ${services.length}`,
        `Total Mobile Units: ${units.length}`,
        `Available Mobile Units: ${availableUnits}`,
        `Payment Records: ${payments.length}`,
        `Collected Payments: Rs. ${totalRevenue.toLocaleString('en-IN')}`,
        `Pending Payments: Rs. ${pendingPayments.toLocaleString('en-IN')}`,
        `Failed Payments: Rs. ${failedPayments.toLocaleString('en-IN')}`
      ]

      summary.forEach(addLine)

      y += 5
      addHeading('COLD-PRESS OIL PROCESSING')

      addLine(`Cold-Press Oil Bookings: ${oilBookingCount}`)
      addLine(`Oil Booking Quantity: ${oilProcessingQuantity} kg`)
      addLine('Core service: Mobile cold-press oil extraction')

      y += 5
      addHeading('PROCESSING MANAGEMENT')

      addLine(`Total Processing Jobs: ${totalProcessingJobs}`)
      addLine(`Pending Jobs: ${pendingProcessingJobs}`)
      addLine(`In Progress Jobs: ${activeProcessingJobs}`)
      addLine(`Completed Jobs: ${completedProcessingJobs}`)
      addLine(`Other Processing Jobs: ${otherProcessingJobs}`)
      addLine(`Total Seeds Processed: ${totalSeedsProcessed} kg`)
      addLine(`Total Oil Extracted: ${totalOilExtracted} litres`)

      y += 5
      addHeading('BOOKING STATUS')

      bookingStatusData.forEach(status => {
        addLine(`${status.name}: ${status.value}`)
      })

      y += 5
      addHeading('PROCESSING JOB STATUS')

      processingStatusData.forEach(status => {
        addLine(`${status.name}: ${status.value}`)
      })

      y += 5
      addHeading('SERVICE PERFORMANCE')

      if (serviceData.length === 0) {
        addLine('No services available.')
      }

      serviceData.forEach(service => {
        addLine(`${service.name}: ${service.bookings} bookings`)
      })

      y += 5
      addHeading('PAYMENT OVERVIEW')

      addLine(`Completed Payments: ${completedPayments.length}`)
      addLine(`Pending Payments: ${pendingPaymentRecords.length}`)
      addLine(`Failed Payments: ${failedPaymentRecords.length}`)

      y += 5
      addHeading('REPORT DISCLAIMER')

      addLine(
        'This report is generated from records entered in the HarvestIQ demonstration application. Payment totals are calculated from payment records. Figures are prototype data and do not represent independently verified business performance.'
      )

      pdf.save('HarvestIQ_Operations_Report.pdf')

    } catch (error) {
      console.error('PDF export error:', error)
      window.alert('Unable to create PDF. Please check the console.')
    }
  }

  return (
    <div className="reports-page">

      <div className="reports-header">
        <div>
          <span className="reports-eyebrow">
            HARVESTIQ • BUSINESS INTELLIGENCE
          </span>

          <h1>Reports & Analytics 📊</h1>

          <p>
            Monitor agricultural processing operations, revenue and service performance.
          </p>
        </div>

        <div className="reports-export-actions">
          <button className="excel-export-btn" onClick={exportExcel}>
            📗 Export Excel
          </button>

          <button className="pdf-export-btn" onClick={exportPDF}>
            📄 Download PDF
          </button>
        </div>
      </div>

      {/* BUSINESS SUMMARY */}
      <div className="reports-grid">

        <div className="report-card">
          <span className="report-icon">👨‍🌾</span>
          <h2>{farmers.length}</h2>
          <p>Registered Farmers</p>
        </div>

        <div className="report-card">
          <span className="report-icon">📋</span>
          <h2>{bookings.length}</h2>
          <p>Total Bookings</p>
        </div>

        <div className="report-card">
          <span className="report-icon">💰</span>
          <h2>{formatCurrency(totalRevenue)}</h2>
          <p>Collected Payments</p>
        </div>

        <div className="report-card">
          <span className="report-icon">🚛</span>
          <h2>{availableUnits}/{units.length}</h2>
          <p>Available Mobile Units</p>
        </div>

      </div>

      {/* COLD-PRESS OIL ANALYTICS */}
      <div className="oil-analytics-banner">

        <div className="oil-analytics-icon">🌻</div>

        <div className="oil-analytics-content">
          <span>CORE BUSINESS SERVICE</span>
          <h2>Cold-Press Oil Processing Analytics</h2>

          <p>
            Track farmer bookings and recorded quantities for mobile
            oil extraction services.
          </p>
        </div>

        <div className="oil-analytics-stats">

          <div>
            <strong>{oilBookingCount}</strong>
            <small>Oil bookings</small>
          </div>

          <div>
            <strong>
              {oilProcessingQuantity.toLocaleString('en-IN')} kg
            </strong>
            <small>Recorded quantity</small>
          </div>

        </div>
      </div>

      {/* PROCESSING MANAGEMENT ANALYTICS */}
      <div className="processing-report-banner">

        <div className="processing-report-heading">
          <span>🛢️</span>

          <div>
            <span>PRODUCTION PERFORMANCE</span>
            <h2>Processing Management Overview</h2>

            <p>
              Live production figures from registered processing jobs.
            </p>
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
            <span>🌾</span>

            <div>
              <small>Total Seeds Processed</small>
              <h2>
                {totalSeedsProcessed.toLocaleString('en-IN')} kg
              </h2>
            </div>
          </div>

          <div>
            <span>🛢️</span>

            <div>
              <small>Total Oil Extracted</small>
              <h2>
                {totalOilExtracted.toLocaleString('en-IN')} litres
              </h2>
            </div>
          </div>

        </div>
      </div>

      {/* CHARTS */}
      <div className="reports-chart-grid">

        <div className="report-card chart-card">
          <h2>📈 Service Performance</h2>
          <p>Number of bookings by processing service</p>

          <div className="report-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serviceData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />

                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  interval={0}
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
          <h2>📊 Booking Status</h2>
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
                          fill={statusColors[entry.name] || statusColors.Other}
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
          <h2>⚙️ Processing Job Status</h2>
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
                          fill={
                            processingColors[entry.name] ||
                            processingColors.Other
                          }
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
          <h2>🌾 Production Summary</h2>
          <p>Total recorded production quantities</p>

          <div className="production-summary-chart">

            <div>
              <span>Seeds Processed</span>

              <strong>
                {totalSeedsProcessed.toLocaleString('en-IN')} kg
              </strong>

              <div className="production-progress">
                <div style={{
                  width: totalSeedsProcessed > 0 ? '100%' : '0%'
                }} />
              </div>
            </div>

            <div>
              <span>Oil Extracted</span>

              <strong>
                {totalOilExtracted.toLocaleString('en-IN')} litres
              </strong>

              <div className="production-progress">
                <div style={{
                  width: totalOilExtracted > 0 ? '100%' : '0%'
                }} />
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* FINANCIAL OVERVIEW */}
      <div className="report-card financial-report">

        <div className="report-section-heading">
          <div>
            <h2>💼 Financial Overview</h2>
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

        </div>
      </div>

      {/* MOBILE UNIT OVERVIEW */}
      <div className="report-card mobile-report">

        <div className="report-section-heading">
          <div>
            <h2>🚛 Mobile Unit Overview</h2>
            <p>Registered mobile processing fleet</p>
          </div>

          <span className="fleet-count">
            {units.length} Units
          </span>
        </div>

        {units.length > 0 ? (
          <div className="report-table-wrap">

            <table>
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Driver</th>
                  <th>Location</th>
                  <th>Service</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {units.map(unit => (
                  <tr key={unit.id}>
                    <td>
                      {unit.vehicleNumber || unit.vehicle || '—'}
                    </td>

                    <td>{unit.driver || '—'}</td>

                    <td>
                      {unit.location || unit.village || '—'}
                    </td>

                    <td>{unit.service || '—'}</td>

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
        HarvestIQ · Reports generated from application records.
        Figures are demonstration data until connected to a production database.
      </p>

    </div>
  )
}

export default Reports
