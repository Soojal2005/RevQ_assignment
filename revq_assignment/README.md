# RevQ Take-Home Assignment

## System Overview

This project implements a minimal slice of a brand intelligence system similar to RevQ. The system ingests platform-specific product data (Blinkit, Zepto, Instamart), maps it to canonical products, and stores time-series price and availability data. A lightweight backend exposes aggregated product views for a single-page React frontend.

The focus of this implementation is:

* Correct modeling of cross-platform product identity
* Support for time-series queries (price & availability)
* Simplicity and clarity within the 4-hour constraint

---

## Cross-Platform Product Identity

I model cross-platform identity using a canonical `products` table and a `platform_products` mapping table.

* `products` represents a unified product (e.g., Yogabar Protein Bar 20g)
* `platform_products` stores platform-specific listings (Blinkit, Zepto, Instamart) and links them to the canonical product

During ingestion:

* Product names are normalized (lowercase, punctuation removed)
* Structured signals such as weight (e.g., 20g, 50g) are extracted
* Matching is done using token overlap + weight heuristics to avoid merging different SKUs

Additionally, `platform_products` acts as a boundary between noisy external data and normalized internal representation, allowing ingestion logic to evolve without impacting downstream queries.

### Limitations

This approach works for consistent naming but breaks in cases such as:

* Different pack sizes (single vs combo packs)
* Missing or inconsistent weight/unit information
* Semantic naming differences (e.g., “Protein Bar” vs “Energy Bar”)

### Production Approach

In a production system, I would:

* Use embedding-based similarity (cosine similarity on product names)
* Combine with rule-based filters for size/variant matching
* Introduce confidence scoring + human review for low-confidence matches

---

## Schema Design & Query Support

The schema is designed to support the required queries efficiently.

### 1. Current price of Product X across platforms

* Join `products → platform_products → prices`
* Fetch latest price using `MAX(scraped_at)` per platform

### 2. 30-day price history (per platform)

* Query `prices` filtered by `platform_product_id`
* Use indexed `scraped_at` for efficient time-range queries

### 3. Out-of-stock pincodes per platform

* Query `availability` where `in_stock = false`
* Group by platform and pincode

### Indexing

* Index on `(platform_product_id, scraped_at)` for efficient time-series queries

---

## Project Structure

```
├── schema.sql
├── schema.md
├── README.md
│
├── backend
│   ├── db.js
│   ├── index.js
│   ├── package.json
│   └── README.md
│
├── frontend
│   ├── index.html
│   ├── package.json
│   └── src
│       ├── App.jsx
│       ├── ProductPage.jsx
│       ├── main.jsx
│       └── styles.css
│
└── ingest
    └── ingest.js
```

---

## Component Tree (Frontend)

```
App
 └── ProductPage
      ├── ProductHeader
      ├── PriceTable
      │    └── PlatformRow
      ├── AvailabilitySection
      └── StatusState (loading/error/empty)
```

### Design Rationale

* Data fetching is centralized in `ProductPage` to maintain a single source of truth
* Presentation components are stateless and reusable
* Separation allows easy extension (e.g., adding charts, filters, or pagination)

---

## State Management

State is managed locally within `ProductPage` using `useState`:

* `loading`
* `error`
* `data`

This keeps the data flow simple and avoids unnecessary global state.

Since the app is a single-page view with no shared state, colocating state at the page level ensures clarity and predictable rendering.

### Scaling Approach

If the app grows:

* Introduce React Query for caching and background updates
* Handle request deduplication and retry logic
* Move toward a structured data layer

---

## What’s Fragile / Unfinished

* Matching is heuristic and lacks confidence scoring → may cause incorrect merges/splits
* No mechanism to audit or correct matches post-ingestion
* Availability assumes consistent pincode coverage across platforms
* Backend response is tightly coupled to frontend shape
* No retry, idempotency, or failure recovery in ingestion

---

## Next 4 Hours (Planned Improvements)

1. **Improve Matching Pipeline**

   * Token similarity + unit parsing
   * Confidence scoring system
   * Manual review queue for ambiguous matches

2. **Introduce `current_price` Materialized Table**

   * Avoid repeated aggregation over time-series data
   * Improve read performance for UI queries

3. **Add Observability**

   * Logging for ingestion mismatches
   * Metrics for match accuracy and failures

4. **Improve Frontend Data Layer**

   * Integrate React Query
   * Add retry handling and error boundaries

These improvements target correctness, performance, and reliability — the core requirements of a production system.

---

## Production Considerations

In a production environment:

* Ingestion would be decoupled using a queue (e.g., Kafka) to handle high data volume
* Matching would include ML-based similarity + human review workflows
* Data would be partitioned and indexed for scale
* APIs would include versioning and caching layers

---

## How to Run

### 1. Install dependencies

```
cd backend
npm install

cd ../frontend
npm install
```

---

### 2. Ingest data

```
node ingest/ingest.js <path/to/sample.json> ../backend.db
```

---

### 3. Start backend

```
cd backend
npm start
```

---

### 4. Start frontend

```
cd frontend
npm run dev
```

---

### 5. Open app

```
http://localhost:5173
```

Enter a product ID (e.g., `1`) to view product details.

---

## Notes

* SQLite is used for simplicity and portability
* Backend runs on `localhost:4000`
* Frontend assumes this backend URL

---
