Backend setup

1. Install dependencies

```
cd backend
npm install
```

2. Prepare DB: run ingest script (see top-level ingest folder) to populate `backend.db` in project root, or place a prepared `backend.db` next to this file.

3. Start server

```
npm start
```

API
- `GET /products` — list canonical products
- `GET /product/:id` — product detail with per-platform current price and availability summary
