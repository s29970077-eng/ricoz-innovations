
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import './ProcessingManagement.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getToken = () =>
  localStorage.getItem('harvestiq_admin_token') ||
  localStorage.getItem('harvestiq_staff_token');

const getId = (item) =>
  item?._id || (item?.id && /^[a-f\d]{24}$/i.test(String(item.id)) ? item.id : '');

const isValidId = (value) => /^[a-f\d]{24}$/i.test(String(value || ''));

const formatDate = (value) => {
  if (!value) return '';
  return new Date(value).toISOString().split('T')[0];
};

function ProcessingManagement() {
  const {
    processingJobs = [],
    setProcessingJobs,
    bookings = [],
    units = []
  } = useApp();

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
    unitId: '',
    seedQuantity: '',
    oilExtracted: '',
    startDate: new Date().toISOString().split('T')[0],
    status: 'Pending',
    notes: ''
  });

  const [form, setForm] = useState(createEmptyForm);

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
      throw new Error(data.message || data.error || 'Processing request failed.');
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

      setForm(prev => ({
        ...prev,
        bookingId: value,
        farmer: selectedBooking
          ? selectedBooking.farmer || selectedBooking.farmerName || prev.farmer
          : prev.farmer
      }));

      return;
    }

    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleEdit = (job) => {
    const bookingId = typeof job.booking === 'object'
      ? getId(job.booking)
      : '';

    const unitId = typeof job.unit === 'object'
      ? getId(job.unit)
      : '';

    setForm({
      bookingId,
      farmer: job.farmer || '',
      service: job.serviceType || 'Cold Press Oil Extraction',
      unitId,
      seedQuantity: job.seedQuantity ?? '',
      oilExtracted: job.oilExtracted ?? '',
      startDate: formatDate(job.processingDate),
      status: job.status || 'Pending',
      notes: job.notes || ''
    });

    setEditingId(job._id);
    setShowForm(true);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.farmer.trim()) {
      alert('Please enter the farmer name.');
      return;
    }

    if (form.seedQuantity === '' || Number(form.seedQuantity) < 0) {
      alert('Please enter a valid seed quantity.');
      return;
    }

    const payload = {
      farmer: form.farmer.trim(),
      serviceType: form.service,
      seedQuantity: Number(form.seedQuantity),
      oilExtracted: Number(form.oilExtracted) || 0,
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

      await loadJobs();
      resetForm();
      alert(editingId ? 'Processing job updated successfully.' : 'Processing job created successfully.');
    } catch (err) {
      setError(err.message);
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await request(`/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setProcessingJobs(prev =>
        prev.map(job =>
          job._id === id
            ? {
                ...job,
                status,
                completionDate: status === 'Completed'
                  ? new Date().toISOString()
                  : null
              }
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
    const quantity = Number(value);

    if (!Number.isFinite(quantity) || quantity < 0) {
      alert('Enter a valid oil quantity.');
      return;
    }

    try {
      await request(`/${job._id}`, {
        method: 'PUT',
        body: JSON.stringify({ oilExtracted: quantity })
      });

      setProcessingJobs(prev =>
        prev.map(item =>
          item._id === job._id
            ? { ...item, oilExtracted: quantity }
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
    if (!window.confirm('Are you sure you want to delete this processing job?')) {
      return;
    }

    try {
      await request(`/${id}`, { method: 'DELETE' });

      setProcessingJobs(prev => prev.filter(job => job._id !== id));

      if (editingId === id) resetForm();
    } catch (err) {
      setError(err.message);
      alert(err.message);
    }
  };

  const getUnitName = (job) => {
    if (job.unit && typeof job.unit === 'object') {
      return job.unit.vehicleNumber || job.unit.name || 'Assigned';
    }

    const unit = units.find(item => getId(item) === job.unit);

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

  const totalSeeds = processingJobs.reduce(
    (total, job) => total + Number(job.seedQuantity || 0),
    0
  );

  const totalOil = processingJobs.reduce(
    (total, job) => total + Number(job.oilExtracted || 0),
    0
  );

  const averageYield = totalSeeds > 0
    ? (totalOil / totalSeeds) * 100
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
        String(value || '').toLowerCase().includes(search.toLowerCase())
      );

      const matchesStatus =
        filterStatus === 'All' || job.status === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [processingJobs, search, filterStatus]);

  return (
    <div className="processing-page">
      <div className="processing-header">
        <div>
          <span className="processing-eyebrow">
            HARVESTIQ | OPERATIONS MANAGEMENT
          </span>
          <h1>Processing Management</h1>
          <p>Manage processing jobs, mobile units and production activities.</p>
        </div>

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
      </div>

      {error && (
        <div className="processing-error" role="alert">
          {error}
          <button type="button" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      <div className="processing-stats">
        <div className="processing-stat-card">
          <span className="processing-stat-icon">Jobs</span>
          <div><p>Total Jobs</p><h2>{totalJobs}</h2></div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">Wait</span>
          <div><p>Pending Jobs</p><h2>{pendingJobs}</h2></div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">Active</span>
          <div><p>In Progress</p><h2>{activeJobs}</h2></div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">Done</span>
          <div><p>Completed Jobs</p><h2>{completedJobs}</h2></div>
        </div>
      </div>

      <div className="processing-production-overview">
        <div>
          <span>Seeds</span>
          <div>
            <p>Total Seeds Processed</p>
            <h2>{totalSeeds.toLocaleString('en-IN')} kg</h2>
          </div>
        </div>

        <div>
          <span>Oil</span>
          <div>
            <p>Total Oil Extracted</p>
            <h2>{totalOil.toLocaleString('en-IN')} litres</h2>
          </div>
        </div>

        <div>
          <span>Yield</span>
          <div>
            <p>Overall Oil Yield</p>
            <h2>{averageYield.toFixed(2)}%</h2>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="processing-form-card">
          <div className="processing-form-heading">
            <div>
              <h2>{editingId ? 'Edit Processing Job' : 'Create Processing Job'}</h2>
              <p>Enter the details to register a processing activity.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="processing-form-grid">
              <div className="processing-field">
                <label>Booking</label>
                <select name="bookingId" value={form.bookingId} onChange={handleChange}>
                  <option value="">No Booking Linked</option>
                  {bookings.filter(booking => getId(booking)).map(booking => (
                    <option key={getId(booking)} value={getId(booking)}>
                      {booking.bookingId || getId(booking)} - {booking.farmer || booking.farmerName || 'Farmer'}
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
                <select name="service" value={form.service} onChange={handleChange}>
                  <option value="Cold Press Oil Extraction">Cold Press Oil Extraction</option>
                  <option value="Cleaning">Cleaning</option>
                  <option value="Grading">Grading</option>
                  <option value="Dehydration">Dehydration</option>
                </select>
              </div>

              <div className="processing-field">
                <label>Assign Mobile Unit</label>
                <select name="unitId" value={form.unitId} onChange={handleChange}>
                  <option value="">Not Assigned</option>
                  {units.filter(unit => getId(unit)).map(unit => (
                    <option key={getId(unit)} value={getId(unit)}>
                      {unit.vehicleNumber || unit.name || getId(unit)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="processing-field">
                <label>Seed Quantity (kg) *</label>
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
                <select name="status" value={form.status} onChange={handleChange}>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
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
              <button type="button" className="processing-cancel-btn" onClick={resetForm}>
                Cancel
              </button>

              <button type="submit" className="processing-save-btn" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update Processing Job' : 'Save Processing Job'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="processing-table-card">
        <div className="processing-table-header">
          <div>
            <h2>Processing Jobs</h2>
            <p>Monitor and manage registered processing activities.</p>
          </div>

          <div className="processing-filters">
            <input
              type="text"
              placeholder="Search jobs..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="All">All Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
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
                <th>Seeds (kg)</th>
                <th>Oil (L)</th>
                <th>Yield</th>
                <th>Status</th>
                <th>Update Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr><td colSpan="10" className="processing-empty">Loading processing jobs...</td></tr>
              ) : filteredJobs.length > 0 ? (
                filteredJobs.map(job => {
                  const seedQty = Number(job.seedQuantity || 0);
                  const oilQty = Number(oilDrafts[job._id] ?? job.oilExtracted ?? 0);
                  const yieldValue = seedQty > 0 ? (oilQty / seedQty) * 100 : 0;
                  const bookingLabel = typeof job.booking === 'object'
                    ? job.booking?.bookingId || 'Linked'
                    : job.booking || '—';

                  return (
                    <tr key={job._id}>
                      <td className="processing-job-id">{job.jobId || job._id}</td>
                      <td>{job.farmer || '—'}</td>
                      <td>{bookingLabel}</td>
                      <td>{getUnitName(job)}</td>
                      <td>{seedQty.toLocaleString('en-IN')}</td>
                      <td>
                        <input
                          className="processing-oil-input"
                          type="number"
                          min="0"
                          step="0.01"
                          value={oilDrafts[job._id] ?? job.oilExtracted ?? 0}
                          onChange={e => setOilDrafts(prev => ({
                            ...prev,
                            [job._id]: e.target.value
                          }))}
                          onBlur={e => {
                            if (oilDrafts[job._id] !== undefined) {
                              updateOilQuantity(job, e.target.value);
                            }
                          }}
                          aria-label={`Oil extracted for ${job.jobId || job._id}`}
                        />
                      </td>
                      <td>{yieldValue.toFixed(2)}%</td>
                      <td>
                        <span className={`processing-status status-${String(job.status || 'Pending').toLowerCase().replace(/\s+/g, '-')}`}>
                          {job.status || 'Pending'}
                        </span>
                      </td>
                      <td>
                        <select
                          className="processing-status-select"
                          value={job.status || 'Pending'}
                          onChange={e => updateStatus(job._id, e.target.value)}
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <div className="processing-action-buttons">
                          <button type="button" className="processing-edit-btn" onClick={() => handleEdit(job)}>
                            Edit
                          </button>
                          <button type="button" className="processing-delete-btn" onClick={() => deleteJob(job._id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="10" className="processing-empty">
                    <span>Jobs</span>
                    <h3>No processing jobs found</h3>
                    <p>Create a processing job to start tracking production.</p>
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
