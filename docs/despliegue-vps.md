# poolsar v0.1.0 — Guía de Despliegue a Producción

> **Guía histórica.** Describe el despliegue anterior a la migración al monolito (VPS Hetzner, Valkey, Stripe y Supabase). Para el despliegue vigente (Docker Compose + Caddy) ver [operacion.md](operacion.md).

## Opción recomendada: VPS Hetzner CX22 (~€5.5/mes)

**Especificaciones mínimas:** 2 vCPU, 4GB RAM, 40GB SSD, Ubuntu 24.04 LTS

---

## 1. Preparar el servidor

```bash
# Conectar al VPS
ssh root@TU_IP_VPS

# Actualizar sistema
apt update && apt upgrade -y

# Instalar Docker
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker

# Instalar pnpm (para builds locales si es necesario)
npm install -g pnpm@9.15.0

# Crear usuario para la app (no usar root en producción)
useradd -m -s /bin/bash poolsar
usermod -aG docker poolsar
su - poolsar
```

## 2. Clonar y configurar

```bash
# En el VPS como usuario poolsar
git clone https://github.com/TU_USUARIO/poolsar.git
cd poolsar

# Configurar variables de entorno de producción
cp .env.example .env
nano .env  # Editar con valores reales

# Variables críticas a cambiar:
# JWT_SECRET          → openssl rand -base64 64
# POSTGRES_PASSWORD   → openssl rand -base64 32
# VALKEY_PASSWORD     → openssl rand -base64 32
# INFLUXDB_TOKEN      → openssl rand -hex 32
# STRIPE_SECRET_KEY   → sk_live_... (desde Stripe dashboard)
# STRIPE_WEBHOOK_SECRET → whsec_... (desde Stripe dashboard)
# RESEND_API_KEY      → re_... (desde resend.com)
# DOMAIN              → tu-dominio.com (sin https://)
```

## 3. Actualizar el Caddyfile

```bash
# Editar con tu dominio real
nano infra/docker/caddy/Caddyfile
# Reemplazar TU_DOMINIO.COM por tu dominio real en todas las líneas
```

## 4. Ejecutar migraciones de base de datos

```bash
# Levantar solo la DB primero
docker compose -f infra/docker/docker-compose.prod.yml up supabase-db -d

# Esperar que esté lista (healthcheck)
docker compose -f infra/docker/docker-compose.prod.yml ps

# Ejecutar migraciones
DATABASE_URL="postgresql://postgres:${POSTGRES_PASSWORD}@localhost:5432/poolsar" \
  bash scripts/db-migrate.sh
```

## 5. Construir imagen de la API

```bash
# Desde la raíz del proyecto
docker build \
  -f apps/api/Dockerfile.prod \
  -t poolsar-api:0.1.0 \
  .
```

## 6. Levantar todos los servicios

```bash
docker compose -f infra/docker/docker-compose.prod.yml up -d

# Verificar que todo esté corriendo
docker compose -f infra/docker/docker-compose.prod.yml ps

# Ver logs de la API
docker compose -f infra/docker/docker-compose.prod.yml logs api -f
```

## 7. Configurar DNS

En tu proveedor de dominio, agregar registros A:

```
api.tu-dominio.com     → TU_IP_VPS
admin.tu-dominio.com   → TU_IP_VPS
policia.tu-dominio.com → TU_IP_VPS
grafana.tu-dominio.com → TU_IP_VPS
```

Caddy gestionará los certificados SSL automáticamente vía Let's Encrypt.

## 8. Configurar webhook de Stripe

En el dashboard de Stripe:
1. Webhooks → Add endpoint
2. URL: `https://api.tu-dominio.com/api/v1/subscriptions/webhook/stripe`
3. Eventos: `checkout.session.completed`, `invoice.payment_succeeded`, `invoice.payment_failed`, `customer.subscription.deleted`
4. Copiar el `Signing secret` → `STRIPE_WEBHOOK_SECRET` en `.env`

## 9. Configurar apps móviles para producción

```bash
# En apps/mobile-conductor/.env y apps/mobile-pasajero/.env
EXPO_PUBLIC_API_URL=https://api.tu-dominio.com/api/v1
EXPO_PUBLIC_SUPABASE_URL=https://api.tu-dominio.com  # o URL directa de Supabase
EXPO_PUBLIC_SUPABASE_ANON_KEY=TU_ANON_KEY

# Build de producción
cd apps/mobile-conductor
eas build --platform android --profile production

cd apps/mobile-pasajero
eas build --platform android --profile production
```

## 10. Crear primer administrador

```bash
# Con el servidor corriendo, usar el endpoint de registro
curl -X POST https://api.tu-dominio.com/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@tu-empresa.com",
    "password": "TuPasswordSegura2025!",
    "fullName": "Administrador poolsar",
    "role": "conductor"
  }'

# Luego desde la DB, cambiar el rol a administrador manualmente:
# UPDATE users SET role = 'administrador' WHERE email = 'admin@tu-empresa.com';
# INSERT INTO administradores (user_id) SELECT id FROM users WHERE email = 'admin@tu-empresa.com';
```

---

## Checklist pre-lanzamiento

- [ ] Variables de entorno configuradas con valores de producción
- [ ] Dominio apuntando al VPS
- [ ] Certificados SSL activos (Caddy los gestiona automáticamente)
- [ ] Migraciones ejecutadas correctamente
- [ ] Webhook de Stripe configurado y probado
- [ ] Usuario administrador creado
- [ ] Agentes de policía registrados (desde panel admin)
- [ ] App móvil publicada en Google Play Store
- [ ] Backups automáticos de PostgreSQL configurados
- [ ] Monitoreo de Grafana configurado
- [ ] SOS probado end-to-end en ambiente de producción

## Backups automáticos (recomendado)

```bash
# Agregar al crontab del servidor
crontab -e

# Backup diario a las 3am
0 3 * * * docker exec poolsar_db_prod pg_dump -U postgres poolsar | gzip > /backups/poolsar_$(date +\%Y\%m\%d).sql.gz

# Limpiar backups de más de 30 días
0 4 * * * find /backups -name "*.sql.gz" -mtime +30 -delete
```
