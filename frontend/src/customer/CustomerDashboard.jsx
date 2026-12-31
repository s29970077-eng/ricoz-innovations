
import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerDashboard.css";
import farmBanner from "./harvestiq-farm-banner-v2.jpg";
import cleaningPhoto from "./cleaning.jpg";
import gradingPhoto from "./grading.jpg";
import dehydrationPhoto from "./dehydration.jpg";
import oilPhoto from "./oil-extraction.jpg";

// Dashboard icons
function Icon({ name, size = 24 }) {
  const paths = {
    total: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4" />
      </>
    ),
    pending: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l4 2" />
      </>
    ),
    progress: (
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    ),
    completed: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    leaf: (
      <>
        <path d="M20 3C8 3 3 8 5 15c2 6 14 5 15-12Z" />
        <path d="M3 21 15 9" />
      </>
    ),
    arrow: (
      <path d="M4 12h15m-6-6 6 6-6 6" />
    )
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.leaf}
    </svg>
  );
}

// Agricultural service categories
const SERVICES = [
  {
    type: "clean",
    name: "Cleaning",
    description: "Remove impurities from produce.",
    image: cleaningPhoto
  },
  {
    type: "grade",
    name: "Grading",
    description: "Sort produce by quality and size.",
    image: gradingPhoto
  },
  {
    type: "dry",
    name: "Dehydration",
    description: "Reduce moisture for preservation.",
    image: dehydrationPhoto
  },
  {
    type: "oil",
    name: "Oil extraction",
    description: "Explore seed oil processing.",
    image: oilPhoto
  }
];

const STATUS = [
  { label: "Pending", color: "#d9a33d" },
  { label: "In Progress", color: "#5489bd" },
  { label: "Completed", color: "#36875a" }
];

// Available booking activity date ranges
const ACTIVITY_RANGES = [
  { value: "7d", label: "1 Week" },
  { value: "15d", label: "15 Days" },
  { value: "1m", label: "1 Month" },
  { value: "3m", label: "3 Months" },
  { value: "6m", label: "6 Months" },
  { value: "1y", label: "1 Year" },
  { value: "3y", label: "3 Years" },
  { value: "5y", label: "5 Years" },
  { value: "all", label: "All Time" }
];

// Date helpers
function startOfDay(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
}

function startOfMonth(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    1
  );
}

function startOfQuarter(date) {
  return new Date(
    date.getFullYear(),
    Math.floor(date.getMonth() / 3) * 3,
    1
  );
}

function startOfYear(date) {
  return new Date(
    date.getFullYear(),
    0,
    1
  );
}

function startOfWeek(date) {
  const result = startOfDay(date);
  result.setDate(result.getDate() - result.getDay());
  return result;
}

// Calculate booking activity for the selected date range
function getActivityBuckets(bookings, range) {
  const now = new Date();
  const today = startOfDay(now);

  const datedBookings = bookings
    .map((booking) => ({
      booking,
      date: booking.createdAt
        ? new Date(booking.createdAt)
        : null
    }))
    .filter(
      ({ date }) =>
        date &&
        !Number.isNaN(date.getTime()) &&
        date <= now
    );

  let unit = "month";
  let startDate;

  // 1 Week
  if (range === "7d") {
    unit = "day";
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 6);
  }

  // 15 Days
  else if (range === "15d") {
    unit = "day";
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 14);
  }

  // 1 Month
  else if (range === "1m") {
    unit = "week";
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 29);
  }

  // 3 Months
  else if (range === "3m") {
    unit = "week";
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 89);
  }

  // 6 Months
  else if (range === "6m") {
    unit = "month";
    startDate = new Date(
      now.getFullYear(),
      now.getMonth() - 5,
      1
    );
  }

  // 1 Year
  else if (range === "1y") {
    unit = "month";
    startDate = new Date(
      now.getFullYear(),
      now.getMonth() - 11,
      1
    );
  }

  // 3 Years
  else if (range === "3y") {
    unit = "quarter";
    startDate = new Date(
      now.getFullYear(),
      now.getMonth() - 35,
      1
    );
  }

  // 5 Years
  else if (range === "5y") {
    unit = "quarter";
    startDate = new Date(
      now.getFullYear(),
      now.getMonth() - 59,
      1
    );
  }

  // All Time
  else {
    const earliestDate = datedBookings.reduce(
      (earliest, item) => {
        if (!earliest || item.date < earliest) {
          return item.date;
        }

        return earliest;
      },
      null
    );

    const spanYears = earliestDate
      ? (
          now.getTime() - earliestDate.getTime()
        ) / (365.25 * 24 * 60 * 60 * 1000)
      : 0;

    // Use yearly buckets for long histories
    // and quarterly buckets for shorter histories.
    unit = spanYears > 3 ? "year" : "quarter";

    startDate = earliestDate
      ? earliestDate
      : unit === "year"
        ? new Date(now.getFullYear() - 1, 0, 1)
        : new Date(now.getFullYear(), now.getMonth() - 9, 1);
  }

  // Align buckets to calendar boundaries
  function alignDate(date) {
    if (unit === "day") {
      return startOfDay(date);
    }

    if (unit === "week") {
      return startOfWeek(date);
    }

    if (unit === "quarter") {
      return startOfQuarter(date);
    }

    if (unit === "year") {
      return startOfYear(date);
    }

    return startOfMonth(date);
  }

  // Move to the next bucket
  function advanceDate(date) {
    const next = new Date(date);

    if (unit === "day") {
      next.setDate(next.getDate() + 1);
    } else if (unit === "week") {
      next.setDate(next.getDate() + 7);
    } else if (unit === "quarter") {
      next.setMonth(next.getMonth() + 3);
    } else if (unit === "year") {
      next.setFullYear(next.getFullYear() + 1);
    } else {
      next.setMonth(next.getMonth() + 1);
    }

    return next;
  }

  const firstBucket = alignDate(startDate);
  const buckets = [];

  for (
    let cursor = firstBucket;
    cursor <= now && buckets.length < 1000;
    cursor = advanceDate(cursor)
  ) {
    const next = advanceDate(cursor);

    let label;

    if (unit === "day") {
      label = cursor.toLocaleDateString("en", {
        day: "numeric",
        month: "short"
      });
    } else if (unit === "week") {
      label = cursor.toLocaleDateString("en", {
        day: "numeric",
        month: "short"
      });
    } else if (unit === "quarter") {
      label = `Q${Math.floor(cursor.getMonth() / 3) + 1} '${String(
        cursor.getFullYear()
      ).slice(-2)}`;
    } else if (unit === "year") {
      label = String(cursor.getFullYear());
    } else {
      label = cursor.toLocaleDateString("en", {
        month: "short"
      });
    }

    buckets.push({
      start: cursor,
      end: next,
      label,
      count: 0
    });
  }

  // Count bookings in their corresponding date buckets
  datedBookings.forEach(({ date }) => {
    if (date < startDate || date > now) return;

    const bucket = buckets.find(
      (item) =>
        date >= item.start &&
        date < item.end
    );

    if (bucket) {
      bucket.count += 1;
    }
  });

  return buckets;
}

// Booking activity chart
function ActivityChart({ bookings, loading, error }) {
  const [range, setRange] = useState("1m");

  const buckets = getActivityBuckets(bookings, range);
  const max = Math.max(
    1,
    ...buckets.map((item) => item.count)
  );

  const hasData = buckets.some(
    (item) => item.count > 0
  );

  // Allow longer date ranges to scroll horizontally
  const chartWidth = Math.max(
    360,
    45 + buckets.length * 48
  );

  const plotWidth = chartWidth - 42;
  const slot = plotWidth / Math.max(buckets.length, 1);

  const barWidth = Math.max(
    5,
    Math.min(30, slot * 0.62)
  );

  const labelStep = Math.max(
    1,
    Math.ceil(buckets.length / 15)
  );

  const selectedRange = ACTIVITY_RANGES.find(
    (item) => item.value === range
  )?.label;

  return (
    <section className="hq-panel hq-chart-panel">
      <div className="hq-heading hq-activity-heading">
        <div>
          <h2>Booking activity</h2>
          <p>Requests created during the selected period</p>
        </div>

        <label className="hq-activity-range-label">
          <span className="hq-sr-only">
            Booking activity date range
          </span>

          <select
            className="hq-activity-range"
            value={range}
            onChange={(event) => setRange(event.target.value)}
            aria-label="Booking activity date range"
          >
            {ACTIVITY_RANGES.map((item) => (
              <option
                key={item.value}
                value={item.value}
              >
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading || error ? (
        <div className="hq-chart-message">
          {loading
            ? "Loading activity..."
            : "Activity unavailable"}
        </div>
      ) : (
        <>
          <div className="hq-activity-chart-scroll">
            <svg
              className="hq-activity-chart"
              viewBox={`0 0 ${chartWidth} 190`}
              style={
                buckets.length > 7
                  ? {
                      width: `${chartWidth}px`,
                      minWidth: `${chartWidth}px`
                    }
                  : undefined
              }
              role="img"
              aria-label={`Booking activity for ${selectedRange || "selected period"}`}
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <line
                  key={i}
                  x1="25"
                  x2={chartWidth - 10}
                  y1={20 + i * 32}
                  y2={20 + i * 32}
                  stroke="#dce6dc"
                  strokeDasharray={i === 4 ? "0" : "4 4"}
                />
              ))}

              <text
                x="18"
                y="24"
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
              >
                {max}
              </text>

              <text
                x="18"
                y="152"
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
              >
                0
              </text>

              {buckets.map((bucket, i) => {
                const height =
                  (bucket.count / max) * 128;

                const x =
                  30 +
                  i * slot +
                  (slot - barWidth) / 2;

                const showLabel =
                  i % labelStep === 0 ||
                  i === buckets.length - 1;

                return (
                  <g key={bucket.start.toISOString()}>
                    <rect
                      x={x}
                      y={148 - height}
                      width={barWidth}
                      height={height}
                      rx="4"
                      fill="#39865b"
                    />

                    {bucket.count > 0 &&
                      (buckets.length <= 15 || barWidth >= 15) && (
                        <text
                          x={x + barWidth / 2}
                          y={141 - height}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                        >
                          {bucket.count}
                        </text>
                      )}

                    {showLabel && (
                      <text
                        x={x + barWidth / 2}
                        y="171"
                        textAnchor="middle"
                        fontSize={buckets.length > 15 ? "8" : "10"}
                        fill="currentColor"
                      >
                        {bucket.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {!hasData && (
            <p className="hq-chart-hint">
              No dated booking activity in this period.
            </p>
          )}
        </>
      )}
    </section>
  );
}

// Booking status donut chart
function StatusChart({ bookings, loading, error }) {
  const items = STATUS.map((s) => ({
    ...s,
    count: bookings.filter(
      (b) => b.status === s.label
    ).length
  }));

  const other =
    bookings.length -
    items.reduce((sum, item) => sum + item.count, 0);

  if (other > 0) {
    items.push({
      label: "Other",
      color: "#9ba6a0",
      count: other
    });
  }

  let offset = 0;

  return (
    <section className="hq-panel hq-chart-panel">
      <div className="hq-heading">
        <div>
          <h2>Booking status</h2>
          <p>Distribution of all requests</p>
        </div>
      </div>

      {loading || error ? (
        <div className="hq-chart-message">
          {loading ? "Loading status..." : "Status unavailable"}
        </div>
      ) : (
        <div className="hq-donut-layout">
          <svg
            viewBox="0 0 120 120"
            className="hq-donut"
            role="img"
            aria-label={`Booking status distribution, ${bookings.length} total bookings`}
          >
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke="#e3ebe2"
              strokeWidth="14"
            />

            {items.map((item) => {
              const percent = bookings.length
                ? (item.count / bookings.length) * 100
                : 0;

              const start = offset;
              offset += percent;

              return percent > 0 ? (
                <circle
                  key={item.label}
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke={item.color}
                  strokeWidth="14"
                  pathLength="100"
                  strokeDasharray={`${percent} ${100 - percent}`}
                  strokeDashoffset={-start}
                  transform="rotate(-90 60 60)"
                />
              ) : null;
            })}

            <text
              x="60"
              y="59"
              textAnchor="middle"
              fontSize="24"
              fontWeight="700"
              fill="currentColor"
            >
              {bookings.length}
            </text>

            <text
              x="60"
              y="74"
              textAnchor="middle"
              fontSize="9"
              fill="currentColor"
            >
              Bookings
            </text>
          </svg>

          <div className="hq-legend">
            {items.map((item) => (
              <div className="hq-legend-item" key={item.label}>
                <span
                  className="hq-dot"
                  style={{ background: item.color }}
                />
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// Main customer dashboard
export default function CustomerDashboard({
  onNavigate,
  onOpenBooking,
  customerName = ""
}) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error("Unable to load your bookings.");
      }

      setBookings(data.bookings);
    } catch (err) {
      setError(err.message || "Unable to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const countOf = (status) =>
    bookings.filter((b) => b.status === status).length;

  const stats = [
    {
      label: "Total bookings",
      value: bookings.length,
      icon: "total",
      color: "green"
    },
    {
      label: "Pending",
      value: countOf("Pending"),
      icon: "pending",
      color: "amber"
    },
    {
      label: "In progress",
      value: countOf("In Progress"),
      icon: "progress",
      color: "blue"
    },
    {
      label: "Completed",
      value: countOf("Completed"),
      icon: "completed",
      color: "mint"
    }
  ];

  return (
    <main className="hq-dash">

      {/* Welcome banner */}
      <section className="hq-hero">
        <div className="hq-hero-content">
          <div className="hq-kicker">
            <Icon name="leaf" size={16} />
            HARVESTIQ · CUSTOMER DASHBOARD
          </div>

          <h1>
            Welcome back
            {customerName ? `, ${customerName}` : ""}!
          </h1>

          <p>
            Manage your agricultural processing requests
            and track your bookings in one place.
          </p>

          <button
            type="button"
            className="hq-action"
            onClick={() => onNavigate("new")}
          >
            Book a service <Icon name="arrow" size={18} />
          </button>
        </div>

        <img
          className="hq-hero-photo"
          src={farmBanner}
          alt="Agricultural farm landscape"
          loading="eager"
        />
      </section>

      {/* Booking statistics */}
      <section
        className="hq-stats"
        aria-label="Booking statistics"
        aria-busy={loading}
      >
        {stats.map((stat) => (
          <div className="hq-stat" key={stat.label}>
            <div className={`hq-stat-icon hq-${stat.color}`}>
              <Icon name={stat.icon} />
            </div>

            <div>
              <div className="hq-stat-value">
                {loading || error ? "—" : stat.value}
              </div>
              <div className="hq-stat-label">
                {stat.label}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Error message */}
      {error && (
        <div className="hq-alert" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="hq-secondary"
            onClick={loadBookings}
          >
            Try again
          </button>
        </div>
      )}

      {/* Quick actions */}
      <section
        className="hq-panel"
        aria-labelledby="hq-quick-actions-title"
      >
        <div className="hq-heading">
          <div>
            <h2 id="hq-quick-actions-title">
              Quick actions
            </h2>

            <p>
              Access your frequently used customer features.
            </p>
          </div>
        </div>

        <div className="hq-quick-actions">
          {[
            {
              key: "new",
              icon: "＋",
              title: "New Booking",
              description: "Request a processing service"
            },
            {
              key: "services",
              icon: "⚙",
              title: "Our Services",
              description: "Explore processing options"
            },
            {
              key: "history",
              icon: "☰",
              title: "My Bookings",
              description: "View your booking history"
            },
            {
              key: "tracking",
              icon: "◎",
              title: "Track Booking",
              description: "Access booking status"
            },
            {
              key: "produce",
              icon: "♧",
              title: "My Produce",
              description: "Manage produce information"
            },
            {
              key: "support",
              icon: "?",
              title: "Help & Support",
              description: "Get assistance"
            }
          ].map((action) => (
            <button
              key={action.key}
              type="button"
              className="hq-quick-action"
              onClick={() => onNavigate(action.key)}
            >
              <span
                className="hq-quick-action-icon"
                aria-hidden="true"
              >
                {action.icon}
              </span>

              <span className="hq-quick-action-text">
                <strong>{action.title}</strong>
                <span>{action.description}</span>
              </span>

              <Icon name="arrow" size={18} />
            </button>
          ))}
        </div>
      </section>

      {/* Booking charts */}
      <div className="hq-charts">
        <ActivityChart
          bookings={bookings}
          loading={loading}
          error={error}
        />

        <StatusChart
          bookings={bookings}
          loading={loading}
          error={error}
        />
      </div>

      {/* Agricultural services */}
      <section className="hq-panel">
        <div className="hq-heading">
          <div>
            <h2>Explore services</h2>
            <p>Agricultural processing categories</p>
          </div>

          <button
            type="button"
            className="hq-secondary"
            onClick={() => onNavigate("services")}
          >
            View services
          </button>
        </div>

        <div className="hq-services">
          {SERVICES.map((service) => (
            <button
              type="button"
              className="hq-service-card"
              key={service.type}
              onClick={() => onNavigate("new")}
            >
              <img
                className="hq-service-photo"
                src={service.image}
                alt={`${service.name} agricultural processing`}
                loading="lazy"
              />

              <div className="hq-service-info">
                <strong>{service.name}</strong>
                <span>{service.description}</span>
              </div>
            </button>
          ))}
        </div>

        <p className="hq-chart-hint">
          Check New Booking for currently available services.
        </p>
      </section>

      {/* Recent bookings */}
      <section className="hq-panel">
        <div className="hq-heading">
          <div>
            <h2>Recent bookings</h2>
            <p>Your latest processing requests</p>
          </div>

          <div className="hq-controls">
            <button
              type="button"
              className="hq-secondary"
              onClick={loadBookings}
              disabled={loading}
            >
              {loading ? "Loading..." : "Refresh"}
            </button>

            <button
              type="button"
              className="hq-secondary"
              onClick={() => onNavigate("history")}
            >
              View all
            </button>
          </div>
        </div>

        {loading ? (
          <p className="hq-empty" role="status">
            Loading your bookings...
          </p>
        ) : error ? (
          <p className="hq-empty">
            Booking information is temporarily unavailable.
          </p>
        ) : bookings.length === 0 ? (
          <div className="hq-empty-state">
            <div className="hq-stat-icon hq-green">
              <Icon name="total" size={28} />
            </div>

            <div>
              <strong>No bookings yet</strong>
              <p>Create your first processing request to get started.</p>
            </div>

            <button
              type="button"
              className="hq-secondary"
              onClick={() => onNavigate("new")}
            >
              Create booking
            </button>
          </div>
        ) : (
          <div className="hq-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Service</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {bookings.slice(0, 5).map((booking) => (
                  <tr key={booking._id || booking.bookingId}>
                    <td>
                      <button
                        type="button"
                        className="hq-link"
                        onClick={() =>
                          onOpenBooking?.(booking.bookingId)
                        }
                      >
                        {booking.bookingId}
                      </button>
                    </td>
                    <td>{booking.service}</td>
                    <td>{booking.date}</td>
                    <td>
                      <StatusBadge status={booking.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
