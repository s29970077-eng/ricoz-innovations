
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerProduce.css";

function formatDate(value) {
  if (!value) return "Not specified";

  const parts = String(value).split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN");
}

function getQuantity(booking) {
  if (
    booking.quantity === null ||
    booking.quantity === undefined ||
    booking.quantity === ""
  ) {
    return "Not specified";
  }

  return `${booking.quantity} ${booking.quantityUnit || "units"}`;
}

export default function CustomerProduce() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProduce = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error("Unable to load your produce information.");
      }

      setBookings(data.bookings);
    } catch (err) {
      setError(err.message || "Unable to load your produce information.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProduce();
  }, [loadProduce]);

  // Show only bookings where the customer entered a crop.
  const produceBookings = useMemo(
    () => bookings.filter(booking => String(booking.crop || "").trim()),
    [bookings]
  );

  const cropTypes = new Set(
    produceBookings.map(booking =>
      String(booking.crop).trim().toLowerCase()
    )
  ).size;

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return produceBookings.filter(booking => {
      const matchesStatus =
        statusFilter === "All" || booking.status === statusFilter;

      const matchesSearch = [
        booking.crop,
        booking.bookingId,
        booking.service,
        booking.village
      ].some(value =>
        String(value ?? "").toLowerCase().includes(query)
      );

      return matchesStatus && matchesSearch;
    });
  }, [produceBookings, search, statusFilter]);

  const statusOptions = [
    "All",
    "Pending",
    "Confirmed",
    "In Progress",
    "Completed",
    "Cancelled"
  ];

  return (
    <section className="cp-produce-page">
      <div className="cp-produce-heading">
        <div>
          <span className="cp-produce-eyebrow">
            PRODUCE OVERVIEW
          </span>
          <h2>My Produce</h2>
          <p>
            View crop and quantity details recorded in your processing bookings.
          </p>
        </div>

        <button
          type="button"
          className="cp-btn"
          onClick={loadProduce}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="cp-produce-stats">
        <article className="cp-produce-stat">
          <span>Produce entries</span>
          <strong>{produceBookings.length}</strong>
          <small>Bookings with a crop recorded</small>
        </article>

        <article className="cp-produce-stat">
          <span>Crop types</span>
          <strong>{cropTypes}</strong>
          <small>Distinct crop names</small>
        </article>

        <article className="cp-produce-stat">
          <span>Bookings reviewed</span>
          <strong>{bookings.length}</strong>
          <small>Your returned booking records</small>
        </article>
      </div>

      <div className="cp-card cp-produce-controls">
        <label htmlFor="cp-produce-search">
          Search your produce
        </label>

        <input
          id="cp-produce-search"
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search crop, booking ID, service or location"
        />

        <div className="cp-produce-filters">
          {statusOptions.map(status => (
            <button
              type="button"
              key={status}
              className={
                statusFilter === status
                  ? "cp-produce-filter active"
                  : "cp-produce-filter"
              }
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="cp-card cp-produce-message" role="alert">
          <p>{error}</p>
          <button type="button" className="cp-btn" onClick={loadProduce}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="cp-card cp-produce-message" role="status">
          Loading your produce records...
        </div>
      ) : produceBookings.length === 0 ? (
        <div className="cp-card cp-produce-empty">
          <div className="cp-produce-empty-icon">🌾</div>
          <h3>No produce details recorded yet</h3>
          <p>
            Crop details entered in your processing bookings will appear here.
            Include a crop or seed type when creating a booking.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div className="cp-card cp-produce-empty">
          <h3>No matching produce records</h3>
          <p>Try another search term or booking status.</p>
          <button
            type="button"
            className="cp-btn cp-btn-ghost"
            onClick={() => {
              setSearch("");
              setStatusFilter("All");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="cp-produce-list">
          {visible.map((booking, index) => (
            <article
              className="cp-card cp-produce-item"
              key={booking._id || booking.bookingId || index}
            >
              <div className="cp-produce-item-heading">
                <div>
                  <span className="cp-produce-booking-id">
                    {booking.bookingId || "Booking record"}
                  </span>
                  <h3>{booking.crop}</h3>
                </div>

                <StatusBadge status={booking.status} />
              </div>

              <dl className="cp-produce-details">
                <div>
                  <dt>Quantity</dt>
                  <dd>{getQuantity(booking)}</dd>
                </div>

                <div>
                  <dt>Processing service</dt>
                  <dd>{booking.service || "Not specified"}</dd>
                </div>

                <div>
                  <dt>Farm location</dt>
                  <dd>{booking.village || "Not specified"}</dd>
                </div>

                <div>
                  <dt>Preferred processing date</dt>
                  <dd>{formatDate(booking.date)}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}

      <p className="cp-produce-footnote">
        These entries are read-only summaries of your existing bookings.
        Independent produce registration and editing are not included in this step.
      </p>
    </section>
  );
}
