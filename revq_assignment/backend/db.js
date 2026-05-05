const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'backend.db');

const db = new sqlite3.Database(DB_PATH, (err)=>{
  if(err) console.error('DB open error', err);
});

module.exports = db;
