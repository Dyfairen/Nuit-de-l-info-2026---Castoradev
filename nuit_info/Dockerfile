# syntax=docker/dockerfile:1

# ---------- Stage 1 : build ----------
FROM node:24-alpine AS build
WORKDIR /app

# Installation des dépendances (couche mise en cache tant que le lockfile ne change pas)
COPY package.json package-lock.json ./
RUN npm ci

# Build de production (tsc -b && vite build)
COPY . .
RUN npm run build

# ---------- Stage 2 : serve ----------
FROM nginx:alpine AS serve

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
