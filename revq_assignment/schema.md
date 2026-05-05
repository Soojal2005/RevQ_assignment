1) Cross-platform product identity

- Approach: create a canonical `products` table (one logical product) and a `platform_products` table that stores platform-specific IDs, names and images. Ingest logic attempts to match incoming platform product records to existing canonical products by normalizing names and comparing unit/weight and MRP. If no match, create a new canonical product.

- What breaks: noisy or variant names (different pack descriptors, typos), different weights/units, and price-only changes make fuzzy matching imperfect. Ambiguous matches can incorrectly merge distinct SKUs.

2) One denormalization/index for scale

- Denormalize a `current_price` materialized view or table that stores the latest price per `platform_product` (update at ingest time). This avoids scanning `price_history` for latest rows under high query volume.

3) If scrape volume went 100x

- Move from SQLite to Postgres (or a time-series-optimized store). Add partitioning on `scraped_at` for `price_history` and `availability`. Use a dedicated service to compute and store current-state materialized views; use background workers for heavy matching with rate-limited fuzzy matching and manual review queue for low-confidence merges.
