// routes/lastniki.js
// Vir: Lastniki kosilnic
//
//  GET    /api/lastniki              – seznam vseh lastnikov         [javno]
//  GET    /api/lastniki/:id          – posamezni lastnik             [javno]
//  GET    /api/lastniki/:id/kosilnice – kosilnice tega lastnika      [javno]
//  POST   /api/lastniki              – ustvari lastnika              [zaščiteno]
//  PUT    /api/lastniki/:id          – posodobi lastnika             [zaščiteno]
//  PATCH  /api/lastniki/:id          – delna posodobitev             [zaščiteno]
//  DELETE /api/lastniki/:id          – izbriši lastnika              [zaščiteno]

const router = require('express').Router();
const { lastniki, kosilnice } = require('../db/database');
const { requireAuth }         = require('../middleware/auth');
const { respond, respondError } = require('../utils/formatters');

// ── Validacija ────────────────────────────────────────────────
function validirajLastnika(body) {
  const napake = [];
  if (!body.ime?.trim())     napake.push('Polje "ime" je obvezno.');
  if (!body.priimek?.trim()) napake.push('Polje "priimek" je obvezno.');
  if (!body.email?.trim())   napake.push('Polje "email" je obvezno.');
  if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))
    napake.push('Polje "email" ni veljavno.');
  return napake;
}

// ── GET /api/lastniki ─────────────────────────────────────────
router.get('/', (req, res) => {
  const seznam = lastniki.findAll.all();
  respond(res, seznam, 200, {
    title:    'Lastniki kosilnic',
    subtitle: 'Seznam vseh lastnikov',
    xmlRoot:  'lastniki',
    xmlItem:  'lastnik',
  });
});

// ── GET /api/lastniki/:id ─────────────────────────────────────
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const lastnik = lastniki.findById.get(id);
  if (!lastnik)
    return respondError(res, `Lastnik z ID=${id} ne obstaja.`, 404);

  respond(res, lastnik, 200, {
    title:    `Lastnik: ${lastnik.ime} ${lastnik.priimek}`,
    xmlRoot:  'lastnik',
  });
});

// ── GET /api/lastniki/:id/kosilnice ───────────────────────────
router.get('/:id/kosilnice', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const lastnik = lastniki.findById.get(id);
  if (!lastnik)
    return respondError(res, `Lastnik z ID=${id} ne obstaja.`, 404);

  const seznam = kosilnice.findByLastnik.all(id);
  respond(res, seznam, 200, {
    title:    `Kosilnice lastnika: ${lastnik.ime} ${lastnik.priimek}`,
    subtitle: `Skupaj: ${seznam.length}`,
    xmlRoot:  'kosilnice',
    xmlItem:  'kosilnica',
  });
});

// ── POST /api/lastniki ────────────────────────────────────────
// Zaščiteno: zahteva JWT v glavi Authorization: Bearer <token>
router.post('/', requireAuth, (req, res) => {
  const napake = validirajLastnika(req.body);
  if (napake.length)
    return respondError(res, napake.join(' '), 422);

  // Preveri dvojnik e-poštnega naslova
  const obstaja = lastniki.findByEmail.get(req.body.email);
  if (obstaja)
    return respondError(res, `Lastnik s e-pošto "${req.body.email}" že obstaja.`, 409);

  try {
    const info = lastniki.insert.run({
      ime:     req.body.ime.trim(),
      priimek: req.body.priimek.trim(),
      email:   req.body.email.trim().toLowerCase(),
      telefon: req.body.telefon?.trim() || null,
      naslov:  req.body.naslov?.trim()  || null,
    });

    const nov = lastniki.findById.get(info.lastInsertRowid);
    res.setHeader('Location', `/api/lastniki/${nov.id}`);
    respond(res, nov, 201, {
      title:   'Nov lastnik ustvarjen',
      xmlRoot: 'lastnik',
    });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE')
      return respondError(res, 'E-poštni naslov že obstaja.', 409);
    throw err;
  }
});

// ── PUT /api/lastniki/:id ─────────────────────────────────────
router.put('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const obstojeci = lastniki.findById.get(id);
  if (!obstojeci)
    return respondError(res, `Lastnik z ID=${id} ne obstaja.`, 404);

  const napake = validirajLastnika(req.body);
  if (napake.length)
    return respondError(res, napake.join(' '), 422);

  // Preveri e-pošto (dovoli isti naslov za istega lastnika)
  const drugObstaja = lastniki.findByEmail.get(req.body.email);
  if (drugObstaja && drugObstaja.id !== id)
    return respondError(res, `E-pošta "${req.body.email}" je zasedena.`, 409);

  lastniki.update.run({
    id,
    ime:     req.body.ime.trim(),
    priimek: req.body.priimek.trim(),
    email:   req.body.email.trim().toLowerCase(),
    telefon: req.body.telefon?.trim() || null,
    naslov:  req.body.naslov?.trim()  || null,
  });

  const posodobljen = lastniki.findById.get(id);
  respond(res, posodobljen, 200, {
    title:   'Lastnik posodobljen',
    xmlRoot: 'lastnik',
  });
});

// ── PATCH /api/lastniki/:id ───────────────────────────────────
router.patch('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const obstojeci = lastniki.findById.get(id);
  if (!obstojeci)
    return respondError(res, `Lastnik z ID=${id} ne obstaja.`, 404);

  // Združi obstoječe podatke z novimi
  const merged = {
    id,
    ime:     (req.body.ime     ?? obstojeci.ime).trim(),
    priimek: (req.body.priimek ?? obstojeci.priimek).trim(),
    email:   (req.body.email   ?? obstojeci.email).trim().toLowerCase(),
    telefon: req.body.hasOwnProperty('telefon')
               ? (req.body.telefon?.trim() || null)
               : obstojeci.telefon,
    naslov:  req.body.hasOwnProperty('naslov')
               ? (req.body.naslov?.trim() || null)
               : obstojeci.naslov,
  };

  if (req.body.email) {
    const drugObstaja = lastniki.findByEmail.get(merged.email);
    if (drugObstaja && drugObstaja.id !== id)
      return respondError(res, `E-pošta "${merged.email}" je zasedena.`, 409);
  }

  lastniki.update.run(merged);
  const posodobljen = lastniki.findById.get(id);
  respond(res, posodobljen, 200, { title: 'Lastnik posodobljen', xmlRoot: 'lastnik' });
});

// ── DELETE /api/lastniki/:id ──────────────────────────────────
router.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const obstojeci = lastniki.findById.get(id);
  if (!obstojeci)
    return respondError(res, `Lastnik z ID=${id} ne obstaja.`, 404);

  lastniki.delete.run(id);
  // 204 No Content – ni telesa
  res.status(204).end();
});

module.exports = router;
