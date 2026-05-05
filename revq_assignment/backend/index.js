const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// GET /products -> list canonical products
app.get('/products', (req,res)=>{
  db.all('SELECT id, canonical_name, brand FROM products LIMIT 200', (err,rows)=>{
    if(err) return res.status(500).json({error:err.message});
    res.json(rows);
  });
});

// GET /product/:id -> product detail with per-platform latest price and availability summary
app.get('/product/:id', async (req,res)=>{
  const id = req.params.id;
  db.get('SELECT id, canonical_name, brand FROM products WHERE id = ?', [id], (err, prod)=>{
    if(err) return res.status(500).json({error:err.message});
    if(!prod) return res.status(404).json({error:'not found'});

    db.all('SELECT id, platform, platform_product_id, platform_name, platform_image FROM platform_products WHERE product_id = ?', [id], (err2, platforms)=>{
      if(err2) return res.status(500).json({error:err2.message});

      const results = [];
      let pending = platforms.length;
      if(pending === 0) return res.json({product:prod, platforms:[]});

      platforms.forEach(pp=>{
        // get latest price
        db.get('SELECT mrp, selling_price, discount_percent, scraped_at FROM price_history WHERE platform_product_id = ? ORDER BY scraped_at DESC, id DESC LIMIT 1', [pp.id], (err3, price)=>{
          if(err3) return console.error(err3);
          // availability summary: total pincodes and out-of-stock list
          db.all('SELECT pincode, in_stock FROM availability WHERE platform_product_id = ? AND scraped_at = (SELECT scraped_at FROM availability WHERE platform_product_id = ? ORDER BY scraped_at DESC LIMIT 1)', [pp.id, pp.id], (err4, avails)=>{
            let inCount = 0, total = 0; const outPins = [];
            if(avails && avails.length){
              total = avails.length;
              avails.forEach(a=>{ if(a.in_stock) inCount++; else outPins.push(a.pincode); });
            }

            results.push({
              platform: pp.platform,
              platform_product_id: pp.platform_product_id,
              platform_name: pp.platform_name,
              platform_image: pp.platform_image,
              price: price || null,
              availability: { live_in: inCount, total_pincodes: total, out_of_stock_pincodes: outPins.slice(0,20) }
            });

            pending -= 1;
            if(pending === 0) res.json({product:prod, platforms:results});
          });
        });
      });
    });
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, ()=> console.log('Backend listening on', PORT));
