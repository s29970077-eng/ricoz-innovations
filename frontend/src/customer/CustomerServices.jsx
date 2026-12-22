import { useState } from "react";
import cleaningPhoto from "./cleaning.jpg";
import gradingPhoto from "./grading.jpg";
import dehydrationPhoto from "./dehydration.jpg";
import oilPhoto from "./oil-extraction.jpg";
import "./customerServices.css";

const SERVICES = [
  {
    id: "cleaning",
    name: "Cleaning",
    category: "Preparation",
    image: cleaningPhoto,
    summary: "Remove impurities from agricultural produce.",
    details:
      "Cleaning helps remove unwanted material from produce before further processing.",
    examples: "Grains, seeds and other suitable produce"
  },
  {
    id: "grading",
    name: "Grading",
    category: "Preparation",
    image: gradingPhoto,
    summary: "Sort produce by size and quality.",
    details:
      "Grading separates produce into groups based on characteristics such as size and quality.",
    examples: "Suitable fruits, vegetables and grains"
  },
  {
    id: "dehydration",
    name: "Dehydration",
    category: "Preservation",
    image: dehydrationPhoto,
    summary: "Reduce moisture to support preservation.",
    details:
      "Dehydration removes moisture from suitable produce as part of a preservation process.",
    examples: "Suitable fruits, vegetables and herbs"
  },
  {
    id: "oil",
    name: "Oil Extraction",
    category: "Processing",
    image: oilPhoto,
    summary: "Explore oil processing for suitable seeds.",
    details:
      "Oil extraction separates oil from suitable agricultural seeds. Availability depends on the processing unit and produce type.",
    examples: "Suitable oilseeds"
  }
];

const CATEGORIES = [
  "All",
  "Preparation",
  "Preservation",
  "Processing"
];

export default function CustomerServices({ onNavigate }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedId, setSelectedId] = useState(null);

  const selected = SERVICES.find(
    (service) => service.id === selectedId
  );

  const query = search.trim().toLowerCase();

  const filtered = SERVICES.filter((service) => {
    const matchesCategory =
      category === "All" || service.category === category;

    const matchesSearch = [
      service.name,
      service.category,
      service.summary,
      service.examples
    ].some((value) => value.toLowerCase().includes(query));

    return matchesCategory && matchesSearch;
  });

  return (
    <section className="hqs-root">
      <header className="hqs-intro">
        <h1>Explore agricultural services</h1>
        <p>
          Browse processing options before creating a booking.
        </p>
      </header>

      <div className="hqs-toolbar">
        <label className="hqs-search">
          <span>Search services</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by service or produce"
          />
        </label>

        <div className="hqs-filters" aria-label="Service categories">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? "hqs-active" : ""}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <p className="hqs-count" role="status">
        {filtered.length} of {SERVICES.length} services shown
      </p>

      {filtered.length === 0 ? (
        <div className="hqs-empty">
          <p>No services match your search.</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("All");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="hqs-grid">
          {filtered.map((service) => (
            <article className="hqs-card" key={service.id}>
              <img
                src={service.image}
                alt=""
                loading="lazy"
              />

              <div className="hqs-card-body">
                <span className="hqs-category">
                  {service.category}
                </span>
                <h2>{service.name}</h2>
                <p>{service.summary}</p>

                <button
                  type="button"
                  className="hqs-primary"
                  onClick={() =>
                    setSelectedId(
                      selectedId === service.id ? null : service.id
                    )
                  }
                  aria-expanded={selectedId === service.id}
                  aria-controls="hqs-details"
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

      {selected && filtered.some((item) => item.id === selected.id) && (
        <section
          className="hqs-details"
          id="hqs-details"
          aria-label={`${selected.name} details`}
        >
          <h2>{selected.name} — service details</h2>
          <p>{selected.details}</p>
          <p>
            <strong>Example produce:</strong> {selected.examples}
          </p>
          <p>
            Check the booking form for currently available services.
          </p>
          <div className="hqs-detail-actions">
            <button
              type="button"
              className="hqs-primary"
              onClick={() => onNavigate("new")}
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
    </section>
  );
}
