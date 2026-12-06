# Migración a arquitectura monolito (sin Supabase)

Rama `poolsar_monolitic`. Este documento explica **qué cambió, por qué, cómo se verificó y qué falta**.
El modelo operativo es el de Zeit (monorepo pnpm, un Dockerfile por app con `turbo prune`, Postgres y Redis planos,
auth propia, despliegue con rollback), adaptado a lo que Poolsar necesita y Zeit no tiene: tiempo real, clientes
móviles y PostGIS.

---

## 1. Qué reemplaza a qué

| Antes (Supabase self-hosted) | Ahora | Dónde |
|---|---|---|
| `supabase/postgres` 15 | `postgis/postgis:16-3.5` plano | `docker-compose.yml`, `infra/docker/docker-compose.prod.yml` |
| PostgREST (HTTP) | SQL directo con `pg`, **misma interfaz** (`from().select().eq()…`, `rpc()`) | `apps/api/src/common/supabase-rest.client.ts` |
| GoTrue (auth) | Credenciales propias + JWT HS256 + refresh rotativo | `apps/api/src/modules/auth/` · migración `020` |
| Supabase Realtime | `LISTEN/NOTIFY` → Socket.IO con salas autorizadas | `apps/api/src/modules/realtime/` · migración `023` · `packages/realtime` |
| Supabase Storage / `minio-setup` | La API crea los buckets al arrancar; MinIO o S3 | `apps/api/src/modules/storage/` |
| Valkey | Redis 7 (BullMQ/Bull y sesiones del bot de WhatsApp) | compose |
| Studio, postgres-meta | — (usa `psql`/cualquier cliente) | |
| Acceso directo de apps a la BD con la *anon key* | Todo pasa por la API | `GET /sos`, `/notificaciones`, `POST /rides/:id/ubicacion` |
| Caddy + compose "prod" incompleto | Caddy + compose completo, 1 contenedor por app | `infra/docker/` |

```
Internet ─► Caddy (HTTPS) ─┬─► api:4001        (REST + WebSocket /api/v1/realtime)
                           ├─► web-admin:3010  ─┐
                           ├─► web-policia:3020 ├─ rewrite /api/v1/* → api:4001 (red interna)
                           ├─► web-empresa:3030 ┘
                           ├─► minio:9000      (subidas/descargas con URL firmada)
                           └─► ntfy:80
api ─► postgres (PostGIS) · redis · minio · influxdb · ntfy
```

**Por qué una fachada con la interfaz de PostgREST y no reescribir a Prisma:** los 16 módulos hacían más de 200 llamadas
`supabase.from(...)`. Cambiar el motor debajo mantuvo todos los módulos intactos y el riesgo bajo. Además el
`schema.prisma` estaba desactualizado (p. ej. la tabla `pagos`), así que migrar a Prisma exige primero un
`prisma db pull`. Se puede hacer módulo por módulo después; la fachada serializa igual que PostgREST (`json_agg`),
resuelve embeds por claves foráneas (alias, pista `tabla!columna`, 1-1/N-1/1-N) y conserva el SQLSTATE en `error.code`.

---

## 2. Cómo se verificó

* **137 tests** en 12 suites (`pnpm test:integration`), contra Postgres, Redis y MinIO **reales**; 5/5 corridas
  consecutivas en verde. Incluyen un barrido que ejecuta **todos** los `select()` literales del código contra el esquema.
* Stack de producción levantado completo con Docker: Caddy HTTPS → API/paneles, migraciones desde una BD vacía,
  creación del primer admin, login por el rewrite interno, WebSocket por `wss`, subida firmada y lectura
  pública/privada de MinIO.
* `deploy.sh` probado en un clon aislado: despliegue desde cero y **rollback automático** al publicar una versión
  que no arranca. `backup.sh` probado restaurando el volcado en una BD nueva. `healthcheck.sh` probado con Redis caído.
* `web-policia` probado en un navegador real (login, SOS en vivo, atender, historial, logout).

**No verificado:** las apps móviles en dispositivo/emulador (solo compilan y su lógica de sesión se probó con tests),
los flujos de pago (Wompi/Yappy), eFactura DGI, WhatsApp, ni una instalación real en AWS.

---

## 3. Bugs que ya existían y salieron al ejecutarlo contra una base real

| # | Bug | Efecto antes | Corrección |
|---|---|---|---|
| 1 | Migraciones 015/016 nunca habían corrido desde cero (falta `DROP FUNCTION`, tabla `pagos` heredada, `GRANT` ambiguo, `$$` anidado) | No se podía levantar una BD nueva | Corregidas |
| 2 | `buscar_rides_cercanos` usaba un enum como booleano | **La búsqueda de rides fallaba siempre** | Corregida (015) |
| 3 | `conductores.licencia_*` era `NOT NULL` y el registro insertaba solo `user_id` (error ignorado) | Conductores registrados **sin perfil de conductor ni plan Free** | Migración `021` |
| 4 | El enum `payment_method` no tenía `yappy` ni `ninguno` | Confirmar un pago Yappy y crear el plan Free fallaban | Migración `022` |
| 5 | Plan Free creado con `conductor_id` = id de *usuario* (y duplicado por un trigger) | Datos huérfanos | Lo crea solo el trigger |
| 6 | `planes.downgradeFree` seleccionaba `stripe_subscription_id` (columna eliminada en 017) | Siempre "Sin suscripción activa" | Corregido |
| 7 | `getMiPerfil` consultaba `suscripciones.user_id` (no existe) | Perfil sin suscripción | Corregido |
| 8 | `@nestjs/bull` lee `redis`, el código pasaba `connection` | **Las colas ignoraban `REDIS_URL`** y usaban `localhost:6379` (en tu dev eso era el Redis de *Zeit*; en un contenedor, `POST /sos` se colgaba) | `bullRootOptions` + test |
| 9 | Móvil: refresh automático desactivado (`if (false && …)`), `publicUserId` nunca guardado, el conductor mandaba `conductor_id` = id de usuario | Sesión cortada a la hora; notificaciones in-app y tracking nunca funcionaron | Reescrito |
| 10 | Storage con host `minio`, SSL off, credenciales por defecto y tu IP de LAN | No desplegable fuera de tu red | Configurable |
| 11 | Filtro "resuelto" del historial no existe en la BD | Lista vacía en silencio | Mapeado a `cerrado` |
| 12 | Logout de `web-admin` no borraba la cookie | Sesión no cerraba | Corregido |
| 13 | `db-migrate.sh` imprimía la contraseña de la BD | Fuga en logs | Corregido |
| 14 | `minio/minio` ya no se publica en Docker Hub ni Quay | `docker compose up` fallaba | Build de Chainguard |
| 15 | No existía ninguna pantalla para completar "olvidé mi contraseña" | Flujo roto | `GET /auth/reset-password` |
| 16 | 207 symlinks de `node_modules` versionados; dependencias de móvil en el `package.json` raíz | Repo sucio; imagen de la API de 1.1 GB | Limpiado → 447 MB |

---

## 4. Decisiones que debes revisar

1. **`021` hace nullable la licencia del conductor.** Es lo mínimo para que el registro cree el perfil; la alternativa
   es pedir la licencia en el registro. La licencia sigue naciendo `pendiente` de verificación.
2. **`SUPABASE_JWT_SECRET` → `JWT_SECRET`.** Si migras con usuarios activos, pon el **mismo valor** que usaba GoTrue:
   los access tokens vigentes siguen siendo válidos hasta expirar (los refresh de GoTrue no: se vuelve a iniciar sesión).
3. **Cookie `sb-access-token` → `poolsar-access-token`** en los paneles: quien tenga sesión abierta debe volver a entrar una vez.
4. **Se quitaron dependencias sin uso** de la API: AWS SDK, Passport y Prisma (`@prisma/client`/`prisma`). Se vuelven a
   añadir si migras módulos a Prisma. El `schema.prisma` sigue en el repo pero está desactualizado.
5. **Refresh automático activado en móvil**, con renovación única (el servidor rota el refresh token y reutilizar uno
   viejo revoca toda la sesión) y sin cerrar sesión por fallos de red.
6. **Rate limiting solo en `/auth/*`** (5/s, 10/10 s, 30/min por IP; `forgot-password` más estricto). Requiere
   `TRUST_PROXY_HOPS=1` detrás de Caddy. No hay throttling global ni almacenamiento compartido entre réplicas.
7. **Eliminado** el stack Supabase: `infra/docker/docker-compose.yml`, `Dockerfile.dev`, `Dockerfile.prod`. Siguen en el historial de git.

---

## 5. Migrar una instalación existente (Supabase → monolito)

1. Levanta la infraestructura nueva y aplica migraciones: `docker compose -f docker-compose.prod.yml up -d` (el servicio `migrate` corre solo).
2. **Datos de dominio:** `pg_dump --data-only --disable-triggers --schema=public --exclude-table=_migraciones "$ORIGEN" | psql "$DESTINO"`
   (`--disable-triggers` evita problemas de orden de claves foráneas y requiere superusuario; **no** ejecutes `pnpm db:seed` en producción).
   (Las tablas `auth_*` y `_migraciones` pertenecen al destino.)
3. **Contraseñas:** copia `auth.users` a `auth.users_origen` en el destino y ejecuta `database/tools/importar_auth_users.sql`.
   Conserva UUID y hashes bcrypt (`$2a$10$`): **los usuarios entran con la contraseña de siempre**. Probado con hashes reales.
   Lista al final los usuarios sin credenciales (cuentas sin email/contraseña) para decidir uno a uno.
4. **Archivos:** `mc mirror origen/poolsar-avatars destino/poolsar-avatars` (y `poolsar-docs`, `poolsar-vehicles`).
5. **Corte:** apunta DNS, fija `JWT_SECRET` como en el punto 2 de la sección anterior, y publica las apps móviles nuevas.

**Qué pasa con las apps móviles ya publicadas** (versiones anteriores): el login y la API REST siguen funcionando (ya iban
por `/api/v1/auth/login`), pero **dejan de funcionar** las notificaciones in-app, el seguimiento en vivo del ride (el conductor
escribía su ubicación directo en Supabase), y "olvidé mi contraseña". Hace falta publicar la versión nueva y, si es
posible, forzar la actualización.

---

## 6. Despliegue en una EC2

* **Tamaño (estimación, mídelo con `docker stats`):** en reposo el stack ronda 1–1.5 GB de RAM (5 procesos Node,
  Postgres, Redis, MinIO, InfluxDB). `t3a.medium` (4 GB) basta para operar; **construir las imágenes en el servidor** dispara
  picos de hasta ~2 GB por app Next, así que con 4 GB conviene `t3a.large` (8 GB) o construir en CI y publicar en un registro.
* **No se necesitan OSRM ni Nominatim propios:** el código usa el Nominatim *público* de OpenStreetMap y no usa OSRM.
  Ojo: su política de uso prohíbe cargas altas; para producción real considera Maptiler/Photon.
* **Seguridad:** grupo de seguridad solo 80/443 (y 22 restringido). Postgres, Redis, MinIO, InfluxDB y ntfy **no publican puertos**.
* **Datos:** el disco es el único punto de fallo. Activa snapshots EBS y copia diaria a S3 (`BACKUP_S3_URI` en `backup.sh`).
* **S3 en vez de MinIO:** elimina el servicio `minio`, pon `MINIO_ENDPOINT=https://s3.<region>.amazonaws.com`,
  `S3_PUBLIC_URL`, `S3_REGION` y las claves de un usuario IAM con permisos sobre los tres buckets (créalos antes y desactiva `STORAGE_AUTO_CREATE_BUCKETS`).
* **Primer administrador:** `docker compose -f docker-compose.prod.yml exec api node dist/scripts/create-admin.js --email … --name …`.
* **DNS:** `api.`, `admin.`, `policia.`, `empresa.`, `storage.`, `ntfy.` (y `grafana.` si lo activas) → IP elástica.

---

## 7. Pendiente / deuda conocida

* **RLS:** las políticas (decenas, migraciones 010/011/013/016–018) siguen en la BD pero son inertes (la API es la dueña de las tablas y autoriza en los guards).
  Conviene depurarlas y la migración `000` (roles `anon/authenticated/service_role` y `auth.uid()`) cuando ya no hagan falta.
* **Paneles web:** `web-admin`, `web-policia` y `web-empresa` leen el rol decodificando el JWT **sin verificar la firma**
  (solo controla la interfaz; los datos los protege la API). `apps/web` ya verifica firma y expiración con Web Crypto; replicarlo.
* **`apps/web`** es un esqueleto duplicado de `web-policia` (sin login ni `/dashboard`). Recomiendo eliminarlo.
* **Móvil:** `src/app/_layout.tsx` borra los tokens en **cada arranque** (`limpiarStorage`), así que la sesión no persiste entre aperturas.
* **Realtime:** `LISTEN/NOTIFY` limita el payload a 8 KB (las filas grandes llegan truncadas y el cliente recarga); con varias réplicas
  de la API cada una escucha y emite a sus propios sockets (no hace falta adaptador Redis).
* **Pagos, eFactura, WhatsApp** no se ejercitaron de punta a punta; sus secretos se pasan por entorno.
* **Throttler** no es global (solo `/auth/*`).

---

## 8. Variables de entorno (API)

| Obligatorias al arrancar | `DATABASE_URL`, `JWT_SECRET`, `INFLUXDB_URL/TOKEN/BUCKET`, `NTFY_URL`, `RESEND_API_KEY` |
|---|---|
| **Producción** | `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` (sin valores por defecto) |
| Redes | `REDIS_URL` (con contraseña; `rediss://` para TLS), `CORS_ORIGINS`, `TRUST_PROXY_HOPS`, `API_PUBLIC_URL`, `SITE_URL`, `WEB_ADMIN_URL` |
| Storage | `MINIO_ENDPOINT`, `S3_PUBLIC_URL`, `S3_REGION`, `STORAGE_AUTO_CREATE_BUCKETS` |
| Sesión | `ACCESS_TOKEN_TTL_SECONDS` (3600), `REFRESH_TOKEN_TTL_DAYS` (30), `PASSWORD_RESET_URL` |
| Integraciones | `WOMPI_*`, `YAPPY_*`, `STRIPE_WEBHOOK_SECRET`, `WHATSAPP_*`, `BULKSMS_TOKEN`, `EFACTURA_*` (se exigen al usarlas) |
| Paneles (build) | `API_INTERNAL_URL` (rewrite a la API), `NEXT_PUBLIC_REALTIME_URL` (origen público para el WebSocket) — se fijan al **construir** la imagen |
