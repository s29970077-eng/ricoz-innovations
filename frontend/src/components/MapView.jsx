
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup
} from 'react-leaflet'

import 'leaflet/dist/leaflet.css'
import './MapView.css'

const villageCoordinates = {
  mysuru: [12.2958, 76.6394],
  mandya: [12.522, 76.9009],
  bengaluru: [12.9716, 77.5946],
  kushalnagar: [12.457, 75.959],
  madikeri: [12.4244, 75.7382],
  hassan: [13.0068, 76.0996],
  chamarajanagar: [11.9231, 76.9398]
}

const normalizeLocation = location => {
  if (!location || typeof location !== 'string') return ''

  return location.trim().toLowerCase().replace(/[^a-z]/g, '')
}

const getCoordinates = (location, currentLocation) => {
  // Prefer actual coordinates if the backend provides them.
  const latitude = Number(
    currentLocation?.latitude ?? currentLocation?.lat
  )

  const longitude = Number(
    currentLocation?.longitude ?? currentLocation?.lng ?? currentLocation?.long
  )

  if (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 &&
    currentLocation &&
    (currentLocation.latitude != null || currentLocation.lat != null) &&
    (currentLocation.longitude != null ||
      currentLocation.lng != null ||
      currentLocation.long != null)
  ) {
    return [latitude, longitude]
  }

  const normalized = normalizeLocation(location)

  if (!normalized) return null

  const matchedLocation = Object.keys(villageCoordinates).find(key =>
    normalized.includes(key)
  )

  return matchedLocation ? villageCoordinates[matchedLocation] : null
}

const normalizeStatus = status =>
  String(status || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')

const getRecordId = (record, index, prefix) =>
  record?._id || record?.id || record?.unitId ||
  record?.bookingId || record?.jobId || `${prefix}-${index}`

const getLocationName = record =>
  record?.location ||
  record?.village ||
  record?.address ||
  record?.currentLocation?.village ||
  record?.currentLocation?.address ||
  record?.currentLocation?.name ||
  record?.farmerLocation ||
  ''

function MapView() {
  const {
    units = [],
    farmers = [],
    processingJobs = []
  } = useApp()

  const [filter, setFilter] = useState('all')

  const safeUnits = Array.isArray(units) ? units : []
  const safeFarmers = Array.isArray(farmers) ? farmers : []
  const safeJobs = Array.isArray(processingJobs) ? processingJobs : []

  const mappedUnits = useMemo(() => {
    return safeUnits.map((unit, index) => {
      const location = getLocationName(unit)
      const coordinates = getCoordinates(
        location,
        unit.currentLocation
      )

      if (!coordinates) return null

      return {
        ...unit,
        id: getRecordId(unit, index, 'unit'),
        coordinates,
        mapLocation: location
      }
    }).filter(Boolean)
  }, [safeUnits])

  const mappedFarmers = useMemo(() => {
    return safeFarmers.map((farmer, index) => {
      const location = getLocationName(farmer)
      const coordinates = getCoordinates(
        location,
        farmer.currentLocation
      )

      if (!coordinates) return null

      return {
        ...farmer,
        id: getRecordId(farmer, index, 'farmer'),
        coordinates,
        mapLocation: location
      }
    }).filter(Boolean)
  }, [safeFarmers])

  const mappedJobs = useMemo(() => {
    return safeJobs.map((job, index) => {
      const location = getLocationName(job)
      const coordinates = getCoordinates(
        location,
        job.currentLocation
      )

      if (!coordinates) return null

      return {
        ...job,
        id: getRecordId(job, index, 'job'),
        coordinates,
        mapLocation: location
      }
    }).filter(Boolean)
  }, [safeJobs])

  const getStatusColor = status => {
    const normalized = normalizeStatus(status)

    if (normalized === 'available') return '#2D8051'
    if (normalized === 'onroute') return '#3985C5'
    if (normalized === 'processing') return '#E9B949'
    if (normalized === 'completed') return '#2D8051'
    if (normalized === 'pending') return '#E9B949'
    if (normalized === 'inprogress') return '#3985C5'
    if (normalized === 'maintenance' || normalized === 'undermaintenance') {
      return '#D96B6B'
    }

    return '#8B8B8B'
  }

  const visibleUnits =
    filter === 'all' || filter === 'units' ? mappedUnits : []

  const visibleFarmers =
    filter === 'all' || filter === 'farmers' ? mappedFarmers : []

  const visibleJobs =
    filter === 'all' || filter === 'processing' ? mappedJobs : []

  const mappedTotal =
    mappedUnits.length + mappedFarmers.length + mappedJobs.length

  const availableUnits = safeUnits.filter(
    unit => normalizeStatus(unit.status) === 'available'
  ).length

  const onRouteUnits = safeUnits.filter(
    unit => normalizeStatus(unit.status) === 'onroute'
  ).length

  const activeJobs = safeJobs.filter(job =>
    ['pending', 'inprogress'].includes(normalizeStatus(job.status))
  ).length

  const mappedLocations = [
    ...mappedUnits,
    ...mappedFarmers,
    ...mappedJobs
  ]

  const filterOptions = [
    { id: 'all', label: 'All Locations' },
    { id: 'units', label: 'Mobile Units' },
    { id: 'farmers', label: 'Farmers' },
    { id: 'processing', label: 'Processing Jobs' }
  ]

  return (
    <div className="map-page">

      <div className="map-header">
        <div>
          <h1>Village Operations Map 🗺️</h1>
          <p>
            Explore mobile units, registered farmers and processing
            activity across supported locations.
          </p>
        </div>

        <span className="map-live-label">
          HARVESTIQ | OPERATIONAL MAP
        </span>
      </div>

      <div className="map-summary">

        <div>
          <span>🚛 Total Units</span>
          <h2>{safeUnits.length}</h2>
        </div>

        <div>
          <span>🟢 Available</span>
          <h2>{availableUnits}</h2>
        </div>

        <div>
          <span>🔵 On Route</span>
          <h2>{onRouteUnits}</h2>
        </div>

        <div>
          <span>🌾 Active Jobs</span>
          <h2>{activeJobs}</h2>
        </div>

        <div>
          <span>📍 Mapped Records</span>
          <h2>{mappedTotal}</h2>
        </div>

      </div>

      <div className="map-container-card">

        <div className="map-card-heading">
          <div>
            <h2>📍 Village Operations</h2>
            <p>Choose a category to explore map records.</p>
          </div>
        </div>

        <div className="map-filters">
          {filterOptions.map(option => (
            <button
              key={option.id}
              type="button"
              className={filter === option.id ? 'active' : ''}
              onClick={() => setFilter(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <MapContainer
          center={[12.45, 76.77]}
          zoom={8}
          scrollWheelZoom={true}
          className="ricoz-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {visibleUnits.map(unit => (
            <CircleMarker
              key={`unit-${unit.id}`}
              center={unit.coordinates}
              radius={11}
              pathOptions={{
                color: '#FFFFFF',
                weight: 3,
                fillColor: getStatusColor(unit.status),
                fillOpacity: 1
              }}
            >
              <Popup>
                <div className="map-popup">
                  <strong>
                    🚛 {unit.vehicleNumber || unit.vehicle || 'Mobile Unit'}
                  </strong>
                  <p>Driver: {unit.driver || unit.operatorName || 'Not assigned'}</p>
                  <p>Location: {unit.mapLocation || 'Not specified'}</p>
                  <p>
                    Service: {Array.isArray(unit.services)
                      ? unit.services.join(', ')
                      : unit.service || unit.unitType || 'Not specified'}
                  </p>
                  <p>Status: {unit.status || 'Unknown'}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {visibleFarmers.map(farmer => (
            <CircleMarker
              key={`farmer-${farmer.id}`}
              center={farmer.coordinates}
              radius={8}
              pathOptions={{
                color: '#FFFFFF',
                weight: 2,
                fillColor: '#8257C5',
                fillOpacity: 1
              }}
            >
              <Popup>
                <div className="map-popup">
                  <strong>
                    👨‍🌾 {farmer.name || farmer.farmerName || 'Farmer'}
                  </strong>
                  <p>Village: {farmer.mapLocation}</p>
                  <p>
                    Phone: {farmer.phone || farmer.mobile || 'Not available'}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {visibleJobs.map(job => (
            <CircleMarker
              key={`job-${job.id}`}
              center={job.coordinates}
              radius={9}
              pathOptions={{
                color: '#FFFFFF',
                weight: 2,
                fillColor: getStatusColor(job.status),
                fillOpacity: 1
              }}
            >
              <Popup>
                <div className="map-popup">
                  <strong>⚙️ {job.jobId || job.id}</strong>
                  <p>Farmer: {job.farmer || 'Not specified'}</p>
                  <p>Village: {job.mapLocation}</p>
                  <p>Service: {job.service || job.serviceType || 'Not specified'}</p>
                  <p>Seeds: {job.seedQuantity || job.quantity || 0}</p>
                  <p>Oil Extracted: {job.oilExtracted || 0}</p>
                  <p>Status: {job.status || 'Unknown'}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        </MapContainer>

        {mappedTotal === 0 && (
          <p className="map-empty">
            No records have recognized map locations yet.
            Add locations such as Mysuru, Mandya, Bengaluru,
            Kushalnagar or Madikeri to your records.
          </p>
        )}

        <div className="map-legend">

          {filter === 'all' || filter === 'units' ? (
            <>
              <span>🟢 Available Units</span>
              <span>🔵 On Route</span>
              <span>🟡 Processing</span>
              <span>🔴 Maintenance</span>
            </>
          ) : null}

          {filter === 'all' || filter === 'farmers' ? (
            <span>🟣 Registered Farmers</span>
          ) : null}

          {filter === 'all' || filter === 'processing' ? (
            <span>🟡 Processing Jobs</span>
          ) : null}

        </div>

        <div className="map-record-count">
          Showing {visibleUnits.length} units, {visibleFarmers.length} farmers
          and {visibleJobs.length} processing jobs.
        </div>

      </div>

      <section className="map-location-overview">
        <h2>Location Coverage</h2>
        <p>
          Records are displayed only when their location matches
          a supported demo map location or has valid GPS coordinates.
        </p>

        <div className="map-coverage-grid">
          {Object.keys(villageCoordinates).map(location => {
            const count = mappedLocations.filter(record => {
              const recordLocation = getLocationName(record)

              return getCoordinates(
                recordLocation,
                record.currentLocation
              ) === villageCoordinates[location]
            }).length

            return (
              <div className="map-coverage-card" key={location}>
                <span>
                  📍 {location.charAt(0).toUpperCase() + location.slice(1)}
                </span>
                <strong>{count}</strong>
                <small>Mapped records</small>
              </div>
            )
          })}
        </div>
      </section>

      <p className="map-disclaimer">
        Village coordinates are approximate. GPS coordinates are used
        only when provided by the backend. Live vehicle GPS tracking
        is not currently enabled.
      </p>

    </div>
  )
}

export default MapView
