// scripts/seed-db.js
// Zapolni bazo s testnimi podatki

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const { db, lastniki, kosilnice, uporabniki } = require('../db/database');

console.log('🌱 Seeding baze podatkov ...\n');

// ── Počisti obstoječe podatke ─────────────────────────────────
db.exec('DELETE FROM kosilnice; DELETE FROM lastniki; DELETE FROM uporabniki;');
db.exec("DELETE FROM sqlite_sequence WHERE name IN ('kosilnice','lastniki','uporabniki');");

// ── Testni uporabniki ─────────────────────────────────────────
const gesloHash = bcrypt.hashSync('admin123', 12);
const urednik   = bcrypt.hashSync('urednik123', 12);

uporabniki.insert.run({ uporabnisko_ime: 'admin',   geslo_hash: gesloHash, vloga: 'admin'   });
uporabniki.insert.run({ uporabnisko_ime: 'urednik', geslo_hash: urednik,   vloga: 'urednik' });

console.log('✔ Ustvarjeni uporabniki:');
console.log('  - admin / admin123   (vloga: admin)');
console.log('  - urednik / urednik123 (vloga: urednik)\n');

// ── Lastniki ──────────────────────────────────────────────────
const lastnikiData = [
  { ime: 'Janez',  priimek: 'Novak',    email: 'janez.novak@email.si',    telefon: '040 123 456', naslov: 'Cvetna ulica 1, 1000 Ljubljana' },
  { ime: 'Maja',   priimek: 'Kovač',    email: 'maja.kovac@email.si',     telefon: '051 234 567', naslov: 'Lipova pot 5, 2000 Maribor'     },
  { ime: 'Tone',   priimek: 'Kranjc',   email: 'tone.kranjc@email.si',    telefon: '041 345 678', naslov: 'Gorička 12, 6000 Koper'         },
  { ime: 'Ana',    priimek: 'Zupan',    email: 'ana.zupan@email.si',      telefon: null,          naslov: 'Trg svobode 3, 3000 Celje'      },
  { ime: 'Marko',  priimek: 'Hočevar',  email: 'marko.hocevar@email.si',  telefon: '070 456 789', naslov: 'Sončna 7, 4000 Kranj'           },
];

const insertedIds = lastnikiData.map(l => lastniki.insert.run(l).lastInsertRowid);

console.log(`✔ Vstavljeno ${insertedIds.length} lastnikov`);

// ── Kosilnice ─────────────────────────────────────────────────
const kosilniceData = [
  // Janez (id[0])
  { lastnik_id: insertedIds[0], znamka: 'Honda',   model: 'HRX476QX',    letnik: 2021, vrsta: 'motorna',   status: 'aktivna',    opis: 'Samohodna motorna kosilnica s Honda GCVx motorjem.' },
  { lastnik_id: insertedIds[0], znamka: 'Husqvarna', model: 'Automower 450X', letnik: 2022, vrsta: 'robotska', status: 'aktivna', opis: 'Robotska kosilnica za površine do 5000 m².' },
  // Maja (id[1])
  { lastnik_id: insertedIds[1], znamka: 'Bosch',   model: 'AdvancedRotak 36', letnik: 2020, vrsta: 'motorna', status: 'v_servisu', opis: 'Akumulatorska kosilnica, trenutno v servisu.' },
  { lastnik_id: insertedIds[1], znamka: 'Fiskars', model: 'Momentum',    letnik: 2019, vrsta: 'ročna',    status: 'aktivna',    opis: 'Ročna kosilnica brez motorja, tiha in ekoloska.' },
  // Tone (id[2])
  { lastnik_id: insertedIds[2], znamka: 'John Deere', model: 'X350',     letnik: 2018, vrsta: 'traktorska', status: 'aktivna',  opis: 'Traktorska kosilnica za večje površine.' },
  { lastnik_id: insertedIds[2], znamka: 'Stihl',   model: 'RMI 632 PC', letnik: 2023, vrsta: 'robotska', status: 'aktivna',    opis: 'Inteligentna robotska kosilnica z GPS navigacijo.' },
  // Ana (id[3])
  { lastnik_id: insertedIds[3], znamka: 'Einhell',  model: 'GC-CM 18',  letnik: 2020, vrsta: 'motorna',   status: 'neaktivna',  opis: 'Akumulatorska kosilnica – potrebuje novo baterijo.' },
  // Marko (id[4])
  { lastnik_id: insertedIds[4], znamka: 'Husqvarna', model: 'LC 353V',  letnik: 2022, vrsta: 'motorna',   status: 'aktivna',    opis: 'Samohodna kosilnica z variabilno hitrostjo.' },
  { lastnik_id: insertedIds[4], znamka: 'Gardena',  model: 'SILENO+ 2500', letnik: 2021, vrsta: 'robotska', status: 'aktivna', opis: 'Tiha robotska kosilnica z APP upravljanjem.' },
  { lastnik_id: insertedIds[4], znamka: 'AL-KO',    model: 'Classic 4.63 SP', letnik: 2017, vrsta: 'motorna', status: 'v_servisu', opis: 'Starejši model, primeren za manjše vrtove.' },
];

kosilniceData.forEach(k => kosilnice.insert.run(k));

console.log(`✔ Vstavljeno ${kosilniceData.length} kosilnic\n`);
console.log('🎉 Seeding zaključen!\n');
console.log('Testni dostop:');
console.log('  POST /api/auth/login  { "username": "admin", "geslo": "admin123" }');
