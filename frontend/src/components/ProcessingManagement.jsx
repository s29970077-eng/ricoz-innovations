
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import './ProcessingManagement.css';

function ProcessingManagement() {
  const {
    processingJobs = [],
    setProcessingJobs,
    bookings = [],
    units = []
  } = useApp();

  const createEmptyForm = () => ({
    bookingId: '',
    farmer: '',
    service: 'Cold Press Oil Extraction',
    unitId: '',
    seedQuantity: '',
    oilExtracted: '',
    startDate: new Date().toISOString().split('T')[0],
    expectedDate: '',
    status: 'Pending',
    notes: ''
  });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [form, setForm] = useState(createEmptyForm);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'bookingId') {
      const selectedBooking = bookings.find(
        booking => String(booking.id || booking.bookingId) === value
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

    setForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const resetForm = () => {
    setForm(createEmptyForm());
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (job) => {
    setForm({
      bookingId: job.bookingId || '',
      farmer: job.farmer || '',
      service: job.service || 'Cold Press Oil Extraction',
      unitId: job.unitId || '',
      seedQuantity: job.seedQuantity ?? '',
      oilExtracted: job.oilExtracted ?? '',
      startDate: job.startDate || '',
      expectedDate: job.expectedDate || '',
      status: job.status || 'Pending',
      notes: job.notes || ''
    });

    setEditingId(job.id);
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!form.farmer.trim()) {
      alert('Please enter the farmer name.');
      return;
    }

    const jobData = {
      ...form,
      seedQuantity: Number(form.seedQuantity) || 0,
      oilExtracted: Number(form.oilExtracted) || 0,
      updatedAt: new Date().toISOString()
    };

    if (editingId) {
      setProcessingJobs(prev =>
        prev.map(job =>
          job.id === editingId
            ? { ...job, ...jobData }
            : job
        )
      );

      alert('Processing job updated successfully!');
    } else {
      const newJob = {
        id: `PRC${Date.now()}`,
        ...jobData,
        createdAt: new Date().toISOString()
      };

      setProcessingJobs(prev => [newJob, ...prev]);

      alert('Processing job created successfully!');
    }

    resetForm();
  };

  const updateStatus = (id, status) => {
    setProcessingJobs(prev =>
      prev.map(job =>
        job.id === id
          ? { ...job, status, updatedAt: new Date().toISOString() }
          : job
      )
    );
  };

  const updateOilQuantity = (id, value) => {
    setProcessingJobs(prev =>
      prev.map(job =>
        job.id === id
          ? {
              ...job,
              oilExtracted: Number(value) || 0,
              updatedAt: new Date().toISOString()
            }
          : job
      )
    );
  };

  const deleteJob = (id) => {
    if (window.confirm('Are you sure you want to delete this processing job?')) {
      setProcessingJobs(prev =>
        prev.filter(job => job.id !== id)
      );

      if (editingId === id) {
        resetForm();
      }
    }
  };

  const getUnitName = (unitId) => {
    const unit = units.find(item => item.id === unitId);

    return unit
      ? `${unit.vehicleNumber || unit.name || unit.id}${unit.driver ? ` - ${unit.driver}` : ''}`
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

  const filteredJobs = processingJobs.filter(job => {
    const matchesSearch = [
      job.id,
      job.bookingId,
      job.farmer,
      job.service
    ].some(value =>
      String(value || '').toLowerCase().includes(search.toLowerCase())
    );

    const matchesStatus =
      filterStatus === 'All' || job.status === filterStatus;

    return matchesSearch && matchesStatus;
  });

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

        <button
          type="button"
          className="processing-add-btn"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setEditingId(null);
              setForm(createEmptyForm());
              setShowForm(true);
            }
          }}
        >
          {showForm ? '✕ Close Form' : '+ Create Processing Job'}
        </button>
      </div>

      <div className="processing-stats">

        <div className="processing-stat-card">
          <span className="processing-stat-icon">📋</span>
          <div>
            <p>Total Jobs</p>
            <h2>{totalJobs}</h2>
          </div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">⏳</span>
          <div>
            <p>Pending Jobs</p>
            <h2>{pendingJobs}</h2>
          </div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">⚙️</span>
          <div>
            <p>In Progress</p>
            <h2>{activeJobs}</h2>
          </div>
        </div>

        <div className="processing-stat-card">
          <span className="processing-stat-icon">✅</span>
          <div>
            <p>Completed Jobs</p>
            <h2>{completedJobs}</h2>
          </div>
        </div>

      </div>

      <div className="processing-production-overview">

        <div>
          <span>🌾</span>
          <div>
            <p>Total Seeds Processed</p>
            <h2>{totalSeeds.toLocaleString('en-IN')} kg</h2>
          </div>
        </div>

        <div>
          <span>🛢️</span>
          <div>
            <p>Total Oil Extracted</p>
            <h2>{totalOil.toLocaleString('en-IN')} litres</h2>
          </div>
        </div>

      </div>

      {showForm && (
        <div className="processing-form-card">

          <div className="processing-form-heading">
            <div>
              <h2>
                {editingId ? 'Edit Processing Job' : 'Create Processing Job'}
              </h2>
              <p>
                {editingId
                  ? 'Update the existing processing job details.'
                  : 'Enter the details to register a new processing activity.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="processing-form-grid">

              <div className="processing-field">
                <label>Booking ID</label>
                <select
                  name="bookingId"
                  value={form.bookingId}
                  onChange={handleChange}
                >
                  <option value="">Select Booking</option>

                  {bookings.map(booking => {
                    const bookingId = booking.id || booking.bookingId;

                    return (
                      <option key={bookingId} value={bookingId}>
                        {bookingId} - {
                          booking.farmer ||
                          booking.farmerName ||
                          'Farmer'
                        }
                      </option>
                    );
                  })}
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
                <label>Processing Service</label>
                <select
                  name="service"
                  value={form.service}
                  onChange={handleChange}
                >
                  <option value="Cold Press Oil Extraction">
                    Cold Press Oil Extraction
                  </option>
                  <option value="Cleaning">Cleaning</option>
                  <option value="Grading">Grading</option>
                  <option value="Dehydration">Dehydration</option>
                </select>
              </div>

              <div className="processing-field">
                <label>Assign Mobile Unit</label>
                <select
                  name="unitId"
                  value={form.unitId}
                  onChange={handleChange}
                >
                  <option value="">Select Mobile Unit</option>

                  {units.map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.vehicleNumber || unit.name || unit.id}
                      {unit.driver ? ` - ${unit.driver}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="processing-field">
                <label>Seed Quantity (kg)</label>
                <input
                  type="number"
                  name="seedQuantity"
                  min="0"
                  step="0.01"
                  value={form.seedQuantity}
                  onChange={handleChange}
                  placeholder="Enter seed quantity"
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
                <label>Start Date</label>
                <input
                  type="date"
                  name="startDate"
                  value={form.startDate}
                  onChange={handleChange}
                />
              </div>

              <div className="processing-field">
                <label>Expected Completion Date</label>
                <input
                  type="date"
                  name="expectedDate"
                  value={form.expectedDate}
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
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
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
              >
                {editingId ? 'Update Processing Job' : 'Save Processing Job'}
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
              Monitor and manage all registered processing activities.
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
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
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
                <th>Status</th>
                <th>Update Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>

              {filteredJobs.length > 0 ? (
                filteredJobs.map(job => (
                  <tr key={job.id}>

                    <td className="processing-job-id">
                      {job.id}
                    </td>

                    <td>{job.farmer || '—'}</td>

                    <td>{job.bookingId || '—'}</td>

                    <td>{getUnitName(job.unitId)}</td>

                    <td>
                      {Number(job.seedQuantity || 0).toLocaleString('en-IN')}
                    </td>

                    <td>
                      <input
                        className="processing-oil-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={job.oilExtracted || 0}
                        onChange={e =>
                          updateOilQuantity(job.id, e.target.value)
                        }
                        aria-label={`Oil extracted for ${job.id}`}
                      />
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

                    <td>
                      <select
                        className="processing-status-select"
                        value={job.status || 'Pending'}
                        onChange={e =>
                          updateStatus(job.id, e.target.value)
                        }
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>

                    <td>
                      <div className="processing-action-buttons">

                        <button
                          type="button"
                          className="processing-edit-btn"
                          onClick={() => handleEdit(job)}
                          title="Edit job"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="processing-delete-btn"
                          onClick={() => deleteJob(job.id)}
                          title="Delete job"
                        >
                          Delete
                        </button>

                      </div>
                    </td>

                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="processing-empty">
                    <span>📋</span>
                    <h3>No processing jobs found</h3>
                    <p>
                      Create a processing job to start tracking production.
                    </p>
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
