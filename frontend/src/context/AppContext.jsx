
import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react'

import { loadData, saveData } from '../utils/storage'

const AppContext = createContext(null)

const API_BASE =
  (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const initialFarmers = []
const initialBookings = []
const initialProcessingJobs = []

const initialServices = [
  { id: 'SRV001', name: 'Cleaning', rate: 2, status: 'Active' },
  { id: 'SRV002', name: 'Grading', rate: 3, status: 'Active' },
  { id: 'SRV003', name: 'Dehydration', rate: 8, status: 'Active' },
  {
    id: 'SRV004',
    name: 'Cold Press Oil Extraction',
    rate: 20,
    status: 'Active'
  }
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

const getRecords = (result, keys) => {
  if (Array.isArray(result)) return result
  if (!result || typeof result !== 'object') return null

  for (const key of keys) {
    if (Array.isArray(result[key])) return result[key]
  }

  if (Array.isArray(result.data)) return result.data

  if (result.data && typeof result.data === 'object') {
    for (const key of keys) {
      if (Array.isArray(result.data[key])) {
        return result.data[key]
      }
    }
  }

  return null
}

const readStoredUser = key => {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : null
  } catch (error) {
    console.error(`Unable to read ${key}:`, error)
    return null
  }
}

const getLoginSession = () => {
  try {
    const adminToken = localStorage.getItem('harvestiq_admin_token')
    const staffToken = localStorage.getItem('harvestiq_staff_token')

    const adminUser = readStoredUser('harvestiq_admin_user')
    const staffUser = readStoredUser('harvestiq_staff_user')

    const pathname =
      typeof window !== 'undefined'
        ? window.location.pathname.toLowerCase()
        : ''

    // Respect the portal currently being accessed.
    if (pathname.startsWith('/staff') && staffToken) {
      return {
        token: staffToken,
        role: 'staff',
        user: staffUser || {}
      }
    }

    if (pathname.startsWith('/admin') && adminToken) {
      return {
        token: adminToken,
        role: 'admin',
        user: adminUser || {}
      }
    }

    // Default portal fallback.
    if (adminToken) {
      return {
        token: adminToken,
        role: 'admin',
        user: adminUser || {}
      }
    }

    if (staffToken) {
      return {
        token: staffToken,
        role: 'staff',
        user: staffUser || {}
      }
    }
  } catch (error) {
    console.error('Unable to read login session:', error)
  }

  return null
}

const canLoadModule = (session, moduleName) => {
  if (!session) return false

  if (session.role === 'admin') return true
  if (session.role !== 'staff') return false

  const user = session.user || {}

  const assignedModules = Array.isArray(user.assignedModules)
    ? user.assignedModules
    : []

  const permissions = user.permissions || {}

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

  const [loadingBackendData, setLoadingBackendData] = useState(true)
  const [backendDataError, setBackendDataError] = useState('')

  useEffect(() => {
    let active = true

    const loadBackendData = async () => {
      const session = getLoginSession()

      if (!session?.token) {
        if (active) {
          setBackendDataError(
            'No login session found. Showing locally saved data.'
          )
          setLoadingBackendData(false)
        }
        return
      }

      // Clear cached records before loading the current user's permitted data.
if (active) {
  setFarmers([])
  setBookings([])
  setServices([])
  setUnits([])
  setPayments([])
  setProcessingJobs([])
}

      const endpoints = [
        {
          module: 'farmers',
          url: '/api/farmers',
          keys: ['farmers'],
          setter: setFarmers
        },
        {
          module: 'bookings',
          url: '/api/bookings',
          keys: ['bookings'],
          setter: setBookings
        },
        {
          module: 'services',
          url: '/api/services',
          keys: ['services'],
          setter: setServices
        },
        {
          module: 'units',
          url: '/api/units',
          keys: ['units'],
          setter: setUnits
        },
        {
          module: 'payments',
          url: '/api/payments',
          keys: ['payments'],
          setter: setPayments
        },
        {
          module: 'processing',
          url: '/api/processing',
          keys: ['processingJobs', 'jobs'],
          setter: setProcessingJobs
        }
      ]

      if (session.role === 'staff') {
        const moduleSetters = {
          farmers: setFarmers,
          bookings: setBookings,
          services: setServices,
          units: setUnits,
          payments: setPayments,
          processing: setProcessingJobs
        }

        Object.entries(moduleSetters).forEach(([module, setter]) => {
          if (!canLoadModule(session, module)) setter([])
        })
      }
      const permittedEndpoints = endpoints.filter(endpoint =>
        canLoadModule(session, endpoint.module)
      )

      try {
        const results = await Promise.allSettled(
          permittedEndpoints.map(async endpoint => {
            const response = await fetch(
              `${API_BASE}${endpoint.url}`,
              {
                headers: {
                  Authorization: `Bearer ${session.token}`,
                  'Content-Type': 'application/json'
                }
              }
            )

            const result = await response.json().catch(() => ({}))

            if (!response.ok) {
              throw new Error(
                result.message || `Unable to load ${endpoint.module}`
              )
            }

            return {
              endpoint,
              records: getRecords(result, endpoint.keys)
            }
          })
        )

        if (!active) return

        const failedEndpoints = []

        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            const { endpoint, records } = result.value

            if (records !== null) {
              endpoint.setter(records)
            } else {
              failedEndpoints.push(endpoint.url)
            }
          } else {
            failedEndpoints.push(permittedEndpoints[index].url)

            console.error(
              'Backend loading error:',
              permittedEndpoints[index].url,
              result.reason
            )
          }
        })

        setBackendDataError(
          failedEndpoints.length
            ? `Some permitted records could not be loaded: ${failedEndpoints.join(', ')}`
            : ''
        )
      } catch (error) {
        if (active) {
          setBackendDataError(
            error.message || 'Unable to load backend records.'
          )
        }
      } finally {
        if (active) {
          setLoadingBackendData(false)
        }
      }
    }

    loadBackendData()

    return () => {
      active = false
    }
  }, [])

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
    setProcessingJobs,
    loadingBackendData,
    backendDataError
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
