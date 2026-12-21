import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerDashboard.css";
import farmBanner from "./harvestiq-farm-banner-v2.jpg";

// Reusable dashboard icons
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
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    grain: (
      <>
        <path d="M12 22V5M12 10C5 10 5 5 5 5c6 0 7 5 7 5Zm0 6c-7 0-7-5-7-5 6 0 7 5 7 5Zm0-3c7 0 7-5 7-5-6 0-7 5-7 5Z" />
        <path d="M12 5c-3-3 0-4 0-4s3 1 0 4Z" />
      </>
    ),
    grade: (
      <>
        <rect x="3" y="4" width="18" height="5" rx="1" />
        <rect x="3" y="15" width="18" height="5" rx="1" />
        <path d="M7 9v6m5-6v6m5-6v6" />
      </>
    ),
    dry: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
      </>
    ),
    oil: (
      <path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z" />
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

// Original agricultural landscape illustration
function FarmIllustration() {
  return (
    <svg
      className="hq-farm-art"
      viewBox="0 0 440 240"
      aria-hidden="true"
    >
      <circle cx="315" cy="52" r="30" fill="#f5ca70" />

      <path
        d="M0 146 Q85 63 177 127 T440 106 V240 H0Z"
        fill="#548b5d"
      />

      <path
        d="M0 173 Q100 100 220 153 T440 135 V240 H0Z"
        fill="#78a86a"
      />

      <path
        d="M0 203 Q115 135 248 183 T440 167 V240 H0Z"
        fill="#a3bd76"
      />

      <path
        d="M0 240 Q120 163 260 205 T440 188 V240Z"
        fill="#c1cf89"
      />

      <g
        fill="none"
        stroke="#648b51"
        strokeWidth="5"
        opacity=".8"
      >
        <path d="M48 240 Q135 183 230 190" />
        <path d="M130 240 Q210 195 290 199" />
        <path d="M220 240 Q270 209 350 205" />
        <path d="M320 240 Q365 219 430 216" />
      </g>

      <g fill="#d6e7b4">
        <path d="M78 131V83" stroke="#d6e7b4" strokeWidth="3" />
        <path d="M78 108Q48 104 49 83Q76 84 78 108Z" />
        <path d="M78 97Q86 70 105 72Q103 95 78 97Z" />
      </g>

      <g fill="#e9d18a">
        <path d="M360 166v-31" stroke="#e9d18a" strokeWidth="3" />
        <path d="M360 149Q340 144 342 131Q358 132 360 149Z" />
        <path d="M360 143Q366 125 380 126Q379 141 360 143Z" />
      </g>
    </svg>
  );
}

// Illustrations for the service discovery cards
function ServiceArt({ type }) {
  return (
    <svg
      className={`hq-service-art hq-art-${type}`}
      viewBox="0 0 180 90"
      aria-hidden="true"
    >
      <circle cx="145" cy="20" r="12" fill="#f2c76a" />

      <path
        d="M0 70Q45 35 90 65T180 52V90H0Z"
        fill="currentColor"
        opacity=".22"
      />

      <path
        d="M0 82Q65 50 120 72T180 65V90H0Z"
        fill="currentColor"
        opacity=".4"
      />

      {type === "clean" && (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M88 77V22M88 38Q64 38 63 23Q85 23 88 38ZM88 52Q111 52 113 36Q92 36 88 52ZM88 65Q65 65 63 50Q83 50 88 65Z" />
        </g>
      )}

      {type === "grade" && (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <rect x="52" y="24" width="76" height="14" rx="4" />
          <rect x="52" y="55" width="76" height="14" rx="4" />
          <path d="M63 38v17m15-17v17m15-17v17m15-17v17m15-17v17" />
        </g>
      )}

      {type === "dry" && (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="90" cy="46" r="15" />
          <path d="M90 19v8m0 38v8M63 46h8m38 0h8M71 27l6 6m26 26 6 6M71 65l6-6m26-26 6-6" />
        </g>
      )}

      {type === "oil" && (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M90 16C80 31 70 42 70 53a20 20 0 0 0 40 0c0-11-10-22-20-37Z" />
          <path d="M78 52q0 10 9 12" />
        </g>
      )}
    </svg>
  );
}

const SERVICES = [
  {
    type: "clean",
    name: "Cleaning",
    description: "Remove impurities from produce."
  },
  {
    type: "grade",
    name: "Grading",
    description: "Sort produce by quality and size."
  },
  {
    type: "dry",
    name: "Dehydration",
    description: "Reduce moisture for preservation."
  },
  {
    type: "oil",
    name: "Oil extraction",
    description: "Explore seed oil processing."
  }
];

const STATUS = [
  { label: "Pending", color: "#d9a33d" },
  { label: "In Progress", color: "#5489bd" },
  { label: "Completed", color: "#36875a" }
];

function getMonthlyActivity(bookings) {
  const now = new Date();

  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - 5 + i,
      1
    );

    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      label: date.toLocaleDateString("en", {
        month: "short"
      }),
      count: 0
    };
  });

  bookings.forEach((booking) => {
    // Use the booking creation date, not the service date.
    if (!booking.createdAt) return;

    const date = new Date(booking.createdAt);

    if (Number.isNaN(date.getTime())) return;

    const month = months.find(
      (item) =>
        item.year === date.getFullYear() &&
        item.month === date.getMonth()
    );

    if (month) month.count += 1;
  });

  return months;
}

function ActivityChart({ bookings, loading, error }) {
  const months = getMonthlyActivity(bookings);
  const max = Math.max(1, ...months.map((m) => m.count));
  const hasData = months.some((m) => m.count > 0);

  return (
    <section className="hq-panel hq-chart-panel">
      <div className="hq-heading">
        <div>
          <h2>Booking activity</h2>
          <p>Requests created in the last 6 months</p>
        </div>
        <span className="hq-chart-tag">6 months</span>
      </div>

      {loading || error ? (
        <div className="hq-chart-message">
          {loading ? "Loading activity..." : "Activity unavailable"}
        </div>
      ) : (
        <>
          <svg
            className="hq-activity-chart"
            viewBox="0 0 360 190"
            role="img"
            aria-label="Monthly booking activity over the last six months"
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={i}
                x1="25"
                x2="350"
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

            {months.map((month, i) => {
              const height = (month.count / max) * 128;
              const x = 35 + i * 53;

              return (
                <g key={`${month.year}-${month.month}`}>
                  <rect
                    x={x}
                    y={148 - height}
                    width="30"
                    height={height}
                    rx="5"
                    fill="#39865b"
                  />

                  {month.count > 0 && (
                    <text
                      x={x + 15}
                      y={141 - height}
                      textAnchor="middle"
                      fontSize="11"
                      fill="currentColor"
                    >
                      {month.count}
                    </text>
                  )}

                  <text
                    x={x + 15}
                    y="171"
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                  >
                    {month.label}
                  </text>
                </g>
              );
            })}
          </svg>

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

function StatusChart({ bookings, loading, error }) {
  const items = STATUS.map((s) => ({
    ...s,
    count: bookings.filter(
      (b) => b.status === s.label
    ).length
  }));

  const other = bookings.length -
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
                ? item.count / bookings.length * 100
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
      <section className="hq-hero">
        <FarmIllustration />

        <div className="hq-hero-content">
          <div className="hq-kicker">
            <Icon name="leaf" size={16} />
            HARVESTIQ · CUSTOMER DASHBOARD
          </div>

          <h1>
  Welcome back{customerName ? `, ${customerName}` : ""}!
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

      <section className="hq-panel">
        <div className="hq-heading">
          <div>
            <h2>Explore services</h2>
            <p>Agricultural processing categories</p>
          </div>

          <button
            type="button"
            className="hq-secondary"
            onClick={() => onNavigate("new")}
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
  src={
    {
      clean: new URL("./cleaning.jpg", import.meta.url).href,
      grade: new URL("./grading.jpg", import.meta.url).href,
      dry: new URL("./dehydration.jpg", import.meta.url).href,
      oil: new URL("./oil-extraction.jpg", import.meta.url).href
    }[service.type]
  }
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

/* Responsive welcome banner */
.hq-dash .hq-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 24px;
  min-height: 0;
  padding: 24px;
  background: linear-gradient(120deg, #123d2b, #205d3b);
}

.hq-dash .hq-hero-content {
  max-width: 100%;
  min-width: 0;
  position: relative;
  z-index: 1;
}

.hq-dash .hq-hero .hq-farm-art {
  display: none;
}

.hq-dash .hq-hero-photo {
  display: block;
  width: 100%;
  height: auto;
  object-fit: contain;
  border-radius: 14px;
}

@media (max-width: 760px) {
  .hq-dash .hq-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    padding: 18px;
  }

  .hq-dash .hq-hero-photo {
    width: 100%;
    height: auto;
  }

  .hq-dash .hq-hero h1 {
    font-size: 28px;
    overflow-wrap: anywhere;
  }
}
