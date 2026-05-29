// routes/kosilnice.js
// Vir: Kosilnice
//
//  GET    /api/kosilnice             – seznam vseh kosilnic          [javno]
//  GET    /api/kosilnice/:id         – posamezna kosilnica           [javno]
//  POST   /api/kosilnice             – ustvari kosilnico             [zaščiteno]
//  PUT    /api/kosilnice/:id         – posodobi kosilnico            [zaščiteno]
//  PATCH  /api/kosilnice/:id         – delna posodobitev             [zaščiteno]
//  DELETE /api/kosilnice/:id         – izbriši kosilnico             [zaščiteno]

const router = require('express').Router();
const { kosilnice, lastniki } = require('../db/database');
const { requireAuth }         = require('../middleware/auth');
const { respond, respondError } = require('../utils/formatters');

const VELJAVNE_VRSTE   = ['ročna', 'motorna', 'robotska', 'traktorska'];
const VELJAVNI_STATUSI = ['aktivna', 'v_servisu', 'neaktivna'];

// ── Validacija ────────────────────────────────────────────────
function validirajKosilnico(body, preveriLastnik = true) {
  const napake = [];

  if (preveriLastnik && !body.lastnik_id)
    napake.push('Polje "lastnik_id" je obvezno.');
  if (!body.znamka?.trim())
    napake.push('Polje "znamka" je obvezno.');
  if (!body.model?.trim())
    napake.push('Polje "model" je obvezno.');
  if (!body.vrsta)
    napake.push(`Polje "vrsta" je obvezno (${VELJAVNE_VRSTE.join(', ')}).`);
  if (body.vrsta && !VELJAVNE_VRSTE.includes(body.vrsta))
    napake.push(`Neveljaven tip "vrsta". Dovoljeno: ${VELJAVNE_VRSTE.join(', ')}.`);
  if (body.status && !VELJAVNI_STATUSI.includes(body.status))
    napake.push(`Neveljaven status. Dovoljeno: ${VELJAVNI_STATUSI.join(', ')}.`);
  if (body.letnik) {
    const l = Number(body.letnik);
    if (!Number.isInteger(l) || l < 1950 || l > new Date().getFullYear() + 1)
      napake.push('Letnik mora biti med 1950 in letošnjim letom + 1.');
  }

  return napake;
}

// ── GET /api/kosilnice ────────────────────────────────────────
// Podpira filtriranje: ?vrsta=robotska, ?status=aktivna, ?lastnik_id=3
router.get('/', (req, res) => {
  let seznam = kosilnice.findAll.all();

  // Filtriranje v pomnilniku (za SQLite enostavnost)
  if (req.query.vrsta)      seznam = seznam.filter(k => k.vrsta      === req.query.vrsta);
  if (req.query.status)     seznam = seznam.filter(k => k.status     === req.query.status);
  if (req.query.lastnik_id) seznam = seznam.filter(k => k.lastnik_id === Number(req.query.lastnik_id));

  respond(res, seznam, 200, {
    title:    'Kosilnice',
    subtitle: `Skupaj: ${seznam.length}`,
    xmlRoot:  'kosilnice',
    xmlItem:  'kosilnica',
  });
});

// ── GET /api/kosilnice/:id ────────────────────────────────────
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const kosilnica = kosilnice.findById.get(id);
  if (!kosilnica)
    return respondError(res, `Kosilnica z ID=${id} ne obstaja.`, 404);

  respond(res, kosilnica, 200, {
    title:   `${kosilnica.znamka} ${kosilnica.model}`,
    xmlRoot: 'kosilnica',
  });
});

// ── POST /api/kosilnice ───────────────────────────────────────
router.post('/', requireAuth, (req, res) => {
  const napake = validirajKosilnico(req.body);
  if (napake.length)
    return respondError(res, napake.join(' '), 422);

  // Preveri, ali lastnik obstaja
  const lastnik = lastniki.findById.get(Number(req.body.lastnik_id));
  if (!lastnik)
    return respondError(res, `Lastnik z ID=${req.body.lastnik_id} ne obstaja.`, 422);

  const info = kosilnice.insert.run({
    lastnik_id: Number(req.body.lastnik_id),
    znamka:     req.body.znamka.trim(),
    model:      req.body.model.trim(),
    letnik:     req.body.letnik ? Number(req.body.letnik) : null,
    vrsta:      req.body.vrsta,
    status:     req.body.status || 'aktivna',
    opis:       req.body.opis?.trim() || null,
  });

  const nova = kosilnice.findById.get(info.lastInsertRowid);
  res.setHeader('Location', `/api/kosilnice/${nova.id}`);
  respond(res, nova, 201, {
    title:   'Nova kosilnica ustvarjena',
    xmlRoot: 'kosilnica',
  });
});

// ── PUT /api/kosilnice/:id ────────────────────────────────────
router.put('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const obstojeca = kosilnice.findById.get(id);
  if (!obstojeca)
    return respondError(res, `Kosilnica z ID=${id} ne obstaja.`, 404);

  const napake = validirajKosilnico(req.body);
  if (napake.length)
    return respondError(res, napake.join(' '), 422);

  const lastnik = lastniki.findById.get(Number(req.body.lastnik_id));
  if (!lastnik)
    return respondError(res, `Lastnik z ID=${req.body.lastnik_id} ne obstaja.`, 422);

  kosilnice.update.run({
    id,
    lastnik_id: Number(req.body.lastnik_id),
    znamka:     req.body.znamka.trim(),
    model:      req.body.model.trim(),
    letnik:     req.body.letnik ? Number(req.body.letnik) : null,
    vrsta:      req.body.vrsta,
    status:     req.body.status || 'aktivna',
    opis:       req.body.opis?.trim() || null,
  });

  const posodobljena = kosilnice.findById.get(id);
  respond(res, posodobljena, 200, {
    title:   'Kosilnica posodobljena',
    xmlRoot: 'kosilnica',
  });
});

// ── PATCH /api/kosilnice/:id ──────────────────────────────────
router.patch('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const obstojeca = kosilnice.findById.get(id);
  if (!obstojeca)
    return respondError(res, `Kosilnica z ID=${id} ne obstaja.`, 404);

  // Preveri le navedena polja
  if (req.body.vrsta && !VELJAVNE_VRSTE.includes(req.body.vrsta))
    return respondError(res, `Neveljaven tip "vrsta".`, 422);
  if (req.body.status && !VELJAVNI_STATUSI.includes(req.body.status))
    return respondError(res, `Neveljaven "status".`, 422);

  const merged = {
    id,
    lastnik_id: req.body.lastnik_id ? Number(req.body.lastnik_id) : obstojeca.lastnik_id,
    znamka:     (req.body.znamka ?? obstojeca.znamka).trim(),
    model:      (req.body.model  ?? obstojeca.model).trim(),
    letnik:     req.body.hasOwnProperty('letnik')
                  ? (req.body.letnik ? Number(req.body.letnik) : null)
                  : obstojeca.letnik,
    vrsta:      req.body.vrsta   ?? obstojeca.vrsta,
    status:     req.body.status  ?? obstojeca.status,
    opis:       req.body.hasOwnProperty('opis')
                  ? (req.body.opis?.trim() || null)
                  : obstojeca.opis,
  };

  if (req.body.lastnik_id) {
    const lastnik = lastniki.findById.get(merged.lastnik_id);
    if (!lastnik)
      return respondError(res, `Lastnik z ID=${merged.lastnik_id} ne obstaja.`, 422);
  }

  kosilnice.update.run(merged);
  const posodobljena = kosilnice.findById.get(id);
  respond(res, posodobljena, 200, { title: 'Kosilnica posodobljena', xmlRoot: 'kosilnica' });
});

// ── DELETE /api/kosilnice/:id ─────────────────────────────────
router.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return respondError(res, 'Neveljaven ID.', 400);

  const obstojeca = kosilnice.findById.get(id);
  if (!obstojeca)
    return respondError(res, `Kosilnica z ID=${id} ne obstaja.`, 404);

  kosilnice.delete.run(id);
  res.status(204).end();
});

module.exports = router;
