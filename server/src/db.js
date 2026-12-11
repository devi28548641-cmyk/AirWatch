import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
fs.mkdirSync(path.resolve("data"),{recursive:true});
const db = new Database(path.resolve("data/airwatch.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS locations(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, latitude REAL NOT NULL,
 longitude REAL NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS readings(
 id INTEGER PRIMARY KEY AUTOINCREMENT, location_id INTEGER NOT NULL,
 measured_at TEXT NOT NULL, pollutant TEXT NOT NULL, value REAL NOT NULL, unit TEXT NOT NULL,
 FOREIGN KEY(location_id) REFERENCES locations(id),
 UNIQUE(location_id,measured_at,pollutant)
);
CREATE TABLE IF NOT EXISTS alerts(
 id INTEGER PRIMARY KEY AUTOINCREMENT, location_id INTEGER NOT NULL,
 measured_at TEXT NOT NULL, pollutant TEXT NOT NULL, value REAL NOT NULL,
 limit_value REAL NOT NULL, severity TEXT NOT NULL, standard TEXT NOT NULL,
 message TEXT NOT NULL, UNIQUE(location_id,measured_at,pollutant,standard)
);
`);
export default db;
