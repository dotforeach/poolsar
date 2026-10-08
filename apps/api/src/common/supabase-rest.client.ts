// =============================================================================
// poolsar (monolito) — cliente de datos con interfaz PostgREST sobre `pg`
// =============================================================================
// Antes este archivo hablaba HTTP con PostgREST (Supabase). Ahora ejecuta SQL
// directo contra PostgreSQL con la MISMA interfaz (`from().select().eq()...` y
// `rpc()`), de modo que los módulos de dominio no cambian. El nombre de la clase
// se conserva por compatibilidad; los módulos se irán pasando a Prisma uno a uno.
//
// Fidelidad con PostgREST:
//   · Todo se serializa con json_agg / row_to_json, igual que PostgREST: numeric
//     sale como número, timestamptz como ISO-8601 y geometry como GeoJSON.
//   · Los embeds (`users(full_name)`, `paradas_ruta(*)`) se resuelven con las
//     claves foráneas del catálogo: N-a-1 → objeto, 1-a-N → arreglo, y objeto
//     cuando la FK es única (1-a-1).
//   · Los errores conservan el SQLSTATE en `error.code` (p. ej. '23505').
// =============================================================================
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient } from 'pg';

export interface DbResult<T = any> {
  data: T;
  error: DbError | null;
  count?: number;
}

export interface DbError {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

// ── Pool compartido ─────────────────────────────────────────────────────────
// Los servicios hacen `new SupabaseRestClient(config)` cada uno: el pool y la
// caché de esquema viven a nivel de módulo para no abrir N pools.
const pools = new Map<string, Pool>();
const logger = new Logger('PgClient');

function getPool(url: string): Pool {
  let pool = pools.get(url);
  if (!pool) {
    pool = new Pool({ connectionString: url, max: Number(process.env['DB_POOL_MAX'] ?? 10) });
    pool.on('error', (e) => logger.error(`Error en conexión inactiva: ${e.message}`));
    pools.set(url, pool);
  }
  return pool;
}

/** Cierra los pools (tests y shutdown). */
export async function closeDbPools(): Promise<void> {
  await Promise.all([...pools.values()].map((p) => p.end()));
  pools.clear();
  schemaCache.clear();
  fnCache.clear();
}

// ── Introspección de esquema (FKs, PKs, únicos) ──────────────────────────────
interface Fk { name: string; from: string; cols: string[]; to: string; toCols: string[]; unique: boolean }
interface SchemaInfo { fks: Fk[]; pks: Map<string, string[]>; uniques: Map<string, string[][]> }
const schemaCache = new Map<string, Promise<SchemaInfo>>();

function loadSchema(pool: Pool, key: string): Promise<SchemaInfo> {
  let p = schemaCache.get(key);
  if (!p) {
    p = (async () => {
      const cons = await pool.query(`
        SELECT c.contype, c.conname, rel.relname AS tbl, frel.relname AS ftbl,
               (SELECT array_agg(a.attname::text ORDER BY k.ord)
                  FROM unnest(c.conkey) WITH ORDINALITY k(attnum, ord)
                  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS cols,
               (SELECT array_agg(a.attname::text ORDER BY k.ord)
                  FROM unnest(c.confkey) WITH ORDINALITY k(attnum, ord)
                  JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.attnum) AS fcols
          FROM pg_constraint c
          JOIN pg_class rel  ON rel.oid  = c.conrelid
          JOIN pg_namespace n ON n.oid = rel.relnamespace AND n.nspname = 'public'
          LEFT JOIN pg_class frel ON frel.oid = c.confrelid
         WHERE c.contype IN ('f','p','u')`);
      const idx = await pool.query(`
        SELECT rel.relname AS tbl,
               (SELECT array_agg(a.attname::text ORDER BY k.ord)
                  FROM unnest(i.indkey::int2[]) WITH ORDINALITY k(attnum, ord)
                  JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum) AS cols
          FROM pg_index i
          JOIN pg_class rel ON rel.oid = i.indrelid
          JOIN pg_namespace n ON n.oid = rel.relnamespace AND n.nspname = 'public'
         WHERE i.indisunique AND i.indpred IS NULL AND i.indexprs IS NULL`);

      const pks = new Map<string, string[]>();
      const uniques = new Map<string, string[][]>();
      const addUnique = (t: string, cols: string[]) => {
        const list = uniques.get(t) ?? [];
        if (!list.some((c) => c.join() === cols.join())) list.push(cols);
        uniques.set(t, list);
      };
      for (const r of cons.rows) {
        if (r.contype === 'p') { pks.set(r.tbl, r.cols); addUnique(r.tbl, r.cols); }
        if (r.contype === 'u') addUnique(r.tbl, r.cols);
      }
      for (const r of idx.rows) addUnique(r.tbl, r.cols);

      const fks: Fk[] = cons.rows
        .filter((r) => r.contype === 'f')
        .map((r) => ({
          name: r.conname, from: r.tbl, cols: r.cols, to: r.ftbl, toCols: r.fcols,
          unique: (uniques.get(r.tbl) ?? []).some((u) => u.length === r.cols.length && u.every((c: string) => r.cols.includes(c))),
        }));
      return { fks, pks, uniques };
    })();
    schemaCache.set(key, p);
    p.catch(() => schemaCache.delete(key));
  }
  return p;
}

interface FnInfo { retset: boolean; isTable: boolean; composite: boolean; isVoid: boolean }
const fnCache = new Map<string, Promise<FnInfo | null>>();

// ── Utilidades SQL ──────────────────────────────────────────────────────────
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
function ident(name: string): string {
  if (!IDENT.test(name)) throw new Error(`Identificador SQL inválido: "${name}"`);
  return `"${name}"`;
}

class Params {
  readonly values: unknown[] = [];
  add(v: unknown): string {
    this.values.push(v);
    return `$${this.values.length}`;
  }
}

// ── Parser del mini-lenguaje de select de PostgREST ─────────────────────────
type SelNode =
  | { kind: 'star' }
  | { kind: 'col'; name: string; alias?: string }
  | { kind: 'embed'; name: string; alias?: string; hint?: string; fields: SelNode[] };

function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** `alias:tabla!pista (campos)` → { alias, name, hint }. La pista es la columna FK o el nombre de la constraint. */
function parseHead(head: string): { alias?: string; name: string; hint?: string } {
  const h = head.trim();
  const colon = h.indexOf(':');
  const alias = colon > 0 && h[colon + 1] !== ':' ? h.slice(0, colon).trim() : undefined;
  const rest = (alias ? h.slice(colon + 1) : h).trim();
  const [name, hint] = rest.split('!').map((x) => x.trim());
  return { alias, name: name!, hint: hint && hint !== 'inner' ? hint : undefined };
}

function parseSelect(sel: string): SelNode[] {
  return splitTop(sel, ',').map((part): SelNode => {
    const open = part.indexOf('(');
    if (open === -1) {
      if (part === '*') return { kind: 'star' };
      const { alias, name } = parseHead(part);
      return { kind: 'col', name, alias };
    }
    if (!part.endsWith(')')) throw new Error(`select inválido: "${part}"`);
    return { kind: 'embed', ...parseHead(part.slice(0, open)), fields: parseSelect(part.slice(open + 1, -1)) };
  });
}

// ── Filtros ─────────────────────────────────────────────────────────────────
type Filter =
  | { type: 'cond'; col: string; op: string; val: unknown; negate?: boolean }
  | { type: 'or'; conds: Array<{ col: string; op: string; val: unknown }> };

const OPS: Record<string, string> = {
  eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'LIKE', ilike: 'ILIKE',
};

function condSql(c: { col: string; op: string; val: unknown }, alias: string, p: Params): string {
  const col = `${alias}.${ident(c.col)}`;
  const { op, val } = c;
  if (op === 'is') {
    const v = String(val).toLowerCase();
    if (v === 'null') return `${col} IS NULL`;
    if (v === 'true') return `${col} IS TRUE`;
    if (v === 'false') return `${col} IS FALSE`;
    throw new Error(`Valor inválido para is: ${val}`);
  }
  if (op === 'in') {
    const list = Array.isArray(val)
      ? val
      : String(val).replace(/^\(|\)$/g, '').split(',').map((x) => x.trim().replace(/^"|"$/g, ''));
    return `${col} = ANY(${p.add(list)})`;
  }
  const sqlOp = OPS[op];
  if (!sqlOp) throw new Error(`Operador de filtro no soportado: ${op}`);
  if (val === null) return op === 'eq' ? `${col} IS NULL` : op === 'neq' ? `${col} IS NOT NULL` : 'FALSE';
  if (val === undefined) return 'FALSE'; // PostgREST comparaba contra el texto "undefined": nunca coincide
  const v = op === 'like' || op === 'ilike' ? String(val).replace(/\*/g, '%') : val;
  return `${col} ${sqlOp} ${p.add(v)}`;
}

function parseOr(expr: string): Array<{ col: string; op: string; val: unknown }> {
  return splitTop(expr.replace(/^\(|\)$/g, ''), ',').map((c) => {
    const [col, op, ...rest] = c.split('.');
    if (!col || !op) throw new Error(`or() inválido: "${c}"`);
    return { col, op, val: rest.join('.') };
  });
}

function whereSql(filters: Filter[], alias: string, p: Params): string {
  const parts = filters.map((f) => {
    if (f.type === 'or') return `(${f.conds.map((c) => condSql(c, alias, p)).join(' OR ')})`;
    const s = condSql(f, alias, p);
    return f.negate ? `NOT (${s})` : s;
  });
  return parts.length ? ` WHERE ${parts.join(' AND ')}` : '';
}

// ── QueryBuilder ────────────────────────────────────────────────────────────
type Mode = 'select' | 'insert' | 'upsert' | 'update' | 'delete';

class QueryBuilder implements PromiseLike<DbResult> {
  private mode: Mode = 'select';
  private filters: Filter[] = [];
  private selectFields = '*';
  private orders: Array<{ col: string; asc: boolean; nulls?: 'first' | 'last' }> = [];
  private limitVal: number | null = null;
  private offsetVal = 0;
  private isSingle = false;
  private headOnly = false;
  private wantCount = false;
  private body: unknown = null;

  constructor(
    private readonly pool: Pool,
    private readonly schemaKey: string,
    private readonly table: string,
  ) {}

  select(fields = '*', opts?: { count?: string; head?: boolean }) {
    this.selectFields = fields.trim() || '*';
    if (opts?.head) this.headOnly = true;
    if (opts?.count) this.wantCount = true;
    return this;
  }
  eq(col: string, val: unknown)    { return this.cond(col, 'eq', val); }
  neq(col: string, val: unknown)   { return this.cond(col, 'neq', val); }
  gt(col: string, val: unknown)    { return this.cond(col, 'gt', val); }
  gte(col: string, val: unknown)   { return this.cond(col, 'gte', val); }
  lt(col: string, val: unknown)    { return this.cond(col, 'lt', val); }
  lte(col: string, val: unknown)   { return this.cond(col, 'lte', val); }
  is(col: string, val: unknown)    { return this.cond(col, 'is', val); }
  like(col: string, val: unknown)  { return this.cond(col, 'like', val); }
  ilike(col: string, val: unknown) { return this.cond(col, 'ilike', val); }
  in(col: string, vals: unknown[]) { return this.cond(col, 'in', vals); }
  filter(col: string, op: string, val: unknown) { return this.cond(col, op, val); }
  not(col: string, op: string, val: unknown) {
    this.filters.push({ type: 'cond', col, op, val, negate: true });
    return this;
  }
  or(conditions: string) {
    this.filters.push({ type: 'or', conds: parseOr(conditions) });
    return this;
  }
  range(from: number, to: number) { this.limitVal = to - from + 1; this.offsetVal = from; return this; }
  limit(n: number) { this.limitVal = n; return this; }
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({
      col,
      asc: opts?.ascending !== false,
      nulls: opts?.nullsFirst === undefined ? undefined : opts.nullsFirst ? 'first' : 'last',
    });
    return this;
  }
  single() { this.isSingle = true; return this; }
  maybeSingle() { this.isSingle = true; return this; }
  insert(body: unknown) { this.mode = 'insert'; this.body = body; return this; }
  upsert(body: unknown) { this.mode = 'upsert'; this.body = body; return this; }
  update(body: unknown) { this.mode = 'update'; this.body = body; return this; }
  delete() { this.mode = 'delete'; return this; }

  private cond(col: string, op: string, val: unknown) {
    this.filters.push({ type: 'cond', col, op, val });
    return this;
  }

  then<R1 = DbResult, R2 = never>(
    onfulfilled?: ((value: DbResult) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<DbResult> {
    try {
      const schema = await loadSchema(this.pool, this.schemaKey);
      switch (this.mode) {
        case 'select': return await this.runSelect(schema);
        case 'insert':
        case 'upsert': return await this.runInsert(schema);
        case 'update': return await this.runUpdate();
        case 'delete': return await this.runDelete();
      }
    } catch (e) {
      return { data: null, error: toDbError(e) };
    }
  }

  // ── SELECT ────────────────────────────────────────────────────────────────
  private async runSelect(schema: SchemaInfo): Promise<DbResult> {
    const t = ident(this.table);

    if (this.headOnly) {
      const p = new Params();
      const sql = `SELECT count(*)::int AS n FROM public.${t} a${whereSql(this.filters, 'a', p)}`;
      const r = await this.pool.query(sql, p.values);
      return { data: null, error: null, count: r.rows[0].n };
    }

    const p = new Params();
    const counter = { n: 0 };
    const list = selectList(parseSelect(this.selectFields), this.table, 'a', schema, counter);
    const order = this.orders.length
      ? ` ORDER BY ${this.orders.map((o) => `a.${ident(o.col)} ${o.asc ? 'ASC' : 'DESC'}${o.nulls ? ` NULLS ${o.nulls.toUpperCase()}` : ''}`).join(', ')}`
      : '';
    const limit = this.isSingle && this.limitVal === null ? 1 : this.limitVal;
    const page = `${limit !== null ? ` LIMIT ${Math.max(0, Math.floor(limit))}` : ''}${this.offsetVal > 0 ? ` OFFSET ${Math.floor(this.offsetVal)}` : ''}`;
    const where = whereSql(this.filters, 'a', p);

    const sql = `SELECT COALESCE(json_agg(x), '[]'::json) AS data
                   FROM (SELECT ${list} FROM public.${t} a${where}${order}${page}) x`;
    const r = await this.pool.query(sql, p.values);
    const rows: unknown[] = r.rows[0].data;

    let count: number | undefined;
    if (this.wantCount) {
      const cp = new Params();
      const c = await this.pool.query(`SELECT count(*)::int AS n FROM public.${t} a${whereSql(this.filters, 'a', cp)}`, cp.values);
      count = c.rows[0].n;
    }
    return { data: this.isSingle ? (rows[0] ?? null) : rows, error: null, count };
  }

  // ── INSERT / UPSERT ───────────────────────────────────────────────────────
  private async runInsert(schema: SchemaInfo): Promise<DbResult> {
    const rows = (Array.isArray(this.body) ? this.body : [this.body]) as Record<string, unknown>[];
    if (rows.length === 0) return { data: this.isSingle ? null : [], error: null };
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    if (keys.length === 0) throw new Error('insert() sin columnas');

    const t = ident(this.table);
    const cols = keys.map(ident).join(', ');
    const p = new Params();
    // json_populate_recordset: igual que PostgREST; solo las columnas presentes
    // en el payload se escriben, el resto usa su DEFAULT.
    let sql = `INSERT INTO public.${t} (${cols})
               SELECT ${cols} FROM json_populate_recordset(null::public.${t}, ${p.add(JSON.stringify(rows))}::json)`;

    if (this.mode === 'upsert') {
      const pk = schema.pks.get(this.table);
      const candidates = [...(pk ? [pk] : []), ...(schema.uniques.get(this.table) ?? [])];
      const target = candidates.find((c) => c.every((x) => keys.includes(x)));
      if (target) {
        const sets = keys.filter((k) => !target.includes(k)).map((k) => `${ident(k)} = EXCLUDED.${ident(k)}`);
        sql += ` ON CONFLICT (${target.map(ident).join(', ')}) ${sets.length ? `DO UPDATE SET ${sets.join(', ')}` : 'DO NOTHING'}`;
      }
    }
    return this.runReturning(sql, p, '*');
  }

  // ── UPDATE ────────────────────────────────────────────────────────────────
  private async runUpdate(): Promise<DbResult> {
    const patch = this.body as Record<string, unknown>;
    const keys = Object.keys(patch ?? {});
    if (keys.length === 0) throw new Error('update() sin columnas');
    const t = ident(this.table);
    const p = new Params();
    const sets = keys.map((k) => `${ident(k)} = _.${ident(k)}`).join(', ');
    const from = `(SELECT * FROM json_populate_record(null::public.${t}, ${p.add(JSON.stringify(patch))}::json)) _`;
    const sql = `UPDATE public.${t} AS a SET ${sets} FROM ${from}${whereSql(this.filters, 'a', p)}`;
    return this.runReturning(sql, p, 'a.*');
  }

  // ── DELETE ────────────────────────────────────────────────────────────────
  private async runDelete(): Promise<DbResult> {
    const p = new Params();
    const sql = `DELETE FROM public.${ident(this.table)} AS a${whereSql(this.filters, 'a', p)}`;
    await this.pool.query(sql, p.values);
    return { data: null, error: null };
  }

  private async runReturning(dml: string, p: Params, returning: string): Promise<DbResult> {
    const sql = `WITH r AS (${dml} RETURNING ${returning}) SELECT COALESCE(json_agg(r), '[]'::json) AS data FROM r`;
    const res = await this.pool.query(sql, p.values);
    const rows: unknown[] = res.rows[0].data;
    return { data: this.isSingle ? (rows[0] ?? null) : rows, error: null };
  }
}

// ── Construcción de la lista de columnas con embeds ─────────────────────────
function selectList(nodes: SelNode[], table: string, alias: string, schema: SchemaInfo, counter: { n: number }): string {
  const parts: string[] = [];
  for (const node of nodes) {
    if (node.kind === 'star') parts.push(`${alias}.*`);
    else if (node.kind === 'col') parts.push(`${alias}.${ident(node.name)}${node.alias ? ` AS ${ident(node.alias)}` : ''}`);
    else parts.push(embedSql(node, table, alias, schema, counter));
  }
  return parts.join(', ') || `${alias}.*`;
}

function embedSql(node: Extract<SelNode, { kind: 'embed' }>, table: string, alias: string, schema: SchemaInfo, counter: { n: number }): string {
  const e = node.name;
  const n = ++counter.n;
  const ea = `e${n}`;
  const inner = selectList(node.fields, e, ea, schema, counter);
  const out = ident(node.alias ?? e);
  const byHint = (f: Fk) => !node.hint || f.cols.includes(node.hint) || f.name === node.hint;

  const toOne = schema.fks.filter((f) => f.from === table && f.to === e && byHint(f));
  const toMany = schema.fks.filter((f) => f.from === e && f.to === table && byHint(f));
  if (toOne.length + toMany.length === 0) {
    throw new Error(`Sin relación entre "${table}" y "${e}"${node.hint ? ` (pista "${node.hint}")` : ''} para el embed`);
  }
  if (toOne.length + toMany.length > 1) {
    logger.warn(`Relación ambigua entre "${table}" y "${e}": usa una pista (tabla!columna). Se usa la primera`);
  }

  if (toOne.length) {
    const fk = toOne[0]!;
    const join = fk.cols.map((c, i) => `${ea}.${ident(fk.toCols[i]!)} = ${alias}.${ident(c)}`).join(' AND ');
    return `(SELECT row_to_json(x${n}) FROM (SELECT ${inner} FROM public.${ident(e)} ${ea} WHERE ${join} LIMIT 1) x${n}) AS ${out}`;
  }
  const fk = toMany[0]!;
  const join = fk.cols.map((c, i) => `${ea}.${ident(c)} = ${alias}.${ident(fk.toCols[i]!)}`).join(' AND ');
  if (fk.unique) {
    return `(SELECT row_to_json(x${n}) FROM (SELECT ${inner} FROM public.${ident(e)} ${ea} WHERE ${join} LIMIT 1) x${n}) AS ${out}`;
  }
  return `(SELECT COALESCE(json_agg(x${n}), '[]'::json) FROM (SELECT ${inner} FROM public.${ident(e)} ${ea} WHERE ${join}) x${n}) AS ${out}`;
}

function toDbError(e: unknown): DbError {
  const err = e as { message?: string; code?: string; detail?: string; hint?: string };
  return { message: err.message ?? String(e), code: err.code, details: err.detail ?? null, hint: err.hint ?? null };
}

// ── Cliente público ─────────────────────────────────────────────────────────
@Injectable()
export class SupabaseRestClient {
  private readonly pool: Pool;
  private readonly schemaKey: string;

  constructor(private readonly config: ConfigService) {
    this.schemaKey = this.config.getOrThrow<string>('DATABASE_URL');
    this.pool = getPool(this.schemaKey);
  }

  from(table: string) {
    return new QueryBuilder(this.pool, this.schemaKey, table);
  }

  /** Llama a una función SQL con parámetros nombrados (como /rpc/ de PostgREST). */
  async rpc(fn: string, params: Record<string, unknown> = {}): Promise<DbResult> {
    try {
      const info = await this.fnInfo(fn);
      if (!info) throw Object.assign(new Error(`La función public.${fn} no existe`), { code: '42883' });
      const p = new Params();
      const args = Object.entries(params).map(([k, v]) => `${ident(k)} => ${p.add(v)}`).join(', ');
      const call = `public.${ident(fn)}(${args})`;

      if (info.isVoid) {
        await this.pool.query(`SELECT ${call}`, p.values);
        return { data: null, error: null };
      }
      if (info.isTable || info.composite) {
        const r = await this.pool.query(`SELECT COALESCE(json_agg(t), '[]'::json) AS data FROM ${call} t`, p.values);
        const rows: unknown[] = r.rows[0].data;
        return { data: info.retset ? rows : (rows[0] ?? null), error: null };
      }
      if (info.retset) {
        const r = await this.pool.query(`SELECT COALESCE(json_agg(t.v), '[]'::json) AS data FROM ${call} AS t(v)`, p.values);
        return { data: r.rows[0].data, error: null };
      }
      const r = await this.pool.query(`SELECT to_json(${call}) AS data`, p.values);
      return { data: r.rows[0].data, error: null };
    } catch (e) {
      return { data: null, error: toDbError(e) };
    }
  }

  private fnInfo(fn: string): Promise<FnInfo | null> {
    const key = `${this.schemaKey}::${fn}`;
    let p = fnCache.get(key);
    if (!p) {
      p = this.pool
        .query(
          `SELECT p.proretset,
                  (p.proargmodes IS NOT NULL AND p.proargmodes && ARRAY['t','o']::"char"[]) AS is_table,
                  (t.typtype = 'c') AS composite,
                  (p.prorettype = 'void'::regtype) AS is_void
             FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
             JOIN pg_type t ON t.oid = p.prorettype
            WHERE p.proname = $1
            LIMIT 1`,
          [fn],
        )
        .then((r) => (r.rows[0]
          ? { retset: r.rows[0].proretset, isTable: r.rows[0].is_table, composite: r.rows[0].composite, isVoid: r.rows[0].is_void }
          : null));
      fnCache.set(key, p);
      p.catch(() => fnCache.delete(key));
    }
    return p;
  }

  /** Comprueba la conexión a Postgres (readiness). Lanza si no responde. */
  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  /** Ejecuta varias operaciones en una transacción (nuevo; para migrar a lógica atómica). */
  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}
