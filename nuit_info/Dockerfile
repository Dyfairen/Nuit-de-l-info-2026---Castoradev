# syntax=docker/dockerfile:1
# check=skip=SecretsUsedInArgOrEnv

# ---------- Stage 1 : build du frontend ----------
FROM node:24-alpine AS build
WORKDIR /app

# Installation des dépendances (couche mise en cache tant que le lockfile ne change pas)
COPY package.json package-lock.json ./
RUN npm ci

# Variables optionnelles injectées en CI (sans valeur par défaut pour ne pas écraser .env en local)
ARG VITE_BASE_PATH
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_STORAGE_BUCKET
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_APPCHECK_SITE_KEY
ARG VITE_API_URL
ARG VITE_SITE_URL

# Build de production + pré-compression gzip -9 des fichiers texte/fonts/JS/CSS
COPY . .
RUN npm run build && \
    find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.ttf' -o -name '*.json' \) -exec gzip -9 {} +

# ---------- Stage 2 : compilation du micro-serveur HTTP statique (musl + zlib) ----------
FROM alpine:3.21 AS server-build
WORKDIR /src

RUN apk add --no-cache gcc musl-dev zlib-dev zlib-static
COPY docker/server.c .
RUN gcc -std=c11 -Os -Wall -Wextra -Werror -static server.c -lz -lpthread -o /server && \
    strip --strip-all /server

# ---------- Stage 3 : image finale ultra-minimale (~2,3 Mo sur disque, 100 % hors-ligne) ----------
FROM scratch AS serve

COPY --from=server-build /server /server
COPY --from=build /app/dist /www

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["/server", "--healthcheck"]

ENTRYPOINT ["/server"]
