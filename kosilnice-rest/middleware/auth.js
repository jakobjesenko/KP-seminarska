// middleware/auth.js
// JWT avtentikacija z opcijsko LDAP podporo

const passport      = require('passport');
const { Strategy: JwtStrategy, ExtractJwt } = require('passport-jwt');
const LdapStrategy  = require('passport-ldapauth');
const jwt           = require('jsonwebtoken');
const bcrypt        = require('bcryptjs');
const { db, uporabniki } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '8h';
const USE_LDAP   = process.env.USE_LDAP === 'true';

// ============================================================
// Passport: JWT strategija
// ============================================================
passport.use(
  'jwt',
  new JwtStrategy(
    {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: JWT_SECRET,
    },
    (payload, done) => {
      // Payload vsebuje: { sub, username, vloga, iat, exp }
      return done(null, payload);
    }
  )
);

// ============================================================
// Passport: LDAP strategija (opcijsko)
// ============================================================
if (USE_LDAP) {
  passport.use(
    'ldapauth',
    new LdapStrategy({
      server: {
        url:            process.env.LDAP_URL    || 'ldap://ldap.fri.uni-lj.si',
        bindDN:         process.env.LDAP_BIND_DN || '',
        bindCredentials:process.env.LDAP_BIND_PASSWORD || '',
        searchBase:     process.env.LDAP_BASE_DN  || 'ou=osebe,o=fri',
        searchFilter:   '(uid={{username}})',
        searchAttributes: ['cn', 'uid', 'mail', 'memberOf'],
        tlsOptions:     { rejectUnauthorized: false }, // prilagodi za pravo CA
      },
      credentialsLookup: (req) => ({
        username: req.body?.username || req.body?.uporabnisko_ime,
        password: req.body?.geslo,
      }),
    })
  );
}

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

// ============================================================
// Lokalna avtentikacija (za testiranje brez LDAP)
// ============================================================
async function localAuth(username, password) {
  const user = uporabniki.findByUsername.get(username);
  if (!user) return null;
  const ok = await bcrypt.compare(password, user.geslo_hash);
  return ok ? { id: user.id, username: user.uporabnisko_ime, vloga: user.vloga } : null;
}

// ============================================================
// LDAP avtentikacija
// ============================================================
function ldapAuth(req, res, next) {
  return new Promise((resolve, reject) => {
    passport.authenticate('ldapauth', { session: false }, (err, user) => {
      if (err)   return reject(err);
      if (!user) return resolve(null);
      resolve({
        username: user.uid || user.cn,
        vloga:    'admin',          // LDAP admini = admini
        ldap:     true,
      });
    })(req, res, next);
  });
}

// ============================================================
// Ustvari JWT token
// ============================================================
function issueToken(user) {
  return jwt.sign(
    { sub: user.id || user.username, username: user.username, vloga: user.vloga },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
}

// ============================================================
// Middleware: zahteva veljavni JWT
// ============================================================
const requireAuth = passport.authenticate('jwt', { session: false });

// ============================================================
// Middleware: zahteva določeno vlogo
// ============================================================
function requireRole(...roles) {
  return [
    requireAuth,
    (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ napaka: 'Ni avtentikacije.' });
      }
      if (!roles.includes(req.user.vloga)) {
        return res.status(403).json({
          napaka: `Dostop zavrnjen. Zahtevana vloga: ${roles.join(' ali ')}.`,
        });
      }
      next();
    },
  ];
}

// ============================================================
// Middleware: neobvezna avtentikacija (ne zahteva tokena)
// ============================================================
const optionalAuth = (req, res, next) => {
  passport.authenticate('jwt', { session: false }, (err, user) => {
    if (user) req.user = user;
    next();
  })(req, res, next);
};

module.exports = {
  passport,
  requireAuth,
  requireRole,
  optionalAuth,
  localAuth,
  ldapAuth,
  issueToken,
  USE_LDAP,
};
