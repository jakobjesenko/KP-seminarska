// routes/auth.js
// Pot za prijavo in pridobitev JWT tokena

const router   = require('express').Router();
const bcrypt   = require('bcryptjs');
const { uporabniki } = require('../db/database');
const { localAuth, ldapAuth, issueToken, USE_LDAP, requireAuth } = require('../middleware/auth');
const { respond, respondError } = require('../utils/formatters');

// ============================================================
// POST /api/auth/login
// ============================================================
// Javno dostopno – vrne JWT token pri uspešni prijavi.
// Telo zahtevka (JSON): { username, geslo }
//
// 1. Če je USE_LDAP=true, najprej preizkusi LDAP.
// 2. Nato lokalna baza (za testne račune).
// ============================================================
router.post('/login', async (req, res, next) => {
  try {
    const { username, geslo } = req.body;

    if (!username || !geslo) {
      return respondError(res, 'Polja username in geslo so obvezna.', 400);
    }

    let user = null;

    // 1. LDAP (če je konfiguriran)
    if (USE_LDAP) {
      try {
        user = await ldapAuth(req, res, next);
      } catch (ldapErr) {
        console.warn('LDAP napaka:', ldapErr.message);
      }
    }

    // 2. Lokalna baza kot rezerva
    if (!user) {
      user = await localAuth(username, geslo);
    }

    if (!user) {
      return respondError(res, 'Napačno uporabniško ime ali geslo.', 401);
    }

    const token = issueToken(user);

    return respond(
      res,
      {
        sporocilo: 'Prijava uspešna.',
        token,
        uporabnik: { username: user.username, vloga: user.vloga },
        poteceZa: process.env.JWT_EXPIRY || '8h',
      },
      200,
      { title: 'Prijava', xmlRoot: 'prijava' }
    );
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/auth/me  – vrne podatke o trenutno prijavljenem uporabniku
// Zahteva: Authorization: Bearer <token>
// ============================================================
router.get('/me', requireAuth, (req, res) => {
  return respond(
    res,
    { username: req.user.username, vloga: req.user.vloga },
    200,
    { title: 'Moji podatki', xmlRoot: 'uporabnik' }
  );
});

// ============================================================
// POST /api/auth/register  – ustvari lokalni testni račun
// (dostopno samo v razvoju)
// ============================================================
router.post('/register', async (req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return respondError(res, 'Registracija je v produkciji onemogočena.', 403);
  }

  try {
    const { username, geslo, vloga = 'urednik' } = req.body;

    if (!username || !geslo) {
      return respondError(res, 'Polja username in geslo so obvezna.', 400);
    }

    if (!['admin', 'urednik'].includes(vloga)) {
      return respondError(res, 'Veljavni vlogi: admin, urednik.', 400);
    }

    const obstaja = uporabniki.findByUsername.get(username);
    if (obstaja) {
      return respondError(res, 'Uporabnik s tem imenom že obstaja.', 409);
    }

    const geslo_hash = await bcrypt.hash(geslo, 12);
    const info = uporabniki.insert.run({ uporabnisko_ime: username, geslo_hash, vloga });

    return respond(
      res,
      { id: info.lastInsertRowid, username, vloga },
      201,
      { title: 'Registracija', xmlRoot: 'uporabnik' }
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
