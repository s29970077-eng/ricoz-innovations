
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

import MainPortal from './MainPortal.jsx'
import AdminPortal from './AdminPortal.jsx'
import StaffPortal from './StaffPortal.jsx'
import VendorPortal from './VendorPortal.jsx'
import CustomerPortal from './customer/CustomerPortal.jsx'

const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'

createRoot(document.getElementById('root')).render(
  <StrictMode>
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
  </StrictMode>
)
