# Dockerfile
# Večstopenjska gradnja – manjša slika v produkciji

# ── 1. Stopnja: Odvisnosti ────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app

# better-sqlite3 zahteva native compile orodja
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci --omit=dev

# ── 2. Stopnja: Produkcijska slika ────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app

# Varnostno: zaganjaj kot neprivilegirani uporabnik
RUN addgroup -S kosilnice && adduser -S kosilnice -G kosilnice

COPY --from=deps /app/node_modules ./node_modules
COPY --chown=kosilnice:kosilnice . .

# Zagotovi mapo za bazo
RUN mkdir -p /app/data && chown kosilnice:kosilnice /app/data

USER kosilnice

EXPOSE 8080

ENV NODE_ENV=production
ENV PORT_HTTP=8080

# Graceful shutdown podpora
STOPSIGNAL SIGTERM

CMD ["node", "server.js"]
