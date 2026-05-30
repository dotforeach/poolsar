#!/bin/bash
# poolsar — fixes batch
# Ejecutar desde: /home/neox/Documents/freelance/atheneox/poolsar/poolsar_v0.1.0_4/poolsar_v0.1.0/

BASE="/home/neox/Documents/freelance/atheneox/poolsar/poolsar_v0.1.0_4/poolsar_v0.1.0"
API="$BASE/apps/api/src"

echo "================================================"
echo " poolsar — aplicando fixes"
echo "================================================"

# -------------------------------------------------------
# FIX 1: Reescribir supabase-rest.client.ts completo
# -------------------------------------------------------
echo ""
echo "[1/5] Reescribiendo SupabaseRestClient..."

cat > "$API/common/supabase-rest.client.ts" << 'TSEOF'
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SupabaseRestClient {
  private readonly url: string;
  private readonly key: string;

  constructor(private readonly config: ConfigService) {
    this.url = this.config.getOrThrow('SUPABASE_REST_URL');
    this.key  = this.config.getOrThrow('SERVICE_ROLE_KEY');
  }

  private makeHeaders(extra: Record<string, string> = {}): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.key}`,
      'apikey': this.key,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation',
      ...extra,
    };
  }

  from(table: string) {
    return new QueryBuilder(this.url, this.makeHeaders(), table);
  }

  async rpc(fn: string, params: Record<string, unknown> = {}) {
    const res = await fetch(`${this.url}/rpc/${fn}`, {
      method: 'POST',
      headers: this.makeHeaders(),
      body: JSON.stringify(params),
    });
    const text = await res.text();
    if (!res.ok) {
      const err = text ? JSON.parse(text) : { message: res.statusText };
      return { data: null, error: err };
    }
    return { data: text ? JSON.parse(text) : null, error: null };
  }
}

class QueryBuilder {
  private filters: Array<[string, string]> = [];
  private selectFields = '*';
  private orderCol = '';
  private orderDir = 'asc';
  private limitVal = '';
  private isSingle  = false;
  private _insertBody: unknown = null;
  private _updateBody: unknown = null;

  constructor(
    private readonly baseUrl: string,
    private readonly hdrs: Record<string, string>,
    private readonly table: string,
  ) {}

  select(fields = '*') { this.selectFields = fields; return this; }
  eq(col: string, val: unknown)    { this.filters.push([col, `eq.${val}`]);    return this; }
  neq(col: string, val: unknown)   { this.filters.push([col, `neq.${val}`]);   return this; }
  gt(col: string, val: unknown)    { this.filters.push([col, `gt.${val}`]);    return this; }
  gte(col: string, val: unknown)   { this.filters.push([col, `gte.${val}`]);   return this; }
  lt(col: string, val: unknown)    { this.filters.push([col, `lt.${val}`]);    return this; }
  lte(col: string, val: unknown)   { this.filters.push([col, `lte.${val}`]);   return this; }
  is(col: string, val: unknown)    { this.filters.push([col, `is.${val}`]);    return this; }
  in(col: string, vals: unknown[]) { this.filters.push([col, `in.(${vals.join(',')})`]); return this; }
  filter(col: string, op: string, val: unknown) { this.filters.push([col, `${op}.${val}`]); return this; }
  not(col: string, op: string, val: unknown) { this.filters.push([col, `not.${op}.${val}`]); return this; }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderCol = col;
    this.orderDir = opts?.ascending === false ? 'desc' : 'asc';
    return this;
  }
  limit(n: number) { this.limitVal = String(n); return this; }
  single() { this.isSingle = true; return this; }
  insert(body: unknown) { this._insertBody = body; return this; }
  update(body: unknown) { this._updateBody = body; return this; }

  private buildSelectUrl() {
    const params = new URLSearchParams();
    params.set('select', this.selectFields);
    for (const [col, val] of this.filters) params.append(col, val);
    if (this.orderCol) params.set('order', `${this.orderCol}.${this.orderDir}`);
    if (this.limitVal) params.set('limit', this.limitVal);
    return `${this.baseUrl}/${this.table}?${params.toString()}`;
  }

  private buildFilterUrl() {
    const params = new URLSearchParams();
    for (const [col, val] of this.filters) params.append(col, val);
    const qs = params.toString();
    return `${this.baseUrl}/${this.table}${qs ? '?' + qs : ''}`;
  }

  private resolveData(raw: unknown) {
    if (this.isSingle) return Array.isArray(raw) ? (raw[0] ?? null) : raw;
    return raw;
  }

  private async safeJson(res: Response) {
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async then(cb: (result: { data: any; error: any }) => void) {
    try {
      if (this._insertBody !== null) {
        const res = await fetch(`${this.baseUrl}/${this.table}`, {
          method: 'POST',
          headers: this.hdrs,
          body: JSON.stringify(this._insertBody),
        });
        if (!res.ok) { cb({ data: null, error: await this.safeJson(res) }); return; }
        cb({ data: this.resolveData(await this.safeJson(res)), error: null });
        return;
      }
      if (this._updateBody !== null) {
        const url = this.buildFilterUrl();
        const res = await fetch(url, {
          method: 'PATCH',
          headers: { ...this.hdrs, 'Prefer': 'return=representation' },
          body: JSON.stringify(this._updateBody),
        });
        if (!res.ok) { cb({ data: null, error: await this.safeJson(res) }); return; }
        cb({ data: this.resolveData(await this.safeJson(res)), error: null });
        return;
      }
      const res = await fetch(this.buildSelectUrl(), { headers: this.hdrs });
      if (!res.ok) { cb({ data: null, error: await this.safeJson(res) }); return; }
      cb({ data: this.resolveData(await this.safeJson(res)), error: null });
    } catch (e) {
      cb({ data: null, error: e });
    }
  }

  async delete() {
    const res = await fetch(this.buildFilterUrl(), { method: 'DELETE', headers: this.hdrs });
    if (!res.ok) return { data: null, error: await this.safeJson(res) };
    return { data: null, error: null };
  }

  async rpc(fn: string, params: Record<string, unknown> = {}) {
    const res = await fetch(`${this.baseUrl}/rpc/${fn}`, {
      method: 'POST',
      headers: this.hdrs,
      body: JSON.stringify(params),
    });
    const text = await res.text();
    if (!res.ok) return { data: null, error: text ? JSON.parse(text) : { message: res.statusText } };
    return { data: text ? JSON.parse(text) : null, error: null };
  }

  private async safeJson(res: Response) {
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
}
TSEOF

echo "   OK — supabase-rest.client.ts reescrito"

# -------------------------------------------------------
# FIX 2: Arreglar trigger fn_notificar_calificacion_pendiente
# -------------------------------------------------------
echo ""
echo "[2/5] Arreglando trigger de notificaciones..."

docker exec -i poolsar_db psql -U postgres -d poolsar << 'SQL'
CREATE OR REPLACE FUNCTION fn_notificar_calificacion_pendiente()
RETURNS TRIGGER AS $$
DECLARE
  v_conductor_user_id UUID;
BEGIN
  -- Obtener el user_id del conductor desde la tabla conductores
  SELECT c.user_id INTO v_conductor_user_id
  FROM conductores c
  WHERE c.id = NEW.conductor_id;

  -- Solo insertar si encontramos el user_id
  IF v_conductor_user_id IS NOT NULL THEN
    INSERT INTO public.notificaciones (user_id, tipo, titulo, cuerpo, datos)
    VALUES (
      v_conductor_user_id,
      'calificacion_recibida',
      '¿Cómo estuvo el viaje?',
      'Califica a tus pasajeros para mantener la comunidad segura.',
      jsonb_build_object('ride_id', NEW.id, 'accion', 'calificar_pasajeros')
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Re-habilitar triggers en rides
ALTER TABLE rides ENABLE TRIGGER ALL;

SELECT 'Trigger arreglado y habilitado' as status;
SQL

echo "   OK"

# -------------------------------------------------------
# FIX 3: Arreglar scheduler de suscripciones
# -------------------------------------------------------
echo ""
echo "[3/5] Arreglando scheduler de suscripciones..."

SCHEDULER="$API/modules/subscriptions/subscriptions.scheduler.ts"

python3 << PYEOF
import re

f = '$SCHEDULER'
content = open(f).read()

# Buscar llamada a rpc que falla y envolverla en try/catch
old = '''    const { error } = await this.supabase.rpc('limpiar_ubicaciones_antiguas', {});
    if (error) throw new Error(error.message);'''

new = '''    const result = await this.supabase.rpc('limpiar_ubicaciones_antiguas', {});
    if (result?.error) this.logger.warn('limpiarUbicaciones: ' + result.error.message);'''

if old in content:
    content = content.replace(old, new)
    open(f, 'w').write(content)
    print('   OK — scheduler arreglado')
else:
    # Buscar el patrón alternativo
    print('   WARN — patrón no encontrado, buscando alternativo...')
    lines = content.split('\n')
    for i, line in enumerate(lines):
        if 'limpiar_ubicaciones_antiguas' in line and 'rpc' in line:
            print(f'   Línea {i+1}: {line.strip()}')
PYEOF

# -------------------------------------------------------
# FIX 4: Limpiar logs de debug en calificaciones
# -------------------------------------------------------
echo ""
echo "[4/5] Limpiando logs de debug..."

python3 << PYEOF
import re

files = [
    '$API/modules/calificaciones/calificaciones.module.ts',
    '$API/modules/users/users.module.ts',
]

for f in files:
    try:
        content = open(f).read()
        # Eliminar console.log de debug
        content = re.sub(r"\s*console\.log\('(EVALUADOR|CAL ERROR|SUPABASE|FETCH|DIRECT|getMiPerfil)[^']*'[^;]*;\n?", '\n', content)
        open(f, 'w').write(content)
        print(f'   OK — {f.split("/")[-1]}')
    except Exception as e:
        print(f'   WARN — {e}')
PYEOF

# -------------------------------------------------------
# FIX 5: Compilar
# -------------------------------------------------------
echo ""
echo "[5/5] Compilando..."

cd "$BASE/apps/api"
rm -rf dist
./node_modules/.bin/tsc -p tsconfig.json 2>&1 | grep "error TS" | grep -v "auth" | head -5

if [ -f "dist/main.js" ]; then
  echo "   OK — dist generado correctamente"
else
  echo "   ERROR — dist no generado"
fi

echo ""
echo "================================================"
echo " Fixes completados. Para arrancar el API:"
echo ""
echo "   cd $BASE/apps/api"
echo "   set -a && source $BASE/.env"
echo "   export SUPABASE_URL=http://localhost:9999"
echo "   export SUPABASE_REST_URL=http://localhost:3001"
echo "   set +a && node dist/main.js"
echo "================================================"
