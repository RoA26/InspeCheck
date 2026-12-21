# ---------- Etapa 1: dependencias ----------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

# ---------- Etapa 2: build (tiene node_modules completo, incluido prisma CLI) ----------
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# prisma.config.ts exige DATABASE_URL, pero generar el cliente no se conecta a
# la base: se da un valor de relleno solo para este comando. La URL real llega
# en tiempo de ejecución por env_file (el .env no entra en la imagen).
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npx prisma generate
RUN npm run build

# ---------- Etapa 3: runtime (liviana, sin CLI de prisma) ----------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Cliente de Postgres para pg_dump / pg_restore; fuente para los números del
# plano que se dibujan en el Excel de reportes; LibreOffice (soffice) para
# convertir el Excel de la jornada a PDF. En Alpine, libreoffice-calc solo no
# arranca (RuntimeException de UNO): necesita también libreoffice-writer.
RUN apk add --no-cache postgresql17-client font-dejavu libreoffice-calc libreoffice-writer

#Copiar el esquema de primsa y las migraciones
COPY --from=builder /app/prisma ./prisma

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000
CMD ["node", "server.js"]