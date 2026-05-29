// db/database.js
// SQLite baza podatkov z better-sqlite3 (sinhron API, idealen za Express)

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'kosilnice.db');

// Zagotovi, da mapa obstaja
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// Vklopi WAL način za boljšo hkratno dostopnost (high availability)
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('synchronous = NORMAL');

// =====================
// DDL – Ustvari tabele
// =====================
db.exec(`
  CREATE TABLE IF NOT EXISTS lastniki (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ime         TEXT    NOT NULL,
    priimek     TEXT    NOT NULL,
    email       TEXT    NOT NULL UNIQUE,
    telefon     TEXT,
    naslov      TEXT,
    ustvarjen   TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS kosilnice (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    lastnik_id  INTEGER NOT NULL,
    znamka      TEXT    NOT NULL,
    model       TEXT    NOT NULL,
    letnik      INTEGER CHECK (letnik BETWEEN 1950 AND 2100),
    vrsta       TEXT    NOT NULL CHECK (vrsta IN ('ročna','motorna','robotska','traktorska')),
    status      TEXT    NOT NULL DEFAULT 'aktivna'
                        CHECK (status IN ('aktivna','v_servisu','neaktivna')),
    opis        TEXT,
    ustvarjena  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (lastnik_id) REFERENCES lastniki(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS uporabniki (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    uporabnisko_ime TEXT NOT NULL UNIQUE,
    geslo_hash    TEXT NOT NULL,
    vloga         TEXT NOT NULL DEFAULT 'admin'
                  CHECK (vloga IN ('admin','urednik')),
    ustvarjen     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_kosilnice_lastnik ON kosilnice(lastnik_id);
  CREATE INDEX IF NOT EXISTS idx_lastniki_email    ON lastniki(email);
`);

// =====================
// Prepared statements
// =====================
module.exports = {
  db,

  // --- LASTNIKI ---
  lastniki: {
    findAll: db.prepare(`
      SELECT l.*, COUNT(k.id) AS stevilo_kosilnic
      FROM lastniki l
      LEFT JOIN kosilnice k ON k.lastnik_id = l.id
      GROUP BY l.id
      ORDER BY l.priimek, l.ime
    `),

    findById: db.prepare(`
      SELECT l.*, COUNT(k.id) AS stevilo_kosilnic
      FROM lastniki l
      LEFT JOIN kosilnice k ON k.lastnik_id = l.id
      WHERE l.id = ?
      GROUP BY l.id
    `),

    findByEmail: db.prepare('SELECT * FROM lastniki WHERE email = ?'),

    insert: db.prepare(`
      INSERT INTO lastniki (ime, priimek, email, telefon, naslov)
      VALUES (@ime, @priimek, @email, @telefon, @naslov)
    `),

    update: db.prepare(`
      UPDATE lastniki
      SET ime = @ime, priimek = @priimek, email = @email,
          telefon = @telefon, naslov = @naslov
      WHERE id = @id
    `),

    delete: db.prepare('DELETE FROM lastniki WHERE id = ?'),
  },

  // --- KOSILNICE ---
  kosilnice: {
    findAll: db.prepare(`
      SELECT k.*, l.ime || ' ' || l.priimek AS lastnik_ime
      FROM kosilnice k
      JOIN lastniki l ON l.id = k.lastnik_id
      ORDER BY k.znamka, k.model
    `),

    findById: db.prepare(`
      SELECT k.*, l.ime || ' ' || l.priimek AS lastnik_ime,
             l.email AS lastnik_email
      FROM kosilnice k
      JOIN lastniki l ON l.id = k.lastnik_id
      WHERE k.id = ?
    `),

    findByLastnik: db.prepare(`
      SELECT * FROM kosilnice
      WHERE lastnik_id = ?
      ORDER BY znamka, model
    `),

    insert: db.prepare(`
      INSERT INTO kosilnice (lastnik_id, znamka, model, letnik, vrsta, status, opis)
      VALUES (@lastnik_id, @znamka, @model, @letnik, @vrsta, @status, @opis)
    `),

    update: db.prepare(`
      UPDATE kosilnice
      SET lastnik_id = @lastnik_id, znamka = @znamka, model = @model,
          letnik = @letnik, vrsta = @vrsta, status = @status, opis = @opis
      WHERE id = @id
    `),

    delete: db.prepare('DELETE FROM kosilnice WHERE id = ?'),
  },

  // --- UPORABNIKI ---
  uporabniki: {
    findByUsername: db.prepare(
      'SELECT * FROM uporabniki WHERE uporabnisko_ime = ?'
    ),
    insert: db.prepare(`
      INSERT INTO uporabniki (uporabnisko_ime, geslo_hash, vloga)
      VALUES (@uporabnisko_ime, @geslo_hash, @vloga)
    `),
  },
};
