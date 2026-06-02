#!/usr/bin/env bash
# =============================================================================
# poolsar — audit_env.sh
# Recorre todos los archivos .env, .env.example, .env.local.example y
# docker-compose*.yml del proyecto y genera un reporte de variables,
# clasificándolas por stage de GitLab CI/CD.
#
# Uso:
#   chmod +x audit_env.sh
#   ./audit_env.sh                  → reporte en terminal
#   ./audit_env.sh > reporte.txt    → guarda el reporte
#
# Ejecutar desde la raíz del monorepo (poolsar-master/)
# =============================================================================

set -euo pipefail

# Colores
RED='\033[0;31m'
YEL='\033[1;33m'
GRN='\033[0;32m'
BLU='\033[0;34m'
CYN='\033[0;36m'
GRY='\033[0;90m'
BOLD='\033[1m'
RST='\033[0m'

SEPARATOR="─────────────────────────────────────────────────────────────"

# =============================================================================
# 1. RECOLECCIÓN — extrae todas las variables del proyecto
# =============================================================================

collect_vars() {
  local source_label="$1"
  local file="$2"

  if [[ ! -f "$file" ]]; then return; fi

  # Extrae KEY de líneas KEY=value o ${KEY} o ${KEY:-default}
  grep -oE '\$\{[A-Z_][A-Z0-9_]+[^}]*\}|^[A-Z_][A-Z0-9_]+=' "$file" 2>/dev/null \
    | sed -E 's/^\$\{([A-Z_][A-Z0-9_]+).*/\1/; s/=$//' \
    | sort -u \
    | while read -r var; do
        echo "$source_label|$var"
      done
}

# =============================================================================
# 2. CLASIFICACIÓN — determina el stage y sensibilidad de cada variable
# =============================================================================

classify_var() {
  local var="$1"

  # --- Build time — PRIMERO: NEXT_PUBLIC_ y EXPO_PUBLIC_ van al bundle del cliente.
  # La ANON_KEY de Supabase es pública por diseño aunque contenga "KEY" en el nombre.
  # Nunca marcar estas como secreto.
  if echo "$var" | grep -qiE '^NEXT_PUBLIC_|^EXPO_PUBLIC_|NODE_ENV|PORT'; then
    echo "BUILD"
    return
  fi

  # --- Secretos (siempre Protected + Masked en GitLab) ---
  if echo "$var" | grep -qiE 'PASSWORD|SECRET|TOKEN|KEY|SID|PRIVATE'; then
    echo "SECRET"
    return
  fi

  # --- Solo producción (stage deploy) ---
  if echo "$var" | grep -qiE 'STRIPE|RESEND|TWILIO|NOMINATIM_PBF|DOMAIN|GRAFANA'; then
    echo "DEPLOY"
    return
  fi

  # --- Infraestructura (compartidas entre build y deploy) ---
  if echo "$var" | grep -qiE 'DATABASE_URL|REDIS_URL|INFLUXDB|MINIO|SUPABASE_URL|GOTRUE|PGRST|POSTGRES_DB|POSTGRES_USER'; then
    echo "INFRA"
    return
  fi

  echo "GENERAL"
}

# =============================================================================
# 3. MAIN — recolecta, deduplica y muestra el reporte
# =============================================================================

echo ""
echo -e "${BOLD}${BLU}╔════════════════════════════════════════════════════════════╗${RST}"
echo -e "${BOLD}${BLU}║         poolsar — Auditoría de Variables de Entorno        ║${RST}"
echo -e "${BOLD}${BLU}╚════════════════════════════════════════════════════════════╝${RST}"
echo ""

# Archivos a escanear
declare -A FILES
FILES["docker-compose.yml"]="infra/docker/docker-compose.yml"
FILES["docker-compose.prod.yml"]="infra/docker/docker-compose.prod.yml"
FILES["web-admin .env"]="apps/web-admin/.env.local.example"
FILES["web-policia .env"]="apps/web-policia/.env.local.example"
FILES["mobile-conductor .env"]="apps/mobile-conductor/.env.example"
FILES["mobile-pasajero .env"]="apps/mobile-pasajero/.env.example"

# Colores por archivo
declare -A FILE_COLORS
FILE_COLORS["docker-compose.yml"]="$CYN"
FILE_COLORS["docker-compose.prod.yml"]="$GRN"
FILE_COLORS["web-admin .env"]="$BLU"
FILE_COLORS["web-policia .env"]="$BLU"
FILE_COLORS["mobile-conductor .env"]="$YEL"
FILE_COLORS["mobile-pasajero .env"]="$YEL"

# --- 3a. Mostrar variables por archivo fuente ---
echo -e "${BOLD}VARIABLES POR ARCHIVO FUENTE${RST}"
echo -e "${GRY}${SEPARATOR}${RST}"

TMP_ALL=$(mktemp)

for label in "${!FILES[@]}"; do
  file="${FILES[$label]}"
  color="${FILE_COLORS[$label]}"

  if [[ ! -f "$file" ]]; then
    echo -e "  ${GRY}[no encontrado]${RST} $label"
    continue
  fi

  vars=$(collect_vars "$label" "$file" | cut -d'|' -f2 | sort -u)
  count=$(echo "$vars" | grep -c . || true)

  echo -e "  ${color}${BOLD}$label${RST} ${GRY}($file)${RST} — $count variables"

  while IFS= read -r var; do
    [[ -z "$var" ]] && continue
    stage=$(classify_var "$var")

    case "$stage" in
      SECRET)  echo -e "    ${RED}●${RST} $var  ${GRY}[SECRET]${RST}" ;;
      DEPLOY)  echo -e "    ${YEL}●${RST} $var  ${GRY}[DEPLOY]${RST}" ;;
      BUILD)   echo -e "    ${BLU}●${RST} $var  ${GRY}[BUILD]${RST}" ;;
      INFRA)   echo -e "    ${CYN}●${RST} $var  ${GRY}[INFRA]${RST}" ;;
      *)       echo -e "    ${GRY}●${RST} $var  ${GRY}[GENERAL]${RST}" ;;
    esac

    echo "$var|$stage" >> "$TMP_ALL"
  done <<< "$vars"

  echo ""
done

# --- 3b. Deduplicar y organizar por stage ---
echo -e "${BOLD}VARIABLES AGRUPADAS POR STAGE DE GITLAB CI/CD${RST}"
echo -e "${GRY}${SEPARATOR}${RST}"
echo ""

ALL_VARS=$(sort -u "$TMP_ALL")

print_stage() {
  local stage="$1"
  local label="$2"
  local color="$3"
  local desc="$4"

  local vars
  vars=$(echo "$ALL_VARS" | grep "|${stage}$" | cut -d'|' -f1 | sort -u)
  local count
  count=$(echo "$vars" | grep -c . || true)

  echo -e "${color}${BOLD}▸ $label${RST} ${GRY}— $desc${RST}  ($count vars)"
  echo -e "${GRY}  GitLab: Settings → CI/CD → Variables${RST}"

  while IFS= read -r var; do
    [[ -z "$var" ]] && continue
    # Intentar leer el valor actual del entorno si existe
    current_val="${!var:-}"
    if [[ -n "$current_val" ]]; then
      # Enmascarar si parece secreto
      if echo "$var" | grep -qiE 'PASSWORD|SECRET|TOKEN|KEY|SID|PRIVATE'; then
        display="****${current_val: -4}"
      else
        display="$current_val"
      fi
      echo -e "  ${color}${var}${RST}=${display}"
    else
      echo -e "  ${color}${var}${RST}=${GRY}<sin valor en entorno actual>${RST}"
    fi
  done <<< "$vars"
  echo ""
}

print_stage "SECRET"  "Secretos (Protected + Masked)"   "$RED"   "nunca en texto plano, siempre enmascaradas"
print_stage "BUILD"   "Build-time (stage: build)"       "$BLU"   "necesarias para construir la imagen Docker"
print_stage "INFRA"   "Infraestructura (stage: deploy)"  "$CYN"   "conexiones internas entre servicios"
print_stage "DEPLOY"  "Solo producción (stage: deploy)"  "$YEL"   "servicios externos, dominio, terceros"
print_stage "GENERAL" "Generales"                        "$GRY"   "configuración sin clasificación específica"

# --- 3c. Resumen de acción ---
echo -e "${BOLD}QUÉ HACER CON CADA CATEGORÍA EN GITLAB${RST}"
echo -e "${GRY}${SEPARATOR}${RST}"
echo ""
echo -e "  ${RED}${BOLD}SECRETOS${RST}      → Variable Type: Variable | Protected: ✓ | Masked: ✓"
echo -e "              Nunca aparecen en logs. Rotar antes del primer deploy."
echo ""
echo -e "  ${BLU}${BOLD}BUILD-TIME${RST}    → Variable Type: Variable | Protected: ✗ | Masked: ✗"
echo -e "              Las NEXT_PUBLIC_ y EXPO_PUBLIC_ se hornean en el bundle."
echo -e "              El valor de dev ≠ producción — define ambos por separado."
echo ""
echo -e "  ${CYN}${BOLD}INFRA${RST}         → Variable Type: Variable | Protected: ✓ | Masked: ✗"
echo -e "              URLs internas entre contenedores. Iguales en prod y dev."
echo ""
echo -e "  ${YEL}${BOLD}DEPLOY${RST}        → Variable Type: Variable | Protected: ✓ | Masked: ✗"
echo -e "              Servicios de terceros. Conseguir cuentas antes del primer deploy."
echo ""
echo -e "  ${GRY}${BOLD}GENERALES${RST}     → Variable Type: Variable | Protected: ✗ | Masked: ✗"
echo -e "              Sin restricciones especiales."
echo ""

# --- 3d. Variables faltantes detectadas ---
echo -e "${BOLD}VARIABLES SIN VALOR EN EL ENTORNO ACTUAL${RST}"
echo -e "${GRY}${SEPARATOR}${RST}"
echo -e "${GRY}  Estas variables están definidas en los compose/env pero no tienen${RST}"
echo -e "${GRY}  valor en tu shell actual — revisa tu .env de desarrollo:${RST}"
echo ""

missing=0
while IFS='|' read -r var stage; do
  [[ -z "$var" ]] && continue
  if [[ -z "${!var:-}" ]]; then
    case "$stage" in
      SECRET)  echo -e "  ${RED}✗${RST} $var" ;;
      DEPLOY)  echo -e "  ${YEL}✗${RST} $var" ;;
      BUILD)   echo -e "  ${BLU}✗${RST} $var" ;;
      *)       echo -e "  ${GRY}✗${RST} $var" ;;
    esac
    ((missing++)) || true
  fi
done <<< "$ALL_VARS"

echo ""
echo -e "  ${GRY}Total sin valor: ${missing}${RST}"
echo ""

# Cleanup
rm -f "$TMP_ALL"

echo -e "${GRY}${SEPARATOR}${RST}"
echo -e "${GRY}  Ejecuta: source infra/docker/.env && ./audit_env.sh${RST}"
echo -e "${GRY}  para ver los valores actuales de tu entorno de desarrollo.${RST}"
echo ""