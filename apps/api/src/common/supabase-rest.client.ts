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

  private _headOnly = false;

  select(fields = '*', opts?: { count?: string; head?: boolean }) {
    this.selectFields = fields;
    if (opts?.head) this._headOnly = true;
    return this;
  }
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
  or(conditions: string) { this.filters.push(['or', `(${conditions})`]); return this; }
  range(from: number, to: number) { this.limitVal = String(to - from + 1); this._rangeFrom = from; return this; }
  private _rangeFrom = 0;
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderCol = col;
    this.orderDir = opts?.ascending === false ? 'desc' : 'asc';
    return this;
  }
  limit(n: number) { this.limitVal = String(n); return this; }
  single() { this.isSingle = true; return this; }
  insert(body: unknown) { this._insertBody = body; return this; }
  upsert(body: unknown) { this._insertBody = body; this._isUpsert = true; return this; }
  private _isUpsert = false;
  update(body: unknown) { this._updateBody = body; return this; }

  private buildSelectUrl() {
    const params = new URLSearchParams();
    params.set('select', this.selectFields);
    for (const [col, val] of this.filters) params.append(col, val);
    if (this.orderCol) params.set('order', `${this.orderCol}.${this.orderDir}`);
    if (this.limitVal) params.set('limit', this.limitVal);
    if (this._rangeFrom > 0) params.set('offset', String(this._rangeFrom));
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

  async then(cb: (result: { data: any; error: any; count?: number }) => void) {
    try {
      if (this._doDelete) {
        cb(await this._executeDelete());
        return;
      }
      if (this._insertBody !== null) {
        const upsertHdrs = this._isUpsert
          ? { ...this.hdrs, 'Prefer': 'return=representation,resolution=merge-duplicates' }
          : this.hdrs;
        const res = await fetch(`${this.baseUrl}/${this.table}`, {
          method: 'POST',
          headers: upsertHdrs,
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
      const hdrs = this._headOnly
        ? { ...this.hdrs, 'Prefer': 'count=exact' }
        : this.hdrs;
      const method = this._headOnly ? 'HEAD' : 'GET';
      const res = await fetch(this.buildSelectUrl(), { method, headers: hdrs });
      if (!res.ok) { cb({ data: null, error: await this.safeJson(res) }); return; }
      const countHeader = res.headers.get('content-range');
      const count = countHeader ? parseInt(countHeader.split('/')[1] ?? '0') : undefined;
      if (this._headOnly) { cb({ data: null, error: null, count }); return; }
      cb({ data: this.resolveData(await this.safeJson(res)), error: null, count });
    } catch (e) {
      cb({ data: null, error: e });
    }
  }

  private _doDelete = false;

  delete() {
    this._doDelete = true;
    return this;
  }

  async _executeDelete() {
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

  
}
