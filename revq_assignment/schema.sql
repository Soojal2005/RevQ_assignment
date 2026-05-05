-- Schema for RevQ take-home exercise (SQLite)

PRAGMA foreign_keys = ON;

-- Canonical product table: one row per logical product (across platforms)
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canonical_name TEXT,
  brand TEXT
);

-- Platform-specific product identifier and metadata
CREATE TABLE IF NOT EXISTS platform_products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  platform_product_id TEXT NOT NULL,
  platform_name TEXT,
  platform_image TEXT,
  platform_raw_name TEXT,
  UNIQUE(platform, platform_product_id)
);

-- Time-series price / offer data per platform product
CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform_product_id INTEGER REFERENCES platform_products(id) ON DELETE CASCADE,
  mrp REAL,
  selling_price REAL,
  discount_percent REAL,
  scraped_at TEXT NOT NULL
);

-- Availability per pincode per platform product (time-series)
CREATE TABLE IF NOT EXISTS availability (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform_product_id INTEGER REFERENCES platform_products(id) ON DELETE CASCADE,
  pincode TEXT,
  in_stock INTEGER, -- 1 or 0
  available_qty INTEGER,
  scraped_at TEXT NOT NULL
);

-- Indexes for queries of interest
CREATE INDEX IF NOT EXISTS idx_price_platform_prod ON price_history(platform_product_id, scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_avail_platform_prod_pin ON availability(platform_product_id, pincode);
