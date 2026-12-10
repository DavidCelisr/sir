# Imagen única del SIR: el backend (Express + Prisma) entrega también el frontend compilado (React).
# Se construye desde la RAÍZ del repositorio.

# --- Etapa 1: compilar el frontend ---
FROM node:22-bookworm-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Etapa 2: backend + frontend compilado ---
FROM node:22-bookworm-slim
# Prisma necesita OpenSSL para hablar con PostgreSQL
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
# Se instalan también las dependencias de desarrollo: el comando «prisma» (migraciones) vive ahí
RUN npm ci
COPY backend/ ./
# prisma.config exige DATABASE_URL incluso para generar el cliente; «generate» no se conecta,
# así que basta un valor de relleno solo en este paso (la real la pone Railway al arrancar)
RUN DATABASE_URL="postgresql://relleno:relleno@localhost:5432/relleno" npx prisma generate
# El backend busca la página en ../frontend/dist (ver src/lib/servirFrontend.js)
COPY --from=frontend /app/frontend/dist /app/frontend/dist
ENV NODE_ENV=production
USER node
# Railway define PORT; el servidor la lee (src/index.js)
CMD ["node", "src/index.js"]
