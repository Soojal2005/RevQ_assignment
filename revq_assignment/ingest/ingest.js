// Minimal ingest script (Node.js)
// Usage: node ingest.js <path-to-sample-json> [db-path]

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

function normalizeName(name){
  if(!name) return '';
  return name.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g,' ').trim();
}

function extractWeight(name){
  if(!name) return null;
  const m = name.match(/(\d+\s?g|\d+\s?kg|\d+g|\d+kg|\d+\.?\d+\s?kg|pack of \d+)/i);
  return m ? m[0].toLowerCase().replace(/\s+/g,'') : null;
}

const args = process.argv.slice(2);
if(args.length < 1){
  console.error('Usage: node ingest.js <json-file> [db-path]');
  process.exit(1);
}

const jsonPath = args[0];
const dbPath = args[1] || path.join(__dirname, '..', 'backend.db');

const raw = fs.readFileSync(jsonPath, 'utf8');
const data = JSON.parse(raw);

const db = new sqlite3.Database(dbPath);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// load schema
const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
db.exec(schemaSql, (err)=>{
  if(err) return console.error('Failed to create schema', err);
  ingest().catch((error) => {
    console.error('Ingest failed', error);
    db.close();
    process.exit(1);
  });
});

async function ingest(){
  const platform = (data.platform || data.platform_name || data.source || 'unknown').toString().toLowerCase();
  const scraped_at = data.scraped_at || data.snapshot_time || data.fetched_on || new Date().toISOString();

  let products = [];
  if(data.products) products = data.products;
  else if(data.results) products = data.results;
  else if(data.items) products = data.items;

  for (const p of products) {
    const rawName = p.name || p.display_name || p.title || '';
    const norm = normalizeName(rawName);
    const mrp = p.mrp ?? p.store_mrp ?? (p.price && p.price.mrp) ?? null;
    const selling = p.selling_price ?? p.store_selling_price ?? (p.price && p.price.final) ?? null;
    const discount = p.discount_percent ?? (mrp && selling ? Math.round((1 - Number(selling) / Number(mrp)) * 100) : null);

    let productRow = await get('SELECT id FROM products WHERE canonical_name = ? LIMIT 1', [norm]);
    if (!productRow) {
      await run('INSERT INTO products(canonical_name, brand) VALUES(?, ?)', [norm, data.brand || null]);
      productRow = await get('SELECT id FROM products WHERE canonical_name = ? LIMIT 1', [norm]);
    }

    const platIdRaw = p.blinkit_id || p.product_id || p.sku_code || p.sku || p.id || JSON.stringify(p).slice(0, 20);
    let platformRow = await get('SELECT id FROM platform_products WHERE platform = ? AND platform_product_id = ? LIMIT 1', [platform, platIdRaw]);
    if (!platformRow) {
      await run(
        'INSERT INTO platform_products(product_id, platform, platform_product_id, platform_name, platform_image, platform_raw_name) VALUES(?,?,?,?,?,?)',
        [productRow.id, platform, platIdRaw, rawName, p.image_url || p.image || null, rawName]
      );
      platformRow = await get('SELECT id FROM platform_products WHERE platform = ? AND platform_product_id = ? LIMIT 1', [platform, platIdRaw]);
    }

    if (!platformRow) continue;

    await run(
      'INSERT INTO price_history(platform_product_id, mrp, selling_price, discount_percent, scraped_at) VALUES(?,?,?,?,?)',
      [platformRow.id, mrp, selling, discount, scraped_at]
    );

    const availList = p.availability || p.store_availability || p.stock_by_pincode || [];
    if (Array.isArray(availList)) {
      for (const a of availList) {
        const pincode = a.pin || a.pincode || a.postal || null;
        const in_stock = a.in_stock !== undefined ? (a.in_stock ? 1 : 0) : (a.available_qty !== undefined ? (a.available_qty > 0 ? 1 : 0) : 1);
        const qty = a.available_qty ?? a.qty ?? null;
        if (pincode) {
          await run('INSERT INTO availability(platform_product_id, pincode, in_stock, available_qty, scraped_at) VALUES(?,?,?,?,?)', [platformRow.id, pincode, in_stock, qty, scraped_at]);
        }
      }
    } else if (availList && typeof availList === 'object') {
      for (const pin of Object.keys(availList)) {
        const status = availList[pin];
        const in_stock = status === 'available' ? 1 : 0;
        await run('INSERT INTO availability(platform_product_id, pincode, in_stock, available_qty, scraped_at) VALUES(?,?,?,?,?)', [platformRow.id, pin, in_stock, in_stock ? 1 : 0, scraped_at]);
      }
    }
  }

  db.close();
  console.log('Ingest finished. DB at', dbPath);
}
