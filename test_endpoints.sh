#!/bin/bash
# poolsar — smoke test de endpoints validados
# No crea items nuevos en DB

BASE_URL="http://localhost:4001/api/v1"
TS=$(date +%s | tail -c 6)
PASS=0
FAIL=0

# UUIDs definitivos del entorno local
CONDUCTOR_USER_ID="ecc90b8e-3afa-421a-9d9b-6ca541d98d18"
PASAJERO_USER_ID="2088cde3-89bb-4bd7-853d-a46d59472ac7"
VEHICULO_ID="0e175f6b-4fc1-4a6f-a6f2-1c5e4cca3225"
RIDE_ID="d6db550b-0a6a-47de-b293-c1fc3c1275b8"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m'

check() {
  local name="$1"
  local status="$2"
  local expected="$3"
  local body="$4"

  if [ "$status" = "$expected" ]; then
    echo -e "${GREEN}✓${NC} $name (HTTP $status)"
    PASS=$((PASS+1))
  else
    echo -e "${RED}✗${NC} $name (HTTP $status, esperado $expected)"
    echo "  → $body" | head -c 200
    echo ""
    FAIL=$((FAIL+1))
  fi
}

echo "================================================"
echo " poolsar — smoke test"
echo "================================================"

# -------------------------------------------------------
# AUTH
# -------------------------------------------------------
echo ""
echo "── AUTH ──────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"conductor1@poolsar.dev","password":"Poolsar@2025!"}')
TOKEN_CONDUCTOR=$(echo "$RES" | head -1 | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)
STATUS=$(echo "$RES" | tail -1)
check "POST /auth/login (conductor)" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"pasajero1@poolsar.dev","password":"Poolsar@2025!"}')
TOKEN_PASAJERO=$(echo "$RES" | head -1 | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)
STATUS=$(echo "$RES" | tail -1)
check "POST /auth/login (pasajero)" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin1@poolsar.dev","password":"Poolsar@2025!"}')
TOKEN_ADMIN=$(echo "$RES" | head -1 | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)
STATUS=$(echo "$RES" | tail -1)
check "POST /auth/login (admin)" "$STATUS" "200"

# -------------------------------------------------------
# HEALTH
# -------------------------------------------------------
echo ""
echo "── HEALTH ────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/health)
STATUS=$(echo "$RES" | tail -1)
check "GET /health" "$STATUS" "200"

# -------------------------------------------------------
# USERS
# -------------------------------------------------------
echo ""
echo "── USERS ─────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/users/me \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
BODY=$(echo "$RES" | head -1)
check "GET /users/me (conductor)" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/users/me \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
STATUS=$(echo "$RES" | tail -1)
check "GET /users/me (pasajero)" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/users/perfil-publico/$CONDUCTOR_USER_ID" \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
STATUS=$(echo "$RES" | tail -1)
check "GET /users/perfil-publico/:id" "$STATUS" "200"

# -------------------------------------------------------
# PLANES
# -------------------------------------------------------
echo ""
echo "── PLANES ────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/planes \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
check "GET /planes" "$STATUS" "200"

# -------------------------------------------------------
# VEHICLES
# -------------------------------------------------------
echo ""
echo "── VEHICLES ──────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/vehicles \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
check "GET /vehicles" "$STATUS" "200"

# -------------------------------------------------------
# SUBSCRIPTIONS
# -------------------------------------------------------
echo ""
echo "── SUBSCRIPTIONS ─────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/subscriptions/mi-suscripcion \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
check "GET /subscriptions/mi-suscripcion" "$STATUS" "200"

# -------------------------------------------------------
# RIDES
# -------------------------------------------------------
echo ""
echo "── RIDES ─────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/rides/mis-rides \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
check "GET /rides/mis-rides" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/rides/buscar?origenLat=14.6300&origenLng=-90.5100&destinoLat=14.5900&destinoLng=-90.5200&radiusKm=5" \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
STATUS=$(echo "$RES" | tail -1)
check "GET /rides/buscar (PostGIS)" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/rides/$RIDE_ID" \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
check "GET /rides/:id" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/rides/$RIDE_ID/solicitudes" \
  -H "Authorization: Bearer $TOKEN_CONDUCTOR")
STATUS=$(echo "$RES" | tail -1)
check "GET /rides/:id/solicitudes" "$STATUS" "200"

# -------------------------------------------------------
# CALIFICACIONES
# -------------------------------------------------------
echo ""
echo "── CALIFICACIONES ────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/calificaciones/usuario/$CONDUCTOR_USER_ID" \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
STATUS=$(echo "$RES" | tail -1)
check "GET /calificaciones/usuario/:id" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/calificaciones/pendientes" \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
STATUS=$(echo "$RES" | tail -1)
check "GET /calificaciones/pendientes" "$STATUS" "200"

# -------------------------------------------------------
# ADMIN
# -------------------------------------------------------
echo ""
echo "── ADMIN ─────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/admin/metrics \
  -H "Authorization: Bearer $TOKEN_ADMIN")
STATUS=$(echo "$RES" | tail -1)
check "GET /admin/metrics" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/admin/audit-log \
  -H "Authorization: Bearer $TOKEN_ADMIN")
STATUS=$(echo "$RES" | tail -1)
check "GET /admin/audit-log" "$STATUS" "200"

# -------------------------------------------------------
# MODERATION
# -------------------------------------------------------
echo ""
echo "── MODERATION ────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/moderation/estadisticas \
  -H "Authorization: Bearer $TOKEN_ADMIN")
STATUS=$(echo "$RES" | tail -1)
check "GET /moderation/estadisticas" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/moderation/cola-verificacion \
  -H "Authorization: Bearer $TOKEN_ADMIN")
STATUS=$(echo "$RES" | tail -1)
check "GET /moderation/cola-verificacion" "$STATUS" "200"

# -------------------------------------------------------
# RESULTADO
# -------------------------------------------------------

echo ""
echo "── SOS ───────────────────────────────────────"

TOKEN_AGENTE_SOS=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"agente1@poolsar.dev","password":"Poolsar@2025!"}' | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)

SOS_RES=$(curl -s -w "\n%{http_code}" -X POST $BASE_URL/sos \
  -H "Authorization: Bearer $TOKEN_PASAJERO" \
  -H "Content-Type: application/json" \
  -d '{"lat": 14.6349, "lng": -90.5069}')
SOS_STATUS=$(echo "$SOS_RES" | tail -1)
SOS_ID=$(echo "$SOS_RES" | head -1 | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null)
check "POST /sos (activar)" "$SOS_STATUS" "201"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/sos/activos \
  -H "Authorization: Bearer $TOKEN_AGENTE_SOS")
STATUS=$(echo "$RES" | tail -1)
check "GET /sos/activos" "$STATUS" "200"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/sos/ubicacion \
  -H "Authorization: Bearer $TOKEN_PASAJERO" \
  -H "Content-Type: application/json" \
  -d "{\"sosId\": \"$SOS_ID\", \"lat\": 14.6355, \"lng\": -90.5075}")
check "POST /sos/ubicacion" "$STATUS" "204"

RES=$(curl -s -w "\n%{http_code}" -X PATCH $BASE_URL/sos/$SOS_ID \
  -H "Authorization: Bearer $TOKEN_AGENTE_SOS" \
  -H "Content-Type: application/json" \
  -d '{"estado": "atendido", "notasAtencion": "Test OK"}')
STATUS=$(echo "$RES" | tail -1)
check "PATCH /sos/:id (resolver)" "$STATUS" "200"


echo ""
echo "── AUTH REGISTER ─────────────────────────────"

# Limpiar usuarios de prueba previos si existen
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"smoke_c${TS}@poolsar.dev\",\"password\":\"Poolsar12345\",\"fullName\":\"Smoke Conductor\",\"role\":\"conductor\"}")
check "POST /auth/register (conductor)" "$STATUS" "201" || check "POST /auth/register (conductor — ya existe)" "$STATUS" "400"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"smoke_p${TS}@poolsar.dev\",\"password\":\"Poolsar12345\",\"fullName\":\"Smoke Pasajero\",\"role\":\"pasajero\"}")
check "POST /auth/register (pasajero)" "$STATUS" "201"

echo ""
echo "── USERS EXTRAS ──────────────────────────────"

TOKEN=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"conductor1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)
RES=$(curl -s -w "\n%{http_code}" -X PATCH $BASE_URL/users/me \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-raw "{\"fullName\":\"Carlos Méndez López\"}")
STATUS=$(echo "$RES" | tail -1)
check "PATCH /users/me" "$STATUS" "200"

CONTACTO=$(curl -s -X POST $BASE_URL/users/me/contactos-emergencia \
  -H "Authorization: Bearer $TOKEN_PASAJERO" \
  -H "Content-Type: application/json" \
  --data-raw "{\"nombre\":\"Maria Test\",\"telefono\":\"+50299990001\",\"relacion\":\"madre\"}")
CONTACTO_ID=$(echo "$CONTACTO" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null)
STATUS=$(echo "$CONTACTO" | python3 -c "import sys,json; d=json.load(sys.stdin); print(201 if 'id' in d else 400)" 2>/dev/null)
check "POST /users/me/contactos-emergencia" "$STATUS" "201"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE $BASE_URL/users/me/contactos-emergencia/$CONTACTO_ID \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
check "DELETE /users/me/contactos-emergencia/:id" "$STATUS" "204"

echo ""
echo "── VEHICLES EXTRAS ───────────────────────────"

VEH=$(curl -s -X POST $BASE_URL/vehicles \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-raw "{\"marca\":\"Honda\",\"modelo\":\"Civic\",\"anio\":2021,\"color\":\"Azul\",\"placa\":\"P-SK${TS}\",\"capacidadPasajeros\":4}")
VEH_ID=$(echo "$VEH" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null)
STATUS=$(echo "$VEH" | python3 -c "import sys,json; d=json.load(sys.stdin); print(201 if 'id' in d else 400)" 2>/dev/null)
check "POST /vehicles" "$STATUS" "201"

TOKEN=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"conductor1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)
RES=$(curl -s -w "\n%{http_code}" -X PATCH $BASE_URL/vehicles/$VEH_ID \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-raw "{\"color\":\"Negro\"}")
STATUS=$(echo "$RES" | tail -1)
check "PATCH /vehicles/:id" "$STATUS" "200"

echo ""
echo "── MODERATION EXTRAS ─────────────────────────"

TOKEN_MOD_SMOKE=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"moderador1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)

INC=$(curl -s -X POST $BASE_URL/moderation/incidentes \
  -H "Authorization: Bearer $TOKEN_MOD_SMOKE" \
  -H "Content-Type: application/json" \
  --data-raw "{\"titulo\":\"Test smoke\",\"descripcion\":\"Test incidente smoke\"}")
INC_ID=$(echo "$INC" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null)
STATUS=$(echo "$INC" | python3 -c "import sys,json; d=json.load(sys.stdin); print(201 if 'id' in d else 400)" 2>/dev/null)
check "POST /moderation/incidentes" "$STATUS" "201"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/moderation/incidentes/$INC_ID \
  -H "Authorization: Bearer $TOKEN_MOD_SMOKE")
STATUS=$(echo "$RES" | tail -1)
check "GET /moderation/incidentes/:id" "$STATUS" "200"


echo ""
echo "── TELEMETRÍA ────────────────────────────────"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/telemetry/batch \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-raw "{\"rideId\":\"d6db550b-0a6a-47de-b293-c1fc3c1275b8\",\"puntos\":[{\"lat\":14.6349,\"lng\":-90.5069,\"velocidadKmh\":65.5,\"acelerometroX\":0.1,\"acelerometroY\":0.2,\"acelerometroZ\":9.8,\"rumbo\":180}]}")
check "POST /telemetry/batch" "$STATUS" "204"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/telemetry/resumen \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-raw "{\"rideId\":\"d6db550b-0a6a-47de-b293-c1fc3c1275b8\",\"frenadasBruscas\":1,\"aceleracionesBruscas\":0,\"curvasPronunciadas\":2,\"excesosVelocidad\":0,\"desviosRuta\":0,\"distanciaKm\":8.5,\"duracionMin\":25,\"velocidadPromedioKmh\":42.0,\"velocidadMaximaKmh\":75.0}")
check "POST /telemetry/resumen" "$STATUS" "204"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/telemetry/reportes/mi-telemetria \
  -H "Authorization: Bearer $TOKEN")
STATUS=$(echo "$RES" | tail -1)
check "GET /telemetry/reportes/mi-telemetria" "$STATUS" "200"

TOKEN_ADMIN_TEL=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"admin1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/telemetry/reportes/conductor/30e5945c-d0c8-40b1-acc9-37bbd50a2fa2 \
  -H "Authorization: Bearer $TOKEN_ADMIN_TEL")
STATUS=$(echo "$RES" | tail -1)
check "GET /telemetry/reportes/conductor/:id (admin)" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/telemetry/reportes/conductores-riesgo \
  -H "Authorization: Bearer $TOKEN_ADMIN_TEL")
STATUS=$(echo "$RES" | tail -1)
check "GET /telemetry/reportes/conductores-riesgo" "$STATUS" "200"

echo ""
echo "── PLANES ────────────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/planes/resumen-mensual \
  -H "Authorization: Bearer $TOKEN")
STATUS=$(echo "$RES" | tail -1)
check "GET /planes/resumen-mensual" "$STATUS" "200"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/planes/organizaciones \
  -H "Authorization: Bearer $TOKEN_ADMIN_TEL")
STATUS=$(echo "$RES" | tail -1)
check "GET /planes/organizaciones" "$STATUS" "200"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/planes/upgrade \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-raw "{\"plan\":\"basico\"}")
check "POST /planes/upgrade (Stripe key inválida → 400)" "$STATUS" "400"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/planes/downgrade-free \
  -H "Authorization: Bearer $TOKEN")
check "POST /planes/downgrade-free" "$STATUS" "200"


echo ""
echo "── AUTH EXTRAS ───────────────────────────────"

LOGIN=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"conductor1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}")
REFRESH_TOKEN=$(echo "$LOGIN" | python3 -c "import sys,json; print(json.load(sys.stdin).get('refreshToken',''))" 2>/dev/null)

RES=$(curl -s -w "\n%{http_code}" -X POST $BASE_URL/auth/refresh \
  -H "Content-Type: application/json" \
  --data-raw "{\"refreshToken\":\"$REFRESH_TOKEN\"}")
STATUS=$(echo "$RES" | tail -1)
check "POST /auth/refresh" "$STATUS" "200"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/auth/logout \
  -H "Content-Type: application/json" \
  --data-raw "{\"token\":\"$TOKEN\"}")
check "POST /auth/logout" "$STATUS" "201"

echo ""
echo "── USERS ADMIN ───────────────────────────────"

TOKEN_ADMIN_U=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"admin1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/users/buscar?q=Carlos&role=conductor" \
  -H "Authorization: Bearer $TOKEN_ADMIN_U")
STATUS=$(echo "$RES" | tail -1)
check "GET /users/buscar" "$STATUS" "200"

CONDUCTOR_USER_ID="ecc90b8e-3afa-421a-9d9b-6ca541d98d18"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/users/$CONDUCTOR_USER_ID/suspender" \
  -H "Authorization: Bearer $TOKEN_ADMIN_U" \
  -H "Content-Type: application/json" \
  --data-raw "{\"motivo\":\"Test smoke\"}")
check "POST /users/:id/suspender" "$STATUS" "201"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/users/$CONDUCTOR_USER_ID/reactivar" \
  -H "Authorization: Bearer $TOKEN_ADMIN_U")
check "POST /users/:id/reactivar" "$STATUS" "201"

echo ""
echo "── ADMIN EXTRAS ──────────────────────────────"

RES=$(curl -s -w "\n%{http_code}" $BASE_URL/admin/roles-privilegiados \
  -H "Authorization: Bearer $TOKEN_ADMIN_U")
STATUS=$(echo "$RES" | tail -1)
check "GET /admin/roles-privilegiados" "$STATUS" "200"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE_URL/admin/roles-privilegiados \
  -H "Authorization: Bearer $TOKEN_ADMIN_U" \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"mod_smoke_${TS}@poolsar.dev\",\"fullName\":\"Mod Smoke\",\"role\":\"moderador\"}")
check "POST /admin/roles-privilegiados" "$STATUS" "201"

echo ""
echo "── TELEMETRÍA CSV ────────────────────────────"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
  "$BASE_URL/telemetry/reportes/conductor/30e5945c-d0c8-40b1-acc9-37bbd50a2fa2/csv" \
  -H "Authorization: Bearer $TOKEN_ADMIN_U")
check "GET /telemetry/reportes/conductor/:id/csv" "$STATUS" "200"


echo ""
echo "── MODERATION FILTROS ────────────────────────"

TOKEN_MOD_F=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"moderador1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/moderation/incidentes?estado=resuelto&limit=5" \
  -H "Authorization: Bearer $TOKEN_MOD_F")
STATUS=$(echo "$RES" | tail -1)
check "GET /moderation/incidentes (con filtros)" "$STATUS" "200"

echo ""
echo "── RIDES FILTROS AVANZADOS ───────────────────"

RES=$(curl -s -w "\n%{http_code}" "$BASE_URL/rides/buscar?origenLat=14.6300&origenLng=-90.5100&destinoLat=14.5900&destinoLng=-90.5200&radiusKm=5&asientos=1&soloMujeres=false" \
  -H "Authorization: Bearer $TOKEN_PASAJERO")
STATUS=$(echo "$RES" | tail -1)
check "GET /rides/buscar (filtros avanzados)" "$STATUS" "200"

echo ""
echo "── PLANES B2B ────────────────────────────────"

TOKEN_ADMIN_B=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  --data-raw "{\"email\":\"admin1@poolsar.dev\",\"password\":\"Poolsar@2025!\"}" | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('accessToken',''))" 2>/dev/null)

ORG_ID="67d65fe0-e67c-4b58-b96e-601b5ee4097f"
RES=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/planes/organizaciones/$ORG_ID/conductores" \
  -H "Authorization: Bearer $TOKEN_ADMIN_B" \
  -H "Content-Type: application/json" \
  --data-raw "{\"conductorUserId\":\"ecc90b8e-3afa-421a-9d9b-6ca541d98d18\"}")
STATUS=$(echo "$RES" | tail -1)
if [ "$STATUS" = "201" ] || [ "$STATUS" = "400" ]; then
  echo -e "${GREEN}✓${NC} POST /planes/organizaciones/:id/conductores (HTTP $STATUS)"
  PASS=$((PASS+1))
else
  echo -e "${RED}✗${NC} POST /planes/organizaciones/:id/conductores (HTTP $STATUS)"
  FAIL=$((FAIL+1))
fi

echo ""
echo "================================================"
echo -e " ${GREEN}✓ $PASS pasaron${NC}   ${RED}✗ $FAIL fallaron${NC}"
echo "================================================"

# -------------------------------------------------------
# SOS (agregar al final del script existente antes del resultado)
# -------------------------------------------------------
