
import { createContext, useContext, useEffect, useState } from 'react'
import { loadData, saveData } from '../utils/storage'

const AppContext = createContext(null)

const initialFarmers = []
const initialBookings = []
const initialProcessingJobs = []

const initialServices = [
  { id: 'SRV001', name: 'Cleaning', rate: 2, status: 'Active' },
  { id: 'SRV002', name: 'Grading', rate: 3, status: 'Active' },
  { id: 'SRV003', name: 'Dehydration', rate: 8, status: 'Active' },
  { id: 'SRV004', name: 'Cold Press Oil Extraction', rate: 20, status: 'Active' }
]

const initialUnits = [
  {
    id: 'MU001',
    vehicleNumber: 'KA01AB1234',
    driver: 'Ravi Kumar',
    location: 'Mysuru',
    service: 'Cleaning',
    status: 'Available'
  },
  {
    id: 'MU002',
    vehicleNumber: 'KA02CD5678',
    driver: 'Suresh Kumar',
    location: 'Mandya',
    service: 'Grading',
    status: 'On Route'
  }
]

const initialPayments = [
  {
    id: 'PAY001',
    farmer: 'Ramesh Kumar',
    bookingId: 'BK001',
    amount: 1200,
    method: 'UPI',
    status: 'Completed'
  },
  {
    id: 'PAY002',
    farmer: 'Suresh Gowda',
    bookingId: 'BK002',
    amount: 850,
    method: 'Cash',
    status: 'Pending'
  }
]

export function AppProvider({ children }) {
  const [farmers, setFarmers] = useState(() =>
    loadData('ricoz_farmers', initialFarmers)
  )

  const [bookings, setBookings] = useState(() =>
    loadData('ricoz_bookings', initialBookings)
  )

  const [services, setServices] = useState(() =>
    loadData('ricoz_services', initialServices)
  )

  const [units, setUnits] = useState(() =>
    loadData('ricoz_units', initialUnits)
  )

  const [payments, setPayments] = useState(() =>
    loadData('ricoz_payments', initialPayments)
  )

  const [processingJobs, setProcessingJobs] = useState(() =>
    loadData('ricoz_processing_jobs', initialProcessingJobs)
  )

  // Save data without returning a cleanup value.
  useEffect(() => {
    saveData('ricoz_farmers', farmers)
  }, [farmers])

  useEffect(() => {
    saveData('ricoz_bookings', bookings)
  }, [bookings])

  useEffect(() => {
    saveData('ricoz_services', services)
  }, [services])

  useEffect(() => {
    saveData('ricoz_units', units)
  }, [units])

  useEffect(() => {
    saveData('ricoz_payments', payments)
  }, [payments])

  useEffect(() => {
    saveData('ricoz_processing_jobs', processingJobs)
  }, [processingJobs])

  const value = {
    farmers,
    setFarmers,
    bookings,
    setBookings,
    services,
    setServices,
    units,
    setUnits,
    payments,
    setPayments,
    processingJobs,
    setProcessingJobs
  }

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)

  if (!context) {
    throw new Error('useApp must be used inside AppProvider')
  }

  return context
}
