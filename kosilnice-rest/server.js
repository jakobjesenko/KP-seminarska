// server.js
// Zagon strežnika: HTTP/1.1 (preusmeritev na HTTPS) + HTTP/2 + HTTPS (spdy)
//
//  node server.js
//
//  Okolje:
//    PORT_HTTP=8080    (privzeto)  – HTTP/1.1, preusmeritev → HTTPS
//    PORT_HTTPS=8443   (privzeto)  – HTTP/2 + TLS
//    SSL_KEY, SSL_CERT            – pot do certifikatov
//    NODE_ENV=production|development

require('dotenv').config();

const fs   = require('fs');
const path = require('path');
const http = require('http');
const app  = require('./app');

const PORT_HTTP  = parseInt(process.env.PORT_HTTP,  10) || 8080;
const PORT_HTTPS = parseInt(process.env.PORT_HTTPS, 10) || 8443;

const SSL_KEY  = process.env.SSL_KEY  || path.join(__dirname, 'certs', 'server.key');
const SSL_CERT = process.env.SSL_CERT || path.join(__dirname, 'certs', 'server.crt');

// ============================================================
// HTTP/1.1 strežnik – preusmeritev na HTTPS
// ============================================================
const httpServer = http.createServer((req, res) => {
  const host = (req.headers.host || '').split(':')[0];
  const dest = `https://${host}:${PORT_HTTPS}${req.url}`;
  res.writeHead(301, { Location: dest, 'Strict-Transport-Security': 'max-age=31536000' });
  res.end(`<a href="${dest}">Preusmeritev na HTTPS</a>`);
});

httpServer.listen(PORT_HTTP, () => {
  console.log(`✔  HTTP/1.1  → HTTPS preusmeritev na :${PORT_HTTP}`);
});

httpServer.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`✘  Vrata ${PORT_HTTP} so zasedena.`);
  } else {
    console.error('HTTP napaka:', err);
  }
});

// ============================================================
// HTTP/2 + HTTPS strežnik (spdy)
// ============================================================
let certsOK = false;
try {
  if (fs.existsSync(SSL_KEY) && fs.existsSync(SSL_CERT)) {
    certsOK = true;
  }
} catch (_) {}

if (certsOK) {
  const spdy = require('spdy');

  const sslOptions = {
    key:  fs.readFileSync(SSL_KEY),
    cert: fs.readFileSync(SSL_CERT),
    spdy: {
      protocols: ['h2', 'spdy/3.1', 'http/1.1'],
      plain: false,
    },
  };

  const httpsServer = spdy.createServer(sslOptions, app);

  httpsServer.listen(PORT_HTTPS, () => {
    console.log(`✔  HTTP/2 + HTTPS na :${PORT_HTTPS}  (TLS aktiven)`);
    console.log(`   https://localhost:${PORT_HTTPS}/`);
    console.log(`   Protokoli: h2, spdy/3.1, http/1.1`);
  });

  httpsServer.on('error', err => {
    if (err.code === 'EADDRINUSE') {
      console.error(`✘  Vrata ${PORT_HTTPS} so zasedena.`);
    } else {
      console.error('HTTPS napaka:', err);
    }
  });

  // Elegantno zapiranje
  process.on('SIGTERM', () => {
    console.log('SIGTERM – zapiram strežnik ...');
    httpsServer.close(() => {
      httpServer.close(() => {
        console.log('Strežnik zaustavljen.');
        process.exit(0);
      });
    });
  });

} else {
  // Certifikati ne obstajajo – zageni samo HTTP (za razvoj)
  console.warn('⚠  Certifikati niso najdeni – zaganjam samo HTTP strežnik (ni TLS).');
  console.warn(`   Generiraj certifikate z: npm run generate-certs`);
  console.warn(`   Ali: bash scripts/generate-certs.sh`);

  // V razvojnem načinu direktno poslužuj Express brez preusmeritve
  const devHttp = http.createServer(app);
  devHttp.listen(PORT_HTTP, () => {
    console.log(`✔  HTTP (dev) na :${PORT_HTTP}  http://localhost:${PORT_HTTP}/`);
  });
}

console.log(`\n🌿 Kosilnice REST API`);
console.log(`   Okolje: ${process.env.NODE_ENV || 'development'}`);
console.log(`   Baza:   ${process.env.DB_PATH || './data/kosilnice.db'}`);
console.log(`   LDAP:   ${process.env.USE_LDAP === 'true' ? 'DA' : 'NE (lokalna avtentikacija)'}\n`);
