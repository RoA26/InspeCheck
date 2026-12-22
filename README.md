# InspeCheck — Deploy con Docker + GHCR

> [!IMPORTANT]
> **Seguridad y Configuración de la VPS:**
> Para consultar la guía de seguridad, configuración de Nginx, cortafuegos y certificados SSL de Cloudflare en la VPS, lee el documento de [Seguridad VPS](SEGURIDAD-VPS.md).

## Estructura

- `Dockerfile` — multi-stage build (deps → builder → runner)
- `docker-compose.yml` (local) — build local + servicio `migrate`
- `docker-compose.vps.yml` (producción) — usa imagen de GHCR, sin build
- Imagen final (`runner`): ~292 MB (+ cliente de Postgres para backups)

---

## Dockerfile

```dockerfile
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
RUN npx prisma generate
RUN npm run build

# ---------- Etapa 3: runtime (liviana) ----------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Cliente de Postgres, necesario para pg_dump / pg_restore (módulo de backups),
# y fuente para los números del plano que se dibujan en el Excel de reportes
RUN apk add --no-cache postgresql17-client font-dejavu

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
```

`next.config.ts` requiere:

```ts
const nextConfig: NextConfig = {
  output: "standalone",
};
```

---

## docker-compose.yml (LOCAL — con build)

```yaml
name: inspecheck
services:
  postgres:
    image: postgres:17
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${PG_USER} -d ${PG_DATABASE}"]
      interval: 5s
      timeout: 5s
      retries: 10
    container_name: inspecheck-db
    restart: unless-stopped
    env_file:
      - .env
    environment:
      POSTGRES_USER: ${PG_USER}
      POSTGRES_PASSWORD: ${PG_PASSWORD}
      POSTGRES_DB: ${PG_DATABASE}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  migrate:
    build:
      context: .
      target: builder
    container_name: inspecheck-migrate
    env_file:
      - .env
    depends_on:
      postgres:
        condition: service_healthy
    command: sh -c "npx prisma migrate deploy && npx prisma db seed"
    restart: "no"

  nextjs:
    build:
      context: .
      target: runner
    container_name: inspecheck-app
    restart: unless-stopped
    depends_on:
      migrate:
        condition: service_completed_successfully
    env_file:
      - .env
    ports:
      - "3000:3000"
    command: ["node", "server.js"]
    volumes:
      - uploads_data:/app/uploads

volumes:
  postgres_data:
  uploads_data:

```

---

## docker-compose.yml (VPS / PRODUCCIÓN — sin build)

> **Nota:** En producción no hay servicio `migrate`, por lo que el seed no se ejecuta automáticamente. Para ejecutar el seed en VPS, corre manualmente:
>
> ```bash
> docker compose run --rm migrate sh -c "npx prisma migrate deploy && npx prisma db seed"
> ```
>
> O agrega un servicio `migrate` similar al de `docker-compose.yml` local.

```yaml
name: inspecheck
services:
  postgres:
    image: postgres:17
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${PG_USER} -d ${PG_DATABASE}"]
      interval: 5s
      timeout: 5s
      retries: 10
    container_name: inspecheck-db
    restart: unless-stopped
    env_file: [.env]
    environment:
      POSTGRES_USER: ${PG_USER}
      POSTGRES_PASSWORD: ${PG_PASSWORD}
      POSTGRES_DB: ${PG_DATABASE}
    ports:
      - "127.0.0.1:5432:5432" # Segura, solo accesible desde dentro de la VPS
    volumes:
      - postgres_data:/var/lib/postgresql/data

  nextjs:
    image: ghcr.io/roa26/inspecheck:latest
    container_name: inspecheck-app
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
    env_file: [.env]
    ports: ["3000:3000"]
    command: ["node", "server.js"]
    volumes:
      - uploads_data:/app/uploads

volumes:
  postgres_data:
  uploads_data:
```

---

## .env

Copia `.env.example` como `.env` y cambia todos los valores. Lo mínimo:

- `PG_*` y `DATABASE_URL`: credenciales de Postgres.
- `JWT_SECRET`: firma de las sesiones. Genera una con `openssl rand -base64 48`.
- `SEED_ADMIN_PASSWORD`, `SEED_USUARIO_PASSWORD`, `SEED_INGENIERO_PASSWORD`: claves de los usuarios iniciales (mínimo 8 caracteres). La semilla solo crea un usuario si todavía no existe y nunca borra datos, así que es seguro que corra en cada despliegue.
- `SEED_DEMO=1` crea equipos y ubicaciones de ejemplo en una base vacía.
- `COOKIE_SECURE=true` cuando la app se sirve por HTTPS.

Las contraseñas se guardan con hash (bcrypt). Las que vengan en texto plano de una base anterior se convierten solas la próxima vez que ese usuario inicia sesión.

**El `.env` no entra en la imagen** (está en `.dockerignore`). Docker Compose lo lee del directorio del `docker-compose.yml` y pasa las variables a cada servicio con `env_file`:
- En el VPS vive en `~/inspecheck/.env`.
- Sin él, la app no conecta con la base y rechaza todas las sesiones (401).
- En el VPS, `DATABASE_URL` debe apuntar al servicio (`@postgres:5432`), no a `localhost`.
- Si `JWT_SECRET` cambia, las contraseñas siguen valiendo; solo hay que volver a iniciar sesión.

> **`PG_HOST` es el único valor que cambia entre entornos:**
>
> - `npm run dev` en tu PC (Postgres corriendo en Docker aparte, expuesto en `5432:5432`) → `PG_HOST=localhost`
> - Todo corriendo dentro de Docker Compose (local o VPS) → `PG_HOST=postgres` (nombre del servicio en la red interna)

## .dockerignore

```
node_modules
.next
.git
npm-debug.log
.env
.env.*
README.md
.github
uploads
backups
referencias
```

`.env` y `.env.*` quedan fuera para que ningún secreto termine en la imagen publicada en GHCR: las variables llegan en tiempo de ejecución por `env_file`. `backups/` (volcados de la base) y `referencias/` (material de terceros) tampoco deben entrar. Para `prisma generate`, el Dockerfile usa un `DATABASE_URL` de relleno solo en ese paso del build.

---

## Build local + push a GHCR (desde VS Code / PowerShell)

```powershell
# Login (una sola vez, o cuando expire el token)
docker login ghcr.io -u roa26
# Password: pegar Personal Access Token (permisos write:packages, read:packages)

# Build (solo etapa runner, liviana)
docker build -t ghcr.io/roa26/inspecheck:latest --target runner .

# Push
docker push ghcr.io/roa26/inspecheck:latest
```

**Nota:** el path de la imagen debe ir en minúsculas (`roa26`), aunque el usuario real de GitHub tenga mayúsculas.

---

## Cómo enviar un cambio nuevo (flujo de actualización)

```powershell
# 1. Rebuild
docker build -t ghcr.io/roa26/inspecheck:latest --target runner .

# 2. Push
docker push ghcr.io/roa26/inspecheck:latest
```

Si hubo cambios de schema (Prisma), genera la migración local primero:

```powershell
npx prisma migrate dev --name descripcion_del_cambio
```

---

## Rebuild local — regla importante

- **`docker compose up`** (sin `--build`) → reutiliza las imágenes ya construidas tal cual estaban. Los cambios en el `Dockerfile` o en el código fuente **no se aplican**.
- **`docker compose up -d --build`** → reconstruye las imágenes antes de levantar. Úsalo siempre que modifiques Dockerfile, código, o dependencias.

```bash
docker compose up -d --build
```

El volumen de Postgres (`postgres_data`) nunca se toca con ninguna de las dos variantes — solo se pierde con `docker compose down -v`.

---

## Cómo actualizar el VPS con el cambio

```bash
cd ~/inspecheck
docker compose pull
docker compose up -d
```

Esto baja la imagen nueva y recrea solo `next-app`. **Postgres y su volumen no se tocan** — los datos existentes del cliente quedan intactos.

## Actualizar VPS (cambios en schema.prisma)

### Paso 1: En la VPS — Descargar la nueva versión

```bash
cd ~/inspecheck
docker compose pull
docker compose up -d
```

### Paso 2: Aplicar la migración en la base de datos 

> **Nota:** Aquí **NO** ejecutamos el `seed.ts` (solo `prisma migrate deploy`), garantizando que los datos reales cargados por los clientes no se sobrescriban.

`prisma migrate deploy` es idempotente: si no hay migraciones pendientes, no hace nada.

### Si hubo migraciones nuevas

#### Opción A: Túnel SSH (recomendada si no tienes el proyecto en la VPS)

**Terminal 1 — PC Local (mantener abierta):**

```powershell
ssh -L 5433:127.0.0.1:5432 root@IP_DEL_VPS
```

> _Ingresa tu contraseña y deja esta ventana abierta_.

**Terminal 2 — PC Local (raíz del proyecto):**

```powershell
# 1. Apuntar la conexión al túnel local
$env:DATABASE_URL="postgresql://USUARIO:CLAVE@localhost:5433/BASE"

# 2. Aplicar las migraciones pendientes
npx prisma migrate deploy

# 3. Correr el seed (solo si es la primera vez NO VOLVER A EJECUTAR)
npx prisma db seed
```

`prisma migrate deploy` es idempotente: si no hay migraciones pendientes, no hace nada.

---

## Despliegue del despiece (fase 4)

Desde la fase 4, los planos de despiece y las fotos de las piezas en falla viven en disco, en el volumen `uploads_data` (`/app/uploads` dentro del contenedor). La base solo guarda la ruta. Las imágenes que antes estaban en `public/diagramas` salieron del repositorio. La migración `20261221090000_despiece_por_modelo_con_marcadores` las referencia como `legado/destroyerDespiece.png` y `legado/prueba.png`, así que hay que copiarlas al volumen.

### 1. Respaldar la base

Antes de migrar, crea un respaldo con los comandos de [Verificar cliente de Postgres dentro del contenedor](#verificar-cliente-de-postgres-dentro-del-contenedor-access-a-postgres) (`pg_dump -Fc`) y cópialo a tu PC.

### 2. Reconstruir y subir la imagen

La imagen nueva instala `font-dejavu` (sin esa fuente, los números del plano no aparecen en el Excel) y trae `sharp` y `react-zoom-pan-pinch`. No sirve una imagen anterior: hay que reconstruirla.

```powershell
docker build -t ghcr.io/roa26/inspecheck:latest --target runner .
docker push ghcr.io/roa26/inspecheck:latest
```

### 3. Actualizar el VPS y aplicar la migración

```bash
cd ~/inspecheck
docker compose pull
docker compose up -d
```

Luego aplica la migración con `npx prisma migrate deploy` (ver [Si hubo migraciones nuevas](#si-hubo-migraciones-nuevas)). La migración convierte los datos de `DespieceCoordenadas` en planos y globos, verifica los conteos y aborta sin cambiar nada si alguno no cuadra.

### 4. Copiar `uploads/legado` al volumen

Las imágenes heredadas no están en git (`uploads/` está ignorado). Si no las tienes en tu copia local en `uploads/legado/`, recupéralas del historial:

```powershell
mkdir uploads/legado
git show d329753:public/diagramas/destroyerDespiece.png > uploads/legado/destroyerDespiece.png
git show d329753:public/diagramas/prueba.png > uploads/legado/prueba.png
```

> En PowerShell 5, `>` corrompe los archivos binarios. Usa Git Bash, o `cmd /c "git show d329753:public/diagramas/prueba.png > uploads\legado\prueba.png"`.

Súbelas al VPS y cópialas dentro del volumen a través del contenedor:

```bash
# Desde tu PC
scp -r uploads/legado root@IP_DEL_VPS:~/inspecheck/legado

# En el VPS
docker exec inspecheck-app mkdir -p /app/uploads/legado
docker cp ~/inspecheck/legado/. inspecheck-app:/app/uploads/legado/
docker exec inspecheck-app ls -l /app/uploads/legado
```

El volumen sobrevive a `docker compose pull` / `up -d`, así que este paso se hace una sola vez. Los planos que se suban después desde el editor quedan directamente en el volumen.

### 5. Verificar

- **Configuración › Tipos de equipo › (modelo) › Despiece:** el plano se ve con sus globos. Si aparece «imagen no encontrada», falta el archivo en el volumen.
- **Inspección:** los equipos de un modelo con plano muestran el despiece junto al checklist; los demás siguen igual.
- **Respaldos:** el JSON de **Usuario › Base de datos** incluye las imágenes de los planos, pero no las fotos de las fallas. Para conservar las fotos, respalda también el volumen `uploads_data`.

---

## Códigos de piezas y órdenes de compra (fase 6)

La migración `20261221170000_ordenes_compra` solo agrega tablas (`CatalogoCodigos`, `PiezaCodigo`, `OrdenCompra`, `OrdenCompraLinea`); no modifica las existentes. La imagen instala LibreOffice (`soffice`) para el PDF de la jornada: hay que reconstruirla.

### Despliegue: llevar la base local completa al VPS

En este despliegue, la base del VPS se reemplaza por la base local completa (`pg_dump` / `pg_restore`) y se copia la carpeta `uploads/` (planos, imágenes heredadas y fotos de fallas).

> **La restauración reemplaza todo lo que hay en el VPS**, incluidos los usuarios y sus contraseñas: quedan los de la base local. La base local viaja completa, con sus datos de prueba.

**1. En tu PC** (los comandos funcionan en fish y en bash). `postgres-db-SIGIC` es el contenedor de Postgres local; cámbialo si el tuyo tiene otro nombre.

```fish
docker exec postgres-db-SIGIC pg_dump -U inspecheck -Fc -d inspecheck -f /tmp/inspecheck-local.backup
docker cp postgres-db-SIGIC:/tmp/inspecheck-local.backup ./inspecheck-local.backup
tar czf uploads-local.tgz uploads
scp inspecheck-local.backup uploads-local.tgz root@IP_DEL_VPS:~/inspecheck/
```

**2. En el VPS, revisar el `.env` y respaldar lo que hay** antes de tocar nada. La imagen ya no trae `.env`, así que todas las variables salen de `~/inspecheck/.env`. El primer comando lista solo los nombres, sin los valores; deben aparecer `PG_USER`, `PG_PASSWORD`, `PG_DATABASE`, `DATABASE_URL` y `JWT_SECRET`. El segundo debe responder `1`:

```bash
cd ~/inspecheck
grep -o '^[A-Z_]*=' .env
grep -c '^DATABASE_URL=.*@postgres:5432/' .env
```

```bash
docker exec inspecheck-db pg_dump -U inspecheck -Fc -d inspecheck -f /tmp/vps-antes.backup
docker cp inspecheck-db:/tmp/vps-antes.backup ./vps-antes-$(date +%F).backup
docker run --rm -v inspecheck_uploads_data:/u -v "$PWD":/b alpine tar czf /b/uploads-vps-antes-$(date +%F).tgz -C /u .
```

**3. Imagen nueva y restauración de la base.** La app se detiene mientras se restaura. La restauración va en una sola transacción: borra el esquema y carga el volcado, y si algo falla no cambia nada.

```bash
docker compose pull
docker compose up -d
docker compose stop nextjs
docker cp inspecheck-local.backup inspecheck-db:/tmp/inspecheck-local.backup
docker exec inspecheck-db sh -c "( echo 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'; pg_restore --no-owner -f - /tmp/inspecheck-local.backup ) | psql -U inspecheck -d inspecheck --single-transaction -v ON_ERROR_STOP=1 -q"
docker compose start nextjs
```

La base local ya trae todas las migraciones aplicadas, así que no hace falta `prisma migrate deploy`. Si lo corres, debe responder que no hay migraciones pendientes.

**4. Planos y fotos al volumen:**

```bash
mkdir -p uploads-local
tar xzf uploads-local.tgz -C uploads-local
docker cp uploads-local/uploads/. inspecheck-app:/app/uploads/
docker exec inspecheck-app ls /app/uploads
```

**5. Verificar.** Corre esta consulta en el VPS y en tu PC (con `postgres-db-SIGIC` en vez de `inspecheck-db`). Los conteos de todas las tablas deben ser iguales:

```bash
docker exec inspecheck-db psql -U inspecheck -d inspecheck -At -c "select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1"
```

Luego, en la app:
- Entra con un usuario de la base local.
- Abre el reporte de una jornada y descarga el Excel y el PDF. El PDF prueba que LibreOffice está en la imagen.
- Revisa que el despiece muestre los planos y que las órdenes de compra estén.

Si algo sale mal, vuelve al estado anterior: copia `vps-antes-<fecha>.backup` al contenedor con `docker cp`, repite el comando de restauración del paso 3 con ese archivo y extrae `uploads-vps-antes-<fecha>.tgz` en el volumen.

### Cargar los códigos del cliente

1. **Configuración › Códigos** (solo admin): crear el catálogo `Argos (Martin)`, de tipo cliente. Es el que las órdenes usan por defecto.
2. **Importar códigos:** subir el Excel con la hoja `Importar_InspeCheck` (o la plantilla vacía del botón **Plantilla**).
   - Asignar a mano los modelos cuyo nombre no coincide (por ejemplo, `Destroyer (válvula)` → `DESTROY`).
   - La vista previa separa nuevas, actualizaciones, sin cambios y no emparejadas. Las no emparejadas se pueden descargar en Excel; la importación nunca crea piezas.
   - `sin_poliway` entra como **Revisar**. Todo se guarda en una sola transacción.
3. Los códigos también se editan a mano en la ficha de cada pieza del despiece.

### Órdenes de compra

- **Órdenes** en el menú: admin e ingeniero crean, editan y emiten; el usuario solo consulta.
- Una orden nace vacía o desde una jornada con piezas en falla (una línea por pieza; la cantidad es el número de equipos en que falló, ajustable antes de guardar).
- En borrador, los datos de las piezas y los códigos se leen en vivo. Al **emitir**, quedan congelados. **Anular** pide motivo; **Duplicar** crea un borrador nuevo.
- Sin precios: solo pieza, códigos y cantidad. Si falta el código aparece «sin código»; si está por revisar o es dudoso, un aviso.
- **Excel** e **Imprimir / PDF** tienen el mismo formato. El PDF se genera desde el diálogo de impresión del navegador.
- El respaldo JSON incluye catálogos, códigos y órdenes.

---

## Pantallas en teléfono y tablet (fase 7)

Todas las pantallas funcionan desde 390 px de ancho. No hay cambios en la base de datos.

| Ancho | Menú | Abajo | Tablas | Diálogos |
|---|---|---|---|---|
| < 640 px (teléfono) | Cajón con la hamburguesa | Accesos rápidos | Tarjetas (o desplazamiento lateral) | Pantalla completa |
| 640–767 px | Cajón | Accesos rápidos | Tarjetas | Ventana centrada |
| 768–1023 px (tablet) | Cajón | Pie de página | Tabla | Ventana centrada |
| ≥ 1024 px (escritorio) | Menú lateral contraíble | Pie de página | Tabla | Ventana centrada |

- **Menú**: `app/components/navegacion.tsx` es la única lista de entradas, con los roles que ven cada una (los mismos de `middleware.ts`). La usan el menú lateral, el cajón (`CajonMenu.tsx`) y la barra inferior (`BarraInferior.tsx`). Una entrada nueva se agrega solo ahí.
- **Accesos rápidos**: Inspección (abre la vista móvil de inspección), Órdenes y Reportes. El ingeniero ve solo Órdenes y Reportes.
- **Vista móvil** (`/movil`): se conserva. La hamburguesa del inicio móvil y la de la pantalla de inicio de la inspección abren el mismo cajón, con una entrada para volver. Con una jornada abierta, la cabecera mantiene el botón de inicio, que pide pausar.
- **Diálogos**: `app/components/Dialogo.tsx` con `CuerpoDialogo` (lo que se desplaza) y `PieDialogo` (botones fijos). Esc cierra el de arriba.
- **Tablas densas**: `TablaDesplazable.tsx` las desplaza dentro de su caja, con un degradado que avisa que hay más columnas.
- **Barras fijas abajo** (guardar cambios): con la clase `sobre-barra-inferior` quedan sobre los accesos rápidos en el teléfono.
- Una tabla ancha nunca debe ensanchar la página: la columna del contenido lleva `min-w-0`, y un contenedor con `mx-auto` necesita `w-full`.

---

## Fichas PDF y logos (fase 8)

### Despliegue

Una migración nueva (`20261221230000_logos`) solo crea la tabla `Logo`. Se aplica igual que las anteriores (`prisma migrate deploy`), con su respaldo previo. Los logos se guardan en `uploads/logos`, dentro del volumen de uploads, y entran en el respaldo JSON. No hay paquetes nuevos en el sistema: las fichas usan la fuente DejaVu que la imagen ya trae (`font-dejavu`).

### Logos

- **Configuración › Logo de la empresa** (solo admin): hasta 3 logos, PNG o SVG de hasta 2 MB. Se arrastran a la zona punteada o se eligen con un clic; cada uno tiene **Cambiar logo**, **Quitar logo**, nombre y orden.
- En todos los documentos van en una franja arriba: **el último a la derecha y los demás a la izquierda**, en orden (por ejemplo empresa, proveedor y cliente). La vista previa «Así se ve en un documento» lo muestra.
- Al subir un SVG se guarda también una copia PNG; Excel y PDF usan esa copia.
- Sin logos, los documentos quedan como antes.

### Fichas PDF (pdfkit)

| Ficha | Dónde | Ruta |
|---|---|---|
| De modelo | **Ficha PDF** en cada modelo de Tipos de equipo | `GET /api/modelos/[id]/ficha` |
| De equipo | **Imprimir ficha (PDF)** en el detalle del equipo; tarjeta **Fichas de equipos** en el inicio móvil | `GET /api/equipos/[id]/ficha` |

- **Modelo**: logos, datos del modelo y una tabla con todas sus piezas: número, cantidad, SKU Poliway y el código de cada catálogo de cliente, con «Dudoso» y «Revisar» marcados. Al final, cada plano a página completa (horizontal si es ancho) con los marcadores numerados.
- **Equipo**: lo mismo, más los datos del equipo, la fecha de la última inspección, las últimas 10 inspecciones con fallas y los últimos 10 mantenimientos. Las piezas en falla salen en rojo en la tabla y en el plano: son las marcadas en la última inspección que no tuvieron un mantenimiento después.
- **Cantidad**: el modelo no guarda cantidades, así que es el número de veces que la pieza aparece marcada en los planos (1 si no está marcada).
- Las ven los tres roles y se abren en el navegador.
- Se generan de a una por vez; en el VPS cada ficha tarda menos de un segundo.

### Pie de todos los documentos

- **Fichas**: «Generado con InspeCheck» con el logo de la app, y «Página X de Y · fecha» (hora de Colombia).
- **Excel de jornada y de órdenes**: el logo de la app con «Generado con InspeCheck · fecha» al final de cada hoja, y «Página X de Y · fecha» en el pie de impresión (sale también en el PDF de la jornada). Con logos, el formato del checklist baja una fila.
- **Vista para imprimir de la orden**: el pie va en el margen de cada página (Chrome y Edge).

### LibreOffice en cola

El PDF de la jornada se sigue convirtiendo con LibreOffice, pero de a una conversión por vez (`lib/libreoffice.ts`). Cada conversión usa un perfil temporal propio y tiene un límite de 2 minutos. Si hay más de 6 esperando, se pide reintentar en un momento.

---

## Mejoras de uso (fase 8b)

### Despliegue

Una migración nueva (`20261222090000_equipo_no_aplica`) agrega a `Inspecciones` dos columnas con valor por defecto (`noAplica`, `motivoNoAplica`). No cambia filas existentes. Se aplica como las anteriores (`prisma migrate deploy`), con su respaldo previo. No hay paquetes nuevos.

### Ubicaciones

- El detalle de cada ubicación lista sus equipos en el orden del recorrido: código, modelo, serie, estado y fecha de la última inspección válida. En el teléfono salen como tarjetas.
- Cada equipo enlaza a su detalle en Equipos (`/equipos?equipo=ID` abre ese equipo).
- La tabla de ubicaciones muestra cuántos equipos tiene cada una (todos, también los inactivos).

### Inspección: selección libre y «no aplica»

- Arriba de la inspección hay un selector desplegable con buscador (código, modelo o serie) y filtros por estado: **pendiente**, **en curso** (autoguardado a medias), **completo** y **N/A**. Con él se salta a cualquier equipo; la lupa de la ficha abre el mismo selector.
- **Siguiente** guarda el equipo y lleva al próximo que falte en el orden del recorrido. Si los que faltan quedaron atrás, vuelve al principio y lo avisa. Sin ninguno pendiente, pasa al cierre.
- **No aplica** marca el equipo con un motivo obligatorio (fuera de servicio, sin acceso…):
  - Cuenta como resuelto para finalizar, pero **no como inspección**: no entra en el dashboard, el historial ni el Excel. En Reportes sale como «No aplica» con su motivo.
  - Lo ya respondido se conserva. Si después se responde el checklist, la marca se quita sola; también hay un botón **Quitar «no aplica»**.
- **Finalizar** queda deshabilitado mientras falten equipos y dice cuántos («Finalizar · faltan 3»). El servidor también lo exige: si falta alguno responde 409 con la lista.
- El autoguardado, pausar y retomar siguen igual. Antes de marcar «no aplica» se envía lo pendiente del dispositivo, así que hace falta conexión para marcarlo.

### Reportes: Ver PDF

Junto a **Excel** está **Ver PDF**, que abre el PDF de la jornada en el visor del navegador, en una pestaña nueva. Es la misma conversión con LibreOffice, en la misma cola (`GET /api/reportes/inspeccion/[id]/pdf?ver=1`). Si la cola está llena o la conversión falla, la pestaña muestra el motivo y un botón para reintentar.

---

## Setup de un VPS nuevo (desde cero)

### 1. Verificar recursos

```bash
df -h      # disco
free -h    # RAM
cat /etc/os-release   # distro
```

### 2. Crear swap (recomendado si RAM ≤ 1-2 GB)

```bash
sudo fallocate -l 1G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 3. Instalar Docker (Ubuntu 24.04 LTS)

```bash
# Limpiar instalaciones previas o repositorios antiguos/conflictivos
sudo apt-get remove -y docker docker-engine docker.io containerd runc 2>/dev/null
sudo rm -f /etc/apt/sources.list.d/docker.list /etc/apt/sources.list.d/docker.sources /etc/apt/keyrings/docker.asc

# Dependencias previas
sudo apt-get update
sudo apt-get install -y ca-certificates curl

# Clave GPG oficial de Docker
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

# Configurar repositorio con formato moderno deb822 (estándar oficial para Ubuntu 24.04 Noble)
sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

# Actualizar e instalar Docker Engine y Compose Plugin oficial
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Verificar instalación
docker --version
docker compose version
sudo docker run hello-world
```

Si no usas `root`, agrega tu usuario al grupo docker:

```bash
sudo usermod -aG docker $USER
# cerrar sesión SSH y volver a entrar
```

### 4. Preparar proyecto

```bash
mkdir ~/inspecheck && cd ~/inspecheck
nano docker-compose.yml   # versión VPS (sin build)
nano .env                 # PG_HOST=postgres + variables reales del cliente
```

### 5. Login a GHCR y levantar

```bash
docker login ghcr.io -u roa26
# Password: Personal Access Token

docker compose up -d
```

### 6. Migrar + seed inicial
Dado que la base de datos se crea vacia, debemos cargar las migraciones y el seed.ts

#### Opción A: Túnel SSH (recomendada si no tienes el proyecto en la VPS)

**Terminal 1 — PC Local (mantener abierta):**

```powershell
ssh -L 5433:127.0.0.1:5432 root@IP_DEL_VPS
```

> _Ingresa tu contraseña y deja esta ventana abierta_.

**Terminal 2 — PC Local (raíz del proyecto):**

```powershell
# 1. Apuntar la conexión al túnel local
$env:DATABASE_URL="postgresql://USUARIO:CLAVE@localhost:5433/BASE"

# 2. Aplicar las migraciones pendientes
npx prisma migrate deploy

# 3. Correr el seed (solo si es la primera vez NO VOLVER A EJECUTAR)
npx prisma db seed
```

### Comandos Docker de uso frecuente

```bash
docker compose up -d              # levantar
docker compose up -d --build      # levantar reconstruyendo imágenes (tras cambios de código/Dockerfile)
docker compose logs -f            # logs en tiempo real
docker exec -it inspecheck-db psql -U inspecheck -d inspecheck   # acceso directo a la BD
docker compose down               # Detiene y elimina los contenedores pero no los datos
docker compose down -v            # Borra contenedores Y volumen (solo reset local)
```

### Verificar cliente de Postgres dentro del contenedor (Access a postgres)

```bash
# 1. Crear el respaldo dentro del contenedor
docker exec inspecheck-db pg_dump -U inspecheck -Fc -d inspecheck -f /tmp/inspecheck.backup

# 2. Copiar el respaldo del contenedor a tu PC
docker cp inspecheck-db:/tmp/inspecheck.backup ./inspecheck.backup

# 3. Copiar un respaldo desde tu PC al contenedor (para restaurar)
docker cp ./inspecheck.backup inspecheck-db:/tmp/inspecheck.backup

# 4. Restaurar desde el respaldo
docker exec inspecheck-db pg_restore -U inspecheck -d inspecheck --clean --if-exists /tmp/inspecheck.backup
```

---

## Monitoreo de recursos

```bash
docker stats --no-stream     # RAM/CPU por contenedor
free -h                      # RAM y swap del sistema
df -h                        # disco del sistema
docker system df             # espacio usado por Docker
curl -I http://localhost:3000   # verificar que la app responde
docker compose ps             # contenedores corriendo
docker container prune        # limpiar contenedores detenidos (no borra datos)
docker logs next-app          # Muestra los logs de next
docker logs postgres-db       # Muestra los logs de postgres
```

---

## Notas clave

- Actualizar la imagen de `next-app` **nunca borra la base de datos** — el volumen `postgres_data` es independiente y persiste entre despliegues.
- Solo se pierden datos si corres `docker compose down -v` explícitamente, o escribes una migración/seed que borra tablas/columnas (verificar que el seed use `upsert` o chequeo de existencia, no `deleteMany` + recreate).
- La misma imagen sirve para todos los clientes — lo único que cambia por cliente es el `.env`.
- Con recursos ajustados (1 GB RAM / 10 GB disco), **nunca construir la imagen en el VPS** — siempre build local y `pull` en el servidor.
- Cambios en Dockerfile o código requieren `--build` para reflejarse; sin esa bandera, Docker reutiliza la imagen vieja silenciosamente.
