
import { useCallback, useEffect, useMemo, useState } from "react";
import { getServices } from "./customerApi";

import cleaningPhoto from "./cleaning.jpg";
import gradingPhoto from "./grading.jpg";
import dehydrationPhoto from "./dehydration.jpg";
import oilPhoto from "./oil-extraction.jpg";

import "./customerServices.css";

const CATEGORIES = [
  "All",
  "Preparation",
  "Preservation",
  "Processing"
];

function getCategory(service) {
  const text = `${service.name || ""} ${service.description || ""}`
    .toLowerCase();

  if (
    text.includes("dehydrat") ||
    text.includes("drying") ||
    text.includes("preserv")
  ) {
    return "Preservation";
  }

  if (
    text.includes("oil") ||
    text.includes("extract") ||
    text.includes("process")
  ) {
    return "Processing";
  }

  return "Preparation";
}

function getImage(service) {
  const name = `${service.name || ""} ${service.description || ""}`
    .toLowerCase();

  if (name.includes("clean")) return cleaningPhoto;
  if (name.includes("grad") || name.includes("sort")) {
    return gradingPhoto;
  }
  if (
    name.includes("dehydrat") ||
    name.includes("dry") ||
    name.includes("preserv")
  ) {
    return dehydrationPhoto;
  }
  if (name.includes("oil") || name.includes("extract")) {
    return oilPhoto;
  }

  return cleaningPhoto;
}

function formatRate(rate, unit) {
  const amount = Number(rate);

  if (!Number.isFinite(amount)) return "Rate available on request";

  return `${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })} / ${unit || "kg"}`;
}

export default function CustomerServices({ onNavigate }) {
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getServices();

      if (
        !response?.success ||
        !Array.isArray(response.services)
      ) {
        throw new Error("Unable to load available services.");
      }

      setServices(
        response.services.filter(
          (service) =>
            service &&
            service.status !== "Inactive" &&
            service.name
        )
      );
    } catch (err) {
      setServices([]);
      setError(
        err.message || "Unable to load services. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const normalizedServices = useMemo(
    () =>
      services.map((service, index) => ({
        ...service,
        id: service.id || service._id || `service-${index}`,
        category: getCategory(service),
        image: getImage(service)
      })),
    [services]
  );

  const selected = normalizedServices.find(
    (service) => service.id === selectedId
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return normalizedServices.filter((service) => {
      const matchesCategory =
        category === "All" || service.category === category;

      const searchable = [
        service.name,
        service.description,
        service.category,
        service.unit
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesCategory && searchable.includes(query);
    });
  }, [normalizedServices, search, category]);

  function clearFilters() {
    setSearch("");
    setCategory("All");
    setSelectedId(null);
  }

  return (
    <section className="hqs-root">
      <header className="hqs-intro">
        <h1>Explore agricultural services</h1>
        <p>
          Browse currently available HarvestIQ services and their
          processing rates before creating a booking.
        </p>
      </header>

      <div className="hqs-toolbar">
        <label className="hqs-search">
          <span>Search services</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by service or description"
          />
        </label>

        <div
          className="hqs-filters"
          aria-label="Service categories"
        >
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? "hqs-active" : ""}
              aria-pressed={category === item}
              onClick={() => {
                setCategory(item);
                setSelectedId(null);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="hqs-empty" role="status">
          Loading available services...
        </div>
      ) : error ? (
        <div className="hqs-empty" role="alert">
          <h2>Services could not be loaded</h2>
          <p>{error}</p>
          <button
            type="button"
            className="hqs-primary"
            onClick={loadServices}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <p className="hqs-count" role="status">
            {filtered.length} of {normalizedServices.length} active
            services shown
          </p>

          {filtered.length === 0 ? (
            <div className="hqs-empty">
              <h2>
                {normalizedServices.length === 0
                  ? "No active services available"
                  : "No matching services"}
              </h2>

              <p>
                {normalizedServices.length === 0
                  ? "Please check again later for available services."
                  : "Try another search term or category."}
              </p>

              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="hqs-grid">
              {filtered.map((service) => (
                <article
                  className="hqs-card"
                  key={service.id}
                >
                  <img
                    src={service.image}
                    alt={`${service.name} agricultural service`}
                    loading="lazy"
                  />

                  <div className="hqs-card-body">
                    <span className="hqs-category">
                      {service.category}
                    </span>

                    <h2>{service.name}</h2>

                    <p>
                      {service.description ||
                        "Contact HarvestIQ for more information about this service."}
                    </p>

                    <p className="hqs-service-rate">
                      <strong>Rate:</strong>{" "}
                      {formatRate(service.rate, service.unit)}
                    </p>

                    <button
                      type="button"
                      className="hqs-primary"
                      onClick={() =>
                        setSelectedId(
                          selectedId === service.id
                            ? null
                            : service.id
                        )
                      }
                      aria-expanded={selectedId === service.id}
                    >
                      {selectedId === service.id
                        ? "Hide details"
                        : "View details"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {selected && (
            <section
              className="hqs-details"
              aria-label={`${selected.name} details`}
            >
              <h2>{selected.name} — service details</h2>

              <p>
                {selected.description ||
                  "Contact HarvestIQ for further service information."}
              </p>

              <p>
                <strong>Service rate:</strong>{" "}
                {formatRate(selected.rate, selected.unit)}
              </p>

              <div className="hqs-detail-actions">
                <button
                  type="button"
                  className="hqs-primary"
                  onClick={() => onNavigate?.("new")}
                >
                  Go to booking form
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                >
                  Close details
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
