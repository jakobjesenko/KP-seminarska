# 🌿 Kosilnice REST API

REST storitev za upravljanje **lastnikov kosilnic** in **kosilnic**.

## Funkcionalnosti

| Funkcija | Podprto |
|---|---|
| HTTP/1.1 | ✅ |
| HTTP/2 (h2) | ✅ (spdy + Nginx) |
| TLS/SSL | ✅ (samo-podpisani ali Let's Encrypt) |
| Content negotiation | ✅ JSON, XML, HTML, text/plain |
| Avtentikacija | ✅ JWT (+ opcijsko LDAP) |
| Zaščitene operacije | ✅ POST, PUT, PATCH, DELETE |
| Baza podatkov | ✅ SQLite (WAL, foreign keys) |
| High Availability | ✅ 2× Node.js + Nginx LB (Docker) |
| HTTP/3 (QUIC) | 🔧 Pripravljeno (odkomentiraj v nginx.conf) |

---

## Zagon

### 1. Namestitev odvisnosti
```bash
git clone <repo>
cd kosilnice-rest
npm install
cp .env.example .env
# Uredi .env (nastavi JWT_SECRET!)
```

### 2. Generiranje certifikatov
```bash
npm run generate-certs         # ali: bash scripts/generate-certs.sh
# Uvozi certs/ca.crt v brskalnik (zaupanje samo-podpisanemu CA)
```

### 3. Napolni bazo s testnimi podatki
```bash
npm run seed
```

### 4. Zagon (razvoj)
```bash
npm run dev           # nodemon + samo HTTP (brez TLS)
# ali
npm start             # Produkcija: HTTP preusmeritev + HTTPS/HTTP2
```

### 5. Zagon z Dockerjem (visoka razpoložljivost)
```bash
docker-compose up -d --build
# 2 Node.js instanci + Nginx (https://localhost)
```

---

## API Dokumentacija

### Baza URL
```
http://localhost:8080/api      (razvoj brez TLS)
https://localhost:8443/api     (TLS + HTTP/2 direktno)
https://localhost/api          (prek Nginx)
```

### Pogajanje o vsebini (Content Negotiation)
Nastavi `Accept` glavo:

| Accept | Format |
|---|---|
| `application/json` | JSON (privzeto) |
| `application/xml` | XML |
| `text/html` | HTML stran |
| `text/plain` | Niz JSON |

---

## Viri (Resources)

### 🧑 Lastniki `/api/lastniki`

| Metoda | Pot | Zaščita | Opis |
|---|---|---|---|
| GET | `/api/lastniki` | Javno | Seznam vseh lastnikov |
| GET | `/api/lastniki/:id` | Javno | Posamezni lastnik |
| GET | `/api/lastniki/:id/kosilnice` | Javno | Kosilnice tega lastnika |
| POST | `/api/lastniki` | 🔒 JWT | Ustvari lastnika |
| PUT | `/api/lastniki/:id` | 🔒 JWT | Posodobi lastnika (celoten) |
| PATCH | `/api/lastniki/:id` | 🔒 JWT | Delna posodobitev |
| DELETE | `/api/lastniki/:id` | 🔒 JWT | Izbriši lastnika |

**Lastnik – polja:**
```json
{
  "ime":     "Janez",
  "priimek": "Novak",
  "email":   "janez@email.si",
  "telefon": "040 123 456",
  "naslov":  "Cvetna 1, 1000 Ljubljana"
}
```

---

### 🌿 Kosilnice `/api/kosilnice`

| Metoda | Pot | Zaščita | Opis |
|---|---|---|---|
| GET | `/api/kosilnice` | Javno | Seznam vseh kosilnic |
| GET | `/api/kosilnice?vrsta=robotska` | Javno | Filtriraj po tipu |
| GET | `/api/kosilnice?status=aktivna` | Javno | Filtriraj po statusu |
| GET | `/api/kosilnice/:id` | Javno | Posamezna kosilnica |
| POST | `/api/kosilnice` | 🔒 JWT | Ustvari kosilnico |
| PUT | `/api/kosilnice/:id` | 🔒 JWT | Posodobi (celoten) |
| PATCH | `/api/kosilnice/:id` | 🔒 JWT | Delna posodobitev |
| DELETE | `/api/kosilnice/:id` | 🔒 JWT | Izbriši |

**Kosilnica – polja:**
```json
{
  "lastnik_id": 1,
  "znamka":     "Honda",
  "model":      "HRX476QX",
  "letnik":     2021,
  "vrsta":      "motorna",
  "status":     "aktivna",
  "opis":       "Samohodna motorna kosilnica"
}
```

Veljavne vrednosti `vrsta`: `ročna`, `motorna`, `robotska`, `traktorska`  
Veljavne vrednosti `status`: `aktivna`, `v_servisu`, `neaktivna`

---

### 🔐 Avtentikacija `/api/auth`

#### Prijava (pridobi JWT)
```bash
POST /api/auth/login
Content-Type: application/json

{ "username": "admin", "geslo": "admin123" }
```

Odgovor:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "uporabnik": { "username": "admin", "vloga": "admin" },
  "poteceZa": "8h"
}
```

#### Uporaba tokena
```bash
Authorization: Bearer <token>
```

#### Registracija (samo v razvoju)
```bash
POST /api/auth/register
{ "username": "nov", "geslo": "geslo123", "vloga": "urednik" }
```

---

## Primeri

### curl – JSON
```bash
# Javno branje
curl https://localhost:8443/api/lastniki -k

# Z JWT zaščito – ustvari lastnika
TOKEN=$(curl -sk -X POST https://localhost:8443/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","geslo":"admin123"}' | \
  python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -sk -X POST https://localhost:8443/api/lastniki \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"ime":"Luka","priimek":"Horvat","email":"luka@test.si"}'
```

### curl – XML
```bash
curl https://localhost:8443/api/lastniki \
  -H "Accept: application/xml" -k
```

### curl – HTML
```bash
curl https://localhost:8443/api/kosilnice \
  -H "Accept: text/html" -k
```

---

## LDAP Konfiguracija (opcijsko)

Nastavi v `.env`:
```
USE_LDAP=true
LDAP_URL=ldap://ldap.fri.uni-lj.si
LDAP_BASE_DN=ou=osebe,o=fri
```

Ob prijavi se bo sistem najprej preizkusil na LDAP, ob napaki pa na lokalni bazi.

---

## Arhitektura (visoka razpoložljivost)

```
Internet → Nginx (TLS, HTTP/2, port 443)
              ├── app1 (Node.js :8080)  ─┐
              └── app2 (Node.js :8080)  ─┴─ Skupni SQLite (WAL)
```

- **Nginx**: TLS termination, HTTP/2, load balancing (least_conn)
- **2× Node.js**: Procesira zahtevke, brez stanja (JWT)
- **SQLite WAL**: Omogoča hkratno branje iz več procesov

---

## Testni računi
| Uporabnik | Geslo | Vloga |
|---|---|---|
| admin | admin123 | admin |
| urednik | urednik123 | urednik |
