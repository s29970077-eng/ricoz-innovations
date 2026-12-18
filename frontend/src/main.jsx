
import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const MainPortal = lazy(() => import('./MainPortal.jsx'))
const AdminPortal = lazy(() => import('./AdminPortal.jsx'))
const StaffPortal = lazy(() => import('./StaffPortal.jsx'))
const VendorPortal = lazy(() => import('./VendorPortal.jsx'))
const CustomerPortal = lazy(() => import('./customer/CustomerPortal.jsx'))

const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<div className="portal-loading">Loading HarvestIQ...</div>}>
      {currentPath === '/admin' ? (
        <AdminPortal />
      ) : currentPath === '/staff' ? (
        <StaffPortal />
      ) : currentPath === '/vendor' ? (
        <VendorPortal />
      ) : currentPath === '/customer' ? (
        <CustomerPortal />
      ) : (
        <MainPortal />
      )}
    </Suspense>
  </StrictMode>
)
