// app.js
// Konfiguracija Express aplikacije

require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const morgan   = require('morgan');
const passport = require('./middleware/auth').passport;

const lastnikiRoutes = require('./routes/lastniki');
const kosilniceRoutes = require('./routes/kosilnice');
const authRoutes      = require('./routes/auth');
const { respond, respondError } = require('./utils/formatters');

const app = express();

// ── Zaupanje proksi (potrebno za X-Forwarded-For za Nginx) ────
app.set('trust proxy', 1);

// ── Middleware ────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
}));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());

// ── Verzijska predpona ────────────────────────────────────────
const API = '/api';

// ── Poti ──────────────────────────────────────────────────────
app.use(`${API}/lastniki`,  lastnikiRoutes);
app.use(`${API}/kosilnice`, kosilniceRoutes);
app.use(`${API}/auth`,      authRoutes);

// ── Korenski endpont – opis API-ja ───────────────────────────
app.get('/', (req, res) => {
  respond(
    res,
    {
      ime:     'Kosilnice REST API',
      verzija: '1.0.0',
      viri: [
        { pot: '/api/lastniki',  opis: 'Lastniki kosilnic' },
        { pot: '/api/kosilnice', opis: 'Kosilnice' },
        { pot: '/api/auth',      opis: 'Avtentikacija' },
      ],
      podprti_formati: ['application/json', 'application/xml', 'text/html', 'text/plain'],
      cas: new Date().toISOString(),
    },
    200,
    { title: 'Kosilnice REST API', xmlRoot: 'api' }
  );
});

// ── Zdravstveni pregled (za load balancer) ────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', cas: new Date().toISOString(), okolje: process.env.NODE_ENV });
});

// ── 404 – pot ne obstaja ─────────────────────────────────────
app.use((req, res) => {
  respondError(res, `Pot "${req.method} ${req.path}" ne obstaja.`, 404);
});

// ── Globalni obravnavalec napak ───────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error('[Napaka]', err.message, err.stack);

  if (err.name === 'UnauthorizedError' || err.name === 'JsonWebTokenError') {
    return respondError(res, 'Neveljaven ali potekel JWT token.', 401);
  }

  const statusCode = err.status || err.statusCode || 500;
  const sporocilo  = process.env.NODE_ENV === 'production'
    ? 'Notranja strežniška napaka.'
    : err.message;

  respondError(res, sporocilo, statusCode);
});

module.exports = app;
