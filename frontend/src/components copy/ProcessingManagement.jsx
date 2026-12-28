
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import './ProcessingManagement.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getToken = () => {
  const isStaffPortal =
    window.location.pathname.toLowerCase().startsWith('/staff');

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
      );
};

const getCurrentUser = () => {
  try {
    const isStaffPortal =
      window.location.pathname.toLowerCase().startsWith('/staff');

    const staff = JSON.parse(
      localStorage.getItem('harvestiq_staff_user') || 'null'
    );

    const admin = JSON.parse(
      localStorage.getItem('harvestiq_admin_user') || 'null'
    );

    if (isStaffPortal && staff?.role === 'staff') return staff;
    if (!isStaffPortal && admin?.role === 'admin') return admin;

    if (staff?.role === 'staff') return staff;
    if (admin?.role === 'admin') return admin;
  } catch (error) {
    console.error('Unable to read user session.');
  }

  return null;
};

const getId = (item) => {
  if (!item) return '';

  if (typeof item === 'string') return item;

  return item._id || (
    item.id && /^[a-f\d]{24}$/i.test(String(item.id))
      ? item.id
      : ''
  );
};

const isValidId = (value) =>
  /^[a-f\d]{24}$/i.test(String(value || ''));

const formatDate = (value) => {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const quantityUnits = ['kg', 'quintal', 'batch'];

const services = [
  'Cold Press Oil Extraction',
  'Cleaning',
  'Grading',
  'Dehydration'
];

function ProcessingManagement() {
  const {
    processingJobs = [],
    setProcessingJobs,
    bookings = [],
    units = []
  } = useApp();

  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role === 'admin';

  const assignedModules = Array.isArray(currentUser?.assignedModules)
    ? currentUser.assignedModules
    : [];

  const processingPermissions =
    currentUser?.permissions?.processing || {};

  const hasProcessingPermission = (action) =>
    isAdmin ||
    (
      currentUser?.role === 'staff' &&
      assignedModules.includes('processing') &&
      processingPermissions[action] === true
    );

  const canView = hasProcessingPermission('view');
  const canAdd = hasProcessingPermission('add');
  const canEdit = hasProcessingPermission('edit');
  const canDelete = hasProcessingPermission('delete');
  const canManage = canEdit || canDelete;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [oilDrafts, setOilDrafts] = useState({});

  const createEmptyForm = () => ({
    bookingId: '',
    farmer: '',
    service: 'Cold Press Oil Extraction',
    crop: '',
    unitId: '',
    seedQuantity: '',
    quantityUnit: 'kg',
    oilExtracted: '0',
    startDate: formatDate(new Date()),
    status: 'Pending',
    notes: ''
  });

  const [form, setForm] = useState(createEmptyForm);

  // Only show units compatible with the selected service and job.
  const compatibleUnits = useMemo(() => {
    const editingJob = processingJobs.find(
      job => String(job._id) === String(editingId)
    );

    const requiresAvailability =
      form.status === 'Pending' ||
      form.status === 'In Progress';

    return units.filter(unit => {
      const unitId = getId(unit);

      if (!unitId || !Array.isArray(unit.services)) {
        return false;
      }

      // The unit must support the selected processing service.
      if (!unit.services.includes(form.service)) {
        return false;
      }

      // Completed and cancelled jobs do not reserve units.
      if (!requiresAvailability) {
        return true;
      }

      const assignedBookingId = getId(unit.assignedBooking);

      const matchesBooking =
        Boolean(form.bookingId) &&
        assignedBookingId === form.bookingId;

      // Allow an existing In Progress job to retain its own
      // unit even when that unit is already marked Processing.
      const isCurrentProcessingUnit =
        editingJob?.status === 'In Progress' &&
        form.status === 'In Progress' &&
        getId(editingJob.unit) === unitId &&
        unit.status === 'Processing';

      const isAvailable =
        unit.status === 'Available' ||
        (unit.status === 'Assigned' && matchesBooking) ||
        isCurrentProcessingUnit;

      if (!isAvailable) {
        return false;
      }

      // Do not allow another active job to reserve this unit.
      const hasOtherActiveJob = processingJobs.some(job => {
        if (String(job._id) === String(editingId)) {
          return false;
        }

        return (
          getId(job.unit) === unitId &&
          ['Pending', 'In Progress'].includes(job.status)
        );
      });

      return !hasOtherActiveJob;
    });
  }, [
    units,
    processingJobs,
    editingId,
    form.service,
    form.bookingId,
    form.status
  ]);

  // Clear a previously selected unit if it becomes incompatible.
  useEffect(() => {
    if (!form.unitId || units.length === 0) return;

    const selectionIsCompatible = compatibleUnits.some(
      unit => getId(unit) === form.unitId
    );

    if (!selectionIsCompatible) {
      setForm(prev => ({
        ...prev,
        unitId: ''
      }));
    }
  }, [compatibleUnits, form.unitId, units.length]);

  const request = async (path, options = {}) => {
    const token = getToken();

    if (!token) {
      throw new Error('Your session has expired. Please log in again.');
    }

    const response = await fetch(`${API_URL}/api/processing${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || data.error || 'Processing request failed.'
      );
    }

    return data;
  };

  const extractJobs = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.jobs)) return data.jobs;
    if (Array.isArray(data.data)) return data.data;
    return [];
  };

  const loadJobs = async () => {
    if (!canView) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await request('');
      setProcessingJobs(extractJobs(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const resetForm = () => {
    setForm(createEmptyForm());
    setEditingId(null);
    setShowForm(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'bookingId') {
      const selectedBooking = bookings.find(
        booking => getId(booking) === value
      );

      if (!selectedBooking) {
        setForm(prev => ({
          ...prev,
          bookingId: value
        }));
        return;
      }

      const bookingService = services.includes(selectedBooking.service)
        ? selectedBooking.service
        : 'Cold Press Oil Extraction';

      const bookingUnit = quantityUnits.includes(
        selectedBooking.quantityUnit
      )
        ? selectedBooking.quantityUnit
        : 'kg';

      setForm(prev => ({
        ...prev,
        bookingId: value,
        farmer:
          selectedBooking.farmer ||
          selectedBooking.farmerName ||
          prev.farmer,
        service: bookingService,
        crop: selectedBooking.crop || '',
        seedQuantity:
          selectedBooking.quantity !== undefined
            ? String(selectedBooking.quantity)
            : prev.seedQuantity,
        quantityUnit: bookingUnit
      }));

      return;
    }

    setForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleEdit = (job) => {
    if (!canEdit) return;

    const bookingId = getId(job.booking);
    const unitId = getId(job.unit);

    setForm({
      bookingId,
      farmer: job.farmer || '',
      service: job.serviceType || 'Cold Press Oil Extraction',
      crop: job.crop || '',
      unitId,
      seedQuantity: job.seedQuantity ?? '',
      quantityUnit: quantityUnits.includes(job.quantityUnit)
        ? job.quantityUnit
        : 'kg',
      oilExtracted: job.oilExtracted ?? 0,
      startDate: formatDate(job.processingDate),
      status: job.status || 'Pending',
      notes: job.notes || ''
    });

    setEditingId(job._id);
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (editingId ? !canEdit : !canAdd) {
      setError('You do not have permission to perform this action.');
      return;
    }

    if (!form.farmer.trim()) {
      alert('Please enter the farmer name.');
      return;
    }

    if (
      form.seedQuantity === '' ||
      !Number.isFinite(Number(form.seedQuantity)) ||
      Number(form.seedQuantity) < 0
    ) {
      alert('Please enter a valid seed quantity.');
      return;
    }

    if (!quantityUnits.includes(form.quantityUnit)) {
      alert('Please select a valid quantity unit.');
      return;
    }

    if (
      !Number.isFinite(Number(form.oilExtracted)) ||
      Number(form.oilExtracted) < 0
    ) {
      alert('Please enter a valid oil quantity.');
      return;
    }

    const payload = {
      farmer: form.farmer.trim(),
      serviceType: form.service,
      crop: form.crop.trim(),
      seedQuantity: Number(form.seedQuantity),
      quantityUnit: form.quantityUnit,
      oilExtracted: Number(form.oilExtracted),
      processingDate: form.startDate || new Date().toISOString(),
      status: form.status,
      notes: form.notes.trim(),
      booking: isValidId(form.bookingId) ? form.bookingId : null,
      unit: isValidId(form.unitId) ? form.unitId : null
    };

    setSaving(true);
    setError('');

    try {
      if (editingId) {
        await request(`/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await request('', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      const wasEditing = Boolean(editingId);

      await loadJobs();
      resetForm();

      alert(
        wasEditing
          ? 'Processing job updated successfully.'
          : 'Processing job created successfully.'
      );
    } catch (err) {
      setError(err.message);
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    if (!canEdit) return;

    try {
      const data = await request(`/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setProcessingJobs(prev =>
        prev.map(job =>
          job._id === id
            ? { ...job, ...(data.job || {}), status }
            : job
        )
      );
    } catch (err) {
      setError(err.message);
      alert(err.message);
      await loadJobs();
    }
  };

  const updateOilQuantity = async (job, value) => {
    if (!canEdit) return;

    const quantity = Number(value);

    if (!Number.isFinite(quantity) || quantity < 0) {
      alert('Enter a valid oil quantity.');
      return;
    }

    try {
      const data = await request(`/${job._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          oilExtracted: quantity
        })
      });

      setProcessingJobs(prev =>
        prev.map(item =>
          item._id === job._id
            ? {
                ...item,
                ...(data.job || {}),
                oilExtracted: quantity
              }
            : item
        )
      );

      setOilDrafts(prev => {
        const next = { ...prev };
        delete next[job._id];
        return next;
      });
    } catch (err) {
      setError(err.message);
      alert(err.message);
      await loadJobs();
    }
  };

  const deleteJob = async (id) => {
    if (!canDelete) return;

    if (
      !window.confirm(
        'Are you sure you want to delete this processing job?'
      )
    ) {
      return;
    }

    try {
      await request(`/${id}`, {
        method: 'DELETE'
      });

      setProcessingJobs(prev =>
        prev.filter(job => job._id !== id)
      );

      if (editingId === id) {
        resetForm();
      }
    } catch (err) {
      setError(err.message);
      alert(err.message);
    }
  };

  const getUnitName = (job) => {
    if (job.unit && typeof job.unit === 'object') {
      return job.unit.vehicleNumber || job.unit.name || 'Assigned';
    }

    const unit = units.find(
      item => getId(item) === getId(job.unit)
    );

    return unit
      ? unit.vehicleNumber || unit.name || 'Assigned'
      : 'Not Assigned';
  };

  const totalJobs = processingJobs.length;

  const pendingJobs = processingJobs.filter(
    job => job.status === 'Pending'
  ).length;

  const activeJobs = processingJobs.filter(
    job => job.status === 'In Progress'
  ).length;

  const completedJobs = processingJobs.filter(
    job => job.status === 'Completed'
  ).length;

  const seedTotals = processingJobs.reduce(
    (totals, job) => {
      const unit = quantityUnits.includes(job.quantityUnit)
        ? job.quantityUnit
        : 'kg';

      totals[unit] += Number(job.seedQuantity || 0);

      return totals;
    },
    {
      kg: 0,
      quintal: 0,
      batch: 0
    }
  );

  const oilJobs = processingJobs.filter(
    job => job.serviceType === 'Cold Press Oil Extraction'
  );

  const totalOil = oilJobs.reduce(
    (total, job) => total + Number(job.oilExtracted || 0),
    0
  );

  const yieldJobs = oilJobs.filter(
    job => ['kg', 'quintal'].includes(job.quantityUnit || 'kg')
  );

  const yieldSeedKg = yieldJobs.reduce(
    (total, job) => {
      const quantity = Number(job.seedQuantity || 0);

      return total + (
        job.quantityUnit === 'quintal'
          ? quantity * 100
          : quantity
      );
    },
    0
  );

  const yieldOil = yieldJobs.reduce(
    (total, job) => total + Number(job.oilExtracted || 0),
    0
  );

  const averageYield = yieldSeedKg > 0
    ? (yieldOil / yieldSeedKg) * 100
    : 0;

  const filteredJobs = useMemo(() => {
    return processingJobs.filter(job => {
      const bookingLabel = typeof job.booking === 'object'
        ? job.booking?.bookingId || job.booking?._id
        : job.booking;

      const matchesSearch = [
        job.jobId,
        bookingLabel,
        job.farmer,
        job.serviceType,
        job.crop
      ].some(value =>
        String(value || '')
          .toLowerCase()
          .includes(search.toLowerCase())
      );

      const matchesStatus =
        filterStatus === 'All' || job.status === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [
    processingJobs,
    search,
    filterStatus
  ]);

  if (!canView) {
    return (
      <div className="processing-page">
        <div className="processing-error" role="alert">
          You do not have permission to view Processing Management.
        </div>
      </div>
    );
  }

  return (
    <div className="processing-page">
      <div className="processing-header">
        <div>
          <span className="processing-eyebrow">
            HARVESTIQ | OPERATIONS MANAGEMENT
          </span>

          <h1>Processing Management</h1>

          <p>
            Manage processing jobs, mobile units and production activities.
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            className="processing-add-btn"
            onClick={() => {
              if (showForm) {
                resetForm();
              } else {
                setForm(createEmptyForm());
                setEditingId(null);
                setShowForm(true);
              }
            }}
          >
            {showForm ? 'Close Form' : '+ Create Processing Job'}
          </button>
        )}
      </div>

      {error && (
        <div className="processing-error" role="alert">
          {error}

          <button
            type="button"
            onClick={() => setError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="processing-stats">
        <div className="processing-stat-card">
          <span className="processing-stat-icon">Jobs</span>
          <div>
            <p>Total Jobs</p>
            <h2>{totalJobs}</h2>
          </div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">Wait</span>
          <div>
            <p>Pending Jobs</p>
            <h2>{pendingJobs}</h2>
          </div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">Active</span>
          <div>
            <p>In Progress</p>
            <h2>{activeJobs}</h2>
          </div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">Done</span>
          <div>
            <p>Completed Jobs</p>
            <h2>{completedJobs}</h2>
          </div>
        </div>
      </div>

      <div className="processing-production-overview">
        <div>
          <span>Seeds</span>
          <div>
            <p>Seeds Processed by Unit</p>

            <h2>
              {seedTotals.kg.toLocaleString('en-IN')} kg
              {' | '}
              {seedTotals.quintal.toLocaleString('en-IN')} quintal
              {' | '}
              {seedTotals.batch.toLocaleString('en-IN')} batch
            </h2>
          </div>
        </div>

        <div>
          <span>Oil</span>
          <div>
            <p>Oil Extracted (Cold Press)</p>
            <h2>
              {totalOil.toLocaleString('en-IN')} litres
            </h2>
          </div>
        </div>

        <div>
          <span>Yield</span>
          <div>
            <p>Oil-to-Seed Ratio (kg/quintal jobs)</p>
            <h2>{averageYield.toFixed(2)}%</h2>
          </div>
        </div>
      </div>

      {showForm && (editingId ? canEdit : canAdd) && (
        <div className="processing-form-card">
          <div className="processing-form-heading">
            <div>
              <h2>
                {editingId
                  ? 'Edit Processing Job'
                  : 'Create Processing Job'}
              </h2>

              <p>
                Enter the details to register a processing activity.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="processing-form-grid">
              <div className="processing-field">
                <label>Booking</label>

                <select
                  name="bookingId"
                  value={form.bookingId}
                  onChange={handleChange}
                >
                  <option value="">No Booking Linked</option>

                  {bookings
                    .filter(booking => getId(booking))
                    .map(booking => (
                      <option
                        key={getId(booking)}
                        value={getId(booking)}
                      >
                        {booking.bookingId || getId(booking)} -{' '}
                        {booking.farmer || booking.farmerName || 'Farmer'}
                      </option>
                    ))}
                </select>
              </div>

              <div className="processing-field">
                <label>Farmer Name *</label>

                <input
                  type="text"
                  name="farmer"
                  value={form.farmer}
                  onChange={handleChange}
                  placeholder="Enter farmer name"
                  required
                />
              </div>

              <div className="processing-field">
                <label>Processing Service *</label>

                <select
                  name="service"
                  value={form.service}
                  onChange={handleChange}
                >
                  {services.map(service => (
                    <option key={service} value={service}>
                      {service}
                    </option>
                  ))}
                </select>
              </div>

              <div className="processing-field">
                <label>Crop</label>

                <input
                  type="text"
                  name="crop"
                  value={form.crop}
                  onChange={handleChange}
                  placeholder="Enter crop"
                />
              </div>

              <div className="processing-field">
                <label>Assign Mobile Unit</label>

                <select
                  name="unitId"
                  value={form.unitId}
                  onChange={handleChange}
                >
                  <option value="">Not Assigned</option>

                  {compatibleUnits.map(unit => (
                    <option
                      key={getId(unit)}
                      value={getId(unit)}
                    >
                      {unit.vehicleNumber || unit.name || getId(unit)}
                      {' — '}
                      {unit.status}
                    </option>
                  ))}

                  {compatibleUnits.length === 0 && (
                    <option value="" disabled>
                      No compatible units available
                    </option>
                  )}
                </select>

                <small>
                  Only units compatible with the selected service and
                  available for this job are displayed.
                </small>
              </div>

              <div className="processing-field">
                <label>Seed Quantity *</label>

                <input
                  type="number"
                  name="seedQuantity"
                  min="0"
                  step="0.01"
                  value={form.seedQuantity}
                  onChange={handleChange}
                  placeholder="Enter seed quantity"
                  required
                />
              </div>

              <div className="processing-field">
                <label>Quantity Unit *</label>

                <select
                  name="quantityUnit"
                  value={form.quantityUnit}
                  onChange={handleChange}
                  required
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="quintal">Quintals</option>
                  <option value="batch">Batch</option>
                </select>
              </div>

              <div className="processing-field">
                <label>Oil Extracted (litres)</label>

                <input
                  type="number"
                  name="oilExtracted"
                  min="0"
                  step="0.01"
                  value={form.oilExtracted}
                  onChange={handleChange}
                  placeholder="Enter oil quantity"
                />
              </div>

              <div className="processing-field">
                <label>Processing Date</label>

                <input
                  type="date"
                  name="startDate"
                  value={form.startDate}
                  onChange={handleChange}
                />
              </div>

              <div className="processing-field">
                <label>Processing Status</label>

                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
                  {[
                    'Pending',
                    'In Progress',
                    'Completed',
                    'Cancelled'
                  ].map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="processing-field processing-notes-field">
                <label>Additional Notes</label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Enter processing details or remarks"
                  rows="3"
                />
              </div>
            </div>

            <div className="processing-form-actions">
              <button
                type="button"
                className="processing-cancel-btn"
                onClick={resetForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="processing-save-btn"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Processing Job'
                    : 'Save Processing Job'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="processing-table-card">
        <div className="processing-table-header">
          <div>
            <h2>Processing Jobs</h2>

            <p>
              Monitor and manage registered processing activities.
            </p>
          </div>

          <div className="processing-filters">
            <input
              type="text"
              placeholder="Search jobs..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
            >
              <option value="All">All Status</option>

              {[
                'Pending',
                'In Progress',
                'Completed',
                'Cancelled'
              ].map(status => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="processing-table-wrapper">
          <table className="processing-table">
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Farmer</th>
                <th>Booking</th>
                <th>Mobile Unit</th>
                <th>Seed Quantity</th>
                <th>Oil (L)</th>
                <th>Yield</th>
                <th>Status</th>

                {canEdit && <th>Update Status</th>}
                {canManage && <th>Action</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={
                      8 + (canEdit ? 1 : 0) + (canManage ? 1 : 0)
                    }
                    className="processing-empty"
                  >
                    Loading processing jobs...
                  </td>
                </tr>
              ) : filteredJobs.length > 0 ? (
                filteredJobs.map(job => {
                  const seedQty = Number(job.seedQuantity || 0);

                  const oilQty = Number(
                    oilDrafts[job._id] ?? job.oilExtracted ?? 0
                  );

                  const jobUnit = quantityUnits.includes(job.quantityUnit)
                    ? job.quantityUnit
                    : 'kg';

                  const yieldEligible =
                    job.serviceType === 'Cold Press Oil Extraction' &&
                    ['kg', 'quintal'].includes(jobUnit);

                  const seedKg = jobUnit === 'quintal'
                    ? seedQty * 100
                    : seedQty;

                  const yieldValue =
                    yieldEligible && seedKg > 0
                      ? (oilQty / seedKg) * 100
                      : null;

                  const bookingLabel =
                    typeof job.booking === 'object'
                      ? job.booking?.bookingId || 'Linked'
                      : job.booking || 'Not linked';

                  return (
                    <tr key={job._id}>
                      <td className="processing-job-id">
                        {job.jobId || job._id}
                      </td>

                      <td>{job.farmer || '-'}</td>

                      <td>{bookingLabel}</td>

                      <td>{getUnitName(job)}</td>

                      <td>
                        {seedQty.toLocaleString('en-IN')} {jobUnit}
                      </td>

                      <td>
                        {canEdit &&
                        job.serviceType === 'Cold Press Oil Extraction' ? (
                          <input
                            className="processing-oil-input"
                            type="number"
                            min="0"
                            step="0.01"
                            value={
                              oilDrafts[job._id] ??
                              job.oilExtracted ??
                              0
                            }
                            onChange={e =>
                              setOilDrafts(prev => ({
                                ...prev,
                                [job._id]: e.target.value
                              }))
                            }
                            onBlur={e => {
                              if (oilDrafts[job._id] !== undefined) {
                                updateOilQuantity(job, e.target.value);
                              }
                            }}
                            aria-label={`Oil extracted for ${
                              job.jobId || job._id
                            }`}
                          />
                        ) : (
                          Number(
                            job.oilExtracted || 0
                          ).toLocaleString('en-IN')
                        )}
                      </td>

                      <td>
                        {yieldValue === null
                          ? '-'
                          : `${yieldValue.toFixed(2)}%`}
                      </td>

                      <td>
                        <span
                          className={`processing-status status-${String(
                            job.status || 'Pending'
                          ).toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          {job.status || 'Pending'}
                        </span>
                      </td>

                      {canEdit && (
                        <td>
                          <select
                            className="processing-status-select"
                            value={job.status || 'Pending'}
                            onChange={e =>
                              updateStatus(job._id, e.target.value)
                            }
                          >
                            {[
                              'Pending',
                              'In Progress',
                              'Completed',
                              'Cancelled'
                            ].map(status => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}

                      {canManage && (
                        <td>
                          <div className="processing-action-buttons">
                            {canEdit && (
                              <button
                                type="button"
                                className="processing-edit-btn"
                                onClick={() => handleEdit(job)}
                              >
                                Edit
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                className="processing-delete-btn"
                                onClick={() => deleteJob(job._id)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={
                      8 + (canEdit ? 1 : 0) + (canManage ? 1 : 0)
                    }
                    className="processing-empty"
                  >
                    <span>Jobs</span>

                    <h3>No processing jobs found</h3>

                    {canAdd && (
                      <p>
                        Create a processing job to start tracking production.
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ProcessingManagement;
