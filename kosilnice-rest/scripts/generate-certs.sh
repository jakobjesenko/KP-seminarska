#!/usr/bin/env bash
# scripts/generate-certs.sh
# Generira samo-podpisane SSL certifikate za razvoj
# Za produkcijo uporabi certbot / Let's Encrypt ali veljavni CA.

set -e

CERT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/certs"
mkdir -p "$CERT_DIR"

DAYS=825           # Maksimalno za macOS Keychain
KEY_SIZE=4096
DOMAIN="${1:-localhost}"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Generiranje SSL certifikata"
echo "  Domena : $DOMAIN"
echo "  Mapa   : $CERT_DIR"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 1. Zasebni ključ CA
openssl genrsa -out "$CERT_DIR/ca.key" "$KEY_SIZE" 2>/dev/null

# 2. CA certifikat
openssl req -new -x509 -days "$DAYS" \
  -key "$CERT_DIR/ca.key" \
  -out "$CERT_DIR/ca.crt" \
  -subj "/C=SI/ST=Ljubljana/O=KosilniceCA/CN=KosilniceCA" \
  2>/dev/null

# 3. Zasebni ključ strežnika
openssl genrsa -out "$CERT_DIR/server.key" "$KEY_SIZE" 2>/dev/null

# 4. CSR za strežnik
openssl req -new \
  -key "$CERT_DIR/server.key" \
  -out "$CERT_DIR/server.csr" \
  -subj "/C=SI/ST=Ljubljana/O=Kosilnice/CN=$DOMAIN" \
  2>/dev/null

# 5. Razširitve za SAN (Subject Alternative Names)
cat > "$CERT_DIR/v3.ext" <<EOF
authorityKeyIdentifier=keyid,issuer
basicConstraints=CA:FALSE
keyUsage = digitalSignature, nonRepudiation, keyEncipherment, dataEncipherment
subjectAltName = @alt_names

[alt_names]
DNS.1 = $DOMAIN
DNS.2 = www.$DOMAIN
DNS.3 = *.kosilnice.local
IP.1  = 127.0.0.1
IP.2  = ::1
EOF

# 6. Podpiši certifikat
openssl x509 -req -days "$DAYS" \
  -in  "$CERT_DIR/server.csr" \
  -CA  "$CERT_DIR/ca.crt" \
  -CAkey "$CERT_DIR/ca.key" \
  -CAcreateserial \
  -out "$CERT_DIR/server.crt" \
  -extfile "$CERT_DIR/v3.ext" \
  2>/dev/null

# Počisti začasne datoteke
rm -f "$CERT_DIR/server.csr" "$CERT_DIR/v3.ext"

echo ""
echo "✔  Certifikati ustvarjeni:"
echo "   $CERT_DIR/server.key  (zasebni ključ)"
echo "   $CERT_DIR/server.crt  (certifikat)"
echo "   $CERT_DIR/ca.crt      (CA certifikat)"
echo ""
echo "📌 Za zaupanje certifikatu v brskalnik uvozi:"
echo "   $CERT_DIR/ca.crt"
echo ""
echo "📌 Za produkcijo VEDNO uporabi Let's Encrypt:"
echo "   certbot certonly --standalone -d $DOMAIN"
echo "   in nastavi SSL_KEY / SSL_CERT v .env"
